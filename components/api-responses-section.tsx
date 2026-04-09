'use client';

import { useState } from 'react';
import { Pre } from 'fumadocs-ui/components/codeblock';
import type { ResponseSampleData } from '@/lib/generate-code-samples';

interface ApiResponsesSectionProps {
  responses: Record<string, ResponseSampleData>;
}

function getTabClass(code: string, active: boolean) {
  const n = Number(code);
  if (n >= 200 && n < 300) return active
    ? 'border-b-2 border-emerald-500 text-emerald-700 dark:text-emerald-400 bg-emerald-500/5'
    : 'text-emerald-600 dark:text-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-500/5';
  if (n >= 400 && n < 500) return active
    ? 'border-b-2 border-orange-500 text-orange-700 dark:text-orange-400 bg-orange-500/5'
    : 'text-orange-600 dark:text-orange-400 hover:text-orange-700 dark:hover:text-orange-300 hover:bg-orange-500/5';
  if (n >= 500) return active
    ? 'border-b-2 border-red-500 text-red-700 dark:text-red-400 bg-red-500/5'
    : 'text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 hover:bg-red-500/5';
  return active
    ? 'border-b-2 border-fd-primary text-fd-primary bg-fd-primary/5'
    : 'text-fd-muted-foreground hover:text-fd-foreground hover:bg-fd-muted/50';
}

function getBadgeClass(code: string) {
  const n = Number(code);
  if (n >= 200 && n < 300) return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30';
  if (n >= 400 && n < 500) return 'bg-orange-500/10 text-orange-700 dark:text-orange-400 border border-orange-500/30';
  if (n >= 500) return 'bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/30';
  return 'bg-fd-muted text-fd-muted-foreground border border-fd-border';
}

/**
 * Convert description string (which may contain HTML + markdown >* bullets)
 * to safe HTML for dangerouslySetInnerHTML.
 */
function processDescription(desc: string): string {
  // Strip trailing <br> tags
  const cleaned = desc.replace(/(<br\s*\/?>)+$/gi, '').trim();
  const lines = cleaned.split('\n');
  const result: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('>* ')) {
      result.push(
        `<div class="flex gap-2 py-0.5 text-sm leading-relaxed"><span class="text-fd-muted-foreground mt-0.5 flex-none">•</span><span>${trimmed.slice(3)}</span></div>`
      );
    } else {
      // Strip inline <br> tags that would create blank lines mid-text
      const stripped = trimmed.replace(/(<br\s*\/?>)+/gi, ' ').trim();
      if (stripped) result.push(`<span>${stripped}</span>`);
    }
  }

  return result.join('');
}

export function ApiResponsesSection({ responses }: ApiResponsesSectionProps) {
  const statusCodes = Object.keys(responses).sort();
  const [activeTab, setActiveTab] = useState(statusCodes[0] ?? '');

  if (statusCodes.length === 0) return null;

  const current = responses[activeTab];

  return (
    <div className="mt-6">
      <h2 className="text-lg font-semibold text-fd-foreground mb-3">Responses</h2>

      {/* Tab bar */}
      <div className="flex gap-0.5 border-b border-fd-border mb-0 overflow-x-auto">
        {statusCodes.map((code) => (
          <button
            key={code}
            onClick={() => setActiveTab(code)}
            className={`px-4 py-2 text-sm font-medium font-mono transition-all rounded-t-md whitespace-nowrap ${getTabClass(code, activeTab === code)}`}
          >
            {code}
          </button>
        ))}
      </div>

      {/* Content area */}
      {current && (
        <div className="border border-t-0 border-fd-border rounded-b-lg overflow-hidden">
          {/* Description */}
          {current.description && (
            <div className="px-4 py-3 bg-fd-muted/10">
              <div className="flex items-start gap-2">
                <span className={`text-xs font-mono font-semibold px-2 py-0.5 rounded flex-none ${getBadgeClass(activeTab)}`}>
                  {activeTab}
                </span>
                <div
                  className="text-sm text-fd-muted-foreground leading-relaxed [&_b]:font-semibold [&_b]:text-fd-foreground [&_i]:italic"
                  // eslint-disable-next-line react/no-danger
                  dangerouslySetInnerHTML={{ __html: processDescription(current.description) }}
                />
              </div>
            </div>
          )}

          {/* JSON body */}
          {current.json?.trim() && (
            <Pre className="text-xs !mt-0 !rounded-none !border-0">
              <code className="language-json">{current.json}</code>
            </Pre>
          )}
        </div>
      )}
    </div>
  );
}
