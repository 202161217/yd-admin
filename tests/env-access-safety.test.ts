/**
 * 构建产物 env 访问的纯 Node 安全性
 *
 * `import.meta.env` 只由 Vite / Vitest 注入。库被纯 Node（SSR、脚本、webpack
 * 消费方）导入时它是 `undefined` —— 裸属性访问会在模块求值阶段抛 TypeError，
 * 让整个包导入即崩（2026-11-22 实测 `import("./dist/index.js")` 报
 * `Cannot read properties of undefined (reading 'DEV')`）。
 *
 * 这里直接以「读取表达式本身」验证语义，而不是走 Vite 构建：
 * 用 `?.` 之后，纯 Node 下的取值必须是 undefined 而不是抛错。
 */
import { describe, test, expect } from "vite-plus/test";

describe("import.meta.env 在无注入环境下的可选链语义", () => {
  test("裸读 import.meta.env 是安全的（可选链不抛错）", () => {
    const read = () => import.meta.env?.DEV;
    expect(read).not.toThrow();
  });

  test("DEV / PROD 缺失时短路为 undefined，真值判断退化为生产语义", () => {
    const dev = import.meta.env?.DEV;
    const prod = import.meta.env?.PROD;
    if (dev === undefined && prod === undefined) {
      expect(Boolean(dev)).toBe(false);
    } else {
      expect(typeof dev === "boolean" || dev === undefined).toBe(true);
    }
  });

  test("VITE_ 变量缺失时 || 兜底可用，不会因读取本身抛错", () => {
    const value = import.meta.env?.VITE_CRYPTO_SALT || "";
    expect(typeof value).toBe("string");
  });

  test("对应源码不再出现裸属性访问（与 check-env-access 守卫同口径）", async () => {
    const { readFileSync, readdirSync } = await import("node:fs");
    const { join, resolve, relative } = await import("node:path");
    const root = resolve(import.meta.dirname, "..");
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const p = join(dir, e.name);
        return e.isDirectory() ? walk(p) : /\.(ts|vue)$/.test(p) ? [p] : [];
      });
    const strip = (code: string) =>
      code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
    const offenders: string[] = [];
    for (const file of walk(join(root, "src"))) {
      const code = strip(readFileSync(file, "utf8"));
      if (/import\.meta\.env\.(?!\$)/.test(code)) offenders.push(relative(root, file));
    }
    expect(offenders).toEqual([]);
  });
});
