#!/usr/bin/env node

/**
 * Fix incorrect array item schemas in OpenAPI spec
 *
 * Problem: Some array properties have items: { type: "array" } which should be items: { type: "string" }
 * This causes fumadocs-openapi to fail with "Invalid value used as weak map key" and
 * "Cannot read properties of undefined (reading 'nullable')" errors.
 *
 * Affected properties in GetAllEmailAccountDto:
 * - sequenceIds
 * - clientIds
 * - addedBy
 */

import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..');

const files = [
  join(rootDir, 'openapi.json'),
  join(rootDir, 'public/openapi.json')
];

let totalFixes = 0;

files.forEach(filePath => {
  console.log(`\nProcessing: ${filePath}`);

  try {
    // Read and parse JSON
    const content = readFileSync(filePath, 'utf8');
    const spec = JSON.parse(content);

    // Fix GetAllEmailAccountDto schema
    if (spec.components?.schemas?.GetAllEmailAccountDto) {
      const schema = spec.components.schemas.GetAllEmailAccountDto;
      let fixes = 0;

      // Fix sequenceIds
      if (schema.properties?.sequenceIds?.items?.type === 'array') {
        console.log(`  Fixing sequenceIds: items.type "array" → "string"`);
        schema.properties.sequenceIds.items.type = 'string';
        fixes++;
      }

      // Fix clientIds
      if (schema.properties?.clientIds?.items?.type === 'array') {
        console.log(`  Fixing clientIds: items.type "array" → "string"`);
        schema.properties.clientIds.items.type = 'string';
        fixes++;
      }

      // Fix addedBy
      if (schema.properties?.addedBy?.items?.type === 'array') {
        console.log(`  Fixing addedBy: items.type "array" → "string"`);
        schema.properties.addedBy.items.type = 'string';
        fixes++;
      }

      console.log(`  Fixed ${fixes} array schemas in GetAllEmailAccountDto`);
      totalFixes += fixes;

      // Write back with proper formatting
      writeFileSync(filePath, JSON.stringify(spec, null, 2), 'utf8');
      console.log(`  ✓ File updated`);
    } else {
      console.log(`  ⚠ GetAllEmailAccountDto schema not found`);
    }

  } catch (error) {
    console.error(`  ✗ Error processing file:`, error.message);
    process.exit(1);
  }
});

console.log(`\n✓ Total fixes: ${totalFixes}`);
console.log(`✓ Array item schemas corrected\n`);
