/**
 * Converts a program of the widget's earlier block set (version 2: an 800×600 canvas with one bunny) into a
 * Scratch 3 project. Coordinates, distances and angles are converted, so that a program behaves as before on
 * Scratch's 480×360 stage: x' = (x − 400) · 0.6, y' = (300 − y) · 0.6, distances · 0.6, direction = angle + 90.
 */
import pop from "../assets/sounds/pop.mp3";
import success from "../assets/sounds/success.mp3";
import failure from "../assets/sounds/failure.mp3";
import { asset, writeArchive } from "./sb3";
import { backdropSvg, bunnyCostume, META, spriteTarget, stageTarget, widgetSound } from "./default-project";

/** A block of Blockly's JSON serialization, as the earlier data block stored it. */
interface LegacyBlock {
  type: string;
  id?: string;
  x?: number;
  y?: number;
  fields?: Record<string, unknown>;
  inputs?: Record<string, { block?: LegacyBlock; shadow?: LegacyBlock }>;
  next?: { block?: LegacyBlock };
}

/** What `usableBlocks` of the earlier format becomes. */
export const LEGACY_BLOCK_MAP: Readonly<Record<string, string>> = {
  "events:when_start_clicked": "event_whenflagclicked",
  "events:when_sprite_clicked": "event_whenthisspriteclicked",
  "events:when_key_pressed": "event_whenkeypressed",
  "controls:wait": "control_wait",
  "controls:repeat": "control_repeat",
  "controls:forever": "control_forever",
  "controls:if": "control_if",
  "controls:if_else": "control_if_else",
  "controls:stop": "control_stop",
  "operators:sum": "operator_add",
  "operators:subtract": "operator_subtract",
  "operators:multiply": "operator_multiply",
  "operators:divide": "operator_divide",
  "operators:random": "operator_random",
  "operators:smaller": "operator_lt",
  "operators:greater": "operator_gt",
  "operators:equal": "operator_equals",
  "operators:and": "operator_and",
  "operators:or": "operator_or",
  "operators:not": "operator_not",
  "operators:join": "operator_join",
  "operators:absolute": "operator_mathop",
  "looks:say": "looks_say",
  "looks:say_for_seconds": "looks_sayforsecs",
  "looks:set_color": "looks_seteffectto",
  "looks:set_background_color": "looks_switchbackdropto",
  "motions:move": "motion_movesteps",
  "motions:rotate": "motion_turnright",
  "motions:set_rotation": "motion_pointindirection",
  "motions:set_x": "motion_setx",
  "motions:set_y": "motion_sety",
  "motions:set_xy": "motion_gotoxy",
  "motions:get_x": "motion_xposition",
  "motions:get_y": "motion_yposition",
  "sensing:timer": "sensing_timer",
  "sensing:reset_timer": "sensing_resettimer",
  "sounds:play": "sound_play",
  "sounds:play_until_done": "sound_playuntildone",
  "sounds:stop_all_sounds": "sound_stopallsounds",
  variables: "variables",
};

/** The Scratch ids for an earlier `usableBlocks` list. */
export function convertUsableBlocks(usable: unknown): string[] | undefined {
  if (!Array.isArray(usable)) return undefined;
  const result = new Set<string>();
  for (const id of usable) {
    const mapped = typeof id === "string" ? LEGACY_BLOCK_MAP[id] : undefined;
    if (mapped) result.add(mapped);
    if (id === "events:when_start_clicked" || id === "events:when_key_pressed") result.add(mapped!);
  }
  return [...result];
}

const KEYS: Record<string, string> = { " ": "space", ArrowUp: "up arrow", ArrowDown: "down arrow", ArrowLeft: "left arrow", ArrowRight: "right arrow", any: "any" };

const SOUNDS: Record<string, string> = { pop, success, failure };

/** A Scratch input: `[1, shadow]`, `[2, block]` or `[3, block, shadow]`, with primitives in compressed form. */
type Input = unknown[];

/** The result of a conversion. */
export interface ConvertedProgram {
  /** The `.sb3` file. */
  bytes: Uint8Array;
  /** Blocks that have no counterpart and were left out. */
  skipped: number;
}

class Converter {
  readonly blocks: Record<string, Record<string, unknown>> = {};

