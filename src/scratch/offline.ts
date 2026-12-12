/**
 * The guards that keep a Scratch project inside the page: no asset or project server, no cloud variables,
 * no extension workers, no Scratch Link, no camera and no microphone.
 *
 * scratch-vm reaches the network in a few places only, and each one is closed here:
 * - assets: the storage gets no web stores, and its fetch function refuses every request;
 * - Text to Speech and Translate: they use the storage's fetch function, so they are refused as well;
 * - extensions from a URL: they would start a worker from a file next to the page, so only built-in
 *   extensions load;
 * - hardware extensions: Scratch Link opens a WebSocket, so the socket factory refuses;
 * - cloud variables and video: the widget never attaches a cloud or video provider.
 */
import ScratchStorage from "scratch-storage";

/** A request the widget refused, because it works without network access. */
export class OfflineError extends Error {
  constructor(what: string) {
    super(`Refused ${what}: this widget works offline.`);
    this.name = "OfflineError";
  }
}

/** Built-in extensions that work fully offline. Pen and Music are offered in the extension picker. */
export const OFFLINE_EXTENSIONS: readonly string[] = ["pen", "music", "makeymakey"];

/** What keeps an extension from working here. */
export type ExtensionLimit = "server" | "camera" | "device";

/** Built-in extensions that load, so that a project using them opens, but cannot do their work here. */
export const LIMITED_EXTENSIONS: Readonly<Record<string, ExtensionLimit>> = {
  text2speech: "server",
  translate: "server",
  videoSensing: "camera",
  wedo2: "device",
  ev3: "device",
  boost: "device",
  microbit: "device",
  gdxfor: "device",
};

/** An extension that is not built into scratch-vm, such as one loaded from a URL. */
export class ExtensionRefusedError extends Error {
  constructor(public readonly extension: string) {
    super(`The extension "${extension}" cannot be loaded here.`);
    this.name = "ExtensionRefusedError";
  }
}

const refuseFetch = (resource?: unknown): Promise<never> => {
  const url = typeof resource === "string" ? resource : (resource as { url?: string })?.url ?? "a request";
  return Promise.reject(new OfflineError(url));
};

/**
 * A storage for one project. It holds the costumes and sounds of the loaded file and scratch-storage's own
 * default assets, which replace a costume or sound that the file lacks.
 */
export function createOfflineStorage(): ScratchStorage {
  // scratch-storage starts a worker for web downloads when `Worker` exists. The widget adds no web store,
  // so the worker would only idle; without `Worker` the storage creates none.
  const global = globalThis as { Worker?: unknown };
  const worker = global.Worker;
  let storage: ScratchStorage;
  try {
    global.Worker = undefined;
    storage = new ScratchStorage();
  } finally {
    global.Worker = worker;
  }
  const scratchFetch = (storage as unknown as { scratchFetch: Record<string, unknown> }).scratchFetch;
  // Text to Speech and Translate fetch through this module once the VM has the storage; keep its metadata
  // functions, which the VM calls, and refuse the requests.
  Object.defineProperty(storage, "scratchFetch", {
    configurable: true,
    value: { ...scratchFetch, scratchFetch: refuseFetch },
  });
  const helper = (storage as unknown as { webHelper?: { addStore?: unknown; addSource?: unknown } }).webHelper;
  if (helper) {
    helper.addStore = () => { throw new OfflineError("an asset server"); };
    helper.addSource = () => { throw new OfflineError("an asset server"); };
  }
  (storage as unknown as { addWebStore: unknown; addWebSource: unknown }).addWebStore = () => { throw new OfflineError("an asset server"); };
  (storage as unknown as { addWebSource: unknown }).addWebSource = () => { throw new OfflineError("an asset server"); };
  return storage;
}

