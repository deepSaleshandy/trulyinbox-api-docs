import { defineDocs, defineConfig } from 'fumadocs-mdx/config';

export const { docs, meta } = defineDocs({
  dir: 'content/docs',
});

export const { docs: apiDocs, meta: apiMeta } = defineDocs({
  dir: 'content/api-reference',
});

export default defineConfig();
