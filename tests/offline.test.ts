/// <reference types="mocha" />
import "mocha/mocha.js";
import { assert } from "chai";
import { getMochaConfig } from "@webwriter/build/test";
import { wait } from "./helpers";
import { logged, untilLogged as until } from "./scratch-console";
import { project, widgetMarkup } from "./scratch-fixtures";

/*
 * This page runs under a content security policy without `unsafe-eval` that allows connections only to the
 * test server, and records every request and every violation. The widget is imported after the policy is in
 * place, so that its code and the Scratch packages run under it from the start.
 */
const POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'report-sample'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "font-src 'self' data:",
  // Shoelace's <sl-icon> reads its icons, SVG data URLs, with fetch(); data URLs reach no network.
  "connect-src 'self' data:",
  "worker-src 'none'",
  "frame-src 'none'",
].join("; ");
const meta = document.createElement("meta");
meta.httpEquiv = "Content-Security-Policy";
meta.content = POLICY;
document.head.prepend(meta);

const violations: string[] = [];
/** Code that something tried to compile from a string, with where it came from. */
const compiled: string[] = [];
const describeCall = (code: unknown) => {
  const stack = (new Error().stack ?? "").split("\n").slice(3, 8).map((line) => line.trim().replace(/https?:\/\/[^/]+\//, "")).join(" < ");
  compiled.push(`${String(code).slice(0, 80)} [${stack}]`);
};
const OriginalFunction = Function;
window.Function = new Proxy(Function, {
  construct(target, args) {
    describeCall(args.at(-1));
    return Reflect.construct(target, args);
  },
  apply(target, self, args) {
    describeCall(args.at(-1));
    return Reflect.apply(target, self, args);
  },
});
document.addEventListener("securitypolicyviolation", (event) => {
  violations.push(`${event.violatedDirective} ${event.blockedURI} ${event.sourceFile}:${event.lineNumber}:${event.columnNumber} ${event.sample}`);
});

/** Requests the page makes, apart from the test runner's reports. */
const requests: string[] = [];
const isHarness = (url: string) => {
  try {
    return new URL(url, location.href).pathname.startsWith("/__");
  } catch {
    return false;
  }
};
const record = (kind: string, url: unknown) => {
  const text = String(url instanceof Request ? url.url : url);
  if (!isHarness(text) && !text.startsWith("data:") && !text.startsWith("blob:")) requests.push(`${kind} ${text}`);
};
const originalFetch = window.fetch.bind(window);
/** Callers of fetch() with a data URL; data URLs reach no network, but a strict policy must allow them. */
const dataFetches: string[] = [];
window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  record("fetch", input);
  if (String(input instanceof Request ? input.url : input).startsWith("data:")) {
    dataFetches.push((new Error().stack ?? "").split("\n").slice(2, 6).map((line) => line.trim().replace(/https?:\/\/[^/]+\//, "")).join(" < "));
  }
  return originalFetch(input, init);
};
const originalOpen = XMLHttpRequest.prototype.open;
XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: unknown[]) {
  record("xhr", url);
  return (originalOpen as (...args: unknown[]) => void).call(this, method, url, ...rest);
} as typeof XMLHttpRequest.prototype.open;
for (const name of ["WebSocket", "EventSource", "Worker", "SharedWorker"] as const) {
  const Original = (window as unknown as Record<string, any>)[name];
  if (!Original) continue;
  (window as unknown as Record<string, any>)[name] = class extends Original {
    constructor(url: string | URL, ...rest: unknown[]) {
      record(name, url);
      super(url, ...rest);
    }
  };
}
const originalBeacon = navigator.sendBeacon.bind(navigator);
navigator.sendBeacon = (url: string | URL, data?: BodyInit | null) => {
  record("beacon", url);
  return originalBeacon(url, data);
};
const media = navigator.mediaDevices;
if (media) {
  media.getUserMedia = async () => {
    requests.push("getUserMedia");
    throw new DOMException("The camera and the microphone stay off.", "NotAllowedError");
  };
}

/** Resource timing entries of requests to the network, apart from the test runner's and the browser's favicon. */
const networkEntries = () => performance.getEntriesByType("resource")
  .map((entry) => entry.name)
  .filter((name) => /^(https?|wss?):/.test(name) && !isHarness(name) && name !== new URL("/favicon.ico", location.href).href);

mocha.setup(getMochaConfig());

describe("<webwriter-block-based-code> offline", function () {
  this.timeout(90000);
  let container: HTMLDivElement;

  before(async function () {
    // The policy is in force: it refuses code from strings.
    assert.throws(() => Reflect.construct(OriginalFunction, ["return 1"]), EvalError);
    await wait(100);
    violations.length = 0;
    await import("../src/widgets/webwriter-block-based-code");
    // The widget's own code loads first; what follows must not load anything.
    container = document.createElement("div");
    container.style.width = "1000px";
    document.body.append(container);
    container.innerHTML = "<webwriter-block-based-code></webwriter-block-based-code>";
    const warmup = container.firstElementChild as any;
    await until(() => warmup.shadowRoot?.querySelector("#project")?.status === "ready", "the Scratch module");
    container.replaceChildren();
    await wait(200);
  });

  after(function () {
    container.remove();
  });

  it("loading and running a project makes no network request, compiles no code and keeps camera and microphone off", async function () {
    performance.clearResourceTimings();
    requests.length = 0;
    const entriesBefore = networkEntries().length;
    const blocks = {
      hat: { opcode: "event_whenflagclicked", next: "clear", parent: null, inputs: {}, fields: {}, shadow: false, topLevel: true, x: 0, y: 0 },
      clear: { opcode: "pen_clear", next: "down", parent: "hat", inputs: {}, fields: {}, shadow: false, topLevel: false },
      down: { opcode: "pen_penDown", next: "move", parent: "clear", inputs: {}, fields: {}, shadow: false, topLevel: false },
      move: { opcode: "motion_movesteps", next: "drum", parent: "down", inputs: { STEPS: [1, [4, "40"]] }, fields: {}, shadow: false, topLevel: false },
      drum: { opcode: "music_playDrumForBeats", next: "speak", parent: "move", inputs: { DRUM: [1, "drumMenu"], BEATS: [1, [4, "0.1"]] }, fields: {}, shadow: false, topLevel: false },
      drumMenu: { opcode: "music_menu_DRUM", next: null, parent: "drum", inputs: {}, fields: { DRUM: ["1", null] }, shadow: true, topLevel: false },
      speak: { opcode: "text2speech_speakAndWait", next: "say", parent: "drum", inputs: { WORDS: [1, [10, "hello"]] }, fields: {}, shadow: false, topLevel: false },
      say: { opcode: "looks_say", next: "video", parent: "speak", inputs: { MESSAGE: [3, "translate", [10, ""]] }, fields: {}, shadow: false, topLevel: false },
      translate: { opcode: "translate_getTranslate", next: null, parent: "say", inputs: { WORDS: [1, [10, "hello"]], LANGUAGE: [1, "languageMenu"] }, fields: {}, shadow: false, topLevel: false },
      languageMenu: { opcode: "translate_menu_languages", next: null, parent: "translate", inputs: {}, fields: { languages: ["de", null] }, shadow: true, topLevel: false },
      video: { opcode: "videoSensing_videoToggle", next: "loud", parent: "say", inputs: { VIDEO_STATE: [1, "videoMenu"] }, fields: {}, shadow: false, topLevel: false },
      videoMenu: { opcode: "videoSensing_menu_VIDEO_STATE", next: null, parent: "video", inputs: {}, fields: { VIDEO_STATE: ["on", null] }, shadow: true, topLevel: false },
      loud: { opcode: "data_setvariableto", next: "done", parent: "video", inputs: { VALUE: [3, "loudness", [10, "0"]] }, fields: { VARIABLE: ["score", "var-score"] }, shadow: false, topLevel: false },
      loudness: { opcode: "sensing_loudness", next: null, parent: "loud", inputs: {}, fields: {}, shadow: false, topLevel: false },
      done: { opcode: "motion_changeyby", next: null, parent: "loud", inputs: { DY: [1, [4, "25"]] }, fields: {}, shadow: false, topLevel: false },
    };
    const fixture = project({ blocks, extensions: ["pen", "music", "text2speech", "translate", "videoSensing"] });
    container.innerHTML = widgetMarkup({ project: fixture.dataUrl });
    const widget = container.firstElementChild as any;
    const editorOf = () => widget.shadowRoot?.querySelector("#project");
    await until(() => editorOf() && editorOf().status !== "loading", "the project to load");
    assert.equal(editorOf().status, "ready", `${editorOf().error} ${logged.slice(-4).join(" | ")}`);
    await until(() => editorOf().workspace, "the workspace");
    const editor = editorOf();
    const box = editor.runtime.vm.runtime.targets.find((target: any) => target.getName?.() === "Box");
    (editor.shadowRoot.querySelector("#flag") as HTMLElement).click();
    await until(() => box.y === 25, "the script to run to its end");
    assert.equal(Math.round(box.x), 40);
    // The extensions that need a server or the camera say so.
    const notes = [...editor.shadowRoot.querySelectorAll(".notice")].map((note: Element) => note.textContent).join(" ");
    for (const name of ["Text to Speech", "Translate", "Video Sensing"]) assert.include(notes, name);
    const score = editor.runtime.vm.runtime.getTargetForStage().variables["var-score"].value;
    assert.equal(score, -1, "loudness without a microphone");
    await wait(1000);
    assert.deepEqual(requests, [], "requests");
    assert.equal(networkEntries().length, entriesBefore, `resource requests: ${networkEntries().join(", ")}`);
    // The one string that is compiled: scratch-storage's prebuilt bundle contains webpack 4's global shim, which
    // tries `new Function("return this")` because `this` is undefined in a module. The policy refuses it, the
    // shim catches the error and uses `window`; nothing else is compiled from strings.
    const shim = (entry: string) => entry.startsWith("return this") && entry.includes("webpack/buildin/global.js");
    assert.isTrue(compiled.every(shim), `code compiled from strings: ${[...new Set(compiled)].join(" || ")}`);
    const unexpected = violations.filter((violation) => !(violation.startsWith("script-src eval") && violation.includes("return this")));
    assert.deepEqual(unexpected, [], `content security policy violations: ${[...new Set(unexpected)].join(" || ")}; data fetches: ${[...new Set(dataFetches)].join(" || ")}`);
  });
});

mocha.run();
