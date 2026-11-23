/**
 * 索引 / 上限 / 精度型 prop 的脏值归一（第四批）。
 *
 * 前三批的判据分别是「数值参与算术」→「数值进入渲染产物」。这一批是**把数值当作
 * 约定边界的 prop**：`precision` 是 `toFixed` 的合法域、`startCurrent` / `defaultSelectedIndex`
 * 是数组下标、`maxCount` / `maxTags` 是"上限或未设置"的双关语义。
 *
 * 它们共同的失效形态有两类，本轮各抓到一个代表：
 *
 * - **渲染期抛错（第一层，可见白屏）**：`precision` 越界 → `toFixed` 抛 `RangeError`，
 *   抛点在 `displayValue` computed 内部，组件整块挂掉。这是四批里唯一的"会崩"缺陷。
 * - **`null` 触发 `!== undefined` 的双关陷阱**：`maxTags=null` 时 `2 >= null` 即 `2 >= 0`
 *   恒真 → 每次提交在第一行 return，**打回车毫无反应且无提示**。
 *
 * 实测（修复前）：
 *
 * | 组件                  | 脏输入                        | 后果                                                      |
 * | --------------------- | ----------------------------- | --------------------------------------------------------- |
 * | `YdInputNumber`       | `precision` = -3/101/Infinity | `toFixed` 抛 `RangeError` → **组件渲染失败**（第①层）     |
 * | `YdInputNumber`       | `max=NaN`                     | `clamp` 放行 NaN → **直接 emit `NaN` 给父组件**           |
 * | `YdInputNumber`       | `min=NaN`                     | 上下两个按钮都被错误禁用（`modelValue <= NaN` 恒假）      |
 * | `YdConversationSidebar` | `maxCount=NaN`              | `slice(0, NaN)` → **渲染 0 项，整份列表消失**             |
 * | `YdSources`           | `maxCount=NaN`                | 渲染全部 —— **与上面同名 prop 行为相反**                  |
 * | `YdSourcePanel`       | `defaultSelectedIndex` = NaN/Infinity/-20/null | **详情区整块空白**（无选中、无标题）       |
 * | `YdInputTag`          | `maxTags=null`                | `length >= null` 恒真 → **无法添加任何标签**              |
 * | `YdTour`              | `startCurrent` = 脏值或越界   | `steps[idx]` 为 undefined → **引导弹窗完全不出现**        |
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import InputNumber from "../src/components/base/input-number/input-number.vue";
import InputTag from "../src/components/base/input-tag/input-tag.vue";
import Sources from "../src/components/base/sources/sources.vue";
import ConversationSidebar from "../src/components/base/conversation-sidebar/conversation-sidebar.vue";
import SourcePanel from "../src/components/base/source-panel/source-panel.vue";
import Tour from "../src/components/feedback/tour/tour.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

const DIRTY = [
  ["0", 0],
  ["NaN", Number.NaN],
  ["Infinity", Number.POSITIVE_INFINITY],
  ["-20", -20],
  ["null", null],
  ["undefined", undefined],
] as const;

async function render(comp: unknown, props: Record<string, unknown>): Promise<string> {
  const w = mount(comp as never, { props: props as never, attachTo: document.body });
  await nextTick();
  await new Promise((r) => setTimeout(r, 40));
  const html = w.html();
  w.unmount();
  return html;
}

describe("YdInputNumber — precision 越界不得抛 RangeError", () => {
  /** 挂载并把当前输入框显示值读回来（不点按钮，纯粹走 displayValue 路径） */
  async function shownValue(precision: unknown): Promise<string> {
    const w = mount(InputNumber as never, {
      props: { modelValue: 1.5, precision } as never,
      attachTo: document.body,
    });
    await nextTick();
    const value = (w.find("input").element as HTMLInputElement).value;
    w.unmount();
    return value;
  }

  test("正对照：precision=2 → 1.50", async () => {
    expect(await shownValue(2)).toBe("1.50");
  });

  // `toFixed` 的合法域是 0–100 的整数；-3 / 101 / Infinity 会抛 RangeError
  for (const value of [-3, 101, Number.POSITIVE_INFINITY, -1000, 1e9]) {
    test(`precision=${value} 不抛错且回落为整数显示`, async () => {
      // 未修复时：mount 期间抛 RangeError，整个组件渲染失败
      await expect(shownValue(value)).resolves.toMatch(/^\d+(\.\d+)?$/);
    });
  }

  for (const [label, value] of DIRTY) {
    test(`precision=${label} 正常渲染`, async () => {
      const v = await shownValue(value);
      expect(v).toMatch(/^\d+(\.\d+)?$/);
      expect(v).not.toMatch(/NaN|Infinity|undefined|null/);
    });
  }

  test("precision=100（合法上界）不回落", async () => {
    const v = await shownValue(100);
    expect(v).toContain("1.5000");
  });

  test("precision=1.7 取整为 1 位（合法值不被过度归一）", async () => {
    expect(await shownValue(1.7)).toBe("1.5");
  });
});

