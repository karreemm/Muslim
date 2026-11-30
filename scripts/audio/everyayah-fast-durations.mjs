#!/usr/bin/env node
/**
 * Fast EveryAyah duration generation with source integrity.
 *
 * Each ayah uses one 4 KB Range request. The MP3 Info/Xing frame count gives
 * the exact duration without downloading the whole file. Malformed files fall
 * back to full decoding. Every ayah also stores its byte size and a 4 KB
 * checksum so a changed CDN source can be detected later.
 *
 * Generate:
 *   node scripts/audio/everyayah-fast-durations.mjs --concurrency=256
 *
 * Verify the sources against the stored sizes/checksums:
 *   node scripts/audio/everyayah-fast-durations.mjs --verify --require-clean
 */

import { closeSync, openSync, writeSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseBuffer } from "music-metadata";

const ROOT = process.cwd();
const CATALOG_PATH = path.join(ROOT, "data/audio/everyayah-catalog.json");
const DEFAULT_OUT_DIR = path.join(
  ROOT,
  "public/data/listenQuran/durations/everyayah",
);
const AUDIO_BASE = "https://www.everyayah.com/data";
const AYAH_COUNTS = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128,
  111, 110, 98, 135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73,
  54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60,
  49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52,
  44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19,
  26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3,
  6, 3, 5, 4, 5, 6,
];
const BITRATES_MPEG1 = [
  0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320,
];
const BITRATES_MPEG2 = [
  0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160,
];
const SAMPLE_RATES = {
  1: [44100, 48000, 32000],
  2: [22050, 24000, 16000],
  0: [11025, 12000, 8000],
};

