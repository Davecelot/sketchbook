import { Rpc } from "@opencode/plugin/rpc";

export const SketchbookRpc = Rpc.define({
  id: "sketchbook",
  methods: {
    capabilities: {
      input: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: {
          protocolVersion: { type: "string" },
          envelopeVersion: { type: "number" },
          engine: {
            type: "object",
            properties: {
              name: { type: "string" },
              version: { type: "string" },
            },
            required: ["name", "version"],
          },
          commands: { type: "array" },
        },
        required: ["protocolVersion", "envelopeVersion", "engine", "commands"],
      },
    },
  },
  events: {},
});
