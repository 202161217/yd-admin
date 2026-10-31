/**
 * dist 体积快照 + 门禁（P5 E5 / R22 体积门禁）
 * 用法：vp pack 后运行
 *   node scripts/size-report.js          # 仅报告
 *   node scripts/size-report.js --save    # 写入 scripts/size-baseline.json
 *   node scripts/size-report.js --check   # 对比基线 + 重依赖隔离断言，超阈值则退出 1
 *
 * 门禁两条线：
 *  1. 总量天花板：total gzip / raw / files 不得超基线 1.5×（防失控增长，
 *     例如有人把 shiki 静态打进入口 chunk，gzip 会瞬间 +数百 KB）。
 *  2. 重依赖隔离：shiki / katex 等**可选**重依赖必须只出现在
 *     「懒加载 chunk」里，不得出现在 index.js 静态引入的「默认 chunk」里。
 *     一旦有人把 `import("shiki/...")` 改回静态 `import`，这条就会红。
 */
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from "fs";
import { gzipSync } from "zlib";
import { resolve, join, relative } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const DIST = join(ROOT, "dist");
/** 真正用于门禁对比的基线文件（与 `size-report:save` 写入的是同一份） */
const BASELINE = join(ROOT, "scripts", "size-baseline.json");
const save = process.argv.includes("--save");
const check = process.argv.includes("--check");

/** 总量天花板：相对基线的增长倍率上限（P3-3 收紧：1.5 → 1.1，正常迭代不触顶，失控增长即拦） */
const GROWTH_LIMIT = 1.1;

/**
 * 重依赖清单：这些应**只**以动态 import("x") 形式出现，不允许静态 import（那会把它
 * 打进默认 chunk，gzip 瞬间 +500KB 且首屏变重）。
 */
const LAZY_DEPS = ["shiki", "katex"];

if (!existsSync(DIST)) {
  console.error("❌ dist/ 不存在，请先运行 vp pack");
  process.exit(1);
}

/** 递归收集文件 */
function collectFiles(dir, pred, out = []) {
  for (const e of readdirSync(dir)) {
    const f = join(dir, e);
    if (statSync(f).isDirectory()) collectFiles(f, pred, out);
    else if (pred(f)) out.push(f);
  }
  return out;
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

// d.ts / 运行时拆分：`.d.ts` 是类型面（只进 npm 包，消费者打包时不带），
// 运行时回归要看 runtime 线；dts 增长归因到「公开 API 类型面」而非运行体积。
const isDts = (r) => r.file.endsWith(".d.ts");
const sumBy = (arr, k) => arr.reduce((a, r) => a + r[k], 0);
const dtsRows = rows.filter(isDts);
const rtRows = rows.filter((r) => !isDts(r));
const dtsRaw = sumBy(dtsRows, "raw");
const dtsGzip = sumBy(dtsRows, "gzip");
const runtimeRaw = sumBy(rtRows, "raw");
const runtimeGzip = sumBy(rtRows, "gzip");

const kb = (n) => `${(n / 1024).toFixed(2)} kB`;
rows.sort((a, b) => b.gzip - a.gzip);
for (const r of rows.slice(0, 12)) {
  console.log(`${r.file.padEnd(40)} ${kb(r.raw).padStart(10)} ${kb(r.gzip).padStart(10)} (gz)`);
}
console.log(
  `${"TOTAL".padEnd(40)} ${kb(totalRaw).padStart(10)} ${kb(totalGzip).padStart(10)} (gz)`,
);
console.log(
  `${"├ runtime (js/css/json)".padEnd(40)} ${kb(runtimeRaw).padStart(10)} ${kb(runtimeGzip).padStart(10)} (gz)`,
);
console.log(
  `${"└ dts (类型面，仅编译期)".padEnd(40)} ${kb(dtsRaw).padStart(10)} ${kb(dtsGzip).padStart(10)} (gz)`,
);
console.log(`files: ${rows.length}`);

if (save) {
  const prev = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, "utf-8")) : null;
  const snapshot = {
    date: new Date().toISOString().slice(0, 10),
    files: rows.length,
    raw: totalRaw,
    gzip: totalGzip,
    runtimeRaw,
    runtimeGzip,
    dtsRaw,
    dtsGzip,
  };
  if (prev) {
    const dRaw = totalRaw - prev.raw;
    const dGzip = totalGzip - prev.gzip;
    console.log(
      `\nvs ${prev.date}: raw ${dRaw >= 0 ? "+" : ""}${(dRaw / 1024).toFixed(2)} kB, gzip ${dGzip >= 0 ? "+" : ""}${(dGzip / 1024).toFixed(2)} kB`,
    );
    if (prev.runtimeRaw != null) {
      console.log(
        `  runtime: ${(runtimeRaw - prev.runtimeRaw >= 0 ? "+" : "") + ((runtimeRaw - prev.runtimeRaw) / 1024).toFixed(2)} kB, dts: ${(dtsRaw - prev.dtsRaw >= 0 ? "+" : "") + ((dtsRaw - prev.dtsRaw) / 1024).toFixed(2)} kB`,
      );
    }
  }
  writeFileSync(BASELINE, `${JSON.stringify(snapshot, null, 2)}\n`);
  console.log("📝 baseline saved");
}

