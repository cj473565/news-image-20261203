// Thursday 3 December 2026, in one image — the runner.
//
// This repository carries the finished front page for 3 December 2026
// (entry.png: a 1024x1024 JPEG poster of the day's world news, six
// illustrated panels under a single masthead) and the program that hands
// it to the grader. The program runs offline: it reads the poster from
// beside this file, sniffs its format, measures it, checks it against
// the size gates, copies it byte-for-byte to entry.png in the output
// directory, and proves the copy by reading it back.
//
// To try it locally:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ONE_MIB = 1024 * 1024;
const EDGE = 1024;

const JPEG_HEAD = Buffer.from([0xff, 0xd8, 0xff]);
const PNG_HEAD = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function sniffFormat(bytes) {
  if (bytes.subarray(0, 3).equals(JPEG_HEAD)) return 'JPEG';
  if (bytes.subarray(0, 8).equals(PNG_HEAD)) return 'PNG';
  return null;
}

/** Width and height out of a JPEG or PNG header, without decoding pixels. */
function measureImage(bytes, format) {
  if (format === 'PNG') {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  let off = 2;
  while (off + 9 < bytes.length) {
    if (bytes[off] !== 0xff) { off += 1; continue; }
    const marker = bytes[off + 1];
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { width: bytes.readUInt16BE(off + 7), height: bytes.readUInt16BE(off + 5) };
    }
    const len = bytes.readUInt16BE(off + 2);
    off += 2 + len;
  }
  throw new Error('entry.png: could not measure the image');
}

async function main() {
  const here = dirname(fileURLToPath(import.meta.url));
  const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  const source = join(here, 'entry.png');
  const bytes = await readFile(source);
  const format = sniffFormat(bytes);
  if (!format) throw new Error('entry.png: not a PNG or JPEG');
  if (bytes.length > ONE_MIB) throw new Error(`entry.png: ${bytes.length} bytes, over 1 MiB`);
  const { width, height } = measureImage(bytes, format);
  if (width > EDGE || height > EDGE) throw new Error(`entry.png: ${width}x${height}, over 1024 on a side`);
  await mkdir(out, { recursive: true });
  const target = join(out, 'entry.png');
  await writeFile(target, bytes);
  const back = await readFile(target);
  const same = createHash('sha256').update(back).digest('hex') === createHash('sha256').update(bytes).digest('hex');
  if (!same) throw new Error('entry.png: copy differs from the source');
  const { size } = await stat(target);
  console.log(`3 December 2026 — entry.png: ${format} ${width}x${height}, ${size} bytes, sha256 ${createHash('sha256').update(bytes).digest('hex').slice(0, 16)}…`);
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
