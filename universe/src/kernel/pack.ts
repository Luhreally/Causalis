// Lists packed by column, for saves (docs/architecture §33). The longest parts of a save are
// lists of records of a few kinds (history's events and decisions, a ledger's years, the battles
// of the wars), and written out as JSON each record repeats its keys and spells out its numbers
// among everything else, so gzip finds little to fold. Packed, a list is kept by column: its
// whole numbers as varints in text (or each less the one before, where that is shorter), its
// strings once each in a table (references by their kind and number, each number less the last
// of its kind), its objects of each shape as a column for each key, and its arrays as their
// lengths and their items. Unpacked, it is the list JSON would have given back, value for value
// and key for key: nothing is rounded, reordered or dropped.
//
// A long column's letters are laid out by their place in their numbers: every first letter, then
// the second letters of those that have one, and so on. First letters are all but noise and later
// ones nearly alike, and apart gzip folds the later ones the smaller (some 4% of a late save).
//
// Numbers that are not whole are kept as whole numbers where they are exact decimals of a few
// places, else by their bits: the top sixteen (sign, exponent and a little more, which repeat)
// apart from the low forty-eight (which do not). A list packed with Words (kernel/cold.ts's blocks
// share one) keeps its plain strings and its keys by their number in it.
import { fromWords, highWord, lowWord } from "./bits.ts";

/** A list packed by packList. Which fields are present says how its values were kept. */
export type Packed = {
  /** How many values. */
  readonly n: number;
  /** Each value's kind (varints), where they are of more than one. */
  readonly k?: string;
  /** The whole numbers: as varints (`i`), or each less the one before (`d`). */
  readonly i?: string;
  readonly d?: string;
  /** The strings: a table of them, and each one's place in it. */
  readonly s?: StringTable;
  /** The objects: each shape's keys, each object's shape where there are several, each shape's columns. */
  readonly o?: readonly (readonly string[])[];
  readonly g?: string;
  readonly c?: readonly (readonly Packed[])[];
  /** The arrays: their lengths, and their items as a column for each place (`t`) or one list (`e`). */
  readonly a?: string;
  readonly t?: readonly Packed[];
  readonly e?: Packed;
  /** The rest, as they are (numbers not finite, true and false, null; in older saves, all numbers not whole). */
  readonly r?: readonly unknown[];
  /** The numbers not whole. */
  readonly f?: FloatColumn;
};

/**
 * Numbers not whole: exact decimals as whole numbers, each times 10^e (`e`); else each one's top
 * sixteen bits as whole numbers and its low forty-eight as eight letters (`l`). Either way the
 * whole numbers are varints (`i`) or each less the one before (`d`).
 */
type FloatColumn = {
  readonly e?: number;
  readonly i?: string;
  readonly d?: string;
  readonly l?: string;
};

/** Strings kept once for many packed lists, by number: lists packed with them are read with them. */
export class Words {
  readonly list: string[];
  private readonly at = new Map<string, number>();

  constructor(list: readonly string[] = []) {
    this.list = [...list];
    for (let j = 0; j < this.list.length; j++) this.at.set(this.list[j]!, j);
  }

  /** The number of a word, given one if it has none. */
  idOf(word: string): number {
    let id = this.at.get(word);
    if (id === undefined) {
      id = this.list.length;
      this.at.set(word, id);
      this.list.push(word);
    }
    return id;
  }

  /** The word of a number. */
  wordOf(id: number): string {
    const word = this.list[id];
    if (word === undefined) throw new Error("a packed list names a word it does not hold");
    return word;
  }
}

/**
 * A column's strings, each once, in the order first met: references (`kind:a:b`, as the minter
 * and the structural refs write them) by their kind and their number less the last of that kind,
 * the rest as text; and each value's place in the table.
 */
type StringTable = {
  /** The kinds of the references, in the order first met. */
  readonly f?: readonly string[];
  /** Each entry's kind (varints), where there are several: f.length for one taken from `w`. */
  readonly h?: string;
  /** Each reference's number less the last of its kind's (signed varints). */
  readonly b?: string;
  /** The entries that are not references: as they are, or by their numbers in the list's Words (`g`). */
  readonly w?: readonly string[];
  readonly g?: string;
  /** Each value's place in the table. */
  readonly x: Packed;
};

