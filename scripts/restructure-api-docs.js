const fs = require('fs');
const path = require('path');

// Load OpenAPI spec
const openapi = JSON.parse(fs.readFileSync('public/openapi.json', 'utf8'));

// Define which resources should be split into folders
const foldersToCreate = {
  'prospects': {
    endpoints: [
      { path: '/v1/prospects/import', name: 'import', title: 'Import Prospects' },
      { path: '/v1/prospects/verification-status', name: 'verification-status', title: 'Verification Status' },
      { path: '/v1/prospects/import-with-field-name', name: 'import-with-field-name', title: 'Import with Field Name' },
      { path: '/v1/prospects/import-status/{requestId}', name: 'import-status', title: 'Import Status' },
      { path: '/v1/prospects/attribute', name: 'attribute', title: 'Get Attribute' },
      { path: '/v1/prospects/tags', name: 'tags', title: 'Get Tags' },
      { path: '/v1/prospects', name: 'list', title: 'List Prospects' },
      { path: '/v1/prospects/{contactId}/minimal/sequences', name: 'sequences', title: 'Get Prospect Sequences' },
      { path: '/v1/prospects/status', name: 'update-status', title: 'Update Status' },
      { path: '/v1/prospects/tags/assign', name: 'assign-tags', title: 'Assign Tags' },
      { path: '/v1/prospects/tags/un-assign', name: 'unassign-tags', title: 'Unassign Tags' },
    ]
  },
  'sequences': {
    endpoints: [
      { path: '/v1/sequences', name: 'list', title: 'List Sequences' },
      { path: '/v1/sequences/update-prospect-outcome', name: 'update-prospect-outcome', title: 'Update Prospect Outcome' },
      { path: '/v1/sequences/{sequenceId}/email-accounts', name: 'email-accounts', title: 'Get Email Accounts' },
      { path: '/v1/sequences/{sequenceId}/email-accounts/add', name: 'add-email-accounts', title: 'Add Email Accounts' },
      { path: '/v1/sequences/{sequenceId}/email-accounts/remove', name: 'remove-email-accounts', title: 'Remove Email Accounts' },
      { path: '/v1/sequences/prospects/import-with-field-name', name: 'import-prospects', title: 'Import Prospects to Sequence' },
      { path: '/v1/sequences/status', name: 'update-status', title: 'Update Status' },
      { path: '/v1/sequences/{sequenceId}/steps/{stepId}', name: 'get-step', title: 'Get Sequence Step' },
      { path: '/v1/sequences/{sequenceId}/contacts', name: 'contacts', title: 'Get Sequence Contacts' },
    ]
  },
  'email-accounts': {
    endpoints: [
      { path: '/v1/email-accounts/connect', name: 'connect', title: 'Connect Email Account' },
      { path: '/v1/email-accounts/reconnect', name: 'reconnect', title: 'Reconnect Email Account' },
      { path: '/v1/email-accounts/connect/status/{requestId}', name: 'connect-status', title: 'Check Connection Status' },
      { path: '/v1/email-accounts/bulk-update', name: 'bulk-update', title: 'Bulk Update' },
      { path: '/v1/email-accounts', name: 'list', title: 'List Email Accounts' },
    ]
  },
  'tasks': {
    endpoints: [
      { path: '/v1/tasks', name: 'list', title: 'List Tasks' },
      { path: '/v1/tasks/{taskId}/snooze', name: 'snooze', title: 'Snooze Task' },
      { path: '/v1/tasks/{taskId}/skip', name: 'skip', title: 'Skip Task' },
      { path: '/v1/tasks/{taskId}/complete', name: 'complete', title: 'Complete Task' },
      { path: '/v1/tasks/{taskId}/note', name: 'note', title: 'Add Note to Task' },
      { path: '/v1/tasks/counts', name: 'counts', title: 'Get Task Counts' },
      { path: '/v1/tasks/{taskId}', name: 'get', title: 'Get Task' },
      { path: '/v1/tasks/assignee/list', name: 'assignees', title: 'List Assignees' },
      { path: '/v1/tasks/bulk-snooze', name: 'bulk-snooze', title: 'Bulk Snooze' },
      { path: '/v1/tasks/bulk-skip', name: 'bulk-skip', title: 'Bulk Skip' },
      { path: '/v1/tasks/bulk-status/{bulkActionId}', name: 'bulk-status', title: 'Check Bulk Status' },
    ]
  },
  'unified-inbox': {
    endpoints: [
      { path: '/v1/unified-inbox/outcome', name: 'outcome', title: 'Update Outcome' },
      { path: '/v1/unified-inbox/unread-email-threads-count', name: 'unread-count', title: 'Get Unread Count' },
      { path: '/v1/unified-inbox/emails', name: 'list-emails', title: 'List Emails' },
      { path: '/v1/unified-inbox/emails/{emailThreadId}', name: 'get-thread', title: 'Get Email Thread' },
      { path: '/v1/unified-inbox/emails/{emailThreadId}/{emailId}', name: 'get-email', title: 'Get Email' },
      { path: '/v1/unified-inbox/emails/reply', name: 'reply', title: 'Reply to Email' },
    ]
  },
  'enrichment': {
    endpoints: [
      { path: '/v1/enrich/contact', name: 'enrich-contact', title: 'Enrich Contact' },
      { path: '/v1/enrich/company', name: 'enrich-company', title: 'Enrich Company' },
      { path: '/v1/enrich/status/{requestId}', name: 'check-status', title: 'Check Enrichment Status' },
      { path: '/v1/enrich/status/result/{requestId}', name: 'get-results', title: 'Get Enrichment Results' },
      { path: '/v1/credits', name: 'credits', title: 'Get Credits' },
      { path: '/v1/enrich/rate-limits', name: 'rate-limits', title: 'Get Rate Limits' },
      { path: '/v1/search/people', name: 'search-people', title: 'Search People' },
      { path: '/v1/search/filters', name: 'search-filters', title: 'Get Search Filters' },
      { path: '/v1/search/companies', name: 'search-companies', title: 'Search Companies' },
    ]
  },
  'prospect-enrichment': {
    endpoints: [
      { path: '/v1/prospect-enrichment/templates', name: 'templates', title: 'Get Templates' },
      { path: '/v1/prospect-enrichment/ai-models', name: 'ai-models', title: 'Get AI Models' },
      { path: '/v1/prospect-enrichment/last-used-template', name: 'last-used-template', title: 'Get Last Used Template' },
      { path: '/v1/prospect-enrichment/single-cell-regeneration', name: 'regenerate-cell', title: 'Regenerate Cell' },
      { path: '/v1/prospect-enrichment/ai-columns', name: 'ai-columns', title: 'Get AI Columns' },
      { path: '/v1/prospect-enrichment/enrichment-status', name: 'status', title: 'Get Enrichment Status' },
    ]
  },
  'do-not-contact': {
    endpoints: [
      { path: '/v1/dnc', name: 'list', title: 'List DNC Entries' },
      { path: '/v1/dnc', name: 'create', title: 'Create DNC Entry' },
      { path: '/v1/dnc/item/search', name: 'search', title: 'Search DNC' },
      { path: '/v1/dnc/{dncListId}', name: 'delete', title: 'Delete DNC Entry' },
    ]
  }
};

console.log('Restructuring plan created');
console.log('Folders to create:', Object.keys(foldersToCreate));
