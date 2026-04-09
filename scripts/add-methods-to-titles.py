#!/usr/bin/env python3
import os
import re
import json

def extract_method_from_mdx(content):
    """Extract the HTTP method from the operations in MDX file"""
    match = re.search(r'"method":\s*"(\w+)"', content)
    if match:
        return match.group(1).upper()
    return None

def update_mdx_file(filepath):
    """Update MDX file to include method in title"""
    with open(filepath, 'r') as f:
        content = f.read()

    # Extract current title
    title_match = re.search(r'title:\s*(.+)', content)
    if not title_match:
        return False

    current_title = title_match.group(1).strip()

    # Check if title already has a method prefix
    if re.match(r'^(GET|POST|PUT|PATCH|DELETE)\s+', current_title):
        print(f"  ⏭️  Skipping {filepath} - already has method")
        return False

    # Extract method
    method = extract_method_from_mdx(content)
    if not method:
        print(f"  ⚠️  Warning: Could not extract method from {filepath}")
        return False

    # Update title
    new_title = f"{method} {current_title}"
    new_content = content.replace(f"title: {current_title}", f"title: {new_title}")

    with open(filepath, 'w') as f:
        f.write(new_content)

    print(f"  ✅ Updated: {os.path.basename(filepath)} -> {new_title}")
    return True

# Process all MDX files
api_ref_dir = 'content/api-reference'
updated_count = 0

for root, dirs, files in os.walk(api_ref_dir):
    for file in files:
        if file.endswith('.mdx'):
            filepath = os.path.join(root, file)
            folder = os.path.basename(root)

            if updated_count == 0 or folder != prev_folder:
                print(f"\n📂 {folder}/")
                prev_folder = folder

            if update_mdx_file(filepath):
                updated_count += 1

print(f"\n✅ Updated {updated_count} files with HTTP methods")
