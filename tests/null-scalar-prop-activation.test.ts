import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";

/**
 * 常驻扫描：`String` / `Number` / `Function` 型可选 prop 显式传 `null`。
 *
 * 前几轮的激活扫描器只覆盖 `Array` / `Object`：
 *   `if (!ts.includes(Array) && !ts.includes(Object)) continue;`
 * 而 `withDefaults` 对这两种类型之外同样只兜 `undefined` —— 显式 `null` 原样穿透，
 * 一旦下游是 `.split()` / `.includes()` / `item()` 这类**方法调用**就抛 TypeError，
 * 且多数落在 setup 阶段（整个组件挂载即崩），`vue-tsc` 与 34 道守卫全部放行。
 *
 * 本扫描器是**发现工具**：它把当前全部可激活组合跑一遍，只断言「无 render 期异常」。
 * 单项行为的精确回归在 `scalar-null-prop-tolerance.test.ts`。
 */
const mods = import.meta.glob("../src/components/**/*.vue", { eager: true }) as Record<
  string,
  { default: unknown }
>;

type PropDef = { type?: unknown; default?: unknown; required?: boolean };
type CompMeta = { props?: Record<string, PropDef> };

function typeList(def: PropDef): unknown[] {
  const t = def.type;
  return Array.isArray(t) ? t : t ? [t] : [];
}

function typeNames(def: PropDef): string {
  return typeList(def)
    .map((t) => (t as { name?: string })?.name ?? "?")
    .join("|");
}

/**
 * 只把「非被测」的 prop 填成会推开早退分支的值，避免整批候选被同一处遮住。
 *
 * ⚠️ **对象型 prop 一律不填**，让组件走自己的默认值。原因是本仓的复合 prop 常带
 * 必填字段或方法（`KnowledgeGraphData.entities` 必填、`engine.compute` 必须可调用），
 * 凭空造 `{}` 会造出 `graph.entities.length` / `engine.compute is not a function`
 * 这类**探针自己的非法输入**，既会把失败记到被测 prop 头上，还会给全量 `vp test`
 * 留一串 unhandled rejection。造形状的收益远小于噪声成本。
 */
function activationFor(meta: CompMeta, skip: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [name, def] of Object.entries(meta.props ?? {})) {
    if (name === skip) continue;
    const ts = typeList(def);
    if (ts.includes(Boolean)) out[name] = true;
    else if (ts.includes(Array)) out[name] = [{ key: "a", label: "A", title: "A", value: 1 }];
    else if (ts.includes(String)) out[name] = "a";
    else if (ts.includes(Number)) out[name] = 1;
  }
  return out;
}

async function mountErrors(comp: unknown, props: Record<string, unknown>): Promise<string | null> {
  const captured: string[] = [];
  let wrapper: ReturnType<typeof mount> | undefined;
  try {
    wrapper = mount(comp as never, {
      props: props as never,
      attachTo: document.body,
      global: {
        config: {
          errorHandler: (e: unknown) => captured.push(`${(e as Error)?.message}`),
          warnHandler: () => {},
        },
      },
    });
    // 只渲染首帧不够：多数浮层/异步分支在 triggerRef 就绪、repositionKey 递增后
    // 才真正求值定位，直接判首帧会把「压根没跑」当成「跑过没问题」。
    await nextTick();
    wrapper.html();
    await nextTick();
    wrapper.html();
  } catch (e) {
    captured.push(`SYNC ${(e as Error).message}`);
  } finally {
    try {
      wrapper?.unmount();
    } catch {
      /* ignore */
    }
    document.body.innerHTML = "";
  }
  return captured.length ? captured.join(" | ") : null;
}

describe("标量型可选 prop 传 null 的激活扫描", () => {
  test("String / Number / Function 型 prop 传 null 不应产生异常", async () => {
    const failures: string[] = [];
    let candidates = 0;
    let activated = 0;

    for (const [path, mod] of Object.entries(mods)) {
      const comp = mod.default as CompMeta | undefined;
      if (!comp || typeof comp !== "object" || !comp.props) continue;

      for (const [propName, def] of Object.entries(comp.props)) {
        if (!def || typeof def !== "object") continue;
        const ts = typeList(def);
        // 混合了 Array/Object 的组合由数组/对象两份扫描器负责，本扫描器不重复
        const isScalar =
          (ts.includes(String) || ts.includes(Number) || ts.includes(Function)) &&
          !ts.includes(Array) &&
          !ts.includes(Object);
        if (!isScalar) continue;
        if (def.required === true) continue;
        candidates++;

        const base = activationFor(comp, propName);
        // 不激活时就已异常的组件无法归因，跳过（与 Array/Object 扫描器同口径）
        if (await mountErrors(comp, base)) continue;
        activated++;

        const withNull = await mountErrors(comp, { ...base, [propName]: null });
        if (withNull) {
          failures.push(
            `${path.replace("../src/components/", "")} :: ${propName} (${typeNames(def)}) → ${withNull.slice(0, 120)}`,
          );
        }
      }
    }

    // 规模下限：候选集合若因解析退化而整体塌掉，下面的「failures 为空」会
    // 变成空验证（跳过与查过没问题长得一模一样）
    expect(candidates).toBeGreaterThan(500);
    expect(activated).toBeGreaterThan(500);
    expect(failures).toEqual([]);
  }, 900_000);
});
