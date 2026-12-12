/**
 * The Scratch 3 toolbox as data: categories, their blocks in Scratch's order and the default values of their
 * inputs. The widget turns it into the XML that scratch-blocks reads, leaving out blocks a teacher did not offer.
 */

/** A default input: a shadow block with one field, or a menu block that keeps its own first option. */
type Input = [shadow: string, field?: string, value?: string | ((context: ToolboxContext) => string)];

interface BlockEntry {
  opcode: string;
  inputs?: Record<string, Input>;
  /** Only for sprites or only for the stage. */
  only?: "sprite" | "stage";
  /** The id of a reporter that has a monitor checkbox, as Scratch names it; `@` stands for the target's id. */
  monitor?: string;
}

type Entry = BlockEntry | "---";

export interface CategoryDefinition {
  id: string;
  /** The key of the category name in Scratch's block messages. */
  name: string;
  colour: string;
  secondaryColour: string;
  /** A category whose blocks scratch-blocks creates from the workspace's variables or procedures. */
  custom?: "VARIABLE" | "PROCEDURE";
  blocks: Entry[];
}

/** What the toolbox depends on: the edited target and the texts of the current language. */
export interface ToolboxContext {
  /** The id of the edited target. */
  targetId: string;
  isStage: boolean;
  x: number;
  y: number;
  costume: string;
  backdrop: string;
  sound: string;
  /** A message of scratch-blocks in the current language. */
  message(key: string, fallback: string): string;
}

const number = (value: string | ((context: ToolboxContext) => string)): Input => ["math_number", "NUM", value];
const text = (key: string, fallback: string): Input => ["text", "TEXT", (context) => context.message(key, fallback)];
const x = (context: ToolboxContext) => String(Math.round(context.x));
const y = (context: ToolboxContext) => String(Math.round(context.y));

