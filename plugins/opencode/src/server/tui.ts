import { createSketchbookRpcHandlers, type RpcCallContext } from "./rpc.js";
import type { SketchbookRpcHandlers } from "./rpc.js";
import { SketchbookRpc } from "../rpc.js";
import type { Plugin } from "@opencode/plugin";
import {
  formatApplyResult,
  formatOperationProgress,
  formatPreviewPlan,
  formatStatusOverview,
} from "../views/operations.js";
import type { StatusOperationView } from "../views/operations.js";

/**
 * TUI workflows over the Sketchbook RPC surface. Everything the workflows
 * show or do goes through the typed RPC handlers (`capabilities`, `status`,
 * `preview`, `apply`), never around them, so the TUI has exactly the same
 * permission and dry-run behavior as every other client.
 *
 * The host may lack TUI APIs (headless server plugin context, older host):
 * every touch point is feature-detected and the setup degrades to a report
 * with `supported: false` instead of throwing, so the rest of the plugin is
 * never destabilized by a missing UI.
 */

export const TUI_COMMAND_IDS = {
  status: "sketchbook.status",
  operations: "sketchbook.operations",
  apply: "sketchbook.apply",
} as const;

export type TuiCommandId = (typeof TUI_COMMAND_IDS)[keyof typeof TUI_COMMAND_IDS];

export interface TuiSetupReport {
  /** False when the host context lacks the TUI APIs the workflows need. */
  supported: boolean;
  /** Palette command ids registered with `keymap.layer`. */
  commands: TuiCommandId[];
  /** Host APIs that were absent, driving the graceful degradation. */
  missing: string[];
}

/** Minimal structural view of the TUI plugin context we feature-detect. */
export interface TuiHostContext {
  readonly location?: { readonly directory?: string };
  /** The host permission surface, forwarded to every RPC operation. */
  readonly permission?: Plugin.Context["permission"];
  /** Session attribution for permission checks, when the host provides one. */
  readonly sessionID?: string;
  /** The host client; its RPC reaches the handlers the server plugin registered. */
  readonly client?: {
    readonly rpc?: (definition: typeof SketchbookRpc) => unknown;
  };
  readonly keymap?: {
    readonly layer: (factory: () => unknown) => void;
  };
  readonly ui?: {
    readonly router?: { readonly current: () => { readonly type: string; readonly sessionID?: string } };
    readonly dialog: {
      readonly alert: (options: { title: string; message: string }) => Promise<void>;
      readonly confirm: (options: {
        title: string;
        message: string;
        label?: { readonly confirm?: string; readonly cancel?: string };
      }) => Promise<boolean | undefined>;
      readonly select: <Value>(options: {
        title: string;
        options: readonly {
          readonly title: string;
          readonly value: Value;
          readonly description?: string;
        }[];
      }) => Promise<Value | undefined>;
    };
  };
}

export interface SetupTuiOptions {
  /** Prebuilt handlers (tests inject fakes). Built from `root` when omitted. */
  handlers?: SketchbookRpcHandlers;
  /** Project root used to build handlers when `handlers` is omitted. */
  root?: string;
  /** Overrides for the permission surface / session used by built handlers. */
  permission?: Plugin.Context["permission"];
  sessionID?: string;
}

const TUI_TITLE = "Sketchbook";

interface PaletteCommand {
  name: string;
  summary?: string;
  dryRun?: boolean;
  mutates?: boolean;
  interactiveOnly?: boolean;
  args?: readonly { readonly name: string; readonly required?: boolean }[];
}

interface CapabilitiesLike {
  engine?: { name?: string; version?: string };
  protocolVersion?: string;
  envelopeVersion?: number;
  commands?: readonly unknown[];
}

/** A palette option must run from the command name alone; the palette has no argument prompts. */
const paletteInvocable = (command: PaletteCommand): boolean =>
  !!command.dryRun
  && !!command.mutates
  && !command.interactiveOnly
  && !(command.args ?? []).some((arg) => arg.required);


