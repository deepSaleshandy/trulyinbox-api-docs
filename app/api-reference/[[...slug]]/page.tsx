import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { OpenAPIV3 } from "openapi-types";

import {
  DocsPage,
  DocsBody,
  DocsTitle,
  DocsDescription,
} from "fumadocs-ui/page";
import { openapiSource } from "@/app/source";
import { createOpenAPI } from "fumadocs-openapi/server";
import { getOpenAPISpec } from "@/lib/openapi-loader";
import { CodeSamplesSidebar } from '@/components/code-samples-sidebar';
import { TryItOutTrigger } from '@/components/try-it-out-trigger';
import { ApiResponsesSection } from '@/components/api-responses-section';
import { generateResponseSamples, generateSampleFromSchema, type CodeSamplesData } from '@/lib/generate-code-samples';

const openapi = createOpenAPI();
const APIPage = openapi.APIPage;

export const revalidate = 3600; // 1 hour - matches cache revalidation

/**
 * Generate code samples from OpenAPI operation
 */
async function generateCodeSamplesData(
  spec: OpenAPIV3.Document,
  operation: OpenAPIV3.OperationObject,
  path: string,
  method: string
): Promise<CodeSamplesData | null> {
  try {
    // Get base URL from spec — may be empty during build time (no API_BASE_URL)
    const baseUrl = spec.servers?.[0]?.url ?? '';

    // Generate request samples (simplified - fumadocs has this built-in)
    const url = `${baseUrl}${path}`;
    const methodUpper = method.toUpperCase();

    // Resolve request body schema sample
    let requestBodySample: unknown = null;
    if (operation.requestBody) {
      const requestBody = operation.requestBody as OpenAPIV3.RequestBodyObject;
      const jsonContent = requestBody.content?.['application/json'];
      if (jsonContent?.schema && !('$ref' in jsonContent.schema)) {
        requestBodySample = generateSampleFromSchema(jsonContent.schema as OpenAPIV3.SchemaObject);
      } else {
        requestBodySample = {};
      }
    }
    const requestBodyJson = requestBodySample !== null
      ? JSON.stringify(requestBodySample, null, 2)
      : null;

    // Generate bash (cURL) sample
    let bashSample = `curl -X ${methodUpper} \\\n  "${url}"`;
    // bashSample += ` \\\n  -H "Authorization: Bearer YOUR_API_KEY"`;
    bashSample += ` \\\n  -H "X-Api-Key: YOUR_API_KEY"`;
    if (requestBodyJson !== null) {
      bashSample += ` \\\n  -H "Content-Type: application/json"`;
      bashSample += ` \\\n  -d '${requestBodyJson}'`;
    }

    // Generate JavaScript (fetch) sample
    // let jsSample = `fetch("${url}", {\n  method: "${methodUpper}",\n  headers: {\n    "Authorization": "Bearer YOUR_API_KEY"`;
    let jsSample = `fetch("${url}", {\n  method: "${methodUpper}",\n  headers: {\n    "X-Api-Key": "YOUR_API_KEY"`;
    if (requestBodyJson !== null) {
      jsSample += `,\n    "Content-Type": "application/json"`;
    }
    jsSample += `\n  }`;
    if (requestBodyJson !== null) {
      jsSample += `,\n  body: JSON.stringify(${requestBodyJson})`;
    }
    jsSample += `\n})`;

    // Generate Go sample
    let goSample: string;
    if (requestBodyJson !== null) {
      goSample = `package main\n\nimport (\n  "bytes"\n  "encoding/json"\n  "net/http"\n)\n\nfunc main() {\n  body, _ := json.Marshal(${requestBodyJson})\n  req, _ := http.NewRequest("${methodUpper}", "${url}", bytes.NewBuffer(body))\n  // req.Header.Add("Authorization", "Bearer YOUR_API_KEY")\n  req.Header.Add("X-Api-Key", "YOUR_API_KEY")\n  req.Header.Add("Content-Type", "application/json")\n\n  client := &http.Client{}\n  resp, _ := client.Do(req)\n  defer resp.Body.Close()\n}`;
    } else {
      goSample = `package main\n\nimport (\n  "net/http"\n)\n\nfunc main() {\n  req, _ := http.NewRequest("${methodUpper}", "${url}", nil)\n  // req.Header.Add("Authorization", "Bearer YOUR_API_KEY")\n  req.Header.Add("X-Api-Key", "YOUR_API_KEY")\n\n  client := &http.Client{}\n  resp, _ := client.Do(req)\n  defer resp.Body.Close()\n}`;
    }

    // Generate response samples
    const responses = generateResponseSamples(operation);

    return {
      request: {
        bash: bashSample,
        javascript: jsSample,
        go: goSample,
      },
      responses,
    };
  } catch (error) {
    console.error('Failed to generate code samples:', error);
    return null;
  }
}

interface Props {
  params: Promise<{ slug?: string[] }>;
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const page = openapiSource.getPage(slug);

