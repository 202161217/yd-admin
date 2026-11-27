import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";

/**
 * 可选数组/对象 prop 传 `null` 的**激活式**差分扫描。
 *
 * 与 `null-prop-tolerance.test.ts` 的分工：那份只做「空挂载 vs 传 null」，
 * 因此只看得见 **setup 阶段同步抛错**；凡是读取点藏在惰性求值的 computed /
 * `v-if` 分支里（`auto-complete.options`、`context-menu.items`、`tour.steps`、
 * `rate.texts`、`chat-welcome.suggestions`、`flow-chart.stencilGroups` …），
 * 默认 props 下那条路径根本不执行，两次挂载都「成功」，缺陷被记为通过。
 *
 * 本用例补上这一维：先给**其他**同类 prop 填上真值（Boolean→true、
 * String→"a"、Number→1），把 `v-if` / 早退分支推开，再对被测 prop 传 `null`。
 * 只有「激活态挂载成功、换成 null 失败」才归因于 null。
 *
 * 判据来自第一百三十三/三十四轮实测：229 个候选中，不激活时 3 处崩溃，
 * 激活后 7 处 —— 两次结果集合不重叠，说明「激活」这一维不能省。
 */
// 排除 `_probe-*`：守卫测试会在 `src/components/**` 下临时写入探针 `.vue` 并在随后删除，
// 而 eager glob 在**模块解析阶段**就把它纳入 import 图 —— 删除落进解析窗口时整个文件
// 抛 `Failed to resolve import`，看起来像源码缺陷。探针本来也不是真实组件。
const mods = import.meta.glob(["../src/components/**/*.vue", "!**/_probe-*"], {
  eager: true,
}) as Record<string, { default: unknown }>;

type PropDef = { type?: unknown; default?: unknown; required?: boolean };
type CompMeta = { props?: Record<string, PropDef> };

function typeList(def: PropDef): unknown[] {
  const t = def.type;
  return Array.isArray(t) ? t : t ? [t] : [];
}

function activationFor(meta: CompMeta, skip: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [name, def] of Object.entries(meta.props ?? {})) {
    if (name === skip) continue;
    const ts = typeList(def);
    if (ts.includes(Boolean)) out[name] = true;
    else if (ts.includes(String)) out[name] = "a";
    else if (ts.includes(Number)) out[name] = 1;
  }
  return out;
}

function mountError(comp: unknown, props: Record<string, unknown>): string | null {
  let wrapper: ReturnType<typeof mount> | undefined;
  try {
    wrapper = mount(comp as never, { props: props as never, attachTo: document.body });
    wrapper.html();
    return null;
  } catch (e) {
    return `${(e as Error).constructor.name}: ${(e as Error).message}`;
  } finally {
    try {
      wrapper?.unmount();
    } catch {
      /* 挂载失败时可能没有实例可卸载 */
    }
    document.body.innerHTML = "";
  }
}

describe("可选数组/对象 prop 在激活态下传 null 不得崩溃", () => {
  test("差分扫描全部组件", () => {
    const failures: string[] = [];
    let candidates = 0;
    let activated = 0;

    for (const [path, mod] of Object.entries(mods)) {
      const comp = mod.default as CompMeta | undefined;
      if (!comp || typeof comp !== "object" || !comp.props) continue;

      for (const [propName, def] of Object.entries(comp.props)) {
        if (!def || typeof def !== "object") continue;
        const ts = typeList(def);
        if (!ts.includes(Array) && !ts.includes(Object)) continue;
        // 必填 prop 传 null 属误用（不是缺陷），与上一份用例同口径
        if (def.required === true) continue;
        candidates++;

        const activation = activationFor(comp, propName);
        if (mountError(comp, activation)) continue; // 激活态本身不成立，无法归因
        activated++;

        const err = mountError(comp, { ...activation, [propName]: null });
        if (err) {
          failures.push(`${path.replace("../src/components/", "")}  prop=${propName}  ${err}`);
        }
      }
    }

    // 反向对照：两个计数都必须有下限，否则整条扫描「跳过一切」也会绿
    expect(candidates).toBeGreaterThan(200);
    expect(activated).toBeGreaterThan(180);
    expect(failures).toEqual([]);
  }, 600000);
});