  readonly variables = new Map<string, string>();

  readonly backdrops = new Set<string>(["#ffffff"]);

  readonly sounds = new Set<string>();

  skipped = 0;

  private count = 0;

  private newId(): string {
    this.count += 1;
    return `w${this.count.toString(36)}`;
  }

  constructor(variables: { id?: string; name?: string }[]) {
    for (const variable of variables) {
      if (typeof variable?.id === "string") this.variables.set(variable.id, typeof variable.name === "string" ? variable.name : variable.id);
    }
  }

  private variableName(id: string): string {
    if (!this.variables.has(id)) this.variables.set(id, id);
    return this.variables.get(id)!;
  }

  /** Adds a block and returns its id. */
  private add(opcode: string, parent: string | null, inputs: Record<string, Input> = {}, fields: Record<string, unknown[]> = {}, extra: Record<string, unknown> = {}): string {
    const id = this.newId();
    this.blocks[id] = { opcode, next: null, parent, inputs, fields, shadow: false, topLevel: parent === null, ...extra };
    for (const input of Object.values(inputs)) {
      for (const child of input.slice(1)) {
        if (typeof child === "string" && this.blocks[child]) this.blocks[child].parent = id;
      }
    }
    return id;
  }

  /** A literal number of an input, or undefined for an expression. */
  private literal(input: { block?: LegacyBlock; shadow?: LegacyBlock } | undefined): number | undefined {
    const block = input?.block ?? input?.shadow;
    if (block?.type !== "math:number") return undefined;
    const value = Number(block.fields?.NUM);
    return Number.isFinite(value) ? value : undefined;
  }

  /** An expression block for an input, or a primitive. */
  private value(input: { block?: LegacyBlock; shadow?: LegacyBlock } | undefined, parent: string, kind: 4 | 5 | 6 | 10, fallback = ""): Input {
    const block = input?.block ?? input?.shadow;
    const primitive: unknown[] = [kind, fallback];
    if (!block) return [1, primitive];
    if (block.type === "math:number") return [1, [kind, String(block.fields?.NUM ?? fallback)]];
    if (block.type === "text:string") return [1, [kind, String(block.fields?.TEXT ?? fallback)]];
    if (block.type === "variables_get") {
      const id = (block.fields?.VAR as { id?: string })?.id ?? "";
      return [3, [12, this.variableName(id), id], primitive];
    }
    const id = this.reporter(block, parent);
    if (!id) return [1, primitive];
    return this.isBoolean(block) ? [2, id] : [3, id, primitive];
  }

  private isBoolean(block: LegacyBlock): boolean {
    return ["operators:smaller", "operators:greater", "operators:equal", "operators:and", "operators:or", "operators:not"].includes(block.type);
  }

  private condition(input: { block?: LegacyBlock } | undefined, parent: string): Input | undefined {
    const block = input?.block;
    if (!block) return undefined;
    if (block.type === "variables_get") {
      const id = (block.fields?.VAR as { id?: string })?.id ?? "";
      return [2, [12, this.variableName(id), id]];
    }
    const id = this.reporter(block, parent);
    return id ? [2, id] : undefined;
  }

  /** An arithmetic block over an input and a number, used to convert coordinates. */
  private arithmetic(opcode: string, first: Input, second: Input, parent: string): Input {
    const id = this.add(opcode, parent, { NUM1: first, NUM2: second });
    return [3, id, [4, ""]];
  }

  private number(value: number): Input {
    return [1, [4, String(Math.round(value * 1000) / 1000)]];
  }

  /** A coordinate or distance input, converted. */
  private converted(input: { block?: LegacyBlock; shadow?: LegacyBlock } | undefined, parent: string, convert: (value: number) => number, expression: (value: Input) => Input): Input {
    const literal = this.literal(input);
    if (literal !== undefined) return this.number(convert(literal));
    return expression(this.value(input, parent, 4, "0"));
  }

  private x(input: LegacyBlock["inputs"] extends infer T ? T extends Record<string, infer I> ? I : never : never, parent: string): Input {
    return this.converted(input, parent, (x) => (x - 400) * 0.6,
      (value) => this.arithmetic("operator_multiply", this.arithmetic("operator_subtract", value, this.number(400), parent), this.number(0.6), parent));
  }

