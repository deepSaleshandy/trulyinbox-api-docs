import { generateFiles } from 'fumadocs-openapi';
import fs from 'fs';
import SwaggerParser from '@apidevtools/swagger-parser';

// The root tags array may be empty; populate it from operation tags
const spec = JSON.parse(fs.readFileSync('./openapi.json', 'utf8'));
if (!spec.tags || spec.tags.length === 0) {
  const tagSet = new Set();
  for (const path of Object.values(spec.paths || {})) {
    for (const method of Object.values(path)) {
      method.tags?.forEach(t => tagSet.add(t));
    }
  }
  spec.tags = [...tagSet].map(name => ({ name }));
  fs.writeFileSync('./openapi.json', JSON.stringify(spec, null, 2));
  console.log(`Populated ${spec.tags.length} root tags from operations`);
}

await generateFiles({
  input: ['./openapi.json'],
  output: './content/api-reference',
  per: 'tag',
});

// Keep ./openapi.json (relative path) so server-side readFiles() resolves it
// from process.cwd() (project root). The client playground gets servers from SSR output.
console.log('MDX files generated with document path ./openapi.json');

function fixSpec(spec) {
  let specString = JSON.stringify(spec);
  specString = specString.replace(/<br>(?!\s*\/)/g, '<br />');
  spec = JSON.parse(specString);

  if (spec.components?.schemas?.GetAllEmailAccountDto) {
    const schema = spec.components.schemas.GetAllEmailAccountDto;
    if (schema.properties?.sequenceIds?.items?.type === 'array') schema.properties.sequenceIds.items.type = 'string';
    if (schema.properties?.clientIds?.items?.type === 'array') schema.properties.clientIds.items.type = 'string';
    if (schema.properties?.addedBy?.items?.type === 'array') schema.properties.addedBy.items.type = 'string';
  }

  function escapeHtmlCurlyBraces(html) {
    if (!html || typeof html !== 'string') return html;
    return html.replace(/{([^}]+)}/g, '&#123;$1&#125;');
  }

  if (spec.paths) {
    Object.keys(spec.paths).forEach((path) => {
      Object.keys(spec.paths[path]).forEach((method) => {
        const operation = spec.paths[path][method];
        if (operation?.description) operation.description = escapeHtmlCurlyBraces(operation.description);
        if (operation?.responses) {
          Object.keys(operation.responses).forEach((status) => {
            const response = operation.responses[status];
            if (response?.description) response.description = escapeHtmlCurlyBraces(response.description);
          });
        }
        if (operation?.parameters) {
          operation.parameters.forEach((param) => {
            if (param?.description) param.description = escapeHtmlCurlyBraces(param.description);
          });
        }
      });
    });
  }
  return spec;
}

// Pre-process spec: dereference $refs and apply fixes so the runtime loader
// reads a ready-made file instead of doing expensive work on cold start.
console.log('Pre-processing spec (dereferencing $refs)...');
const rawSpecForProcessing = JSON.parse(fs.readFileSync('./openapi.json', 'utf8'));
const fixedSpec = fixSpec(rawSpecForProcessing);
if (!fixedSpec.paths || !fixedSpec.openapi) {
  throw new Error('Invalid spec for pre-processing: missing paths or openapi field');
}
const processedSpec = await SwaggerParser.dereference(fixedSpec);
fs.writeFileSync('./public/openapi-processed.json', JSON.stringify(processedSpec));
console.log('✓ Saved public/openapi-processed.json (pre-processed, dereferenced)');
