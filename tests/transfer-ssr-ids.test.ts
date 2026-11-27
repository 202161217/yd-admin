import { describe, test, expect } from "vite-plus/test";
import { createSSRApp, h, ref } from "vue";
import { renderToString } from "vue/server-renderer";
import Transfer from "../src/components/base/transfer/transfer.vue";

const data = [
  { value: "a", label: "A" },
  { value: "b", label: "B" },
];

describe("YdTransfer SSR", () => {
  test("服务端渲染不抛错，且行的 id 带实例前缀", async () => {
    const app = createSSRApp({
      setup() {
        const m = ref<string[]>(["a"]);
        return () =>
          h(Transfer, {
            modelValue: m.value,
            data,
            "onUpdate:modelValue": (v: string[]) => (m.value = v),
          });
      },
    });
    const html = await renderToString(app);
    expect(html).toContain('class="yd-transfer');
    const ids = [...html.matchAll(/id="(yd-transfer-[^"]+)"/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      // 形状：yd-transfer-{uid}-{panel}-{index}，uid 段非空
      expect(id).toMatch(/^yd-transfer-.+-(source|target)-\d+$/);
      expect(id.replace(/^yd-transfer-/, "").split("-").length).toBeGreaterThanOrEqual(3);
    }
  });

  test("两个实例在 SSR 下 id 不重复", async () => {
    const app = createSSRApp({
      setup() {
        const m = ref<string[]>(["a"]);
        return () => [
          h(Transfer, { modelValue: m.value, data }),
          h(Transfer, { modelValue: m.value, data }),
        ];
      },
    });
    const html = await renderToString(app);
    const ids = [...html.matchAll(/id="(yd-transfer-[^"]+)"/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
