// lit-localize generates this module as JavaScript.
declare module "*/locale-codes.js" {
  export const sourceLocale: string;
  export const targetLocales: readonly string[];
}
declare module "@webwriter/build/test" {
  export function getMochaConfig(): Mocha.MochaOptions;
}
// The Scratch packages ship JavaScript without type declarations; the widget declares the parts it uses.
declare module "scratch-vm" {
  type Listener = (...args: any[]) => void;
  interface Costume { name: string; assetId: string; dataFormat: string; asset?: any; skinId?: number; rotationCenterX?: number; rotationCenterY?: number; bitmapResolution?: number; md5?: string }
  interface Sound { name: string; assetId: string; dataFormat: string; asset?: any; soundId?: string; md5?: string; rate?: number; sampleCount?: number; format?: string }
  interface RenderedTarget {
    id: string; isStage: boolean; isOriginal: boolean; x: number; y: number; size: number; direction: number; visible: boolean;
    draggable: boolean; rotationStyle: string; currentCostume: number; volume: number;
    sprite: { name: string; costumes: Costume[]; sounds: Sound[]; soundBank: any; clones: RenderedTarget[] };
    variables: Record<string, { id: string; name: string; type: string; value: unknown }>;
    blocks: any; comments: Record<string, unknown>;
    getName(): string; getCostumes(): Costume[]; getSounds(): Sound[]; setCostume(index: number): void;
    getAllVariableNamesInScopeByType(type: string, skipStage?: boolean): string[];
    lookupVariableById(id: string): unknown; goToFront(): void; setVisible(visible: boolean): void;
  }
  export default class VirtualMachine {
    runtime: any;
    editingTarget: RenderedTarget | null;
    extensionManager: any;
    constructor();
    on(event: string, listener: Listener): this;
    removeListener(event: string, listener: Listener): this;
    removeAllListeners(event?: string): this;
    start(): void; quit(): void; clear(): void; greenFlag(): void; stopAll(): void;
    setCompatibilityMode(on: boolean): void; setTurboMode(on: boolean): void;
    attachRenderer(renderer: unknown): void; attachAudioEngine(engine: unknown): void; attachStorage(storage: unknown): void; attachV2BitmapAdapter(adapter: unknown): void;
    deserializeProject(json: object, zip: unknown): Promise<void>;
    saveProjectSb3(): Promise<Blob>;
    toJSON(targetId?: string): string;
    setEditingTarget(id: string): void;
    postIOData(device: string, data: object): void;
    postSpriteInfo(data: object): void;
    startDrag(id: string): void; stopDrag(id: string): void;
    getTargetIdForDrawableId(id: number): string | null;
    renameSprite(id: string, name: string): void; deleteSprite(id: string): Promise<unknown>; duplicateSprite(id: string): Promise<void>;
    addCostume(md5ext: string, costume: object, targetId?: string): Promise<void>;
    renameCostume(index: number, name: string): void; deleteCostume(index: number): unknown;
    addSound(sound: object, targetId?: string): Promise<void>;
    renameSound(index: number, name: string): void; deleteSound(index: number): unknown;
    setVariableValue(targetId: string, variableId: string, value: unknown): boolean;
    setLocale(locale: string, messages: object): Promise<void>;
    blockListener(event: object): void; flyoutBlockListener(event: object): void;
    monitorBlockListener(event: object): void; variableListener(event: object): void;
    _addSprite3(json: object, zip: unknown): Promise<void>;
  }
  export type { RenderedTarget, Costume, Sound };
}
declare module "scratch-render" {
  export default class ScratchRender {
    constructor(canvas: HTMLCanvasElement, xLeft?: number, xRight?: number, yBottom?: number, yTop?: number);
    setLayerGroupOrdering(groups: string[]): void;
    resize(width: number, height: number): void;
    draw(): void;
    pick(x: number, y: number, width?: number, height?: number, candidates?: number[]): number | null;
    getNativeSize(): [number, number];
    requestSnapshot(callback: (dataUrl: string) => void): void;
  }
}
declare module "scratch-audio" {
  export default class AudioEngine {
    constructor(context?: AudioContext);
    audioContext: AudioContext;
  }
}
declare module "scratch-storage" {
  export default class ScratchStorage {
    constructor();
    AssetType: Record<string, { contentType: string; name: string; runtimeFormat: string; immutable: boolean }>;
    DataFormat: Record<string, string>;
    createAsset(type: unknown, format: string, data: Uint8Array, id: string | null, generateId?: boolean): any;
  }
}
declare module "scratch-l10n/locales/blocks-msgs.js" {
  const messages: Record<string, Record<string, string>>;
  export default messages;
}
