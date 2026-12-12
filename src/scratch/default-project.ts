/**
 * The project of a widget without one: a white stage and the widget's bunny as the only sprite. Scratch's own
 * cat is a trademark of the Scratch Foundation, so the widget does not use it.
 */
import bunny from "../assets/bunny.png";
import pop from "../assets/sounds/pop.mp3";
import { asset, parseDataURL, type ProjectSource, ProjectArchive, writeArchive, type ScratchProjectJson } from "./sb3";

/** A plain backdrop of one colour, as an SVG file. */
export function backdropSvg(colour: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360"><rect width="480" height="360" fill="${colour}"/></svg>`;
}

/** The stage target of a new project, with the given backdrops. */
export function stageTarget(costumes: object[], extra: Partial<Record<string, unknown>> = {}): Record<string, unknown> {
  return {
    isStage: true, name: "Stage", variables: {}, lists: {}, broadcasts: {}, blocks: {}, comments: {},
    currentCostume: 0, costumes, sounds: [], volume: 100, layerOrder: 0, tempo: 60,
    videoTransparency: 50, videoState: "off", textToSpeechLanguage: null, ...extra,
  };
}

/** The sprite target of a new project. */
export function spriteTarget(name: string, costumes: object[], sounds: object[], extra: Partial<Record<string, unknown>> = {}): Record<string, unknown> {
  return {
    isStage: false, name, variables: {}, lists: {}, broadcasts: {}, blocks: {}, comments: {},
    currentCostume: 0, costumes, sounds, volume: 100, layerOrder: 1, visible: true,
    x: 0, y: 0, size: 100, direction: 90, draggable: false, rotationStyle: "all around", ...extra,
  };
}

/** The bunny costume of the widget. */
export function bunnyCostume(): { costume: object; file: { name: string; data: Uint8Array } } {
  const file = asset(parseDataURL(bunny).bytes, "png");
  return {
    costume: { name: "bunny", bitmapResolution: 1, dataFormat: "png", assetId: file.assetId, md5ext: file.md5ext, rotationCenterX: 13, rotationCenterY: 18 },
    file: { name: file.md5ext, data: file.data },
  };
}

/** A sound of the widget's own sound files. */
export function widgetSound(name: string, dataUrl: string): { sound: object; file: { name: string; data: Uint8Array } } {
  const file = asset(parseDataURL(dataUrl).bytes, "mp3");
  return {
    sound: { name, assetId: file.assetId, dataFormat: "mp3", format: "", rate: 48000, sampleCount: 0, md5ext: file.md5ext },
    file: { name: file.md5ext, data: file.data },
  };
}

export const META = { semver: "3.0.0", vm: "4.8.115", agent: "webwriter-block-based-code" };

/** The files of the default project. */
export function defaultProjectFiles(): { name: string; data: Uint8Array | string }[] {
  const backdrop = asset(backdropSvg("#ffffff"), "svg");
  const { costume, file } = bunnyCostume();
  const sound = widgetSound("pop", pop);
  const json = {
    targets: [
      stageTarget([{ name: "backdrop1", dataFormat: "svg", assetId: backdrop.assetId, md5ext: backdrop.md5ext, rotationCenterX: 240, rotationCenterY: 180 }]),
      spriteTarget("Bunny", [costume], [sound.sound]),
    ],
    monitors: [],
    extensions: [],
    meta: META,
  };
  return [
    { name: "project.json", data: JSON.stringify(json) },
    { name: backdrop.md5ext, data: backdrop.data },
    file,
    sound.file,
  ];
}

/** The default project as a `.sb3` file. */
export function defaultProjectBytes(): Uint8Array {
  return writeArchive(defaultProjectFiles());
}

/** The default project, ready to load. */
export function defaultProject(): ProjectSource {
  const files = defaultProjectFiles();
  const archive = ProjectArchive.read(writeArchive(files));
  return { json: JSON.parse(files[0].data as string) as ScratchProjectJson, archive };
}
