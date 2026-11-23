/**
 * 存储被禁用时的健壮性（第九十三轮）。
 *
 * ## 核心事实：`typeof localStorage` 不是安全探针
 *
 * 通行写法 `if (typeof localStorage !== "undefined") { localStorage.getItem(...) }`
 * 假设「访问 localStorage 最多得到 undefined」。但在**存储被禁用的上下文**里，
 * `localStorage` 是 `window` 上的一个 **getter**，读取它本身就抛：
 *
 * - Chrome / Edge 屏蔽第三方 Cookie 的 iframe：`SecurityError: Access is denied for this document.`
 * - `<iframe sandbox>`（未带 `allow-same-origin`）：同上
 * - Safari 隐私模式（历史版本）：`QuotaExceededError` on setItem
 *
 * `typeof x` 只对**未声明标识符**返回 `"undefined"`；`localStorage` 是已声明的全局
 * 访问器属性，`typeof` 会照常触发 getter ⇒ 探针自身抛错 ⇒ 挂在 setup 里的组件
 * （`YdConfigProvider` / `YdTable` 的列自定义）**挂载即崩**，用户看到白屏且无从恢复。
 *
 * 本文件用 getter 桩复刻该环境（happy-dom 默认提供可用的 localStorage，
 * 真实浏览器在此处的行为由上面的规范与实测记录背书）。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { nextTick, ref } from "vue";
import { mount } from "@vue/test-utils";
import { useTableCustom } from "../src/composables/use-table-custom";
import type { Column } from "../src/components/data-display/table/types";
import YdConfigProvider from "../src/components/config-provider/config-provider.vue";

const g = globalThis as Record<string, unknown>;
const originals = new Map<string, PropertyDescriptor | undefined>();

function blockStorage(name: "localStorage" | "sessionStorage") {
  if (!originals.has(name)) originals.set(name, Object.getOwnPropertyDescriptor(g, name));
  Object.defineProperty(g, name, {
    configurable: true,
    get() {
      throw new Error(`SecurityError: Access is denied for this document. (${name})`);
    },
  });
}

function restoreStorage() {
  for (const [name, desc] of originals) {
    if (desc) Object.defineProperty(g, name, desc);
    else delete g[name];
  }
  originals.clear();
}

afterEach(() => {
  restoreStorage();
  document.body.innerHTML = "";
});

function makeColumns(): Column[] {
  return [
    { key: "name", title: "Name" },
    { key: "age", title: "Age" },
  ];
}

/**
 * 负向对照：`typeof localStorage` **会**抛。
 *
 * 这正是本轮的缺陷本体 —— 通行写法把它当作「安全探针」，但 `typeof` 对
 * **已声明**的全局访问器属性会照常求值（触发 getter）；只有**未声明**标识符
 * 才返回 `"undefined"`。若哪天这里不再抛，说明桩失效或环境语义变了，
 * 上面四条用例的绿色就不再可信。
 */
test("对照：typeof localStorage 在存储被禁用时抛错", () => {
  blockStorage("localStorage");
  expect(() => typeof localStorage).toThrow();
  expect(() => localStorage).toThrow();
});

describe("useTableCustom — 存储被禁用", () => {
  test("初始化不抛错，回落为全部可见", () => {
    blockStorage("localStorage");
    const columns = ref(makeColumns());
    const cfg = ref({ storageKey: "blocked" });
    const api = useTableCustom(columns, cfg);
    expect(api.visibility.value).toEqual({ name: true, age: true });
  });

  test("切换列可见性不抛错（写路径同样要守）", () => {
    blockStorage("localStorage");
    const columns = ref(makeColumns());
    const cfg = ref({ storageKey: "blocked-write" });
    const api = useTableCustom(columns, cfg);
    expect(() => api.toggleColumn("age")).not.toThrow();
    expect(api.isColumnVisible("age")).toBe(false);
  });
});

describe("YdConfigProvider — 存储被禁用", () => {
  test("persist: true 时挂载不抛错", () => {
    blockStorage("localStorage");
    const wrapper = mount(YdConfigProvider, {
      props: { persist: true, theme: "dark" },
      slots: { default: "<div>content</div>" },
    });
    expect(wrapper.find("div").exists()).toBe(true);
    wrapper.unmount();
  });

  test("运行时切换主题不抛错", async () => {
    blockStorage("localStorage");
    const wrapper = mount(YdConfigProvider, {
      props: { persist: true },
      slots: { default: "<div>content</div>" },
    });
    const api = wrapper.vm as unknown as { setTheme: (t: string) => void };
    expect(() => api.setTheme("dark")).not.toThrow();
    await nextTick();
    wrapper.unmount();
  });
});