const INT = 0,
  STR = 1,
  OBJ = 2,
  ARR = 3,
  RAW = 4,
  FLOAT = 5;

/** Whole numbers kept as varints are at most this large either way (their differences stay safe). */
const MAX_INT = 2 ** 50;
const TWO32 = 4294967296;
/** Arrays no longer than this are kept by place (each place a column), longer ones item by item. */
const TUPLE = 16;
/** Numbers not whole are kept as exact decimals of at most this many places. */
const MOST_PLACES = 6;

/** A column of this many letters or more is laid out by place, where its numbers run past one letter. */
const LAID_OUT = 64;
/** What a column laid out by place starts with (no number's letter: older saves never wrote it). */
const BY_PLACE = 126;
/** Varints in text: the first 32 letters end a number, the next 32 carry on (five bits each, lowest first). */
const DIGITS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const CODES = new Uint8Array(64).map((_, i) => DIGITS.charCodeAt(i));
const VALUE_OF = new Int8Array(128).fill(-1);
for (let i = 0; i < 64; i++) VALUE_OF[DIGITS.charCodeAt(i)] = i;

/** Zigzag: 0, −1, 1, −2 … as 0, 1, 2, 3 … */
function zig(v: number): number {
  return v < 0 ? -2 * v - 1 : 2 * v;
}

/** How many letters a whole number takes as a varint. */
function width(u: number): number {
  // (Most numbers are of a few letters and under 2^31, told by their bits.)
  if (u < 32) return 1;
  if (u < 1024) return 2;
  if (u < 32768) return 3;
  if (u < 1048576) return 4;
  let n = 1;
  while (u >= 32) {
    u = Math.floor(u / 32);
    n++;
  }
  return n;
}

/** Letters of a varint text into a string (all ASCII). */
const ASCII = new TextDecoder();

/** Varints written into text, a letter at a time. */
class Varints {
  private codes: Uint8Array;
  private n = 0;

  constructor(room = 1024) {
    this.codes = new Uint8Array(Math.max(16, room));
  }

  /** A whole number, zero or more. */
  push(u: number): void {
    if (this.n + 11 > this.codes.length) {
      const grown = new Uint8Array(this.codes.length * 2);
      grown.set(this.codes);
      this.codes = grown;
    }
    const codes = this.codes;
    let n = this.n;
    // (By bits while they hold it: the same letters.)
    while (u >= 32 && u < 2147483648) {
      codes[n++] = CODES[32 + (u & 31)]!;
      u >>>= 5;
    }
    while (u >= 32) {
      codes[n++] = CODES[32 + (u % 32)]!;
      u = Math.floor(u / 32);
    }
    codes[n++] = CODES[u]!;
    this.n = n;
  }

  text(): string {
    return lettersText(this.codes, this.n);
  }
}

/** Varints' letters as text: laid out by their place in their numbers where that gains (see laidOut). */
function lettersText(codes: Uint8Array, n: number): string {
  const laid = laidOut(codes, n);
  // (Its letters are all ASCII, which UTF-8 reads as themselves: one decoding, not a string built up by pieces.)
  return ASCII.decode(laid ?? codes.subarray(0, n));
}

/** The letters by their place in their numbers (none where it would change nothing, or gain nothing). */
function laidOut(codes: Uint8Array, n: number): Uint8Array | null {
  if (n < LAID_OUT) return null;
  const count = new Int32Array(16);
  let place = 0;
  for (let i = 0; i < n; i++) {
    count[place]!++;
    place = VALUE_OF[codes[i]!]! >= 32 ? place + 1 : 0;
  }
  if (count[1] === 0) return null;
  let at = 1;
  for (let p = 0; p < count.length; p++) {
    const here = count[p]!;
    count[p] = at;
    at += here;
  }
  const out = new Uint8Array(at);
  out[0] = BY_PLACE;
  place = 0;
  for (let i = 0; i < n; i++) {
    const c = codes[i]!;
    out[count[place]!++] = c;
    place = VALUE_OF[c]! >= 32 ? place + 1 : 0;
  }
  return out;
}

