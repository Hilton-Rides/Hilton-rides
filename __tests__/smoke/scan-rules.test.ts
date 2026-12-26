/**
 * Unit tests for the smoke-suite scan rules: each rule is checked on a bad
 * sample it must flag and a good sample it must accept.
 */
import { describe, expect, it } from "vitest";
import {
  findDateFnsFormat,
  findDependencyViolations,
  findEmojiIcons,
  findHardcodedColours,
  findHardcodedVehicleRecords,
  findRenderTimeHazards,
  findSuppressHydrationWarning,
  isClientModule,
  maskSource,
} from "./scan-rules";

const F = "components/x.tsx";
const lines = (v: { line: number }[]) => v.map((x) => x.line);

describe("maskSource", () => {
  it("blanks comments and string text but keeps length and newlines", () => {
    const src = 'const a = "window"; // window\n/* document */ b();';
    const masked = maskSource(src);
    expect(masked).toHaveLength(src.length);
    expect(masked).not.toMatch(/window|document/);
    expect(masked.split("\n")).toHaveLength(2);
    expect(masked).toContain("b();");
  });

  it("keeps template expressions as code", () => {
    const masked = maskSource("const s = `a ${new Date()} b`;");
    expect(masked).toContain("new Date()");
    expect(masked).not.toContain(" a ");
  });

  it("does not treat apostrophes in JSX text or URLs as strings/comments", () => {
    const masked = maskSource("<p>We're open {x} https://x.y {window}</p>");
    expect(masked).toContain("{x}");
    expect(masked).toContain("{window}");
  });

  it("masks regex literals", () => {
    expect(maskSource("const r = /window/g;")).not.toContain("window");
  });
});

