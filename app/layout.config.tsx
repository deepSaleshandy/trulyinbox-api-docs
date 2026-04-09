import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';

export const baseOptions: BaseLayoutProps = {
  nav: {
    title: '', // Empty title — branding is in sidebar
    url: '/',
  },
  links: [
    {
      text: 'API Reference',
      url: '/api-reference',
      active: 'nested-url',
    },
  ],
  disableThemeSwitch: true,
};
