import { type NextRequest, NextResponse } from 'next/server';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'HEAD' | 'OPTIONS';

interface ProxyRequestBody {
  url: string;
  method: HttpMethod;
  headers?: Record<string, string>;
  body?: string;
}

interface ProxyResponse {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: any;
}

const ALLOWED_METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'];
const REQUEST_TIMEOUT_MS = 30000;

/**
 * Validates URL to prevent SSRF attacks
 * Blocks:
 * - Private IP ranges (10.x.x.x, 172.16-31.x.x, 192.168.x.x)
 * - Localhost (127.x.x.x, ::1)
 * - Link-local addresses (169.254.x.x)
 * - Non-HTTP(S) protocols
 */
function isUrlSafe(urlString: string): { safe: boolean; error?: string } {
  let url: URL;

  try {
    url = new URL(urlString);
  } catch {
    return { safe: false, error: 'Invalid URL format' };
  }

  // Only allow HTTP and HTTPS protocols
  if (!['http:', 'https:'].includes(url.protocol)) {
    return { safe: false, error: `Protocol ${url.protocol} not allowed. Only HTTP and HTTPS are permitted.` };
  }

  let hostname = url.hostname.toLowerCase();

  // Remove brackets from IPv6 addresses if present
  if (hostname.startsWith('[') && hostname.endsWith(']')) {
    hostname = hostname.slice(1, -1);
  }

  // Block localhost variations
  if (
    hostname === 'localhost' ||
    hostname === '0.0.0.0' ||
    hostname.startsWith('127.') ||
    hostname === '::1' ||
    hostname === '0:0:0:0:0:0:0:1' ||
    hostname === '::ffff:127.0.0.1'
  ) {
    return { safe: false, error: 'Localhost access not allowed' };
  }

  // Check for private IP ranges
  const ipv4Regex = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
  const ipv4Match = hostname.match(ipv4Regex);

  if (ipv4Match) {
    const octets = ipv4Match.slice(1, 5).map(Number);

    // Validate octets are in range
    if (octets.some(octet => octet < 0 || octet > 255)) {
      return { safe: false, error: 'Invalid IP address' };
    }

    const [first, second] = octets;

    // Block private IP ranges
    if (
      first === 10 || // 10.0.0.0/8
      (first === 172 && second >= 16 && second <= 31) || // 172.16.0.0/12
      (first === 192 && second === 168) || // 192.168.0.0/16
      (first === 169 && second === 254) // 169.254.0.0/16 (link-local)
    ) {
      return { safe: false, error: 'Private IP address not allowed' };
    }
  }

  // Block IPv6 private addresses
  if (hostname.includes(':') && !hostname.includes('.')) {
    const privateIPv6Patterns = [
      /^fe80:/i,  // link-local
      /^fc00:/i,  // unique local
      /^fd00:/i,  // unique local
      /^0*:0*:0*:0*:0*:0*:0*:1$/i,  // ::1 expanded
    ];

    if (privateIPv6Patterns.some(pattern => pattern.test(hostname))) {
      return { safe: false, error: 'Private IPv6 address not allowed' };
    }
  }

  return { safe: true };
}

/**
 * Creates an AbortController with a timeout
 */
function createTimeoutController(timeoutMs: number): AbortController {
  const controller = new AbortController();
  setTimeout(() => controller.abort(), timeoutMs);
  return controller;
}

/**
 * Validates HTTP method
 */
function isValidMethod(method: string): method is HttpMethod {
  return ALLOWED_METHODS.includes(method.toUpperCase() as HttpMethod);
}