describe("findHardcodedColours", () => {
  it("flags hex, rgb/hsl literals, palette and black/white utilities", () => {
    const src = [
      'const a = "#D4AF37";',
      'style={{ color: "rgb(0, 0, 0)" }}',
      'const b = "hsla(10, 20%, 30%, 1)";',
      '<div className="bg-gray-100 text-sm">',
      '<div className="hover:text-white">',
      '<div className="from-amber-500/50">',
    ].join("\n");
    expect(lines(findHardcodedColours(F, src))).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("accepts token classes, hsl(var()) and comment lines", () => {
    const src = [
      '<div className="bg-surface text-text-primary border-border ring-ring">',
      '<div className="text-accent-gold bg-accent-gold/10 text-text-on-inverse">',
      'const c = "hsl(var(--accent-gold))";',
      "// e.g. #D4AF37 is the brand gold",
      '<a href="#fleet">Fleet</a>',
    ].join("\n");
    expect(findHardcodedColours(F, src)).toEqual([]);
  });

  it("honours allow-list entries only for the exact file and line pattern", () => {
    const src = '<svg fill="#D4AF37">';
    const allow = [{ file: F, linePattern: /^<svg fill="#D4AF37">$/ }];
    expect(findHardcodedColours(F, src, allow)).toEqual([]);
    expect(findHardcodedColours("components/other.tsx", src, allow)).toHaveLength(1);
    expect(findHardcodedColours(F, '<svg fill="#D4AF37" stroke="#000">', allow)).toHaveLength(1);
  });
});

describe("findHardcodedVehicleRecords", () => {
  it("flags object literals with literal brand/model/price fields", () => {
    const src = [
      "const cars = [",
      '  { brand: "Mercedes-Benz", model: "S-Class", price_per_day: 150000 },',
      "  {",
      '    make: "Toyota",',
      "    pricePerDay: 80000,",
      "  },",
      "];",
    ].join("\n");
    expect(lines(findHardcodedVehicleRecords(F, src))).toEqual([2, 3]);
  });

  it("accepts mapped data, empty form defaults and single literal fields", () => {
    const src = [
      "const item = { brand: v.brand, model: v.model, price: v.price_per_day };",
      'reset({ brand: "", model: "", price_per_day: 0 });',
      'const schema = { brand: { "@type": "Brand", name: v.brand }, model: v.model };',
      'const label = { model: "S-Class" };',
    ].join("\n");
    expect(findHardcodedVehicleRecords(F, src)).toEqual([]);
  });
});

describe("findEmojiIcons", () => {
  it("flags emoji and pictographs in JSX and strings", () => {
    const src = ['<option value="suv">\u{1F699} SUV</option>', 'const icon = "\u2B50";', "<span>\u{1F1F3}\u{1F1EC}</span>"].join(
      "\n",
    );
    expect(lines(findEmojiIcons(F, src))).toEqual([1, 2, 3]);
  });

  it("allows the copyright, registered and trade mark signs and comment lines", () => {
    const src = ["<p>\u00A9 2025 Hilton-Rides\u00AE \u2122</p>", "// \u{1F697} old icon removed"].join("\n");
    expect(findEmojiIcons(F, src)).toEqual([]);
  });
});

describe("findSuppressHydrationWarning", () => {
  it("allows it only on <html> in app/layout.tsx", () => {
    const layout = '<html lang="en" suppressHydrationWarning>\n<body>{children}</body></html>';
    expect(findSuppressHydrationWarning("app/layout.tsx", layout)).toEqual([]);
  });

  it("flags it on any other element or in any other file", () => {
    const body = '<html lang="en" suppressHydrationWarning>\n<body suppressHydrationWarning>';
    expect(findSuppressHydrationWarning("app/layout.tsx", body).map((v) => v.rule)).toEqual([
      "suppressHydrationWarning on <body>",
    ]);
    expect(findSuppressHydrationWarning(F, "<html suppressHydrationWarning>")).toHaveLength(1);
    expect(findSuppressHydrationWarning(F, "<time suppressHydrationWarning>{now}</time>")).toHaveLength(1);
  });

  it("ignores mentions in comments", () => {
    expect(findSuppressHydrationWarning(F, "// suppressHydrationWarning lives on <html>")).toEqual([]);
  });
});

describe("isClientModule", () => {
  it('detects "use client" and hook calls', () => {
    expect(isClientModule('"use client";\nexport function A() {}')).toBe(true);
    expect(isClientModule("/** doc */\n'use client';\n")).toBe(true);
    expect(isClientModule("export function A() { const [a] = useState(0); }")).toBe(true);
    expect(isClientModule("export default async function Page() { return <p />; }")).toBe(false);
  });
});

describe("findRenderTimeHazards", () => {
  const client = (body: string) => `"use client";\n${body}`;

  it("flags browser globals, random values and the current time in a render body", () => {
    const src = client(
      [
        "export function Card() {",
        "  const id = Math.random();",
        "  const year = new Date().getFullYear();",
        "  const w = window.innerWidth;",
        "  const t = Date.now();",
        "  return <p>{localStorage.getItem('k')}</p>;",
        "}",
      ].join("\n"),
    );
    expect(lines(findRenderTimeHazards(F, src))).toEqual([3, 4, 5, 6, 7]);
  });

  it("flags lazy useState/useMemo initialisers, default props and module scope", () => {
    const src = client(
      [
        "const mq = matchMedia('(min-width: 1px)');",
        "export const Timer = ({ now = new Date() }) => {",
        "  const [t] = useState(() => new Date());",
        "  const m = useMemo(() => document.title, []);",
        "  return null;",
        "};",
      ].join("\n"),
    );
    expect(lines(findRenderTimeHazards(F, src))).toEqual([2, 3, 4, 5]);
  });

  it("allows effects, event handlers, callbacks, typeof guards and lowercase helpers", () => {
    const src = client(
      [
        "function helper(now = new Date()) { return now; }",
        "export default function Page() {",
        "  useEffect(() => { setMin(new Date()); window.scrollTo(0, 0); }, []);",
        "  const onClick = () => localStorage.setItem('k', String(Date.now()));",
        "  function handleSubmit() { document.body.focus(); }",
        "  const id = setInterval(() => setNow(new Date()), 1000);",
        "  const ok = typeof window !== 'undefined';",
        "  return <button onClick={() => window.open('/x')}>Go</button>;",
        "}",
      ].join("\n"),
    );
    expect(findRenderTimeHazards(F, src)).toEqual([]);
  });

  it("skips server modules, which may read the time on the server", () => {
    const src = "export default async function Footer() { return <p>{new Date().getFullYear()}</p>; }";
    expect(findRenderTimeHazards(F, src)).toEqual([]);
  });

  it("ignores mentions in strings and comments", () => {
    const src = client('export function A() {\n  // new Date() here\n  return <p title="window">x</p>;\n}');
    expect(findRenderTimeHazards(F, src)).toEqual([]);
  });

  it("follows forwardRef/memo-wrapped components", () => {
    const src = client("export const B = React.forwardRef((p, ref) => {\n  const r = Math.random();\n  return null;\n});");
    expect(lines(findRenderTimeHazards(F, src))).toEqual([3]);
  });
});

describe("findDateFnsFormat", () => {
  it("flags date-fns format/lightFormat and the lib/utils/date wrapper", () => {
    const src = [
      'import { format } from "date-fns";',
      'import { addDays, format as fmt } from "date-fns";',
      "import { lightFormat } from 'date-fns/lightFormat';",
      'import { formatDate } from "@/lib/utils/date";',
      'import format2 from "date-fns/format";',
    ].join("\n");
    expect(lines(findDateFnsFormat(F, src)).sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it("accepts other date-fns helpers and the locale formatters", () => {
    const src = [
      'import { addDays, parseISO, differenceInDays } from "date-fns";',
      'import { formatDate, formatDateTime } from "@/lib/format/locale";',
      'import { calculateDays } from "@/lib/utils/date";',
    ].join("\n");
    expect(findDateFnsFormat(F, src)).toEqual([]);
  });
});

describe("findDependencyViolations", () => {
  const allowed = ["next", "react", "swiper"];

  it("accepts dependencies in the snapshot, including version changes", () => {
    expect(findDependencyViolations({ dependencies: { next: "^16", react: "^19", swiper: "^12" } }, allowed)).toEqual([]);
  });

  it("flags a new runtime dependency", () => {
    expect(findDependencyViolations({ dependencies: { next: "1", lodash: "4" } }, allowed)).toEqual([
      "new runtime dependency: lodash",
    ]);
  });

  it("flags a carousel package in runtime or dev dependencies", () => {
    expect(
      findDependencyViolations(
        { dependencies: { "embla-carousel-react": "8" }, devDependencies: { "react-slick": "1" } },
        [...allowed, "embla-carousel-react"],
      ),
    ).toEqual(["carousel dependency: embla-carousel-react", "carousel dependency: react-slick"]);
  });
});