/** Each number's varint letters, written into codes from `at`: where the next begins. */
function letters(codes: Uint8Array, at: number, u: number): number {
  while (u >= 32 && u < 2147483648) {
    codes[at++] = CODES[32 + (u & 31)]!;
    u >>>= 5;
  }
  while (u >= 32) {
    codes[at++] = CODES[32 + (u % 32)]!;
    u = Math.floor(u / 32);
  }
  codes[at++] = CODES[u]!;
  return at;
}

/** The numbers in a text laid out by place, the way zig or none left them. */
function readLaidOut(text: string, count: number): number[] {
  const out = new Array<number>(count),
    // (The numbers that carry on past the letters read so far.)
    open = new Int32Array(count),
    letter = (at: number): number => {
      const c = text.charCodeAt(at),
        v = c < 128 ? VALUE_OF[c]! : -1;
      if (!(v >= 0)) throw new Error("a packed column has a stray letter among its numbers");
      return v;
    };
  let at = 1,
    m = 0;
  for (let j = 0; j < count; j++) {
    const v = letter(at++);
    if (v >= 32) {
      out[j] = v - 32;
      open[m++] = j;
    } else out[j] = v;
  }
  for (let scale = 32; m > 0; scale *= 32) {
    let kept = 0;
    for (let q = 0; q < m; q++) {
      const j = open[q]!,
        v = letter(at++);
      if (v >= 32) {
        out[j] = out[j]! + (v - 32) * scale;
        open[kept++] = j;
      } else out[j] = out[j]! + v * scale;
    }
    m = kept;
  }
  if (at !== text.length) throw new Error("a packed column's letters do not add up");
  return out;
}

/** The numbers in a text of varints (signed: zigzagged, as zig wrote them). */
function readVarints(text: string, signed: boolean): number[] {
  // (Counted first, by the letters that end a number: A–Z and a–f.)
  let count = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if ((c >= 65 && c <= 90) || (c >= 97 && c <= 102)) count++;
  }
  if (text.charCodeAt(0) === BY_PLACE) {
    const laid = readLaidOut(text, count);
    if (signed)
      for (let j = 0; j < count; j++) {
        const value = laid[j]!;
        laid[j] = value % 2 === 0 ? value / 2 : -(value + 1) / 2;
      }
    return laid;
  }
  const out = new Array<number>(count);
  let value = 0,
    scale = 1,
    at = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i),
      v = c < 128 ? VALUE_OF[c]! : -1;
    if (v < 0) throw new Error(`a packed column has ${JSON.stringify(text[i])} among its numbers`);
    if (v >= 32) {
      value += (v - 32) * scale;
      scale *= 32;
      continue;
    }
    value += v * scale;
    out[at++] = signed ? (value % 2 === 0 ? value / 2 : -(value + 1) / 2) : value;
    value = 0;
    scale = 1;
  }
  if (scale !== 1) throw new Error("a packed column ends inside a number");
  return out;
}

/**
 * An object's keys if JSON keeps it as a plain object, every key with its value (none undefined,
 * a function or a symbol, which JSON leaves out) and none of them `__proto__`; null otherwise,
 * and the object is kept as it is, for JSON to write as it always would.
 */
function plainKeys(v: object): string[] | null {
  const proto = Object.getPrototypeOf(v) as unknown;
  if (proto !== Object.prototype && proto !== null) return null;
  const keys = Object.keys(v);
  for (const key of keys) {
    const x = (v as Record<string, unknown>)[key];
    if (key === "__proto__" || x === undefined || typeof x === "function" || typeof x === "symbol")
      return null;
  }
  return keys;
}

