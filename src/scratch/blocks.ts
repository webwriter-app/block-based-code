/**
 * scratch-blocks for the widget: Blockly 12 with Scratch's blocks, built from the TypeScript sources so that its
 * block texts come from scratch-l10n 3 (BSD-3-Clause) and not from the bundled build. This module adds what a
 * Scratch editor has to supply: the theme, the menus that list costumes, sounds and sprites, the dialogs, the
 * media files and the styles inside the widget's shadow tree.
 */
import * as ScratchBlocks from "../../node_modules/scratch-blocks/src/index";
import greenFlag from "../../node_modules/scratch-blocks/media/green-flag.svg";
import repeat from "../../node_modules/scratch-blocks/media/repeat.svg";
import rotateLeft from "../../node_modules/scratch-blocks/media/rotate-left.svg";
import rotateRight from "../../node_modules/scratch-blocks/media/rotate-right.svg";
import eyedropper from "../../node_modules/scratch-blocks/media/eyedropper.svg";
import arrow from "../../node_modules/scratch-blocks/media/icons/arrow.svg";
import arrowButton from "../../node_modules/scratch-blocks/media/icons/arrow_button.svg";
import remove from "../../node_modules/scratch-blocks/media/icons/remove.svg";
import statusReady from "../../node_modules/scratch-blocks/media/status-ready.svg";
import statusNotReady from "../../node_modules/scratch-blocks/media/status-not-ready.svg";
import zoomIn from "../../node_modules/scratch-blocks/media/zoom-in.svg";
import zoomOut from "../../node_modules/scratch-blocks/media/zoom-out.svg";
import zoomReset from "../../node_modules/scratch-blocks/media/zoom-reset.svg";
import type VirtualMachine from "scratch-vm";
import type { RenderedTarget } from "scratch-vm";

export { ScratchBlocks };

type WorkspaceSvg = ScratchBlocks.WorkspaceSvg;
type Block = ScratchBlocks.Block;

/**
 * scratch-blocks builds media URLs as `pathToMedia + name`. The widget gives it an empty SVG as a data URL
 * with the name in the fragment, so that nothing is requested even where a name is not mapped, and then
 * replaces each such URL with the bundled file.
 */
export const MEDIA_PREFIX = "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%2F%3E#";

const MEDIA: Record<string, string> = {
  "green-flag.svg": greenFlag,
  "repeat.svg": repeat,
  "rotate-left.svg": rotateLeft,
  "rotate-right.svg": rotateRight,
  "eyedropper.svg": eyedropper,
  "icons/arrow.svg": arrow,
  "icons/arrow_button.svg": arrowButton,
  "icons/remove.svg": remove,
  "status-ready.svg": statusReady,
  "status-not-ready.svg": statusNotReady,
  "zoom-in.svg": zoomIn,
  "zoom-out.svg": zoomOut,
  "zoom-reset.svg": zoomReset,
};

/** The bundled file for a media URL of scratch-blocks; other URLs stay as they are. */
export function resolveMedia(url: string): string {
  if (!url.startsWith(MEDIA_PREFIX)) return url;
  return MEDIA[url.slice(MEDIA_PREFIX.length).replace(/^\/+/, "")] ?? url;
}

/** Replaces media URLs in an element and its descendants. */
function resolveMediaIn(node: Node): void {
  if (!(node instanceof Element)) return;
  const elements = [node, ...node.querySelectorAll("img, image")];
  for (const element of elements) {
    for (const name of ["src", "href", "xlink:href"]) {
      const value = element.getAttribute(name);
      if (value?.startsWith(MEDIA_PREFIX)) {
        const resolved = resolveMedia(value);
        if (name === "xlink:href") element.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", resolved);
        else element.setAttribute(name, resolved);
      }
    }
  }
}

/** Keeps the media URLs inside a container resolved, also in dropdowns and dialogs that Blockly adds later. */
export function watchMedia(container: Element): MutationObserver {
  resolveMediaIn(container);
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "attributes") resolveMediaIn(record.target);
      else record.addedNodes.forEach(resolveMediaIn);
    }
  });
  observer.observe(container, { subtree: true, childList: true, attributes: true, attributeFilter: ["src", "href", "xlink:href"] });
  return observer;
}