  private y(input: LegacyBlock["inputs"] extends infer T ? T extends Record<string, infer I> ? I : never : never, parent: string): Input {
    return this.converted(input, parent, (y) => (300 - y) * 0.6,
      (value) => this.arithmetic("operator_multiply", this.arithmetic("operator_subtract", this.number(300), value, parent), this.number(0.6), parent));
  }

  /** A reporter block; returns its id. */
  reporter(block: LegacyBlock, parent: string): string | undefined {
    const inputs = block.inputs ?? {};
    const binary = (opcode: string, first: string, second: string, kind: 4 | 10) => {
      const id = this.add(opcode, parent);
      this.blocks[id].inputs = { [first]: this.value(inputs.A, id, kind), [second]: this.value(inputs.B, id, kind) };
      return id;
    };
    switch (block.type) {
      case "operators:sum": return binary("operator_add", "NUM1", "NUM2", 4);
      case "operators:subtract": return binary("operator_subtract", "NUM1", "NUM2", 4);
      case "operators:multiply": return binary("operator_multiply", "NUM1", "NUM2", 4);
      case "operators:divide": return binary("operator_divide", "NUM1", "NUM2", 4);
      case "operators:smaller": return binary("operator_lt", "OPERAND1", "OPERAND2", 10);
      case "operators:greater": return binary("operator_gt", "OPERAND1", "OPERAND2", 10);
      case "operators:equal": return binary("operator_equals", "OPERAND1", "OPERAND2", 10);
      case "operators:join": return binary("operator_join", "STRING1", "STRING2", 10);
      case "operators:random": {
        const id = this.add("operator_random", parent);
        this.blocks[id].inputs = { FROM: this.value(inputs.FROM, id, 4, "1"), TO: this.value(inputs.TO, id, 4, "10") };
        return id;
      }
      case "operators:and":
      case "operators:or": {
        const id = this.add(block.type === "operators:and" ? "operator_and" : "operator_or", parent);
        const a = this.condition(inputs.A, id);
        const b = this.condition(inputs.B, id);
        this.blocks[id].inputs = { ...(a ? { OPERAND1: a } : {}), ...(b ? { OPERAND2: b } : {}) };
        return id;
      }
      case "operators:not": {
        const id = this.add("operator_not", parent);
        const a = this.condition(inputs.A, id);
        this.blocks[id].inputs = a ? { OPERAND: a } : {};
        return id;
      }
      case "operators:absolute": {
        const id = this.add("operator_mathop", parent, {}, { OPERATOR: ["abs", null] });
        this.blocks[id].inputs = { NUM: this.value(inputs.VALUE, id, 4) };
        return id;
      }
      case "motions:get_x": {
        // x = x' / 0.6 + 400
        const id = this.add("operator_add", parent);
        const position = this.add("motion_xposition", id);
        this.blocks[id].inputs = { NUM1: this.arithmetic("operator_divide", [3, position, [4, ""]], this.number(0.6), id), NUM2: this.number(400) };
        return id;
      }
      case "motions:get_y": {
        // y = 300 − y' / 0.6
        const id = this.add("operator_subtract", parent);
        const position = this.add("motion_yposition", id);
        this.blocks[id].inputs = { NUM1: this.number(300), NUM2: this.arithmetic("operator_divide", [3, position, [4, ""]], this.number(0.6), id) };
        return id;
      }
      case "sensing:timer": return this.add("sensing_timer", parent);
      default:
        this.skipped += 1;
        return undefined;
    }
  }

  /** A stack of statements; returns the id of its first block. */
  stack(first: LegacyBlock | undefined, parent: string | null): string | undefined {
    let firstId: string | undefined;
    let previous: string | null = parent;
    let previousIsParent = true;
    for (let block = first; block; block = block.next?.block) {
      const id = this.statement(block, previous);
      if (!id) continue;
      if (!firstId) firstId = id;
      if (previous && !previousIsParent) this.blocks[previous].next = id;
      this.blocks[id].parent = previous;
      this.blocks[id].topLevel = false;
      previous = id;
      previousIsParent = false;
    }
    return firstId;
  }

  private substack(input: { block?: LegacyBlock } | undefined, parent: string): Input | undefined {
    const id = this.stack(input?.block, parent);
    return id ? [2, id] : undefined;
  }

