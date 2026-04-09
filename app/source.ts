import { docs, meta, apiDocs, apiMeta } from '@/.source';
import { loader } from 'fumadocs-core/source';
import { createMDXSource } from 'fumadocs-mdx';

export const source = loader({
  baseUrl: '/docs',
  source: createMDXSource(docs, meta),
});

export const openapiSource = loader({
  baseUrl: '/api-reference',
  source: createMDXSource(apiDocs, apiMeta),
});