/**
 * Rewrites Blockly's styles for a shadow tree: custom properties on `:root` go to the host, and the cursor
 * images, which Blockly loads from the media path, become cursor keywords.
 */
function sanitizeCss(css: string): string {
  const prefix = MEDIA_PREFIX.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return css
    .replace(/:root\b/g, ":host")
    .replace(new RegExp(`url\\(["']?${prefix}/?([^"')]+)["']?\\)(\\s*,\\s*auto)?`, "g"), (_match, name: string) => {
      if (name.endsWith("handopen.cur")) return "grab";
      if (name.endsWith(".cur")) return "grabbing";
      return MEDIA[name] ? `url("${MEDIA[name]}")` : "none";
    });
}

/** The styles that Blockly put into the document for scratch-blocks, by element id, rewritten for a shadow tree. */
const capturedStyles = new Map<string, string>();

/**
 * Takes the style elements Blockly just added to the document head out of it. Blockly writes them once per
 * page; the widget keeps their text and adds a copy to each workspace's shadow tree instead.
 */
function captureStyles(document: Document, before: Set<Element>): void {
  for (const style of document.head.querySelectorAll("style")) {
    if (before.has(style)) continue;
    if (style.id !== "blockly-common-style" && !style.id.startsWith("blockly-renderer-style")) continue;
    capturedStyles.set(style.id, sanitizeCss(style.textContent ?? ""));
    style.remove();
  }
}

/** Style elements with the captured styles, for a workspace container. */
function styleElements(document: Document): HTMLStyleElement[] {
  return [...capturedStyles].map(([id, text]) => {
    const style = document.createElement("style");
    style.dataset.scratchBlocks = id;
    style.textContent = text;
    return style;
  });
}

/** What a workspace needs from the widget that shows it. */
export interface WorkspaceHost {
  readonly vm: VirtualMachine;
  /** Asks for a name, as Scratch's variable, list and message dialogs do. */
  prompt(message: string, defaultValue: string, title: string | undefined, varType: string | undefined, callback: (value: string | null, options?: { scope?: string }) => void): void;
  alert(message: string): void;
  confirm(message: string, callback: (confirmed: boolean) => void): void;
  /** Opens the dialog for a custom block. */
  editProcedure(mutation: Element, callback: (mutation?: Element) => void): void;
}

const hosts = new WeakMap<object, WorkspaceHost>();
let activeHost: WorkspaceHost | undefined;

/** The widget of a workspace, also for its flyout and the custom block editor. */
export function hostOf(workspace: unknown): WorkspaceHost | undefined {
  let current = workspace as { targetWorkspace?: unknown; options?: { parentWorkspace?: unknown } } | null | undefined;
  for (let depth = 0; current && depth < 5; depth++) {
    const host = hosts.get(current);
    if (host) return host;
    current = (current.targetWorkspace ?? current.options?.parentWorkspace) as typeof current;
  }
  return undefined;
}

/**
 * Moves Blockly's page-wide overlays (dropdowns, context menus, tooltips) into an element of the widget and
 * lines that element up with the page's origin: Blockly places the overlays at page coordinates, and they need the
 * workspace styles, which live in the widget's shadow tree.
 */
export function alignOverlay(overlay: HTMLElement): void {
  overlay.style.transform = "";
  const rect = overlay.getBoundingClientRect();
  const view = overlay.ownerDocument.defaultView;
  const x = rect.left + (view?.scrollX ?? 0);
  const y = rect.top + (view?.scrollY ?? 0);
  overlay.style.transform = `translate(${-x}px, ${-y}px)`;
  const divs = [
    ScratchBlocks.WidgetDiv.getDiv(),
    ScratchBlocks.DropDownDiv.getContentDiv()?.parentElement,
    ScratchBlocks.Tooltip.getDiv(),
  ];
  for (const div of divs) {
    if (div && div.parentElement !== overlay) overlay.append(div);
  }
}

/** Blockly keeps dialogs, the main workspace and the overlay container globally; the widget in use sets them. */
export function activate(workspace: WorkspaceSvg, overlay: HTMLElement): void {
  activeHost = hostOf(workspace) ?? activeHost;
  ScratchBlocks.common.setMainWorkspace(workspace);
  ScratchBlocks.common.setParentContainer(overlay);
  alignOverlay(overlay);
}

