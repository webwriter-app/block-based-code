/**
 * Scratch 3 project files without network access: a `.sb3` file is a ZIP archive with `project.json` and the
 * costume and sound files. The widget reads the archive itself, so that a project never goes through
 * `fetch()`, and writes small archives for converted programs and tests.
 */

/** The media type that Scratch uses for `.sb3` files. */
export const SB3_MEDIA_TYPE = "application/x.scratch.sb3";

/** The largest project file the widget loads: about 10 MB, so that a whole `.sb3` of up to 9 MB fits. */
export const MAX_PROJECT_BYTES = 10 * 1024 * 1024;

/** Why a project could not be read. `reason` selects the message the widget shows. */
export class ProjectError extends Error {
  constructor(
    public readonly reason: "format" | "size" | "version" | "archive" | "json" | "structure",
    detail?: string,
  ) {
    super(detail ? `${reason}: ${detail}` : reason);
    this.name = "ProjectError";
  }
}

/** A file of an archive as the central directory lists it. */
interface ArchiveEntry {
  name: string;
  method: number;
  compressedSize: number;
  size: number;
  offset: number;
}

/** A file of an archive, in the shape of the JSZip objects that scratch-vm's asset loader asks for. */
export interface ArchiveFile {
  name: string;
  async(type: "uint8array" | "arraybuffer" | "string"): Promise<Uint8Array | ArrayBuffer | string>;
}

/** The part of JSZip's interface that `deserializeProject()` of scratch-vm uses. */
export interface ArchiveAdapter {
  file(name: string): ArchiveFile | null;
  file(name: RegExp): ArchiveFile[];
}

const LOCAL_HEADER = 0x04034b50;
const CENTRAL_HEADER = 0x02014b50;
const END_OF_CENTRAL_DIRECTORY = 0x06054b50;

/** A read-only ZIP archive in memory. Supports stored and deflated files, as Scratch and common tools write them. */
export class ProjectArchive {
  private readonly cache = new Map<string, Promise<Uint8Array>>();

  private constructor(private readonly bytes: Uint8Array, private readonly entries: Map<string, ArchiveEntry>) {}

  /** Whether the bytes start like a ZIP archive. */
  static isArchive(bytes: Uint8Array): boolean {
    return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  }

  /** Reads the central directory. Throws a ProjectError for anything that is not a readable ZIP archive. */
  static read(bytes: Uint8Array): ProjectArchive {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let end = -1;
    // The end record is at least 22 bytes long and followed by a comment of at most 65535 bytes.
    for (let index = bytes.length - 22; index >= Math.max(0, bytes.length - 22 - 65535); index--) {
      if (view.getUint32(index, true) === END_OF_CENTRAL_DIRECTORY) {
        end = index;
        break;
      }
    }
    if (end < 0) throw new ProjectError("archive", "no end of central directory");
    const count = view.getUint16(end + 10, true);
    let offset = view.getUint32(end + 16, true);
    const entries = new Map<string, ArchiveEntry>();
    const decoder = new TextDecoder();
    let expandedBytes = 0;
    for (let index = 0; index < count; index++) {
      if (offset + 46 > bytes.length || view.getUint32(offset, true) !== CENTRAL_HEADER) {
        throw new ProjectError("archive", "broken central directory");
      }
      const method = view.getUint16(offset + 10, true);
      const compressedSize = view.getUint32(offset + 20, true);
      const size = view.getUint32(offset + 24, true);
      const nameLength = view.getUint16(offset + 28, true);
      const extraLength = view.getUint16(offset + 30, true);
      const commentLength = view.getUint16(offset + 32, true);
      const localOffset = view.getUint32(offset + 42, true);
      const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
      if (compressedSize === 0xffffffff || size === 0xffffffff || localOffset === 0xffffffff) {
        throw new ProjectError("archive", "ZIP64 archives are not supported");
      }
      // Count all entries together, even though the VM reads most assets on demand.
      expandedBytes += size;
      if (expandedBytes > 64 * 1024 * 1024) throw new ProjectError("archive", "expanded project exceeds 64 MiB");
      if (!name.endsWith("/")) entries.set(name, { name, method, compressedSize, size, offset: localOffset });
      offset += 46 + nameLength + extraLength + commentLength;
    }
    return new ProjectArchive(bytes, entries);
  }