/** A Scratch Link socket that never connects; hardware extensions show their connection error. */
export function refusingSocketFactory(): unknown {
  let onError: ((error: unknown) => void) | undefined;
  let onClose: ((event: unknown) => void) | undefined;
  return {
    setOnOpen() {},
    setOnClose(handler: (event: unknown) => void) { onClose = handler; },
    setOnError(handler: (error: unknown) => void) { onError = handler; },
    setHandleMessage() {},
    isOpen: () => false,
    open() {
      queueMicrotask(() => {
        onError?.(new OfflineError("Scratch Link"));
        onClose?.({});
      });
    },
    close() {},
    sendMessage: () => Promise.reject(new OfflineError("Scratch Link")),
  };
}

/** The extensions built into scratch-vm 4.8.115; any other id would load code from a URL in a worker. */
const BUILTIN_EXTENSIONS = new Set([
  "coreExample", "pen", "wedo2", "music", "microbit", "text2speech", "translate", "videoSensing", "ev3", "makeymakey", "boost", "gdxfor",
]);

export const isBuiltinExtension = (id: unknown): id is string => typeof id === "string" && BUILTIN_EXTENSIONS.has(id);

/** The part of scratch-vm that the guards change. */
interface GuardedVm {
  extensionManager: {
    loadExtensionURL(url: string): Promise<void>;
  };
  runtime: {
    configureScratchLinkSocketFactory(factory: (type: string) => unknown): void;
    ioDevices?: { video?: { provider?: unknown; setProvider?: (provider: unknown) => void }; cloud?: { provider?: unknown; setProvider?: (provider: unknown) => void } };
  };
  setCloudProvider?: (provider: unknown) => void;
  setVideoProvider?: (provider: unknown) => void;
}

/**
 * Closes the VM's own ways to the network. `onLimited` hears of each loaded extension that cannot do its
 * work offline, so that the widget can show a note.
 */
export function guardVm(vm: GuardedVm, onLimited: (extension: string, limit: ExtensionLimit) => void): void {
  vm.runtime.configureScratchLinkSocketFactory(refusingSocketFactory);
  const manager = vm.extensionManager;
  const load = manager.loadExtensionURL.bind(manager);
  manager.loadExtensionURL = (url: string) => {
    if (!isBuiltinExtension(url)) return Promise.reject(new ExtensionRefusedError(String(url)));
    const limit = LIMITED_EXTENSIONS[url];
    if (limit) onLimited(url, limit);
    return load(url);
  };
  // Cloud variables and video sensing need a provider; the widget never sets one and refuses others.
  vm.setCloudProvider = () => { throw new OfflineError("cloud variables"); };
  vm.setVideoProvider = () => { throw new OfflineError("the camera"); };
}

let fontGuard = false;

/**
 * scratch-render-fonts puts a style element with the Scratch fonts at the start of `document.body`, where it
 * would end up in the document a teacher edits. This moves the fonts into `document.fonts` instead and leaves
 * an empty element of that id in `document.head`, so that the library does not insert another one.
 */
export function guardFonts(document: Document): void {
  if (fontGuard) return;
  fontGuard = true;
  const id = "scratch-font-styles";
  const adopt = (style: HTMLStyleElement) => {
    const text = style.textContent ?? "";
    for (const match of text.matchAll(/font-family:\s*"([^"]+)";\s*src:\s*url\("(data:[^"]+)"\)/g)) {
      try {
        document.fonts.add(new FontFace(match[1], `url("${match[2]}")`));
      } catch {
        // A font the browser cannot use only changes text measurement.
      }
    }
    style.textContent = "";
    if (style.parentNode !== document.head) document.head.append(style);
  };
  const existing = document.getElementById(id);
  if (existing instanceof HTMLStyleElement) {
    adopt(existing);
    return;
  }
  const observer = new MutationObserver(() => {
    const style = document.getElementById(id);
    if (style instanceof HTMLStyleElement) {
      observer.disconnect();
      adopt(style);
    }
  });
  observer.observe(document.body, { childList: true });
}