describe("YdInputNumber — min/max 边界脏值", () => {
  /** 点击「减」或「加」按钮，返回 emit 的 update:modelValue */
  async function clickBtn(
    dir: "increase" | "decrease",
    props: Record<string, unknown>,
  ): Promise<{ emitted: unknown; disabled: boolean }> {
    const w = mount(InputNumber as never, {
      props: { modelValue: 5, ...props } as never,
      attachTo: document.body,
    });
    await nextTick();
    const els = w.findAll("button");
    const target = dir === "increase" ? els[els.length - 1] : els[0];
    expect(target).toBeDefined();
    const disabled = (target!.element as HTMLButtonElement).disabled;
    if (!disabled) await target!.trigger("click");
    await nextTick();
    const ev = w.emitted("update:modelValue");
    const emitted = ev ? (ev[ev.length - 1] as unknown[])[0] : undefined;
    w.unmount();
    return { emitted, disabled };
  }

  test("正对照：默认 max=+Infinity 时加法正常 emit 6", async () => {
    expect((await clickBtn("increase", {})).emitted).toBe(6);
  });

  test("max=NaN 不得 emit NaN", async () => {
    const { emitted } = await clickBtn("increase", { max: Number.NaN });
    // 未修复时：clamp 对 NaN 原样放行 → `Number(NaN.toFixed(0))` = NaN 直接交给父组件
    expect(typeof emitted).toBe("number");
    expect(Number.isFinite(emitted as number)).toBe(true);
  });

  test("min=NaN 不得让两个按钮都被禁用", async () => {
    // 未修复时：`modelValue <= NaN` 与 `modelValue >= NaN` 都是 false，
    // 但 `max=NaN` 那条会误放行，而 clamp 结果变 NaN —— 关键是别 emit NaN。
    const up = await clickBtn("increase", { min: Number.NaN });
    const down = await clickBtn("decrease", { min: Number.NaN });
    expect(up.disabled).toBe(false);
    expect(down.disabled).toBe(false);
    expect(Number.isFinite(up.emitted as number)).toBe(true);
    expect(Number.isFinite(down.emitted as number)).toBe(true);
  });

  for (const [label, value] of DIRTY) {
    test(`max=${label} 时 emit 值必为有限数或事件缺失`, async () => {
      const { emitted, disabled } = await clickBtn("increase", { max: value });
      if (!disabled) {
        expect(typeof emitted).toBe("number");
        expect(Number.isFinite(emitted as number)).toBe(true);
      }
    });
  }

  test("max=6 正常生效（模型 5 → 加一次被夹到 6）", async () => {
    // 5 + 1 = 6 恰好等于 max，clamp 后仍是 6
    expect((await clickBtn("increase", { max: 6 })).emitted).toBe(6);
  });

  test("max=5 时加法按钮禁用", async () => {
    expect((await clickBtn("increase", { max: 5 })).disabled).toBe(true);
  });
});

describe("YdInputTag — maxTags=null 不得锁死输入", () => {
  const BASE = ["a", "b"];

  async function tryAdd(maxTags: unknown): Promise<unknown[] | undefined> {
    const w = mount(InputTag as never, {
      props: { modelValue: BASE, maxTags } as never,
      attachTo: document.body,
    });
    await nextTick();
    const input = w.find("input");
    expect(input.exists()).toBe(true);
    await input.setValue("zzz");
    await input.trigger("keydown", { key: "Enter" });
    await nextTick();
    const ev = w.emitted("update:modelValue");
    const last = ev ? (ev[ev.length - 1] as unknown[])[0] : undefined;
    w.unmount();
    return last as unknown[] | undefined;
  }

  test("正对照：不传 maxTags 时可以继续添加", async () => {
    expect(await tryAdd(undefined)).toEqual(["a", "b", "zzz"]);
  });

  test("maxTags=null 不应阻止添加（`length >= null` 恒真陷阱）", async () => {
    // 未修复时：`null !== undefined` 为 true 且 `2 >= null` 为 true → 第一行就 return
    expect(await tryAdd(null)).toEqual(["a", "b", "zzz"]);
  });

  test("maxTags=2 生效（已达上限，不添加）", async () => {
    expect(await tryAdd(2)).toBeUndefined();
  });

  for (const [label, value] of DIRTY) {
    test(`maxTags=${label} 不抛错且行为可预期`, async () => {
      const out = await tryAdd(value);
      // 只要求：要么明确拒绝（undefined），要么追加成功；不得出现半个状态
      if (out !== undefined) {
        expect(out).toContain("zzz");
      }
    });
  }

  test("maxTags=5 时仍可添加（上限未到）", async () => {
    expect(await tryAdd(5)).toEqual(["a", "b", "zzz"]);
  });
});

const SOURCE_ITEMS = [
  { id: "1", title: "S1", url: "https://a.example.com" },
  { id: "2", title: "S2", url: "https://b.example.com" },
  { id: "3", title: "S3", url: "https://c.example.com" },
];

