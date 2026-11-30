import { Plugin } from "@opencode/plugin";
import { setupTools } from "./server/tools.js";
import { setupGuardHooks } from "./server/guard-hooks.js";
import { setupDecisionGuardHooks } from "./server/decision-guard-hooks.js";
import { setupCatalogSurfaces } from "./server/catalog.js";
import { setupRpc } from "./server/rpc.js";

export default Plugin.define({
  id: "sketchbook",
  async setup(ctx) {
    await setupTools(ctx);
    await setupRpc(ctx);
    await setupCatalogSurfaces(ctx);
    const disposeGuards = await setupGuardHooks(ctx);
    const disposeDecisions = await setupDecisionGuardHooks(ctx);
    return async () => {
      await disposeDecisions();
      await disposeGuards();
    };
  },
});