function parseArgs(argv) {
  const options = {
    concurrency: 256,
    timeoutMs: 20_000,
    retries: 2,
    outDir: DEFAULT_OUT_DIR,
    only: null,
    limit: null,
    skipReady: false,
    force: false,
    verify: false,
    requireClean: false,
    skipVerified: false,
    surahs: null,
    logFile: null,
  };

  for (const argument of argv) {
    if (argument === "--skip-ready") {
      options.skipReady = true;
      continue;
    }
    if (argument === "--force") {
      options.force = true;
      continue;
    }
    if (argument === "--verify") {
      options.verify = true;
      continue;
    }
    if (argument === "--require-clean") {
      options.requireClean = true;
      continue;
    }
    if (argument === "--skip-verified") {
      options.skipVerified = true;
      continue;
    }
    if (argument === "--help" || argument === "-h") {
      printHelp();
      process.exit(0);
    }

    const [key, rawValue] = argument.split("=");
    const value = rawValue ?? "";
    if (key === "--concurrency") {
      options.concurrency = clampInt(value, 1, 512, 256);
    } else if (key === "--timeout") {
      options.timeoutMs = clampInt(value, 1_000, 60_000, 20_000);
    } else if (key === "--retries") {
      options.retries = clampInt(value, 0, 10, 2);
    } else if (key === "--only") {
      options.only = value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    } else if (key === "--limit") {
      options.limit = clampInt(value, 1, 1_000, 0) || null;
    } else if (key === "--surahs") {
      options.surahs = parseSurahList(value);
    } else if (key === "--out-dir") {
      options.outDir = path.resolve(value);
    } else if (key === "--log-file") {
      options.logFile = path.resolve(value);
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }

  return options;
}

function printHelp() {
  log(`Fast EveryAyah durations + source integrity

Options:
  --concurrency=256    concurrent range requests (1-512)
  --timeout=20000      per-file timeout in ms
  --retries=2
  --only=id1,id2       reciter IDs
  --surahs=1-3,5       limit to specific surahs (testing/repair)
  --limit=10           first N reciters
  --out-dir=PATH       default: public/data/listenQuran/durations/everyayah
  --log-file=PATH      also append the log to a file
  --skip-ready         skip reciters already ready in the manifest
  --force              regenerate existing surahs
  --verify             compare stored sizes/checksums with the current source
  --require-clean      exit nonzero if verify finds changes
  --skip-verified      verify only reciters without a clean verifiedAt entry
`);
}

function clampInt(value, min, max, fallback) {
  const parsed = Number.parseInt(String(value), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function parseSurahList(value) {
  const result = new Set();
  for (const part of String(value).split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const [startRaw, endRaw] = trimmed.split("-");
    const start = Number.parseInt(startRaw, 10);
    const end = endRaw === undefined ? start : Number.parseInt(endRaw, 10);
    if (!Number.isFinite(start) || !Number.isFinite(end)) {
      throw new Error(`Invalid --surahs entry: ${trimmed}`);
    }
    for (let surah = Math.max(1, start); surah <= Math.min(114, end); surah += 1) {
      result.add(surah);
    }
  }
  return result;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const throttle = {
  pauseUntil: 0,
  backoffMs: 0,
  lastFailureAt: 0,
  pauses: 0,
  networkErrors: 0,
  pausedMs: 0,
};

async function waitForGate() {
  while (Date.now() < throttle.pauseUntil) {
    const wait = Math.min(1_000, throttle.pauseUntil - Date.now());
    await sleep(wait);
    throttle.pausedMs += wait;
  }
}

function noteNetworkFailure(reason) {
  const now = Date.now();
  throttle.networkErrors += 1;
  throttle.backoffMs =
    now - throttle.lastFailureAt < 15_000
      ? Math.min(60_000, Math.max(2_000, (throttle.backoffMs || 1_000) * 2))
      : 2_000;
  throttle.lastFailureAt = now;
  if (throttle.pauseUntil < now) {
    throttle.pauses += 1;
    log(
      `  ! ${reason}: pausing ${formatDuration(throttle.backoffMs)} (pause #${throttle.pauses})`,
    );
  }
  throttle.pauseUntil = now + throttle.backoffMs;
}

function noteNetworkSuccess() {
  if (throttle.backoffMs > 0 && Date.now() - throttle.lastFailureAt > 20_000) {
    throttle.backoffMs = 0;
  }
}

function pad3(value) {
  return String(value).padStart(3, "0");
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

function formatDuration(ms) {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
}

function formatCount(value) {
  return Number(value).toLocaleString("en-US");
}

let logHandle = null;

function log(message = "") {
  console.log(message);
  if (logHandle !== null) {
    try {
      writeSync(logHandle, `${message}\n`);
    } catch {
      // Logging must never break the run.
    }
  }
}

function openLogFile(filePath) {
  logHandle = openSync(filePath, "a");
}

const PROGRESS_EVERY_FILES = 1_000;
const PROGRESS_EVERY_MS = 1_000;
const CHECKPOINT_EVERY_MS = 30_000;

function fnv1a(buffer) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < buffer.length; index += 1) {
    hash ^= buffer[index];
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

async function readJson(filePath, fallback = null) {
  try {
    return JSON.parse(await readFile(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

async function writeJson(filePath, data) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

async function writeJsonAtomic(filePath, data) {
  const tempPath = `${filePath}.tmp`;
  await writeJson(tempPath, data);
  await rename(tempPath, filePath);
}

function parseFrameHeader(buffer, offset) {
  if (offset + 4 > buffer.length) return null;
  if (buffer[offset] !== 0xff || (buffer[offset + 1] & 0xe0) !== 0xe0) {
    return null;
  }

  const versionBits = (buffer[offset + 1] >> 3) & 0x3;
  const layerBits = (buffer[offset + 1] >> 1) & 0x3;
  if (layerBits !== 1) return null;

  const bitrateIndex = (buffer[offset + 2] >> 4) & 0xf;
  const sampleRateIndex = (buffer[offset + 2] >> 2) & 0x3;
  const padding = (buffer[offset + 2] >> 1) & 0x1;
  if (bitrateIndex === 0 || bitrateIndex === 15 || sampleRateIndex === 3) {
    return null;
  }

  const version =
    versionBits === 3 ? 1 : versionBits === 2 ? 2 : versionBits === 0 ? 0 : null;
  if (version === null) return null;

  const bitrateTable = version === 1 ? BITRATES_MPEG1 : BITRATES_MPEG2;
  const bitrate = bitrateTable[bitrateIndex] * 1000;
  const sampleRate = SAMPLE_RATES[version][sampleRateIndex];
  if (!bitrate || !sampleRate) return null;

  const frameLength =
    Math.floor(((version === 1 ? 144 : 72) * bitrate) / sampleRate) + padding;

  return {
    version,
    bitrate,
    sampleRate,
    frameLength,
    samplesPerFrame: version === 1 ? 1152 : 576,
  };
}

function firstFrameOffset(buffer) {
  let offset = 0;
  if (buffer.subarray(0, 3).toString() === "ID3") {
    const size =
      ((buffer[6] & 0x7f) << 21) |
      ((buffer[7] & 0x7f) << 14) |
      ((buffer[8] & 0x7f) << 7) |
      (buffer[9] & 0x7f);
    offset = 10 + size;
    if (buffer[5] & 0x10) offset += 10;
  }
  return offset;
}

// Some files declare an ID3 size of 0 while real tag frames (often cover art)
// follow, so walk the frames when the declared size looks wrong.
function tagAudioStart(buffer) {
  if (buffer.subarray(0, 3).toString() !== "ID3") return 0;
  let declared = firstFrameOffset(buffer);
  let offset = 10;
  while (offset + 10 <= buffer.length) {
    const id = buffer.subarray(offset, offset + 4).toString("latin1");
    if (!/^[A-Z0-9]{4}$/.test(id)) break;
    const size = buffer.readUInt32BE(offset + 4);
    if (size <= 0 || size > buffer.length) break;
    offset += 10 + size;
    declared = Math.max(declared, offset);
  }
  return declared;
}

// A sync word inside cover art can look like a frame header, so only accept a
// candidate when the next frame also parses consistently.
function findFrameChain(buffer, from, required = 2) {
  for (let start = Math.max(0, from); start + 4 < buffer.length; start += 1) {
    const header = parseFrameHeader(buffer, start);
    if (!header) continue;
    let position = start;
    let frames = 0;
    let current = header;
    while (current && frames < required) {
      frames += 1;
      position += current.frameLength;
      current = parseFrameHeader(buffer, position);
      if (current && (current.sampleRate !== header.sampleRate || current.version !== header.version)) {
        current = null;
      }
    }
    if (frames >= required) return { offset: start, header };
  }
  return null;
}

function countFrames(buffer) {
  const start = findFrameChain(buffer, tagAudioStart(buffer), 3);
  if (!start) return null;
  let position = start.offset;
  let frames = 0;
  let current = parseFrameHeader(buffer, position);
  while (current) {
    frames += 1;
    position += current.frameLength;
    current = parseFrameHeader(buffer, position);
    if (
      current &&
      (current.sampleRate !== start.header.sampleRate ||
        current.version !== start.header.version)
    ) {
      break;
    }
  }
  if (frames < 3) return null;
  return {
    frames,
    sampleRate: start.header.sampleRate,
    samplesPerFrame: start.header.samplesPerFrame,
  };
}

function readXingInfo(buffer, frameOffset, frameLength) {
  const end = Math.min(buffer.length, frameOffset + frameLength + 128);
  for (const tagName of ["Xing", "Info"]) {
    const offset = buffer.indexOf(Buffer.from(tagName), frameOffset);
    if (offset === -1 || offset >= end || offset + 8 > buffer.length) {
      continue;
    }
    const flags = buffer.readUInt32BE(offset + 4);
    let position = offset + 8;
    let frames = null;
    let bytes = null;
    if (flags & 1) {
      if (position + 4 > buffer.length) continue;
      frames = buffer.readUInt32BE(position);
      position += 4;
    }
    if (flags & 2) {
      if (position + 4 > buffer.length) continue;
      bytes = buffer.readUInt32BE(position);
      position += 4;
    }
    return { frames, bytes };
  }
  return null;
}

function containsVbri(buffer, offset) {
  return buffer.indexOf(Buffer.from("VBRI"), offset) !== -1;
}

const SAMPLE_BYTES = 4_096;

async function fetchRange(url, start, end, options) {
  const response = await fetch(url, {
    headers: { Range: `bytes=${start}-${end}` },
    signal: AbortSignal.timeout(options.timeoutMs),
  });
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    return { ok: false, status: response.status };
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  const contentRange = response.headers.get("content-range");
  const totalSize = contentRange
    ? Number.parseInt(contentRange.split("/").pop() ?? "", 10)
    : Number.parseInt(response.headers.get("content-length") ?? "", 10) ||
      buffer.length;
  return { ok: true, buffer, totalSize };
}

async function fetchFirstFrame(folder, file, options) {
  const url = `${AUDIO_BASE}/${folder}/${file}.mp3`;

  let lastStatus = null;
  let lastError = null;
  for (let attempt = 0; attempt <= options.retries; attempt += 1) {
    try {
      const first = await fetchRange(url, 0, SAMPLE_BYTES - 1, options);
      if (!first.ok) {
        lastStatus = first.status;
        if ([403, 404, 410].includes(first.status)) {
          return { ok: false, missing: true, status: first.status };
        }
        await sleep(500 * (attempt + 1));
        continue;
      }

      const { totalSize } = first;
      if (!Number.isFinite(totalSize) || totalSize <= 0) {
        return { ok: false, error: "missing total size" };
      }

      // Hash the first sample, not the audio frame, so the checksum stays
      // stable no matter how the tag layout shifts.
      const hash = fnv1a(first.buffer);
      let chunk = first.buffer;
      let chunkStart = 0;
      let found = null;

      for (let hop = 0; hop < 8 && !found; hop += 1) {
        const scanStart = chunkStart === 0 ? tagAudioStart(chunk) : 0;
        const chain = findFrameChain(chunk, scanStart);
        if (chain) {
          found = { header: chain.header, frameOffset: chunkStart + chain.offset };
          break;
        }
        if (chunkStart + chunk.length >= totalSize) break;

        // The sample may end inside a tag (cover art) or a false sync may hide
        // the real frame, so walk forward a sample at a time.
        const nextStart =
          chunkStart === 0
            ? Math.max(chunk.length, tagAudioStart(chunk))
            : chunkStart + chunk.length;
        if (nextStart >= totalSize) break;
        const next = await fetchRange(
          url,
          nextStart,
          nextStart + SAMPLE_BYTES - 1,
          options,
        );
        if (!next.ok) {
          if ([403, 404, 410].includes(next.status)) {
            return { ok: false, missing: true, status: next.status };
          }
          throw new Error(`range retry (http ${next.status})`);
        }
        chunk = next.buffer;
        chunkStart = nextStart;
      }

      if (!found) {
        return { ok: false, fallback: true, error: "no MP3 frame" };
      }

      const { header, frameOffset } = found;
      const localOffset = frameOffset - chunkStart;
      const xing = readXingInfo(chunk, localOffset, header.frameLength);
      if (xing?.frames) {
        return {
          ok: true,
          duration:
            (xing.frames * header.samplesPerFrame) / header.sampleRate,
          bitrate: header.bitrate,
          totalSize,
          hash,
          frameOffset,
          method: "xing",
        };
      }

      if (containsVbri(chunk, localOffset)) {
        return { ok: false, fallback: true, error: "VBRI" };
      }

      // Without a Xing/Info header the duration is only exact for constant
      // bitrate. Inspect the frames already sampled first (free), then probe
      // two far positions to catch changes late in the file.
      const sampleRates = sampleBitrates(chunk, localOffset);
      let mismatched = sampleRates.size > 1;
      if (!mismatched) {
        const probes = await Promise.all(
          [0.5, 0.9].map((fraction) =>
            probeBitrate(url, totalSize, fraction, options),
          ),
        );
        mismatched = probes.some(
          (bitrate) => bitrate !== null && bitrate !== header.bitrate,
        );
      }
      if (mismatched) {
        return {
          ok: false,
          fallback: true,
          error: "VBR without header",
          hash,
          totalSize,
        };
      }

      const audioBytes = totalSize - frameOffset - header.frameLength;
      if (audioBytes <= 0) {
        return { ok: false, fallback: true, error: "audio too short" };
      }
      return {
        ok: true,
        duration: (audioBytes * 8) / header.bitrate,
        bitrate: header.bitrate,
        totalSize,
        hash,
        frameOffset,
        method: "size",
      };
    } catch (error) {
      lastError =
        error?.name === "TimeoutError"
          ? "timeout"
          : error instanceof Error
            ? error.message
            : String(error);
      if (attempt < options.retries) {
        await sleep(500 * (attempt + 1) + Math.random() * 250);
      }
    }
  }

  if (lastError) return { ok: false, error: lastError };
  if (lastStatus) return { ok: false, error: `http ${lastStatus}`, status: lastStatus };
  return { ok: false, error: "unknown" };
}

async function probeBitrate(url, totalSize, fraction, options) {
  const span = 2048;
  const start = Math.max(
    0,
    Math.min(totalSize - span, Math.floor((totalSize - span) * fraction)),
  );
  const result = await fetchRange(url, start, start + span - 1, options);
  if (!result.ok) return null;
  const chain = findFrameChain(result.buffer, 0);
  return chain ? chain.header.bitrate : null;
}

// Collect the bitrates of the frames already in hand. A single value means the
// file is very likely CBR; two or more means VBR, where byte-size estimation
// drifts badly (a 128 kbps first frame over a 56 kbps stream is 2.3x too long).
function sampleBitrates(buffer, from, limit = 64) {
  const values = new Set();
  let position = from;
  for (let index = 0; index < limit; index += 1) {
    const header = parseFrameHeader(buffer, position);
    if (!header) break;
    values.add(header.bitrate);
    position += header.frameLength;
    if (position + 4 > buffer.length) break;
  }
  return values;
}

// Exact duration for VBR files that carry no Xing/Info header: read the file
// and count frames. This is the only way to be exact without a decoder.
async function fetchFrameCount(url, options) {
  for (let attempt = 0; attempt <= options.retries; attempt += 1) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(options.timeoutMs * 3),
      });
      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        if ([403, 404, 410].includes(response.status)) {
          return { ok: false, missing: true, status: response.status };
        }
        await sleep(500 * (attempt + 1));
        continue;
      }
      const buffer = Buffer.from(await response.arrayBuffer());
      const counted = countFrames(buffer);
      if (!counted) {
        return { ok: false, fallback: true, error: "frame count failed" };
      }
      return {
        ok: true,
        duration:
          (counted.frames * counted.samplesPerFrame) / counted.sampleRate,
        bitrate: null,
        totalSize: buffer.length,
        hash: fnv1a(buffer.subarray(0, SAMPLE_BYTES)),
        frames: counted.frames,
        method: "frames",
      };
    } catch (error) {
      if (attempt === options.retries) {
        return {
          ok: false,
          error:
            error?.name === "TimeoutError"
              ? "timeout"
              : error instanceof Error
                ? error.message
                : String(error),
        };
      }
      await sleep(500 * (attempt + 1));
    }
  }
  return { ok: false, error: "unknown" };
}

async function fetchExact(folder, file, options) {
  const url = `${AUDIO_BASE}/${folder}/${file}.mp3`;
  for (let attempt = 0; attempt <= options.retries; attempt += 1) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(options.timeoutMs),
      });
      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        if ([403, 404, 410].includes(response.status)) {
          return { ok: false, missing: true };
        }
        await sleep(300 * (attempt + 1));
        continue;
      }
      const buffer = Buffer.from(await response.arrayBuffer());
      const metadata = await parseBuffer(buffer, {
        mimeType: "audio/mpeg",
        size: buffer.length,
      });
      const duration = metadata.format.duration;
      if (Number.isFinite(duration) && duration > 0) {
        return {
          ok: true,
          duration,
          totalSize: buffer.length,
          hash: fnv1a(buffer.subarray(0, 4096)),
          method: "exact",
        };
      }
    } catch {
      await sleep(300 * (attempt + 1));
    }
  }
  return { ok: false, error: "exact fallback failed" };
}

