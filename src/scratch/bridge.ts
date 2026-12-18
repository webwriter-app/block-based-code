/**
 * Keeps a scratch-blocks workspace and scratch-vm in step, the part of a Scratch editor that connects the two:
 * the VM sends the scripts of the edited target, glows and reported values; the workspace sends its changes
 * in the event format that the VM reads. scratch-blocks 2 names a few events differently from the version that
 * scratch-vm was written for; they are translated here.
 */
import type VirtualMachine from "scratch-vm";
import { ScratchBlocks, activate } from "./blocks";

type WorkspaceSvg = ScratchBlocks.WorkspaceSvg;

/** A Blockly event as the VM reads it: plain fields. */
type VmEvent = Record<string, unknown> & { type: string };

/** Where the workspace was scrolled to for each target, so that switching sprites keeps the view. */
interface View {
  scrollX: number;
  scrollY: number;
  scale: number;
}

export class WorkspaceBridge {
  /** Events from loading scripts into the workspace are not changes; the VM already has the scripts. */
  private loading = false;

  private toolboxFrame = 0;

  private readonly views = new Map<string, View>();

  private disposed = false;

  private readonly listeners: [string, (...args: never[]) => void][] = [];

  constructor(
    readonly workspace: WorkspaceSvg,
    readonly vm: VirtualMachine,
    private readonly container: HTMLElement,
    private readonly overlay: HTMLElement,
    private readonly toolbox: () => string | null,
    private readonly offered: () => readonly string[] | null,
  ) {
    workspace.registerToolboxCategoryCallback("VARIABLE", (target) => this.variablesCategory(target as WorkspaceSvg));
    workspace.registerToolboxCategoryCallback("PROCEDURE", (target) => ScratchBlocks.ScratchProcedures.getProceduresCategory(target as WorkspaceSvg));
    workspace.addChangeListener(this.onWorkspaceEvent);
    workspace.getFlyout()?.getWorkspace().addChangeListener(this.onFlyoutEvent);
    this.on("workspaceUpdate", this.onWorkspaceUpdate);
    this.on("SCRIPT_GLOW_ON", ({ id }: { id: string }) => this.glow(id, true));
    this.on("SCRIPT_GLOW_OFF", ({ id }: { id: string }) => this.glow(id, false));
    this.on("VISUAL_REPORT", ({ id, value }: { id: string; value: unknown }) => this.report(id, value));
    this.on("EXTENSION_ADDED", this.onExtensionAdded);
    this.on("BLOCKSINFO_UPDATE", this.onExtensionAdded);
    this.on("TOOLBOX_EXTENSIONS_NEED_UPDATE", () => this.refreshToolbox());
    this.on("MONITORS_UPDATE", () => this.syncCheckboxes());
    for (const type of ["pointerdown", "focusin", "wheel"]) container.addEventListener(type, this.activate, { capture: true });
  }

  private on(event: string, listener: (...args: never[]) => void): void {
    this.vm.on(event, listener as never);
    this.listeners.push([event, listener]);
  }

  /** The blocks of the Variables category, without variables or lists if the teacher did not offer them. */
  private variablesCategory(workspace: WorkspaceSvg): Element[] {
    const all = ScratchBlocks.ScratchVariables.getVariablesCategory(workspace);
    const usable = this.offered();
    if (!usable) return all;
    const lists = all.findIndex((element) => element.getAttribute("callbackKey") === "CREATE_LIST");
    const split = lists < 0 ? all.length : lists;
    return [
      ...(usable.includes("variables") ? all.slice(0, split) : []),
      ...(usable.includes("lists") ? all.slice(split) : []),
    ];
  }

  /** Makes this workspace the one Blockly's global dialogs and lookups use. */
  readonly activate = (): void => {
    if (!this.disposed) activate(this.workspace, this.overlay);
  };

  /** Shows the scripts of the target the VM edits now. */
  private readonly onWorkspaceUpdate = (data: { xml: string }): void => {
    if (this.disposed) return;
    const previous = (this.workspace as unknown as { webwriterTarget?: string }).webwriterTarget;
    if (previous) this.views.set(previous, { scrollX: this.workspace.scrollX, scrollY: this.workspace.scrollY, scale: this.workspace.scale });
    const target = this.vm.editingTarget?.id;
    (this.workspace as unknown as { webwriterTarget?: string }).webwriterTarget = target;
    this.activate();
    this.loading = true;
    try {
      const dom = ScratchBlocks.utils.xml.textToDom(data.xml);
      ScratchBlocks.clearWorkspaceAndLoadFromXml(dom, this.workspace);
    } catch (error) {
      console.error("<webwriter-block-based-code>: the scripts could not be shown.", error);
    } finally {
      // Blockly delivers the load events after a timeout; this one runs after it.
      setTimeout(() => { this.loading = false; });
    }
    const view = target ? this.views.get(target) : undefined;
    if (view) {
      this.workspace.setScale(view.scale);
      this.workspace.scroll(view.scrollX, view.scrollY);
    } else {
      this.workspace.scrollCenter?.();
    }
    this.workspace.clearUndo();
    this.refreshToolbox();
  };