/** Whole numbers into `out`: as themselves or as each less the one before, whichever is shorter. */
function packInts(values: ArrayLike<number>, out: Record<string, unknown>): void {
  // (Its letters counted first, then written into exactly as many: a late save packs ten million numbers.)
  const n = values.length;
  let plain = 0,
    steps = 0,
    before = 0;
  for (let j = 0; j < n; j++) {
    const v = values[j]!,
      d = v - before,
      z = v < 0 ? -2 * v - 1 : 2 * v,
      y = d < 0 ? -2 * d - 1 : 2 * d;
    plain += z < 32 ? 1 : z < 1024 ? 2 : z < 32768 ? 3 : width(z);
    steps += y < 32 ? 1 : y < 1024 ? 2 : y < 32768 ? 3 : width(y);
    before = v;
  }
  const delta = steps < plain,
    codes = new Uint8Array(delta ? steps : plain);
  let at = 0;
  before = 0;
  if (delta)
    for (let j = 0; j < n; j++) {
      const v = values[j]!;
      at = letters(codes, at, zig(v - before));
      before = v;
    }
  else for (let j = 0; j < n; j++) at = letters(codes, at, zig(values[j]!));
  if (delta) out.d = lettersText(codes, at);
  else out.i = lettersText(codes, at);
}

function unpackInts(p: Packed): number[] {
  if (p.d === undefined) return readVarints(p.i ?? "", true);
  const values = readVarints(p.d, true);
  for (let j = 1; j < values.length; j++) values[j] = values[j]! + values[j - 1]!;
  return values;
}

/** A reference: `kind:a:b`, its parts written without leading zeros. */
const REF = /^([a-z]{2,5}):(0|[1-9][0-9]{0,9}):(0|[1-9][0-9]{0,9})$/;

function packStrings(values: readonly string[], words?: Words): StringTable {
  const at = new Map<string, number>(),
    places: number[] = new Array<number>(values.length),
    entries: string[] = [];
  for (let j = 0; j < values.length; j++) {
    const v = values[j]!;
    let p = at.get(v);
    if (p === undefined) {
      at.set(v, (p = entries.length));
      entries.push(v);
    }
    places[j] = p;
  }
  const x: Record<string, unknown> = { n: places.length },
    kinds: string[] = [],
    kindAt = new Map<string, number>(),
    last: number[] = [],
    marks: number[] = [],
    steps = new Varints(entries.length * 2),
    w: string[] = [];
  for (const entry of entries) {
    const m = REF.exec(entry),
      a = m ? Number(m[2]) : 0,
      b = m ? Number(m[3]) : 0,
      number = a * TWO32 + b;
    if (!m || a >= TWO32 || b >= TWO32 || number > MAX_INT) {
      marks.push(-1);
      w.push(entry);
      continue;
    }
    let k = kindAt.get(m[1]!);
    if (k === undefined) {
      kindAt.set(m[1]!, (k = kinds.length));
      kinds.push(m[1]!);
      last.push(0);
    }
    marks.push(k);
    steps.push(zig(number - last[k]!));
    last[k] = number;
  }
  packInts(places, x);
  const plain = (t: Record<string, unknown>): void => {
    if (!words) {
      t.w = w;
      return;
    }
    const ids = new Varints(w.length * 3);
    for (const entry of w) ids.push(words.idOf(entry));
    t.g = ids.text();
  };
  if (!kinds.length) {
    const t: Record<string, unknown> = { x };
    plain(t);
    return t as StringTable;
  }
  const t: Record<string, unknown> = { f: kinds, b: steps.text(), x };
  if (kinds.length > 1 || w.length) {
    const h = new Varints(marks.length);
    for (const k of marks) h.push(k < 0 ? kinds.length : k);
    t.h = h.text();
  }
  if (w.length) plain(t);
  return t as StringTable;
}