async function fetchDuration(folder, surah, ayah, options) {
  const file = `${pad3(surah)}${pad3(ayah)}`;
  await waitForGate();
  const fast = await fetchFirstFrame(folder, file, options);
  if (fast.ok) {
    noteNetworkSuccess();
    return fast;
  }
  if (fast.missing) return fast;

  // A parse failure means the fast path cannot read this file; download it.
  // A network failure must NOT trigger a full download: under throttling that
  // turns one cheap request into a whole-file transfer and makes things worse.
  if (!fast.fallback) {
    noteNetworkFailure(fast.error ?? "network error");
    return { ...fast, reason: "network" };
  }

  const url = `${AUDIO_BASE}/${folder}/${file}.mp3`;
  const counted = await fetchFrameCount(url, options);
  if (counted.ok) {
    noteNetworkSuccess();
    return { ...counted, fallback: true, reason: "parse" };
  }
  if (counted.missing) return counted;

  const exact = await fetchExact(folder, file, options);
  if (!exact.ok) return { ...exact, fallback: true, reason: "parse" };
  return { ...exact, fallback: true, reason: "parse" };
}

function buildSurahSummary(durations, expectedCount, sizes, checksums) {
  const failedAyahs = durations.filter((value) => !(value > 0)).length;
  const totalDuration = round1(
    durations.reduce((sum, value) => sum + (value > 0 ? value : 0), 0),
  );
  return {
    totalDuration,
    totalMinutes: Math.floor(totalDuration / 60),
    totalSeconds: Math.floor(totalDuration) % 60,
    ayahCount: expectedCount,
    avgAyahDuration: round1(
      totalDuration / Math.max(1, expectedCount - failedAyahs),
    ),
    failedAyahs,
    ayahDurations: durations.map((value) => (value > 0 ? round1(value) : 0)),
    sizes: sizes.map((value) => (Number.isFinite(value) ? value : 0)),
    checksums: checksums.map((value) => (Number.isFinite(value) ? value : 0)),
  };
}

