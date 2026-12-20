---
title: "Sketchbook"
description: "Start with a working design system. Make the tokens, components, and decisions your own."
order: 0
layout: home
---

<div class="hero-actions">
<sb-button variant="tertiary" href="/start/quickstart/">Start a design system</sb-button>
<sb-button variant="tertiary" href="/demo/">Open the demo</sb-button>
<sb-button variant="tertiary" href="/storybook/">Open Storybook</sb-button>
</div>

Choose how much to start with, from foundations alone to a working component library. Your team owns the source files. The Sketchbook CLI rebuilds the outputs and checks that they match.

<div class="home-specimen" aria-label="Live Sketchbook specimens">
  <sb-button>Save</sb-button>
  <sb-input label="Email" hide-label type="email" placeholder="Email"></sb-input>
  <sb-switch label="Alerts"></sb-switch>
  <sb-badge>New</sb-badge>
  <sb-card>
    <sb-card-header>
      <sb-card-title>North region</sb-card-title>
      <sb-card-description>A pattern kit composed from the same components.</sb-card-description>
    </sb-card-header>
    <sb-card-content>
      <sb-progress label="Quarterly goal" value="68"></sb-progress>
    </sb-card-content>
  </sb-card>
</div>

<video class="intro-video" controls preload="none" playsinline poster="/assets/sketchbook-film-poster.jpg" aria-label="Introduction to Sketchbook">
  <source src="/assets/sketchbook-film.mp4" type="video/mp4">
  Your browser does not support video. <a href="/assets/sketchbook-film.mp4">Download the Sketchbook introduction</a>.
</video>

## What you get

- **Sources your team can change.** Set a brand, name your token roles, and write down how components should behave. [See what you edit](/concepts/how-it-works/#what-you-edit).
- **Checks you can run as you work.** Find a broken alias or stale output before it reaches the rest of the system. [See what the checks cover](/concepts/checks/).
- **A library you can try.** Explore <!-- stat:components --> components in the [live demo](/demo/). Keep the parts that fit your product and change the rest.
- **Project guidance for coding tools.** Choose an [agent profile](/concepts/agent-compatibility/) when you want your client to load Sketchbook’s instructions or use a supported edit guard.

## Where to go next

- [Use Sketchbook in an existing app](/guides/adopt-in-app/)
- [Bring your own tokens](/guides/import-tokens/)
- [Look up a CLI command](/cli/overview/)
- [Install a plugin for your coding tool](/plugins/)
- [See what has been tested](/reference/evidence/)