function unpackStrings(t: StringTable, words?: Words): string[] {
  const rest: readonly string[] =
    t.g !== undefined
      ? readVarints(t.g, false).map((id) => wordsOf(words).wordOf(id))
      : (t.w ?? []);
  let entries: readonly string[];
  if (!t.f) entries = rest;
  else {
    const kinds = t.f,
      steps = readVarints(t.b ?? "", true),
      marks = t.h !== undefined ? readVarints(t.h, false) : null,
      last = kinds.map(() => 0),
      made: string[] = [];
    let s = 0,
      r = 0;
    for (let e = 0, count = marks ? marks.length : steps.length; e < count; e++) {
      const k = marks ? marks[e]! : 0;
      if (k >= kinds.length) {
        made.push(rest[r++]!);
        continue;
      }
      const number = (last[k] = last[k]! + steps[s++]!);
      made.push(`${kinds[k]}:${Math.floor(number / TWO32)}:${number % TWO32}`);
    }
    entries = made;
  }
  const places = unpackList(t.x, words) as number[],
    out = new Array<string>(places.length);
  for (let j = 0; j < places.length; j++) {
    const v = entries[places[j]!];
    if (v === undefined) throw new Error("a packed column names a string it does not hold");
    out[j] = v;
  }
  return out;
}

function wordsOf(words: Words | undefined): Words {
  if (!words) throw new Error("a packed list names words it was not given");
  return words;
}

/** How many places a whole number is shifted to make each of these numbers whole, or -1. */
function decimalPlaces(values: readonly number[]): number {
  let e = 1,
    scale = 10;
  for (let j = 0; j < values.length; j++) {
    const v = values[j]!;
    while (e <= MOST_PLACES && Math.round(v * scale) / scale !== v) {
      e++;
      scale *= 10;
    }
    if (e > MOST_PLACES || Math.abs(v * scale) > MAX_INT) return -1;
  }
  return e;
}

/** Ten to each power of places a column may have (MOST_PLACES at most). */
export const TENS = [1, 10, 100, 1000, 10_000, 100_000, 1_000_000];

/** Numbers not whole: see FloatColumn. */
function packFloats(values: readonly number[]): FloatColumn {
  const e = decimalPlaces(values),
    out: Record<string, unknown> = {};
  if (e > 0) {
    const scale = TENS[e]!;
    out.e = e;
    packInts(
      values.map((v) => Math.round(v * scale)),
      out,
    );
    return out as FloatColumn;
  }
  const tops = new Array<number>(values.length),
    low = new Uint8Array(values.length * 8);
  for (let j = 0; j < values.length; j++) {
    const v = values[j]!,
      hi = highWord(v),
      lo = lowWord(v),
      // (Forty-eight bits: the high word's lower sixteen, then the low word, six bits to a letter.)
      a = hi & 0xffff;
    tops[j] = hi >>> 16;
    const at = j * 8;
    low[at] = CODES[a >>> 10]!;
    low[at + 1] = CODES[(a >>> 4) & 63]!;
    low[at + 2] = CODES[((a & 15) << 2) | (lo >>> 30)]!;
    low[at + 3] = CODES[(lo >>> 24) & 63]!;
    low[at + 4] = CODES[(lo >>> 18) & 63]!;
    low[at + 5] = CODES[(lo >>> 12) & 63]!;
    low[at + 6] = CODES[(lo >>> 6) & 63]!;
    low[at + 7] = CODES[lo & 63]!;
  }
  packInts(tops, out);
  out.l = ASCII.decode(low);
  return out as FloatColumn;
}

function unpackFloats(f: FloatColumn): number[] {
  const ints = unpackInts(f as Packed);
  if (f.e !== undefined) {
    const scale = TENS[f.e]!;
    for (let j = 0; j < ints.length; j++) ints[j] = ints[j]! / scale;
    return ints;
  }
  const text = f.l ?? "";
  if (text.length !== ints.length * 8) throw new Error("a packed column's numbers do not add up");
  const letter = (at: number): number => {
    const c = text.charCodeAt(at),
      v = c < 128 ? VALUE_OF[c]! : -1;
    if (v < 0) throw new Error("a packed column has a stray letter among its numbers");
    return v;
  };
  for (let j = 0; j < ints.length; j++) {
    const at = j * 8,
      a = (letter(at) << 10) | (letter(at + 1) << 4) | (letter(at + 2) >>> 2),
      lo =
        (((letter(at + 2) & 3) * 1073741824) >>> 0) +
        ((letter(at + 3) << 24) |
          (letter(at + 4) << 18) |
          (letter(at + 5) << 12) |
          (letter(at + 6) << 6) |
          letter(at + 7));
    ints[j] = fromWords(ints[j]! * 65536 + a, lo);
  }
  return ints;
}