async function updateManifest(outDir, entry) {
  const manifestPath = path.join(outDir, "manifest.json");
  const manifest = (await readJson(manifestPath, null)) ?? {
    generatedAt: new Date().toISOString(),
    provider: "everyAyah",
    integrity: "v1",
    reciters: [],
  };
  manifest.integrity = "v1";
  const index = manifest.reciters.findIndex((item) => item.id === entry.id);
  if (index === -1) manifest.reciters.push(entry);
  else manifest.reciters[index] = entry;
  manifest.reciters.sort((a, b) => a.id.localeCompare(b.id));
  manifest.updatedAt = new Date().toISOString();
  await writeJson(manifestPath, manifest);
}

function isSurahReady(summary, expected) {
  return (
    summary?.failedAyahs === 0 &&
    summary.ayahDurations?.length === expected &&
    summary.sizes?.length === expected &&
    summary.checksums?.length === expected
  );
}

async function generateReciter(reciter, options) {
  const outputPath = path.join(options.outDir, `${reciter.id}.json`);
  const existing = options.force ? null : await readJson(outputPath, null);
  const durations = existing ?? {};
  const startedAt = Date.now();

  function countReady() {
    return Array.from({ length: 114 }, (_, index) => index + 1).filter(
      (surah) => isSurahReady(durations[String(surah)], AYAH_COUNTS[surah - 1]),
    ).length;
  }

  const missingSurahs = [];
  for (let surah = 1; surah <= 114; surah += 1) {
    if (options.surahs && !options.surahs.has(surah)) continue;
    const expected = AYAH_COUNTS[surah - 1];
    if (!isSurahReady(durations[String(surah)], expected)) {
      missingSurahs.push(surah);
    }
  }

  if (missingSurahs.length === 0) {
    const readyCount = countReady();
    const entry = {
      id: reciter.id,
      nameEn: reciter.nameEn,
      folder: reciter.source.folder,
      bitrate: reciter.source.bitrate,
      mode: "fast",
      integrity: "v1",
      status: readyCount === 114 ? "ready" : "partial",
      surahs: readyCount,
      files: 0,
      reused: 0,
      failedAyahs: 0,
      exactFallbacks: 0,
      elapsedMs: Date.now() - startedAt,
      generatedAt: new Date().toISOString(),
    };
    if (!options.surahs) await updateManifest(options.outDir, entry);
    return entry;
  }

  const slots = new Map();
  const tasks = [];
  let reused = 0;
  for (const surah of missingSurahs) {
    const count = AYAH_COUNTS[surah - 1];
    const previous = durations[String(surah)];
    const durationList = new Array(count).fill(0);
    const sizeList = new Array(count).fill(0);
    const checksumList = new Array(count).fill(0);

    if (
      previous &&
      previous.ayahDurations?.length === count &&
      previous.sizes?.length === count &&
      previous.checksums?.length === count
    ) {
      for (let index = 0; index < count; index += 1) {
        if (previous.ayahDurations[index] > 0) {
          durationList[index] = previous.ayahDurations[index];
          sizeList[index] = previous.sizes[index] ?? 0;
          checksumList[index] = previous.checksums[index] ?? 0;
          reused += 1;
        }
      }
    }

    slots.set(surah, {
      durations: durationList,
      sizes: sizeList,
      checksums: checksumList,
      failures: 0,
    });
    for (let ayah = 1; ayah <= count; ayah += 1) {
      if (!(durationList[ayah - 1] > 0)) {
        tasks.push({ surah, ayah });
      }
    }
  }

  function applySlots() {
    for (const surah of missingSurahs) {
      const slot = slots.get(surah);
      durations[String(surah)] = buildSurahSummary(
        slot.durations,
        AYAH_COUNTS[surah - 1],
        slot.sizes,
        slot.checksums,
      );
    }
  }

  let lastCheckpointAt = Date.now();
  let checkpointing = false;
  async function maybeCheckpoint(now) {
    if (checkpointing || now - lastCheckpointAt < CHECKPOINT_EVERY_MS) return;
    checkpointing = true;
    lastCheckpointAt = now;
    try {
      applySlots();
      await writeJsonAtomic(outputPath, durations);
    } catch (error) {
      console.error(
        `  ! ${reciter.id}: checkpoint failed: ${error?.message ?? error}`,
      );
    } finally {
      checkpointing = false;
    }
  }

  let processed = 0;
  let failures = 0;
  let fallbacks = 0;
  let lastReportAt = startedAt;
  const failedSamples = [];
  const retryQueue = [];
  const methods = {};
  const total = tasks.length;
  const samples = [{ at: startedAt, processed: 0, paused: 0 }];

  function sampleRate(now) {
    samples.push({ at: now, processed, paused: throttle.pausedMs });
    while (samples.length > 2 && now - samples[1].at >= 10_000) {
      samples.shift();
    }
    const base = samples[0];
    const activeMs = now - base.at - (throttle.pausedMs - base.paused);
    if (activeMs < 1_000) return 0;
    return ((processed - base.processed) * 1000) / activeMs;
  }

  async function runPass(passTasks, passLabel) {
    let index = 0;
    const count = passTasks.length;

    async function worker() {
      while (true) {
        const position = index;
        index += 1;
        if (position >= count) return;
        const task = passTasks[position];
        const result = await fetchDuration(
          reciter.source.folder,
          task.surah,
          task.ayah,
          options,
        );
        const slot = slots.get(task.surah);
        if (result.ok) {
          const slotPosition = task.ayah - 1;
          slot.durations[slotPosition] = result.duration;
          slot.sizes[slotPosition] = result.totalSize ?? 0;
          slot.checksums[slotPosition] = result.hash ?? 0;
          if (result.fallback) fallbacks += 1;
          const method = result.method ?? "unknown";
          methods[method] = (methods[method] ?? 0) + 1;
        } else {
          failures += 1;
          slot.failures += 1;
          retryQueue.push(task);
          if (failedSamples.length < 20) {
            failedSamples.push({
              surah: task.surah,
              ayah: task.ayah,
              error: result.error ?? `missing (${result.status ?? "?"})`,
            });
          }
        }
        processed += 1;
        const now = Date.now();
        if (
          processed === total ||
          processed % PROGRESS_EVERY_FILES === 0 ||
          now - lastReportAt >= PROGRESS_EVERY_MS
        ) {
          lastReportAt = now;
          const elapsed = now - startedAt;
          const activeElapsed = elapsed - throttle.pausedMs;
          const rate = sampleRate(now);
          const remaining = total - processed;
          const etaText =
            rate > 0.5
              ? formatDuration((remaining / rate) * 1000)
              : "waiting on CDN";
          const percent = ((processed / total) * 100).toFixed(1);
          log(
            `  ${reciter.id}${passLabel}: ${formatCount(processed)}/${formatCount(total)} (${percent}%) | ${rate.toFixed(0)} files/s | elapsed ${formatDuration(activeElapsed)} | ETA ${etaText} | ${failures} failed | ${fallbacks} fallbacks`,
          );
          await maybeCheckpoint(now);
        }
      }
    }

    await Promise.all(
      Array.from(
        { length: Math.min(options.concurrency, Math.max(1, count)) },
        () => worker(),
      ),
    );
  }

  await runPass(tasks, "");

  // Network failures are usually throttling, not bad data. Retry them after a
  // pause instead of leaving holes that need a whole re-run.
  for (let attempt = 1; attempt <= 2 && retryQueue.length > 0; attempt += 1) {
    const pending = retryQueue.splice(0);
    log(
      `  ${reciter.id}: retrying ${formatCount(pending.length)} failed ayah(s) - attempt ${attempt}/2`,
    );
    await sleep(5_000 * attempt);
    await runPass(pending, ` retry ${attempt}`);
  }

  failures = retryQueue.length;

  applySlots();
  await writeJsonAtomic(outputPath, durations);

  const readyCount = countReady();
  const ready = readyCount === 114;
  const entry = {
    id: reciter.id,
    nameEn: reciter.nameEn,
    folder: reciter.source.folder,
    bitrate: reciter.source.bitrate,
    mode: "fast",
    integrity: "v1",
    status: ready ? "ready" : "partial",
    surahs: readyCount,
    files: total,
    reused,
    methods,
    failedAyahs: failures,
    exactFallbacks: fallbacks,
    elapsedMs: Date.now() - startedAt,
    generatedAt: new Date().toISOString(),
  };
  if (failures > 0) {
    entry.failedSamples = failedSamples.slice(0, 10);
  }
  if (!options.surahs) await updateManifest(options.outDir, entry);
  return entry;
}

