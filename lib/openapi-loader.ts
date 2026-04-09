import { unstable_cache } from 'next/cache';
import SwaggerParser from '@apidevtools/swagger-parser';

export type OpenAPIDocument = Record<string, any>;

/**
 * Fix common OpenAPI spec issues for fumadocs-openapi compatibility
 */
function fixOpenAPISpec(spec: any): any {
  // Fix 1: Unclosed HTML tags in descriptions (MDX compatibility)
  let specString = JSON.stringify(spec);
  specString = specString.replace(/<br>(?!\s*\/)/g, '<br />');
  spec = JSON.parse(specString);

  // Fix 2: Escape curly braces in HTML descriptions to prevent MDX/JSX errors
  function escapeHtmlCurlyBraces(html: string): string {
    if (!html || typeof html !== 'string') return html;
    return html.replace(/{([^}]+)}/g, '&#123;$1&#125;');
  }

  if (spec.paths) {
    Object.keys(spec.paths).forEach((path) => {
      Object.keys(spec.paths[path]).forEach((method) => {
        const operation = spec.paths[path][method];

        if (operation?.description) {
          operation.description = escapeHtmlCurlyBraces(operation.description);
        }

        if (operation?.responses) {
          Object.keys(operation.responses).forEach((status) => {
            const response = operation.responses[status];
            if (response?.description) {
              response.description = escapeHtmlCurlyBraces(response.description);
            }
          });
        }

        if (operation?.parameters) {
          operation.parameters.forEach((param: any) => {
            if (param?.description) {
              param.description = escapeHtmlCurlyBraces(param.description);
            }
          });
        }
      });
    });
  }

  return spec;
}

export const getOpenAPISpec = unstable_cache(
  async (): Promise<OpenAPIDocument> => {
    // When SPEC_URL is set to a valid URL, attempt remote fetch
    let validSpecUrl: string | null = null;
    try {
      if (process.env.SPEC_URL && process.env.SPEC_URL.trim() !== '') {
        new URL(process.env.SPEC_URL); // validate before using
        validSpecUrl = process.env.SPEC_URL;
      }
    } catch {
      console.log(`SPEC_URL is not a valid URL ("${process.env.SPEC_URL}") — using local spec`);
    }

    if (validSpecUrl) {
      const response = await fetch(validSpecUrl, {
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: Failed to fetch OpenAPI spec from ${validSpecUrl}`);
      }

      const contentType = response.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json') && !contentType.includes('text/plain')) {
        const preview = await response.text();
        throw new Error(
          `SPEC_URL returned non-JSON content-type "${contentType}" from ${validSpecUrl}. ` +
          `Response starts with: ${preview.slice(0, 120)}. ` +
          `Ensure SPEC_URL points to the raw JSON endpoint (e.g. /api-doc-json), not the Swagger UI HTML page.`
        );
      }

      let spec = await response.json();
      spec = fixOpenAPISpec(spec);

      if (!spec.paths || !spec.openapi) {
        throw new Error('Invalid OpenAPI spec structure: missing paths or openapi field');
      }

      const dereferenced = await SwaggerParser.dereference(spec);
      return dereferenced as OpenAPIDocument;
    }

    // Build time: SPEC_URL not set — use committed local spec
    const fs = await import('fs/promises');
    const path = await import('path');

    const processedPath = path.join(process.cwd(), 'public', 'openapi-processed.json');
    try {
      const processedContent = await fs.readFile(processedPath, 'utf-8');
      return JSON.parse(processedContent) as OpenAPIDocument;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') {
        console.warn('openapi-processed.json unreadable, falling back to openapi.json:', e);
      }
    }

    const publicPath = path.join(process.cwd(), 'public', 'openapi.json');
    const fileContent = await fs.readFile(publicPath, 'utf-8');
    let localSpec = JSON.parse(fileContent);
    localSpec = fixOpenAPISpec(localSpec);
    if (!localSpec.paths || !localSpec.openapi) {
      throw new Error('Invalid local OpenAPI spec: missing paths or openapi field');
    }
    return (await SwaggerParser.dereference(localSpec)) as OpenAPIDocument;
  },
  ['openapi-spec-v3'],
  {
    revalidate: 3600,
    tags: ['openapi'],
  }
);
