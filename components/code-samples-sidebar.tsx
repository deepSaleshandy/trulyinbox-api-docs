'use client';

import { useState, useEffect } from 'react';
import { Copy, Check, Send, Loader2, AlertCircle, KeyRound } from 'lucide-react';
import { Pre } from 'fumadocs-ui/components/codeblock';
import type { OpenAPIV3 } from 'openapi-types';
import type { CodeSamplesData } from '@/lib/generate-code-samples';
import { TRY_MODE_EVENT } from './try-it-out-trigger';

interface CodeSamplesSidebarProps {
  data: CodeSamplesData;
  operation?: OpenAPIV3.OperationObject;
  path?: string;
  method?: string;
  baseUrl?: string;
}

interface ProxyResponse {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: unknown;
}

// ─── Method accent helpers (for left border on Request section) ──────────────

function methodAccentClass(method?: string) {
  const map: Record<string, string> = {
    GET: 'border-l-blue-500', POST: 'border-l-emerald-500',
    PUT: 'border-l-amber-500', PATCH: 'border-l-orange-500', DELETE: 'border-l-red-500',
  };
  return map[(method ?? '').toUpperCase()] ?? 'border-l-fd-border';
}

// ─── Status code helpers ──────────────────────────────────────────────────────

function getStatusBadgeClass(code: string | number, active: boolean) {
  const n = Number(code);
  if (n >= 200 && n < 300) return active
    ? 'border-2 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500 shadow-sm'
    : 'border text-emerald-600 dark:text-emerald-400 border-emerald-500/50 hover:bg-emerald-500/15 hover:border-emerald-500';
  if (n >= 400 && n < 500) return active
    ? 'border-2 bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-600 shadow-sm'
    : 'border text-orange-700 dark:text-orange-400 border-orange-500/50 hover:bg-orange-500/15 hover:border-orange-600';
  if (n >= 500) return active
    ? 'border-2 bg-red-500/15 text-red-700 dark:text-red-300 border-red-600 shadow-sm'
    : 'border text-red-700 dark:text-red-400 border-red-500/50 hover:bg-red-500/15 hover:border-red-600';
  return active
    ? 'border-2 bg-fd-primary/15 text-fd-primary border-fd-primary shadow-sm'
    : 'border text-fd-muted-foreground border-fd-border hover:bg-fd-muted';
}


function getResponseBorderClass(status: number) {
  if (status >= 200 && status < 300) return 'border-l-emerald-500';
  if (status >= 400 && status < 500) return 'border-l-orange-600';
  if (status >= 500) return 'border-l-red-600';
  return 'border-l-fd-border';
}

// ─── Inline header copy button ───────────────────────────────────────────────

