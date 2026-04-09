import { readFile, writeFile } from 'fs/promises';

/**
 * Fix OpenAPI spec responses that use Swagger 2.0 format
 * Converts: response.schema -> response.content['application/json'].schema
 */
async function fixOpenAPIResponses() {
  const content = await readFile('openapi.json', 'utf-8');
  const spec = JSON.parse(content);

  let fixedCount = 0;

  for (const [path, pathItem] of Object.entries(spec.paths)) {
    for (const [method, operation] of Object.entries(pathItem)) {
      if (typeof operation === 'object' && operation.responses) {
        for (const [code, response] of Object.entries(operation.responses)) {
          // Check if response has 'schema' directly (Swagger 2.0 format)
          if (response.schema) {
            console.log(`Fixing ${method.toUpperCase()} ${path} - response ${code}`);

            // If content doesn't exist, create it from schema
            if (!response.content) {
              response.content = {
                'application/json': {
                  schema: response.schema,
                },
              };
            }

            // Remove the old 'schema' field (it shouldn't exist in OpenAPI 3.0)
            delete response.schema;

            fixedCount++;
          }
        }
      }
    }
  }

  if (fixedCount > 0) {
    await writeFile('openapi.json', JSON.stringify(spec, null, 2), 'utf-8');
    console.log(`\n✓ Fixed ${fixedCount} response(s)`);
  } else {
    console.log('No responses needed fixing');
  }
}

fixOpenAPIResponses().catch(console.error);
