import { describe, test, expect } from "vite-plus/test";
import { ref, computed, effectScope, nextTick } from "vue";
import { useChatScrollVirtual } from "../src/composables/use-chat-scroll-virtual";

/**
 * 回归测试：`chat-page` 的 `keys` 必须是「身份稳定」的。
 *
 * 背景（审计 #3，2026-09-28）：`chat-page.vue` 原写法
 *   `keys: computed(() => allMessages.value.map((m) => m.id))`
 * 会在**任意**消息字段变化时返回新数组 —— 包括流式输出时只改最后一条的正文。
 * 而 `useChatScrollVirtual` 的 `prefix` 前缀和通过 `heightAt(i) → keys.value[i]`
 * 间接依赖 `keys`，于是**每个 token 都全量重算 O(n) 前缀和**，一次 n 条的
 * 流式输出累计 O(n²)。
 *
 * 本测试复刻 `chat-page.vue` 用的「签名 + 缓存」写法，并断言：
 *   - 只改正文（id 序列不变）→ `keys` 引用不变 → `prefix` 不重建
 *   - id 序列真的变化（追加/前插/删除）→ `keys` 更新，高度缓存仍按 key 对齐
 *
 * ⚠️ 证伪方式：把 `stableKeys` 换回朴素的 `.map((m) => m.id)`，
 * 本文件第一个用例必须变红（keysRef 每次都换引用）。
 */
function mountWithStableKeys(initial: Array<{ id: string; text: string }>) {
  const scope = effectScope();
  const messages = ref(initial);

  return scope.run(() => {
    // ===== 关键：与 chat-page.vue 保持同一实现 =====
    const messageKeys = computed(() => messages.value.map((m) => m.id).join("\u0000"));
    let cachedKeys: string[] = [];
    let cachedKeysSignature = "";
    const stableKeys = computed(() => {
      const signature = messageKeys.value;
      if (signature !== cachedKeysSignature) {
        cachedKeysSignature = signature;
        cachedKeys = signature === "" ? [] : signature.split("\u0000");
      }
      return cachedKeys;
    });

    const count = computed(() => messages.value.length);
    const container = ref<HTMLElement | null>(null);
    const api = useChatScrollVirtual({ count, keys: stableKeys, container });
    return { messages, count, stableKeys, api };
  })!;
}

describe("chat-page keys 身份稳定性（流式 O(n²) 回归）", () => {
  test("只改最后一条正文时，keys 引用保持不变（不得每次换新数组）", async () => {
    const { messages, stableKeys } = mountWithStableKeys([
      { id: "m0", text: "" },
      { id: "m1", text: "" },
    ]);
    await nextTick();

    const seen = new Set<unknown>();
    for (let i = 0; i < 30; i++) {
      const arr = messages.value.slice();
      arr[arr.length - 1] = { ...arr[arr.length - 1], text: "x".repeat(i + 1) };
      messages.value = arr;
      await nextTick();
      seen.add(stableKeys.value);
    }

    // 30 次纯正文更新 → 引用必须始终是同一个（否则 prefix 每次重建 → O(n²)）
    expect(seen.size).toBe(1);
    expect([...stableKeys.value]).toEqual(["m0", "m1"]);
  });

  test("追加新消息时 keys 更新为新序列", async () => {
    const { messages, stableKeys } = mountWithStableKeys([{ id: "m0", text: "" }]);
    await nextTick();
    expect([...stableKeys.value]).toEqual(["m0"]);

    messages.value = [...messages.value, { id: "m1", text: "" }];
    await nextTick();
    expect([...stableKeys.value]).toEqual(["m0", "m1"]);
  });

  test("前插消息时 keys 位移正确（高度缓存按 key 对齐）", async () => {
    const { messages, stableKeys, api } = mountWithStableKeys([
      { id: "a", text: "" },
      { id: "b", text: "" },
    ]);
    await nextTick();

    // a/b 已各有一个估算高度（默认值），模拟 a 被实测
    api._heights.set("a", 200);
    api._heights.set("b", 100);

    messages.value = [{ id: "x", text: "" }, ...messages.value];
    await nextTick();

    expect([...stableKeys.value]).toEqual(["x", "a", "b"]);
    // key 对齐：a 的高度仍挂在 'a' 上，不因 index 位移而错位
    expect(api._heights.get("a")).toBe(200);
    expect(api._heights.get("b")).toBe(100);
  });

  test("清空后 keys 为空数组", async () => {
    const { messages, stableKeys } = mountWithStableKeys([{ id: "m0", text: "" }]);
    await nextTick();
    messages.value = [];
    await nextTick();
    expect([...stableKeys.value]).toEqual([]);
  });
});
