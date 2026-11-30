import { Plugin } from "@opencode/plugin/tui";
import { setupTui } from "./server/tui.js";

/**
 * The Sketchbook TUI plugin: status overview, operation progress, and the
 * preview/apply workflow, all over the shared RPC surface. Degrades
 * gracefully when the host context lacks TUI APIs (headless or older host):
 * setup reports the gap instead of throwing so the server plugin is never
 * destabilized.
 */
export default Plugin.define({
  id: "sketchbook.tui",
  async setup(ctx) {
    const report = await setupTui(ctx as never);
    if (!report.supported) {
      // Host without TUI APIs: nothing was registered and nothing threw.
      return;
    }
    // keymap layers are removed by the host when the plugin deactivates;
    // there is nothing further to dispose.
  },
});