  /** A statement block; returns its id. */
  statement(block: LegacyBlock, parent: string | null): string | undefined {
    const inputs = block.inputs ?? {};
    const simple = (opcode: string, build: (id: string) => Record<string, Input> = () => ({}), fields: Record<string, unknown[]> = {}) => {
      const id = this.add(opcode, parent, {}, fields);
      this.blocks[id].inputs = build(id);
      return id;
    };
    switch (block.type) {
      case "controls:wait": return simple("control_wait", (id) => ({ DURATION: this.value(inputs.DURATION, id, 5, "1") }));
      case "controls:repeat": return simple("control_repeat", (id) => ({ TIMES: this.value(inputs.TIMES, id, 6, "10"), ...this.optional("SUBSTACK", this.substack(inputs.SUBSTACK, id)) }));
      case "controls:forever": return simple("control_forever", (id) => this.optional("SUBSTACK", this.substack(inputs.SUBSTACK, id)));
      case "controls:if": return simple("control_if", (id) => ({ ...this.optional("CONDITION", this.condition(inputs.CONDITION, id)), ...this.optional("SUBSTACK", this.substack(inputs.SUBSTACK, id)) }));
      case "controls:if_else": return simple("control_if_else", (id) => ({
        ...this.optional("CONDITION", this.condition(inputs.CONDITION, id)),
        ...this.optional("SUBSTACK", this.substack(inputs.SUBSTACK, id)),
        ...this.optional("SUBSTACK2", this.substack(inputs.SUBSTACK2, id)),
      }));
      case "controls:stop": {
        const id = simple("control_stop", () => ({}), { STOP_OPTION: ["all", null] });
        this.blocks[id].mutation = { tagName: "mutation", children: [], hasnext: "false" };
        return id;
      }
      case "looks:say": return simple("looks_say", (id) => ({ MESSAGE: this.value(inputs.TEXT, id, 10) }));
      case "looks:say_for_seconds": return simple("looks_sayforsecs", (id) => ({ MESSAGE: this.value(inputs.TEXT, id, 10), SECS: this.value(inputs.SECONDS, id, 4, "2") }));
      case "looks:set_color": {
        // A hue of 0–360 degrees is Scratch's colour effect of 0–200.
        return simple("looks_seteffectto", (id) => ({
          VALUE: this.converted(inputs.COLOR, id, (hue) => hue * 200 / 360, (value) => this.arithmetic("operator_divide", value, this.number(1.8), id)),
        }), { EFFECT: ["COLOR", null] });
      }
      case "looks:set_background_color": {
        const colour = typeof block.fields?.COLOR === "string" ? block.fields.COLOR.toLowerCase() : "#ffffff";
        this.backdrops.add(colour);
        return simple("looks_switchbackdropto", (id) => {
          const menu = this.add("looks_backdrops", id, {}, { BACKDROP: [colour, null] }, { shadow: true });
          return { BACKDROP: [1, menu] };
        });
      }
      case "motions:move": return simple("motion_movesteps", (id) => ({
        STEPS: this.converted(inputs.STEPS, id, (steps) => steps * 0.6, (value) => this.arithmetic("operator_multiply", value, this.number(0.6), id)),
      }));
      case "motions:rotate": return simple("motion_turnright", (id) => ({ DEGREES: this.value(inputs.DEGREES, id, 4, "15") }));
      case "motions:set_rotation": return simple("motion_pointindirection", (id) => ({
        DIRECTION: this.converted(inputs.DEGREES, id, (angle) => angle + 90, (value) => this.arithmetic("operator_add", value, this.number(90), id)),
      }));
      case "motions:set_x": return simple("motion_setx", (id) => ({ X: this.x(inputs.X, id) }));
      case "motions:set_y": return simple("motion_sety", (id) => ({ Y: this.y(inputs.Y, id) }));
      case "motions:set_xy": return simple("motion_gotoxy", (id) => ({ X: this.x(inputs.X, id), Y: this.y(inputs.Y, id) }));
      case "sensing:reset_timer": return simple("sensing_resettimer");
      case "sounds:play":
      case "sounds:play_until_done": {
        const name = typeof block.fields?.SOUND_MENU === "string" && SOUNDS[block.fields.SOUND_MENU] ? block.fields.SOUND_MENU : "pop";
        this.sounds.add(name);
        return simple(block.type === "sounds:play" ? "sound_play" : "sound_playuntildone", (id) => {
          const menu = this.add("sound_sounds_menu", id, {}, { SOUND_MENU: [name, null] }, { shadow: true });
          return { SOUND_MENU: [1, menu] };
        });
      }
      case "sounds:stop_all_sounds": return simple("sound_stopallsounds");
      case "variables_set": {
        const variable = (block.fields?.VAR as { id?: string })?.id ?? "";
        return simple("data_setvariableto", (id) => ({ VALUE: this.value(inputs.VALUE, id, 10, "0") }), { VARIABLE: [this.variableName(variable), variable] });
      }
      default:
        this.skipped += 1;
        return undefined;
    }
  }

