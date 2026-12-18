/// <reference types="mocha" />
import "mocha/mocha.js";
import { assert } from "chai";
import { getMochaConfig } from "@webwriter/build/test";
import "../src/widgets/webwriter-block-based-code";
import dvd from "../snippets/dvd.html";
import { wait } from "./helpers";
import { logged, untilLogged as until } from "./scratch-console";
import { project, widgetMarkup } from "./scratch-fixtures";
import { ProjectArchive, md5, parseDataURL, readProjectBytes, writeArchive } from "../src/scratch/sb3";
import { convertLegacyProgram, convertUsableBlocks } from "../src/scratch/legacy";
import { stripExternalReferences } from "../src/scratch/runtime";

mocha.setup(getMochaConfig());

const mounts: HTMLElement[] = [];

/** A widget with the given markup in a 1000px wide container. */
function mount(markup: string, width = 1000): any {
  const container = document.createElement("div");
  container.style.width = `${width}px`;
  document.body.append(container);
  container.innerHTML = markup;
  mounts.push(container);
  return container.firstElementChild;
}

const editorOf = (widget: any): any => widget.shadowRoot?.querySelector("#project");
const dataOf = (widget: any): any => JSON.parse(widget.querySelector(':scope > script[slot="data"]').textContent);
const blockText = (widget: any): string => widget.querySelector(':scope > script[slot="data"]').textContent;

async function ready(widget: any): Promise<any> {
  await until(() => editorOf(widget)?.runtime && editorOf(widget).status === "ready" && editorOf(widget).workspace, "the Scratch project to load");
  return editorOf(widget);
}

const sprite = (editor: any, name = "Box") => editor.runtime.vm.runtime.targets.find((target: any) => target.isOriginal && target.getName() === name);
const flyoutTypes = (editor: any): string[] => editor.workspace.getFlyout().getWorkspace().getTopBlocks(false).map((block: any) => block.type);