  if (!page) {
    notFound();
  }

  // Type assertion for operations frontmatter (added via schema extension)
  const pageData = page.data as typeof page.data & {
    operations?: Array<{ path: string; method: string }>;
  };

  // Check if this is a documentation page (no operations required)
  // This is the introduction page that contains all the getting started info
  const documentationPages = ['introduction'];
  const isDocumentationPage = slug && documentationPages.includes(slug[0]);

  // If no frontmatter operations defined, render as a plain MDX page.
  // This covers both explicit documentation pages and category-overview pages
  // (e.g. analytics.mdx, tasks.mdx) whose <APIPage> operations are embedded
  // in the MDX body rather than in frontmatter.
  if (isDocumentationPage || !pageData.operations?.length) {
    const MDX = page.data.body;

    // Category-overview pages embed <APIPage document={"./openapi.json"} ...>
    // directly in their MDX body. We intercept the document prop and replace
    // the string path with the pre-loaded spec object so static rendering works.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let mdxComponents: Record<string, any> | undefined;
    if (!isDocumentationPage) {
      const spec = await getOpenAPISpec();
      const apiBaseUrl = process.env.API_BASE_URL ?? spec.servers?.[0]?.url ?? '';
      const specWithDefaults = {
        ...spec,
        servers: [{ url: apiBaseUrl }],
        info: spec.info || { title: "TrulyInbox Partnership API", version: "1.0.0" },
        components: spec.components || {},
      } as OpenAPIV3.Document;

      // Wrap APIPage so that when MDX passes document="./openapi.json" (string),
      // we substitute the already-loaded spec object.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const WrappedAPIPage = (props: Record<string, any>) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return <APIPage {...(props as any)} document={specWithDefaults} />;
      };
      mdxComponents = { APIPage: WrappedAPIPage };
    }

    return (
      <DocsPage toc={page.data.toc || []} full={false}>
        <DocsBody>
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          <MDX components={mdxComponents as any} />
        </DocsBody>
      </DocsPage>
    );
  }

  // Validate operation structure
  pageData.operations.forEach((op) => {
    if (!op.path || !op.method) {
      throw new Error(
        `Invalid operation in ${page.file.path}: missing path or method`,
      );
    }
  });

  // Load OpenAPI spec dynamically
  const spec = await getOpenAPISpec();

  // Verify operation exists in spec
  const operation =
    spec.paths?.[pageData.operations[0].path]?.[pageData.operations[0].method];
  if (!operation) {
    console.error(
      `Operation not found in spec: ${pageData.operations[0].method.toUpperCase()} ${pageData.operations[0].path}`,
    );
    notFound();
  }

  const apiBaseUrl = process.env.API_BASE_URL ?? spec.servers?.[0]?.url ?? '';

  const specWithDefaults = {
    ...spec,
    servers: [{ url: apiBaseUrl }],
    info: spec.info || { title: "TrulyInbox Partnership API", version: "1.0.0" },
    components: spec.components || {},
  } as OpenAPIV3.Document;

  // Generate code samples for API endpoints (not documentation pages)
  const firstOperation = pageData.operations[0];
  const codeSamplesData = await generateCodeSamplesData(
    specWithDefaults,
    operation,
    firstOperation.path,
    firstOperation.method
  );

  const sidebarData = codeSamplesData || {
    request: { bash: '', javascript: '', go: '' },
    responses: {},
  };

  const baseUrl = apiBaseUrl;

  return (
    <DocsPage
      toc={[]}
      full={false}
      tableOfContent={{
        enabled: true,
        component: <CodeSamplesSidebar data={sidebarData} operation={operation} path={firstOperation.path} method={firstOperation.method} baseUrl={baseUrl} />,
      }}
    >
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription>{page.data.description}</DocsDescription>
      <DocsBody>
        <TryItOutTrigger method={firstOperation.method} path={firstOperation.path} />
        <div data-api-content>
          <APIPage
            document={specWithDefaults}
            operations={pageData.operations.map((op) => ({
              path: op.path,
              method: op.method as OpenAPIV3.HttpMethods,
            }))}
            hasHead={true}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            renderer={{ APIPlayground: () => null, APIExample: () => null } as any}
          />
        </div>
        {sidebarData.responses && Object.keys(sidebarData.responses).length > 0 && (
          <ApiResponsesSection responses={sidebarData.responses} />
        )}
      </DocsBody>
    </DocsPage>
  );
}

export async function generateStaticParams() {
  // Skip pre-rendering at build time when runtime env vars are not available.
  // Pages are rendered on-demand at runtime once SPEC_URL and API_BASE_URL are set.
  if (!process.env.API_BASE_URL || !process.env.SPEC_URL) {
    return [];
  }
  return openapiSource.generateParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = openapiSource.getPage(slug);
  if (!page) notFound();

  return {
    title: `${page.data.title} — TrulyInbox Partnership API`,
    description: page.data.description,
  };
}