function HeaderCopyButton({ getText }: { getText: () => string | undefined }) {
  const [copied, setCopied] = useState(false);
  const handle = async () => {
    const text = getText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
    catch { /* ignore */ }
  };
  return (
    <button
      onClick={handle}
      className="p-1.5 rounded-md border border-fd-border text-fd-muted-foreground hover:text-fd-foreground hover:bg-fd-muted hover:border-fd-primary/40 transition-all"
      title={copied ? 'Copied!' : 'Copy'}
    >
      {copied ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
    </button>
  );
}

// ─── Simple JSON syntax colorizer ────────────────────────────────────────────

function ColorizedJson({ value }: { value: string }) {
  // Split into tokens and color keys, strings, numbers, booleans, null
  const lines = value.split('\n');
  return (
    <pre className="whitespace-pre-wrap break-words text-xs leading-5 font-mono">
      {lines.map((line, i) => {
        // Replace JSON tokens with colored spans
        const parts = line.split(/("(?:[^"\\]|\\.)*"(?:\s*:)?|true|false|null|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g);
        return (
          <span key={i}>
            {parts.map((part, j) => {
              if (/^".*":$/.test(part.trim()) || /^".*":\s*$/.test(part)) {
                // JSON key
                return <span key={j} className="text-blue-400 dark:text-blue-300">{part}</span>;
              }
              if (/^".*"$/.test(part.trim())) {
                // String value
                return <span key={j} className="text-emerald-500 dark:text-emerald-400">{part}</span>;
              }
              if (/^-?\d/.test(part.trim())) {
                // Number
                return <span key={j} className="text-amber-500 dark:text-amber-400">{part}</span>;
              }
              if (part.trim() === 'true' || part.trim() === 'false') {
                return <span key={j} className="text-violet-500 dark:text-violet-400">{part}</span>;
              }
              if (part.trim() === 'null') {
                return <span key={j} className="text-red-400 dark:text-red-300">{part}</span>;
              }
              return <span key={j} className="text-fd-foreground">{part}</span>;
            })}
            {i < lines.length - 1 ? '\n' : ''}
          </span>
        );
      })}
    </pre>
  );
}

// ─── Body field helpers ───────────────────────────────────────────────────────

type FieldType = 'string' | 'number' | 'boolean' | 'enum' | 'array-simple' | 'complex';

interface FieldDef {
  name: string;
  type: FieldType;
  required: boolean;
  description?: string;
  enumValues?: string[];
  placeholder?: string;
  itemsType?: string; // for array fields: 'string', 'number', etc.
}

function parseSchemaFields(schema: OpenAPIV3.SchemaObject): FieldDef[] {
  if (!schema.properties) return [];
  const required = new Set(schema.required ?? []);

  return Object.entries(schema.properties).map(([name, raw]) => {
    if ('$ref' in raw) return { name, type: 'complex' as FieldType, required: required.has(name) };
    const prop = raw as OpenAPIV3.SchemaObject;

    let type: FieldType = 'complex';
    if (prop.enum) {
      type = 'enum';
    } else if (prop.type === 'boolean') {
      type = 'boolean';
    } else if (prop.type === 'number' || prop.type === 'integer') {
      type = 'number';
    } else if (prop.type === 'string') {
      type = 'string';
    } else if (prop.type === 'array') {
      const items = prop.items as OpenAPIV3.SchemaObject | undefined;
      const itemType = items && !('$ref' in items) ? items.type : undefined;
      type = (itemType === 'string' || itemType === 'number' || itemType === 'integer')
        ? 'array-simple'
        : 'complex';
      return {
        name,
        type,
        required: required.has(name),
        description: prop.description,
        enumValues: prop.enum as string[] | undefined,
        placeholder: '',
        itemsType: itemType,
      };
    } else if (prop.type === 'object' || prop.properties) {
      type = 'complex';
    } else {
      // no type — treat as string unless has nested properties
      type = 'string';
    }

    const exampleVal = prop.example;
    let placeholder = '';
    if (exampleVal !== undefined && exampleVal !== null) {
      if (Array.isArray(exampleVal)) {
        placeholder = (exampleVal as unknown[]).join(', ');
      } else if (type !== 'complex') {
        placeholder = String(exampleVal).slice(0, 60);
      }
    } else if (prop.description) {
      placeholder = String(prop.description).slice(0, 60);
    }

    return {
      name,
      type,
      required: required.has(name),
      description: prop.description,
      enumValues: prop.enum as string[] | undefined,
      placeholder,
    };
  });
}

/** Convert field value strings back to proper JS types for the JSON body */
function coerceField(field: FieldDef, raw: string): unknown {
  if (raw === '') return undefined;
  switch (field.type) {
    case 'number':   return Number(raw);
    case 'boolean':  return raw === 'true';
    case 'array-simple':
      return raw.split(',').map((s) => s.trim()).filter(Boolean);
    case 'complex':
      try { return JSON.parse(raw); } catch { return raw; }
    default:
      return raw;
  }
}

/** Build body object from field state */
function buildBodyFromFields(fields: FieldDef[], values: Record<string, string>): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const f of fields) {
    const v = values[f.name] ?? '';
    if (v === '') continue;
    body[f.name] = coerceField(f, v);
  }
  return body;
}

// ─── Body field input ─────────────────────────────────────────────────────────

