import { Plugin } from "@opencode/plugin/gui";
import {
  formatApplyResult,
  formatOperationProgress,
  formatPreviewPlan,
  formatStatusOverview,
} from "./views/operations.js";

/**
 * EXPERIMENTAL Desktop interface for Sketchbook (`./gui-experimental`).
 *
 * This surface is explicitly experimental, per the plugin decision record:
 * it must never destabilize the server or TUI parts. The Desktop panel is a
 * read-only rendering of the same shared view sources the TUI uses
 * (`src/views/operations.ts`); any apply flow goes through the same
 * preview-then-apply-after-confirmation RPC path as the TUI, so no writes
 * happen outside apply-after-validation. Setup performs no engine work.
 */

/** Stable marker used by hosts and tests to identify the experimental bundle. */
export const GUI_EXPERIMENTAL_MARKER = "sketchbook-desktop-experimental";

export const SKETCHBOOK_DESKTOP_VIEWS = {
  status: formatStatusOverview,
  operation: formatOperationProgress,
  preview: formatPreviewPlan,
  applyResult: formatApplyResult,
} as const;

export default Plugin.define({
  i18n: {
    en: {
      title: "Sketchbook (experimental)",
      statusTitle: "Sketchbook status (experimental)",
    },
  },
  setup() {
    // The desktop panel renders SKETCHBOOK_DESKTOP_VIEWS (read-only) and
    // routes any mutation through the SketchbookRpc preview → confirm →
    // apply flow shared with the TUI. Nothing to register eagerly: setup
    // must stay free of engine execution and project writes.
  },
});
