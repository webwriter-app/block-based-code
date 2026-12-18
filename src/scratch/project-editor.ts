/**
 * The Scratch 3 editor and player of the widget: scripts on the left; the stage, its sprites, costumes and sounds
 * on the right. It runs one project in scratch-vm and tells the widget when the learner or author changed it.
 */
import { CSSResult, html, nothing, PropertyValues, TemplateResult } from "lit";
import { property, query, state } from "lit/decorators.js";
import { LitElementWw } from "@webwriter/lit";
import { checkFileSize } from "@webwriter/widget/messages/shared";
import { widgetMsg } from "@webwriter/lit/localize";
import ArrowsMaximizeIcon from "@tabler/icons/outline/arrows-maximize.svg";
import ArrowsMinimizeIcon from "@tabler/icons/outline/arrows-minimize.svg";
import AlertTriangleIcon from "@tabler/icons/outline/alert-triangle.svg";
import CheckIcon from "@tabler/icons/outline/check.svg";
import CopyIcon from "@tabler/icons/outline/copy.svg";
import PlayerStopIcon from "@tabler/icons/filled/player-stop.svg";
import PlayerPlayIcon from "@tabler/icons/outline/player-play.svg";
import PlusIcon from "@tabler/icons/outline/plus.svg";
import PuzzleIcon from "@tabler/icons/outline/puzzle.svg";
import TrashIcon from "@tabler/icons/outline/trash.svg";
import UploadIcon from "@tabler/icons/outline/upload.svg";
import FlagIcon from "../../node_modules/scratch-blocks/media/green-flag.svg";

import SlButton from "@shoelace-style/shoelace/dist/components/button/button.component.js";
import SlCheckbox from "@shoelace-style/shoelace/dist/components/checkbox/checkbox.component.js";
import SlDialog from "@shoelace-style/shoelace/dist/components/dialog/dialog.component.js";
import SlDropdown from "@shoelace-style/shoelace/dist/components/dropdown/dropdown.component.js";
import SlIcon from "@shoelace-style/shoelace/dist/components/icon/icon.component.js";
import SlIconButton from "@shoelace-style/shoelace/dist/components/icon-button/icon-button.component.js";
import SlInput from "@shoelace-style/shoelace/dist/components/input/input.component.js";
import SlMenu from "@shoelace-style/shoelace/dist/components/menu/menu.component.js";
import SlMenuItem from "@shoelace-style/shoelace/dist/components/menu-item/menu-item.component.js";
import SlRadio from "@shoelace-style/shoelace/dist/components/radio/radio.component.js";
import SlRadioGroup from "@shoelace-style/shoelace/dist/components/radio-group/radio-group.component.js";
import SlTab from "@shoelace-style/shoelace/dist/components/tab/tab.component.js";
import SlTabGroup from "@shoelace-style/shoelace/dist/components/tab-group/tab-group.component.js";
import SlTabPanel from "@shoelace-style/shoelace/dist/components/tab-panel/tab-panel.component.js";

import type { RenderedTarget } from "scratch-vm";
import { Application } from "../components/application";
import { Help } from "../components/help";
import { Toolbar } from "../components/toolbar";
import { ToolbarButton } from "../components/toolbar-button";
import { styles } from "./project-editor.styles";
import { ScratchRuntime, STAGE_HEIGHT, STAGE_WIDTH, type LoadReport } from "./runtime";
import { WorkspaceBridge } from "./bridge";
import { activate, alignOverlay, createDeclarationWorkspace, createWorkspace, ScratchBlocks, setBlockLocale, watchMedia, type WorkspaceHost } from "./blocks";
import { COORDINATE_SHADOWS, OFFERED_EXTENSIONS, toolboxXml } from "./toolbox";
import { blockMessage, extensionMessage, extensionName, scratchLocale, setVmLocale } from "./locale";
import { ExtensionRefusedError, type ExtensionLimit } from "./offline";
import { ProjectArchive, ProjectError, writeArchive, type ProjectSource } from "./sb3";
import { bunnyCostume, spriteTarget } from "./default-project";

/** A dialog that scratch-blocks or the sprite pane asked for. */
type Dialog =
  | { kind: "prompt"; title: string; message: string; value: string; scope: boolean; callback: (value: string | null, options?: { scope?: string }) => void }
  | { kind: "alert"; message: string }
  | { kind: "confirm"; message: string; callback: (confirmed: boolean) => void }
  | { kind: "procedure"; mutation: Element; callback: (mutation?: Element) => void };

/** A monitor as the stage shows it. */
interface MonitorView {
  id: string;
  label: string;
  value: unknown;
  mode: "default" | "large" | "slider" | "list";
  x: number;
  y: number;
  width: number;
  height: number;
  sliderMin: number;
  sliderMax: number;
  isDiscrete: boolean;
  targetId: string | null;
  params: Record<string, string>;
}

/** Names of extensions that the widget cannot run fully, for the notes under the stage. */
const EXTENSION_NAMES: Record<string, string> = {
  text2speech: "Text to Speech",
  translate: "Translate",
  videoSensing: "Video Sensing",
  wedo2: "LEGO Education WeDo 2.0",
  ev3: "LEGO MINDSTORMS EV3",
  boost: "LEGO BOOST",
  microbit: "micro:bit",
  gdxfor: "Go Direct Force & Acceleration",
  pen: "Pen",
  music: "Music",
};

/** How long the widget waits after the last change before it writes the project, in milliseconds. */
const SAVE_DELAY = 1500;

/** How far the pointer moves before a press on a sprite becomes a drag, in pixels. */
const DRAG_DISTANCE = 3;

/** Detail of the `projectchange` event: a function that returns the project file. */
export type ProjectChangeEvent = CustomEvent<{ save: () => Promise<Uint8Array> }>;

export class ScratchProjectEditor extends LitElementWw {
  private readonly msg = widgetMsg(this);

  static scopedElements = {
    "webwriter-blocks-application": Application,
    "webwriter-blocks-toolbar": Toolbar,
    "webwriter-blocks-toolbar-button": ToolbarButton,
    "webwriter-blocks-help": Help,
    "sl-button": SlButton,
    "sl-checkbox": SlCheckbox,
    "sl-dialog": SlDialog,
    "sl-dropdown": SlDropdown,
    "sl-icon": SlIcon,
    "sl-icon-button": SlIconButton,
    "sl-input": SlInput,
    "sl-menu": SlMenu,
    "sl-menu-item": SlMenuItem,
    "sl-radio": SlRadio,
    "sl-radio-group": SlRadioGroup,
    "sl-tab": SlTab,
    "sl-tab-group": SlTabGroup,
    "sl-tab-panel": SlTabPanel,
  };

  public static get styles(): CSSResult[] {
    return [styles];
  }

  /** The project to show. A new object loads it; the editor never changes it. */
  @property({ attribute: false })
  public accessor source: ProjectSource | null = null;

  /** Locks the scripts, sprites, costumes and sounds; the stage still runs. */
  @property({ type: Boolean })
  public accessor readonly = false;

  /** The toolbox entries a teacher offers (opcodes, `variables`, `lists`, `myBlocks`, `pen`, `music`); null offers all. */
  @property({ attribute: false })
  public accessor usableBlocks: readonly string[] | null = null;

  /** The widget's language. */
  @property({ type: String })
  public accessor locale = "en";