  private glow(id: string, on: boolean): void {
    if (this.disposed) return;
    try {
      this.activate();
      ScratchBlocks.glowStack(id, on);
    } catch {
      // The script belongs to another target than the one shown.
    }
  }

  private report(id: string, value: unknown): void {
    if (this.disposed) return;
    try {
      this.activate();
      ScratchBlocks.reportValue(id, String(value));
    } catch {
      // The reporter is no longer shown.
    }
  }

  /** Defines the blocks of an extension the VM loaded and shows its category. */
  private readonly onExtensionAdded = (categoryInfo: {
    blocks?: { json?: object; info?: { isDynamic?: boolean } }[];
    menus?: { json?: object }[];
    customFieldTypes?: Record<string, { scratchBlocksDefinition?: { json?: object } }>;
  }): void => {
    const define = (items: ({ json?: object; info?: { isDynamic?: boolean } } | undefined)[]) => {
      const json = items.filter((item) => item?.json && !item.info?.isDynamic).map((item) => item!.json!);
      if (json.length) ScratchBlocks.common.defineBlocksWithJsonArray(json);
    };
    define(Object.values(categoryInfo.customFieldTypes ?? {}).map((type) => type.scratchBlocksDefinition));
    define(categoryInfo.menus ?? []);
    define(categoryInfo.blocks ?? []);
    this.refreshToolbox();
  };

  /** Builds the toolbox again on the next frame; several changes in one frame build it once. */
  refreshToolbox(): void {
    if (this.disposed || this.toolboxFrame) return;
    this.toolboxFrame = requestAnimationFrame(() => {
      this.toolboxFrame = 0;
      if (this.disposed) return;
      const xml = this.toolbox();
      if (!xml || !this.workspace.getToolbox()) return;
      this.activate();
      try {
        this.workspace.updateToolbox(xml);
        (this.workspace.getToolbox() as unknown as { forceRerender?: () => void }).forceRerender?.();
      } catch (error) {
        console.error("<webwriter-block-based-code>: the toolbox could not be built.", error);
      }
      this.syncCheckboxes();
    });
  }

  /** Changes the value of a shadow in the toolbox, such as the x position of "go to x: y:". */
  setToolboxValue(id: string, value: string): void {
    const block = this.workspace.getFlyout()?.getWorkspace().getBlockById(id);
    const field = block?.inputList[0]?.fieldRow[0];
    if (field && field.getValue() !== value) field.setValue(value);
  }

  /** Ticks the checkboxes of the reporters whose monitors are shown. */
  private syncCheckboxes(): void {
    const flyout = this.workspace.getFlyout() as unknown as { setCheckboxState?: (id: string, value: boolean) => void; getWorkspace(): WorkspaceSvg } | null;
    if (!flyout?.setCheckboxState) return;
    const state = (this.vm.runtime as unknown as { getMonitorState(): Map<string, { get(key: string): unknown }> }).getMonitorState();
    const flyoutWorkspace = flyout.getWorkspace();
    for (const block of flyoutWorkspace.getTopBlocks(false)) {
      if (!block.getIcon?.("checkbox")) continue;
      const monitor = state.get(monitorId(block));
      try {
        flyout.setCheckboxState(block.id, !!monitor?.get("visible"));
      } catch {
        // A block without a checkbox.
      }
    }
  }

  private readonly onWorkspaceEvent = (event: ScratchBlocks.Events.Abstract): void => {
    // Blockly can still deliver a variable event after the VM clears the old stage and before it installs the next one.
    if (this.disposed || this.loading || !this.vm.editingTarget) return;
    const json = event as unknown as Record<string, unknown> & { type: string; blockId?: string; targetType?: string };
    if (json.type === "click" && json.targetType === "block" && json.blockId) {
      const root = this.workspace.getBlockById(json.blockId)?.getRootBlock();
      if (root) this.vm.runtime.toggleScript(root.id, { stackClick: true });
      return;
    }
    const translated = translate(event);
    if (!translated) return;
    this.vm.blockListener(translated);
    this.vm.variableListener(translated);
    if (translated.type.startsWith("var_") || touchesProcedures(event)) this.refreshToolbox();
  };

  private readonly onFlyoutEvent = (event: ScratchBlocks.Events.Abstract): void => {
    if (this.disposed) return;
    const json = event as unknown as { type: string; blockId?: string; targetType?: string; element?: string };
    const flyoutWorkspace = this.workspace.getFlyout()?.getWorkspace();
    if (!flyoutWorkspace || !json.blockId) return;
    const block = flyoutWorkspace.getBlockById(json.blockId);
    if (json.type === "click" && json.targetType === "block" && block) {
      // The VM runs the blocks of the toolbox from its own copy, made from the block as it is now.
      const root = block.getRootBlock();
      this.registerFlyoutBlock(root, true);
      this.vm.runtime.toggleScript(root.id, { stackClick: true });
      return;
    }
    if (json.type === "change" && block) {
      this.registerFlyoutBlock(block.getRootBlock(), false);
      const translated = translate(event);
      if (translated) {
        this.vm.flyoutBlockListener(translated);
        this.vm.monitorBlockListener(translated);
      }
    }
  };