  /** The names of the files in the archive. */
  get names(): string[] {
    return [...this.entries.keys()];
  }

  /** The name of a file, also when a tool put the project into one folder of the archive. */
  find(name: string): string | undefined {
    if (this.entries.has(name)) return name;
    return this.names.find((candidate) => candidate.split("/").length === 2 && candidate.endsWith(`/${name}`));
  }

  /** The bytes of a file. */
  bytesOf(name: string): Promise<Uint8Array> {
    let bytes = this.cache.get(name);
    if (!bytes) {
      bytes = this.extract(name);
      this.cache.set(name, bytes);
    }
    return bytes;
  }

  /** The text of a file, decoded as UTF-8. */
  async textOf(name: string): Promise<string> {
    return new TextDecoder().decode(await this.bytesOf(name));
  }

  /** The archive in the shape that `deserializeProject()` of scratch-vm expects from JSZip. */
  adapter(): ArchiveAdapter {
    const wrap = (name: string): ArchiveFile => ({
      name,
      async: async (type) => {
        const bytes = await this.bytesOf(name);
        if (type === "string") return new TextDecoder().decode(bytes);
        if (type === "arraybuffer") return bytes.slice().buffer;
        return bytes;
      },
    });
    const file = (name: string | RegExp): ArchiveFile | null | ArchiveFile[] => {
      if (typeof name === "string") return this.entries.has(name) ? wrap(name) : null;
      return this.names.filter((candidate) => name.test(candidate)).map(wrap);
    };
    return { file: file as ArchiveAdapter["file"] };
  }

  private async extract(name: string): Promise<Uint8Array> {
    const entry = this.entries.get(name);
    if (!entry) throw new ProjectError("archive", `missing ${name}`);
    const view = new DataView(this.bytes.buffer, this.bytes.byteOffset, this.bytes.byteLength);
    if (entry.offset + 30 > this.bytes.length || view.getUint32(entry.offset, true) !== LOCAL_HEADER) {
      throw new ProjectError("archive", `broken entry ${name}`);
    }
    const start = entry.offset + 30 + view.getUint16(entry.offset + 26, true) + view.getUint16(entry.offset + 28, true);
    const data = this.bytes.subarray(start, start + entry.compressedSize);
    if (data.length !== entry.compressedSize) throw new ProjectError("archive", `truncated entry ${name}`);
    let result: Uint8Array;
    if (entry.method === 0) result = data;
    else if (entry.method === 8) result = await inflateRaw(data, entry.size);
    else throw new ProjectError("archive", `unsupported compression ${entry.method} for ${name}`);
    if (result.length !== entry.size) throw new ProjectError("archive", `wrong size of ${name}`);
    return result;
  }
}

/** Inflates raw DEFLATE data with the browser's own decompressor. */
async function inflateRaw(data: Uint8Array, size: number): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader();
  const result = new Uint8Array(size);
  let offset = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return result.subarray(0, offset);
      if (value.byteLength > size - offset) {
        await reader.cancel();
        throw new ProjectError("archive", "entry exceeds its declared size");
      }
      result.set(value, offset);
      offset += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
}

let crcTable: Uint32Array | undefined;

