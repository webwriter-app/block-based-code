/**
 * The widget's earlier block set (version 2: Blockly blocks for one bunny on an 800×600 canvas). The widget loads
 * this module only for documents in that format, so that Scratch documents do not load it and the other way round.
 */
export { serialization, Workspace } from "blockly";
export { Editor } from "../components/editor";
export { Stage } from "../components/stage";
export { blockMessages, categoryName } from "../components/messages";
export { blocks } from "../model/blockly/blocks/blocks";
export type { BlockTypes } from "../model/blockly/blocks/blocks";
export type { SelectedBlocks } from "../components/blockly/toolbox/toolbox";
export { StageType } from "../model/stage-type";
