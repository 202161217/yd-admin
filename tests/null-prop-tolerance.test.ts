import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";

/**
 * `withDefaults` 只兜 `undefined`。声明成可选、带工厂默认值的数组/对象 prop，
 * 消费者显式传 `null`（后端字段为 null 是常态）时默认值**不会**生效，
 * `null` 原样进入组件 —— 任何 `.length` / 展开 / `forEach` 都在 setup 阶段抛 TypeError，
 * 整块 UI 白屏，且 `vue-tsc` 看不见（类型上 `null` 本就不该传，但 JS 消费者与
 * `any` 化的接口层不受此保护）。
 *
 * 本用例对整个组件树做**差分**扫描：先空 props 挂载，再对每个候选 prop 传 `null`。
 * 只有「空挂载成功、传 null 失败」才算归因于 null —— 必需 prop 缺失导致的崩溃
 * 属误用，不在此列。
 */
// 排除 `_probe-*`：守卫测试会在 `src/components/**` 下临时写入探针 `.vue` 并在随后删除，
// 而 eager glob 在**模块解析阶段**就把它纳入 import 图 —— 删除落进解析窗口时整个文件
// 抛 `Failed to resolve import`，看起来像源码缺陷。探针本来也不是真实组件。
const mods = import.meta.glob(["../src/components/**/*.vue", "!**/_probe-*"], {
  eager: true,
}) as Record<string, { default: unknown }>;

function mountError(comp: unknown, props: Record<string, unknown>): string | null {
  let wrapper: ReturnType<typeof mount> | undefined;
  try {
    wrapper = mount(comp as never, { props: props as never });
    return null;
  } catch (e) {
    return `${(e as Error).constructor.name}: ${(e as Error).message}`;
  } finally {
    try {
      wrapper?.unmount();
    } catch {
      /* 挂载失败时可能没有实例可卸载 */
    }
  }
}

describe("可选数组/对象 prop 的 null 容忍", () => {
  test("显式传 null 不得在 setup 阶段崩溃", () => {
    const failures: string[] = [];
    let candidates = 0;

    for (const [path, mod] of Object.entries(mods)) {
      const comp = mod.default as { props?: Record<string, unknown> } | undefined;
      if (!comp || typeof comp !== "object" || !comp.props) continue;

      const baseline = mountError(comp, {});
      for (const [propName, def] of Object.entries(comp.props)) {
        if (!def || typeof def !== "object") continue;
        const d = def as Record<string, unknown>;
        if ((d.type !== Array && d.type !== Object) || typeof d.default !== "function") continue;
        candidates++;

        const nullErr = mountError(comp, { [propName]: null });
        if (nullErr && !baseline) {
          failures.push(`${path.replace("../src/components/", "")}  prop=${propName}  ${nullErr}`);
        }
      }
    }

    expect(candidates).toBeGreaterThan(100);
    expect(failures).toEqual([]);
  });
});
