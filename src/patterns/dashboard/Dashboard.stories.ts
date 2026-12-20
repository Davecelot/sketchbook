import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html, svg } from 'lit';

import './dashboard.css';

const stats = [
  { title: 'Revenue', value: '$48,200', change: '+12%', note: 'This month' },
  { title: 'Active customers', value: '1,284', change: '+4%', note: 'Signed in this month' },
  { title: 'Open orders', value: '36', change: '−3', note: 'Waiting to ship' },
  { title: 'Refund rate', value: '1.8%', change: '+0.2%', note: 'Last 30 days' },
];

const activity = [
  { who: 'Grace Sample', initials: 'GS', what: 'Paid invoice INV-2041', when: '5 minutes ago' },
  { who: 'Linus Demo', initials: 'LD', what: 'Upgraded to the Team plan', when: '1 hour ago' },
  { who: 'Mary Placeholder', initials: 'MP', what: 'Asked for a refund', when: 'Yesterday' },
];

const orders = [
  ['ORD-1001', 'Ada Example', 'Paid', '$250.00'],
  ['ORD-1002', 'Linus Demo', 'Pending', '$150.00'],
  ['ORD-1003', 'Edsger Mock', 'Paid', '$350.00'],
  ['ORD-1004', 'Grace Sample', 'Refunded', '$80.00'],
];

const customers = [
  ['Ada Example', 'ada@example.com', 'Active', 'Team', 'Today'],
  ['Grace Sample', 'grace@example.com', 'Invited', 'Team', 'Never'],
  ['Linus Demo', 'linus@example.com', 'Active', 'Starter', 'Yesterday'],
  ['Mary Placeholder', 'mary@example.com', 'Paused', 'Starter', '3 weeks ago'],
];

const reports = [
  ['Weekly revenue', 'Finance', 'Ready', 'Today'],
  ['Customer growth', 'Success', 'Ready', 'Yesterday'],
  ['Refund reasons', 'Support', 'Draft', '2 days ago'],
];

const sections = ['Dashboard', 'Customers', 'Orders', 'Settings'] as const;

const chart = html`<svg class="dashboard__chart" viewBox="0 0 320 180" role="img" aria-label="Weekly visits: rising from 1,200 on Monday to 2,100 on Sunday">
  ${svg`<polyline fill="none" stroke="currentColor" stroke-width="3" points="10,150 60,130 110,120 160,95 210,80 260,50 310,30" />`}
</svg>`;

const showSection = (event: Event) => {
  const button = event.currentTarget as HTMLButtonElement;
  const root = button.closest('.dashboard');
  if (!root) return;
  const section = button.dataset.section ?? 'Dashboard';
  for (const item of root.querySelectorAll<HTMLButtonElement>('[data-section]')) item.setAttribute('aria-current', item === button ? 'page' : 'false');
  for (const panel of root.querySelectorAll<HTMLElement>('[data-dash-section]')) panel.hidden = panel.dataset.dashSection !== section;
  const heading = root.querySelector('.dashboard__title h1');
  if (heading) heading.textContent = section;
};

const statCard = (s: (typeof stats)[number], loading: boolean) => html`<sb-card size="small">
  <sb-card-header>
    <sb-card-title><h2>${s.title}</h2></sb-card-title>
    <sb-card-description>${s.note}</sb-card-description>
    ${loading ? '' : html`<sb-card-action><sb-badge variant="secondary">${s.change}</sb-badge></sb-card-action>`}
  </sb-card-header>
  <sb-card-content>${loading ? html`<sb-skeleton class="dashboard__value-placeholder"></sb-skeleton>` : html`<p class="dashboard__value">${s.value}</p>`}</sb-card-content>
</sb-card>`;

const overview = (loading: boolean) => html`<div class="dashboard__kpis">
  ${stats.map((s) => statCard(s, loading))}
</div>
<sb-tabs value="overview">
  <sb-tabs-list aria-label="Dashboard views">
    <sb-tabs-trigger value="overview">Overview</sb-tabs-trigger>
    <sb-tabs-trigger value="reports">Reports</sb-tabs-trigger>
  </sb-tabs-list>
  <sb-tabs-content value="overview" aria-busy=${loading ? 'true' : 'false'}>
    <div class="dashboard__grid">
      <sb-card class="dashboard__wide">
        <sb-card-header>
          <sb-card-title><h2>Quarterly goal</h2></sb-card-title>
          <sb-card-description>$136,000 of $200,000</sb-card-description>
        </sb-card-header>
        <sb-card-content><sb-progress label="Quarterly goal" value="68"></sb-progress></sb-card-content>
      </sb-card>
      <sb-card class="dashboard__wide">
        <sb-card-header>
          <sb-card-title><h2>Visits</h2></sb-card-title>
          <sb-card-description>Last seven days</sb-card-description>
        </sb-card-header>
        <sb-card-content><sb-aspect-ratio ratio="16/9">${loading ? html`<sb-skeleton class="dashboard__fill"></sb-skeleton>` : chart}</sb-aspect-ratio></sb-card-content>
      </sb-card>
      <sb-card class="dashboard__wide">
        <sb-card-header>
          <sb-card-title><h2>Recent activity</h2></sb-card-title>
        </sb-card-header>
        <sb-card-content>
          ${loading
            ? html`<sb-spinner label="Loading activity" decorative></sb-spinner>`
            : html`<sb-item-group>
                ${activity.map(
                  (a, i) => html`${i ? html`<sb-item-separator></sb-item-separator>` : ''}
                    <sb-item size="small">
                      <sb-item-media><sb-avatar size="small" aria-hidden="true"><sb-avatar-fallback>${a.initials}</sb-avatar-fallback></sb-avatar></sb-item-media>
                      <sb-item-content>
                        <sb-item-title>${a.who}</sb-item-title>
                        <sb-item-description>${a.what}, ${a.when}</sb-item-description>
                      </sb-item-content>
                    </sb-item>`,
                )}
              </sb-item-group>`}
        </sb-card-content>
      </sb-card>
    </div>
  </sb-tabs-content>
  <sb-tabs-content value="reports">
    <sb-table aria-label="Saved reports">
      <sb-table-header><sb-table-row><sb-table-head>Report</sb-table-head><sb-table-head>Owner</sb-table-head><sb-table-head>Status</sb-table-head><sb-table-head>Updated</sb-table-head></sb-table-row></sb-table-header>
      <sb-table-body>
        ${reports.map(
          ([name, owner, status, updated]) => html`<sb-table-row>
            <sb-table-cell>${name}</sb-table-cell>
            <sb-table-cell>${owner}</sb-table-cell>
            <sb-table-cell><sb-badge variant=${status === 'Ready' ? 'primary' : 'tertiary'}>${status}</sb-badge></sb-table-cell>
            <sb-table-cell>${updated}</sb-table-cell>
          </sb-table-row>`,
        )}
      </sb-table-body>
    </sb-table>
  </sb-tabs-content>
</sb-tabs>`;