describe("YdSources / YdConversationSidebar — 同名 maxCount 语义必须一致", () => {
  function countOf(html: string, marker: string): number {
    return (html.match(new RegExp(marker, "g")) || []).length;
  }

  test("YdSources 正对照：maxCount=2 截断到 2 项", async () => {
    const html = await render(Sources, { sources: SOURCE_ITEMS, maxCount: 2 });
    expect(countOf(html, "yd-sources__item\\b")).toBe(2);
  });

  test("YdConversationSidebar 正对照：maxCount=2 截断到 2 项", async () => {
    const html = await render(ConversationSidebar, {
      conversations: SOURCE_ITEMS.map((s) => ({ id: s.id, title: s.title })),
      maxCount: 2,
    });
    expect(countOf(html, "yd-conversation-sidebar__item\\b")).toBe(2);
  });

  for (const [label, value] of DIRTY) {
    test(`maxCount=${label} 时两者都渲染全部 3 项`, async () => {
      const src = await render(Sources, { sources: SOURCE_ITEMS, maxCount: value });
      const conv = await render(ConversationSidebar, {
        conversations: SOURCE_ITEMS.map((s) => ({ id: s.id, title: s.title })),
        maxCount: value,
      });
      // 未修复时：ConversationSidebar 在 NaN 下渲染 0 项（`slice(0, NaN)` = []），
      // 而 Sources 渲染 3 项 —— 同一个 prop 名、相反的结果。
      const s = countOf(src, "yd-sources__item\\b");
      const c = countOf(conv, "yd-conversation-sidebar__item\\b");
      expect(s, `maxCount=${label} Sources`).toBe(3);
      expect(c, `maxCount=${label} ConversationSidebar`).toBe(3);
      expect(s, `maxCount=${label} 两者必须一致`).toBe(c);
    });
  }

  test("Sources maxCount=2.7 取整为 2（不出现半项）", async () => {
    const html = await render(Sources, { sources: SOURCE_ITEMS, maxCount: 2.7 });
    expect(countOf(html, "yd-sources__item\\b")).toBe(2);
  });
});

describe("YdSourcePanel — defaultSelectedIndex 脏值不得让详情区空白", () => {
  async function detailTitle(index: unknown): Promise<string> {
    const html = await render(SourcePanel, {
      visible: true,
      sources: SOURCE_ITEMS,
      ...(index === undefined ? {} : { defaultSelectedIndex: index }),
    });
    return html.match(/yd-source-panel__detail-title[^>]*>([^<]*)</)?.[1] ?? "";
  }

  test("正对照：默认索引 0 → 显示第一项详情", async () => {
    expect(await detailTitle(undefined)).toBe("S1");
  });

  test("defaultSelectedIndex=1 → 显示第二项详情", async () => {
    expect(await detailTitle(1)).toBe("S2");
  });

  for (const [label, value] of DIRTY.filter(([l]) => l !== "undefined")) {
    test(`defaultSelectedIndex=${label} 仍有可读详情`, async () => {
      // 未修复时：NaN / Infinity / -20 / null 全部让详情标题为空
      const title = await detailTitle(value);
      expect(title, `defaultSelectedIndex=${label}`).toBeTruthy();
      expect(title).not.toMatch(/NaN|Infinity|undefined|null/);
    });
  }
});

describe("YdTour — startCurrent 脏值不得让引导弹窗消失", () => {
  const STEPS = [
    { target: "body", title: "T1", description: "d1" },
    { target: "body", title: "T2", description: "d2" },
  ];

  async function panelTitle(startCurrent: unknown): Promise<string | null> {
    const w = mount(Tour as never, {
      props: {
        steps: STEPS,
        modelValue: true,
        ...(startCurrent === undefined ? {} : { startCurrent }),
      } as never,
      attachTo: document.body,
    });
    await nextTick();
    await new Promise((r) => setTimeout(r, 40));
    const html = document.body.innerHTML;
    const hasPanel = html.includes("yd-tour__panel");
    const title = html.match(/yd-tour__panel-title[^>]*>([^<]*)</)?.[1] ?? null;
    w.unmount();
    return hasPanel ? title : null;
  }

  test("正对照：默认 startCurrent=0 → 面板出现且显示 T1", async () => {
    expect(await panelTitle(undefined)).toBe("T1");
  });

  test("startCurrent=1 → 显示 T2", async () => {
    expect(await panelTitle(1)).toBe("T2");
  });

  for (const [label, value] of DIRTY.filter(([l]) => l !== "undefined")) {
    test(`startCurrent=${label} 时弹窗必须出现`, async () => {
      // 未修复时：`steps[NaN]` 为 undefined → 模板 `v-if="visible && step"` 整块不渲染
      const title = await panelTitle(value);
      expect(title, `startCurrent=${label} 弹窗消失`).not.toBeNull();
      expect(title).toMatch(/^T\d$/);
    });
  }

  test("startCurrent=99（越界）夹到最后一屏而非空白", async () => {
    // 未修复时：越界索引同样使 step 为 undefined，弹窗不出现
    expect(await panelTitle(99)).toBe("T2");
  });
});
