#!/usr/bin/env python3
import json
import os
import re

# Read openapi.json
with open('public/openapi.json', 'r') as f:
    openapi = json.load(f)

# Define structure for each resource
resources_config = {
    'prospects': [
        {'path': '/v1/prospects/import', 'name': 'import', 'title': 'Import Prospects'},
        {'path': '/v1/prospects/verification-status', 'name': 'verification-status', 'title': 'Verification Status'},
        {'path': '/v1/prospects/import-with-field-name', 'name': 'import-with-field-name', 'title': 'Import with Field Name'},
        {'path': '/v1/prospects/import-status/{requestId}', 'name': 'import-status', 'title': 'Import Status'},
        {'path': '/v1/prospects/attribute', 'name': 'attribute', 'title': 'Get Attribute'},
        {'path': '/v1/prospects/tags', 'name': 'tags', 'title': 'Get Tags'},
        {'path': '/v1/prospects', 'name': 'list', 'title': 'List Prospects'},
        {'path': '/v1/prospects/{contactId}/minimal/sequences', 'name': 'sequences', 'title': 'Get Prospect Sequences'},
        {'path': '/v1/prospects/status', 'name': 'update-status', 'title': 'Update Status'},
        {'path': '/v1/prospects/tags/assign', 'name': 'assign-tags', 'title': 'Assign Tags'},
        {'path': '/v1/prospects/tags/un-assign', 'name': 'unassign-tags', 'title': 'Unassign Tags'},
        {'path': '/v1/contacts/{contactId}/minimal/sequences', 'name': 'contact-sequences', 'title': 'Get Contact Sequences'},
    ],
    'sequences': [
        {'path': '/v1/sequences', 'name': 'list', 'title': 'List Sequences'},
        {'path': '/v1/sequences/update-prospect-outcome', 'name': 'update-prospect-outcome', 'title': 'Update Prospect Outcome'},
        {'path': '/v1/sequences/{sequenceId}/email-accounts', 'name': 'email-accounts', 'title': 'Get Email Accounts'},
        {'path': '/v1/sequences/{sequenceId}/email-accounts/add', 'name': 'add-email-accounts', 'title': 'Add Email Accounts'},
        {'path': '/v1/sequences/{sequenceId}/email-accounts/remove', 'name': 'remove-email-accounts', 'title': 'Remove Email Accounts'},
        {'path': '/v1/sequences/prospects/import-with-field-name', 'name': 'import-prospects', 'title': 'Import Prospects'},
        {'path': '/v1/sequences/status', 'name': 'update-status', 'title': 'Update Status'},
        {'path': '/v1/sequences/{sequenceId}/steps/{stepId}', 'name': 'get-step', 'title': 'Get Step'},
        {'path': '/v1/sequences/{sequenceId}/contacts', 'name': 'contacts', 'title': 'Get Contacts'},
    ],
    'email-accounts': [
        {'path': '/v1/email-accounts/connect', 'name': 'connect', 'title': 'Connect'},
        {'path': '/v1/email-accounts/reconnect', 'name': 'reconnect', 'title': 'Reconnect'},
        {'path': '/v1/email-accounts/connect/status/{requestId}', 'name': 'connect-status', 'title': 'Connection Status'},
        {'path': '/v1/email-accounts/bulk-update', 'name': 'bulk-update', 'title': 'Bulk Update'},
        {'path': '/v1/email-accounts', 'name': 'list', 'title': 'List Email Accounts'},
    ],
    'tasks': [
        {'path': '/v1/tasks', 'name': 'list', 'title': 'List Tasks'},
        {'path': '/v1/tasks/{taskId}/snooze', 'name': 'snooze', 'title': 'Snooze Task'},
        {'path': '/v1/tasks/{taskId}/skip', 'name': 'skip', 'title': 'Skip Task'},
        {'path': '/v1/tasks/{taskId}/complete', 'name': 'complete', 'title': 'Complete Task'},
        {'path': '/v1/tasks/{taskId}/note', 'name': 'add-note', 'title': 'Add Note'},
        {'path': '/v1/tasks/counts', 'name': 'counts', 'title': 'Get Counts'},
        {'path': '/v1/tasks/{taskId}', 'name': 'get', 'title': 'Get Task'},
        {'path': '/v1/tasks/assignee/list', 'name': 'assignees', 'title': 'List Assignees'},
        {'path': '/v1/tasks/bulk-snooze', 'name': 'bulk-snooze', 'title': 'Bulk Snooze'},
        {'path': '/v1/tasks/bulk-skip', 'name': 'bulk-skip', 'title': 'Bulk Skip'},
        {'path': '/v1/tasks/bulk-status/{bulkActionId}', 'name': 'bulk-status', 'title': 'Bulk Status'},
    ],
    'unified-inbox': [
        {'path': '/v1/unified-inbox/outcome', 'name': 'update-outcome', 'title': 'Update Outcome'},
        {'path': '/v1/unified-inbox/unread-email-threads-count', 'name': 'unread-count', 'title': 'Unread Count'},
        {'path': '/v1/unified-inbox/emails', 'name': 'list-emails', 'title': 'List Emails'},
        {'path': '/v1/unified-inbox/emails/{emailThreadId}', 'name': 'get-thread', 'title': 'Get Thread'},
        {'path': '/v1/unified-inbox/emails/{emailThreadId}/{emailId}', 'name': 'get-email', 'title': 'Get Email'},
        {'path': '/v1/unified-inbox/emails/reply', 'name': 'reply', 'title': 'Reply'},
    ],
    'enrichment': [
        {'path': '/v1/enrich/contact', 'name': 'enrich-contact', 'title': 'Enrich Contact'},
        {'path': '/v1/enrich/company', 'name': 'enrich-company', 'title': 'Enrich Company'},
        {'path': '/v1/enrich/status/{requestId}', 'name': 'check-status', 'title': 'Check Status'},
        {'path': '/v1/enrich/status/result/{requestId}', 'name': 'get-results', 'title': 'Get Results'},
        {'path': '/v1/credits', 'name': 'credits', 'title': 'Credits'},
        {'path': '/v1/enrich/rate-limits', 'name': 'rate-limits', 'title': 'Rate Limits'},
        {'path': '/v1/search/people', 'name': 'search-people', 'title': 'Search People'},
        {'path': '/v1/search/filters', 'name': 'search-filters', 'title': 'Search Filters'},
        {'path': '/v1/search/companies', 'name': 'search-companies', 'title': 'Search Companies'},
    ],
    'prospect-enrichment': [
        {'path': '/v1/prospect-enrichment/templates', 'name': 'templates', 'title': 'Templates'},
        {'path': '/v1/prospect-enrichment/ai-models', 'name': 'ai-models', 'title': 'AI Models'},
        {'path': '/v1/prospect-enrichment/last-used-template', 'name': 'last-used-template', 'title': 'Last Used Template'},
        {'path': '/v1/prospect-enrichment/single-cell-regeneration', 'name': 'regenerate-cell', 'title': 'Regenerate Cell'},
        {'path': '/v1/prospect-enrichment/ai-columns', 'name': 'ai-columns', 'title': 'AI Columns'},
        {'path': '/v1/prospect-enrichment/enrichment-status', 'name': 'status', 'title': 'Status'},
    ],
    'do-not-contact': [
        {'path': '/v1/dnc', 'name': 'manage', 'title': 'Manage DNC List', 'methods': ['get', 'post']},
        {'path': '/v1/dnc/item/search', 'name': 'search', 'title': 'Search DNC'},
        {'path': '/v1/dnc/{dncListId}', 'name': 'delete', 'title': 'Delete Entry'},
    ],
}

