import { Plugin } from "@opencode/plugin";
import { setupTools } from "./server/tools.js";
import { setupGuardHooks } from "./server/guard-hooks.js";

export default Plugin.define({
  id: "sketchbook",
  async setup(ctx) {
    await setupTools(ctx);
    return setupGuardHooks(ctx);
  },
});
