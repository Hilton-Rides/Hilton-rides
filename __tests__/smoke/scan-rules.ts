/**
 * Pure source-scan rules for the premium-redesign smoke suite (task 14.5).
 *
 * Every rule takes a file path (workspace-relative, forward slashes) and the
 * file contents and returns the violations it finds. No rule reads the file
 * system, so each one is unit-tested on good and bad samples in
 * `scan-rules.test.ts`; `redesign-smoke.test.ts` applies them to `app/` and
 * `components/`.
 *
 * These are lexical heuristics, not a TypeScript parser. Known limits are
 * documented on each rule.
 */

export interface Violation {
  file: string;
  line: number;
  rule: string;
  text: string;
}

/** One allowed exception: exact file plus a pattern the offending line must match. */
export interface AllowEntry {
  file: string;
  linePattern: RegExp;
}

// ---------------------------------------------------------------------------
// Lexer: mask comments and string contents so rules only see code.
// ---------------------------------------------------------------------------

/** Words after which a quote or slash starts a literal rather than JSX text or division. */
const LITERAL_KEYWORDS = new Set([
  "return",
  "case",
  "typeof",
  "in",
  "of",
  "else",
  "from",
  "import",
  "export",
  "default",
  "await",
  "yield",
  "void",
  "delete",
  "throw",
  "new",
]);

const IDENT_CHAR = /[A-Za-z0-9_$]/;

/** Previous non-whitespace character before `i`, and the identifier ending there. */
function previousToken(src: string, i: number): { char: string; word: string } {
  let j = i - 1;
  while (j >= 0 && /\s/.test(src[j])) j--;
  if (j < 0) return { char: "", word: "" };
  const char = src[j];
  if (!IDENT_CHAR.test(char)) return { char, word: "" };
  let k = j;
  while (k >= 0 && IDENT_CHAR.test(src[k])) k--;
  return { char, word: src.slice(k + 1, j + 1) };
}

/**
 * A quote starts a string literal unless it directly follows an identifier,
 * a closing bracket or a number. That keeps apostrophes in JSX text
 * ("We're") from being read as strings.
 */
function quoteStartsString(src: string, i: number): boolean {
  const { char, word } = previousToken(src, i);
  if (char === "") return true;
  if (word) return LITERAL_KEYWORDS.has(word);
  return char !== ")" && char !== "]";
}

/** A slash starts a regex literal only after an operator, an opening bracket or a keyword. */
function slashStartsRegex(src: string, i: number): boolean {
  const { char, word } = previousToken(src, i);
  if (char === "") return true;
  if (word) return LITERAL_KEYWORDS.has(word);
  return "(,=:[!&|?;{+-*%~^".includes(char);
}

/**
 * Returns `src` with comments and string/template/regex literal text replaced
 * by spaces. Newlines and the length are preserved, so offsets and line
 * numbers still line up. Template `${...}` expressions are kept as code.
 */