  private optional(name: string, input: Input | undefined): Record<string, Input> {
    return input ? { [name]: input } : {};
  }

  /** A script that starts with a hat block. */
  script(block: LegacyBlock): void {
    const hats: Record<string, string> = {
      "events:when_start_clicked": "event_whenflagclicked",
      "events:when_sprite_clicked": "event_whenthisspriteclicked",
      "events:when_key_pressed": "event_whenkeypressed",
    };
    const position = { x: Math.round(block.x ?? 0), y: Math.round(block.y ?? 0) };
    const hat = hats[block.type];
    if (hat) {
      const fields: Record<string, unknown[]> = {};
      if (block.type === "events:when_key_pressed") {
        const key = String(block.fields?.KEY ?? "any");
        fields.KEY_OPTION = [KEYS[key] ?? key.toLowerCase(), null];
      }
      const id = this.add(hat, null, {}, fields, position);
      const first = this.stack(block.inputs?.SUBSTACK?.block, id);
      if (first) this.blocks[id].next = first;
      return;
    }
    // A loose stack without a hat block keeps its place.
    const first = this.stack(block, null);
    if (first) Object.assign(this.blocks[first], { topLevel: true, parent: null, ...position });
  }
}

/** Converts an earlier data block (`editorState` in Blockly's JSON format) into a `.sb3` file. */
export function convertLegacyProgram(editorState: unknown): ConvertedProgram {
  const state = (editorState ?? {}) as { blocks?: { blocks?: LegacyBlock[] }; variables?: { id?: string; name?: string }[] };
  const converter = new Converter(Array.isArray(state.variables) ? state.variables : []);
  for (const block of Array.isArray(state.blocks?.blocks) ? state.blocks!.blocks! : []) converter.script(block);

  const files: { name: string; data: Uint8Array | string }[] = [];
  const backdrops = [...converter.backdrops].map((colour, index) => {
    const file = asset(backdropSvg(colour), "svg");
    files.push({ name: file.md5ext, data: file.data });
    return { name: index === 0 && colour === "#ffffff" ? "backdrop1" : colour, dataFormat: "svg", assetId: file.assetId, md5ext: file.md5ext, rotationCenterX: 240, rotationCenterY: 180 };
  });
  // The block menus name the backdrops by their colour; the white one keeps its default name.
  for (const block of Object.values(converter.blocks)) {
    const field = (block.fields as Record<string, unknown[]>)?.BACKDROP;
    if (block.opcode === "looks_backdrops" && field?.[0] === "#ffffff") field[0] = "backdrop1";
  }
  const { costume, file } = bunnyCostume();
  files.push(file);
  const sounds = [...converter.sounds].map((name) => {
    const sound = widgetSound(name, SOUNDS[name]);
    files.push(sound.file);
    return sound.sound;
  });
  const variables = Object.fromEntries([...converter.variables].map(([id, name]) => [id, [name, 0]]));
  const json = {
    targets: [
      stageTarget(backdrops, { variables }),
      // The bunny starts in the middle, as on the earlier canvas.
      spriteTarget("Bunny", [costume], sounds, { blocks: converter.blocks }),
    ],
    monitors: [],
    extensions: [],
    meta: META,
  };
  files.unshift({ name: "project.json", data: JSON.stringify(json) });
  return { bytes: writeArchive(files), skipped: converter.skipped };
}