/**
 * A list of JSON values packed by column (see Packed): unpackList gives back the list that
 * JSON.parse(JSON.stringify(values)) would. With `words` its plain strings and its keys are kept
 * by their numbers there, and it is read with them.
 */
export function packList(values: readonly unknown[], words?: Words): Packed {
  const steps = packSteps(values, words, Infinity);
  for (;;) {
    const r = steps.next();
    if (r.done) return r.value;
  }
}

/** How many values a step of packListSteps reads at the most where it reads them one by one. */
const STEP_VALUES = 16384;

/**
 * packList, a step yielded after each of its columns and every so many values it reads one by one: what it returns is what
 * packList gives, letter for letter (it is packList). A save packs a store's long lists so, where packing one whole was a
 * step of 0.1 to 0.4 s inside a pump (history.events, town.fabric).
 */
export function packListSteps(
  values: readonly unknown[],
  words?: Words,
): Generator<void, Packed, void> {
  return packSteps(values, words, STEP_VALUES);
}

function* packSteps(
  values: readonly unknown[],
  words: Words | undefined,
  every: number,
): Generator<void, Packed, void> {
  // (A long list of small whole numbers, as most of a late save's are, told so in one look at each: kept as any
  // list of whole numbers is.)
  if (values.length >= 64 && smallInts(values)) {
    const out: Record<string, unknown> = { n: values.length };
    packInts(values as readonly number[], out);
    return out as Packed;
  }
  const n = values.length,
    out: Record<string, unknown> = { n },
    kinds = new Uint8Array(n),
    // (Each object's keys, as they were read: the objects' shapes.)
    shapes: string[][] = [];
  let seen = 0;
  for (let j = 0; j < n; j++) {
    if (j % every === every - 1) yield;
    const v = values[j];
    let k = RAW;
    if (typeof v === "number")
      k =
        Number.isSafeInteger(v) && Math.abs(v) <= MAX_INT ? INT : Number.isFinite(v) ? FLOAT : RAW;
    else if (typeof v === "string") k = STR;
    else if (typeof v === "object" && v !== null)
      // (A store's long column of numbers may be kept in an array of numbers made for it: read as the list it would be.)
      if (Array.isArray(v) || v instanceof Float64Array || v instanceof Int32Array) k = ARR;
      else {
        const keys = plainKeys(v);
        if (keys) {
          k = OBJ;
          shapes.push(keys);
        }
      }
    kinds[j] = k;
    seen |= 1 << k;
  }
  if (!n) return out as Packed;
  const one = (seen & (seen - 1)) === 0,
    of = <T>(kind: number): T[] =>
      (one ? values : values.filter((_, j) => kinds[j] === kind)) as T[];
  if (!one) {
    const marks = new Varints(n);
    for (let j = 0; j < n; j++) marks.push(kinds[j]!);
    out.k = marks.text();
  }
  if (seen & (1 << INT)) packInts(of<number>(INT), out);
  if (seen & (1 << STR)) out.s = packStrings(of<string>(STR), words);
  if (seen & ((1 << INT) | (1 << STR))) yield;
  if (seen & (1 << OBJ))
    yield* packObjects(of<Record<string, unknown>>(OBJ), shapes, out, words, every);
  if (seen & (1 << ARR)) yield* packArrays(of<unknown[]>(ARR), out, words, every);
  if (seen & (1 << RAW)) out.r = of<unknown>(RAW);
  if (seen & (1 << FLOAT)) out.f = packFloats(of<number>(FLOAT));
  return out as Packed;
}

/** Whether every value is a whole number of 31 bits or fewer either way (so a whole number packList keeps as one). */
function smallInts(values: readonly unknown[]): boolean {
  for (let j = 0; j < values.length; j++) {
    const v = values[j];
    if (typeof v !== "number" || (v | 0) !== v || Object.is(v, -0)) return false;
  }
  return true;
}