def create_mdx_file(resource, endpoint):
    """Create MDX file for a single endpoint"""
    folder = f"content/api-reference/{resource}"
    os.makedirs(folder, exist_ok=True)

    filename = f"{folder}/{endpoint['name']}.mdx"

    # Get the path info from openapi
    path_obj = openapi['paths'].get(endpoint['path'], {})
    methods = endpoint.get('methods', list(path_obj.keys()))

    # Build title from summary if available
    title = endpoint['title']

    # Add HTTP method to title
    if methods:
        method_upper = methods[0].upper()
        title_with_method = f"{method_upper} {title}"
    else:
        title_with_method = title

    # Create operations array
    operations = [{"path": endpoint['path'], "method": method} for method in methods]

    # Format operations for JSX (need curly braces around the array)
    operations_str = json.dumps(operations)

    content = f"""---
title: {title_with_method}
full: true
---

<APIPage document={{"./openapi.json"}} operations={{{operations_str}}} webhooks={{[]}} hasHead={{true}} />
"""

    with open(filename, 'w') as f:
        f.write(content)

    print(f"Created {filename}")
    return endpoint['name']

# Process each resource
for resource, endpoints in resources_config.items():
    print(f"\n=== Processing {resource} ===")

    # Create folder
    folder = f"content/api-reference/{resource}"
    os.makedirs(folder, exist_ok=True)

    # Create MDX files
    page_names = []
    for endpoint in endpoints:
        page_name = create_mdx_file(resource, endpoint)
        page_names.append(page_name)

    # Create meta.json
    meta = {
        "title": resource.replace('-', ' ').title(),
        "pages": page_names
    }

    with open(f"{folder}/meta.json", 'w') as f:
        json.dump(meta, f, indent=2)

    print(f"Created {folder}/meta.json with {len(page_names)} pages")

print("\n✅ All API documentation split into folders!")