describe("<webwriter-block-based-code> with Scratch 3 projects", function () {
  this.timeout(60000);

  afterEach(function () {
    for (const container of mounts.splice(0)) container.remove();
  });

  it("checks sprite, costume and sound limits before reading any file", async function () {
    const editor = await ready(mount(widgetMarkup({ project: project().dataUrl })));
    const notices: string[] = [];
    editor.openDialog = ({ message }: { message: string }) => notices.push(message);
    let reads = 0;
    const tooBig = (name: string, limit: number) => {
      const file = new File([], name);
      Object.defineProperty(file, "size", { value: limit * 1024 * 1024 + 1 });
      file.arrayBuffer = async () => { reads++; return new ArrayBuffer(0); };
      return file;
    };
    await editor.uploadSprite(tooBig("Box.sprite3", 10));
    await editor.uploadCostumes([tooBig("Box.png", 8)]);
    await editor.uploadSounds([tooBig("Box.wav", 8)]);
    assert.equal(reads, 0);
    assert.lengthOf(notices, 3);
    for (const [index, notice] of notices.entries()) assert.include(notice, index ? "8 MiB" : "10 MiB");
  });

  it("checks the combined expanded size of project entries before loading them", function () {
    const bytes = writeArchive([{ name: "sprite.json", data: "{}" }, { name: "a.png", data: "" }]);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const directory = view.getUint32(bytes.length - 6, true);
    const limit = 64 * 1024 * 1024;
    view.setUint32(directory + 24, limit, true);
    assert.deepEqual(ProjectArchive.read(bytes).names, ["sprite.json", "a.png"]);
    view.setUint32(directory + 46 + "sprite.json".length + 24, 1, true);
    assert.throws(() => ProjectArchive.read(bytes), /64 MiB/);
  });

  it("reads a deflated entry only within the size recorded in the directory", async function () {
    const text = "Box".repeat(30000);
    const compressed = new Blob([text]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    const data = new Uint8Array(await new Response(compressed).arrayBuffer());
    const bytes = writeArchive([{ name: "sprite.json", data }]);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const directory = view.getUint32(bytes.length - 6, true);
    view.setUint16(8, 8, true);
    view.setUint16(directory + 10, 8, true);
    view.setUint32(22, text.length, true);
    view.setUint32(directory + 24, text.length, true);
    assert.equal(await ProjectArchive.read(bytes).textOf("sprite.json"), text);
    view.setUint32(directory + 24, text.length - 1, true);
    const error = await ProjectArchive.read(bytes).textOf("sprite.json").catch((reason) => reason);
    assert.instanceOf(error, Error);
    assert.match(error.message, /declared size/);
  });

  it("imports an SVG costume and declines invalid or excessively large images", async function () {
    const editor = await ready(mount(widgetMarkup({ project: project().dataUrl })));
    const notices: string[] = [];
    editor.openDialog = ({ message }: { message: string }) => notices.push(message);
    const imported: string[] = [];
    editor.runtime.vm.addCostume = async (_id: string, asset: { dataFormat: string }) => imported.push(asset.dataFormat);
    const svg = (side: number) => new File([
      `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}"><rect width="1" height="1"/></svg>`,
    ], "costume.svg", { type: "image/svg+xml" });
    await editor.uploadCostumes([svg(24), svg(5000), new File(["invalid"], "bad.png", { type: "image/png" })]);
    assert.deepEqual(imported, ["svg"]);
    assert.lengthOf(notices, 2);
  });

  it("imports an .sb3 with its costumes and sounds from the file, without rewriting the data block", async function () {
    const fixture = project();
    const widget = mount(widgetMarkup({ project: fixture.dataUrl }));
    const editor = await ready(widget);
    assert.equal(widget.mode, "scratch");
    const box = sprite(editor);
    assert.isOk(box, "the sprite Box");
    const costumes = box.getCostumes();
    assert.deepEqual(costumes.map((costume: any) => costume.name), ["box", "picture"]);
    for (const costume of costumes) {
      const file = fixture.files[`${costume.assetId}.${costume.dataFormat}`];
      assert.isOk(file, `${costume.name} has the hash of a file in the project`);
      assert.equal(md5(costume.asset.data), md5(file), `${costume.name} holds the file's bytes`);
    }
    const [sound] = box.getSounds();
    assert.equal(sound.name, "beep");
    assert.equal(md5(sound.asset.data), md5(fixture.files[`${sound.assetId}.wav`]), "the sound holds the file's bytes");
    await until(() => sound.soundId && sound.sampleCount > 0, "the sound to be decoded");
    const stage = editor.runtime.vm.runtime.getTargetForStage();
    assert.equal(stage.getCostumes()[0].name, "white");
    // The scripts of the sprite are in the workspace, and the toolbox is there.
    assert.equal(editor.runtime.vm.editingTarget.getName(), "Box");
    await until(() => editor.workspace.getAllBlocks(false).some((block: any) => block.type === "event_whenflagclicked"), "the script in the workspace");
    assert.isOk(editor.workspace.getToolbox(), "the toolbox");
    await until(() => flyoutTypes(editor).length > 50, "the blocks of the toolbox");
    // Blockly's styles live in the widget, not in the page.
    assert.isOk(editor.shadowRoot.querySelector("style[data-scratch-blocks]"), "the workspace styles");
    assert.isNull(document.head.querySelector("style#blockly-common-style"), "Blockly styles in the page head");
    await wait(2500);
    assert.equal(dataOf(widget).project, fixture.dataUrl, "loading rewrote the data block");
  });

  it("runs a project: on the green flag the sprite moves, and the running signal follows", async function () {
    const fixture = project({
      blocks: {
        hat: { opcode: "event_whenflagclicked", next: "move", parent: null, inputs: {}, fields: {}, shadow: false, topLevel: true, x: 0, y: 0 },
        move: { opcode: "motion_changexby", next: "pause", parent: "hat", inputs: { DX: [1, [4, "50"]] }, fields: {}, shadow: false, topLevel: false },
        pause: { opcode: "control_wait", next: "down", parent: "move", inputs: { DURATION: [1, [5, "0.5"]] }, fields: {}, shadow: false, topLevel: false },
        down: { opcode: "motion_changeyby", next: null, parent: "pause", inputs: { DY: [1, [4, "-20"]] }, fields: {}, shadow: false, topLevel: false },
      },
    });
    const widget = mount(widgetMarkup({ project: fixture.dataUrl }));
    const editor = await ready(widget);
    const box = sprite(editor);
    assert.deepEqual([box.x, box.y], [0, 0]);
    const states: boolean[] = [];
    editor.addEventListener("runningchange", (event: CustomEvent<boolean>) => states.push(event.detail));
    (editor.shadowRoot.querySelector("#flag") as HTMLElement).click();
    await until(() => box.x === 50, "the sprite to move right");
    assert.isTrue(widget.signals.running.signal.get(), "running while the script waits");
    await until(() => box.y === -20 && !widget.signals.running.signal.get(), "the script to end");
    assert.deepEqual(states, [true, false]);
    assert.equal(widget.signals.code.signal.get(), "", "no code signal for Scratch projects");
    // The renderer draws the sprite where the VM put it.
    const bounds = editor.runtime.renderer.getBounds(box.drawableID);
    assert.approximately((bounds.left + bounds.right) / 2, 50, 1);
  });

  it("exports the project as .sb3 that imports again with the same content (round trip)", async function () {
    const fixture = project();
    const widget = mount(widgetMarkup({ project: fixture.dataUrl, usableBlocks: ["event_whenflagclicked", "motion_changexby"] }));
    const editor = await ready(widget);
    sprite(editor).setXY(30, -10);
    const file: File = await widget.exportProject();
    assert.equal(file.type, "application/x.scratch.sb3");
    assert.equal(file.name, "project.sb3");
    const bytes = new Uint8Array(await file.arrayBuffer());
    assert.isTrue(ProjectArchive.isArchive(bytes));
    const exported = await readProjectBytes(bytes);
    const original = fixture.json;
    assert.deepEqual(exported.json.targets.map((target: any) => target.name), original.targets.map((target) => target.name));
    const exportedBox = exported.json.targets[1] as any;
    assert.deepEqual(exportedBox.costumes.map((costume: any) => costume.assetId), original.targets[1].costumes.map((costume: any) => costume.assetId));
    assert.deepEqual(exportedBox.sounds.map((sound: any) => sound.assetId), original.targets[1].sounds.map((sound: any) => sound.assetId));
    assert.deepEqual(Object.values(exportedBox.blocks).map((block: any) => block.opcode).sort(), ["event_whenflagclicked", "motion_changexby"]);
    assert.deepEqual([exportedBox.x, exportedBox.y], [30, -10]);
    for (const item of [...exportedBox.costumes, ...exportedBox.sounds]) {
      assert.equal(md5(await exported.archive!.bytesOf(exported.archive!.find(item.md5ext)!)), item.assetId, `${item.name} in the archive`);
    }
    // The export imports into another widget; the toolbox selection of that widget stays.
    const other = mount(widgetMarkup({ project: project({ blocks: {} }).dataUrl, usableBlocks: ["motion_movesteps"] }));
    await ready(other);
    const apply = await other.loadProject([file]);
    apply();
    await until(() => sprite(editorOf(other))?.x === 30 && editorOf(other).status === "ready", "the imported project");
    assert.deepEqual(dataOf(other).usableBlocks, ["motion_movesteps"]);
    assert.isTrue(dataOf(other).project.startsWith("data:application/x.scratch.sb3;base64,"));
    // The JSON export holds the data block's content.
    const json = JSON.parse(await (await widget.exportJson()).text());
    assert.deepEqual(json.usableBlocks, ["event_whenflagclicked", "motion_changexby"]);
    assert.equal((await readProjectBytes(parseDataURL(json.project).bytes)).json.targets.length, 2);
    // Files that are not Scratch 3 projects are refused.
    let message = "";
    try { await other.loadProject([new File(["hello"], "x.sb3")]); } catch (error) { message = (error as Error).message; }
    assert.isAbove(message.length, 0, "a text file was accepted as a project");
  });

  it("ignores delayed workspace events between projects and records the first edit on load", async function () {
    const widget = mount(widgetMarkup({ project: project({ blocks: {} }).dataUrl }));
    const editor = await ready(widget);
    const vm = editor.runtime.vm;
    const initial = dataOf(widget).project;
    await wait(0);
    editor.addEventListener("projectload", () => vm.renameSprite(sprite(editor).id, "Crate"), { once: true });
    editor.source = await readProjectBytes(project().bytes);
    await editor.updateComplete;
    assert.isNotOk(vm.runtime.getTargetForStage(), "the previous stage has been cleared");
    editor.workspace.fireChangeListener({ type: "var_create", varId: "old", varName: "old", varType: "" });
    await ready(widget);
    assert.notProperty(vm.runtime.getTargetForStage().variables, "old");
    await editor.flush();
    await until(() => dataOf(widget).project !== initial, "the first edit to be saved");
    const saved = await readProjectBytes(parseDataURL(dataOf(widget).project).bytes);
    assert.equal(saved.json.targets[1].name, "Crate");
  });

  it("discards a project load that finishes after the editor disconnects", async function () {
    const widget = mount(widgetMarkup({ project: project().dataUrl }));
    const editor = await ready(widget);
    const events: string[] = [];
    editor.addEventListener("projectload", () => events.push("load"));
    editor.addEventListener("projecterror", () => events.push("error"));
    const pending = editor.load(await readProjectBytes(project({ blocks: {} }).bytes));
    widget.remove();
    await pending;
    await wait(0);
    assert.isUndefined(editor.runtime);
    assert.deepEqual(events, []);
  });

  it("writes a change of the project into the data block after a pause, without reloading it", async function () {
    const fixture = project();
    const widget = mount(widgetMarkup({ project: fixture.dataUrl }));
    const editor = await ready(widget);
    const vm = editor.runtime.vm;
    vm.renameSprite(sprite(editor).id, "Crate");
    await wait(300);
    assert.equal(dataOf(widget).project, fixture.dataUrl, "written before the pause");
    await until(() => dataOf(widget).project !== fixture.dataUrl, "the change in the data block");
    const written = await readProjectBytes(parseDataURL(dataOf(widget).project).bytes);
    assert.deepEqual(written.json.targets.map((target: any) => target.name), ["Stage", "Crate"]);
    await wait(300);
    assert.equal(editorOf(widget), editor, "the editor was replaced");
    assert.equal(editor.runtime.vm, vm, "writing replaced the VM");
    assert.equal(sprite(editor, "Crate")?.getName(), "Crate", "writing reloaded the project");
  });

  it("a block added in the workspace becomes part of the sprite's scripts and of the data block", async function () {
    const fixture = project({ blocks: {} });
    const widget = mount(widgetMarkup({ project: fixture.dataUrl }));
    const editor = await ready(widget);
    const block = editor.workspace.newBlock("motion_movesteps");
    block.initSvg();
    block.render();
    await until(() => Object.values(sprite(editor).blocks._blocks).some((entry: any) => entry.opcode === "motion_movesteps"), "the block in the VM");
    await until(() => dataOf(widget).project !== fixture.dataUrl, "the change in the data block");
    const written = await readProjectBytes(parseDataURL(dataOf(widget).project).bytes);
    assert.include(Object.values((written.json.targets[1] as any).blocks).map((entry: any) => entry.opcode), "motion_movesteps");
  });

  it("a project that cannot be read shows a notice and leaves the data block as it is", async function () {
    const widget = mount(widgetMarkup({ project: "data:application/x.scratch.sb3;base64,AAAAAAAA", usableBlocks: ["motion_movesteps"] }));
    await until(() => widget.shadowRoot?.querySelector('[role="alert"]'), "the notice");
    assert.isNull(editorOf(widget), "an editor for an unreadable project");
    const text = blockText(widget);
    widget.usableBlocks = ["motion_movesteps", "motion_turnright"];
    await until(() => dataOf(widget).usableBlocks.length === 2, "the toolbox selection");
    assert.equal(dataOf(widget).project, JSON.parse(text).project, "the project was changed");
    // A Scratch 2 project is named as such.
    const sb2 = mount(widgetMarkup({ project: { objName: "Stage", children: [], info: {} } }));
    await until(() => sb2.shadowRoot?.querySelector('[role="alert"]')?.textContent.includes("Scratch 3"), "the version notice");
  });

  it("refuses a project with an extension the widget cannot load, and says which", async function () {
    const fixture = project({ extensions: ["speech2text"] });
    const widget = mount(widgetMarkup({ project: fixture.dataUrl }));
    await until(() => editorOf(widget)?.status === "error", "the refusal");
    assert.include(editorOf(widget).shadowRoot.querySelector(".notice.error").textContent, "speech2text", logged.slice(-3).join(" | "));
    await wait(300);
    assert.equal(dataOf(widget).project, fixture.dataUrl);
  });

  it("without a data block it shows one bunny sprite and writes nothing", async function () {
    const widget = mount("<webwriter-block-based-code></webwriter-block-based-code>");
    const editor = await ready(widget);
    const sprites = editor.runtime.vm.runtime.targets.filter((target: any) => !target.isStage);
    assert.deepEqual(sprites.map((target: any) => target.getName()), ["Bunny"]);
    await wait(500);
    assert.isNull(widget.querySelector("script"), "a data block was written");
  });

  it("read-only locks scripts, sprites, costumes and sounds, but the stage runs", async function () {
    const widget = mount(widgetMarkup({ project: project().dataUrl }, "read-only"));
    const editor = await ready(widget);
    assert.isTrue(editor.workspace.options.readOnly, "the workspace is read-only");
    assert.isNull(editor.workspace.getToolbox(), "a toolbox in read-only mode");
    assert.isNull(editor.shadowRoot.querySelector("sl-tab-group"), "the sprite, costume and sound tabs");
    (editor.shadowRoot.querySelector("#flag") as HTMLElement).click();
    await until(() => sprite(editor).x === 50, "the project to run");
    // The author in WebWriter can still edit.
    widget.setAttribute("contenteditable", "");
    await until(() => editorOf(widget).workspace && !editorOf(widget).workspace.options.readOnly, "editable for the author");
    widget.removeAttribute("contenteditable");
  });

  it("offers only the blocks the teacher chose, and the drawer lists Scratch's blocks", async function () {
    const widget = mount(widgetMarkup({ project: project().dataUrl, usableBlocks: ["event_whenflagclicked", "motion_movesteps", "variables"] }));
    const editor = await ready(widget);
    const allowed = ["event_whenflagclicked", "motion_movesteps", "data_variable", "data_setvariableto", "data_changevariableby", "data_showvariable", "data_hidevariable"];
    await until(() => {
      const types = flyoutTypes(editor);
      return types.includes("data_variable") && types.every((type) => allowed.includes(type));
    }, "a toolbox with only the chosen blocks and the project's variables");
    const types = flyoutTypes(editor);
    assert.include(types, "motion_movesteps");
    assert.include(types, "data_variable", "the variables of the project");
    assert.notInclude(types, "data_addtolist", "list blocks were not offered");
    const options = widget.options.blocks.controls.usableBlocks.options;
    const motion = options.find((option: any) => option.children?.some((child: any) => child.value === "motion_movesteps"));
    assert.isOk(motion, "a Motion branch in the drawer");
    assert.include(motion.children.find((child: any) => child.value === "motion_movesteps").label._, "…");
    assert.includeMembers(widget.availableBlocks, ["pen", "music", "myBlocks", "lists", "control_create_clone_of"]);
    widget.usableBlocks = ["motion_movesteps", "no_such_block"];
    await until(() => JSON.stringify(dataOf(widget).usableBlocks) === JSON.stringify(["motion_movesteps"]), "the filtered selection");
  });

  it("loads the Pen and Music extensions into the toolbox", async function () {
    const widget = mount(widgetMarkup({ project: project({ blocks: {} }).dataUrl }));
    const editor = await ready(widget);
    await editor.loadExtension("pen");
    await editor.loadExtension("music");
    const manager = editor.runtime.vm.extensionManager;
    assert.isTrue(manager.isExtensionLoaded("pen") && manager.isExtensionLoaded("music"), "the extensions in the VM");
    const toolbox: string = editor.buildToolbox();
    assert.include(toolbox, "pen_penDown");
    assert.include(toolbox, "music_playDrumForBeats");
    await until(() => flyoutTypes(editor).includes("pen_penDown") && flyoutTypes(editor).includes("music_playDrumForBeats"), "the extension blocks in the toolbox");
  });

  it("converts a program of the earlier block set into a Scratch project", async function () {
    const widget = mount(dvd);
    await until(() => widget.mode === "legacy" && widget.shadowRoot.querySelector("#editor")?.editorApplication, "the earlier editor");
    const before = dataOf(widget);
    assert.equal(convertLegacyProgram(before.editorState).skipped, 0, "blocks of the snippet without a Scratch counterpart");
    await widget.convertToScratch();
    const editor = await ready(widget);
    await until(() => !("editorState" in dataOf(widget)), "the converted data block");
    const data = dataOf(widget);
    assert.isString(data.project);
    assert.deepEqual(data.usableBlocks, convertUsableBlocks(before.usableBlocks));
    const opcodes = Object.values(sprite(editor, "Bunny").blocks._blocks).map((block: any) => block.opcode);
    assert.include(opcodes, "event_whenflagclicked");
    assert.include(opcodes, "control_forever");
    (editor.shadowRoot.querySelector("#flag") as HTMLElement).click();
    await until(() => widget.signals.running.signal.get(), "the converted program to run");
    editor.runtime.stopAll();
  });

  it("drops references to other hosts from SVG costumes", function () {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><style>@import url(https://example.com/a.css); text { font-family: x; src: url("https://example.com/f.woff") }</style><image href="https://example.com/a.png"/><image xlink:href="data:image/png;base64,AA"/><rect fill="url(#g)"/><use href="#a"/></svg>`;
    const clean = stripExternalReferences(svg);
    assert.notInclude(clean, "example.com");
    assert.include(clean, "data:image/png;base64,AA");
    assert.include(clean, "url(#g)");
    assert.include(clean, 'href="#a"');
  });
});

mocha.run();
