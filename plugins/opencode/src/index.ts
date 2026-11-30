import { Plugin } from "@opencode/plugin";
import { setupTools } from "./server/tools.js";

export default Plugin.define({
  id: "sketchbook",
  async setup(ctx) {
    await setupTools(ctx);
  },
});
