import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contentDir = path.join(__dirname, '../content/api-reference');

function processFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');

  // Match frontmatter block
  const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);

  if (!frontmatterMatch) {
    console.log(`No frontmatter found in ${filePath}`);
    return;
  }

  const [, frontmatter, body] = frontmatterMatch;

  // Check if _openapi field exists
  if (!frontmatter.includes('_openapi:')) {
    return;
  }

  // Remove _openapi field and its content
  const lines = frontmatter.split('\n');
  const newLines = [];
  let skipUntilUnindent = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.startsWith('_openapi:')) {
      skipUntilUnindent = true;
      continue;
    }

    if (skipUntilUnindent) {
      // Check if line is unindented (not part of _openapi)
      if (line.length > 0 && !line.startsWith(' ') && !line.startsWith('\t')) {
        skipUntilUnindent = false;
        newLines.push(line);
      }
      // Skip indented lines (part of _openapi)
      continue;
    }

    newLines.push(line);
  }

  // Reconstruct the file
  const newFrontmatter = newLines.join('\n');
  const newContent = `---\n${newFrontmatter}\n---\n${body}`;

  fs.writeFileSync(filePath, newContent);
  console.log(`Removed _openapi from ${filePath}`);
}

function processDirectory(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      processDirectory(fullPath);
    } else if (entry.isFile() && entry.name.endsWith('.mdx')) {
      processFile(fullPath);
    }
  }
}

processDirectory(contentDir);
console.log('Done removing _openapi frontmatter from all MDX files');
