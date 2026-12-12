/**
 * One running Scratch project: scratch-vm with scratch-render on the stage canvas, scratch-audio for sound and
 * an offline scratch-storage that only holds the files of the project.
 */
import VirtualMachine from "scratch-vm";
import ScratchRender from "scratch-render";
import AudioEngine from "scratch-audio";
import { ExtensionRefusedError, createOfflineStorage, guardFonts, guardVm, isBuiltinExtension, type ExtensionLimit } from "./offline";
import { missingAssets, parseDataURL, type ProjectSource } from "./sb3";

/** The stage size of every Scratch project. */
export const STAGE_WIDTH = 480;
export const STAGE_HEIGHT = 360;

/** The layer groups of the stage, back to front, as Scratch orders them. */
const LAYER_GROUPS = ["background", "video", "pen", "sprite"];

let sharedAudioContext: AudioContext | undefined;

/** One audio context for all widgets on the page; browsers limit how many a page may open. */
function audioContext(): AudioContext {
  sharedAudioContext ??= new AudioContext();
  return sharedAudioContext;
}

/**
 * An SVG costume without references to other hosts. scratch-svg-renderer briefly puts each SVG into the page to
 * measure it and already drops external links and `@import`; this also drops `url()`s of other files, such as web
 * fonts, so that a costume cannot make the browser load anything.
 */
export function stripExternalReferences(svg: string): string {
  return svg
    .replace(/@import[^;>]*;?/gi, "")
    .replace(/url\(\s*(?!['"]?\s*(?:#|data:))[^)]*\)/gi, "none")
    .replace(/\s(?:xlink:)?href\s*=\s*(["'])(?!\s*(?:#|data:))[^"']*\1/gi, "");
}

/** Cleans every SVG before the renderer reads it. */
function guardSvgSkins(renderer: ScratchRender): void {
  const target = renderer as unknown as Record<"createSVGSkin" | "updateSVGSkin", (...args: unknown[]) => unknown>;
  const create = target.createSVGSkin.bind(renderer);
  const update = target.updateSVGSkin.bind(renderer);
  const clean = (svg: unknown) => (typeof svg === "string" ? stripExternalReferences(svg) : svg);
  target.createSVGSkin = (svg, ...rest) => create(clean(svg), ...rest);
  target.updateSVGSkin = (skinId, svg, ...rest) => update(skinId, clean(svg), ...rest);
}

/**
 * What scratch-vm needs of scratch-svg-renderer's BitmapAdapter to load bitmap costumes: scaling a bitmap of
 * Scratch 2's resolution to double size, and reading the scaled image back. Nearest-neighbour scaling in two
 * steps, as upstream does, because browsers may smooth when they scale in one step.
 */
export class BitmapAdapter {
  resize(image: CanvasImageSource & { width: number; height: number }, width: number, height: number): HTMLCanvasElement {
    const wide = document.createElement("canvas");
    wide.width = width;
    wide.height = image.height;
    const first = wide.getContext("2d")!;
    first.imageSmoothingEnabled = false;
    first.drawImage(image, 0, 0, width, image.height);
    const result = document.createElement("canvas");
    result.width = width;
    result.height = height;
    const second = result.getContext("2d")!;
    second.imageSmoothingEnabled = false;
    second.drawImage(wide, 0, 0, width, height);
    return result;
  }

  convertDataURIToBinary(dataURI: string): Uint8Array {
    return parseDataURL(dataURI).bytes;
  }
}

/** What a loaded project lacked. */
export interface LoadReport {
  /** Costume and sound files that the project lists but its file lacks; Scratch's placeholders replace them. */
  missing: string[];
}

export class ScratchRuntime {
  readonly vm: VirtualMachine;

  /** The stage renderer; null where the browser offers no WebGL. Scripts still run, but nothing is drawn. */
  readonly renderer: ScratchRender | null;

  readonly audio: AudioEngine;

  /** Extensions that loaded but cannot do their work offline, with the reason. */
  readonly limits = new Map<string, ExtensionLimit>();

  private disposed = false;

  constructor(canvas: HTMLCanvasElement, private readonly onLimited: (extension: string, limit: ExtensionLimit) => void = () => {}) {
    guardFonts(canvas.ownerDocument);
    this.vm = new VirtualMachine();
    // The storage comes first: it replaces the fetch function that Text to Speech and Translate use.
    this.vm.attachStorage(createOfflineStorage());
    this.vm.attachV2BitmapAdapter(new BitmapAdapter());
    guardVm(this.vm, (extension, limit) => {
      this.limits.set(extension, limit);
      this.onLimited(extension, limit);
    });
    let renderer: ScratchRender | null = null;
    try {
      renderer = new ScratchRender(canvas, -STAGE_WIDTH / 2, STAGE_WIDTH / 2, -STAGE_HEIGHT / 2, STAGE_HEIGHT / 2);
      renderer.setLayerGroupOrdering(LAYER_GROUPS);
      guardSvgSkins(renderer);
      this.vm.attachRenderer(renderer);
    } catch (error) {
      console.warn("<webwriter-block-based-code>: the stage cannot be drawn without WebGL.", error);
      renderer = null;
    }
    this.renderer = renderer;
    this.audio = new AudioEngine(audioContext());
    // The microphone stays off: loudness reads -1, as in Scratch without a microphone.
    (this.audio as unknown as { getLoudness: () => number }).getLoudness = () => -1;
    this.vm.attachAudioEngine(this.audio);
    this.vm.setCompatibilityMode(true);
    this.vm.setTurboMode(false);
    this.vm.start();
  }

  /** Replaces the project. Rejects when scratch-vm cannot install it; the caller keeps the data block. */
  async load(source: ProjectSource): Promise<LoadReport> {
    const missing = missingAssets(source);
    const json = { ...source.json, projectVersion: 3 };
    // Refuse extensions the widget cannot load before any costume or sound is decoded.
    const extensions: unknown[] = Array.isArray(json.extensions) ? json.extensions : [];
    const refused = extensions.find((id) => !isBuiltinExtension(id));
    if (refused !== undefined) throw new ExtensionRefusedError(String(refused));
    this.vm.stopAll();
    await this.vm.deserializeProject(json, source.archive?.adapter() ?? null);
    if (this.disposed) return { missing };
    this.vm.runtime.handleProjectLoaded();
    return { missing };
  }

  /** The project as a `.sb3` file, written by scratch-vm. */
  async save(): Promise<Uint8Array> {
    const blob: Blob = await this.vm.saveProjectSb3();
    return new Uint8Array(await blob.arrayBuffer());
  }

  greenFlag(): void {
    this.vm.greenFlag();
  }

  stopAll(): void {
    this.vm.stopAll();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    try {
      this.vm.stopAll();
      this.vm.quit();
      this.vm.clear();
    } catch {
      // A VM that failed to start has nothing to stop.
    }
    this.vm.removeAllListeners?.();
    const context = (this.renderer as unknown as { _gl?: WebGLRenderingContext } | null)?._gl;
    context?.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