export function maskSource(src: string): string {
  const out = src.split("");
  const blank = (from: number, to: number) => {
    for (let k = from; k < to; k++) if (out[k] !== "\n" && out[k] !== "\r") out[k] = " ";
  };
  // Stack of open template literals; each entry counts the code braces opened
  // inside its current `${ }` expression.
  const templates: number[] = [];
  let i = 0;
  const n = src.length;

  const scanTemplateText = (): void => {
    // Called at the first char after an opening backtick or a closing `}` of `${}`.
    const start = i;
    while (i < n) {
      const c = src[i];
      if (c === "\\") {
        i += 2;
        continue;
      }
      if (c === "`") {
        blank(start, i);
        templates.pop();
        i++;
        return;
      }
      if (c === "$" && src[i + 1] === "{") {
        blank(start, i);
        templates[templates.length - 1] = 0;
        i += 2;
        return;
      }
      i++;
    }
    blank(start, n);
  };

  while (i < n) {
    const c = src[i];
    const next = src[i + 1];
    if (c === "/" && next === "*") {
      const end = src.indexOf("*/", i + 2);
      const stop = end === -1 ? n : end + 2;
      blank(i, stop);
      i = stop;
      continue;
    }
    // `//` after `:` is a URL in JSX text (https://...), not a comment.
    if (c === "/" && next === "/" && src[i - 1] !== ":") {
      let stop = src.indexOf("\n", i);
      if (stop === -1) stop = n;
      blank(i, stop);
      i = stop;
      continue;
    }
    if ((c === '"' || c === "'") && quoteStartsString(src, i)) {
      let j = i + 1;
      while (j < n && src[j] !== c && src[j] !== "\n") j += src[j] === "\\" ? 2 : 1;
      blank(i + 1, Math.min(j, n));
      i = j + 1;
      continue;
    }
    if (c === "`") {
      templates.push(0);
      i++;
      scanTemplateText();
      continue;
    }
    if (c === "/" && slashStartsRegex(src, i)) {
      let j = i + 1;
      let inClass = false;
      while (j < n && src[j] !== "\n") {
        if (src[j] === "\\") {
          j += 2;
          continue;
        }
        if (src[j] === "[") inClass = true;
        else if (src[j] === "]") inClass = false;
        else if (src[j] === "/" && !inClass) break;
        j++;
      }
      if (j < n && src[j] === "/") {
        blank(i + 1, j);
        i = j + 1;
        continue;
      }
      // Not a regex after all (no closing slash on the line).
      i++;
      continue;
    }
    if (templates.length > 0) {
      if (c === "{") templates[templates.length - 1]++;
      else if (c === "}") {
        if (templates[templates.length - 1] === 0) {
          i++;
          scanTemplateText();
          continue;
        }
        templates[templates.length - 1]--;
      }
    }
    i++;
  }
  return out.join("");
}

function lineOf(src: string, offset: number): number {
  let line = 1;
  for (let k = 0; k < offset && k < src.length; k++) if (src[k] === "\n") line++;
  return line;
}

function lineText(src: string, line: number): string {
  return (src.split(/\r?\n/)[line - 1] ?? "").trim();
}

function isAllowed(file: string, text: string, allow: readonly AllowEntry[]): boolean {
  return allow.some((a) => a.file === file && a.linePattern.test(text));
}