async function verifyReciter(reciter, options) {
  const outputPath = path.join(options.outDir, `${reciter.id}.json`);
  const stored = await readJson(outputPath, null);
  if (!stored) {
    return {
      checked: 0,
      changed: 0,
      errors: 0,
      missingFile: true,
      changedSamples: [],
      errorReasons: {},
    };
  }

  const startedAt = Date.now();
  const tasks = [];
  let unreadable = 0;
  for (let surah = 1; surah <= 114; surah += 1) {
    if (options.surahs && !options.surahs.has(surah)) continue;
    const count = AYAH_COUNTS[surah - 1];
    const summary = stored[String(surah)];
    if (
      !summary ||
      summary.sizes?.length !== count ||
      summary.checksums?.length !== count
    ) {
      unreadable += count;
      continue;
    }
    for (let ayah = 1; ayah <= count; ayah += 1) {
      tasks.push({ surah, ayah });
    }
  }

  let next = 0;
  let checked = 0;
  let changed = unreadable;
  let errors = 0;
  let lastReportAt = startedAt;
  const changedSamples = [];
  const errorReasons = {};
  const total = tasks.length;

  async function worker() {
    while (true) {
      const index = next;
      next += 1;
      if (index >= total) return;
      const task = tasks[index];
      const summary = stored[String(task.surah)];
      const file = `${pad3(task.surah)}${pad3(task.ayah)}`;
      await waitForGate();
      const result = await fetchFirstFrame(
        reciter.source.folder,
        file,
        options,
      );

      // A VBR file stops the fast parser before it can pick a duration, but the
      // size and checksum are still available, so it remains verifiable. Only
      // genuine transport failures count as errors and trigger backoff.
      const comparable =
        result.ok ||
        (result.fallback === true &&
          Number.isFinite(result.totalSize) &&
          Number.isFinite(result.hash));

      checked += 1;
      if (comparable) {
        noteNetworkSuccess();
        if (
          result.totalSize !== summary.sizes[task.ayah - 1] ||
          result.hash !== summary.checksums[task.ayah - 1]
        ) {
          changed += 1;
          if (changedSamples.length < 20) {
            changedSamples.push({
              file,
              storedSize: summary.sizes[task.ayah - 1],
              currentSize: result.totalSize,
            });
          }
        }
      } else if (result.missing) {
        errors += 1;
        errorReasons["missing file"] = (errorReasons["missing file"] ?? 0) + 1;
      } else {
        errors += 1;
        noteNetworkFailure(result.error ?? "network error");
        const reason = result.error ?? `http ${result.status ?? "?"}`;
        errorReasons[reason] = (errorReasons[reason] ?? 0) + 1;
      }

      const now = Date.now();
      if (
        checked === total ||
        checked % PROGRESS_EVERY_FILES === 0 ||
        now - lastReportAt >= PROGRESS_EVERY_MS * 2
      ) {
        lastReportAt = now;
        const elapsed = now - startedAt;
        const rate = checked / Math.max(0.001, elapsed / 1000);
        const etaMs =
          rate > 0 ? ((total - checked) / rate) * 1000 : Number.POSITIVE_INFINITY;
        log(
          `  ${reciter.id}: ${formatCount(checked)}/${formatCount(total)} | ${rate.toFixed(0)} files/s | ETA ${formatDuration(etaMs)} | ${changed} changed | ${errors} network errors`,
        );
      }
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.min(options.concurrency, Math.max(1, total)) },
      () => worker(),
    ),
  );

  if (changedSamples.length) {
    for (const sample of changedSamples) {
      log(
        `  ~ ${sample.file}: size ${sample.storedSize} -> ${sample.currentSize}`,
      );
    }
  }
  for (const [reason, count] of Object.entries(errorReasons)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)) {
    log(`  ! ${reason}: ${formatCount(count)}`);
  }

  const manifestPath = path.join(options.outDir, "manifest.json");
  const manifest = (await readJson(manifestPath, null)) ?? {
    generatedAt: new Date().toISOString(),
    provider: "everyAyah",
    integrity: "v1",
    reciters: [],
  };
  const index = manifest.reciters.findIndex((item) => item.id === reciter.id);
  const existing = index === -1 ? {} : manifest.reciters[index];
  const entry = {
    ...existing,
    id: reciter.id,
    nameEn: reciter.nameEn,
    folder: reciter.source.folder,
    bitrate: reciter.source.bitrate,
    verifiedAt: new Date().toISOString(),
    sourceChanges: changed,
    verifyChecked: checked,
    verifyErrors: errors,
    verifyErrorReasons: Object.entries(errorReasons)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([reason, count]) => ({ reason, count })),
  };
  if (index === -1) manifest.reciters.push(entry);
  else manifest.reciters[index] = entry;
  manifest.reciters.sort((a, b) => a.id.localeCompare(b.id));
  manifest.updatedAt = new Date().toISOString();
  await writeJson(manifestPath, manifest);

  return {
    checked,
    changed,
    errors,
    missingFile: false,
    changedSamples,
    errorReasons,
    elapsedMs: Date.now() - startedAt,
  };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.logFile) openLogFile(options.logFile);
  const catalog = await readJson(CATALOG_PATH);
  if (!catalog?.reciters?.length) {
    throw new Error("Run Stage 1 first: data/audio/everyayah-catalog.json missing.");
  }

  let reciters = catalog.reciters;
  if (options.only) {
    const wanted = new Set(options.only);
    reciters = reciters.filter((reciter) => wanted.has(reciter.id));
  }
  if (options.limit) reciters = reciters.slice(0, options.limit);

  const existingManifest = await readJson(
    path.join(options.outDir, "manifest.json"),
    null,
  );
  if (!options.verify && options.skipReady && existingManifest) {
    const ready = new Set(
      existingManifest.reciters
        .filter((entry) => entry.status === "ready")
        .map((entry) => entry.id),
    );
    reciters = reciters.filter((reciter) => !ready.has(reciter.id));
  }

  if (options.verify && options.skipVerified && existingManifest) {
    const verified = new Set(
      existingManifest.reciters
        .filter(
          (entry) =>
            entry.verifiedAt &&
            entry.sourceChanges === 0 &&
            (entry.verifyErrors ?? 0) === 0,
        )
        .map((entry) => entry.id),
    );
    const before = reciters.length;
    reciters = reciters.filter((reciter) => !verified.has(reciter.id));
    log(
      `Resuming: ${before - reciters.length} reciter(s) already verified clean, ${reciters.length} left.`,
    );
  }

  if (reciters.length === 0) {
    log(options.verify ? "Nothing to verify." : "Nothing to generate.");
    return;
  }

  if (options.verify) {
    let dirty = false;
    let incomplete = false;
    log(
      `Verifying ${reciters.length} reciter(s) at ${options.concurrency} concurrent requests.`,
    );
    for (const reciter of reciters) {
      log("");
      log(`[${reciter.id}] ${reciter.nameEn}`);
      const result = await verifyReciter(reciter, options);
      log(
        `  checked ${formatCount(result.checked)} in ${formatDuration(result.elapsedMs ?? 0)} - source changes ${result.changed}, network errors ${result.errors}${result.missingFile ? ", missing duration file" : ""}`,
      );
      if (result.changed > 0 || result.missingFile) dirty = true;
      if (result.errors > 0) incomplete = true;
    }
    if (dirty) {
      console.error(
        "Source changes or missing duration data detected. Regenerate the affected reciters with --force.",
      );
    }
    if (incomplete) {
      console.error(
        "Some files could not be checked (network errors). Verification is incomplete; retry with lower --concurrency.",
      );
    }
    if (options.requireClean && (dirty || incomplete)) {
      process.exitCode = 2;
    }
    return;
  }

  await mkdir(options.outDir, { recursive: true });
  log(
    `Fast mode: ${reciters.length} reciter(s), ${options.concurrency} concurrent requests.`,
  );
  log(`Output: ${path.relative(ROOT, options.outDir)}`);

  const runStartedAt = Date.now();
  let done = 0;
  let runFailures = 0;
  let runFiles = 0;
  let runFallbacks = 0;
  let partial = 0;

  for (const reciter of reciters) {
    done += 1;
    const elapsed = Date.now() - runStartedAt;
    const etaMs =
      done > 1
        ? (elapsed / (done - 1)) * (reciters.length - (done - 1))
        : null;
    log("");
    log(
      `[${reciter.id}] ${reciter.nameEn} - ${reciter.source.folder} @ ${reciter.source.bitrate}kbps`,
    );
    log(
      `  reciter ${done}/${reciters.length}${etaMs === null ? "" : ` | overall elapsed ${formatDuration(elapsed)} | overall ETA ${formatDuration(etaMs)}`}`,
    );
    const entry = await generateReciter(reciter, options);
    runFiles += entry.files ?? 0;
    runFailures += entry.failedAyahs ?? 0;
    runFallbacks += entry.exactFallbacks ?? 0;
    if (entry.status !== "ready") partial += 1;
    log(
      `[${reciter.id}] ${entry.status} - ${entry.surahs}/114 surahs, ${formatCount(entry.failedAyahs ?? 0)} failed, ${formatCount(entry.exactFallbacks ?? 0)} fallbacks, ${formatDuration(entry.elapsedMs ?? 0)}`,
    );
    if (entry.failedSamples?.length) {
      for (const sample of entry.failedSamples) {
        log(
          `  ! ${pad3(sample.surah)}${pad3(sample.ayah)}: ${sample.error}`,
        );
      }
    }
  }

  const runElapsed = Date.now() - runStartedAt;
  log("");
  log("Summary");
  log(`  reciters: ${reciters.length} (${partial} partial)`);
  log(`  files fetched: ${formatCount(runFiles)}`);
  log(`  failed: ${formatCount(runFailures)}`);
  log(`  exact fallbacks: ${formatCount(runFallbacks)}`);
  log(
    `  throttling pauses: ${formatCount(throttle.pauses)} (${formatCount(throttle.networkErrors)} network errors)`,
  );
  log(`  elapsed: ${formatDuration(runElapsed)}`);
  log(
    `  average: ${(runFiles / Math.max(1, runElapsed / 1000)).toFixed(0)} files/s`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    if (logHandle !== null) closeSync(logHandle);
  });
