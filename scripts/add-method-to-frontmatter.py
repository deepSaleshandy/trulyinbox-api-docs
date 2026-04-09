#!/usr/bin/env python3
import os
import re

def add_method_to_frontmatter(filepath):
    """Add method field to MDX frontmatter"""
    with open(filepath, 'r') as f:
        content = f.read()

    # Extract method from operations
    method_match = re.search(r'"method":\s*"(\w+)"', content)
    if not method_match:
        return False

    method = method_match.group(1).upper()

    # Check if method field already exists in frontmatter
    if re.search(r'^method:', content, re.MULTILINE):
        return False

    # Add method field after title in frontmatter
    new_content = re.sub(
        r'(---\ntitle: .+\n)(full: true)',
        f'\\1method: "{method}"\n\\2',
        content
    )

    if new_content != content:
        with open(filepath, 'w') as f:
            f.write(new_content)
        print(f"  ✅ {os.path.basename(filepath)}: {method}")
        return True

    return False

# Process all MDX files
count = 0
prev_folder = None

for root, dirs, files in os.walk('content/api-reference'):
    folder = os.path.basename(root)

    for file in files:
        if file.endswith('.mdx'):
            filepath = os.path.join(root, file)

            if folder != prev_folder and folder != 'api-reference':
                print(f"\n📂 {folder}/")
                prev_folder = folder

            if add_method_to_frontmatter(filepath):
                count += 1

print(f"\n✅ Added method to frontmatter in {count} files")