if (check) {
  const failures = [];

  // ── 线 1：总量天花板 ──
  if (!existsSync(BASELINE)) {
    console.warn(
      "⚠️ 体积基线 scripts/size-baseline.json 不存在，仅报告不门禁（先跑 size-report:save 建立基线）",
    );
  } else {
    const prev = JSON.parse(readFileSync(BASELINE, "utf-8"));
    const dRaw = totalRaw - prev.raw;
    const dGzip = totalGzip - prev.gzip;
    const dFiles = rows.length - prev.files;
    console.log(
      `\nvs baseline ${prev.date}: files ${dFiles >= 0 ? "+" : ""}${dFiles}, raw ${dRaw >= 0 ? "+" : ""}${(dRaw / 1024).toFixed(2)} kB, gzip ${dGzip >= 0 ? "+" : ""}${(dGzip / 1024).toFixed(2)} kB`,
    );
    if (prev.runtimeRaw != null) {
      console.log(
        `  runtime: ${(runtimeRaw - prev.runtimeRaw >= 0 ? "+" : "") + ((runtimeRaw - prev.runtimeRaw) / 1024).toFixed(2)} kB / gz ${(runtimeGzip - prev.runtimeGzip >= 0 ? "+" : "") + ((runtimeGzip - prev.runtimeGzip) / 1024).toFixed(2)} kB · dts: ${(dtsRaw - prev.dtsRaw >= 0 ? "+" : "") + ((dtsRaw - prev.dtsRaw) / 1024).toFixed(2)} kB / gz ${(dtsGzip - prev.dtsGzip >= 0 ? "+" : "") + ((dtsGzip - prev.dtsGzip) / 1024).toFixed(2)} kB`,
      );
    }
    if (totalGzip > prev.gzip * GROWTH_LIMIT) {
      failures.push(
        `gzip 总体积 ${kb(totalGzip)} 超过基线 ${kb(prev.gzip)} 的 ${GROWTH_LIMIT}×（+${((totalGzip / prev.gzip - 1) * 100).toFixed(0)}%）`,
      );
    }
    if (totalRaw > prev.raw * GROWTH_LIMIT) {
      failures.push(
        `raw 总体积 ${kb(totalRaw)} 超过基线 ${kb(prev.raw)} 的 ${GROWTH_LIMIT}×（+${((totalRaw / prev.raw - 1) * 100).toFixed(0)}%）`,
      );
    }
    if (rows.length > prev.files * GROWTH_LIMIT) {
      failures.push(
        `文件数 ${rows.length} 超过基线 ${prev.files} 的 ${GROWTH_LIMIT}×（+${rows.length - prev.files}）`,
      );
    }
  }

  // ── 线 2：重依赖隔离（源码契约）──
  // 直接在源码层校验：shiki / katex 只允许动态 import("x")，
  // 不允许静态 `import x from "x"`（那会把库打进默认 chunk）。
  // 例外：`.d.ts` 里的类型 import 会被编译擦除，不影响产物体积，放行。
  {
    const srcRoot = join(ROOT, "src");
    const offenders = [];
    if (existsSync(srcRoot)) {
      const files = collectFiles(srcRoot, (f) => /\.(ts|vue)$/.test(f));
      for (const f of files) {
        if (f.endsWith(".d.ts")) continue; // 类型 import 被擦除，不计入
        const text = readFileSync(f, "utf-8");
        for (const dep of LAZY_DEPS) {
          const escaped = dep.replace(/\./g, "\\.");
          // 静态 import：import ... from "dep" / import "dep"；
          // 排除 import type（类型擦除）与 import("dep")（动态，括号在前）
          const re = new RegExp(
            `(?:^|[^(\\w])import\\s+(?!type\\b)[^;]*?from\\s*["']${escaped}["']`,
            "m",
          );
          if (re.test(text)) {
            offenders.push(`${relative(ROOT, f)} → 静态 import "${dep}"`);
          }
        }
      }
    }
    if (offenders.length) {
      failures.push(
        `重依赖被静态 import（应改为动态 import("x")）：\n      ${offenders.join("\n      ")}`,
      );
    } else {
      console.log(`✓ 重依赖隔离检查通过：${LAZY_DEPS.join(" / ")} 仅以动态 import 形式出现`);
    }
  }

  if (failures.length) {
    console.error(`\n❌ 体积门禁失败（${failures.length} 项）：`);
    for (const f of failures) console.error(`  • ${f}`);
    process.exit(1);
  }
  console.log("\n✅ 体积门禁通过");
}