async function handler(req: NextRequest): Promise<Response> {
  // Support legacy query param mode for backward compatibility
  const urlParam = req.nextUrl.searchParams.get('url');

  if (urlParam) {
    // Validate URL for security
    const urlCheck = isUrlSafe(urlParam);
    if (!urlCheck.safe) {
      return NextResponse.json({ error: `URL validation failed: ${urlCheck.error}` }, { status: 400 });
    }

    // Validate HTTP method
    if (!isValidMethod(req.method)) {
      return NextResponse.json({ error: `Method ${req.method} not allowed` }, { status: 405 });
    }

    // Legacy mode: forward request as-is
    const headers = new Headers();
    req.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (['host', 'origin', 'referer', 'cookie', 'connection'].includes(lower)) return;
      headers.set(key, value);
    });

    let body: BodyInit | undefined;
    if (!['GET', 'HEAD'].includes(req.method)) {
      body = await req.arrayBuffer();
    }

    const controller = createTimeoutController(REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(urlParam, {
        method: req.method,
        headers,
        body,
        cache: 'no-store',
        signal: controller.signal,
      });

      const responseHeaders = new Headers();
      response.headers.forEach((value, key) => {
        const lower = key.toLowerCase();
        if (['transfer-encoding', 'connection'].includes(lower)) return;
        responseHeaders.set(key, value);
      });

      return new Response(response.body, {
        status: response.status,
        headers: responseHeaders,
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        return NextResponse.json({ error: 'Request timeout' }, { status: 504 });
      }
      throw error;
    }
  }

  // New mode: structured request/response for API tester
  if (req.method !== 'POST') {
    return NextResponse.json({ error: 'Method not allowed. Use POST with JSON body.' }, { status: 405 });
  }

  let requestBody: ProxyRequestBody;
  try {
    requestBody = await req.json();
  } catch (error) {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!requestBody.url) {
    return NextResponse.json({ error: 'url is required in request body' }, { status: 400 });
  }

  if (!requestBody.method) {
    return NextResponse.json({ error: 'method is required in request body' }, { status: 400 });
  }

  // Validate URL for security
  const urlCheck = isUrlSafe(requestBody.url);
  if (!urlCheck.safe) {
    return NextResponse.json({ error: `URL validation failed: ${urlCheck.error}` }, { status: 400 });
  }

  // Validate HTTP method
  const method = requestBody.method.toUpperCase() as string;
  if (!isValidMethod(method)) {
    return NextResponse.json(
      { error: `Method ${requestBody.method} not allowed. Allowed methods: ${ALLOWED_METHODS.join(', ')}` },
      { status: 400 }
    );
  }

  try {
    // Build headers from request
    const headers = new Headers();
    if (requestBody.headers) {
      Object.entries(requestBody.headers).forEach(([key, value]) => {
        headers.set(key, value);
      });
    }

    // Don't send body for GET/HEAD requests
    let body: string | undefined;
    if (!['GET', 'HEAD'].includes(method)) {
      body = requestBody.body;
    }

    // Create timeout controller
    const controller = createTimeoutController(REQUEST_TIMEOUT_MS);

    // Make the request
    const response = await fetch(requestBody.url, {
      method: method as HttpMethod,
      headers,
      body,
      cache: 'no-store',
      signal: controller.signal,
    });

    // Parse response
    const responseText = await response.text();
    let responseBody: any;
    try {
      responseBody = JSON.parse(responseText);
    } catch {
      responseBody = responseText;
    }

    // Extract response headers
    const responseHeaders: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      responseHeaders[key] = value;
    });

    // Return structured response
    const proxyResponse: ProxyResponse = {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
      body: responseBody,
    };

    return NextResponse.json(proxyResponse);
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return NextResponse.json(
        {
          status: 0,
          statusText: 'Request Timeout',
          headers: {},
          body: { error: 'Request timed out after 30 seconds' },
        },
        { status: 504 }
      );
    }

    return NextResponse.json(
      {
        status: 0,
        statusText: 'Network Error',
        headers: {},
        body: { error: error instanceof Error ? error.message : 'Failed to make request' },
      },
      { status: 500 }
    );
  }
}

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const DELETE = handler;
export const PATCH = handler;
export const HEAD = handler;
