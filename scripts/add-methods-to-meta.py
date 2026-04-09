#!/usr/bin/env python3
import os
import json
import re

def get_method_from_mdx(mdx_file):
    """Extract method from MDX file"""
    with open(mdx_file, 'r') as f:
        content = f.read()

    # Look for method in frontmatter
    method_match = re.search(r'method:\s*"(\w+)"', content)
    if method_match:
        return method_match.group(1)

    # Fallback: look in operations
    method_match = re.search(r'"method":\s*"(\w+)"', content)
    if method_match:
        return method_match.group(1).upper()

    return None

def update_meta_with_methods(folder):
    """Update meta.json to include method information"""
    meta_path = os.path.join(folder, 'meta.json')

    if not os.path.exists(meta_path):
        return

    with open(meta_path, 'r') as f:
        meta = json.load(f)

    # Check if pages is a list
    if 'pages' not in meta or not isinstance(meta['pages'], list):
        return

    updated_pages = []
    modified = False

    for page in meta['pages']:
        # If already an object with method, keep it
        if isinstance(page, dict):
            updated_pages.append(page)
            continue

        # If it's a string, convert to object with method
        if isinstance(page, str):
            mdx_file = os.path.join(folder, f'{page}.mdx')

            if os.path.exists(mdx_file):
                method = get_method_from_mdx(mdx_file)

                if method:
                    updated_pages.append({
                        'page': page,
                        'method': method
                    })
                    modified = True
                    print(f"  ✅ {page}: {method}")
                else:
                    updated_pages.append(page)
            else:
                updated_pages.append(page)

    if modified:
        meta['pages'] = updated_pages

        with open(meta_path, 'w') as f:
            json.dump(meta, f, indent=2)

        print(f"  📝 Updated {meta_path}")

# Process all meta.json files
for root, dirs, files in os.walk('content/api-reference'):
    if 'meta.json' in files:
        folder_name = os.path.basename(root)
        if folder_name != 'api-reference':
            print(f"\n📂 {folder_name}/")
            update_meta_with_methods(root)

print("\n✅ All meta.json files updated with method information")
