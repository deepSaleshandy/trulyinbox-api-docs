import { writeFileSync } from 'fs';

const SPEC_URL = process.env.SPEC_URL;

if (!SPEC_URL || SPEC_URL.trim() === '') {
  console.error('Error: SPEC_URL environment variable is required but not set.');
  process.exit(1);
}

console.log(`Fetching OpenAPI spec from ${SPEC_URL}...`);

const response = await fetch(SPEC_URL);

if (!response.ok) {
  console.error(`Failed to fetch spec: ${response.status} ${response.statusText}`);
  process.exit(1);
}

const spec = await response.json();

const specJson = JSON.stringify(spec, null, 2);
writeFileSync('openapi.json', specJson);
writeFileSync('public/openapi.json', specJson);

const tagCount = spec.tags?.length ?? 0;
const pathCount = Object.keys(spec.paths ?? {}).length;

console.log(`✓ Saved openapi.json (${tagCount} tags, ${pathCount} paths)`);