/** Objects by shape (their keys, in order), each shape's values a column for each key. */
function* packObjects(
  objects: readonly Record<string, unknown>[],
  keysOf: readonly string[][],
  out: Record<string, unknown>,
  words: Words | undefined,
  every: number,
): Generator<void, void, void> {
  const shapes: string[][] = [],
    shapeAt = new Map<string, number>(),
    columns: unknown[][][] = [],
    marks = new Varints(objects.length);
  let last = -1;
  for (let j = 0; j < objects.length; j++) {
    if (j % every === every - 1) yield;
    const v = objects[j]!,
      keys = keysOf[j]!;
    let s = last;
    if (s < 0 || !sameKeys(keys, shapes[s]!)) {
      const id = JSON.stringify(keys);
      s = shapeAt.get(id) ?? -1;
      if (s < 0) {
        shapeAt.set(id, (s = shapes.length));
        shapes.push(keys);
        columns.push(keys.map(() => []));
      }
    }
    last = s;
    const cols = columns[s]!;
    for (let q = 0; q < keys.length; q++) cols[q]!.push(v[keys[q]!]);
    marks.push(s);
  }
  // (By their numbers in the words given: each list of a block need not spell its keys.)
  out.o = words ? shapes.map((keys) => keys.map((key) => words.idOf(key))) : shapes;
  if (shapes.length > 1) out.g = marks.text();
  const c: Packed[][] = [];
  for (const cols of columns) {
    const packed: Packed[] = [];
    for (const col of cols) {
      packed.push(yield* packSteps(col, words, every));
      yield;
    }
    c.push(packed);
  }
  out.c = c;
}

function sameKeys(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let j = 0; j < a.length; j++) if (a[j] !== b[j]) return false;
  return true;
}

/**
 * Arrays as their lengths and their items: short ones a column for each place (the first items of
 * all, then the second …), as pairs and rows of counts are read; long ones as one list.
 */
function* packArrays(
  arrays: readonly unknown[][],
  out: Record<string, unknown>,
  words: Words | undefined,
  every: number,
): Generator<void, void, void> {
  const lengths = new Varints(arrays.length);
  let most = 0,
    total = 0;
  for (const a of arrays) {
    lengths.push(a.length);
    most = Math.max(most, a.length);
    total += a.length;
  }
  out.a = lengths.text();
  // (A hole is read as undefined, which JSON writes as null, as it would in the array.)
  if (most > TUPLE) {
    // (One array is its own items: a store's long column, not copied.)
    // (An array of numbers made for it has none: asking of each place in one whether it is there is slow.)
    if (arrays.length === 1 && (arrays[0] instanceof Int32Array || arrays[0] instanceof Float64Array || !hasHoles(arrays[0]!))) {
      out.e = yield* packSteps(arrays[0]!, words, every);
      return;
    }
    // Town runs and buildings arrive as parallel integer columns. Avoid expanding
    // millions of them into a boxed array and checking their type a second time.
    if (arrays.every((a) => a instanceof Int32Array)) {
      const flat = new Int32Array(total);
      let offset = 0;
      for (const a of arrays) {
        flat.set(a as unknown as Int32Array, offset);
        offset += a.length;
      }
      const ints = { n: total };
      packInts(flat, ints);
      out.e = ints;
      return;
    }
    const items = new Array<unknown>(total);
    let at = 0;
    for (const a of arrays) for (let j = 0; j < a.length; j++) items[at++] = a[j];
    out.e = yield* packSteps(items, words, every);
    return;
  }
  const places: unknown[][] = Array.from({ length: most }, () => []);
  for (const a of arrays) for (let j = 0; j < a.length; j++) places[j]!.push(a[j]);
  const t: Packed[] = [];
  for (const place of places) {
    t.push(yield* packSteps(place, words, every));
    yield;
  }
  out.t = t;
}

/** Whether an array has holes (which a copy reads as undefined). */
function hasHoles(a: readonly unknown[]): boolean {
  for (let j = 0; j < a.length; j++) if (!(j in a)) return true;
  return false;
}

/**
 * The numbers of the words a list packed with them names (its plain strings and its keys), each added to `into`: what of a
 * Words a save must spell out for the list to read back.
 */
