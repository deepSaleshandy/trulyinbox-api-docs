#!/usr/bin/env node

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONTENT_DIR = path.join(__dirname, '../content/api-reference');

// Frontmatter schema for validation
const FrontmatterSchema = z.object({
  title: z.string(),
  description: z.string().optional(),
  method: z.enum(['GET', 'POST', 'PUT', 'DELETE', 'PATCH']).optional(),
  operations: z.array(
    z.object({
      path: z.string(),
      method: z.enum(['get', 'post', 'put', 'delete', 'patch']),
    })
  ),
});

// Parse CLI arguments
const args = process.argv.slice(2);
const flags = {
  migrate: args.includes('--migrate'),
  dryRun: args.includes('--dry-run'),
  category: args.find(arg => arg.startsWith('--category='))?.split('=')[1],
};

console.log('MDX Generator Configuration:', flags);

/**
 * Parse MDX frontmatter
 */
function parseFrontmatter(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return null;

  const frontmatter = {};
  const lines = match[1].split('\n');

  let currentKey = null;
  let currentValue = null;
  let isArray = false;
  let skipNested = false;

  for (const line of lines) {
    // Check if we're entering a nested structure (starts with at least 2 spaces and contains a key)
    if (line.match(/^  [a-zA-Z_]/)) {
      // If we have a pending key without value, it's a nested object - skip it
      if (currentKey && !currentValue && !isArray) {
        skipNested = true;
        frontmatter[currentKey] = null;
        currentKey = null;
      }
    }

    // Reset skip nested when we get back to root level
    if (!line.startsWith(' ') && line.trim()) {
      skipNested = false;
    }

    if (skipNested) continue;

    if (line.startsWith('  - ')) {
      // Array item
      if (!isArray) {
        currentValue = [];
        isArray = true;
      }
      currentValue.push(line.substring(4).trim());
    } else if (line.includes(':') && !line.startsWith(' ')) {
      // Save previous key if exists
      if (currentKey) {
        frontmatter[currentKey] = currentValue;
      }

      const [key, ...valueParts] = line.split(':');
      currentKey = key.trim();
      const value = valueParts.join(':').trim();

      if (value) {
        // Remove quotes if present, skip YAML multiline indicators
        if (value === '>' || value === '>-' || value === '|' || value === '|-') {
          currentValue = null;
          isArray = false;
        } else {
          currentValue = value.replace(/^["']|["']$/g, '');
          isArray = false;
        }
      } else {
        currentValue = null;
        isArray = false;
      }
    } else if (line.trim() && currentKey && !currentValue && !isArray) {
      // Continuation of multiline value (only for non-indented lines)
      if (!line.startsWith(' ')) {
        currentValue = line.trim();
      }
    }
  }

  // Save last key
  if (currentKey) {
    frontmatter[currentKey] = currentValue;
  }

  return frontmatter;
}

/**
 * Extract operations from <APIPage> component
 */
function extractOperations(content) {
  const match = content.match(/<APIPage[^>]*operations=\{(\[.*?\])\}/s);
  if (!match) return null;

  try {
    // Clean up the JSON-like string
    const opsStr = match[1]
      .replace(/"/g, '"')
      .replace(/"/g, '"');

    const operations = JSON.parse(opsStr);
    return operations;
  } catch (error) {
    console.error('Failed to parse operations:', error);
    return null;
  }
}

/**
 * Generate minimal MDX content
 */
function generateMinimalMDX(frontmatter) {
  const lines = ['---'];

  // Add title
  lines.push(`title: ${frontmatter.title}`);

  // Add description if exists
  if (frontmatter.description) {
    lines.push(`description: ${frontmatter.description}`);
  }

  // Add method if exists (from old format)
  if (frontmatter.method) {
    lines.push(`method: ${frontmatter.method}`);
  }

  // Add operations array
  lines.push('operations:');
  frontmatter.operations.forEach((op) => {
    lines.push(`  - path: ${op.path}`);
    lines.push(`    method: ${op.method}`);
  });

  lines.push('---');
  lines.push(''); // Empty line after frontmatter

  return lines.join('\n');
}

/**
 * Process a single MDX file
 */
async function processMDXFile(filePath) {
  const content = await fs.readFile(filePath, 'utf-8');

  // Parse existing frontmatter
  const frontmatter = parseFrontmatter(content);
  if (!frontmatter) {
    throw new Error(`No frontmatter found in ${filePath}`);
  }

  // Extract operations from content if not in frontmatter
  let operations = frontmatter.operations;
  if (!operations) {
    operations = extractOperations(content);
  }

  if (!operations || operations.length === 0) {
    throw new Error(`No operations found in ${filePath}`);
  }

  // Build new frontmatter object
  const newFrontmatter = {
    title: frontmatter.title,
    description: frontmatter.description,
    method: frontmatter.method ? frontmatter.method.toUpperCase() : undefined,
    operations: Array.isArray(operations[0])
      ? operations
      : operations.map((op) => ({
          path: typeof op === 'string' ? op : op.path,
          method: (op.method || frontmatter.method || 'get').toLowerCase(),
        })),
  };

  // Validate with Zod
  try {
    FrontmatterSchema.parse(newFrontmatter);
  } catch (error) {
    console.error(`Validation failed for ${filePath}:`, error.errors);
    throw error;
  }

  // Generate minimal MDX
  const minimalContent = generateMinimalMDX(newFrontmatter);

  return {
    filePath,
    originalContent: content,
    newContent: minimalContent,
    frontmatter: newFrontmatter,
  };
}

/**
 * Process directory recursively
 */
async function processDirectory(dirPath, category = null) {
  const results = [];
  const entries = await fs.readdir(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);

    if (entry.isDirectory()) {
      // Skip if category filter doesn't match
      if (category && entry.name !== category) {
        continue;
      }

      const subResults = await processDirectory(fullPath, null);
      results.push(...subResults);
    } else if (entry.isFile() && entry.name.endsWith('.mdx')) {
      try {
        const result = await processMDXFile(fullPath);
        results.push(result);
      } catch (error) {
        console.error(`Error processing ${fullPath}:`, error.message);
        results.push({ filePath: fullPath, error: error.message });
      }
    }
  }

  return results;
}

/**
 * Main migration function
 */
async function migrate() {
  console.log('\n=== Starting Migration ===\n');

  // Process files
  const results = await processDirectory(CONTENT_DIR, flags.category);

  // Separate successful and failed
  const successful = results.filter((r) => !r.error);
  const failed = results.filter((r) => r.error);

  console.log(`\nProcessed ${results.length} files:`);
  console.log(`  ✓ Successful: ${successful.length}`);
  console.log(`  ✗ Failed: ${failed.length}\n`);

  if (failed.length > 0) {
    console.log('Failed files:');
    failed.forEach((f) => {
      console.log(`  - ${path.relative(CONTENT_DIR, f.filePath)}: ${f.error}`);
    });
    console.log('');
  }

  // Dry run - just show what would change
  if (flags.dryRun) {
    console.log('DRY RUN - No files will be modified\n');
    console.log('Sample conversion (first file):');
    if (successful.length > 0) {
      console.log('--- Original ---');
      console.log(successful[0].originalContent.substring(0, 200) + '...\n');
      console.log('--- New ---');
      console.log(successful[0].newContent);
    }
    return;
  }

  // Actually write files
  for (const result of successful) {
    await fs.writeFile(result.filePath, result.newContent, 'utf-8');
    console.log(`✓ Updated ${path.relative(CONTENT_DIR, result.filePath)}`);
  }

  console.log('\n=== Migration Complete ===\n');
}

// Run if --migrate flag is set
if (flags.migrate) {
  migrate().catch((error) => {
    console.error('Migration failed:', error);
    process.exit(1);
  });
} else {
  console.log('\nNo action specified. Use --migrate to convert files.\n');
  console.log('Options:');
  console.log('  --migrate          Convert MDX files to minimal format');
  console.log('  --dry-run          Preview changes without modifying files');
  console.log('  --category=<name>  Only process specific category\n');
}
