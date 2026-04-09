#!/usr/bin/env python3
import os
import json
import re

methods_map = {}

# Process all MDX files
for root, dirs, files in os.walk('content/api-reference'):
    for file in files:
        if file.endswith('.mdx'):
            filepath = os.path.join(root, file)

            with open(filepath, 'r') as f:
                content = f.read()

            # Extract method (handles both quoted and unquoted values)
            method_match = re.search(r'method:\s*"?(\w+)"?', content)
            if method_match:
                method = method_match.group(1)

                # Get the URL path
                relative_path = os.path.relpath(filepath, 'content/api-reference')
                url_path = '/' + relative_path.replace('.mdx', '').replace('\\', '/')

                methods_map[url_path] = method

# Write to public directory so it can be fetched by client
output_file = 'public/api-methods.json'
with open(output_file, 'w') as f:
    json.dump(methods_map, f, indent=2)

print(f"✅ Generated {output_file} with {len(methods_map)} endpoint methods")