export const CATEGORIES: readonly CategoryDefinition[] = [
  {
    id: "motion", name: "CATEGORY_MOTION", colour: "#4C97FF", secondaryColour: "#3373CC",
    blocks: [
      { opcode: "motion_movesteps", inputs: { STEPS: number("10") }, only: "sprite" },
      { opcode: "motion_turnright", inputs: { DEGREES: number("15") }, only: "sprite" },
      { opcode: "motion_turnleft", inputs: { DEGREES: number("15") }, only: "sprite" },
      "---",
      { opcode: "motion_goto", inputs: { TO: ["motion_goto_menu"] }, only: "sprite" },
      { opcode: "motion_gotoxy", inputs: { X: number(x), Y: number(y) }, only: "sprite" },
      { opcode: "motion_glideto", inputs: { SECS: number("1"), TO: ["motion_glideto_menu"] }, only: "sprite" },
      { opcode: "motion_glidesecstoxy", inputs: { SECS: number("1"), X: number(x), Y: number(y) }, only: "sprite" },
      "---",
      { opcode: "motion_pointindirection", inputs: { DIRECTION: ["math_angle", "NUM", "90"] }, only: "sprite" },
      { opcode: "motion_pointtowards", inputs: { TOWARDS: ["motion_pointtowards_menu"] }, only: "sprite" },
      "---",
      { opcode: "motion_changexby", inputs: { DX: number("10") }, only: "sprite" },
      { opcode: "motion_setx", inputs: { X: number(x) }, only: "sprite" },
      { opcode: "motion_changeyby", inputs: { DY: number("10") }, only: "sprite" },
      { opcode: "motion_sety", inputs: { Y: number(y) }, only: "sprite" },
      "---",
      { opcode: "motion_ifonedgebounce", only: "sprite" },
      "---",
      { opcode: "motion_setrotationstyle", only: "sprite" },
      "---",
      { opcode: "motion_xposition", only: "sprite", monitor: "@_xposition" },
      { opcode: "motion_yposition", only: "sprite", monitor: "@_yposition" },
      { opcode: "motion_direction", only: "sprite", monitor: "@_direction" },
    ],
  },
  {
    id: "looks", name: "CATEGORY_LOOKS", colour: "#9966FF", secondaryColour: "#774DCB",
    blocks: [
      { opcode: "looks_sayforsecs", inputs: { MESSAGE: text("LOOKS_HELLO", "Hello!"), SECS: number("2") }, only: "sprite" },
      { opcode: "looks_say", inputs: { MESSAGE: text("LOOKS_HELLO", "Hello!") }, only: "sprite" },
      { opcode: "looks_thinkforsecs", inputs: { MESSAGE: text("LOOKS_HMM", "Hmm..."), SECS: number("2") }, only: "sprite" },
      { opcode: "looks_think", inputs: { MESSAGE: text("LOOKS_HMM", "Hmm...") }, only: "sprite" },
      "---",
      { opcode: "looks_switchcostumeto", inputs: { COSTUME: ["looks_costume", "COSTUME", (context) => context.costume] }, only: "sprite" },
      { opcode: "looks_nextcostume", only: "sprite" },
      { opcode: "looks_switchbackdropto", inputs: { BACKDROP: ["looks_backdrops", "BACKDROP", (context) => context.backdrop] } },
      { opcode: "looks_switchbackdroptoandwait", inputs: { BACKDROP: ["looks_backdrops", "BACKDROP", (context) => context.backdrop] }, only: "stage" },
      { opcode: "looks_nextbackdrop" },
      "---",
      { opcode: "looks_changesizeby", inputs: { CHANGE: number("10") }, only: "sprite" },
      { opcode: "looks_setsizeto", inputs: { SIZE: number("100") }, only: "sprite" },
      "---",
      { opcode: "looks_changeeffectby", inputs: { CHANGE: number("25") } },
      { opcode: "looks_seteffectto", inputs: { VALUE: number("0") } },
      { opcode: "looks_cleargraphiceffects" },
      "---",
      { opcode: "looks_show", only: "sprite" },
      { opcode: "looks_hide", only: "sprite" },
      "---",
      { opcode: "looks_gotofrontback", only: "sprite" },
      { opcode: "looks_goforwardbackwardlayers", inputs: { NUM: ["math_integer", "NUM", "1"] }, only: "sprite" },
      "---",
      { opcode: "looks_costumenumbername", only: "sprite", monitor: "@_costumenumbername" },
      { opcode: "looks_backdropnumbername", monitor: "backdropnumbername" },
      { opcode: "looks_size", only: "sprite", monitor: "@_size" },
    ],
  },
  {
    id: "sound", name: "CATEGORY_SOUND", colour: "#CF63CF", secondaryColour: "#BD42BD",
    blocks: [
      { opcode: "sound_playuntildone", inputs: { SOUND_MENU: ["sound_sounds_menu", "SOUND_MENU", (context) => context.sound] } },
      { opcode: "sound_play", inputs: { SOUND_MENU: ["sound_sounds_menu", "SOUND_MENU", (context) => context.sound] } },
      { opcode: "sound_stopallsounds" },
      "---",
      { opcode: "sound_changeeffectby", inputs: { VALUE: number("10") } },
      { opcode: "sound_seteffectto", inputs: { VALUE: number("100") } },
      { opcode: "sound_cleareffects" },
      "---",
      { opcode: "sound_changevolumeby", inputs: { VOLUME: number("-10") } },
      { opcode: "sound_setvolumeto", inputs: { VOLUME: number("100") } },
      { opcode: "sound_volume", monitor: "@_volume" },
    ],
  },
  {
    id: "events", name: "CATEGORY_EVENTS", colour: "#FFBF00", secondaryColour: "#CC9900",
    blocks: [
      { opcode: "event_whenflagclicked" },
      { opcode: "event_whenkeypressed" },
      { opcode: "event_whenthisspriteclicked", only: "sprite" },
      { opcode: "event_whenstageclicked", only: "stage" },
      { opcode: "event_whenbackdropswitchesto" },
      "---",
      { opcode: "event_whengreaterthan", inputs: { VALUE: number("10") } },
      "---",
      { opcode: "event_whenbroadcastreceived" },
      { opcode: "event_broadcast", inputs: { BROADCAST_INPUT: ["event_broadcast_menu"] } },
      { opcode: "event_broadcastandwait", inputs: { BROADCAST_INPUT: ["event_broadcast_menu"] } },
    ],
  },
  {
    id: "control", name: "CATEGORY_CONTROL", colour: "#FFAB19", secondaryColour: "#CF8B17",
    blocks: [
      { opcode: "control_wait", inputs: { DURATION: ["math_positive_number", "NUM", "1"] } },
      "---",
      { opcode: "control_repeat", inputs: { TIMES: ["math_whole_number", "NUM", "10"] } },
      { opcode: "control_forever" },
      "---",
      { opcode: "control_if" },
      { opcode: "control_if_else" },
      { opcode: "control_wait_until" },
      { opcode: "control_repeat_until" },
      "---",
      { opcode: "control_stop" },
      "---",
      { opcode: "control_start_as_clone", only: "sprite" },
      { opcode: "control_create_clone_of", inputs: { CLONE_OPTION: ["control_create_clone_of_menu"] } },
      { opcode: "control_delete_this_clone", only: "sprite" },
    ],
  },
  {
    id: "sensing", name: "CATEGORY_SENSING", colour: "#5CB1D6", secondaryColour: "#2E8EB8",
    blocks: [
      { opcode: "sensing_touchingobject", inputs: { TOUCHINGOBJECTMENU: ["sensing_touchingobjectmenu"] }, only: "sprite" },
      { opcode: "sensing_touchingcolor", inputs: { COLOR: ["colour_picker"] }, only: "sprite" },
      { opcode: "sensing_coloristouchingcolor", inputs: { COLOR: ["colour_picker"], COLOR2: ["colour_picker"] }, only: "sprite" },
      { opcode: "sensing_distanceto", inputs: { DISTANCETOMENU: ["sensing_distancetomenu"] }, only: "sprite" },
      "---",
      { opcode: "sensing_askandwait", inputs: { QUESTION: text("SENSING_ASK_TEXT", "What's your name?") } },
      { opcode: "sensing_answer", monitor: "answer" },
      "---",
      { opcode: "sensing_keypressed", inputs: { KEY_OPTION: ["sensing_keyoptions"] } },
      { opcode: "sensing_mousedown" },
      { opcode: "sensing_mousex" },
      { opcode: "sensing_mousey" },
      { opcode: "sensing_setdragmode", only: "sprite" },
      "---",
      { opcode: "sensing_loudness", monitor: "loudness" },
      "---",
      { opcode: "sensing_timer", monitor: "timer" },
      { opcode: "sensing_resettimer" },
      "---",
      { opcode: "sensing_of", inputs: { OBJECT: ["sensing_of_object_menu"] } },
      "---",
      { opcode: "sensing_current", monitor: "current" },
      { opcode: "sensing_dayssince2000", monitor: "dayssince2000" },
      "---",
      { opcode: "sensing_username", monitor: "username" },
    ],
  },
  {
    id: "operators", name: "CATEGORY_OPERATORS", colour: "#59C059", secondaryColour: "#389438",
    blocks: [
      { opcode: "operator_add", inputs: { NUM1: number(""), NUM2: number("") } },
      { opcode: "operator_subtract", inputs: { NUM1: number(""), NUM2: number("") } },
      { opcode: "operator_multiply", inputs: { NUM1: number(""), NUM2: number("") } },
      { opcode: "operator_divide", inputs: { NUM1: number(""), NUM2: number("") } },
      "---",
      { opcode: "operator_random", inputs: { FROM: number("1"), TO: number("10") } },
      "---",
      { opcode: "operator_gt", inputs: { OPERAND1: ["text", "TEXT", ""], OPERAND2: ["text", "TEXT", "50"] } },
      { opcode: "operator_lt", inputs: { OPERAND1: ["text", "TEXT", ""], OPERAND2: ["text", "TEXT", "50"] } },
      { opcode: "operator_equals", inputs: { OPERAND1: ["text", "TEXT", ""], OPERAND2: ["text", "TEXT", "50"] } },
      "---",
      { opcode: "operator_and" },
      { opcode: "operator_or" },
      { opcode: "operator_not" },
      "---",
      { opcode: "operator_join", inputs: { STRING1: text("OPERATORS_JOIN_APPLE", "apple "), STRING2: text("OPERATORS_JOIN_BANANA", "banana") } },
      { opcode: "operator_letter_of", inputs: { LETTER: ["math_whole_number", "NUM", "1"], STRING: text("OPERATORS_LETTEROF_APPLE", "apple") } },
      { opcode: "operator_length", inputs: { STRING: text("OPERATORS_LETTEROF_APPLE", "apple") } },
      { opcode: "operator_contains", inputs: { STRING1: text("OPERATORS_LETTEROF_APPLE", "apple"), STRING2: ["text", "TEXT", "a"] } },
      "---",
      { opcode: "operator_mod", inputs: { NUM1: number(""), NUM2: number("") } },
      { opcode: "operator_round", inputs: { NUM: number("") } },
      "---",
      { opcode: "operator_mathop", inputs: { NUM: number("") } },
    ],
  },
  { id: "variables", name: "CATEGORY_VARIABLES", colour: "#FF8C1A", secondaryColour: "#DB6E00", custom: "VARIABLE", blocks: [] },
  { id: "myBlocks", name: "CATEGORY_MYBLOCKS", colour: "#FF6680", secondaryColour: "#FF4D6A", custom: "PROCEDURE", blocks: [] },
];

