import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

// Fastest Phone Normalizer — one pass over the input bytes, no strings,
// no regex. Reads /input/<id>.in (or MAKEFUN_INPUT_DIR) and writes
// /output/<id>.out (or MAKEFUN_OUTPUT_DIR), one E.164 line or INVALID
// per input line, following the seven steps of the competition rules.

// Calling-code table. Index = d0*121 + d1*11 + d2, digits 0..9, 10 = missing.
// Value bits: 0-1 code length (0 = no code), 2 trunk 0, 3-8 allowed national
// lengths 6..11, 9 Italy (+39, leading 0 kept), 10 NANP (+1, first digit 2-9).
const T = new Int32Array(1331);
function add(code, trunk, lens, is39, is1) {
  let mask = 0;
  for (let i = 0; i < lens.length; i++) mask |= 1 << (lens[i] - 6);
  const v = code.length | (trunk ? 4 : 0) | (mask << 3) | (is39 ? 512 : 0) | (is1 ? 1024 : 0);
  const d0 = code.charCodeAt(0) - 48;
  const d1 = code.length > 1 ? code.charCodeAt(1) - 48 : 10;
  const d2 = code.length > 2 ? code.charCodeAt(2) - 48 : 10;
  if (code.length === 1) {
    for (let a = 0; a <= 10; a++) for (let b = 0; b <= 10; b++) T[d0 * 121 + a * 11 + b] = v;
  } else if (code.length === 2) {
    for (let b = 0; b <= 10; b++) T[d0 * 121 + d1 * 11 + b] = v;
  } else {
    T[d0 * 121 + d1 * 11 + d2] = v;
  }
}
add("1", 0, [10], 0, 1);
add("20", 1, [8, 9, 10], 0, 0);
add("27", 1, [9], 0, 0);
add("30", 0, [10], 0, 0);
add("31", 1, [9], 0, 0);
add("32", 1, [8, 9], 0, 0);
add("33", 1, [9], 0, 0);
add("34", 0, [9], 0, 0);
add("39", 0, [6, 7, 8, 9, 10, 11], 1, 0);
add("40", 1, [9], 0, 0);
add("41", 1, [9], 0, 0);
add("44", 1, [9, 10], 0, 0);
add("45", 0, [8], 0, 0);
add("46", 1, [7, 8, 9], 0, 0);
add("47", 0, [8], 0, 0);
add("48", 0, [9], 0, 0);
add("49", 1, [6, 7, 8, 9, 10, 11], 0, 0);
add("51", 1, [8, 9], 0, 0);
add("52", 0, [10], 0, 0);
add("55", 1, [10, 11], 0, 0);
add("56", 0, [9], 0, 0);
add("60", 1, [8, 9, 10], 0, 0);
add("61", 1, [9], 0, 0);
add("64", 1, [8, 9, 10], 0, 0);
add("65", 0, [8], 0, 0);
add("66", 1, [8, 9], 0, 0);
add("81", 1, [9, 10], 0, 0);
add("82", 1, [8, 9, 10], 0, 0);
add("84", 1, [9, 10], 0, 0);
add("86", 1, [10, 11], 0, 0);
add("90", 1, [10], 0, 0);
add("91", 1, [10], 0, 0);
add("92", 1, [9, 10], 0, 0);
add("94", 1, [9], 0, 0);
add("212", 1, [9], 0, 0);
add("234", 1, [8, 10], 0, 0);
add("254", 1, [9], 0, 0);
add("351", 0, [9], 0, 0);
add("353", 1, [7, 8, 9], 0, 0);
add("380", 1, [9], 0, 0);
add("420", 0, [9], 0, 0);
add("852", 0, [8], 0, 0);
add("886", 1, [8, 9], 0, 0);
add("966", 1, [9], 0, 0);
add("971", 1, [8, 9], 0, 0);
add("972", 1, [8, 9], 0, 0);

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const inName = readdirSync(inDir)[0];
const buf = readFileSync(inDir + "/" + inName);
const outName = inName.endsWith(".in") ? inName.slice(0, -3) + ".out" : inName + ".out";

let out = Buffer.allocUnsafe(Math.max(buf.length * 2 + 1024, 4096));
let op = 0;
const INV = Buffer.from("INVALID\n");
const digits = new Uint8Array(128);

function grow(n) {
  if (op + n <= out.length) return;
  let nl = out.length * 2;
  while (op + n > nl) nl *= 2;
  const nb = Buffer.allocUnsafe(nl);
  out.copy(nb, 0, 0, op);
  out = nb;
}

