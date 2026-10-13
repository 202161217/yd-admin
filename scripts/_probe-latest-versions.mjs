// 一次性探针：从 npm registry 拉取目标包的最新版本（含 dist-tags）
// 用法: node scripts/_probe-latest-versions.mjs
const pkgs = [
  "vite-plus",
  "@voidzero-dev/vite-plus-core",
  "@voidzero-dev/vite-plus-win32-x64-msvc",
  "vitest",
  "@vitest/coverage-v8",
  "typescript",
  "vue",
  "vue-tsc",
  "@vitejs/plugin-vue",
  "unplugin-vue",
  "vitepress",
  "happy-dom",
  "pinia",
  "vue-i18n",
  "vue-router",
  "@vue/test-utils",
  "@types/node",
  "async-validator",
  "dompurify",
  "highlight.js",
  "katex",
  "marked",
  "shiki",
  "mermaid",
  "@oxfmt/binding-win32-x64-msvc",
  "@oxlint/binding-win32-x64-msvc",
  "@oxlint-tsgolint/win32-x64",
  "@vitepress-code-preview/container",
  "@vitepress-code-preview/plugin",
];

const out = [];
for (const p of pkgs) {
  const url = `https://registry.npmjs.org/${encodeURIComponent(p)}`;
  try {
    const res = await fetch(url, { headers: { accept: "application/vnd.npm.install-v1+json" } });
    if (!res.ok) {
      out.push([p, `HTTP ${res.status}`, "", ""]);
      continue;
    }
    const j = await res.json();
    const dt = j["dist-tags"] ?? {};
    const versions = Object.keys(j.versions ?? {});
    out.push([p, dt.latest ?? "-", dt.dev ?? dt.next ?? "-", String(versions.length)]);
  } catch (e) {
    out.push([p, `ERR ${e.message}`, "", ""]);
  }
}
const w = Math.max(...out.map((r) => r[0].length));
for (const [p, latest, dev, n] of out) {
  console.log(
    `${p.padEnd(w)}  latest=${String(latest).padEnd(22)} dev/next=${String(dev).padEnd(22)} versions=${n}`,
  );
}
