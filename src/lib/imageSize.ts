import { readFileSync } from "node:fs";
import { join } from "node:path";

export interface ImageDimensions {
  width: number;
  height: number;
}

const FALLBACK: ImageDimensions = { width: 4, height: 3 };

function readPng(buf: Buffer): ImageDimensions | null {
  if (buf.length < 24) return null;
  const isPng =
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47;
  if (!isPng) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function readJpeg(buf: Buffer): ImageDimensions | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;

  let offset = 2;
  while (offset + 9 <= buf.length) {
    if (buf[offset] !== 0xff) {
      offset++;
      continue;
    }
    const marker = buf[offset + 1];
    // Start-of-frame markers (baseline/progressive), excluding DHT/JPG/DAC.
    const isSOF =
      (marker >= 0xc0 && marker <= 0xcf) &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc;

    if (isSOF) {
      const height = buf.readUInt16BE(offset + 5);
      const width = buf.readUInt16BE(offset + 7);
      return { width, height };
    }

    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }

    const segmentLength = buf.readUInt16BE(offset + 2);
    offset += 2 + segmentLength;
  }
  return null;
}

function readWebp(buf: Buffer): ImageDimensions | null {
  if (buf.length < 30) return null;
  const isRiff = buf.toString("ascii", 0, 4) === "RIFF";
  const isWebp = buf.toString("ascii", 8, 12) === "WEBP";
  if (!isRiff || !isWebp) return null;

  const format = buf.toString("ascii", 12, 16);
  if (format === "VP8 ") {
    const width = buf.readUInt16LE(26) & 0x3fff;
    const height = buf.readUInt16LE(28) & 0x3fff;
    return { width, height };
  }
  if (format === "VP8L") {
    const b = buf.readUInt32LE(21);
    const width = (b & 0x3fff) + 1;
    const height = ((b >> 14) & 0x3fff) + 1;
    return { width, height };
  }
  if (format === "VP8X") {
    const width = (buf[24] | (buf[25] << 8) | (buf[26] << 16)) + 1;
    const height = (buf[27] | (buf[28] << 8) | (buf[29] << 16)) + 1;
    return { width, height };
  }
  return null;
}

const VIDEO_FALLBACK: ImageDimensions = { width: 4, height: 5 };

// MP4/MOV are ISO-BMFF: a flat sequence of size-prefixed boxes, some of
// which (moov, trak) are containers holding more boxes. We only need to
// walk moov -> trak -> tkhd, which stores each track's display width/height
// as 16.16 fixed-point. The video track has non-zero dimensions; audio
// tracks report 0x0, so the first non-zero tkhd wins. No ffprobe needed.
function iterateBoxes(buf: Buffer, start: number, end: number) {
  const boxes: { type: string; payloadStart: number; payloadEnd: number }[] = [];
  let offset = start;
  while (offset + 8 <= end) {
    const size = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    let headerSize = 8;
    let boxSize = size;
    if (size === 1) {
      if (offset + 16 > end) break;
      // 64-bit extended size, stored as two 32-bit halves.
      const high = buf.readUInt32BE(offset + 8);
      const low = buf.readUInt32BE(offset + 12);
      boxSize = high * 2 ** 32 + low;
      headerSize = 16;
    } else if (size === 0) {
      boxSize = end - offset; // box extends to end of file/parent
    }
    if (boxSize < headerSize || offset + boxSize > end) break;
    boxes.push({ type, payloadStart: offset + headerSize, payloadEnd: offset + boxSize });
    offset += boxSize;
  }
  return boxes;
}

function readTkhd(buf: Buffer, start: number, end: number): ImageDimensions | null {
  if (end - start < 4) return null;
  const version = buf[start];
  // version 0: 4-byte time/duration fields; version 1: 8-byte fields.
  // Layout after the 4-byte fullbox header: creation_time(t), modification_time(t),
  // track_ID(4), reserved(4), duration(t), reserved[2](8), layer/alt_group/volume/
  // reserved(8), matrix(36), then width(4)/height(4).
  const timeFieldSize = version === 1 ? 8 : 4;
  const widthOffset = start + 3 * timeFieldSize + 64;
  if (widthOffset + 8 > end) return null;
  const width = buf.readUInt32BE(widthOffset) / 65536;
  const height = buf.readUInt32BE(widthOffset + 4) / 65536;
  if (!width || !height) return null;
  return { width: Math.round(width), height: Math.round(height) };
}

function readMp4(buf: Buffer): ImageDimensions | null {
  const top = iterateBoxes(buf, 0, buf.length);
  const moov = top.find((b) => b.type === 'moov');
  if (!moov) return null;

  const moovChildren = iterateBoxes(buf, moov.payloadStart, moov.payloadEnd);
  for (const child of moovChildren) {
    if (child.type !== 'trak') continue;
    const trakChildren = iterateBoxes(buf, child.payloadStart, child.payloadEnd);
    const tkhd = trakChildren.find((b) => b.type === 'tkhd');
    if (!tkhd) continue;
    const dims = readTkhd(buf, tkhd.payloadStart, tkhd.payloadEnd);
    if (dims) return dims;
  }
  return null;
}

const cache = new Map<string, ImageDimensions>();

/** Reads the real pixel dimensions of an image under /public, given its site-root URL (e.g. "/images/foo.jpg"). */
export function getImageDimensions(publicUrlPath: string): ImageDimensions {
  const cached = cache.get(publicUrlPath);
  if (cached) return cached;

  try {
    // process.cwd() (not import.meta.url-relative traversal) — Astro's
    // build bundles this module's *compiled* location somewhere under
    // dist/, which doesn't preserve the src/lib/ path depth back to
    // public/, so the old `../../public` relative resolution silently
    // failed on every call in production (it only ever worked under
    // `astro dev`, which serves this file from its real source location).
    // The working directory is always the project root for both `astro
    // dev` and `astro build`, on Netlify or anywhere else, so it's a
    // stable anchor regardless of how the module itself gets relocated.
    const filePath = join(process.cwd(), "public", publicUrlPath);
    const buf = readFileSync(filePath);
    const isVideo = /\.(mp4|mov|m4v)$/i.test(publicUrlPath);
    const dims = isVideo
      ? readMp4(buf) ?? VIDEO_FALLBACK
      : readJpeg(buf) ?? readPng(buf) ?? readWebp(buf) ?? FALLBACK;
    cache.set(publicUrlPath, dims);
    return dims;
  } catch {
    return FALLBACK;
  }
}
