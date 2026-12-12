/**
 * Small Scratch 3 projects for the tests, written as `.sb3` files in the test itself, so that their costumes and
 * sounds are known byte by byte.
 */
import { asset, toProjectDataURL, writeArchive } from "../src/scratch/sb3";
import { META, backdropSvg, spriteTarget, stageTarget } from "../src/scratch/default-project";

/** A short WAV file: a quiet tone, 16-bit mono. */
export function wav(samples = 1600, rate = 8000): Uint8Array {
  const bytes = new Uint8Array(44 + samples * 2);
  const view = new DataView(bytes.buffer);
  const text = (offset: number, value: string) => [...value].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + samples * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples * 2, true);
  for (let index = 0; index < samples; index++) view.setInt16(44 + index * 2, Math.round(Math.sin(index / 4) * 3000), true);
  return bytes;
}

/** A 4×4 PNG of one colour, written without a canvas: stored zlib blocks and CRCs. */
export function png(): Uint8Array {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (bytes: Uint8Array) => {
    let c = 0xffffffff;
    for (const byte of bytes) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.length);
    const view = new DataView(out.buffer);
    view.setUint32(0, data.length);
    out.set([...type].map((char) => char.charCodeAt(0)), 4);
    out.set(data, 8);
    view.setUint32(8 + data.length, crc(out.subarray(4, 8 + data.length)));
    return out;
  };
  const width = 4;
  const height = 4;
  const header = new Uint8Array(13);
  const headerView = new DataView(header.buffer);
  headerView.setUint32(0, width);
  headerView.setUint32(4, height);
  header.set([8, 6, 0, 0, 0], 8);
  const raw = new Uint8Array(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 4)] = 0;
    for (let x = 0; x < width; x++) raw.set([20, 120, 220, 255], y * (1 + width * 4) + 1 + x * 4);
  }
  let a = 1;
  let b = 0;
  for (const byte of raw) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  const zlib = new Uint8Array(2 + 5 + raw.length + 4);
  zlib.set([0x78, 0x01, 0x01, raw.length & 0xff, raw.length >> 8, ~raw.length & 0xff, (~raw.length >> 8) & 0xff], 0);
  zlib.set(raw, 7);
  new DataView(zlib.buffer).setUint32(7 + raw.length, ((b << 16) | a) >>> 0);
  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const parts = [signature, chunk("IHDR", header), chunk("IDAT", zlib), chunk("IEND", new Uint8Array())];
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export const BOX_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><rect width="40" height="40" fill="#f80"/></svg>`;

export interface Fixture {
  bytes: Uint8Array;
  dataUrl: string;
  json: { targets: Record<string, any>[]; extensions: string[] };
  files: Record<string, Uint8Array>;
}

/**
 * A project with a white backdrop and the sprite "Box": an SVG and a PNG costume, a WAV sound, and the given
 * scripts (by default: when the green flag is clicked, change x by 50).
 */
export function project(options: { blocks?: Record<string, object>; extensions?: string[]; stageBlocks?: Record<string, object> } = {}): Fixture {
  const backdrop = asset(backdropSvg("#ffffff"), "svg");
  const box = asset(BOX_SVG, "svg");
  const picture = asset(png(), "png");
  const beep = asset(wav(), "wav");
  const blocks = options.blocks ?? {
    hat: { opcode: "event_whenflagclicked", next: "move", parent: null, inputs: {}, fields: {}, shadow: false, topLevel: true, x: 40, y: 40 },
    move: { opcode: "motion_changexby", next: null, parent: "hat", inputs: { DX: [1, [4, "50"]] }, fields: {}, shadow: false, topLevel: false },
  };
  const json = {
    targets: [
      stageTarget([{ name: "white", dataFormat: "svg", assetId: backdrop.assetId, md5ext: backdrop.md5ext, rotationCenterX: 240, rotationCenterY: 180 }],
        { blocks: options.stageBlocks ?? {}, variables: { "var-score": ["score", 0] } }),
      spriteTarget("Box", [
        { name: "box", dataFormat: "svg", assetId: box.assetId, md5ext: box.md5ext, rotationCenterX: 20, rotationCenterY: 20 },
        { name: "picture", dataFormat: "png", bitmapResolution: 2, assetId: picture.assetId, md5ext: picture.md5ext, rotationCenterX: 4, rotationCenterY: 4 },
      ], [
        { name: "beep", assetId: beep.assetId, dataFormat: "wav", format: "", rate: 8000, sampleCount: 1600, md5ext: beep.md5ext },
      ], { blocks }),
    ],
    monitors: [],
    extensions: options.extensions ?? [],
    meta: META,
  };
  const files = {
    [backdrop.md5ext]: backdrop.data,
    [box.md5ext]: box.data,
    [picture.md5ext]: picture.data,
    [beep.md5ext]: beep.data,
  };
  const bytes = writeArchive([{ name: "project.json", data: JSON.stringify(json) }, ...Object.entries(files).map(([name, data]) => ({ name, data }))]);
  return { bytes, dataUrl: toProjectDataURL(bytes), json: json as Fixture["json"], files };
}

/** Markup of a widget with the given data block. */
export function widgetMarkup(data: object | null, attributes = ""): string {
  const block = data ? `<script type="application/json" slot="data">${JSON.stringify(data)}</script>` : "";
  return `<webwriter-block-based-code${attributes ? ` ${attributes}` : ""}>${block}</webwriter-block-based-code>`;
}