export function wordsNamed(p: Packed, into: Set<number>): void {
  if (p.s?.g !== undefined) for (const id of readVarints(p.s.g, false)) into.add(id);
  if (p.o)
    for (const keys of p.o) for (const key of keys) if (typeof key === "number") into.add(key);
  if (p.c) for (const cols of p.c) for (const col of cols) wordsNamed(col, into);
  if (p.t) for (const place of p.t) wordsNamed(place, into);
  if (p.e) wordsNamed(p.e, into);
}

/** The values packList packed (with the words they were packed with, if any). */
export function unpackList(p: Packed, words?: Words): unknown[] {
  const n = p.n,
    kinds = p.k !== undefined ? readVarints(p.k, false) : null,
    only = kinds
      ? -1
      : p.i !== undefined || p.d !== undefined
        ? INT
        : p.s
          ? STR
          : p.o
            ? OBJ
            : p.a !== undefined
              ? ARR
              : p.f
                ? FLOAT
                : RAW;
  if (kinds && kinds.length !== n) throw new Error("a packed column's kinds are not its values'");
  const counts = [0, 0, 0, 0, 0, 0];
  if (kinds) for (const k of kinds) counts[k]!++;
  else if (n) counts[only] = n;
  const from = (k: number): unknown[] => {
    if (!counts[k]) return [];
    const got =
      k === INT
        ? unpackInts(p)
        : k === STR
          ? unpackStrings(p.s!, words)
          : k === OBJ
            ? unpackObjects(p, counts[k], words)
            : k === ARR
              ? unpackArrays(p, words)
              : k === FLOAT
                ? unpackFloats(p.f!)
                : [...(p.r ?? [])];
    if (got.length !== counts[k]) throw new Error("a packed column's values do not add up");
    return got;
  };
  if (!kinds) return from(only);
  const lists = [0, 1, 2, 3, 4, 5].map(from),
    out = new Array<unknown>(n),
    next = [0, 0, 0, 0, 0, 0];
  for (let j = 0; j < n; j++) {
    const k = kinds[j]!;
    out[j] = lists[k]![next[k]!++];
  }
  return out;
}

function unpackObjects(p: Packed, count: number, words?: Words): Record<string, unknown>[] {
  const shapes = (p.o! as readonly (readonly (string | number)[])[]).map((keys) =>
      keys.map((key) => (typeof key === "number" ? wordsOf(words).wordOf(key) : key)),
    ),
    columns = p.c!.map((cols) => cols.map((col) => unpackList(col, words))),
    marks = p.g !== undefined ? readVarints(p.g, false) : null,
    next = shapes.map(() => 0),
    out = new Array<Record<string, unknown>>(count);
  for (let j = 0; j < count; j++) {
    const s = marks ? marks[j]! : 0,
      keys = shapes[s]!,
      cols = columns[s]!,
      at = next[s]!++,
      v: Record<string, unknown> = {};
    for (let q = 0; q < keys.length; q++) {
      const key = keys[q]!;
      // (packList never writes it, but read as JSON reads it: a key of its own, not the prototype.)
      if (key === "__proto__")
        Object.defineProperty(v, key, {
          value: cols[q]![at],
          enumerable: true,
          writable: true,
          configurable: true,
        });
      else v[key] = cols[q]![at];
    }
    out[j] = v;
  }
  return out;
}

function unpackArrays(p: Packed, words?: Words): unknown[][] {
  const lengths = readVarints(p.a!, false),
    out = new Array<unknown[]>(lengths.length);
  if (p.e) {
    const all = unpackList(p.e, words);
    let at = 0;
    for (let j = 0; j < lengths.length; j++) {
      const n = lengths[j]!;
      out[j] = all.slice(at, at + n);
      at += n;
    }
    return out;
  }
  const places = (p.t ?? []).map((place) => unpackList(place, words)),
    next = places.map(() => 0);
  for (let j = 0; j < lengths.length; j++) {
    const n = lengths[j]!,
      a = new Array<unknown>(n);
    for (let q = 0; q < n; q++) a[q] = places[q]![next[q]!++];
    out[j] = a;
  }
  return out;
}
