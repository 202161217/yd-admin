import { readFileSync, existsSync, readdirSync } from "fs";
import { resolve, join } from "path";

const pkg = JSON.parse(readFileSync(resolve("package.json"), "utf-8"));

console.log("Validating package exports...");

let hasError = false;

// Check main field (optional when using exports map)
if (pkg.main && !existsSync(resolve(pkg.main))) {
  console.error(`❌ 'main' points to non-existent file: ${pkg.main}`);
  hasError = true;
}

// Check module field (optional when using exports map)
if (pkg.module && !existsSync(resolve(pkg.module))) {
  console.error(`❌ 'module' points to non-existent file: ${pkg.module}`);
  hasError = true;
}

// Check exports field
if (!pkg.exports) {
  console.error("❌ Missing 'exports' field");
  hasError = true;
} else {
  for (const [path, config] of Object.entries(pkg.exports)) {
    if (typeof config === "string") {
      if (!existsSync(resolve(config))) {
        console.error(`❌ Export '${path}' points to non-existent file: ${config}`);
        hasError = true;
      }
    } else if (typeof config === "object" && config !== null) {
      for (const [condition, target] of Object.entries(config)) {
        if (typeof target === "string" && !existsSync(resolve(target))) {
          console.error(
            `❌ Export '${path}' [${condition}] points to non-existent file: ${target}`,
          );
          hasError = true;
        }
      }
    }
  }
}

// Check types field
if (!pkg.types) {
  console.error("❌ Missing 'types' field");
  hasError = true;
} else if (!existsSync(resolve(pkg.types))) {
  console.error(`❌ 'types' points to non-existent file: ${pkg.types}`);
  hasError = true;
}

// ---- 反向校验：每个组件分类必须同时出现在 exports 与 vite.config.ts pack.entry ----
// 防止新增分类目录后忘记登记，导致 dist/ 静默丢失（naming plan 缺陷 3 的失败模式）
const componentsRoot = resolve("src/components");
const categories = readdirSync(componentsRoot, { withFileTypes: true })
  .filter((e) => e.isDirectory() && existsSync(join(componentsRoot, e.name, "index.ts")))
  .map((e) => e.name);

const viteConfig = readFileSync(resolve("vite.config.ts"), "utf-8");

for (const category of categories) {
  if (!pkg.exports[`./${category}`]) {
    console.error(`❌ Category 'src/components/${category}' missing from package.json exports`);
    hasError = true;
  }
  if (!viteConfig.includes(`"${category}/index"`)) {
    console.error(
      `❌ Category 'src/components/${category}' missing from vite.config.ts pack.entry`,
    );
    hasError = true;
  }
}

if (hasError) {
  process.exit(1);
}

console.log("✅ Package exports validation passed");
