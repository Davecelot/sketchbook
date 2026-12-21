import React from 'react';
import { addons } from 'storybook/manager-api';
import { create } from 'storybook/theming';

import pkg from '../package.json';
import registry from '../spec/registry.json';

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] ?? ch);

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const editorialStory = (id: string) => /^(welcome--|contracts--|foundations-|patterns-)/.test(id);

const hideEditorialPanelLayout = (state: { storyId?: string }, defaultValue: boolean) =>
  editorialStory(state.storyId ?? '') ? false : defaultValue;

const statusByName = Object.fromEntries(registry.components.map((item) => [item.name, item.status]));

const themeFromTokens = (base: 'light' | 'dark') =>
  create({
    base,
    brandTitle: `<span class="sketchbook-lockup"><span>${escapeHtml(pkg.name)}</span><span class="sketchbook-version">${escapeHtml(pkg.version)}</span></span>`,
    brandUrl: './?path=/story/welcome--welcome',
    brandTarget: '_self',
    colorPrimary: token('--sb-color-primary') || undefined,
    colorSecondary: token('--sb-color-primary') || undefined,
    appBg: token('--sb-color-sidebar') || undefined,
    appContentBg: token('--sb-color-background') || undefined,
    appPreviewBg: token('--sb-color-background') || undefined,
    appBorderColor: token('--sb-color-sidebar-border') || undefined,
    textColor: token('--sb-color-sidebar-foreground') || undefined,
    barTextColor: token('--sb-color-sidebar-foreground') || undefined,
    barSelectedColor: token('--sb-color-primary') || undefined,
    barBg: token('--sb-color-sidebar') || undefined,
    inputBg: token('--sb-color-background') || undefined,
    inputBorder: token('--sb-color-border') || undefined,
    inputTextColor: token('--sb-color-foreground') || undefined,
  });

const applyMode = (mode: string) => {
  const theme = mode === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', theme);
  addons.setConfig({
    theme: themeFromTokens(theme),
    layoutCustomisations: { showPanel: hideEditorialPanelLayout },
    sidebar: {
      renderLabel: (item) => {
        const status = statusByName[item.name];
        if (!status || status === 'stable' || item.type !== 'component') return item.name;
        return React.createElement('span', { className: 'sketchbook-nav-label' }, item.name, React.createElement('span', { className: 'sketchbook-status-pill' }, status));
      },
    },
  });
};

applyMode('light');

addons.register('sketchbook-mode', (api) => {
  const hideEditorialPanel = () => {
    const id = api.getUrlState()?.storyId ?? '';
    const editorial = editorialStory(id);
    document.documentElement.toggleAttribute('data-hide-panel', editorial);
    api.togglePanel(!editorial);
  };
  addons.getChannel().on('globalsUpdated', ({ globals }: { globals?: { theme?: string } }) => {
    applyMode(globals?.theme || 'light');
    hideEditorialPanel();
  });
  addons.getChannel().on('storyChanged', hideEditorialPanel);
  addons.getChannel().on('currentStoryWasSet', hideEditorialPanel);
  hideEditorialPanel();
});
