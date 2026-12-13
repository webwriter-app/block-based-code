import {
  css, CSSResult, html, LitElement, nothing, PropertyValues, TemplateResult,
} from "lit";
import type { MsgFn } from "@lit/localize";
import { computed, LitElementWw, signal } from "@webwriter/lit";
import { localizer } from "@webwriter/lit/localize";
import {
  customElement, property, query, state,
} from "lit/decorators.js";
import ArrowsMaximizeIcon from "@tabler/icons/outline/arrows-maximize.svg";
import ArrowsMinimizeIcon from "@tabler/icons/outline/arrows-minimize.svg";
import { Application } from "../components/application";
import { Toolbar } from "../components/toolbar";
import { sourceLocale, targetLocales } from "../../localization/generated/locale-codes.js";
import type { CodeHighlightingEvent, EditorChangeEvent } from "../model/events";
import type { BlockTypes, Editor, SelectedBlocks, Stage } from "../legacy/legacy-mode";
import type * as LegacyMode from "../legacy/legacy-mode";
import type * as ScratchMode from "../scratch/scratch-mode";
import type { ProjectChangeEvent, ProjectSource, ScratchProjectEditor } from "../scratch/scratch-mode";

import "@shoelace-style/shoelace/dist/themes/light.css";
import { ToolbarButton } from "../components/toolbar-button";
import { Help } from "../components/help";
import { jsonData } from "@webwriter/lit/data";
import { Permissions } from "@webwriter/lit/permissions";

/** The media type of Scratch 3 project files. */
const SB3 = "application/x.scratch.sb3";

/** The keys of the data block. `project` holds a Scratch 3 project; `editorState` a program of the earlier block set. */
interface ProgramData {
  project?: unknown;
  usableBlocks?: string[];
  editorState?: object;
}

/** Which block set the data block is written for. */
type Mode = "legacy" | "scratch";

/** Whether `usableBlocks` names blocks of the earlier block set, whose ids contain a colon. */
const isLegacyUsable = (usable: unknown): boolean =>
  Array.isArray(usable) && usable.some((id) => typeof id === "string" && id.includes(":"));

/** An entry of the drawer's tree of blocks. */
type BlockChoice = { value: string; label: { _: string } } | { label: { _: string }; children: BlockChoice[] };

/** No project value has been read yet. */
const UNREAD = Symbol("unread");

/** The editor state of a program that was never edited. One object, so that the editor is not told about a change. */
const NO_EDITOR_STATE = {};

/**
 * A Scratch 3 programming activity: learners snap Scratch blocks into scripts for a stage and its sprites, with
 * costumes, sounds, events, broadcasts, clones and the Pen and Music extensions, and run them with the green flag.
 * Use it for tasks with a visible result: a program to complete, a bug to fix, a worked example to change.
 *
 * Its content is one data block with a whole Scratch 3 project (`.sb3`) as a data URL and, optionally, the blocks
 * the toolbox offers. Without a project the stage shows one sprite and no scripts. The project runs offline: the
 * widget loads nothing from any server. A project that cannot be read is not shown; a notice says why, and the
 * data block stays as it is.
 *
 * Documents of the earlier block set (version 2: `editorState` with blocks for one bunny on an 800×600 canvas)
 * still open with that block set; the action "Convert to Scratch project" turns them into Scratch projects.
 *
 * The editor and the stage sit side by side, stacked below 560px of width. On paper the scripts in view and the
 * current picture of the stage are printed. The project exports as `.sb3` and as JSON in the data block's format,
 * and imports from both.
 *
 * @data {schemas/program.schema.json} - The Scratch 3 project as a data URL and the blocks the toolbox offers; or a program of the earlier block set.
 *
 * @part application - The split view that holds the editor and the stage (earlier block set).
 * @part editor - The block editor (earlier block set).
 * @part stage - The stage that shows the result (earlier block set).
 * @part project - The Scratch editor with its stage.
 * @part code - The generated program, shown on paper (earlier block set).
 *
 * @cssprop --ww-text-color - Text color of the widget frame (WebWriter theme); inherits by default.
 * @cssprop --ww-font-family - Font of the widget frame (WebWriter theme); inherits by default.
 *
 * @fires optionschange - The blocks the toolbox can offer are known, or the language changed.
 */