/** The VM of the workspace that a block of a menu belongs to. */
function vmOf(block: Block | null | undefined): VirtualMachine | undefined {
  return block ? hostOf(block.workspace)?.vm : activeHost?.vm;
}

type MenuOption = [string, string];

const message = (key: string, fallback: string): string => ScratchBlocks.Msg[key] ?? fallback;

/** Other sprites, by name, as Scratch's sprite menus list them. */
function spriteOptions(vm: VirtualMachine | undefined): MenuOption[] {
  if (!vm) return [];
  return (vm.runtime.targets as RenderedTarget[])
    .filter((target) => target.isOriginal && !target.isStage && target !== vm.editingTarget)
    .map((target) => [target.sprite.name, target.sprite.name] as MenuOption);
}

const nonEmpty = (options: MenuOption[]): MenuOption[] => (options.length ? options : [["", ""]]);

function costumeOptions(vm: VirtualMachine | undefined): MenuOption[] {
  return nonEmpty(vm?.editingTarget?.getCostumes().map((costume) => [costume.name, costume.name] as MenuOption) ?? []);
}

function backdropOptions(vm: VirtualMachine | undefined): MenuOption[] {
  return (vm?.runtime.getTargetForStage() as RenderedTarget | undefined)?.getCostumes().map((costume) => [costume.name, costume.name] as MenuOption) ?? [];
}

function soundOptions(vm: VirtualMachine | undefined): MenuOption[] {
  return nonEmpty(vm?.editingTarget?.sprite.sounds.map((sound) => [sound.name, sound.name] as MenuOption) ?? []);
}

/** A menu block whose options a function lists when the menu opens. */
function defineMenu(type: string, field: string, colours: string, options: (vm: VirtualMachine | undefined) => MenuOption[]): void {
  ScratchBlocks.Blocks[type] = {
    init(this: Block) {
      this.jsonInit({
        message0: "%1",
        args0: [{
          type: "field_dropdown",
          name: field,
          options: function (this: ScratchBlocks.FieldDropdown) {
            return nonEmpty(options(vmOf(this.getSourceBlock())));
          },
        }],
        extensions: [colours, "output_string"],
      });
    },
  };
}

