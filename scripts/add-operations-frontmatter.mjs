import { readFile, writeFile, readdir } from 'fs/promises';
import { join } from 'path';
import YAML from 'yaml';

/**
 * Recursively find all .mdx files in a directory
 */
async function findMdxFiles(dir, files = []) {
  const entries = await readdir(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      await findMdxFiles(fullPath, files);
    } else if (entry.name.endsWith('.mdx')) {
      files.push(fullPath);
    }
  }

  return files;
}

/**
 * Parse frontmatter from MDX content
 */
function parseFrontmatter(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) return { data: {}, content };

  const [, frontmatter, body] = match;
  const data = YAML.parse(frontmatter) || {};

  return { data, content: body };
}

/**
 * Stringify frontmatter and content
 */
function stringifyFrontmatter(data, content) {
  const yaml = YAML.stringify(data);
  return `---\n${yaml}---\n${content}`;
}

/**
 * Extract operations from APIPage component in MDX content
 */
function extractOperations(content) {
  // Match <APIPage ... operations={[...]} />
  const apiPageRegex = /<APIPage[^>]*operations=\{(\[[^\]]+\])\}[^>]*\/>/;
  const match = content.match(apiPageRegex);

  if (!match) return null;

  try {
    // Clean up the operations array string and parse it
    const operationsStr = match[1]
      .replace(/\s+/g, ' ')
      .replace(/'/g, '"')
      .replace(/(\w+):/g, '"$1":'); // Quote object keys

    return JSON.parse(operationsStr);
  } catch (error) {
    console.error('Failed to parse operations:', error);
    return null;
  }
}

/**
 * Update a single MDX file with operations frontmatter
 */
async function updateFile(filePath) {
  const content = await readFile(filePath, 'utf-8');
  const { data, content: mdxContent } = parseFrontmatter(content);

  // Skip if operations already exist
  if (data.operations) {
    console.log(`✓ ${filePath} - already has operations`);
    return;
  }

  // Extract operations from content
  const operations = extractOperations(mdxContent);

  if (!operations) {
    console.log(`⚠ ${filePath} - no operations found`);
    return;
  }

  // Add operations to frontmatter
  data.operations = operations;

  // Write back to file
  const updated = stringifyFrontmatter(data, mdxContent);
  await writeFile(filePath, updated, 'utf-8');

  console.log(`✓ ${filePath} - added ${operations.length} operation(s)`);
}

/**
 * Main function
 */
async function main() {
  const files = await findMdxFiles('content/api-reference');

  console.log(`Found ${files.length} API reference files\n`);

  for (const file of files) {
    try {
      await updateFile(file);
    } catch (error) {
      console.error(`✗ ${file} - error:`, error.message);
    }
  }

  console.log('\nDone!');
}

main().catch(console.error);
