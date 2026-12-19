// Fastest bulk IBAN checksum validator (Node, standard library only).
//
// Input:  the first /input/<id>.in file when present, else stdin.
// Output: /output/<id>.out, else stdout. One line per input line:
//         "<CC> VALID" or "<CC> INVALID", where CC is the first two
//         non-space characters uppercased, or "XX" when they are not
//         both letters A-Z (including empty lines).
//
// A line is valid when, after removing spaces and uppercasing, it is
// 15-34 characters, matches /^[A-Z]{2}\d{2}[A-Z0-9]+$/, and the
// ISO 13616 mod-97 check passes: move the first four characters to
// the end, map letters A=10..Z=35, and the number mod 97 equals 1.
// No per-country length table is consulted.
//
// Speed: the whole input is scanned byte by byte with no string
// splitting or regex, and output is written into one preallocated
// buffer (11 bytes per input byte is a safe upper bound, since each
// output line is at most 11 bytes and lines are at least 1 byte).
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
let data, outPath = null;
try {
  const files = readdirSync("/input");
  for (let i = 0; i < files.length; i++) {
    if (files[i].endsWith(".in")) {
      data = readFileSync("/input/" + files[i]);
      outPath = "/output/" + files[i].slice(0, -3) + ".out";
      break;
    }
  }
  if (!data) data = readFileSync(0);
} catch { data = readFileSync(0); }

const n = data.length;
const out = Buffer.allocUnsafe(n * 11 + 64);
const buf = new Uint8Array(34);
let o = 0, start = 0;
for (let i = 0; i <= n; i++) {
  if (i !== n && data[i] !== 10) continue;
  if (i === n && start === n) break;
  // Process one line: bytes in [start, i).
  let len = 0, c0 = 0, c1 = 0;
  for (let j = start; j < i; j++) {
    let b = data[j];
    // Skip spaces and the CR of CRLF line endings.
    if (b === 32 || b === 13) continue;
    if (b >= 97 && b <= 122) b -= 32;
    if (len === 0) c0 = b; else if (len === 1) c1 = b;
    if (len < 34) buf[len] = b;
    len++;
  }
  start = i + 1;
  if (c0 < 65 || c0 > 90 || c1 < 65 || c1 > 90) {
    out[o++] = 88; out[o++] = 88; out[o++] = 32;
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65; out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    continue;
  }
  out[o++] = c0; out[o++] = c1; out[o++] = 32;
  let valid = false;
  if (len >= 15 && len <= 34 && buf[2] >= 48 && buf[2] <= 57 && buf[3] >= 48 && buf[3] <= 57) {
    // Mod-97 over the rearranged IBAN, folded digit by digit so no
    // big integers are needed: a letter contributes two digits.
    let mod = 0, bad = false;
    for (let k = 0; k < len; k++) {
      const b = buf[k < len - 4 ? k + 4 : k - (len - 4)];
      if (b >= 65 && b <= 90) mod = (mod * 100 + b - 55) % 97;
      else if (b >= 48 && b <= 57) mod = (mod * 10 + b - 48) % 97;
      else { bad = true; break; }
    }
    valid = !bad && mod === 1;
  }
  if (valid) {
    out[o++] = 86; out[o++] = 65; out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
  } else {
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65; out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
  }
}
const result = out.subarray(0, o);
if (outPath) writeFileSync(outPath, result); else process.stdout.write(result);
