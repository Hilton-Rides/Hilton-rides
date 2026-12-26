// One-off heuristic scan for o->g corruption. Not part of the project.
import fs from "node:fs";
import path from "node:path";

const roots = ["app", "components", "lib", "types", "supabase", "public", "scripts", "tests", "__tests__", "emails", ".github"];
const exts = new Set([".ts", ".tsx", ".js", ".mjs", ".json", ".css", ".sql", ".yml", ".svg", ".md", ".html", ".txt", ".xml"]);
const files = [];
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".next") continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (exts.has(path.extname(e.name))) files.push(p);
  }
}
for (const r of roots) if (fs.existsSync(r)) walk(r);
for (const f of fs.readdirSync(".")) {
  if (fs.statSync(f).isFile() && exts.has(path.extname(f))) files.push(f);
}

const counts = new Map();
const where = new Map();
for (const f of files) {
  const text = fs.readFileSync(f, "utf8");
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    for (const m of line.matchAll(/[A-Za-z]{3,}/g)) {
      const w = m[0];
      counts.set(w, (counts.get(w) ?? 0) + 1);
      if (w.includes("g") || w.includes("G")) {
        if (!where.has(w)) where.set(w, []);
        where.get(w).push(`${f}:${i + 1}`);
      }
    }
  });
}

const hits = [];
for (const [w, locs] of where) {
  const c = counts.get(w);
  if (c > 3) continue;
  // try each single g->o and all g->o
  const variants = new Set([w.replace(/g/g, "o").replace(/G/g, "O")]);
  for (let i = 0; i < w.length; i++) {
    if (w[i] === "g") variants.add(w.slice(0, i) + "o" + w.slice(i + 1));
    if (w[i] === "G") variants.add(w.slice(0, i) + "O" + w.slice(i + 1));
  }
  for (const v of variants) {
    if (v === w) continue;
    const vc = counts.get(v) ?? 0;
    if (vc >= 3 && vc > c * 3) {
      hits.push(`${w} (x${c}) -> ${v} (x${vc}) @ ${locs.slice(0, 4).join(", ")}`);
      break;
    }
  }
}
console.log(`scanned ${files.length} files`);
console.log(hits.sort().join("\n"));