/** Lines whose first code character starts a comment (`//`, `/*`, ` *`). */
const COMMENT_LINE = /^\s*(?:\*|\/\/|\/\*|\{\s*\/\*)/;

// ---------------------------------------------------------------------------
// Rule: hardcoded colours (Req 1.8)
// ---------------------------------------------------------------------------

const PALETTE =
  "(?:gray|slate|zinc|neutral|stone|red|green|blue|yellow|amber|orange|purple|indigo|emerald|teal|cyan|pink|rose|lime|sky|violet|fuchsia)";
const COLOUR_UTILITY =
  "(?:text|bg|border|ring|ring-offset|divide|fill|stroke|from|via|to|outline|shadow|accent|caret|decoration|placeholder)";

const COLOUR_PATTERNS: [string, RegExp][] = [
  ["hex colour", /#[0-9a-fA-F]{3,8}\b/],
  ["literal rgb()/hsl() colour", /\b(?:rgba?|hsla?)\(\s*\d/],
  ["Tailwind palette colour", new RegExp(`(?<![\\w-])${COLOUR_UTILITY}-${PALETTE}-\\d{2,3}\\b`)],
  ["black/white utility", new RegExp(`(?<![\\w-])${COLOUR_UTILITY}-(?:black|white)\\b`)],
];

/**
 * Flags hex, rgb()/hsl() literals and Tailwind palette or black/white
 * utilities. Scans raw lines (colours live inside class strings), skipping
 * comment lines. Limit: CSS named colours in inline styles (`color: "red"`)
 * are not detected.
 */
export function findHardcodedColours(
  file: string,
  src: string,
  allow: readonly AllowEntry[] = [],
): Violation[] {
  const found: Violation[] = [];
  src.split(/\r?\n/).forEach((raw, idx) => {
    if (COMMENT_LINE.test(raw)) return;
    const text = raw.trim();
    for (const [rule, pattern] of COLOUR_PATTERNS) {
      if (pattern.test(raw) && !isAllowed(file, text, allow)) {
        found.push({ file, line: idx + 1, rule, text });
      }
    }
  });
  return found;
}

// ---------------------------------------------------------------------------
// Rule: hardcoded vehicle records (Req 14.9)
// ---------------------------------------------------------------------------

const RECORD_FIELDS: [string, RegExp][] = [
  ["brand", /\b(?:brand|make)\s*:\s*(["'`])(?!\1)/],
  ["model", /\bmodel\s*:\s*(["'`])(?!\1)/],
  ["price", /\b(?:price|pricePerDay|price_per_day|dailyRate|daily_rate)\s*:\s*[1-9]/],
];

/**
 * Flags object literals that hardcode at least two of: a non-empty literal
 * brand/make, a non-empty literal model, or a positive numeric price. Values
 * read from data (`brand: v.brand`) and empty form defaults (`brand: ""`,
 * `price_per_day: 0`) do not count. Each brace-delimited object is checked on
 * its own (nested objects included). Limit: records split across spread
 * helpers or built from arrays of tuples are not detected.
 */
export function findHardcodedVehicleRecords(file: string, src: string): Violation[] {
  const masked = maskSource(src);
  const found: Violation[] = [];
  const stack: number[] = [];
  for (let i = 0; i < masked.length; i++) {
    if (masked[i] === "{") stack.push(i);
    else if (masked[i] === "}" && stack.length > 0) {
      const start = stack.pop() as number;
      // Only the object's own text: drop nested `{...}` so a parent is not
      // flagged for a child's fields.
      const body = ownText(src, masked, start + 1, i);
      const hits = RECORD_FIELDS.filter(([, re]) => re.test(body)).map(([name]) => name);
      if (hits.length >= 2) {
        const line = lineOf(src, start);
        found.push({
          file,
          line,
          rule: `hardcoded vehicle record (${hits.join(", ")})`,
          text: lineText(src, line),
        });
      }
    }
  }
  return found;
}

/** Original text between `from` and `to` with nested brace blocks removed. */
function ownText(src: string, masked: string, from: number, to: number): string {
  let depth = 0;
  let out = "";
  for (let k = from; k < to; k++) {
    if (masked[k] === "{") depth++;
    if (depth === 0) out += src[k];
    if (masked[k] === "}") depth--;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Rule: emoji / pictographs (Req 14.10)
// ---------------------------------------------------------------------------

/** Text symbols that Unicode also classes as pictographic but are not icons. */
const ALLOWED_SYMBOLS = new Set(["\u00A9", "\u00AE", "\u2122"]); // © ® ™

const PICTOGRAPH = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]/gu;

/**
 * Flags emoji and Unicode pictographs anywhere outside comment lines,
 * including JSX text and strings. © ® ™ are allowed. Limit: escaped code
 * points (`"\u{1F697}"`) are not decoded.
 */
export function findEmojiIcons(file: string, src: string): Violation[] {
  const found: Violation[] = [];
  src.split(/\r?\n/).forEach((raw, idx) => {
    if (COMMENT_LINE.test(raw)) return;
    const chars = [...raw.matchAll(PICTOGRAPH)].map((m) => m[0]).filter((c) => !ALLOWED_SYMBOLS.has(c));
    if (chars.length > 0) {
      found.push({ file, line: idx + 1, rule: `emoji/pictograph ${chars.join(" ")}`, text: raw.trim() });
    }
  });
  return found;
}

// ---------------------------------------------------------------------------
// Rule: suppressHydrationWarning only on <html> in app/layout.tsx (Req 23.6)
// ---------------------------------------------------------------------------

export const ROOT_LAYOUT = "app/layout.tsx";

/**
 * Flags every `suppressHydrationWarning` in code except one placed on the
 * `<html>` element of `app/layout.tsx`. The owning element is the nearest
 * preceding `<tag` in the masked source.
 */
export function findSuppressHydrationWarning(file: string, src: string): Violation[] {
  const masked = maskSource(src);
  const found: Violation[] = [];
  const re = /\bsuppressHydrationWarning\b/g;
  for (const m of masked.matchAll(re)) {
    const before = masked.slice(0, m.index);
    const tags = [...before.matchAll(/<([A-Za-z][\w.]*)/g)];
    const tag = tags.length > 0 ? tags[tags.length - 1][1] : "";
    if (file === ROOT_LAYOUT && tag === "html") continue;
    const line = lineOf(src, m.index ?? 0);
    found.push({
      file,
      line,
      rule: `suppressHydrationWarning on <${tag || "?"}>`,
      text: lineText(src, line),
    });
  }
  return found;
}

// ---------------------------------------------------------------------------
// Rule: no browser API / random / current time during render (Req 23.3-23.5)
// ---------------------------------------------------------------------------

const RENDER_HAZARDS: [string, RegExp][] = [
  ["Math.random", /\bMath\.random\s*\(/g],
  ["crypto random", /\bcrypto\.(?:randomUUID|getRandomValues)\s*\(/g],
  ["Date.now", /\bDate\.now\s*\(/g],
  ["new Date()", /\bnew\s+Date\s*\(\s*\)/g],
  // A bare global, not a property (`e.window`) and not a `typeof` guard.
  ["window", /(?<![\w$.])(?<!typeof\s+)window\b/g],
  ["document", /(?<![\w$.])(?<!typeof\s+)document\b(?!\s*:)/g],
  ["localStorage", /(?<![\w$.])(?<!typeof\s+)localStorage\b/g],
  ["sessionStorage", /(?<![\w$.])(?<!typeof\s+)sessionStorage\b/g],
  ["matchMedia", /(?<![\w$.])(?<!typeof\s+)matchMedia\b/g],
];

/** Hooks whose function argument runs during render. */
const RENDER_TIME_HOOK = /\b(?:useState|useMemo|useReducer)\s*(?:<[^()]*>)?\(\s*$/;

interface FnRange {
  /** Offset where the function starts (parameter list or `function` keyword). */
  start: number;
  bodyStart: number;
  bodyEnd: number;
  name: string;
}

/** Index of the bracket matching the opener at `open`, or -1. */
function matchForward(masked: string, open: number): number {
  const pairs: Record<string, string> = { "(": ")", "[": "]", "{": "}" };
  const stack: string[] = [];
  for (let k = open; k < masked.length; k++) {
    const c = masked[k];
    if (c in pairs) stack.push(pairs[c]);
    else if (c === ")" || c === "]" || c === "}") {
      if (stack.pop() !== c) return -1;
      if (stack.length === 0) return k;
    }
  }
  return -1;
}

function matchBackward(masked: string, close: number): number {
  const pairs: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
  const stack: string[] = [];
  for (let k = close; k >= 0; k--) {
    const c = masked[k];
    if (c in pairs) stack.push(pairs[c]);
    else if (c === "(" || c === "[" || c === "{") {
      if (stack.pop() !== c) return -1;
      if (stack.length === 0) return k;
    }
  }
  return -1;
}

/** End of an expression-bodied arrow: the first `,`/`;` at depth 0 or an unmatched closer. */
function expressionEnd(masked: string, from: number): number {
  let depth = 0;
  for (let k = from; k < masked.length; k++) {
    const c = masked[k];
    if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") {
      if (depth === 0) return k;
      depth--;
    } else if ((c === "," || c === ";") && depth === 0) return k;
  }
  return masked.length;
}

/** Name bound to a function starting at `start` (`const Foo = (`, `function Foo(`). */
function bindingName(masked: string, start: number): string {
  const head = masked.slice(Math.max(0, start - 120), start);
  const m =
    /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]*)?=\s*(?:(?:React\.)?(?:forwardRef|memo)\s*(?:<[^()]*>)?\(\s*)?(?:async\s*)?$/.exec(
      head,
    );
  return m ? m[1] : "";
}

/** Every function and arrow-function body in the masked source. */
export function functionRanges(masked: string): FnRange[] {
  const ranges: FnRange[] = [];
  for (const m of masked.matchAll(/\bfunction\b\s*\*?\s*([A-Za-z_$][\w$]*)?\s*(?:<[^()]*>)?\s*\(/g)) {
    const parenOpen = (m.index ?? 0) + m[0].length - 1;
    const parenClose = matchForward(masked, parenOpen);
    if (parenClose === -1) continue;
    const bodyStart = masked.indexOf("{", parenClose);
    if (bodyStart === -1) continue;
    const bodyEnd = matchForward(masked, bodyStart);
    if (bodyEnd === -1) continue;
    const start = m.index ?? 0;
    ranges.push({ start, bodyStart, bodyEnd, name: m[1] ?? bindingName(masked, start) });
  }
  for (const m of masked.matchAll(/=>/g)) {
    const arrow = m.index ?? 0;
    // Find the parameter list start for the hook check and the binding name.
    let p = arrow - 1;
    while (p >= 0 && /\s/.test(masked[p])) p--;
    // Skip a return type annotation `): Foo =>` by locating the param list.
    let start = p;
    if (masked[p] === ")") start = matchBackward(masked, p);
    else while (start > 0 && IDENT_CHAR.test(masked[start - 1])) start--;
    if (start < 0) continue;
    const asyncMatch = /async\s*$/.exec(masked.slice(Math.max(0, start - 10), start));
    if (asyncMatch) start -= asyncMatch[0].length;
    let b = arrow + 2;
    while (b < masked.length && /\s/.test(masked[b])) b++;
    const bodyStart = b;
    const bodyEnd = masked[b] === "{" ? matchForward(masked, b) : expressionEnd(masked, b);
    if (bodyEnd === -1) continue;
    ranges.push({ start, bodyStart, bodyEnd, name: bindingName(masked, start) });
  }
  return ranges;
}

/** True when the file can run in the browser: a `"use client"` module or one that calls React hooks. */
export function isClientModule(src: string): boolean {
  if (/^\s*(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/\s*)*\s*["']use client["']/.test(src)) return true;
  return /\buse(?:State|Effect|LayoutEffect|Reducer|Ref)\s*\(/.test(maskSource(src));
}

/**
 * Flags browser globals, random values and current-time reads that run during
 * render in a client module.
 *
 * Heuristic:
 * - Only client modules are checked (`"use client"` or calling React hooks).
 *   Server Components may read the time on the server (Req 23.3).
 * - A use is "in render" when it sits at module top level or directly in a
 *   component/hook body (a top-level function named `Uppercase` or `useX`),
 *   or inside the initialiser passed to `useState`/`useMemo`/`useReducer`.
 * - Uses inside any other nested function (effects, event handlers,
 *   callbacks, timers) are allowed. `typeof window` guards are allowed.
 *
 * Limits: lowercase top-level helpers called from render are not followed;
 * a nested function invoked synchronously during render (an IIFE, `.map`
 * callback) is treated as safe; conditional render on `typeof window` is not
 * flagged.
 */
export function findRenderTimeHazards(file: string, src: string): Violation[] {
  if (!isClientModule(src)) return [];
  const masked = maskSource(src);
  const ranges = functionRanges(masked);
  const found: Violation[] = [];
  for (const [rule, re] of RENDER_HAZARDS) {
    for (const m of masked.matchAll(re)) {
      const at = m.index ?? 0;
      if (!inRender(masked, ranges, at)) continue;
      const line = lineOf(src, at);
      found.push({ file, line, rule: `${rule} during render`, text: lineText(src, line) });
    }
  }
  return found.sort((a, b) => a.line - b.line);
}

function inRender(masked: string, ranges: FnRange[], at: number): boolean {
  // A function "encloses" a use in its parameter list (defaults) or its body.
  const enclosing = ranges
    .filter((r) => r.start <= at && at <= r.bodyEnd)
    .sort((a, b) => a.start - b.start);
  if (enclosing.length === 0) return true; // module top level
  const [outer, ...inner] = enclosing;
  if (!isRenderFunctionName(outer.name)) return false;
  // Every nested function around the use must be a render-time initialiser.
  return inner.every((r) => RENDER_TIME_HOOK.test(masked.slice(Math.max(0, r.start - 60), r.start)));
}

function isRenderFunctionName(name: string): boolean {
  return /^[A-Z]/.test(name) || /^use[A-Z]/.test(name);
}

// ---------------------------------------------------------------------------
// Rule: date-fns format() uses the browser time zone (Req 23.2)
// ---------------------------------------------------------------------------

/**
 * Flags imports of date-fns `format`/`lightFormat` (they format in the
 * runtime's local time zone) and of the `formatDate` wrapper in
 * `lib/utils/date`, which delegates to date-fns. Use `lib/format/locale.ts`.
 */
export function findDateFnsFormat(file: string, src: string): Violation[] {
  const found: Violation[] = [];
  const importRe = /import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/g;
  for (const m of src.matchAll(importRe)) {
    const names = m[1].split(",").map((s) => s.trim().split(/\s+as\s+/)[0]);
    const mod = m[2];
    const bad =
      (/^date-fns(?:\/|$)/.test(mod) && names.some((n) => n === "format" || n === "lightFormat")) ||
      (/(?:^@\/|\/)lib\/utils\/date$/.test(mod) && names.includes("formatDate"));
    if (bad) {
      const line = lineOf(src, m.index ?? 0);
      found.push({ file, line, rule: `date-fns format via ${mod}`, text: lineText(src, line) });
    }
  }
  for (const m of src.matchAll(/import\s+(\w+)\s+from\s*["']date-fns\/(?:format|lightFormat)["']/g)) {
    const line = lineOf(src, m.index ?? 0);
    found.push({ file, line, rule: "date-fns format default import", text: lineText(src, line) });
  }
  return found;
}

// ---------------------------------------------------------------------------
// Rule: runtime dependencies (Req 24.7, 10.10)
// ---------------------------------------------------------------------------

/** Carousel/slider packages that would duplicate the installed Swiper. */
export const CAROUSEL_PACKAGES = [
  "embla-carousel",
  "embla-carousel-react",
  "react-slick",
  "slick-carousel",
  "keen-slider",
  "@glidejs/glide",
  "flickity",
  "react-flickity-component",
  "react-responsive-carousel",
  "@splidejs/splide",
  "@splidejs/react-splide",
  "pure-react-carousel",
  "react-multi-carousel",
  "react-alice-carousel",
  "owl.carousel",
  "react-owl-carousel",
  "nuka-carousel",
  "react-swipeable-views",
];

export interface PackageManifest {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

/**
 * Returns runtime dependencies absent from the allow-list snapshot, plus any
 * carousel package in either dependency group.
 */
export function findDependencyViolations(
  manifest: PackageManifest,
  allowedRuntime: readonly string[],
): string[] {
  const runtime = Object.keys(manifest.dependencies ?? {});
  const all = [...runtime, ...Object.keys(manifest.devDependencies ?? {})];
  const allowed = new Set(allowedRuntime);
  const problems = runtime.filter((d) => !allowed.has(d)).map((d) => `new runtime dependency: ${d}`);
  for (const d of all) {
    if (CAROUSEL_PACKAGES.includes(d)) problems.push(`carousel dependency: ${d}`);
  }
  return [...new Set(problems)];
}