/** The menus that depend on the project, which scratch-blocks leaves to the editor. */
function defineMenus(): void {
  defineMenu("motion_pointtowards_menu", "TOWARDS", "colours_motion", (vm) => [
    [message("MOTION_POINTTOWARDS_POINTER", "mouse-pointer"), "_mouse_"],
    [message("MOTION_POINTTOWARDS_RANDOM", "random direction"), "_random_"],
    ...spriteOptions(vm),
  ]);
  defineMenu("motion_goto_menu", "TO", "colours_motion", (vm) => [
    [message("MOTION_GOTO_RANDOM", "random position"), "_random_"],
    [message("MOTION_GOTO_POINTER", "mouse-pointer"), "_mouse_"],
    ...spriteOptions(vm),
  ]);
  defineMenu("motion_glideto_menu", "TO", "colours_motion", (vm) => [
    [message("MOTION_GLIDETO_RANDOM", "random position"), "_random_"],
    [message("MOTION_GLIDETO_POINTER", "mouse-pointer"), "_mouse_"],
    ...spriteOptions(vm),
  ]);
  defineMenu("looks_costume", "COSTUME", "colours_looks", costumeOptions);
  defineMenu("looks_backdrops", "BACKDROP", "colours_looks", (vm) => [
    ...backdropOptions(vm),
    [message("LOOKS_NEXTBACKDROP", "next backdrop"), "next backdrop"],
    [message("LOOKS_PREVIOUSBACKDROP", "previous backdrop"), "previous backdrop"],
    [message("LOOKS_RANDOMBACKDROP", "random backdrop"), "random backdrop"],
  ]);
  defineMenu("sound_sounds_menu", "SOUND_MENU", "colours_sounds", soundOptions);
  defineMenu("sensing_touchingobjectmenu", "TOUCHINGOBJECTMENU", "colours_sensing", (vm) => [
    [message("SENSING_TOUCHINGOBJECT_POINTER", "mouse-pointer"), "_mouse_"],
    [message("SENSING_TOUCHINGOBJECT_EDGE", "edge"), "_edge_"],
    ...spriteOptions(vm),
  ]);
  defineMenu("sensing_distancetomenu", "DISTANCETOMENU", "colours_sensing", (vm) => [
    [message("SENSING_DISTANCETO_POINTER", "mouse-pointer"), "_mouse_"],
    ...spriteOptions(vm),
  ]);
  defineMenu("sensing_of_object_menu", "OBJECT", "colours_sensing", (vm) => [
    [message("SENSING_OF_STAGE", "Stage"), "_stage_"],
    ...spriteOptions(vm),
  ]);
  defineMenu("control_create_clone_of_menu", "CLONE_OPTION", "colours_control", (vm) => (
    vm?.editingTarget?.isStage
      ? spriteOptions(vm)
      : [[message("CONTROL_CREATECLONEOF_MYSELF", "myself"), "_myself_"], ...spriteOptions(vm)]
  ));

  ScratchBlocks.Blocks.event_whenbackdropswitchesto = {
    init(this: Block) {
      this.jsonInit({
        message0: message("EVENT_WHENBACKDROPSWITCHESTO", "when backdrop switches to %1"),
        args0: [{
          type: "field_dropdown",
          name: "BACKDROP",
          options: function (this: ScratchBlocks.FieldDropdown) {
            return nonEmpty(backdropOptions(vmOf(this.getSourceBlock())));
          },
        }],
        extensions: ["colours_event", "shape_hat"],
      });
    },
  };

  ScratchBlocks.Blocks.sensing_of = {
    init(this: Block) {
      const block = this;
      this.jsonInit({
        message0: message("SENSING_OF", "%1 of %2"),
        args0: [
          {
            type: "field_dropdown",
            name: "PROPERTY",
            options: () => sensingOfOptions(block),
          },
          { type: "input_value", name: "OBJECT" },
        ],
        output: true,
        outputShape: ScratchBlocks.OUTPUT_SHAPE_ROUND,
        extensions: ["colours_sensing"],
      });
    },
  };
}

/** The properties `sensing_of` offers for the object in its menu: the stage's or a sprite's, and their variables. */
function sensingOfOptions(block: Block): MenuOption[] {
  const stageOptions: MenuOption[] = [
    [message("SENSING_OF_BACKDROPNUMBER", "backdrop #"), "backdrop #"],
    [message("SENSING_OF_BACKDROPNAME", "backdrop name"), "backdrop name"],
    [message("SENSING_OF_VOLUME", "volume"), "volume"],
  ];
  const spriteProperties: MenuOption[] = [
    [message("SENSING_OF_XPOSITION", "x position"), "x position"],
    [message("SENSING_OF_YPOSITION", "y position"), "y position"],
    [message("SENSING_OF_DIRECTION", "direction"), "direction"],
    [message("SENSING_OF_COSTUMENUMBER", "costume #"), "costume #"],
    [message("SENSING_OF_COSTUMENAME", "costume name"), "costume name"],
    [message("SENSING_OF_SIZE", "size"), "size"],
    [message("SENSING_OF_VOLUME", "volume"), "volume"],
  ];
  const vm = vmOf(block);
  if (!vm) return stageOptions;
  const sort = (names: string[]) => names.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true }));
  const stageVariables = sort(vm.runtime.getTargetForStage()?.getAllVariableNamesInScopeByType("") ?? []);
  const objectBlock = block.getInput("OBJECT")?.connection?.targetBlock();
  // A reporter dropped on the menu could name any object; Scratch then offers the stage's properties.
  if (!objectBlock || !objectBlock.isShadow() || objectBlock.type !== "sensing_of_object_menu") {
    return [...stageOptions, ...stageVariables.map((name) => [name, name] as MenuOption)];
  }
  const selected = objectBlock.getFieldValue("OBJECT");
  if (selected === "_stage_") return [...stageOptions, ...stageVariables.map((name) => [name, name] as MenuOption)];
  const target = vm.runtime.getSpriteTargetByName(selected);
  const variables = target ? sort(target.getAllVariableNamesInScopeByType("", true)) : [];
  return [...spriteProperties, ...variables.map((name) => [name, name] as MenuOption)];
}