function BodyFieldRow({
  field,
  value,
  onChange,
}: {
  field: FieldDef;
  value: string;
  onChange: (v: string) => void;
}) {
  // Build type label matching fumadocs format: array<string>, boolean, number, etc.
  const typeLabel =
    field.type === 'array-simple'
      ? `array${field.itemsType ? `<${field.itemsType === 'integer' ? 'number' : field.itemsType}>` : ''}`
    : field.type === 'complex'
      ? 'object'
    : field.type === 'number'
      ? 'number'
    : field.type === 'enum'
      ? 'string'
    : field.type;

  return (
    <div className="px-3 py-3 flex flex-col gap-2 bg-violet-500/5">
      {/* Row 1: name + type chip */}
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-xs font-mono font-semibold text-fd-foreground truncate min-w-0 flex-1">
          {field.name}{field.required && <span className="text-red-500 ml-0.5 font-bold">*</span>}
        </span>
        <span className="flex-none font-mono text-[11px] bg-[#f0f0f0] dark:bg-[#1a1a1a] text-[#525252] dark:text-[#a3a3a3] border border-[#e5e5e5] dark:border-[#262626] rounded px-1.5 py-0.5 whitespace-nowrap">
          {typeLabel}
        </span>
      </div>

      {/* Row 2: description */}
      {field.description && (
        <p className="text-[10px] text-fd-muted-foreground leading-snug">
          {field.description}
        </p>
      )}

      {/* Row 3: input — full width of the cell */}
      {field.type === 'enum' ? (
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-2 py-1 text-xs rounded border border-violet-500/30 bg-fd-background text-fd-foreground focus:outline-none focus:ring-1 focus:ring-violet-400"
        >
          {!field.required && <option value="">— select —</option>}
          {[...new Set(field.enumValues)]?.map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>

      ) : field.type === 'boolean' ? (
        <div className="flex items-center gap-4">
          {(['true', 'false'] as const).map((opt) => (
            <label key={opt} className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name={`bool-${field.name}`}
                value={opt}
                checked={value === opt}
                onChange={() => onChange(opt)}
                className="accent-violet-500"
              />
              <span className={`text-xs ${opt === 'true' ? 'text-emerald-600 dark:text-emerald-400' : 'text-fd-muted-foreground'}`}>
                {opt}
              </span>
            </label>
          ))}
        </div>

      ) : field.type === 'complex' ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Enter JSON value"
          rows={3}
          className="w-full px-2 py-1.5 text-xs rounded border border-violet-500/30 bg-fd-background text-fd-foreground placeholder:text-fd-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-violet-400 font-mono resize-y"
        />

      ) : field.type === 'array-simple' ? (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || 'val1, val2'}
          className="w-full px-2 py-1.5 text-xs rounded border border-violet-500/30 bg-fd-background text-fd-foreground placeholder:text-fd-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-violet-400 font-mono"
        />

      ) : field.type === 'number' ? (
        <input
          type="number"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || '0'}
          className="w-full px-2 py-1.5 text-xs rounded border border-violet-500/30 bg-fd-background text-fd-foreground placeholder:text-fd-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-violet-400 font-mono"
        />

      ) : (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || `Enter ${field.name}`}
          className="w-full px-2 py-1.5 text-xs rounded border border-violet-500/30 bg-fd-background text-fd-foreground placeholder:text-fd-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-violet-400 font-mono"
        />
      )}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function CodeSamplesSidebar({
  data,
  operation,
  path,
  method,
  baseUrl,
}: CodeSamplesSidebarProps) {
  // Per-page sessionStorage key based on operation identity
  const storageKey = path && method
    ? `saleshandy_page_state:${method.toUpperCase()}:${path}`
    : null;

  // Read saved state synchronously so lazy initializers can use it
  const savedState = (() => {
    if (typeof window === 'undefined' || !storageKey) return null;
    try {
      const raw = sessionStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) as {
        isTryMode?: boolean;
        sampleTab?: 'curl' | 'JavaScript' | 'Go';
        pathParams?: Record<string, string>;
        queryParams?: Record<string, string>;
        bodyFields?: Record<string, string>;
        response?: ProxyResponse | null;
      } : null;
    } catch { return null; }
  })();

  const [isTryMode, setIsTryMode] = useState<boolean>(() => savedState?.isTryMode ?? false);

  // Sync try mode with the TryItOutTrigger in the main content
  useEffect(() => {
    const handler = (e: Event) => {
      const enabled = (e as CustomEvent<{ enabled: boolean }>).detail.enabled;
      setIsTryMode(enabled);
      if (!enabled) { setResponse(null); setError(null); }
    };
    document.addEventListener(TRY_MODE_EVENT, handler);
    return () => document.removeEventListener(TRY_MODE_EVENT, handler);
  }, []);

  // If try mode was restored, sync the TryItOutTrigger button on mount
  useEffect(() => {
    if (savedState?.isTryMode) {
      document.dispatchEvent(new CustomEvent(TRY_MODE_EVENT, { detail: { enabled: true } }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [sampleTab, setSampleTab]     = useState<'curl' | 'JavaScript' | 'Go'>(() => savedState?.sampleTab ?? 'curl');
  const [responseTab, setResponseTab] = useState<string>('');
  const [apiKey, setApiKey]           = useState('');
  const [pathParams, setPathParams]   = useState<Record<string, string>>(() => savedState?.pathParams ?? {});
  const [queryParams, setQueryParams] = useState<Record<string, string>>(() => savedState?.queryParams ?? {});
  const [bodyFields, setBodyFields]   = useState<Record<string, string>>(() => savedState?.bodyFields ?? {});
  const [response, setResponse]       = useState<ProxyResponse | null>(() => savedState?.response ?? null);
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState<string | null>(null);

  const pathParamNames: string[] = path
    ? [...path.matchAll(/\{(\w+)\}/g)].map((m) => m[1])
    : [];

  const queryParamDefs: OpenAPIV3.ParameterObject[] = (operation?.parameters ?? [])
    .filter((p): p is OpenAPIV3.ParameterObject => !('$ref' in p) && p.in === 'query');

  const hasParams = pathParamNames.length > 0 || queryParamDefs.length > 0;

  const requestBodySchema = operation?.requestBody
    ? (operation.requestBody as OpenAPIV3.RequestBodyObject).content?.['application/json']?.schema
    : undefined;
  const hasBody = !!requestBodySchema && !['GET', 'HEAD', 'DELETE'].includes((method ?? '').toUpperCase());

  const statusCodes = data.responses ? Object.keys(data.responses).sort() : [];

  useEffect(() => {
    if (!responseTab && statusCodes.length > 0) setResponseTab(statusCodes[0]);
  }, [statusCodes, responseTab]);

  useEffect(() => {
    try { const s = sessionStorage.getItem('saleshandy_api_key'); if (s) setApiKey(s); }
    catch { /* ignore */ }
  }, []);

  // Persist per-page state to sessionStorage whenever it changes
  useEffect(() => {
    if (!storageKey) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ isTryMode, sampleTab, pathParams, queryParams, bodyFields, response }));
    } catch { /* ignore */ }
  }, [storageKey, isTryMode, sampleTab, pathParams, queryParams, bodyFields, response]);

  // Parse schema fields once when schema is available
  const schemaFields: FieldDef[] = (() => {
    if (!requestBodySchema || '$ref' in (requestBodySchema as object)) return [];
    return parseSchemaFields(requestBodySchema as OpenAPIV3.SchemaObject);
  })();

  // Pre-fill body fields from schema examples
  useEffect(() => {
    if (!requestBodySchema || '$ref' in (requestBodySchema as object)) return;
    if (Object.keys(bodyFields).length > 0) return; // already filled
    const schema = requestBodySchema as OpenAPIV3.SchemaObject;
    if (!schema.properties) return;
    const initial: Record<string, string> = {};
    for (const [name, raw] of Object.entries(schema.properties)) {
      if ('$ref' in raw) continue;
      const prop = raw as OpenAPIV3.SchemaObject;
      if (prop.example !== undefined && prop.example !== null) {
        if (Array.isArray(prop.example)) {
          // array-simple → comma-separated; complex → JSON
          const items = (prop as OpenAPIV3.SchemaObject & { items?: OpenAPIV3.SchemaObject }).items;
          const itemType = items && !('$ref' in items) ? items.type : undefined;
          const isSimple = itemType === 'string' || itemType === 'number' || itemType === 'integer';
          initial[name] = isSimple
            ? (prop.example as unknown[]).join(', ')
            : JSON.stringify(prop.example, null, 2);
        } else if (typeof prop.example === 'object') {
          initial[name] = JSON.stringify(prop.example, null, 2);
        } else {
          initial[name] = String(prop.example);
        }
      } else if (prop.enum) {
        initial[name] = prop.enum[0] as string;
      }
    }
    if (Object.keys(initial).length > 0) setBodyFields(initial);
  }, [requestBodySchema]);

  const buildUrl = () => {
    let url = `${baseUrl}${path ?? ''}`;
    for (const [key, val] of Object.entries(pathParams))
      url = url.replace(`{${key}}`, encodeURIComponent(val));
    const qs = new URLSearchParams(Object.entries(queryParams).filter(([, v]) => v !== '')).toString();
    return qs ? `${url}?${qs}` : url;
  };

  const handleSend = async () => {
    setError(null);
    setResponse(null);
    if (!apiKey) { setError('Please enter your API Key'); return; }
    let parsedBody: string | undefined;
    if (hasBody) {
      try {
        const built = buildBodyFromFields(schemaFields, bodyFields);
        parsedBody = JSON.stringify(built);
      } catch { setError('Invalid body values'); return; }
    }
    setLoading(true);
    try {
      const res = await fetch('/api/proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: buildUrl(),
          method: (method ?? 'GET').toUpperCase(),
          headers: { 'x-api-key': apiKey, 'Content-Type': 'application/json' },
          body: parsedBody,
        }),
      });
      setResponse(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send request');
    } finally {
      setLoading(false);
    }
  };

  const handleApiKeyChange = (val: string) => {
    setApiKey(val);
    try { val ? sessionStorage.setItem('saleshandy_api_key', val) : sessionStorage.removeItem('saleshandy_api_key'); }
    catch { /* ignore */ }
  };

  const hasRequest = !!(data.request?.bash || data.request?.javascript || data.request?.go);
  if (!hasRequest && !Object.keys(data.responses ?? {}).length) return null;

  const accentBorder = methodAccentClass(method);

  return (
    <div
      className="sticky flex-none flex flex-col gap-4"
      style={{
        width: '460px',
        minWidth: '460px',
        maxWidth: '460px',
        top: 'calc(var(--fd-banner-height) + var(--fd-nav-height) + 1.5rem)',
        height: 'calc(100dvh - var(--fd-banner-height) - var(--fd-nav-height) - 3rem)',
        overscrollBehavior: 'contain',
        paddingRight: '1.5rem',
      }}
      data-code-samples-sidebar
    >
      {/* ── Auth bar (try mode) ── */}
      {isTryMode && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 dark:bg-amber-500/10 px-3 py-2.5 flex items-center gap-2.5">
          <KeyRound size={16} className="text-amber-500 flex-none" />
          <label className="text-[11px] font-bold uppercase tracking-wide text-amber-600 dark:text-amber-400 flex-none whitespace-nowrap">
            API Key
          </label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => handleApiKeyChange(e.target.value)}
            placeholder="Enter your x-api-key"
            className="flex-1 min-w-0 px-3 py-2 text-xs rounded border border-amber-500/30 bg-fd-background text-fd-foreground placeholder:text-fd-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-amber-400 font-mono"
          />
          {apiKey && (
            <span className="flex-none text-[11px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-1 rounded">
              Set
            </span>
          )}
        </div>
      )}

      {/* ── Request section ── */}
      <div className={`rounded-lg border border-fd-border border-l-[3px] ${isTryMode ? accentBorder : 'border-l-sky-500'} bg-fd-card flex flex-col overflow-hidden flex-1 min-h-0`} style={{ minHeight: isTryMode ? '200px' : '180px' }}>
        <div className="px-3 py-2.5 border-b border-fd-border bg-fd-muted/20 flex-none flex items-center justify-between gap-3">
          <h3 className="text-xs font-bold uppercase tracking-wide text-sky-600 dark:text-sky-400 flex-none">
            Request
          </h3>
          {!isTryMode && (
            <div className="flex items-center gap-1.5">
              {(['curl', 'JavaScript', 'Go'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setSampleTab(tab)}
                  className={`text-xs px-3 py-1.5 rounded-md font-medium transition-all ${
                    sampleTab === tab
                      ? 'border-2 bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500 shadow-sm'
                      : 'border text-fd-muted-foreground border-fd-border hover:text-sky-600 dark:hover:text-sky-400 hover:border-sky-400 hover:bg-sky-500/10'
                  }`}
                >
                  {tab}
                </button>
              ))}
              <HeaderCopyButton
                getText={() =>
                  sampleTab === 'curl' ? data.request?.bash :
                  sampleTab === 'JavaScript' ? data.request?.javascript :
                  data.request?.go
                }
              />
            </div>
          )}
        </div>

        <div className="overflow-y-auto overflow-x-auto code-samples-scroll flex-1 min-h-0" style={{ overscrollBehavior: 'contain' }}>
          {isTryMode ? (
            /* ── Try mode: show all inputs in one unified area ── */
            <div className="px-3 py-3 space-y-3">
              {/* Path parameters */}
              {pathParamNames.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-amber-600 dark:text-amber-400 mb-2 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block flex-none" />
                    Path Parameters
                  </p>
                  <div className="rounded-md border border-amber-500/20 divide-y divide-amber-500/15 overflow-hidden">
                    {pathParamNames.map((name) => (
                      <div key={name} className="flex items-center gap-3 px-3 py-2.5 bg-amber-500/5">
                        <label className="w-28 flex-none text-xs font-mono font-semibold text-amber-700 dark:text-amber-300 truncate">
                          {name}<span className="text-red-500 ml-0.5 font-bold">*</span>
                        </label>
                        <input
                          type="text"
                          value={pathParams[name] ?? ''}
                          onChange={(e) => setPathParams((p) => ({ ...p, [name]: e.target.value }))}
                          placeholder={`Enter ${name}`}
                          className="flex-1 min-w-0 px-2 py-1.5 text-xs rounded border border-amber-500/30 bg-fd-background text-fd-foreground placeholder:text-fd-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-amber-400 font-mono"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Query parameters */}
              {queryParamDefs.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-sky-600 dark:text-sky-400 mb-2 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-500 inline-block flex-none" />
                    Query Parameters
                  </p>
                  <div className="rounded-md border border-sky-500/20 divide-y divide-sky-500/15 overflow-hidden">
                    {queryParamDefs.map((param) => (
                      <div key={param.name} className="flex items-center gap-3 px-3 py-2.5 bg-sky-500/5">
                        <label className="w-28 flex-none text-xs font-mono font-semibold text-sky-700 dark:text-sky-300 truncate">
                          {param.name}{param.required && <span className="text-red-500 ml-0.5 font-bold">*</span>}
                        </label>
                        <input
                          type="text"
                          value={queryParams[param.name] ?? ''}
                          onChange={(e) => setQueryParams((p) => ({ ...p, [param.name]: e.target.value }))}
                          placeholder={param.description ? String(param.description).slice(0, 40) : `Enter ${param.name}`}
                          className="flex-1 min-w-0 px-2 py-1.5 text-xs rounded border border-sky-500/30 bg-fd-background text-fd-foreground placeholder:text-fd-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-sky-400 font-mono"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Request body — individual field inputs */}
              {hasBody && schemaFields.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-violet-600 dark:text-violet-400 mb-2 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-violet-500 inline-block flex-none" />
                    Body
                    <span className="normal-case font-normal text-fd-muted-foreground ml-1 text-[10px]">application/json</span>
                  </p>
                  <div className="rounded-md border border-violet-500/15 divide-y divide-violet-500/10 overflow-hidden">
                    {schemaFields.map((field) => (
                      <BodyFieldRow
                        key={field.name}
                        field={field}
                        value={bodyFields[field.name] ?? ''}
                        onChange={(v) => setBodyFields((prev) => ({ ...prev, [field.name]: v }))}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Nothing to fill in */}
              {!hasParams && !hasBody && (
                <div className="flex flex-col items-center justify-center py-6 gap-2 opacity-60">
                  <p className="text-xs text-fd-muted-foreground text-center">No parameters required.</p>
                  <p className="text-xs text-fd-muted-foreground/70 text-center">Click Send Request below.</p>
                </div>
              )}
            </div>
          ) : (
            <Pre className="text-xs !mt-0">
              <code>{sampleTab === 'curl' ? data.request?.bash : sampleTab === 'JavaScript' ? data.request?.javascript : data.request?.go}</code>
            </Pre>
          )}
        </div>
      </div>

      {/* ── Send button (try mode) ── */}
      {isTryMode && (
        <div className="flex-none space-y-2">
          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/5 dark:bg-red-500/10 px-3 py-2 flex items-center gap-2">
              <AlertCircle size={16} className="text-red-500 flex-none" />
              <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
            </div>
          )}
          <button
            onClick={handleSend}
            disabled={loading}
            data-send-btn
            className="w-full py-2.5 bg-fd-primary text-sm font-semibold rounded-lg hover:opacity-90 active:scale-[0.99] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-md"
          >
            {loading
              ? <><Loader2 size={16} className="animate-spin" /> Sending…</>
              : <><Send size={16} /> Send Request</>
            }
          </button>
        </div>
      )}

      {/* ── Response section ── */}
      <div
        className={`rounded-lg border border-fd-border border-l-[3px] bg-fd-card flex flex-col overflow-hidden flex-1 min-h-0 ${
          isTryMode && response ? getResponseBorderClass(response.status) : 'border-l-emerald-500'
        }`}
        style={{ minHeight: '140px' }}
      >
        <div className="px-3 py-2.5 border-b border-fd-border bg-fd-muted/20 flex-none flex items-center justify-between gap-3 min-h-[40px]">
          <h3 className="text-xs font-bold uppercase tracking-wide text-emerald-600 dark:text-emerald-400 flex-none">
            Response
          </h3>
          {isTryMode && response ? (
            <div className="flex items-center gap-2.5 flex-none">
              <span className={`text-sm font-mono font-bold px-2 py-1 rounded border ${getStatusBadgeClass(response.status, true)}`}>
                {response.status}
              </span>
              <span className="text-xs text-fd-muted-foreground">{response.statusText}</span>
              <HeaderCopyButton
                getText={() =>
                  typeof response.body === 'string'
                    ? response.body
                    : JSON.stringify(response.body, null, 2)
                }
              />
            </div>
          ) : (
            <div className="flex items-center gap-1.5 flex-wrap justify-end flex-1 min-w-0 ml-2">
              {statusCodes.map((code) => (
                <button
                  key={code}
                  onClick={() => setResponseTab(code)}
                  className={`text-xs px-3 py-1.5 rounded-md font-medium transition-all min-h-[32px] ${getStatusBadgeClass(code, responseTab === code)}`}
                >
                  {code}
                </button>
              ))}
              {responseTab && data.responses?.[responseTab]?.json?.trim() && (
                <HeaderCopyButton
                  getText={() => data.responses?.[responseTab]?.json}
                />
              )}
            </div>
          )}
        </div>

        <div className="overflow-y-auto overflow-x-auto code-samples-scroll flex-1 min-h-0" style={{ overscrollBehavior: 'contain' }}>
          {isTryMode && response ? (
            <div className="p-3">
              <div className="rounded-md bg-fd-muted/20 border border-fd-border/50 p-3 overflow-x-auto">
                <ColorizedJson
                  value={typeof response.body === 'string'
                    ? response.body
                    : JSON.stringify(response.body, null, 2)}
                />
              </div>
            </div>
          ) : isTryMode ? (
            <div className="flex flex-col items-center justify-center min-h-[100px] gap-2.5 p-4 opacity-60">
              <Send size={24} className="text-fd-muted-foreground" />
              <p className="text-xs text-fd-muted-foreground text-center">
                Click <span className="font-semibold text-fd-foreground">Send Request</span> to see the response
              </p>
            </div>
          ) : (
            (() => {
              const resp = data.responses?.[responseTab];
              const bodyStr = resp?.json?.trim();
              return bodyStr ? (
                <Pre className="text-xs !mt-0">
                  <code className="language-json">{resp!.json}</code>
                </Pre>
              ) : (
                <div className="text-xs text-fd-muted-foreground p-4">
                  {resp?.description || 'No response body'}
                </div>
              );
            })()
          )}
        </div>
      </div>
    </div>
  );
}