/** Ids that offer a group of blocks instead of one: variable blocks, list blocks, custom blocks and extensions. */
export const GROUP_IDS: readonly string[] = ["variables", "lists", "myBlocks"];

/** The extensions a teacher can offer; learners add them with the extension button. */
export const OFFERED_EXTENSIONS: readonly string[] = ["pen", "music"];

/** Every id that `usableBlocks` can hold, in toolbox order. */
export function allBlockIds(): string[] {
  const ids: string[] = [];
  for (const category of CATEGORIES) {
    if (category.custom === "VARIABLE") ids.push("variables", "lists");
    else if (category.custom === "PROCEDURE") ids.push("myBlocks");
    else for (const entry of category.blocks) if (entry !== "---" && !ids.includes(entry.opcode)) ids.push(entry.opcode);
  }
  return [...ids, ...OFFERED_EXTENSIONS];
}

const escape = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function inputXml(name: string, [shadow, field, value]: Input, context: ToolboxContext, id?: string): string {
  const resolved = typeof value === "function" ? value(context) : value;
  const fieldXml = field !== undefined && resolved !== undefined ? `<field name="${field}">${escape(resolved)}</field>` : "";
  return `<value name="${name}"><shadow type="${shadow}"${id ? ` id="${id}"` : ""}>${fieldXml}</shadow></value>`;
}