/** The block colours of Scratch 3, as a Blockly theme; scratch-blocks names the styles. */
function defineTheme(): ScratchBlocks.Theme {
  const style = (primary: string, secondary: string, tertiary: string) => ({
    colourPrimary: primary, colourSecondary: secondary, colourTertiary: tertiary, colourQuaternary: tertiary,
  });
  return ScratchBlocks.Theme.defineTheme("webwriter-scratch", {
    name: "webwriter-scratch",
    blockStyles: {
      motion: style("#4C97FF", "#4280D7", "#3373CC"),
      looks: style("#9966FF", "#855CD6", "#774DCB"),
      sounds: style("#CF63CF", "#C94FC9", "#BD42BD"),
      control: style("#FFAB19", "#EC9C13", "#CF8B17"),
      event: style("#FFBF00", "#E6AC00", "#CC9900"),
      sensing: style("#5CB1D6", "#47A8D1", "#2E8EB8"),
      pen: style("#0FBD8C", "#0DA57A", "#0B8E69"),
      operators: style("#59C059", "#46B946", "#389438"),
      data: style("#FF8C1A", "#FF8000", "#DB6E00"),
      data_lists: style("#FF661A", "#FF5500", "#E64D00"),
      more: style("#FF6680", "#FF4D6A", "#FF3355"),
      textField: style("#FFFFFF", "#FFFFFF", "#FFFFFF"),
    },
    categoryStyles: {},
    componentStyles: {
      workspaceBackgroundColour: "#F9F9F9",
      toolboxBackgroundColour: "#FFFFFF",
      toolboxForegroundColour: "#575E75",
      flyoutBackgroundColour: "#F9F9F9",
      flyoutForegroundColour: "#575E75",
      flyoutOpacity: 1,
      scrollbarColour: "#CECDCE",
      scrollbarOpacity: 1,
      insertionMarkerColour: "#000000",
      insertionMarkerOpacity: 0.2,
    },
    fontStyle: { family: "\"Helvetica Neue\", Helvetica, Arial, sans-serif", weight: "500", size: 12 },
    startHats: true,
  } as never);
}

let theme: ScratchBlocks.Theme | undefined;

/** The changes to Blockly's globals, made once per page. */
function setUp(): ScratchBlocks.Theme {
  if (theme) return theme;
  // Field images take their media from the bundle as soon as their value is set.
  const FieldImage = ScratchBlocks.FieldImage.prototype as unknown as { doClassValidation_(value?: unknown): string | null };
  const validate = FieldImage.doClassValidation_;
  FieldImage.doClassValidation_ = function (this: unknown, value?: unknown) {
    return validate.call(this, typeof value === "string" ? resolveMedia(value) : value);
  };
  defineMenus();
  ScratchBlocks.ScratchVariables.setPromptHandler((text, defaultValue, callback, title, varType) => {
    if (!activeHost) return callback(null as unknown as string, []);
    activeHost.prompt(text, defaultValue, title, varType, (value, options) => {
      const vm = activeHost?.vm;
      const others = vm?.runtime.getAllVarNamesOfType?.(varType ?? "") ?? [];
      callback(value as string, others, { scope: options?.scope, isCloud: false });
    });
  });
  ScratchBlocks.dialog.setAlert((text: string, callback?: () => void) => {
    activeHost?.alert(text);
    callback?.();
  });
  ScratchBlocks.dialog.setConfirm((text: string, callback: (confirmed: boolean) => void) => {
    if (activeHost) activeHost.confirm(text, callback);
    else callback(false);
  });
  ScratchBlocks.dialog.setPrompt((text: string, defaultValue: string, callback: (value: string | null) => void) => {
    if (activeHost) activeHost.prompt(text, defaultValue, undefined, undefined, (value) => callback(value));
    else callback(null);
  });
  ScratchBlocks.ScratchProcedures.externalProcedureDefCallback = (mutation, callback) => {
    if (activeHost) activeHost.editProcedure(mutation, callback);
    else callback();
  };
  theme = defineTheme();
  return theme;
}

