/**
 * dist 体积快照（P5 E5）
 * 用法：vp pack 后运行 node scripts/size-report.js [--save]
 * --save 将快照写入 scripts/size-baseline.json，供 CI/评审对比增量。
 */
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from "fs";
import { gzipSync } from "zlib";
import { resolve, join, relative } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const DIST = join(ROOT, "dist");
const BASELINE = join(ROOT, "scripts", "size-baseline.json");
const save = process.argv.includes("--save");

if (!existsSync(DIST)) {
  console.error("❌ dist/ 不存在，请先运行 vp pack");
  process.exit(1);
}

function walk(dir, out = []) {
  for (const e of readdirSync(dir)) {
    const f = join(dir, e);
    if (statSync(f).isDirectory()) walk(f, out);
    else out.push(f);
  }
  return out;
}

const rows = walk(DIST).map((f) => {
  const raw = readFileSync(f);
  const gz = gzipSync(raw, { level: 9 });
  return {
    file: relative(DIST, f).replaceAll("\\", "/"),
    raw: raw.length,
    gzip: gz.length,
  };
});

const totalRaw = rows.reduce((a, r) => a + r.raw, 0);
const totalGzip = rows.reduce((a, r) => a + r.gzip, 0);

const kb = (n) => `${(n / 1024).toFixed(2)} kB`;
rows.sort((a, b) => b.gzip - a.gzip);
for (const r of rows.slice(0, 12)) {
  console.log(`${r.file.padEnd(40)} ${kb(r.raw).padStart(10)} ${kb(r.gzip).padStart(10)} (gz)`);
}
console.log(
  `${"TOTAL".padEnd(40)} ${kb(totalRaw).padStart(10)} ${kb(totalGzip).padStart(10)} (gz)`,
);
console.log(`files: ${rows.length}`);

if (save) {
  const prev = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, "utf-8")) : null;
  const snapshot = {
    date: new Date().toISOString().slice(0, 10),
    files: rows.length,
    raw: totalRaw,
    gzip: totalGzip,
  };
  if (prev) {
    const dRaw = totalRaw - prev.raw;
    const dGzip = totalGzip - prev.gzip;
    console.log(
      `\nvs ${prev.date}: raw ${dRaw >= 0 ? "+" : ""}${(dRaw / 1024).toFixed(2)} kB, gzip ${dGzip >= 0 ? "+" : ""}${(dGzip / 1024).toFixed(2)} kB`,
    );
  }
  writeFileSync(BASELINE, `${JSON.stringify(snapshot, null, 2)}\n`);
  console.log("📝 baseline saved");
}