/** Ids of the coordinate shadows, so that the widget can follow the sprite's position as Scratch does. */
const COORDINATE_IDS: Record<string, Record<string, string>> = {
  motion_gotoxy: { X: "movex", Y: "movey" },
  motion_glidesecstoxy: { X: "glidex", Y: "glidey" },
  motion_setx: { X: "setx" },
  motion_sety: { Y: "sety" },
};

/** Shadow ids that hold the sprite's x position and y position. */
export const COORDINATE_SHADOWS = { x: ["movex", "glidex", "setx"], y: ["movey", "glidey", "sety"] };

/**
 * The toolbox XML for the edited target. `usable` lists the offered ids, or is null for all blocks; `extensions`
 * holds the category XML of loaded extensions from `runtime.getBlocksXML()`.
 */
export function toolboxXml(context: ToolboxContext, usable: readonly string[] | null, extensions: { id: string; xml: string }[]): string {
  const offered = (id: string) => !usable || usable.includes(id);
  const categories: string[] = [];
  for (const category of CATEGORIES) {
    const name = escape(context.message(category.name, category.id));
    const open = `<category name="${name}" id="${category.id}" colour="${category.colour}" secondaryColour="${category.secondaryColour}"`;
    if (category.custom === "VARIABLE") {
      if (offered("variables") || offered("lists")) categories.push(`${open} custom="VARIABLE"></category>`);
      continue;
    }
    if (category.custom === "PROCEDURE") {
      if (offered("myBlocks")) categories.push(`${open} custom="PROCEDURE"></category>`);
      continue;
    }
    const parts: string[] = [];
    for (const entry of category.blocks) {
      if (entry === "---") {
        if (parts.length && parts.at(-1) !== "<sep gap=\"36\"/>") parts.push("<sep gap=\"36\"/>");
        continue;
      }
      if (entry.only === "sprite" && context.isStage) continue;
      if (entry.only === "stage" && !context.isStage) continue;
      if (!offered(entry.opcode)) continue;
      const ids = COORDINATE_IDS[entry.opcode] ?? {};
      const inputs = Object.entries(entry.inputs ?? {}).map(([input, definition]) => inputXml(input, definition, context, ids[input])).join("");
      const id = entry.monitor ? ` id="${escape(entry.monitor.replace("@", context.targetId))}"` : "";
      parts.push(`<block type="${entry.opcode}"${id}>${inputs}</block>`);
    }
    while (parts.at(-1)?.startsWith("<sep")) parts.pop();
    if (category.id === "motion" && context.isStage && (!usable || category.blocks.some((entry) => entry !== "---" && usable.includes(entry.opcode)))) {
      parts.push(`<label text="${escape(context.message("MOTION_STAGE_SELECTED", "Stage selected: no motion blocks"))}"/>`);
    }
    if (parts.length) categories.push(`${open}>${parts.join("")}</category>`);
  }
  for (const extension of extensions) {
    if (offered(extension.id) || !OFFERED_EXTENSIONS.includes(extension.id)) categories.push(extension.xml);
  }
  return `<xml style="display: none">${categories.join("")}</xml>`;
}
