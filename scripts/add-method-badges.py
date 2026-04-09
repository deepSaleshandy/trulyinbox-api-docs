#!/usr/bin/env python3
import os
import re

def add_method_badge_to_mdx(filepath):
    """Add icon field with method badge to MDX frontmatter"""
    with open(filepath, 'r') as f:
        content = f.read()

    # Extract method from operations
    method_match = re.search(r'"method":\s*"(\w+)"', content)
    if not method_match:
        return False

    method = method_match.group(1).upper()

    # Check if icon field already exists
    if 'icon:' in content:
        return False

    # Add icon field after title in frontmatter
    new_content = re.sub(
        r'(title: .+\nfull: true)',
        f'\\1\nicon: {method}',
        content
    )

    if new_content != content:
        with open(filepath, 'w') as f:
            f.write(new_content)
        print(f"  ✅ Added {method} badge to {os.path.basename(filepath)}")
        return True

    return False

# Process all MDX files
count = 0
for root, dirs, files in os.walk('content/api-reference'):
    folder = os.path.basename(root)
    if folder != 'api-reference':
        print(f"\n📂 {folder}/")

    for file in files:
        if file.endswith('.mdx'):
            filepath = os.path.join(root, file)
            if add_method_badge_to_mdx(filepath):
                count += 1

print(f"\n✅ Added method badges to {count} files")