  /** Whether the widget is in fullscreen mode, for the toolbar button. */
  @property({ type: Boolean })
  public accessor fullscreen = false;

  @state() private accessor status: "loading" | "ready" | "error" = "loading";

  @state() private accessor error = "";

  @state() private accessor notes: string[] = [];

  @state() private accessor running = false;

  @state() private accessor version = 0;

  @state() private accessor monitors: MonitorView[] = [];

  @state() private accessor question: string | null = null;

  @state() private accessor dialog: Dialog | null = null;

  @state() private accessor scale = 1;

  @state() private accessor printImage = "";

  @query("#workspace") private accessor workspaceContainer!: HTMLDivElement;

  @query("#overlay-root") private accessor overlay!: HTMLDivElement;

  @query("#frame") private accessor frame!: HTMLDivElement;

  @query("canvas") private accessor canvas!: HTMLCanvasElement;

  @query("sl-dialog") private accessor dialogElement!: SlDialog;

  /** The running project. */
  public runtime?: ScratchRuntime;

  private workspace?: ScratchBlocks.WorkspaceSvg;

  private bridge?: WorkspaceBridge;

  private mediaObserver?: MutationObserver;

  private loadedSource: ProjectSource | null = null;

  private saveTimer = 0;

  private syncTimer = 0;

  private toolboxKey = "";

  private readonly thumbnails = new Map<string, string>();

  private readonly resizeObserver = new ResizeObserver(() => this.onResize());

  private drag?: { pointerId: number; targetId: string | null; startX: number; startY: number; offsetX: number; offsetY: number; dragging: boolean };

  private declaration?: { workspace: ScratchBlocks.WorkspaceSvg; declaration: ScratchBlocks.BlockSvg };

  /** What scratch-blocks asks of the widget. */
  private readonly host: WorkspaceHost = this.createHost();

  private createHost(): WorkspaceHost {
    const editor = this;
    return {
      get vm() {
        return editor.runtime!.vm;
      },
      prompt: (message, value, title, varType, callback) => {
        const scope = !this.runtime?.vm.editingTarget?.isStage
          && (title === blockMessage("VARIABLE_MODAL_TITLE", "New Variable") || title === blockMessage("LIST_MODAL_TITLE", "New List"));
        this.openDialog({ kind: "prompt", title: title ?? "", message, value, scope, callback });
      },
      alert: (message) => this.openDialog({ kind: "alert", message }),
      confirm: (message, callback) => this.openDialog({ kind: "confirm", message, callback }),
      editProcedure: (mutation, callback) => this.openDialog({ kind: "procedure", mutation, callback }),
    };
  }

  /** Whether scripts, sprites, costumes and sounds can be changed. */
  private get canEdit(): boolean {
    return !this.readonly;
  }

  private get blockLocale(): string {
    return scratchLocale(this.locale);
  }

  private printWindow?: Window | null;

  public connectedCallback(): void {
    super.connectedCallback();
    this.printWindow = this.ownerDocument.defaultView;
    this.printWindow?.addEventListener("beforeprint", this.onBeforePrint);
  }

  public disconnectedCallback(): void {
    this.printWindow?.removeEventListener("beforeprint", this.onBeforePrint);
    this.printWindow = null;
    this.resizeObserver.disconnect();
    clearTimeout(this.syncTimer);
    // A pending change is written before the editor goes away.
    if (this.saveTimer) this.flushChange();
    this.disposeWorkspace();
    this.runtime?.dispose();
    this.runtime = undefined;
    super.disconnectedCallback();
  }

  protected firstUpdated(changed: PropertyValues): void {
    super.firstUpdated(changed);
    const runtime = new ScratchRuntime(this.canvas, (extension, limit) => this.noteLimit(extension, limit));
    this.runtime = runtime;
    const { vm } = runtime;
    vm.on("PROJECT_RUN_START", () => this.setRunning(true));
    vm.on("PROJECT_RUN_STOP", () => this.setRunning(false));
    vm.on("PROJECT_CHANGED", () => this.onProjectChanged());
    vm.on("targetsUpdate", () => this.scheduleSync());
    vm.on("MONITORS_UPDATE", (monitors: unknown) => this.onMonitors(monitors));
    vm.runtime.on("QUESTION", (question: string | null) => {
      this.question = question;
    });
    this.resizeObserver.observe(this.frame);
    this.createEditorWorkspace();
    void setVmLocale(vm, this.blockLocale);
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    if (!this.runtime) return;
    if (changed.has("source") && this.source !== this.loadedSource) void this.load(this.source);
    if ((changed.has("readonly") && changed.get("readonly") !== undefined) || (changed.has("locale") && changed.get("locale") !== undefined)) {
      this.recreateWorkspace();
      if (changed.has("locale")) void setVmLocale(this.runtime.vm, this.blockLocale).then(() => this.bridge?.refreshToolbox());
    } else if (changed.has("usableBlocks")) {
      this.toolboxKey = "";
      this.bridge?.refreshToolbox();
    }
    if (changed.has("dialog")) this.syncDialog();
  }

  /** Loads a project into the VM; the stage shows a note instead when it fails. */
  private async load(source: ProjectSource | null): Promise<void> {
    this.loadedSource = source;
    clearTimeout(this.saveTimer);
    this.saveTimer = 0;
    this.status = "loading";
    const runtime = this.runtime;
    if (!source || !runtime) return;
    this.error = "";
    this.notes = [];
    this.thumbnails.clear();
    let report: LoadReport;
    try {
      report = await runtime.load(source);
      // The VM reports its own loading as changes. Wait for them before accepting the first edit.
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    } catch (error) {
      if (this.runtime !== runtime || this.loadedSource !== source) return;
      console.warn("<webwriter-block-based-code>: the Scratch project could not be loaded.", error);
      this.status = "error";
      this.error = this.describeError(error);
      this.dispatchEvent(new CustomEvent("projecterror", { detail: { error }, bubbles: false }));
      return;
    }
    if (this.runtime !== runtime || this.loadedSource !== source) return;
    this.status = "ready";
    if (report.missing.length) {
      this.notes = [...this.notes, this.msg("Some costumes or sounds are missing from the file; placeholders replace them: {files}").replace("{files}", report.missing.join(", "))];
    }
    if (!runtime.renderer) this.notes = [...this.notes, this.msg("This browser cannot draw the stage (WebGL is off). Scripts still run.")];
    this.toolboxKey = "";
    this.scheduleSync();
    this.dispatchEvent(new CustomEvent("projectload", { detail: report }));
  }

  private describeError(error: unknown): string {
    if (error instanceof ExtensionRefusedError) {
      return this.msg("This project uses the extension “{name}”, which cannot run here. The project was not loaded.").replace("{name}", error.extension);
    }
    if (error instanceof ProjectError) return this.projectErrorMessage(error);
    return this.msg("This Scratch project could not be loaded.");
  }

  /** The message for a project the widget cannot read. */
  public projectErrorMessage(error: ProjectError): string {
    switch (error.reason) {
      case "size": return this.msg("The project is larger than the widget accepts (10 MB).");
      case "version": return this.msg("Only Scratch 3 projects (.sb3) can be loaded. Open older projects in Scratch 3 and save them again.");
      case "format":
      case "archive": return this.msg("The file is not a Scratch 3 project (.sb3).");
      default: return this.msg("This Scratch project could not be loaded.");
    }
  }