/** Options for one workspace. */
export interface WorkspaceOptions {
  readOnly: boolean;
  toolbox: string | null;
  /** A key of scratch-l10n's block messages, such as `de` or `pt-br`. */
  locale: string;
  /** The element for Blockly's dropdowns, context menus and tooltips; see `alignOverlay`. */
  overlay: HTMLElement;
}

/** Applies the block texts of a language to Blockly's global messages. */
export function setBlockLocale(locale: string): void {
  ScratchBlocks.ScratchMsgs.setLocale(ScratchBlocks.ScratchMsgs.locales[locale] ? locale : "en");
}

/**
 * Creates a workspace in a container inside the widget's shadow tree. The container must be connected, so
 * that Blockly can measure the block texts.
 */
export function createWorkspace(container: HTMLElement, host: WorkspaceHost, options: WorkspaceOptions): WorkspaceSvg {
  const blockTheme = setUp();
  setBlockLocale(options.locale);
  activeHost = host;
  ScratchBlocks.common.setParentContainer(options.overlay);
  const document = container.ownerDocument;
  const before = new Set(document.head.querySelectorAll("style"));
  let workspace: WorkspaceSvg;
  try {
    workspace = ScratchBlocks.inject(container, {
      theme: blockTheme,
      media: MEDIA_PREFIX,
      readOnly: options.readOnly,
      toolbox: options.readOnly ? undefined : options.toolbox ?? undefined,
      toolboxPosition: "start",
      horizontalLayout: false,
      sounds: false,
      trashcan: false,
      collapse: false,
      comments: true,
      disable: false,
      grid: { spacing: 40, length: 2, colour: "#ddd" },
      move: { scrollbars: true, drag: true, wheel: true },
      zoom: { controls: true, wheel: true, startScale: 0.675, maxScale: 4, minScale: 0.25, scaleSpeed: 1.2 },
    } as never);
  } finally {
    captureStyles(document, before);
  }
  container.prepend(...styleElements(document));
  hosts.set(workspace, host);
  alignOverlay(options.overlay);
  removeComputeCanvas(document);
  return workspace;
}

/** Blockly measures text on a canvas it leaves in the document body; the widget keeps the page as it was. */
function removeComputeCanvas(document: Document): void {
  document.body.querySelectorAll(":scope > canvas.blocklyComputeCanvas").forEach((canvas) => canvas.remove());
}

/** Creates the small workspace of the custom block editor, with one block declaration and no toolbox. */
export function createDeclarationWorkspace(container: HTMLElement, host: WorkspaceHost, mutation: Element, locale: string, overlay: HTMLElement): { workspace: WorkspaceSvg; declaration: ScratchBlocks.BlockSvg } {
  const blockTheme = setUp();
  setBlockLocale(locale);
  ScratchBlocks.common.setParentContainer(overlay);
  const document = container.ownerDocument;
  const before = new Set(document.head.querySelectorAll("style"));
  let workspace: WorkspaceSvg;
  try {
    workspace = ScratchBlocks.inject(container, {
      theme: blockTheme,
      media: MEDIA_PREFIX,
      sounds: false,
      trashcan: false,
      comments: false,
      scrollbars: true,
      zoom: { controls: false, wheel: false, startScale: 0.9 },
    } as never);
  } finally {
    captureStyles(document, before);
  }
  container.prepend(...styleElements(document));
  hosts.set(workspace, host);
  alignOverlay(overlay);
  removeComputeCanvas(document);
  const declaration = workspace.newBlock("procedures_declaration") as ScratchBlocks.BlockSvg & {
    domToMutation(element: Element): void; onChangeFn(): void;
  };
  declaration.setMovable(false);
  declaration.setDeletable(false);
  (declaration as unknown as { contextMenu: boolean }).contextMenu = false;
  declaration.domToMutation(mutation);
  declaration.initSvg();
  declaration.render();
  workspace.addChangeListener(() => {
    declaration.onChangeFn();
    const metrics = workspace.getMetrics();
    const { x, y } = declaration.getRelativeToSurfaceXY();
    const { width, height } = declaration.getHeightWidth();
    const dy = metrics.viewHeight / 2 - height / 2 - y;
    const dx = width > metrics.viewWidth ? metrics.viewWidth - width - x : metrics.viewWidth / 2 - width / 2 - x;
    declaration.moveBy(dx, dy);
  });
  return { workspace, declaration };
}