function serverHandlers(ctx: TuiHostContext): SketchbookRpcHandlers | undefined {
  if (typeof ctx.client?.rpc !== "function") return undefined;
  const server = ctx.client.rpc(SketchbookRpc) as Record<
    string,
    (input: unknown, options?: { signal?: AbortSignal; location?: { directory?: string } }) => Promise<unknown>
  >;
  // A shared background service hosts many locations; without one the call misses this project's plugin instance.
  const directory = ctx.location?.directory;
  return Object.fromEntries(
    Object.keys(SketchbookRpc.methods).map((name) => [
      name,
      (input: unknown, context: RpcCallContext) =>
        server[name]!(input, { signal: context.signal, ...(directory ? { location: { directory } } : {}) }),
    ]),
  ) as unknown as SketchbookRpcHandlers;
}

/**
 * Registers the Sketchbook TUI workflows. Pure with respect to the engine:
 * handlers are created but nothing is invoked until a command runs.
 */
export async function setupTui(
  ctx: TuiHostContext,
  options: SetupTuiOptions = {},
): Promise<TuiSetupReport> {
  const missing: string[] = [];
  if (!ctx.ui?.dialog) missing.push("ui.dialog");
  if (!ctx.keymap?.layer) missing.push("keymap.layer");
  if (missing.length > 0) {
    return { supported: false, commands: [], missing };
  }

  // A TUI context has no permission surface, so local handlers fail closed on a
  // project engine; the server plugin's RPC carries the host's permissions.
  const remote = options.handlers ? undefined : serverHandlers(ctx);
  const handlers =
    options.handlers
    ?? remote
    ?? createSketchbookRpcHandlers({
      root: options.root ?? ctx.location?.directory ?? process.cwd(),
      // The host permission surface flows through the TUI exactly as it does
      // for tools and RPC, so TUI applies assert the same permission set.
      permission: options.permission ?? ctx.permission,
      sessionID: options.sessionID ?? ctx.sessionID,
    });
  const ui = ctx.ui!;
  const dialog = ui.dialog;

  const alert = async (title: string, lines: string[]): Promise<void> => {
    await dialog.alert({ title, message: lines.join("\n") });
  };

  const describeError = (error: unknown): string => {
    if (error instanceof Error) return error.message;
    if (error && typeof error === "object") {
      // Typed RPC failures arrive as { type, message, data: { message, ... } }.
      const data = (error as { data?: { message?: string } }).data;
      if (typeof data?.message === "string") return data.message;
      if (typeof (error as { message?: string }).message === "string") {
        return (error as { message?: string }).message!;
      }
      return JSON.stringify(error);
    }
    return String(error);
  };

  // The host asserts permissions only inside a session, and the local fallback
  // would fail closed without one. Ask before doing any work in either case.
  const sessionInput = async (title: string): Promise<{ sessionID?: string } | undefined> => {
    const route = ui.router?.current();
    if (route?.type === "session" && route.sessionID) return { sessionID: route.sessionID };
    await alert(title, ["Open a session first: OpenCode asks for Sketchbook permissions inside a session."]);
    return undefined;
  };

  /** Status overview: engine, protocol surface, and recent operations. */
  const showStatus = async (): Promise<void> => {
    const session = await sessionInput(`${TUI_TITLE} — status`);
    if (!session) return;
    const [capabilities, status] = await Promise.allSettled([
      handlers.capabilities(session, {}),
      handlers.status({}, {}),
    ]);
    const caps = capabilities.status === "fulfilled" ? (capabilities.value as CapabilitiesLike) : undefined;
    const ops =
      status.status === "fulfilled"
        ? ((status.value as { operations?: StatusOperationView[] }).operations ?? [])
        : [];
    const lines = formatStatusOverview({
      engine: caps?.engine,
      protocolVersion: caps?.protocolVersion,
      envelopeVersion: caps?.envelopeVersion,
      commandCount: caps?.commands?.length,
      operations: ops,
    });
    if (capabilities.status === "rejected") {
      lines.push(`Capabilities unavailable: ${describeError(capabilities.reason)}`);
    }
    await alert(`${TUI_TITLE} — status`, lines);
  };

  /** Operation progress view for every operation known to this session. */
  const showOperations = async (): Promise<void> => {
    try {
      const result = (await handlers.status({}, {})) as { operations?: StatusOperationView[] };
      const ops = result.operations ?? [];
      const lines =
        ops.length === 0
          ? ["No Sketchbook operations in this session yet."]
          : ops.flatMap((operation) => formatOperationProgress(operation));
      await alert(`${TUI_TITLE} — operations`, lines);
    } catch (error) {
      await alert(`${TUI_TITLE} — operations`, [`Status unavailable: ${describeError(error)}`]);
    }
  };

  /**
   * Preview/apply flow: pick a command, review its dry-run plan, then apply
   * after an explicit confirmation. Cancelling discards the preview; the
   * only project writes happen through `apply` after that confirmation.
   */
  const showApplyFlow = async (): Promise<void> => {
    const session = await sessionInput(TUI_TITLE);
    if (!session) return;
    let commands: PaletteCommand[] | undefined;
    try {
      const caps = (await handlers.capabilities(session, {})) as CapabilitiesLike;
      commands = (caps.commands ?? [])
        .map((command) => command as PaletteCommand)
        .filter(paletteInvocable);
    } catch (error) {
      await alert(TUI_TITLE, [`Capabilities unavailable: ${describeError(error)}`]);
      return;
    }
    if (commands === undefined || commands.length === 0) {
      await alert(TUI_TITLE, ["The engine exposes no commands the palette can preview without extra input."]);
      return;
    }
    const picked = await dialog.select({
      title: `${TUI_TITLE}: preview a command`,
      options: commands.map((command) => ({
        title: command.name,
        value: command.name,
        ...(command.summary ? { description: command.summary } : {}),
      })),
    });
    if (picked === undefined) return;

    // The flow owns an abort signal so a discarded preview cannot leave a
    // still-running engine behind.
    const flow = new AbortController();
    const flowContext = { signal: flow.signal };
    let operationID: string;
    let planLines: string[];
    try {
      const previewed = (await handlers.preview({ command: picked, ...session }, flowContext)) as {
        operationID: string;
        envelope: Record<string, unknown>;
        preview?: { fingerprint?: string; status?: string; id?: string };
      };
      // The preview record id is what apply consumes; the operation id only
      // tracks the preview run itself.
      operationID = previewed.preview?.id ?? previewed.operationID;
      planLines = formatPreviewPlan(previewed.envelope, previewed.preview);
    } catch (error) {
      flow.abort();
      await alert(TUI_TITLE, [`Preview failed: ${describeError(error)}`]);
      return;
    }

    const confirmed = await dialog.confirm({
      title: `${TUI_TITLE}: apply preview`,
      message: planLines.join("\n"),
      label: { confirm: "Apply", cancel: "Discard" },
    });
    if (confirmed !== true) {
      flow.abort();
      await alert(TUI_TITLE, [`Preview discarded for ${picked}; nothing was written.`]);
      return;
    }
    try {
      const applied = (await handlers.apply({ operationID, ...session }, flowContext)) as Record<string, unknown>;
      await alert(TUI_TITLE, formatApplyResult(applied));
    } catch (error) {
      // Includes SKETCHBOOK_STALE_PREVIEW: the project moved on since the
      // preview, so the apply was rejected and nothing was written.
      flow.abort();
      await alert(TUI_TITLE, [`Apply rejected: ${describeError(error)}`]);
    }
  };

  ctx.keymap!.layer(() => ({
    mode: "global",
    commands: [
      {
        id: TUI_COMMAND_IDS.status,
        title: "Sketchbook: status overview",
        description: "Engine, protocol surface, and recent Sketchbook operations",
        group: "Sketchbook",
        palette: true,
        run: () => {
          void showStatus();
        },
      },
      {
        id: TUI_COMMAND_IDS.operations,
        title: "Sketchbook: operation progress",
        description: "Progress of every Sketchbook operation in this session",
        group: "Sketchbook",
        palette: true,
        run: () => {
          void showOperations();
        },
      },
      {
        id: TUI_COMMAND_IDS.apply,
        title: "Sketchbook: preview and apply",
        description: "Dry-run a command, review the plan, apply after confirmation",
        group: "Sketchbook",
        palette: true,
        run: () => {
          void showApplyFlow();
        },
      },
    ],
  }));

  return { supported: true, commands: [...Object.values(TUI_COMMAND_IDS)], missing: [] };
}
