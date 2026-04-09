'use client';

import { useState, useEffect } from 'react';
import { Play, X } from 'lucide-react';

export const TRY_MODE_EVENT = 'saleshandy:try-mode';

interface TryItOutTriggerProps {
  method: string;
  path: string;
}

const METHOD_META: Record<string, { bg: string; text: string; border: string }> = {
  GET:    { bg: 'bg-blue-500/10',    text: 'text-blue-600 dark:text-blue-400',       border: 'border-blue-500/40' },
  POST:   { bg: 'bg-emerald-500/10', text: 'text-emerald-600 dark:text-emerald-400', border: 'border-emerald-500/40' },
  PUT:    { bg: 'bg-amber-500/10',   text: 'text-amber-600 dark:text-amber-400',     border: 'border-amber-500/40' },
  PATCH:  { bg: 'bg-orange-500/10',  text: 'text-orange-600 dark:text-orange-400',   border: 'border-orange-500/40' },
  DELETE: { bg: 'bg-red-500/10',     text: 'text-red-600 dark:text-red-400',         border: 'border-red-500/40' },
};

function methodAccentLeft(method: string) {
  const map: Record<string, string> = {
    GET: 'border-l-blue-500', POST: 'border-l-emerald-500',
    PUT: 'border-l-amber-500', PATCH: 'border-l-orange-500', DELETE: 'border-l-red-500',
  };
  return map[method.toUpperCase()] ?? 'border-l-fd-border';
}

export function TryItOutTrigger({ method, path }: TryItOutTriggerProps) {
  const upper = method.toUpperCase();
  const storageKey = `saleshandy_page_state:${upper}:${path}`;

  const [isTryMode, setIsTryMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as { isTryMode?: boolean };
      return parsed.isTryMode ?? false;
    } catch { return false; }
  });

  const m = METHOD_META[upper] ?? { bg: 'bg-fd-muted', text: 'text-fd-muted-foreground', border: 'border-fd-border' };

  // Listen for state changes dispatched by the sidebar (e.g. when user hits Exit there)
  useEffect(() => {
    const handler = (e: Event) => {
      setIsTryMode((e as CustomEvent<{ enabled: boolean }>).detail.enabled);
    };
    document.addEventListener(TRY_MODE_EVENT, handler);
    return () => document.removeEventListener(TRY_MODE_EVENT, handler);
  }, []);

  const toggle = () => {
    const next = !isTryMode;
    setIsTryMode(next);
    document.dispatchEvent(new CustomEvent(TRY_MODE_EVENT, { detail: { enabled: next } }));
  };

  return (
    <div
      className={`flex items-center justify-between gap-3 mb-4 px-3 py-2.5 rounded-lg border border-fd-border border-l-[3px] ${methodAccentLeft(method)} bg-fd-card shadow-sm`}
    >
      {/* Method badge + path */}
      <div className="flex items-center gap-2.5 min-w-0 overflow-hidden">
        <span className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-bold tracking-wider flex-none ${m.bg} ${m.text} ${m.border}`}>
          {upper}
        </span>
        <code className="text-[12px] text-fd-foreground/80 font-mono truncate">{path}</code>
      </div>

      {/* Try it out button */}
      <button
        onClick={toggle}
        className={`flex-none flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all shadow-sm ${
          isTryMode
            ? 'bg-fd-muted text-fd-muted-foreground hover:bg-fd-muted/80 border border-fd-border'
            : `${m.bg} ${m.text} ${m.border} border hover:opacity-80`
        }`}
      >
        {isTryMode ? (
          <><X size={12} /> Exit Try Mode</>
        ) : (
          <><Play size={12} /> Try it out</>
        )}
      </button>
    </div>
  );
}