const customersView = html`<sb-table aria-label="Customers">
  <sb-table-header><sb-table-row><sb-table-head>Name</sb-table-head><sb-table-head>Status</sb-table-head><sb-table-head>Plan</sb-table-head><sb-table-head>Last seen</sb-table-head></sb-table-row></sb-table-header>
  <sb-table-body>
    ${customers.map(
      ([name, email, status, plan, seen]) => html`<sb-table-row>
        <sb-table-cell>${name}<br /><span class="dashboard__muted">${email}</span></sb-table-cell>
        <sb-table-cell><sb-badge variant=${status === 'Active' ? 'primary' : 'tertiary'}>${status}</sb-badge></sb-table-cell>
        <sb-table-cell>${plan}</sb-table-cell>
        <sb-table-cell>${seen}</sb-table-cell>
      </sb-table-row>`,
    )}
  </sb-table-body>
</sb-table>`;

const ordersView = html`<sb-table aria-label="Orders">
  <sb-table-header><sb-table-row><sb-table-head>Order</sb-table-head><sb-table-head>Customer</sb-table-head><sb-table-head>Status</sb-table-head><sb-table-head class="dashboard__amount">Amount</sb-table-head></sb-table-row></sb-table-header>
  <sb-table-body>
    ${orders.map(
      ([id, customer, status, amount]) => html`<sb-table-row>
        <sb-table-cell>${id}</sb-table-cell>
        <sb-table-cell>${customer}</sb-table-cell>
        <sb-table-cell><sb-badge variant=${status === 'Paid' ? 'primary' : 'tertiary'}>${status}</sb-badge></sb-table-cell>
        <sb-table-cell class="dashboard__amount">${amount}</sb-table-cell>
      </sb-table-row>`,
    )}
  </sb-table-body>
</sb-table>`;

const settingsView = html`<sb-card>
  <sb-card-header>
    <sb-card-title><h2>Workspace</h2></sb-card-title>
    <sb-card-description>Name and region for this workspace.</sb-card-description>
  </sb-card-header>
  <sb-card-content class="dashboard__settings">
    <sb-input label="Workspace name" value="North region"></sb-input>
    <sb-switch label="Send weekly summary" selected></sb-switch>
    <sb-button>Save changes</sb-button>
  </sb-card-content>
</sb-card>`;

const dashboard = (loading = false) => html`<div class="dashboard">
  <nav class="dashboard__nav" aria-label="Workspace">
    <p class="dashboard__product">Workspace</p>
    ${sections.map(
      (section) => html`<button type="button" class="dashboard__nav-item" data-section=${section} aria-current=${section === 'Dashboard' ? 'page' : 'false'} @click=${showSection}>${section}</button>`,
    )}
  </nav>
  <div class="dashboard__body">
    <header class="dashboard__bar">
      <sb-typography kind="small">North region</sb-typography>
      <sb-separator orientation="vertical"></sb-separator>
      <sb-avatar size="small" class="dashboard__me"><sb-avatar-fallback label="Ada Example">AE</sb-avatar-fallback></sb-avatar>
    </header>
    <main class="dashboard__main">
      <div class="dashboard__title">
        <h1>Dashboard</h1>
        ${loading ? html`<sb-spinner label="Loading the overview"></sb-spinner>` : ''}
        <sb-button variant="tertiary">Export</sb-button>
      </div>
      <section data-dash-section="Dashboard">${overview(loading)}</section>
      <section data-dash-section="Customers" hidden>${customersView}</section>
      <section data-dash-section="Orders" hidden>${ordersView}</section>
      <section data-dash-section="Settings" hidden>${settingsView}</section>
    </main>
  </div>
</div>`;

const meta: Meta = {
  title: 'Patterns/Dashboard',
  parameters: { docs: { description: { component: 'Give your team one place to check progress, review recent activity, and act on orders.' } }, layout: 'fullscreen', controls: { disable: true }, options: { showPanel: false } },
  render: () => dashboard(),
};
export default meta;

type Story = StoryObj;

export const Default: Story = {};

export const Loading: Story = { render: () => dashboard(true) };
