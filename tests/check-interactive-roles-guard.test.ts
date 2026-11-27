/**
 * `check-interactive-roles.js` 的行为测试。
 *
 * 直接调用真实可执行文件，不复刻判定逻辑 —— 复刻等于把「标签解析、豁免规则」
 * 这些实现细节也复制一遍，守卫改了两边就会漂移。
 */
import { describe, test, expect, beforeEach, afterEach } from "vite-plus/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const GUARD = resolve(ROOT, "scripts", "check-interactive-roles.js");

function runGuard(extraArgs: string[] = []) {
  try {
    const out = execFileSync(process.execPath, [GUARD, ...extraArgs], {
      cwd: ROOT,
      encoding: "utf-8",
    });
    return { code: 0, out };
  } catch (e) {
    return { code: e.status, out: `${e.stdout ?? ""}${e.stderr ?? ""}` };
  }
}

/**
 * ⚠️ 探针写在**独立临时目录**里（`--src-dir`），不碰真实 `src/components`：
 * 该目录同时被 check-registration / check-prop-drift / check-image-alt 等守卫
 * 枚举，写进去会让它们读到半成品；中断时探针还会永久留在被跟踪文件里
 *（2026-11-25 实测同类事故：`upload.md` 的注入残留导致全量测试单红）。
 */
function withProbe(vueBody, fn) {
  const dir = mkdtempSync(join(tmpdir(), "yd-interactive-roles-"));
  writeFileSync(join(dir, "_probe-roles.vue"), vueBody, "utf-8");
  try {
    return fn([`--src-dir=${dir}`]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

let baseline;
beforeEach(() => {
  baseline = runGuard();
});
afterEach(() => {
  if (baseline.code !== 0) {
    // 基线本身不绿时后续断言无意义，直接失败提示
    throw new Error(`基线不绿：${baseline.out}`);
  }
});

describe("check-interactive-roles", () => {
  test("基线通过（当前 src 无不可达的 role=button）", () => {
    expect(baseline.code).toBe(0);
    expect(baseline.out).toContain("Interactive-role guard passed");
  });

  test("role=button 无 tabindex → 报错", () => {
    withProbe(
      '<template>\n  <span role="button" @click="x">p</span>\n</template>\n<script setup lang="ts">\nconst x = () => {};\n</script>\n',
      (args) => {
        const { code, out } = runGuard(args);
        expect(code).toBe(1);
        expect(out).toContain("_probe-roles.vue");
        expect(out).toContain("无 tabindex");
      },
    );
  });

  test("有 tabindex 但无 keydown → 报错", () => {
    withProbe(
      '<template>\n  <span role="button" tabindex="0" @click="x">p</span>\n</template>\n<script setup lang="ts">\nconst x = () => {};\n</script>\n',
      (args) => {
        const { code, out } = runGuard(args);
        expect(code).toBe(1);
        expect(out).toContain("有 tabindex 但无 keydown");
      },
    );
  });

  test("role=button + tabindex + keydown → 通过（正向对照）", () => {
    withProbe(
      '<template>\n  <span role="button" tabindex="0" @click="x" @keydown.enter="x">p</span>\n</template>\n<script setup lang="ts">\nconst x = () => {};\n</script>\n',
      (args) => {
        const { code } = runGuard(args);
        expect(code).toBe(0);
      },
    );
  });

  test("原生 <button role=button> 豁免（键盘语义由浏览器提供）", () => {
    withProbe(
      '<template>\n  <button role="button" @click="x">p</button>\n</template>\n<script setup lang="ts">\nconst x = () => {};\n</script>\n',
      (args) => {
        const { code } = runGuard(args);
        expect(code).toBe(0);
      },
    );
  });

  test("aria-hidden 的装饰性元素豁免", () => {
    withProbe(
      '<template>\n  <span role="button" aria-hidden="true" @click="x">p</span>\n</template>\n<script setup lang="ts">\nconst x = () => {};\n</script>\n',
      (args) => {
        const { code } = runGuard(args);
        expect(code).toBe(0);
      },
    );
  });

  test("role=option 不在范围内（combobox 焦点由容器管理）", () => {
    withProbe(
      '<template>\n  <div role="option" @click="x">p</div>\n</template>\n<script setup lang="ts">\nconst x = () => {};\n</script>\n',
      (args) => {
        const { code } = runGuard(args);
        expect(code).toBe(0);
      },
    );
  });

  test("注释里的 role=button 不被误判", () => {
    withProbe(
      '<template>\n  <!-- <span role="button" @click="x">p</span> -->\n  <div>ok</div>\n</template>\n<script setup lang="ts">\nconst x = () => {};\n</script>\n',
      (args) => {
        const { code } = runGuard(args);
        expect(code).toBe(0);
      },
    );
  });
});

// 临时目录在 `withProbe` 的 finally 里整体删除，真实 src 全程只读，
// 因此不再需要「探针文件已清理」这条残留断言（它原本只查真实路径）。
