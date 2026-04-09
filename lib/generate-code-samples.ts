import type { OpenAPIV3 } from 'openapi-types';

export interface ResponseSampleData {
  json: string;
  typescript?: string;
  description: string;
}

export interface CodeSamplesData {
  request: {
    bash: string;
    javascript: string;
    go: string;
  };
  responses: Record<string, ResponseSampleData>;
}

/**
 * Generate sample JSON from OpenAPI schema.
 * Handles: object, array, string, number, integer, boolean,
 *          allOf / oneOf / anyOf, schemas without explicit type,
 *          and schemas that only carry an `example` field.
 */
export function generateSampleFromSchema(
  schema: OpenAPIV3.SchemaObject
): unknown {
  // Top-level example wins
  if (schema.example !== undefined) {
    return schema.example;
  }

  // allOf — merge all sub-schemas into one object sample
  if (schema.allOf) {
    const merged: Record<string, unknown> = {};
    const mergedProps: Record<string, OpenAPIV3.SchemaObject | OpenAPIV3.ReferenceObject> = {};
    for (const sub of schema.allOf) {
      if ('$ref' in sub) continue;
      const s = sub as OpenAPIV3.SchemaObject;
      if (s.example !== undefined) return s.example;
      if (s.properties) Object.assign(mergedProps, s.properties);
    }
    for (const [key, prop] of Object.entries(mergedProps)) {
      if (prop && typeof prop === 'object' && !('$ref' in prop)) {
        merged[key] = generateSampleFromSchema(prop as OpenAPIV3.SchemaObject);
      }
    }
    return merged;
  }

  // oneOf / anyOf — use first concrete sub-schema
  const compositeKey = (schema.oneOf ?? schema.anyOf);
  if (compositeKey) {
    for (const sub of compositeKey) {
      if ('$ref' in sub) continue;
      return generateSampleFromSchema(sub as OpenAPIV3.SchemaObject);
    }
    return null;
  }

  // Object (explicit type OR inferred from properties)
  if (schema.type === 'object' || (!schema.type && schema.properties)) {
    const sample: Record<string, unknown> = {};
    if (schema.properties) {
      for (const [key, prop] of Object.entries(schema.properties)) {
        if (prop && typeof prop === 'object' && !('$ref' in prop)) {
          sample[key] = generateSampleFromSchema(prop as OpenAPIV3.SchemaObject);
        }
      }
    }
    return sample;
  }

  if (schema.type === 'array') {
    if (schema.items && typeof schema.items === 'object' && !('$ref' in schema.items)) {
      return [generateSampleFromSchema(schema.items as OpenAPIV3.SchemaObject)];
    }
    return [];
  }

  if (schema.type === 'string')  return schema.enum?.[0] ?? 'string';
  if (schema.type === 'number' || schema.type === 'integer') return schema.enum?.[0] ?? 0;
  if (schema.type === 'boolean') return false;

  return null;
}

/**
 * Generate response samples for all status codes from operation.
 */
export function generateResponseSamples(
  operation: OpenAPIV3.OperationObject
): Record<string, ResponseSampleData> {
  const samples: Record<string, ResponseSampleData> = {};

  if (!operation.responses) return samples;

  for (const [statusCode, responseOrRef] of Object.entries(operation.responses)) {
    if ('$ref' in responseOrRef) continue;

    const response = responseOrRef as OpenAPIV3.ResponseObject;
    const content = response.content;

    // No body (204, etc.)
    if (!content || Object.keys(content).length === 0) {
      samples[statusCode] = {
        json: '',
        description: response.description || `${statusCode} response`,
      };
      continue;
    }

    const jsonContent = content['application/json'];
    if (!jsonContent || !jsonContent.schema) {
      samples[statusCode] = {
        json: '',
        description: response.description || `${statusCode} response`,
      };
      continue;
    }

    if ('$ref' in jsonContent.schema) {
      samples[statusCode] = {
        json: '',
        description: response.description || `${statusCode} response`,
      };
      continue;
    }

    const schema = jsonContent.schema as OpenAPIV3.SchemaObject;
    const sample = generateSampleFromSchema(schema);

    samples[statusCode] = {
      json: sample !== null && sample !== undefined
        ? JSON.stringify(sample, null, 2)
        : '',
      description: response.description || `${statusCode} response`,
    };
  }

  return samples;
}
