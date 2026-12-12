/**
 * Everything the widget needs for Scratch 3 projects, in one module that the widget loads on demand: scratch-vm,
 * scratch-render, scratch-audio, scratch-storage and scratch-blocks are large, and documents in the earlier format
 * never need them.
 */
import { CATEGORIES, OFFERED_EXTENSIONS, allBlockIds } from "./toolbox";
import { blockMessage, extensionName, scratchLocale } from "./locale";
import { setBlockLocale } from "./blocks";

export { ScratchProjectEditor } from "./project-editor";
export type { ProjectChangeEvent } from "./project-editor";
export {
  MAX_PROJECT_BYTES, ProjectError, SB3_MEDIA_TYPE, parseDataURL, readProjectBytes, readProjectValue, toProjectDataURL, writeArchive,
} from "./sb3";
export type { ProjectSource } from "./sb3";
export { defaultProject, defaultProjectBytes } from "./default-project";
export { convertLegacyProgram, convertUsableBlocks } from "./legacy";
export { scratchLocale } from "./locale";

/** An entry of the drawer's tree of blocks. */
export type BlockChoice = { value: string; label: { _: string } } | { label: { _: string }; children: BlockChoice[] };

/** Every entry of `usableBlocks` in Scratch mode: block opcodes, the groups and the extensions. */
export function usableIds(): string[] {
  return allBlockIds();
}

/** Message keys of blocks whose key is not the opcode in upper case. */
const LABEL_KEYS: Record<string, string[]> = {
  control_if_else: ["CONTROL_IF", "CONTROL_ELSE"],
  control_create_clone_of: ["CONTROL_CREATECLONEOF"],
  control_delete_this_clone: ["CONTROL_DELETETHISCLONE"],
  control_start_as_clone: ["CONTROL_STARTASCLONE"],
  control_wait_until: ["CONTROL_WAITUNTIL"],
  control_repeat_until: ["CONTROL_REPEATUNTIL"],
  sensing_of: ["SENSING_OF"],
};

/** The text of a block for the drawer, such as "move … steps". */
export function blockLabel(opcode: string): string {
  const [category, ...rest] = opcode.split("_");
  const prefix = category === "operator" ? "OPERATORS" : category.toUpperCase();
  const keys = LABEL_KEYS[opcode] ?? [`${prefix}_${rest.join("").toUpperCase()}`];
  const text = keys.map((key) => blockMessage(key, "")).filter(Boolean).join(" … ");
  if (!text) return opcode;
  return text.replace(/%\d+/g, "…").replace(/\s+/g, " ").replace(/(… ?){2,}/g, "… ").trim();
}

/** The tree of the drawer's "Available Blocks" control in Scratch mode, with texts in the widget's language. */
export function blockOptions(locale: string, labels: { variables: string; lists: string; myBlocks: string; extensions: string }): BlockChoice[] {
  const blockLocale = scratchLocale(locale);
  setBlockLocale(blockLocale);
  const tree: BlockChoice[] = [];
  for (const category of CATEGORIES) {
    const label = { _: blockMessage(category.name, category.id) };
    if (category.custom === "VARIABLE") {
      tree.push({ label, children: [{ value: "variables", label: { _: labels.variables } }, { value: "lists", label: { _: labels.lists } }] });
      continue;
    }
    if (category.custom === "PROCEDURE") {
      tree.push({ value: "myBlocks", label: { _: labels.myBlocks } });
      continue;
    }
    const seen = new Set<string>();
    const children = category.blocks
      .filter((entry): entry is Exclude<typeof entry, "---"> => entry !== "---")
      .filter((entry) => !seen.has(entry.opcode) && seen.add(entry.opcode))
      .map((entry) => ({ value: entry.opcode, label: { _: blockLabel(entry.opcode) } }));
    tree.push({ label, children });
  }
  tree.push({
    label: { _: labels.extensions },
    children: OFFERED_EXTENSIONS.map((id) => ({ value: id, label: { _: extensionName(id, blockLocale, id === "pen" ? "Pen" : "Music") } })),
  });
  return tree;
}
