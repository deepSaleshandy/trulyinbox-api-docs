import type { ReactNode } from 'react';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { baseOptions } from '@/app/layout.config';
import { openapiSource } from '@/app/source';
import { SidebarBadges } from '@/components/sidebar-badges';
import { SidebarHeaderWithTheme } from '@/components/sidebar-header';
import './styles.css';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      <SidebarBadges />
      <DocsLayout
        tree={openapiSource.pageTree}
        {...baseOptions}
        // Enable Table of Contents on the right side
        sidebar={{
          enabled: true,
          collapsible: false, // Remove three dots collapse button
          banner: <SidebarHeaderWithTheme />,
        }}
      >
        {children}
      </DocsLayout>
    </>
  );
}