@customElement("webwriter-block-based-code")
export class WebwriterBlockBasedCode extends LitElementWw {
  /**
   * @inheritDoc
   */
  public static get styles(): CSSResult[] {
    return [
      css`
        :host {
          display: flex !important;
          flex-direction: column;
          gap: var(--sl-spacing-x-small);
          padding: var(--sl-spacing-x-small);
          box-sizing: border-box;
          min-width: min(300px, 100%);
          max-width: 2100px;
          container-type: inline-size;
          user-select: none;
          border: 1px solid var(--sl-color-gray-300);
          border-radius: var(--sl-border-radius-medium);
          background-color: var(--sl-color-gray-50);
          color: var(--ww-text-color, inherit);
          font-family: var(--ww-font-family, inherit);
        }

        :host * {
          user-select: none;
        }

        webwriter-blocks-application {
          height: 500px;
        }

        webwriter-scratch-project {
          height: 620px;
        }

        /* Below this width the editor and the stage are stacked, so each gets the full width. */
        @container (max-width: 559px) {
          webwriter-blocks-application {
            height: 780px;
          }

          webwriter-scratch-project {
            height: 1100px;
          }
        }

        :host(:fullscreen) webwriter-blocks-application,
        :host(:fullscreen) webwriter-scratch-project {
          height: 100%;
        }

        .notice {
          padding: var(--sl-spacing-x-small) var(--sl-spacing-small);
          border: 1px solid var(--sl-color-warning-300);
          border-radius: var(--sl-border-radius-medium);
          background: var(--sl-color-warning-50);
          color: var(--sl-color-warning-900);
          font-size: var(--sl-font-size-small);
          user-select: text;
        }

        .notice.error {
          border-color: var(--sl-color-danger-300);
          background: var(--sl-color-danger-50);
          color: var(--sl-color-danger-900);
        }

        .loading {
          display: flex;
          align-items: center;
          justify-content: center;
          height: 200px;
          color: var(--sl-color-gray-600);
        }

        .print-code {
          display: none;
        }

        @media print {
          :host {
            display: block !important;
            max-width: none;
            break-inside: avoid;
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }

          webwriter-blocks-toolbar,
          .notice {
            display: none;
          }

          webwriter-blocks-application {
            height: auto;
          }

          .print-code {
            display: block;
            margin: var(--sl-spacing-x-small) 0 0;
            padding: var(--sl-spacing-small);
            border: 1px solid var(--sl-color-gray-300);
            border-radius: var(--sl-border-radius-medium);
            background: var(--sl-color-neutral-0);
            color: #24292e;
            font-size: 11px;
            white-space: pre-wrap;
            break-inside: avoid;
            user-select: text;
          }
        }
      `,
    ];
  }

  static scopedElements = {
    "webwriter-blocks-toolbar": Toolbar,
    "webwriter-blocks-toolbar-button": ToolbarButton,
    "webwriter-blocks-application": Application,
    "webwriter-blocks-help": Help,
  };

  static convertFrom = {
    "application/json": "importJson",
    [SB3]: "importProject",
    ".sb3": "importProject",
  };

  static convertTo = {
    "text/javascript": "exportJavaScript",
    "application/json": "exportJson",
    [SB3]: "exportProject",
    pre: "toPre",
  };

  static actions = {
    loadProject: {
      label: (widget: { msg: MsgFn }) => widget.msg("Load Scratch project (.sb3)"),
      input: { type: "file" as const, accept: ".sb3,application/x.scratch.sb3" },
    },
    convertToScratch: {
      label: (widget: { msg: MsgFn }) => widget.msg("Convert to Scratch project"),
      confirm: (widget: { msg: MsgFn }) => widget.msg("Turn this program into a Scratch 3 project? Afterwards it opens with the Scratch blocks; blocks without a Scratch counterpart are dropped."),
      hidden: (widget: WebwriterBlockBasedCode) => widget.mode !== "legacy",
    },
    clearProgram: {
      label: (widget: { msg: MsgFn }) => widget.msg("Clear program"),
      confirm: (widget: { msg: MsgFn }) => widget.msg("Remove all blocks from the program?"),
      intent: "danger" as const,
    },
  };

