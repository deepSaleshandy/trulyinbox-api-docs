'use client';

import { TrulyInboxIcon } from './trulyinbox-icon';
import { SidebarThemeSwitcher } from './sidebar-theme-switcher';

export function SidebarHeaderWithTheme() {
  return (
    <div className="flex items-center justify-between px-3 py-3 border-b border-fd-border" style={{ minWidth: '250px' }}>
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <TrulyInboxIcon width={20} height={20} />
        <span className="font-bold text-lg overflow-hidden text-ellipsis whitespace-nowrap">trulyinbox docs</span>
      </div>
      <div className="flex-shrink-0">
        <SidebarThemeSwitcher />
      </div>
    </div>
  );
}