  /** Tells the VM about a block of the toolbox, which it needs for clicks and monitor checkboxes. */
  private registerFlyoutBlock(block: ScratchBlocks.Block, replace: boolean): void {
    const flyoutBlocks = (this.vm.runtime as unknown as { flyoutBlocks: { getBlock(id: string): unknown; deleteBlock(id: string): void } }).flyoutBlocks;
    if (flyoutBlocks.getBlock(block.id)) {
      if (!replace) return;
      flyoutBlocks.deleteBlock(block.id);
    }
    const xml = ScratchBlocks.Xml.blockToDomWithXY(block) as Element;
    const create = { type: "create", blockId: block.id, xml };
    this.vm.flyoutBlockListener(create);
    this.vm.monitorBlockListener(create);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.toolboxFrame);
    for (const [event, listener] of this.listeners) this.vm.removeListener(event, listener as never);
    for (const type of ["pointerdown", "focusin", "wheel"]) this.container.removeEventListener(type, this.activate, { capture: true });
    this.workspace.removeChangeListener(this.onWorkspaceEvent);
  }
}

/** The id of a reporter's monitor: reporters with a menu get one monitor per option, as scratch-vm names them. */
function monitorId(block: ScratchBlocks.Block): string {
  if (block.type === "data_variable" || block.type === "data_listcontents") return block.id;
  let id = block.id;
  for (const input of block.inputList) {
    for (const field of input.fieldRow) {
      if (!field.name || !field.EDITABLE) continue;
      const value = String(field.getValue());
      id += `_${field.name === "CURRENTMENU" ? value.toLowerCase() : value}`;
    }
  }
  return id;
}

/** Whether an event creates, deletes or changes a custom block, which changes the "My Blocks" category. */
function touchesProcedures(event: ScratchBlocks.Events.Abstract): boolean {
  const json = event as unknown as { type: string; json?: { type?: string }; oldJson?: { type?: string }; element?: string; xml?: Element };
  const type = json.json?.type ?? json.oldJson?.type ?? json.xml?.getAttribute?.("type") ?? "";
  return type.startsWith("procedures_") || (json.type === "change" && json.element === "mutation");
}

/**
 * The event in the shape scratch-vm reads. Block and variable events of Blockly 12 match the old format;
 * comment events get the field names the VM expects, and scratch-blocks' block comment events become the VM's
 * comment events.
 */
export function translate(event: ScratchBlocks.Events.Abstract): VmEvent | null {
  const e = event as unknown as Record<string, any> & { type: string };
  switch (e.type) {
    case "create":
    case "delete":
    case "move":
    case "change":
    case "var_create":
    case "var_rename":
    case "var_delete":
    case "dragOutside":
    case "endDrag":
      return e as VmEvent;
    case "block_comment_create":
      return {
        type: "comment_create", commentId: e.commentId, blockId: e.blockId ?? null, text: "",
        xy: { x: e.json?.x ?? 0, y: e.json?.y ?? 0 }, width: e.json?.width ?? 200, height: e.json?.height ?? 200, minimized: false,
      };
    case "comment_create": {
      const json = e.json ?? {};
      return {
        type: "comment_create", commentId: e.commentId, blockId: null, text: json.text ?? "",
        xy: { x: json.x ?? 0, y: json.y ?? 0 }, width: json.width ?? 200, height: json.height ?? 200, minimized: !!json.collapsed,
      };
    }
    case "block_comment_change":
    case "comment_change":
      return { type: "comment_change", commentId: e.commentId, blockId: e.blockId, newContents_: { text: String(e.newContents_ ?? "") } };
    case "block_comment_collapse":
    case "comment_collapse":
      return { type: "comment_change", commentId: e.commentId, blockId: e.blockId, newContents_: { minimized: !!e.newCollapsed } };
    case "block_comment_resize":
    case "comment_resize": {
      const size = e.newSize ?? {};
      return { type: "comment_change", commentId: e.commentId, blockId: e.blockId, newContents_: { width: size.width, height: size.height } };
    }
    case "block_comment_move":
    case "comment_move":
      return e.newCoordinate_ ? { type: "comment_move", commentId: e.commentId, blockId: e.blockId, newCoordinate_: { x: e.newCoordinate_.x, y: e.newCoordinate_.y } } : null;
    case "block_comment_delete":
    case "comment_delete":
      return { type: "comment_delete", commentId: e.commentId, blockId: e.blockId ?? null };
    default:
      return null;
  }
}
