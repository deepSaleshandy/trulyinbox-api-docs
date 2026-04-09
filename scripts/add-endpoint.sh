#!/bin/bash

# Helper script to add a new API endpoint
# Usage: ./scripts/add-endpoint.sh <resource-folder> <endpoint-name> <endpoint-title> <api-path> <method>
# Example: ./scripts/add-endpoint.sh prospects delete-prospect "Delete Prospect" "/v1/prospects/{id}" "delete"

RESOURCE=$1
ENDPOINT_NAME=$2
TITLE=$3
API_PATH=$4
METHOD=$5

if [ -z "$RESOURCE" ] || [ -z "$ENDPOINT_NAME" ] || [ -z "$TITLE" ] || [ -z "$API_PATH" ] || [ -z "$METHOD" ]; then
  echo "Usage: $0 <resource-folder> <endpoint-name> <title> <api-path> <method>"
  echo "Example: $0 prospects delete-prospect \"Delete Prospect\" \"/v1/prospects/{id}\" \"delete\""
  exit 1
fi

FOLDER="content/api-reference/$RESOURCE"
FILE="$FOLDER/$ENDPOINT_NAME.mdx"

# Check if folder exists
if [ ! -d "$FOLDER" ]; then
  echo "Error: Resource folder '$FOLDER' does not exist"
  echo "Available resources:"
  ls -1 content/api-reference/ | grep -v "\.mdx$" | grep -v "meta.json"
  exit 1
fi

# Create MDX file with HTTP method in title
METHOD_UPPER=$(echo "$METHOD" | tr '[:lower:]' '[:upper:]')
cat > "$FILE" << EOF
---
title: $METHOD_UPPER $TITLE
full: true
---

<APIPage document={"./openapi.json"} operations={[{"path":"$API_PATH","method":"$METHOD"}]} webhooks={[]} hasHead={true} />
EOF

echo "✅ Created $FILE"

# Update meta.json
META="$FOLDER/meta.json"
# Use Python to update JSON properly
python3 << PYTHON_SCRIPT
import json

with open('$META', 'r') as f:
    meta = json.load(f)

if '$ENDPOINT_NAME' not in meta['pages']:
    meta['pages'].append('$ENDPOINT_NAME')

    with open('$META', 'w') as f:
        json.dump(meta, f, indent=2)

    print(f"✅ Added '$ENDPOINT_NAME' to $META")
else:
    print(f"⚠️  '$ENDPOINT_NAME' already exists in $META")
PYTHON_SCRIPT

echo ""
echo "🎉 Done! Your endpoint is ready at:"
echo "   File: $FILE"
echo "   URL: http://localhost:3000/api-reference/$RESOURCE/$ENDPOINT_NAME"