/** The CRC-32 checksum that ZIP archives store for each file. */
export function crc32(bytes: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.length; index++) crc = crcTable[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Writes an uncompressed ZIP archive. The widget uses it for converted programs and test projects; scratch-vm writes saved projects. */
export function writeArchive(files: { name: string; data: Uint8Array | string }[]): Uint8Array {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const file of files) {
    const name = encoder.encode(file.name);
    const data = typeof file.data === "string" ? encoder.encode(file.data) : file.data;
    const crc = crc32(data);
    const local = new Uint8Array(30 + name.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, LOCAL_HEADER, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, name.length, true);
    local.set(name, 30);
    const record = new Uint8Array(46 + name.length);
    const cv = new DataView(record.buffer);
    cv.setUint32(0, CENTRAL_HEADER, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    record.set(name, 46);
    parts.push(local, data);
    central.push(record);
    offset += local.length + data.length;
  }
  const centralSize = central.reduce((sum, record) => sum + record.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, END_OF_CENTRAL_DIRECTORY, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  const result = new Uint8Array(offset + centralSize + end.length);
  let position = 0;
  for (const part of [...parts, ...central, end]) {
    result.set(part, position);
    position += part.length;
  }
  return result;
}

/** Decodes base64 text. */
export function fromBase64(text: string): Uint8Array {
  const native = (Uint8Array as unknown as { fromBase64?: (text: string) => Uint8Array }).fromBase64;
  if (native) return native(text.replace(/\s+/g, ""));
  const binary = atob(text.replace(/\s+/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

/** Encodes bytes as base64 text. */
export function toBase64(bytes: Uint8Array): string {
  const native = (bytes as unknown as { toBase64?: () => string }).toBase64;
  if (native) return native.call(bytes);
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
}

/** A project file as a data URL for the data block. */
export function toProjectDataURL(bytes: Uint8Array): string {
  return `data:${SB3_MEDIA_TYPE};base64,${toBase64(bytes)}`;
}

/** The bytes and media type of a data URL. Decoded here, so that no request is made. */
export function parseDataURL(text: string): { type: string; bytes: Uint8Array } {
  const match = /^data:([^,]*?)(;base64)?,(.*)$/s.exec(text.trim());
  if (!match) throw new ProjectError("format", "not a data URL");
  const [, type, base64, payload] = match;
  // A base64 payload is about 4/3 of the file; check before decoding a huge text.
  if ((base64 ? payload.length * 0.75 : payload.length) > MAX_PROJECT_BYTES * 1.01) throw new ProjectError("size");
  try {
    const bytes = base64 ? fromBase64(payload) : new TextEncoder().encode(decodeURIComponent(payload));
    return { type: type.split(";")[0].trim().toLowerCase(), bytes };
  } catch {
    throw new ProjectError("format", "the data URL cannot be decoded");
  }
}

/** A project as `project.json` and, for a `.sb3` file, the archive with its costumes and sounds. */
export interface ProjectSource {
  json: ScratchProjectJson;
  archive: ProjectArchive | null;
}

/** The parts of `project.json` that the widget reads itself. */
export interface ScratchProjectJson {
  targets: {
    isStage?: boolean;
    name?: string;
    blocks?: Record<string, unknown>;
    costumes?: { assetId?: string; md5ext?: string; dataFormat?: string; name?: string }[];
    sounds?: { assetId?: string; md5ext?: string; dataFormat?: string; name?: string }[];
    [key: string]: unknown;
  }[];
  monitors?: unknown[];
  extensions?: string[];
  meta?: { semver?: string; [key: string]: unknown };
  [key: string]: unknown;
}

/** Reads a project from bytes: a `.sb3` archive or the text of `project.json`. */
export async function readProjectBytes(bytes: Uint8Array): Promise<ProjectSource> {
  if (bytes.length > MAX_PROJECT_BYTES) throw new ProjectError("size");
  if (ProjectArchive.isArchive(bytes)) {
    const archive = ProjectArchive.read(bytes);
    const name = archive.find("project.json");
    if (!name) {
      throw new ProjectError(archive.find("project.sb3") || archive.names.some((n) => /\.sprite3?$/.test(n)) ? "structure" : "version", "no project.json");
    }
    return { json: checkProjectJson(parseJson(await archive.textOf(name))), archive };
  }
  return { json: checkProjectJson(parseJson(new TextDecoder().decode(bytes))), archive: null };
}

/**
 * Reads the `project` value of the data block: a data URL of a `.sb3` file or of `project.json`, or the
 * object of `project.json` itself. Throws a ProjectError the widget turns into a notice.
 */
export async function readProjectValue(value: unknown): Promise<ProjectSource> {
  if (typeof value === "string") {
    const { bytes } = parseDataURL(value);
    return readProjectBytes(bytes);
  }
  if (value && typeof value === "object") return { json: checkProjectJson(value), archive: null };
  throw new ProjectError("format", "the project is neither a data URL nor an object");
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new ProjectError("json");
  }
}

/** Checks the structure that scratch-vm relies on, in place of scratch-parser's schema check. */
export function checkProjectJson(value: unknown): ScratchProjectJson {
  const project = value as ScratchProjectJson & { objName?: unknown; info?: unknown };
  if (!project || typeof project !== "object") throw new ProjectError("structure");
  // Scratch 2 projects have a stage object with children instead of a list of targets.
  if (!Array.isArray(project.targets)) {
    throw new ProjectError(project.objName !== undefined || project.info !== undefined ? "version" : "structure");
  }
  if (project.meta?.semver && !String(project.meta.semver).startsWith("3.")) throw new ProjectError("version");
  if (project.targets.length === 0 || project.targets.filter((target) => target?.isStage).length !== 1) {
    throw new ProjectError("structure", "a project needs exactly one stage");
  }
  for (const target of project.targets) {
    if (!target || typeof target !== "object" || typeof target.name !== "string") throw new ProjectError("structure", "a target without a name");
    if (target.blocks !== undefined && (typeof target.blocks !== "object" || target.blocks === null)) throw new ProjectError("structure", `blocks of ${target.name}`);
    if (!Array.isArray(target.costumes) || target.costumes.length === 0) throw new ProjectError("structure", `${target.name} has no costume`);
    for (const asset of [...target.costumes, ...(Array.isArray(target.sounds) ? target.sounds : [])]) {
      if (!asset || typeof asset !== "object" || typeof asset.assetId !== "string" || typeof asset.dataFormat !== "string") {
        throw new ProjectError("structure", `an asset of ${target.name}`);
      }
    }
  }
  return project;
}

/** The names of the asset files a project uses that its archive does not contain. */
export function missingAssets(source: ProjectSource): string[] {
  const missing: string[] = [];
  for (const target of source.json.targets) {
    for (const asset of [...(target.costumes ?? []), ...(target.sounds ?? [])]) {
      const name = asset.md5ext ?? `${asset.assetId}.${asset.dataFormat}`;
      if (!source.archive?.find(name)) missing.push(name);
    }
  }
  return missing;
}

const MD5_SHIFTS = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
const MD5_TABLE = Array.from({ length: 64 }, (_, index) => Math.floor(Math.abs(Math.sin(index + 1)) * 2 ** 32) >>> 0);

/** The MD5 hash of the bytes, as lowercase hex: Scratch names each costume and sound file by it. */
export function md5(bytes: Uint8Array): string {
  const length = bytes.length;
  const padded = new Uint8Array(((length + 8) >>> 6) * 64 + 64);
  padded.set(bytes);
  padded[length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, (length * 8) >>> 0, true);
  view.setUint32(padded.length - 4, Math.floor(length / 0x20000000), true);
  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;
  const words = new Uint32Array(16);
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let index = 0; index < 16; index++) words[index] = view.getUint32(offset + index * 4, true);
    let a = a0;
    let b = b0;
    let c = c0;
    let d = d0;
    for (let index = 0; index < 64; index++) {
      let f: number;
      let g: number;
      if (index < 16) {
        f = (b & c) | (~b & d);
        g = index;
      } else if (index < 32) {
        f = (d & b) | (~d & c);
        g = (5 * index + 1) % 16;
      } else if (index < 48) {
        f = b ^ c ^ d;
        g = (3 * index + 5) % 16;
      } else {
        f = c ^ (b | ~d);
        g = (7 * index) % 16;
      }
      const shift = MD5_SHIFTS[(index >>> 4) * 4 + (index % 4)];
      const sum = (a + f + MD5_TABLE[index] + words[g]) >>> 0;
      a = d;
      d = c;
      c = b;
      b = (b + ((sum << shift) | (sum >>> (32 - shift)))) >>> 0;
    }
    a0 = (a0 + a) >>> 0;
    b0 = (b0 + b) >>> 0;
    c0 = (c0 + c) >>> 0;
    d0 = (d0 + d) >>> 0;
  }
  return [a0, b0, c0, d0]
    .map((word) => [0, 8, 16, 24].map((shift) => ((word >>> shift) & 0xff).toString(16).padStart(2, "0")).join(""))
    .join("");
}

/** A costume or sound file for a project archive, named by its MD5 hash as Scratch names them. */
export function asset(data: Uint8Array | string, dataFormat: string): { assetId: string; md5ext: string; dataFormat: string; data: Uint8Array } {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  const assetId = md5(bytes);
  return { assetId, md5ext: `${assetId}.${dataFormat}`, dataFormat, data: bytes };
}