  static optionGroups = {
    blocks: { label: (widget: { msg: MsgFn }) => widget.msg("Available Blocks"), collapsible: true },
  };

  /** Signals that other widgets read as `#id[name]`. Their values are not stored in the document. */
  static signals = {
    /** True while any script of the program runs; false when all have ended or were stopped. */
    running: { shape: "boolean", label: "Program running" },
    /** The program as readable JavaScript, one function per hat block (earlier block set only); empty otherwise. */
    code: { shape: "string", label: "Program code" },
  };

  /**
   * @inheritDoc
   */
  public static get shadowRootOptions(): ShadowRootInit {
    return {
      ...LitElement.shadowRootOptions,
      delegatesFocus: true,
    };
  }

  protected localize = localizer(this, {
    sourceLocale,
    targetLocales,
    load: (locale) => import(`../../localization/generated/${locale}.ts`),
    drawer: true,
  });

  readonly msg: MsgFn = this.localize.msg;

  /** The data block: a Scratch project and the blocks the author made usable, or a program of the earlier block set. */
  readonly #program = jsonData<ProgramData>(this, { defaults: {} });

  readonly #permissions = new Permissions(this);

  readonly #running = signal(false);

  readonly #code = signal("");

  /** @internal The readable signals that `static signals` declares. */
  readonly signals = {
    running: computed(() => this.#running.get()),
    code: computed(() => this.#code.get()),
  };

  /**
   * Boolean; present locks the program for learners: no toolbox, and blocks, sprites, costumes and sounds cannot be
   * added, moved, edited or deleted, but the stage still works: the green flag, Stop, sprite clicks and keys.
   * Absent (the default), learners change it freely.
   * Authors can always edit it in WebWriter.
   */
  @property({ type: Boolean, reflect: true, attribute: "read-only" })
  public accessor readOnly = false;

  /**
   * What a program of the earlier block set controls. `canvas`, the default and only value: an 800×600 stage with
   * one bunny sprite. Scratch projects ignore it.
   */
  @property({ type: String, reflect: true, attribute: "stage-type" })
  public accessor stageType: "canvas" = "canvas";

  /**
   * The block ids the toolbox offers, kept as `usableBlocks` in the data block. Setting it drops ids the
   * block set does not offer; null offers every block.
   */
  get usableBlocks(): string[] {
    const { usableBlocks } = this.#program.get();
    return Array.isArray(usableBlocks) ? usableBlocks : this.availableBlocks;
  }

  set usableBlocks(blocks: string[] | null) {
    const selected = Array.isArray(blocks)
      ? blocks.filter(block => this.availableBlocks.includes(block))
      : this.availableBlocks;
    this.#program.set({ usableBlocks: selected });
  }

  /** The block set of the data block; null until it is known. */
  @state()
  public accessor mode: Mode | null = null;

  /** Drawer controls for WebWriter: the read-only switch and a tree of the blocks the block set offers. */
  get options() {
    return {
      readOnly: { type: Boolean, label: { _: this.msg("Readonly") }, description: { _: this.msg("Choose whether the blocks can be edited") } },
      usableBlocks: {
        type: "select", control: "tree", multiple: true, attribute: false, group: "blocks",
        label: { _: this.msg("Available Blocks") },
        description: { _: this.msg("Choose the blocks that are available in the toolbox") },
        options: this.mode === "scratch" ? this.scratchBlockOptions() : this.legacyBlockOptions(),
      },
    } as const;
  }

  /** The blocks the toolbox can offer. */
  @state()
  private accessor availableBlocks: string[] = [];

  /** The readable generated code. */
  @state()
  private accessor readableCode: string = "";

  /** The executable generated code. */
  @state()
  private accessor executableCode: string = "";

  @state()
  private accessor legacy: typeof LegacyMode | undefined;

  @state()
  private accessor scratch: typeof ScratchMode | undefined;

  /** The Scratch project to show; null while it is read or when it cannot be read. */
  @state()
  private accessor projectSource: ProjectSource | null = null;

  /** Why the project of the data block cannot be shown; empty when it can. */
  @state()
  private accessor projectError = "";

  /** Why a change of the project was not written; empty when it was. */
  @state()
  private accessor saveError = "";

  @query("#editor")
  private accessor editor!: Editor;

  @query("#stage")
  private accessor stage!: Stage;

  @query("#project")
  private accessor project!: ScratchProjectEditor;

  /** The `project` value that `projectSource` was read from. */
  #projectValue: unknown = UNREAD;

  /** The `project` value the widget wrote last; reading it back does not reload the editor. */
  #writtenProject: unknown = UNREAD;

  #readToken = 0;

  #scratchOptions?: { locale: string; options: unknown };

  private fullscreenStyle?: HTMLStyleElement;

  /**
   * @inheritDoc
   */
  public connectedCallback() {
    super.connectedCallback();
    this.addEventListener("fullscreenchange", this.onFullscreenChange);
    const styleElement = this.ownerDocument.createElement("style");
    styleElement.textContent = `:fullscreen .sl-scroll-lock {scrollbar-gutter: stable!important; overflow: hidden!important}`;
    this.ownerDocument.head.appendChild(styleElement);
    this.fullscreenStyle = styleElement;
  }

  disconnectedCallback() {
    this.removeEventListener("fullscreenchange", this.onFullscreenChange);
    this.fullscreenStyle?.remove();
    this.#running.set(false);
    this.#code.set("");
    super.disconnectedCallback();
  }

  protected willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    const data = this.#program.get();
    const mode = this.detectMode(data);
    if (mode !== this.mode) {
      this.mode = mode;
      this.#running.set(false);
      this.#code.set("");
      this.readableCode = this.executableCode = "";
      this.availableBlocks = [];
      void this.loadMode(mode);
    }
    if (mode === "scratch" && this.scratch) this.readProject(data.project);
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    // The earlier block set reports its blocks once its stage exists.
    if (this.mode === "legacy" && !this.availableBlocks.length && this.stage?.stageApplication) {
      this.availableBlocks = this.stage.stageApplication.usableBlocks;
      this.dispatchEvent(new Event("optionschange", { bubbles: true }));
    }
  }

  /** The block set of a data block: Scratch for a project and for a block without a program. */
  private detectMode(data: ProgramData): Mode {
    if (data.project !== undefined && data.project !== null) return "scratch";
    if (data.editorState !== undefined || isLegacyUsable(data.usableBlocks)) return "legacy";
    // A block the widget cannot read keeps the block set it showed.
    if (this.#program.invalid && this.mode) return this.mode;
    return "scratch";
  }

  /** Loads the code of a block set. Each block set is a separate part of the bundle. */
  private async loadMode(mode: Mode): Promise<void> {
    try {
      if (mode === "legacy") await this.loadLegacy();
      else await this.loadScratch();
    } catch (error) {
      console.error("<webwriter-block-based-code>: the editor could not be loaded.", error);
      return;
    }
    if (this.mode !== mode) return;
    if (mode === "scratch") this.availableBlocks = this.scratch!.usableIds();
    this.requestUpdate();
    this.dispatchEvent(new Event("optionschange", { bubbles: true }));
  }

  private define(name: string, element: CustomElementConstructor): void {
    if (!this.registry.get(name)) this.registry.define(name, element);
  }

  private async loadLegacy(): Promise<typeof LegacyMode> {
    if (!this.legacy) {
      const module = await import("../legacy/legacy-mode");
      this.define("webwriter-blocks-editor", module.Editor);
      this.define("webwriter-blocks-stage", module.Stage);
      this.legacy = module;
    }
    return this.legacy;
  }

  private async loadScratch(): Promise<typeof ScratchMode> {
    if (!this.scratch) {
      const module = await import("../scratch/scratch-mode");
      this.define("webwriter-scratch-project", module.ScratchProjectEditor);
      this.scratch = module;
    }
    return this.scratch;
  }

  /** Reads the `project` value of the data block, unless it is the one the editor shows or wrote. */
  private readProject(value: unknown): void {
    const scratch = this.scratch!;
    const current = value ?? null;
    if (current === this.#projectValue) return;
    this.#projectValue = current;
    if (current !== null && current === this.#writtenProject) return;
    const token = ++this.#readToken;
    if (current === null) {
      this.projectSource = scratch.defaultProject();
      this.projectError = "";
      return;
    }
    scratch.readProjectValue(current).then(
      (source) => {
        if (token !== this.#readToken) return;
        this.projectSource = source;
        this.projectError = "";
      },
      (error) => {
        if (token !== this.#readToken) return;
        this.projectSource = null;
        this.projectError = this.projectErrorText(error);
      },
    );
  }

  /** The message for a project that cannot be read. */
  private projectErrorText(error: unknown): string {
    const reason = (error as { reason?: string })?.reason;
    switch (reason) {
      case "size": return this.msg("The project is larger than the widget accepts (10 MB).");
      case "version": return this.msg("Only Scratch 3 projects (.sb3) can be loaded. Open older projects in Scratch 3 and save them again.");
      case "format":
      case "archive": return this.msg("The file is not a Scratch 3 project (.sb3).");
      default: return this.msg("This Scratch project could not be loaded.");
    }
  }

  private legacyBlockOptions(): BlockChoice[] {
    const legacy = this.legacy;
    if (!legacy) return [];
    const categories = new Map<string, { value: string; label: { _: string } }[]>();
    const messages = legacy.blockMessages(this.msg);
    for (const value of this.availableBlocks) {
      const [category] = value.split(":");
      const children = categories.get(category) ?? [];
      children.push({ value, label: { _: this.getBlockOptionLabel(value as BlockTypes, messages) } });
      categories.set(category, children);
    }
    return Array.from(categories, ([category, children]) =>
      children.length === 1 && children[0].value === category
        ? children[0] : { label: { _: legacy.categoryName(this.msg, category) }, children }
    );
  }

  private scratchBlockOptions(): BlockChoice[] {
    const scratch = this.scratch;
    if (!scratch) return [];
    const locale = this.lang || this.localize.getLocale();
    if (this.#scratchOptions?.locale !== locale) {
      this.#scratchOptions = {
        locale,
        options: scratch.blockOptions(locale, {
          variables: this.msg("Variables"), lists: this.msg("Lists"), myBlocks: this.msg("My Blocks"), extensions: this.msg("Extensions"),
        }),
      };
    }
    return this.#scratchOptions.options as BlockChoice[];
  }

  /**
   * Whether the editor is in fullscreen mode.
   * @private
   */
  private get isFullscreen(): boolean {
    return this.ownerDocument.fullscreenElement === this;
  }

  private getBlockOptionLabel(type: BlockTypes, messages: Record<string, string>): string {
    const legacy = this.legacy!;
    if (type === "variables") return legacy.categoryName(this.msg, "variables");
    const symbols: Record<string, string> = {
      "operators:sum": "+", "operators:subtract": "-", "operators:multiply": "*", "operators:divide": "/",
      "operators:smaller": "<", "operators:greater": ">", "operators:equal": "=", "math:number": "0", "text:string": "\"\"",
    };
    if (symbols[type]) return symbols[type];
    const definition = legacy.blocks.find(block => block.type === type);
    if (!definition || typeof definition.message0 !== "string") return this.msg("Available Blocks");
    return definition.message0
      .replace(/%\{BKY_([A-Z0-9_]+)\}/g, (token, key: string) => messages[key] ?? token)
      .replace(/%\d+/g, "…")
      .replace(/\s+/g, " ")
      .trim();
  }

  /** The program of the earlier block set as it is now: the editor state and the blocks the toolbox offers. */
  private currentProgram(): { editorState: object; usableBlocks: SelectedBlocks } {
    const editorState = this.editor?.editorApplication?.save() ?? this.#program.get().editorState ?? NO_EDITOR_STATE;
    return { editorState, usableBlocks: this.usableBlocks as SelectedBlocks };
  }

  /** The Scratch project as it is now, as a data URL; the data block's value while the editor has not loaded it. */
  private async currentProjectValue(): Promise<unknown> {
    const scratch = await this.loadScratch();
    if (this.project?.runtime && this.projectSource && !this.projectError) {
      return scratch.toProjectDataURL(await this.project.save());
    }
    return this.#program.get().project ?? scratch.toProjectDataURL(await this.defaultProjectBytes());
  }

  private async defaultProjectBytes(): Promise<Uint8Array> {
    return (await this.loadScratch()).defaultProjectBytes();
  }

  /** The readable program as a JavaScript file (earlier block set); null while there are no blocks or for Scratch projects. */
  public exportJavaScript(): File | null {
    if (this.mode !== "legacy") return null;
    const code = this.readableCode.trim();
    return code ? new File([`${code}\n`], "program.js", { type: "text/javascript" }) : null;
  }

  /** The data block's content as a JSON file; for a Scratch project once the project is saved. */
  public exportJson(): File | Promise<File> {
    if (this.mode === "scratch") return this.exportProjectJson();
    return new File([JSON.stringify(this.currentProgram(), null, 2)], "block-program.json", { type: "application/json" });
  }

  private async exportProjectJson(): Promise<File> {
    const { usableBlocks } = this.#program.get();
    const data = { project: await this.currentProjectValue(), ...(Array.isArray(usableBlocks) ? { usableBlocks } : {}) };
    return new File([JSON.stringify(data, null, 2)], "block-program.json", { type: "application/json" });
  }

  /** The project as a Scratch 3 file; a program of the earlier block set is converted first. */
  public async exportProject(): Promise<File> {
    const scratch = await this.loadScratch();
    let bytes: Uint8Array;
    if (this.mode === "legacy") {
      bytes = scratch.convertLegacyProgram(this.currentProgram().editorState).bytes;
    } else if (this.project?.runtime && this.projectSource && !this.projectError) {
      bytes = await this.project.save();
    } else {
      const value = this.#program.get().project;
      bytes = value === undefined || value === null
        ? await this.defaultProjectBytes()
        : typeof value === "string" ? scratch.parseDataURL(value).bytes : scratch.writeArchive([{ name: "project.json", data: JSON.stringify(value) }]);
    }
    return new File([bytes as BlobPart], "project.sb3", { type: SB3 });
  }

  /** A `pre` element with the readable program (earlier block set); null while there are no blocks or for Scratch projects. */
  public toPre(): HTMLElement | null {
    if (this.mode !== "legacy") return null;
    const code = this.readableCode.trim();
    if (!code) return null;
    const pre = this.ownerDocument.createElement("pre");
    pre.textContent = code;
    return pre;
  }

  /**
   * Checks a `.sb3` file, then returns the function that makes it the widget's project. Throws for files that
   * are not Scratch 3 projects. The blocks the toolbox offers stay as they are.
   */
  public async importProject(file: File): Promise<() => void> {
    const scratch = await this.loadScratch();
    const bytes = new Uint8Array(await file.arrayBuffer());
    try {
      await scratch.readProjectBytes(bytes);
    } catch (error) {
      throw new Error(this.projectErrorText(error));
    }
    const project = scratch.toProjectDataURL(bytes);
    const usableBlocks = this.mode === "scratch" ? this.#program.get().usableBlocks : undefined;
    return () => this.#program.set({ project, editorState: undefined, usableBlocks }, { force: true });
  }

  /** The action "Load Scratch project": replaces the project with a `.sb3` file. */
  public async loadProject(files: File[]): Promise<void> {
    const file = files?.[0];
    if (!file) return;
    const apply = await this.importProject(file);
    apply();
  }

  /**
   * Checks a whole file in the data block's format, as `exportJson` writes it, then returns the function
   * that replaces the program. Throws for invalid JSON, a missing program or unknown block types.
   * A program of the earlier block set imported into a Scratch project is converted to Scratch.
   */
  public async importJson(file: File): Promise<() => void> {
    let data: { editorState?: unknown; usableBlocks?: unknown; project?: unknown };
    try {
      data = JSON.parse(await file.text());
    } catch {
      throw new Error(this.msg("The file is not valid JSON."));
    }
    if (data && typeof data === "object" && data.project !== undefined && data.project !== null) {
      const scratch = await this.loadScratch();
      try {
        await scratch.readProjectValue(data.project);
      } catch (error) {
        throw new Error(this.projectErrorText(error));
      }
      const ids = scratch.usableIds();
      const usableBlocks = Array.isArray(data.usableBlocks) ? data.usableBlocks.filter((id): id is string => ids.includes(id as string)) : undefined;
      return () => this.#program.set({ project: data.project, editorState: undefined, usableBlocks }, { force: true });
    }
    const state = data?.editorState as { blocks?: { blocks?: unknown } } | undefined;
    if (!state || typeof state !== "object" || (state.blocks !== undefined && !Array.isArray(state.blocks.blocks))) {
      throw new Error(this.msg("The file does not contain a block program."));
    }
    if (this.mode === "scratch") {
      const scratch = await this.loadScratch();
      const converted = scratch.convertLegacyProgram(state);
      if (converted.skipped) throw new Error(this.msg("The file does not contain a block program."));
      const project = scratch.toProjectDataURL(converted.bytes);
      const usableBlocks = scratch.convertUsableBlocks(data.usableBlocks);
      return () => this.#program.set({ project, editorState: undefined, usableBlocks }, { force: true });
    }
    const legacy = await this.loadLegacy();
    // A workspace without a view takes the program as a test, so that unknown blocks fail before anything changes.
    const probe = new legacy.Workspace();
    try {
      legacy.serialization.workspaces.load(state as object, probe);
    } catch {
      throw new Error(this.msg("The file does not contain a block program."));
    } finally {
      probe.dispose();
    }
    const usable = Array.isArray(data.usableBlocks)
      ? (data.usableBlocks as string[]).filter((block) => this.availableBlocks.includes(block))
      : null;
    // Forced, so that the import also replaces a data block the widget could not read.
    return () => this.#program.set(usable ? { editorState: state as object, usableBlocks: usable } : { editorState: state as object }, { force: true });
  }

  /** Removes all blocks; sprites, costumes, sounds and the toolbox selection stay. */
  public clearProgram(): void {
    if (this.mode === "scratch") {
      this.project?.clearScripts();
      return;
    }
    this.#program.set({ editorState: NO_EDITOR_STATE });
  }

  /** The action "Convert to Scratch project": turns a program of the earlier block set into a Scratch 3 project. */
  public async convertToScratch(): Promise<void> {
    if (this.mode !== "legacy") return;
    const scratch = await this.loadScratch();
    const { editorState } = this.currentProgram();
    const { bytes } = scratch.convertLegacyProgram(editorState);
    const usableBlocks = scratch.convertUsableBlocks(this.#program.get().usableBlocks);
    this.#program.set({ project: scratch.toProjectDataURL(bytes), editorState: undefined, usableBlocks }, { force: true });
  }

  private handleExecutionChange = (event: Event) => {
    this.#running.set((event as CustomEvent<boolean>).detail);
  };

  private onFullscreenChange = () => this.requestUpdate();

  /**
   * Handles the fullscreen toggle event.
   * @private
   */
  private async handleFullscreenToggle() {
    if (this.isFullscreen) {
      await this.ownerDocument.exitFullscreen();
      this.requestUpdate()
    } else {
      try {
        await this.requestFullscreen();
        this.requestUpdate()
      } catch (error) {
        console.error("Failed to enter fullscreen mode.", error);
      }
    }
  }

  /**
   * Handles the editor change event.
   * @param event The editor change event.
   * @private
   */
  private handleEditorChange(event: EditorChangeEvent): void {
    if (JSON.stringify(event.detail.state) !== JSON.stringify(this.#program.get().editorState ?? NO_EDITOR_STATE)) {
      this.#program.set({ editorState: event.detail.state });
    }
    this.handleProgramLoaded(event);
  }

  private handleProgramLoaded(event: EditorChangeEvent): void {
    this.readableCode = event.detail.readableCode;
    this.executableCode = event.detail.executableCode;
    this.#code.set(this.readableCode);
  }

  /**
   * Handles the code highlighting event.
   * @param event The code highlighting event.
   * @private
   */
  private handleCodeHighlighting(event: CodeHighlightingEvent): void {
    this.editor.editorApplication.highlight(event.detail);
  }

  /** Writes a changed Scratch project into the data block. */
  private async handleProjectChange(event: ProjectChangeEvent): Promise<void> {
    const scratch = this.scratch;
    if (!scratch || this.projectError) return;
    let bytes: Uint8Array;
    try {
      bytes = await event.detail.save();
    } catch (error) {
      console.error("<webwriter-block-based-code>: the project could not be saved.", error);
      return;
    }
    if (bytes.length > scratch.MAX_PROJECT_BYTES) {
      this.saveError = this.msg("The project is larger than 10 MB, so the latest changes are not saved. Remove large costumes or sounds.");
      return;
    }
    this.saveError = "";
    const project = scratch.toProjectDataURL(bytes);
    this.#writtenProject = project;
    this.#projectValue = project;
    this.#program.set({ project });
  }

  private renderLegacy(): TemplateResult {
    const editable = !(this.readOnly && !this.#permissions.editing);
    return html`
        <webwriter-blocks-application id="application" part="application">
            <webwriter-blocks-toolbar slot="editor">
                <div>
                    <webwriter-blocks-toolbar-button icon=${this.isFullscreen ? ArrowsMinimizeIcon : ArrowsMaximizeIcon}
                                                     label=${this.isFullscreen ? this.msg("Leave Fullscreen") : this.msg("Enter Fullscreen")}
                                                     @click=${this.handleFullscreenToggle}>
                    </webwriter-blocks-toolbar-button>
                </div>
                <div>
                    <webwriter-blocks-help></webwriter-blocks-help>
                </div>
            </webwriter-blocks-toolbar>
            <webwriter-blocks-editor slot="editor"
                                     id="editor"
                                     part="editor"
                                     .state=${this.#program.get().editorState ?? NO_EDITOR_STATE}
                                     .selectedBlocks=${this.usableBlocks}
                                     .locale=${this.lang}
                                     .catalog=${this.localize.getLocale()}
                                     .readonly=${!editable}
                                     @programloaded=${this.handleProgramLoaded}
                                     @change=${this.handleEditorChange}>
            </webwriter-blocks-editor>
            
            <webwriter-blocks-stage slot="stage"
                                    id="stage"
                                    part="stage"
                                    stageType=${this.stageType}
                                    readableCode=${this.readableCode}
                                    executableCode=${this.executableCode}
                                    @highlight=${this.handleCodeHighlighting}
                                    @executionchange=${this.handleExecutionChange}>
            </webwriter-blocks-stage>
        </webwriter-blocks-application>
        <pre class="print-code" part="code" aria-label=${this.msg("Code")}>${this.readableCode}</pre>
    `;
  }

  private renderScratch(): TemplateResult {
    if (this.projectError) {
      return html`<div class="notice error" role="alert" part="project">${this.projectError} ${this.msg("The data block is kept as it is.")}</div>`;
    }
    const { usableBlocks } = this.#program.get();
    return html`
        ${this.#program.invalid ? html`<div class="notice" role="note">${this.msg("The data block could not be read, so changes are not saved.")}</div>` : nothing}
        ${this.saveError ? html`<div class="notice" role="alert">${this.saveError}</div>` : nothing}
        <webwriter-scratch-project id="project" part="project"
                                   .source=${this.projectSource}
                                   .usableBlocks=${Array.isArray(usableBlocks) ? usableBlocks : null}
                                   .readonly=${this.readOnly && !this.#permissions.editing}
                                   .locale=${this.lang || this.localize.getLocale()}
                                   .fullscreen=${this.isFullscreen}
                                   @fullscreentoggle=${this.handleFullscreenToggle}
                                   @runningchange=${this.handleExecutionChange}
                                   @projectchange=${this.handleProjectChange}>
        </webwriter-scratch-project>
    `;
  }

  /**
   * @inheritDoc
   */
  public render(): TemplateResult {
    if (this.mode === "legacy" && this.legacy) return this.renderLegacy();
    if (this.mode === "scratch" && this.scratch) return this.renderScratch();
    return html`<div class="loading" aria-busy="true">${this.msg("Loading…")}</div>`;
  }
}