// Lower-case ASCII compare of buf at p against a literal word.
function wordAt(p, w) {
  for (let i = 0; i < w.length; i++) {
    if ((buf[p + i] | 32) !== w.charCodeAt(i)) return false;
  }
  return true;
}

let pos = 0;
const n = buf.length;
while (pos < n) {
  let e = buf.indexOf(10, pos);
  if (e < 0) e = n;
  let le = e;
  if (le > pos && buf[le - 1] === 13) le--; // strip CR of a CR LF ending
  let ok = true;
  let numEnd = le;

  // Steps 1-2 fused in one pass: collect digits and noise, stop at the
  // first letter or '#' (step 1 tail) or any other character (INVALID).
  let dc = 0;
  let plus = false;
  let t = -1;
  for (let i = pos; i < le; i++) {
    const c = buf[i];
    if (c >= 48 && c <= 57) { digits[dc++] = c; }
    else if (c === 43) {
      if (plus || dc > 0) { ok = false; break; }
      plus = true;
    } else if (c === 32 || c === 9 || c === 45 || c === 46 || c === 47 || c === 40 || c === 41) {
      // noise: space, tab, hyphen, dot, slash, brackets
    } else if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 35) { t = i; break; }
    else { ok = false; break; }
  }
  if (t >= 0) {
    numEnd = t;
    let j;
    const c0 = buf[t] | 32;
    if (c0 === 35) j = t + 1; // '#'
    else if (c0 === 120) j = t + 1; // 'x'
    else if (c0 === 101 && le - t >= 9 && wordAt(t, "extension")) j = t + 9;
    else if (c0 === 101 && le - t >= 4 && wordAt(t, "ext.")) j = t + 4;
    else if (c0 === 101 && le - t >= 3 && wordAt(t, "ext")) j = t + 3;
    else ok = false;
    if (ok) {
      while (j < le && (buf[j] === 32 || buf[j] === 9)) j++;
      let nd = 0;
      while (j < le && buf[j] >= 48 && buf[j] <= 57 && nd < 7) { j++; nd++; }
      if (nd === 0 || nd > 6) ok = false;
      else {
        while (j < le && (buf[j] === 32 || buf[j] === 9)) j++;
        if (j !== le) ok = false;
      }
    }
  }
  if (dc === 0) ok = false;

  // Step 3: international prefix.
  let cs = 0;
  if (ok) {
    if (plus) cs = 0;
    else if (digits[0] === 48) {
      if (dc >= 2 && digits[1] === 48) cs = 2; // 00
      else if (dc >= 3 && digits[1] === 49 && digits[2] === 49) cs = 3; // 011
      else ok = false; // trunk 0, no country
    } else if (dc === 10 && digits[0] >= 50 && digits[0] <= 57) {
      // Step 3 case 5: ten digits, first 2-9 — North American number, done.
      grow(12);
      out[op++] = 43;
      out[op++] = 49;
      for (let i = 0; i < 10; i++) out[op++] = digits[i];
      out[op++] = 10;
      pos = e + 1;
      continue;
    } else cs = 0;
  }

  // Steps 4-7: calling code, trunk, national length and leading digit.
  if (ok) {
    const rem = dc - cs;
    if (rem < 1) ok = false;
    else {
      const d0 = digits[cs] - 48;
      const d1 = rem > 1 ? digits[cs + 1] - 48 : 10;
      const d2 = rem > 2 ? digits[cs + 2] - 48 : 10;
      const v = T[d0 * 121 + d1 * 11 + d2];
      const cl = v & 3;
      if (cl === 0) ok = false;
      else {
        let ns = cs + cl;
        let nl2 = dc - ns;
        if ((v & 4) && nl2 > 0 && digits[ns] === 48) { ns++; nl2--; } // one trunk 0
        if (nl2 < 6 || nl2 > 11) ok = false;
        else if (((v >> (nl2 - 3)) & 1) === 0) ok = false; // length not allowed
        else if (!(v & 512) && digits[ns] === 48) ok = false; // leading 0, not Italy
        else if ((v & 1024) && (digits[ns] < 50 || digits[ns] > 57)) ok = false; // +1 first 2-9
        else {
          grow(cl + nl2 + 2);
          out[op++] = 43;
          for (let i = cs; i < cs + cl; i++) out[op++] = digits[i];
          for (let i = ns; i < dc; i++) out[op++] = digits[i];
          out[op++] = 10;
          pos = e + 1;
          continue;
        }
      }
    }
  }

  grow(8);
  out.set(INV, op);
  op += 8;
  pos = e + 1;
}

mkdirSync(outDir, { recursive: true });
writeFileSync(outDir + "/" + outName, out.subarray(0, op));
