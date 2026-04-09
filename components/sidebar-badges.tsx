'use client';

import { useEffect, useState } from 'react';

export function SidebarBadges() {
  const [methods, setMethods] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    // Load methods from JSON
    fetch('/api-methods.json')
      .then(res => {
        if (!res.ok) throw new Error(`api-methods.json not found (${res.status})`);
        return res.json();
      })
      .then(data => {
        console.log('Loaded API methods:', Object.keys(data).length);
        setMethods(data);
        setLoaded(true);
      })
      .catch(err => {
        console.error('Failed to load API methods:', err);
      });
  }, []);

  useEffect(() => {
    if (!loaded || Object.keys(methods).length === 0) return;

    const addBadges = () => {
      // Try multiple selectors to find sidebar links
      const selectors = [
        'nav a[href*="/api-reference/"]',
        '[data-sidebar] a[href*="/api-reference/"]',
        'aside a[href*="/api-reference/"]',
        '.fd-sidebar a[href*="/api-reference/"]'
      ];

      let links: NodeListOf<Element> | null = null;

      for (const selector of selectors) {
        links = document.querySelectorAll(selector);
        if (links.length > 0) {
          console.log(`Found ${links.length} links with selector: ${selector}`);
          break;
        }
      }

      if (!links || links.length === 0) {
        console.log('No sidebar links found, retrying...');
        return;
      }

      let badgesAdded = 0;

      links.forEach((link) => {
        // Skip if badge already added
        if (link.querySelector('[data-method-badge]')) return;

        const href = link.getAttribute('href') || '';

        // Remove /api-reference prefix and get the path
        const path = href.replace('/api-reference', '').replace(/^\//, '/');

        // Try to find method for this path
        let method = methods[path];

        // If not found, try without leading slash
        if (!method) {
          const pathNoSlash = path.replace(/^\//, '');
          method = methods['/' + pathNoSlash];
        }

        console.log(`Link: ${href}, Path: ${path}, Method: ${method}`);

        if (method) {
          const badge = document.createElement('span');
          badge.setAttribute('data-method-badge', method);
          badge.textContent = method;
          badge.style.cssText = getInlineStyles(method);

          const linkElement = link as HTMLElement;
          linkElement.style.display = 'flex';
          linkElement.style.alignItems = 'center';
          linkElement.style.justifyContent = 'space-between';
          linkElement.style.gap = '0.5rem';

          link.appendChild(badge);
          badgesAdded++;
        }
      });

      console.log(`Added ${badgesAdded} badges`);
    };

    // Add badges with delay to ensure DOM is ready
    const timer = setTimeout(addBadges, 500);

    // Also listen for navigation changes
    const observer = new MutationObserver(() => {
      setTimeout(addBadges, 200);
    });

    const root = document.querySelector('body');
    if (root) {
      observer.observe(root, { childList: true, subtree: true });
    }

    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [methods, loaded]);

  return null;
}

function getInlineStyles(method: string): string {
  const baseStyle = 'margin-left: auto; flex-shrink: 0; width: 52px; padding: 2px 4px; font-size: 10px; font-weight: 700; text-align: center; border-radius: 3px; border: 1px solid; line-height: 1.5; white-space: nowrap;';

  const styles: Record<string, string> = {
    GET: `${baseStyle} color: rgb(37, 99, 235); background: rgba(37, 99, 235, 0.08); border-color: rgba(37, 99, 235, 0.2);`,
    POST: `${baseStyle} color: rgb(34, 197, 94); background: rgba(34, 197, 94, 0.08); border-color: rgba(34, 197, 94, 0.2);`,
    PUT: `${baseStyle} color: rgb(234, 179, 8); background: rgba(234, 179, 8, 0.08); border-color: rgba(234, 179, 8, 0.2);`,
    PATCH: `${baseStyle} color: rgb(249, 115, 22); background: rgba(249, 115, 22, 0.08); border-color: rgba(249, 115, 22, 0.2);`,
    DELETE: `${baseStyle} color: rgb(239, 68, 68); background: rgba(239, 68, 68, 0.08); border-color: rgba(239, 68, 68, 0.2);`,
  };

  return styles[method] || `${baseStyle} color: rgb(107, 114, 128); background: rgba(107, 114, 128, 0.08); border-color: rgba(107, 114, 128, 0.2);`;
}