  private noteLimit(extension: string, limit: ExtensionLimit): void {
    const name = EXTENSION_NAMES[extension] ?? extension;
    const text = limit === "server"
      ? this.msg("The extension “{name}” needs an internet service and is turned off here: its blocks do nothing.")
      : limit === "camera"
        ? this.msg("The extension “{name}” uses the camera, which stays off here.")
        : this.msg("The extension “{name}” needs a connected device, which cannot be connected here.");
    const note = text.replace("{name}", name);
    if (!this.notes.includes(note)) this.notes = [...this.notes, note];
  }

  private setRunning(running: boolean): void {
    if (this.running === running) return;
    this.running = running;
    this.dispatchEvent(new CustomEvent("runningchange", { detail: running }));
  }

  /** Counts a change of the project; the widget writes it after a pause. */
  private onProjectChanged(): void {
    if (this.status !== "ready" || this.readonly) return;
    this.scheduleSync();
    clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => this.flushChange(), SAVE_DELAY);
  }

  private flushChange(): void {
    clearTimeout(this.saveTimer);
    this.saveTimer = 0;
    const runtime = this.runtime;
    if (!runtime) return;
    this.dispatchEvent(new CustomEvent("projectchange", { detail: { save: () => runtime.save() } }) as ProjectChangeEvent);
  }

  /** The project as a `.sb3` file. */
  public save(): Promise<Uint8Array> {
    if (!this.runtime) return Promise.reject(new Error("The project has not loaded."));
    return this.runtime.save();
  }

  /** Writes a pending change now, for exports. */
  public async flush(): Promise<void> {
    if (this.saveTimer) this.flushChange();
  }

  /** Removes all scripts and comments of every sprite and the stage; sprites, costumes and sounds stay. */
  public clearScripts(): void {
    const vm = this.runtime?.vm;
    if (!vm) return;
    vm.stopAll();
    for (const target of vm.runtime.targets as RenderedTarget[]) {
      if (!target.isOriginal) continue;
      const blocks = target.blocks;
      for (const id of [...blocks.getScripts()]) blocks.deleteBlock(id);
      target.comments = {};
    }
    (vm as unknown as { emitWorkspaceUpdate(): void }).emitWorkspaceUpdate();
    vm.runtime.emitProjectChanged();
  }

  // Workspace

  private createEditorWorkspace(): void {
    const runtime = this.runtime;
    if (!runtime) return;
    try {
      this.workspace = createWorkspace(this.workspaceContainer, this.host, {
        readOnly: !this.canEdit,
        toolbox: this.canEdit ? this.buildToolbox() : null,
        locale: this.blockLocale,
        overlay: this.overlay,
      });
    } catch (error) {
      console.error("<webwriter-block-based-code>: the block editor could not be created.", error);
      return;
    }
    this.mediaObserver = watchMedia(this.workspaceContainer);
    this.bridge = new WorkspaceBridge(this.workspace, runtime.vm, this.workspaceContainer, this.overlay,
      () => (this.canEdit ? this.buildToolbox() : null), () => this.usableBlocks);
  }

  private disposeWorkspace(): void {
    this.bridge?.dispose();
    this.bridge = undefined;
    this.mediaObserver?.disconnect();
    this.workspace?.dispose();
    this.workspace = undefined;
    this.workspaceContainer?.querySelectorAll("style[data-scratch-blocks]").forEach((style) => style.remove());
  }

  /** Builds the workspace again, for a new language or after read-only changed. */
  private recreateWorkspace(): void {
    this.disposeWorkspace();
    this.createEditorWorkspace();
    const vm = this.runtime?.vm as unknown as { editingTarget: unknown; emitWorkspaceUpdate(): void } | undefined;
    if (vm?.editingTarget) vm.emitWorkspaceUpdate();
  }

  private buildToolbox(): string {
    const vm = this.runtime?.vm;
    setBlockLocale(this.blockLocale);
    const target = vm?.editingTarget;
    const stage = vm?.runtime.getTargetForStage?.() as RenderedTarget | undefined;
    const extensions = target ? (vm!.runtime.getBlocksXML(target) as { id: string; xml: string }[]) : [];
    return toolboxXml({
      targetId: target?.id ?? "",
      isStage: !!target?.isStage,
      x: target?.x ?? 0,
      y: target?.y ?? 0,
      costume: target?.getCostumes()[0]?.name ?? "",
      backdrop: stage?.getCostumes()[0]?.name ?? "",
      sound: target?.getSounds()[0]?.name ?? "",
      message: blockMessage,
    }, this.usableBlocks, extensions);
  }

  /** What the toolbox depends on besides the coordinates; a change rebuilds it. */
  private currentToolboxKey(): string {
    const vm = this.runtime?.vm;
    const target = vm?.editingTarget;
    const stage = vm?.runtime.getTargetForStage?.() as RenderedTarget | undefined;
    return JSON.stringify([
      target?.id, target?.getCostumes()[0]?.name, target?.getSounds()[0]?.name, stage?.getCostumes()[0]?.name,
      (vm?.runtime as { _blockInfo?: { id: string }[] } | undefined)?._blockInfo?.map((info) => info.id),
      this.usableBlocks,
    ]);
  }

  // Stage and sprites

  /** Brings the sprite pane and the toolbox up to date; while scripts run at most five times a second. */
  private scheduleSync(): void {
    if (this.syncTimer) return;
    this.syncTimer = window.setTimeout(() => {
      this.syncTimer = 0;
      this.version += 1;
      const target = this.runtime?.vm.editingTarget;
      if (target && this.bridge) {
        for (const id of COORDINATE_SHADOWS.x) this.bridge.setToolboxValue(id, String(Math.round(target.x)));
        for (const id of COORDINATE_SHADOWS.y) this.bridge.setToolboxValue(id, String(Math.round(target.y)));
      }
      const key = this.currentToolboxKey();
      if (key !== this.toolboxKey) {
        this.toolboxKey = key;
        this.bridge?.refreshToolbox();
      }
    }, this.running ? 200 : 16);
  }

  private onResize(): void {
    const width = this.frame?.clientWidth ?? 0;
    const height = this.frame?.clientHeight ?? 0;
    if (!width || !height) return;
    this.scale = width / STAGE_WIDTH;
    this.runtime?.renderer?.resize(width, height);
  }

  private onMonitors(monitors: unknown): void {
    const list = (monitors as { valueSeq(): { toArray(): { toJS(): Record<string, unknown> }[] } }).valueSeq().toArray().map((record) => record.toJS());
    const visible = list.filter((monitor) => monitor.visible);
    const placed: MonitorView[] = [];
    for (const monitor of visible) {
      const mode = (monitor.mode as MonitorView["mode"]) ?? "default";
      const width = Number(monitor.width) || (mode === "list" ? 100 : 0);
      const height = Number(monitor.height) || (mode === "list" ? 180 : 0);
      let x = monitor.x as number | null;
      let y = monitor.y as number | null;
      if (typeof x !== "number" || typeof y !== "number") [x, y] = this.freeSlot(placed, mode);
      placed.push({
        id: String(monitor.id), label: this.monitorLabel(monitor), value: monitor.value, mode, x, y, width, height,
        sliderMin: Number(monitor.sliderMin ?? 0), sliderMax: Number(monitor.sliderMax ?? 100), isDiscrete: monitor.isDiscrete !== false,
        targetId: (monitor.targetId as string | null) ?? null, params: (monitor.params as Record<string, string>) ?? {},
      });
    }
    this.monitors = placed;
  }

  /** A free place for a monitor without a position, in columns from the top left, as Scratch places them. */
  private freeSlot(placed: MonitorView[], mode: string): [number, number] {
    const width = mode === "list" ? 100 : 110;
    const height = mode === "list" ? 180 : 28;
    for (let x = 5; x < STAGE_WIDTH - 50; x += 115) {
      for (let y = 5; y + height <= STAGE_HEIGHT; y += 30) {
        const free = placed.every((other) => {
          const otherWidth = other.width || 110;
          const otherHeight = other.height || (other.mode === "list" ? 180 : 28);
          return x + width <= other.x || other.x + otherWidth <= x || y + height <= other.y || other.y + otherHeight <= y;
        });
        if (free) return [x, y];
      }
    }
    return [5, 5];
  }

  private monitorLabel(monitor: Record<string, unknown>): string {
    const params = (monitor.params ?? {}) as Record<string, string>;
    const prefix = monitor.spriteName ? `${monitor.spriteName}: ` : "";
    const numberName = (key: string) => blockMessage(params.NUMBER_NAME === "name" ? "LOOKS_NUMBERNAME_NAME" : "LOOKS_NUMBERNAME_NUMBER", params.NUMBER_NAME ?? "");
    const labels: Record<string, () => string> = {
      data_variable: () => params.VARIABLE ?? "",
      data_listcontents: () => params.LIST ?? "",
      motion_xposition: () => blockMessage("MOTION_XPOSITION", "x position"),
      motion_yposition: () => blockMessage("MOTION_YPOSITION", "y position"),
      motion_direction: () => blockMessage("MOTION_DIRECTION", "direction"),
      looks_costumenumbername: () => blockMessage("LOOKS_COSTUMENUMBERNAME", "costume %1").replace("%1", numberName("costume")),
      looks_backdropnumbername: () => blockMessage("LOOKS_BACKDROPNUMBERNAME", "backdrop %1").replace("%1", numberName("backdrop")),
      looks_size: () => blockMessage("LOOKS_SIZE", "size"),
      sound_volume: () => blockMessage("SOUND_VOLUME", "volume"),
      sensing_answer: () => blockMessage("SENSING_ANSWER", "answer"),
      sensing_loudness: () => blockMessage("SENSING_LOUDNESS", "loudness"),
      sensing_timer: () => blockMessage("SENSING_TIMER", "timer"),
      sensing_username: () => blockMessage("SENSING_USERNAME", "username"),
      sensing_dayssince2000: () => blockMessage("SENSING_DAYSSINCE2000", "days since 2000"),
      sensing_current: () => blockMessage("SENSING_CURRENT", "current %1")
        .replace("%1", blockMessage(`SENSING_CURRENT_${String(params.CURRENTMENU ?? "").toUpperCase()}`, String(params.CURRENTMENU ?? "").toLowerCase())),
      music_getTempo: () => `${extensionName("music", this.blockLocale, EXTENSION_NAMES.music)}: ${extensionMessage("music.getTempo", this.blockLocale, "tempo")}`,
    };
    const label = labels[String(monitor.opcode)]?.() ?? String(monitor.opcode);
    return `${prefix}${label.replace(/\s+/g, " ").trim()}`;
  }

  private formatValue(value: unknown): string {
    if (typeof value === "number") return String(Math.round(value * 1e6) / 1e6);
    return value === null || value === undefined ? "" : String(value);
  }

  private onSlider(monitor: MonitorView, event: Event): void {
    const vm = this.runtime?.vm;
    if (!vm) return;
    const value = Number((event.target as HTMLInputElement).value);
    const targetId = monitor.targetId ?? (vm.runtime.getTargetForStage() as RenderedTarget).id;
    vm.setVariableValue(targetId, monitor.id, value);
  }

  /** The pointer position on the stage, in canvas pixels and in Scratch coordinates. */
  private stagePoint(event: PointerEvent): { x: number; y: number; width: number; height: number; scratchX: number; scratchY: number } {
    const rect = this.canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    return {
      x, y, width: rect.width, height: rect.height,
      scratchX: (x / rect.width) * STAGE_WIDTH - STAGE_WIDTH / 2,
      scratchY: STAGE_HEIGHT / 2 - (y / rect.height) * STAGE_HEIGHT,
    };
  }

  private postMouse(event: PointerEvent, isDown?: boolean, wasDragged = false): void {
    const point = this.stagePoint(event);
    this.runtime?.vm.postIOData("mouse", {
      x: point.x, y: point.y, canvasWidth: point.width, canvasHeight: point.height,
      ...(isDown === undefined ? {} : { isDown }), wasDragged,
    });
  }

  private onStagePointerDown(event: PointerEvent): void {
    if (event.button !== 0 || !this.runtime) return;
    this.frame.focus({ preventScroll: true });
    const point = this.stagePoint(event);
    let targetId: string | null = null;
    const renderer = this.runtime.renderer;
    if (renderer) {
      const drawable = renderer.pick(point.x, point.y);
      const id = drawable === null || drawable === undefined ? null : this.runtime.vm.getTargetIdForDrawableId(drawable);
      const target = id ? this.runtime.vm.runtime.getTargetById(id) as RenderedTarget | undefined : undefined;
      if (target && !target.isStage && (this.canEdit || target.draggable)) targetId = target.id;
    }
    const target = targetId ? this.runtime.vm.runtime.getTargetById(targetId) as RenderedTarget : undefined;
    this.drag = {
      pointerId: event.pointerId, targetId, startX: event.clientX, startY: event.clientY,
      offsetX: target ? target.x - point.scratchX : 0, offsetY: target ? target.y - point.scratchY : 0, dragging: false,
    };
    this.frame.setPointerCapture(event.pointerId);
    this.postMouse(event, true);
  }

  private onStagePointerMove(event: PointerEvent): void {
    if (!this.runtime) return;
    const drag = this.drag;
    if (drag && drag.pointerId === event.pointerId && drag.targetId) {
      if (!drag.dragging && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > DRAG_DISTANCE) {
        drag.dragging = true;
        this.runtime.vm.startDrag(drag.targetId);
      }
      if (drag.dragging) {
        const point = this.stagePoint(event);
        this.runtime.vm.postSpriteInfo({ x: point.scratchX + drag.offsetX, y: point.scratchY + drag.offsetY, force: true });
      }
    }
    this.postMouse(event);
  }

  private onStagePointerUp(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag || drag.pointerId !== event.pointerId) return;
    this.drag = undefined;
    if (drag.dragging && drag.targetId) this.runtime?.vm.stopDrag(drag.targetId);
    this.postMouse(event, false, drag.dragging);
  }

  /** Keys go to the project while the stage or its buttons have the focus. */
  private onStageKey(event: KeyboardEvent, isDown: boolean): void {
    const path = event.composedPath();
    if (path.some((node) => node instanceof HTMLElement && (node.matches("input, textarea, select, [contenteditable], sl-input, sl-dialog")))) return;
    if (!this.runtime || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target === this.frame && [" ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) event.preventDefault();
    this.runtime.vm.postIOData("keyboard", { key: event.key, isDown });
  }

  private onAnswer(event: Event): void {
    event.preventDefault();
    const input = (event.target as HTMLFormElement).querySelector("sl-input") as SlInput | null;
    const answer = input?.value ?? "";
    this.question = null;
    this.runtime?.vm.runtime.emit("ANSWER", answer);
  }

  private greenFlag(): void {
    this.runtime?.greenFlag();
    this.frame?.focus({ preventScroll: true });
  }

  private stop(): void {
    this.runtime?.stopAll();
  }

  private readonly onBeforePrint = () => {
    const renderer = this.runtime?.renderer;
    if (!renderer) return;
    renderer.draw();
    try {
      this.printImage = this.canvas.toDataURL("image/png");
    } catch {
      this.printImage = "";
    }
  };

  private thumbnail(costume: { assetId: string; asset?: { encodeDataURI(): string } } | undefined): string {
    if (!costume?.asset) return "";
    let url = this.thumbnails.get(costume.assetId);
    if (!url) {
      url = costume.asset.encodeDataURI();
      this.thumbnails.set(costume.assetId, url);
    }
    return url;
  }

  private get targets(): RenderedTarget[] {
    const vm = this.runtime?.vm;
    if (!vm) return [];
    const targets = (vm.runtime.targets as RenderedTarget[]).filter((target) => target.isOriginal);
    return [...targets.filter((target) => target.isStage), ...targets.filter((target) => !target.isStage)];
  }

  private selectTarget(target: RenderedTarget): void {
    this.runtime?.vm.setEditingTarget(target.id);
  }

  private uniqueSpriteName(name: string): string {
    const names = new Set(this.targets.map((target) => target.getName()));
    if (!names.has(name)) return name;
    let index = 2;
    while (names.has(`${name}${index}`)) index += 1;
    return `${name}${index}`;
  }

  private async addSprite(): Promise<void> {
    const vm = this.runtime?.vm;
    if (!vm) return;
    const { costume, file } = bunnyCostume();
    const json = spriteTarget(this.uniqueSpriteName("Bunny"), [costume], [], {
      x: Math.round(Math.random() * 200 - 100), y: Math.round(Math.random() * 160 - 80),
    });
    const archive = ProjectArchive.read(writeArchive([{ name: "sprite.json", data: JSON.stringify(json) }, file]));
    await vm._addSprite3(json, archive.adapter());
    vm.runtime.emitProjectChanged();
  }

  /** Apply the same import limits to the project editor's own pickers as to the drawer. */
  private async acceptAsset(file: File, limitMiB = 8): Promise<boolean> {
    const runtime = this.runtime;
    try {
      await checkFileSize(this, file, limitMiB);
      return this.runtime === runtime;
    } catch (error) {
      if (this.runtime === runtime) this.openDialog({ kind: "alert", message: (error as Error).message });
      return false;
    }
  }

  /** Adds a sprite from a `.sprite3` file. */
  private async uploadSprite(file: File): Promise<void> {
    const vm = this.runtime?.vm;
    if (!vm || !await this.acceptAsset(file, 10)) return;
    try {
      const archive = ProjectArchive.read(new Uint8Array(await file.arrayBuffer()));
      const name = archive.find("sprite.json");
      if (!name) throw new ProjectError("format", "sprite.json is missing");
      const json = JSON.parse(await archive.textOf(name)) as Record<string, unknown>;
      if (this.runtime?.vm !== vm) return;
      if (json.isStage || !Array.isArray(json.costumes) || !json.costumes.length) throw new ProjectError("structure", "not a sprite");
      json.name = this.uniqueSpriteName(String(json.name ?? "Sprite"));
      await vm._addSprite3(json, archive.adapter());
      vm.runtime.emitProjectChanged();
    } catch (error) {
      this.openDialog({ kind: "alert", message: error instanceof ExtensionRefusedError ? this.describeError(error) : this.msg("The file is not a Scratch 3 sprite (.sprite3).") });
    }
  }

  private duplicateSprite(target: RenderedTarget): void {
    void this.runtime?.vm.duplicateSprite(target.id);
  }

  private deleteSprite(target: RenderedTarget): void {
    this.openDialog({
      kind: "confirm",
      message: this.msg("Delete the sprite “{name}” with its scripts, costumes and sounds?").replace("{name}", target.getName()),
      callback: (confirmed) => {
        if (confirmed) void this.runtime?.vm.deleteSprite(target.id);
      },
    });
  }

  private setSpriteInfo(info: Record<string, unknown>): void {
    const vm = this.runtime?.vm;
    if (!vm?.editingTarget || vm.editingTarget.isStage) return;
    vm.postSpriteInfo(info);
  }

  private renameSprite(target: RenderedTarget, name: string): void {
    const trimmed = name.trim();
    if (trimmed && trimmed !== target.getName()) this.runtime?.vm.renameSprite(target.id, trimmed);
  }

  /** Adds costumes from image files: SVG, PNG and JPEG as they are, other images as PNG. */
  private async uploadCostumes(files: FileList | null): Promise<void> {
    const vm = this.runtime?.vm;
    if (!vm || !files) return;
    const storage = vm.runtime.storage;
    for (const file of Array.from(files)) {
      if (this.runtime?.vm !== vm || !await this.acceptAsset(file)) return;
      try {
        let format = file.type === "image/svg+xml" || /\.svg$/i.test(file.name) ? "svg"
          : file.type === "image/png" || /\.png$/i.test(file.name) ? "png"
            : file.type === "image/jpeg" || /\.jpe?g$/i.test(file.name) ? "jpg" : "";
        const bytes = await readCostume(file, format);
        if (this.runtime?.vm !== vm) return;
        format ||= "png";
        const type = format === "svg" ? storage.AssetType.ImageVector : storage.AssetType.ImageBitmap;
        const created = storage.createAsset(type, format, bytes, null, true);
        const name = file.name.replace(/\.[^.]+$/, "") || "costume";
        await vm.addCostume(`${created.assetId}.${format}`, {
          name, dataFormat: format, asset: created, assetId: created.assetId, md5: `${created.assetId}.${format}`,
          bitmapResolution: format === "svg" ? 1 : 2,
        });
      } catch (error) {
        console.warn("<webwriter-block-based-code>: a costume could not be added.", error);
        this.openDialog({ kind: "alert", message: this.msg("“{name}” could not be added as a costume.").replace("{name}", file.name) });
      }
    }
  }

  /** Adds sounds from WAV and MP3 files. */
  private async uploadSounds(files: FileList | null): Promise<void> {
    const vm = this.runtime?.vm;
    if (!vm || !files) return;
    const storage = vm.runtime.storage;
    for (const file of Array.from(files)) {
      if (this.runtime?.vm !== vm || !await this.acceptAsset(file)) return;
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (this.runtime?.vm !== vm) return;
        const format = /\.mp3$/i.test(file.name) || file.type === "audio/mpeg" ? "mp3" : "wav";
        const created = storage.createAsset(storage.AssetType.Sound, format, bytes, null, true);
        await vm.addSound({
          name: file.name.replace(/\.[^.]+$/, "") || "sound", asset: created, assetId: created.assetId,
          dataFormat: format, format: "", md5: `${created.assetId}.${format}`,
        });
      } catch (error) {
        console.warn("<webwriter-block-based-code>: a sound could not be added.", error);
        this.openDialog({ kind: "alert", message: this.msg("“{name}” could not be added as a sound.").replace("{name}", file.name) });
      }
    }
  }

  private playSound(target: RenderedTarget, index: number): void {
    const sound = target.getSounds()[index];
    if (sound?.soundId) target.sprite.soundBank.playSound(target, sound.soundId);
  }

  private deleteCostume(index: number): void {
    const target = this.runtime?.vm.editingTarget;
    if (!target || target.getCostumes().length < 2) return;
    this.runtime?.vm.deleteCostume(index);
  }

  private async loadExtension(id: string): Promise<void> {
    const vm = this.runtime?.vm;
    if (!vm) return;
    try {
      await vm.extensionManager.loadExtensionURL(id);
      this.toolboxKey = "";
      this.scheduleSync();
    } catch (error) {
      console.warn(`<webwriter-block-based-code>: the extension ${id} could not be loaded.`, error);
    }
  }

  private toggleFullscreen(): void {
    this.dispatchEvent(new CustomEvent("fullscreentoggle", { bubbles: true, composed: true }));
  }

  // Dialogs

  private openDialog(dialog: Dialog): void {
    if (this.dialog) this.closeDialog(false);
    this.dialog = dialog;
  }

  private syncDialog(): void {
    const element = this.dialogElement;
    if (!element) return;
    if (this.dialog && !element.open) void element.show();
    if (!this.dialog && element.open) void element.hide();
  }

  /** Closes the dialog; `confirmed` says whether the learner chose OK. */
  private closeDialog(confirmed: boolean): void {
    const dialog = this.dialog;
    if (!dialog) return;
    this.dialog = null;
    if (dialog.kind === "prompt") {
      const input = this.renderRoot.querySelector("#dialog-input") as SlInput | null;
      const scope = (this.renderRoot.querySelector("#dialog-scope") as SlRadioGroup | null)?.value;
      dialog.callback(confirmed ? (input?.value ?? "") : null, { scope: scope === "local" ? "local" : "global" });
    } else if (dialog.kind === "confirm") {
      dialog.callback(confirmed);
    } else if (dialog.kind === "procedure") {
      const declaration = this.declaration;
      this.declaration = undefined;
      const mutation = confirmed && declaration
        ? (declaration.declaration as unknown as { mutationToDom(full: boolean): Element }).mutationToDom(true)
        : undefined;
      declaration?.workspace.dispose();
      this.renderRoot.querySelector("#procedure-workspace")?.replaceChildren();
      if (this.workspace) activate(this.workspace, this.overlay);
      dialog.callback(mutation);
    }
    this.dialogElement?.querySelector("form")?.reset();
  }

  private onDialogShown(): void {
    const dialog = this.dialog;
    if (dialog?.kind !== "procedure" || this.declaration) {
      (this.renderRoot.querySelector("#dialog-input") as SlInput | null)?.focus();
      return;
    }
    const container = this.renderRoot.querySelector("#procedure-workspace") as HTMLDivElement | null;
    const overlay = this.renderRoot.querySelector("#dialog-overlay") as HTMLDivElement | null;
    if (!container || !overlay) return;
    this.declaration = createDeclarationWorkspace(container, this.host, dialog.mutation, this.blockLocale, overlay);
    activate(this.declaration.workspace, overlay);
    container.addEventListener("pointerdown", () => this.declaration && activate(this.declaration.workspace, overlay), { capture: true });
  }

  private onDialogRequestClose(event: CustomEvent<{ source: string }>): void {
    if (event.target !== this.dialogElement) return;
    this.closeDialog(false);
  }

  private procedureAction(action: "addLabelExternal" | "addBooleanExternal" | "addStringNumberExternal"): void {
    const declaration = this.declaration?.declaration as unknown as Record<string, () => void> | undefined;
    if (this.declaration) activate(this.declaration.workspace, this.renderRoot.querySelector("#dialog-overlay") as HTMLDivElement);
    declaration?.[action]?.();
  }

  private setWarp(event: Event): void {
    const declaration = this.declaration?.declaration as unknown as { setWarp(warp: boolean): void } | undefined;
    declaration?.setWarp((event.target as SlCheckbox).checked);
  }

  // Rendering

  private renderDialog(): TemplateResult {
    const dialog = this.dialog;
    const label = dialog?.kind === "prompt" ? dialog.title || dialog.message
      : dialog?.kind === "procedure" ? blockMessage("CUSTOM_PROCEDURE_MODAL_TITLE", this.msg("Make a Block"))
        : dialog?.kind === "confirm" ? this.msg("Confirm") : this.msg("Note");
    const warp = dialog?.kind === "procedure" && dialog.mutation.getAttribute("warp") === "true";
    return html`
      <sl-dialog label=${label} @sl-request-close=${this.onDialogRequestClose} @sl-after-show=${this.onDialogShown}>
        <form @submit=${(event: Event) => { event.preventDefault(); this.closeDialog(true); }}>
          ${dialog?.kind === "prompt" ? html`
            <sl-input id="dialog-input" label=${dialog.message} .value=${dialog.value} autocomplete="off"></sl-input>
            ${dialog.scope ? html`
              <sl-radio-group id="dialog-scope" value="global">
                <sl-radio value="global">${blockMessage("VARIABLE_MODAL_FOR_ALL_SPRITES", this.msg("For all sprites"))}</sl-radio>
                <sl-radio value="local">${blockMessage("VARIABLE_MODAL_FOR_THIS_SPRITE_ONLY", this.msg("For this sprite only"))}</sl-radio>
              </sl-radio-group>` : nothing}` : nothing}
          ${dialog?.kind === "alert" || dialog?.kind === "confirm" ? html`<p>${dialog.message}</p>` : nothing}
          ${dialog?.kind === "procedure" ? html`
            <div id="procedure-workspace"></div>
            <div class="procedure-buttons">
              <sl-button size="small" @click=${() => this.procedureAction("addStringNumberExternal")}>${blockMessage("CUSTOM_PROCEDURE_ADD_NUMBER_TEXT", this.msg("Add an input (number or text)"))}</sl-button>
              <sl-button size="small" @click=${() => this.procedureAction("addBooleanExternal")}>${blockMessage("CUSTOM_PROCEDURE_ADD_BOOLEAN", this.msg("Add an input (boolean)"))}</sl-button>
              <sl-button size="small" @click=${() => this.procedureAction("addLabelExternal")}>${blockMessage("CUSTOM_PROCEDURE_ADD_LABEL", this.msg("Add a label"))}</sl-button>
            </div>
            <sl-checkbox ?checked=${warp} @sl-change=${this.setWarp}>${blockMessage("CUSTOM_PROCEDURE_RUN_WITHOUT_SCREEN_REFRESH", this.msg("Run without screen refresh"))}</sl-checkbox>
            <div id="dialog-overlay"></div>` : nothing}
        </form>
        ${dialog?.kind === "alert"
          ? html`<sl-button slot="footer" variant="primary" @click=${() => this.closeDialog(true)}>${this.msg("OK")}</sl-button>`
          : html`
            <sl-button slot="footer" @click=${() => this.closeDialog(false)}>${this.msg("Cancel")}</sl-button>
            <sl-button slot="footer" variant="primary" @click=${() => this.closeDialog(true)}>${this.msg("OK")}</sl-button>`}
      </sl-dialog>
    `;
  }

  private renderMonitor(monitor: MonitorView): TemplateResult {
    const style = `left: ${monitor.x}px; top: ${monitor.y}px;${monitor.mode === "list" ? ` width: ${monitor.width}px; height: ${monitor.height}px;` : ""}`;
    if (monitor.mode === "list") {
      const items = Array.isArray(monitor.value) ? monitor.value : [];
      return html`
        <div class="monitor list" style=${style} role="group" aria-label=${monitor.label}>
          <header>${monitor.label}</header>
          <ol>${items.map((item) => html`<li>${this.formatValue(item)}</li>`)}</ol>
          <footer>${this.msg("length")} ${items.length}</footer>
        </div>`;
    }
    if (monitor.mode === "large") {
      return html`<div class="monitor large" style=${style} aria-label=${monitor.label}><span class="value">${this.formatValue(monitor.value)}</span></div>`;
    }
    return html`
      <div class="monitor" style=${style}>
        <div class="row"><span>${monitor.label}</span><span class="value">${this.formatValue(monitor.value)}</span></div>
        ${monitor.mode === "slider" ? html`
          <input type="range" aria-label=${monitor.label} min=${monitor.sliderMin} max=${monitor.sliderMax}
                 step=${monitor.isDiscrete ? 1 : 0.01} .value=${String(monitor.value ?? 0)}
                 @input=${(event: Event) => this.onSlider(monitor, event)}>` : nothing}
      </div>`;
  }

  private renderStage(): TemplateResult {
    return html`
      <div class="controls">
        <webwriter-blocks-toolbar-button id="flag" class="run-button ${this.running ? "running" : ""}" icon=${FlagIcon}
                                         label=${this.msg("Start")} ?disabled=${this.status !== "ready"} @click=${this.greenFlag}>
        </webwriter-blocks-toolbar-button>
        <webwriter-blocks-toolbar-button id="stop" class="run-button" icon=${PlayerStopIcon} label=${this.msg("Stop")}
                                         ?disabled=${this.status !== "ready"} @click=${this.stop}>
        </webwriter-blocks-toolbar-button>
        <span class="spacer"></span>
      </div>
      <div id="frame" tabindex="0" role="application" aria-label=${this.msg("Stage")}
           @pointerdown=${this.onStagePointerDown} @pointermove=${this.onStagePointerMove}
           @pointerup=${this.onStagePointerUp} @pointercancel=${this.onStagePointerUp}
           @keydown=${(event: KeyboardEvent) => this.onStageKey(event, true)} @keyup=${(event: KeyboardEvent) => this.onStageKey(event, false)}>
        <canvas width=${STAGE_WIDTH} height=${STAGE_HEIGHT}></canvas>
        <div id="overlay" style="transform: scale(${this.scale})">${this.monitors.map((monitor) => this.renderMonitor(monitor))}</div>
        ${this.question !== null ? html`
          <div id="question" @pointerdown=${(event: Event) => event.stopPropagation()}>
            ${this.question ? html`<span>${this.question}</span>` : nothing}
            <form @submit=${this.onAnswer}>
              <sl-input size="small" autocomplete="off" aria-label=${this.msg("Answer")} autofocus></sl-input>
              <sl-icon-button src=${CheckIcon} label=${this.msg("Answer")} @click=${(event: Event) => (event.target as HTMLElement).closest("form")?.requestSubmit()}></sl-icon-button>
            </form>
          </div>` : nothing}
        ${this.status !== "ready" ? html`<div id="status">${this.status === "loading" ? this.msg("Loading the project…") : ""}</div>` : nothing}
      </div>
      ${this.printImage ? html`<img class="print-image" src=${this.printImage} alt=${this.msg("Stage")}>` : nothing}
      ${this.status === "error" ? html`<div class="notice error" role="alert"><sl-icon src=${AlertTriangleIcon}></sl-icon><span>${this.error}</span></div>` : nothing}
      ${this.notes.map((note) => html`<div class="notice" role="note"><sl-icon src=${AlertTriangleIcon}></sl-icon><span>${note}</span></div>`)}
      ${this.status === "ready" ? this.renderTargets() : nothing}
    `;
  }

  private renderTargets(): TemplateResult {
    void this.version;
    const vm = this.runtime?.vm;
    const editing = vm?.editingTarget;
    const targets = this.targets;
    const tiles = html`
      <ul class="tiles" aria-label=${this.msg("Sprites")}>
        ${targets.map((target) => html`
          <li>
            <button class="tile" aria-pressed=${editing?.id === target.id ? "true" : "false"} @click=${() => this.selectTarget(target)}>
              <img src=${this.thumbnail(target.getCostumes()[target.currentCostume])} alt="">
              <span class="name">${target.isStage ? this.msg("Stage") : target.getName()}</span>
            </button>
          </li>`)}
      </ul>`;
    if (!this.canEdit) return html`<div>${tiles}</div>`;
    const isStage = !!editing?.isStage;
    return html`
      <sl-tab-group>
        <sl-tab slot="nav" panel="sprites">${this.msg("Sprites")}</sl-tab>
        <sl-tab slot="nav" panel="costumes">${isStage ? this.msg("Backdrops") : this.msg("Costumes")}</sl-tab>
        <sl-tab slot="nav" panel="sounds">${this.msg("Sounds")}</sl-tab>
        <sl-tab-panel name="sprites">
          ${editing && !isStage ? this.renderSpriteInfo(editing) : nothing}
          <div class="item-actions">
            <sl-button size="small" @click=${() => void this.addSprite()}><sl-icon slot="prefix" src=${PlusIcon}></sl-icon>${this.msg("New sprite")}</sl-button>
            <sl-button size="small" @click=${() => (this.renderRoot.querySelector("#sprite-file") as HTMLInputElement)?.click()}>
              <sl-icon slot="prefix" src=${UploadIcon}></sl-icon>${this.msg("Upload sprite")}
            </sl-button>
            <input id="sprite-file" type="file" accept=".sprite3" @change=${(event: Event) => {
              const input = event.target as HTMLInputElement;
              const file = input.files?.[0];
              input.value = "";
              if (file) void this.uploadSprite(file);
            }}>
          </div>
          ${tiles}
        </sl-tab-panel>
        <sl-tab-panel name="costumes">${editing ? this.renderCostumes(editing) : nothing}</sl-tab-panel>
        <sl-tab-panel name="sounds">${editing ? this.renderSounds(editing) : nothing}</sl-tab-panel>
      </sl-tab-group>`;
  }

  private renderSpriteInfo(target: RenderedTarget): TemplateResult {
    const number = (label: string, key: string, value: number) => html`
      <sl-input size="small" type="number" label=${label} .value=${String(Math.round(value))}
                @sl-change=${(event: Event) => {
                  const parsed = Number((event.target as SlInput).value);
                  if (Number.isFinite(parsed)) this.setSpriteInfo({ [key]: parsed });
                }}></sl-input>`;
    return html`
      <div class="sprite-info">
        <sl-input class="wide" size="small" label=${this.msg("Sprite")} .value=${target.getName()}
                  @sl-change=${(event: Event) => this.renameSprite(target, (event.target as SlInput).value)}></sl-input>
        ${number("x", "x", target.x)}
        ${number("y", "y", target.y)}
        ${number(this.msg("Size"), "size", target.size)}
        ${number(this.msg("Direction"), "direction", target.direction)}
        <sl-checkbox size="small" ?checked=${target.visible} @sl-change=${(event: Event) => this.setSpriteInfo({ visible: (event.target as SlCheckbox).checked })}>${this.msg("Show")}</sl-checkbox>
        <sl-checkbox size="small" ?checked=${target.draggable} @sl-change=${(event: Event) => this.setSpriteInfo({ draggable: (event.target as SlCheckbox).checked })}>${this.msg("Draggable when the project runs")}</sl-checkbox>
      </div>
      <div class="item-actions">
        <sl-button size="small" @click=${() => this.duplicateSprite(target)}><sl-icon slot="prefix" src=${CopyIcon}></sl-icon>${this.msg("Duplicate")}</sl-button>
        <sl-button size="small" variant="danger" outline @click=${() => this.deleteSprite(target)}><sl-icon slot="prefix" src=${TrashIcon}></sl-icon>${this.msg("Delete")}</sl-button>
      </div>`;
  }

  private renderCostumes(target: RenderedTarget): TemplateResult {
    const costumes = target.getCostumes();
    const current = costumes[target.currentCostume];
    return html`
      <div class="item-actions">
        ${current ? html`
          <sl-input size="small" label=${target.isStage ? this.msg("Backdrop") : this.msg("Costume")} .value=${current.name}
                    @sl-change=${(event: Event) => {
                      const name = (event.target as SlInput).value.trim();
                      if (name) this.runtime?.vm.renameCostume(target.currentCostume, name);
                    }}></sl-input>
          <sl-icon-button src=${TrashIcon} label=${this.msg("Delete")} ?disabled=${costumes.length < 2}
                          @click=${() => this.deleteCostume(target.currentCostume)}></sl-icon-button>` : nothing}
        <sl-button size="small" @click=${() => (this.renderRoot.querySelector("#costume-file") as HTMLInputElement)?.click()}>
          <sl-icon slot="prefix" src=${UploadIcon}></sl-icon>${target.isStage ? this.msg("Upload backdrop") : this.msg("Upload costume")}
        </sl-button>
        <input id="costume-file" type="file" multiple accept="image/svg+xml,image/png,image/jpeg,image/gif,image/webp,.svg,.png,.jpg,.jpeg,.gif,.webp"
               @change=${(event: Event) => {
                 const input = event.target as HTMLInputElement;
                 const files = input.files;
                 void this.uploadCostumes(files).finally(() => { input.value = ""; });
               }}>
      </div>
      <ul class="tiles">
        ${costumes.map((costume, index) => html`
          <li>
            <button class="tile" aria-pressed=${index === target.currentCostume ? "true" : "false"}
                    @click=${() => { target.setCostume(index); this.runtime?.vm.runtime.emitProjectChanged(); this.scheduleSync(); }}>
              <span class="index">${index + 1}</span>
              <img src=${this.thumbnail(costume)} alt="">
              <span class="name">${costume.name}</span>
            </button>
          </li>`)}
      </ul>`;
  }

  private renderSounds(target: RenderedTarget): TemplateResult {
    const sounds = target.getSounds();
    return html`
      <div class="item-actions">
        <sl-button size="small" @click=${() => (this.renderRoot.querySelector("#sound-file") as HTMLInputElement)?.click()}>
          <sl-icon slot="prefix" src=${UploadIcon}></sl-icon>${this.msg("Upload sound")}
        </sl-button>
        <input id="sound-file" type="file" multiple accept="audio/wav,audio/x-wav,audio/mpeg,.wav,.mp3"
               @change=${(event: Event) => {
                 const input = event.target as HTMLInputElement;
                 void this.uploadSounds(input.files).finally(() => { input.value = ""; });
               }}>
      </div>
      <ul class="tiles">
        ${sounds.map((sound, index) => html`
          <li>
            <div class="tile">
              <span class="index">${index + 1}</span>
              <sl-input size="small" aria-label=${this.msg("Sound")} .value=${sound.name}
                        @sl-change=${(event: Event) => {
                          const name = (event.target as SlInput).value.trim();
                          if (name) this.runtime?.vm.renameSound(index, name);
                        }}></sl-input>
              <span>
                <sl-icon-button src=${PlayerPlayIcon} label=${this.msg("Play")} @click=${() => this.playSound(target, index)}></sl-icon-button>
                <sl-icon-button src=${TrashIcon} label=${this.msg("Delete")} @click=${() => this.runtime?.vm.deleteSound(index)}></sl-icon-button>
              </span>
            </div>
          </li>`)}
      </ul>`;
  }

  private renderEditorToolbar(): TemplateResult {
    const vm = this.runtime?.vm;
    const loaded = new Set(((vm?.runtime as { _blockInfo?: { id: string }[] } | undefined)?._blockInfo ?? []).map((info) => info.id));
    const offered = OFFERED_EXTENSIONS.filter((id) => (!this.usableBlocks || this.usableBlocks.includes(id)) && !loaded.has(id));
    return html`
      <webwriter-blocks-toolbar>
        <div>
          <webwriter-blocks-toolbar-button icon=${this.fullscreen ? ArrowsMinimizeIcon : ArrowsMaximizeIcon}
                                           label=${this.fullscreen ? this.msg("Leave Fullscreen") : this.msg("Enter Fullscreen")}
                                           @click=${this.toggleFullscreen}>
          </webwriter-blocks-toolbar-button>
          ${this.canEdit && offered.length ? html`
            <sl-dropdown hoist>
              <webwriter-blocks-toolbar-button slot="trigger" icon=${PuzzleIcon} label=${this.msg("Add extension")}></webwriter-blocks-toolbar-button>
              <sl-menu @sl-select=${(event: CustomEvent<{ item: SlMenuItem }>) => void this.loadExtension(event.detail.item.value)}>
                ${offered.map((id) => html`<sl-menu-item value=${id}>${extensionName(id, this.blockLocale, EXTENSION_NAMES[id])}</sl-menu-item>`)}
              </sl-menu>
            </sl-dropdown>` : nothing}
        </div>
        <div>
          <webwriter-blocks-help></webwriter-blocks-help>
        </div>
      </webwriter-blocks-toolbar>`;
  }

  public render(): TemplateResult {
    return html`
      <webwriter-blocks-application>
        <div class="pane" slot="editor">
          ${this.renderEditorToolbar()}
          <div id="workspace" part="workspace" class=${this.status === "error" ? "blocked" : ""}></div>
        </div>
        <div class="pane" slot="stage">${this.renderStage()}</div>
      </webwriter-blocks-application>
      <div id="overlay-root"></div>
      ${this.renderDialog()}
    `;
  }
}

/** Check image dimensions before handing the costume to Scratch. Convert other formats to PNG. */
async function readCostume(file: File, format: string): Promise<Uint8Array> {
  const image = new Image();
  const url = URL.createObjectURL(format === "svg" ? file.slice(0, file.size, "image/svg+xml") : file);
  try {
    image.src = url;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    if (!width || !height || width * height > 16 * 1024 * 1024) throw new RangeError("Invalid costume dimensions");
    if (format) return new Uint8Array(await file.arrayBuffer());
    const canvas = image.ownerDocument.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d")!.drawImage(image, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob || blob.size > 8 * 1024 * 1024) throw new Error("The image could not be converted.");
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}
