import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdKnowledgeGraph from "../src/components/data-display/knowledge-graph/knowledge-graph.vue";
import type { KnowledgeGraphData } from "../src/components/data-display/knowledge-graph/types";
import { normalizeGraphData } from "../src/components/data-display/knowledge-graph/utils";

/**
 * id 归一（`normalizeGraphData`）的行为契约。
 *
 * `KgEntity.id` / `KgRelation.id` 在类型上是必填 string，但 JS 消费者与后端回填的
 * 数据天天缺它、重它、或传数字 —— 而 id 同时是 positions 的键、`v-for :key`、
 * `find()` 与 `Map.get()` 的定位依据。不归一时的四种静默失效：
 * ① 缺失 ⇒ 键变成字面量 `"undefined"`，所有无 id 实体**叠在同一个坐标**；
 * ② 重复 ⇒ 点第二个会选中/emit 第一个；
 * ③ 数字 ⇒ `Map` 的键仍是 number，`get("42")` 恒 undefined（搜索 / findPath 全失效）；
 * ④ 关系的重复 id ⇒ 点第二条边 emit 的是第一条。
 */

function baseData(): KnowledgeGraphData {
  return {
    schema: {
      entityTypes: { person: { label: "人物", color: "#3b82f6", shape: "circle" } },
      relationTypes: { knows: { label: "认识", color: "#94a3b8" } },
    },
    entities: [
      { id: "a", type: "person", label: "甲" },
      { id: "b", type: "person", label: "乙" },
      { id: "c", type: "person", label: "丙" },
    ],
    relations: [
      { id: "r1", source: "a", target: "b", type: "knows" },
      { id: "r2", source: "a", target: "c", type: "knows" },
    ],
  };
}

const entities = (w: ReturnType<typeof mount>) => w.findAll("g.yd-knowledge-graph__entity");

describe("normalizeGraphData — 纯函数契约", () => {
  test("无缺失/重复/数字时返回原引用（避免下游因引用变化重渲染）", () => {
    const data = baseData();
    expect(normalizeGraphData(data)).toBe(data);
  });

  test("合成 id 确定性：同一输入两次调用得到相同 id 序列", () => {
    const data = baseData();
    data.entities = [
      { type: "person", label: "x" },
      { type: "person", label: "y" },
    ];
    const a = normalizeGraphData(data).entities.map((e) => e.id);
    const b = normalizeGraphData(data).entities.map((e) => e.id);
    expect(a).toEqual(b);
    expect(new Set(a).size).toBe(2);
  });

  test("重复 id 的第二个实体获得不冲突的合成 id，关系引用仍指向第一个", () => {
    const data = baseData();
    data.entities = [
      { id: "dup", type: "person", label: "一" },
      { id: "dup", type: "person", label: "二" },
    ];
    const out = normalizeGraphData(data);
    expect(out.entities.map((e) => e.label)).toEqual(["一", "二"]);
    expect(new Set(out.entities.map((e) => e.id)).size).toBe(2);
    expect(out.entities[0]!.id).toBe("dup");
  });

  test("数字 id 归一为字符串，且关系的数字端点跟着归一", () => {
    const data = baseData();
    data.entities = [{ id: 42 as unknown as string, type: "person", label: "答案" }];
    data.relations = [];
    const out = normalizeGraphData(data);
    expect(out.entities[0]!.id).toBe("42");

    data.relations = [
      { id: "r", source: 42 as unknown as string, target: 42 as unknown as string, type: "knows" },
    ];
    expect(normalizeGraphData(data).relations[0]!.source).toBe("42");
  });
});

describe("YdKnowledgeGraph — id 归一后的可观测行为", () => {
  let w: ReturnType<typeof mount> | null = null;
  afterEach(() => {
    w?.unmount();
    w = null;
    document.body.innerHTML = "";
  });

  test('缺失 id 的实体不叠在同一坐标，layout-end 载荷无 "undefined" 键', async () => {
    const data = baseData();
    data.entities = [
      { type: "person", label: "A" } as never,
      { id: "u1", type: "person", label: "B" },
      { type: "person", label: "C" } as never,
    ];
    data.relations = [];
    w = mount(YdKnowledgeGraph, { props: { data, type: "circular" } });
    await nextTick();

    const keys = Object.keys(
      (w.emitted("layout-end")!.at(-1) as unknown[])[0] as Record<string, unknown>,
    );
    expect(keys).toHaveLength(3);
    expect(keys).not.toContain("undefined");

    const transforms = entities(w).map((el) => el.attributes("transform"));
    expect(transforms).toHaveLength(3);
    expect(new Set(transforms).size).toBe(3);
  });

  test("重复 id 的实体：点击第二个只选中它（而非把所有同 id 实体一起选中）", async () => {
    const data = baseData();
    data.entities = [
      { id: "dup", type: "person", label: "一" },
      { id: "dup", type: "person", label: "二" },
    ];
    data.relations = [];
    w = mount(YdKnowledgeGraph, { props: { data } });
    await nextTick();

    const ids = entities(w).map((el) => el.attributes("data-entity-id"));
    expect(new Set(ids).size).toBe(2);

    await entities(w)[1]!.trigger("click");
    await nextTick();
    const selected = entities(w).filter((el) => el.classes().includes("is-selected"));
    // 只有被点的那一个进选中态；第二个实体拿到合成 id ⇒ 不会连带选中同 id 的第一个
    expect(selected).toHaveLength(1);
    expect(selected[0]!.attributes("data-entity-id")).toBe(ids[1]);
  });

  test("数字 id：搜索能命中、findPath 能定位（Map 键不再是 number）", async () => {
    const data = baseData();
    data.entities = [
      { id: 42 as unknown as string, type: "person", label: "答案" },
      { id: "b", type: "person", label: "乙" },
    ];
    data.relations = [{ id: "r", source: 42 as unknown as string, target: "b", type: "knows" }];
    w = mount(YdKnowledgeGraph, { props: { data, showSearch: true } });
    await nextTick();

    expect(w.find('[data-entity-id="42"]').exists()).toBe(true);

    const vm = w.vm as unknown as { findPath: (s: string, t: string) => unknown[] | null };
    expect(vm.findPath("42", "b")).not.toBeNull();

    await w.find("input.yd-knowledge-graph__search-input").setValue("42");
    await nextTick();
    const target = w.find('[data-entity-id="42"]');
    expect(target.classes()).not.toContain("is-dimmed");
    expect(w.find(".yd-knowledge-graph__search-count").text()).toContain("1 / 2");
  });

  test("expand 未知 id 不发 entity-expand（旧实现把 undefined 当实体 emit）", async () => {
    w = mount(YdKnowledgeGraph, { props: { data: baseData() } });
    await nextTick();
    const vm = w.vm as unknown as { expand: (id: string) => void };

    vm.expand("ghost");
    await nextTick();
    expect(w.emitted("entity-expand")).toBeUndefined();

    vm.expand("a");
    await nextTick();
    const payload = (w.emitted("entity-expand")![0] as unknown[])[0] as { id: string };
    expect(payload.id).toBe("a");
  });

  test("重复 id 的关系：点击第二条边 emit 的是第二条（而非 find 命中的第一条）", async () => {
    const data = baseData();
    data.relations = [
      { id: "r-dup", source: "a", target: "b", type: "knows" },
      { id: "r-dup", source: "a", target: "c", type: "knows" },
    ];
    w = mount(YdKnowledgeGraph, { props: { data } });
    await nextTick();

    const rels = w.findAll("g.yd-knowledge-graph__relation");
    expect(rels).toHaveLength(2);
    await rels[1]!.trigger("click");
    await nextTick();

    const payload = (w.emitted("relation-click")!.at(-1) as unknown[])[0] as { target: string };
    expect(payload.target).toBe("c");
  });

  test('空串 id 是合法 id：findPath 从 "" 出发仍返回完整路径（旧实现 while(cur) 丢掉源节点）', async () => {
    const data = baseData();
    data.entities = [{ id: "", type: "person", label: "空" }, ...baseData().entities.slice(1)];
    data.relations = [{ id: "r", source: "", target: "b", type: "knows" }];
    w = mount(YdKnowledgeGraph, { props: { data } });
    await nextTick();

    // `""` 必须留在 DOM 上（归一规则是「字符串原样保留」）
    expect(w.find('[data-entity-id=""]').exists()).toBe(true);

    const vm = w.vm as unknown as { findPath: (s: string, t: string) => { id: string }[] | null };
    const path = vm.findPath("", "b");
    expect(path).not.toBeNull();
    expect(path!.map((e) => e.id)).toEqual(["", "b"]);
  });

  test("空串 id 作为径向布局根：仍产出坐标（旧实现 if(!root) 直接返回空 positions）", async () => {
    const data = baseData();
    data.entities = [
      { id: "", type: "person", label: "空" },
      { id: "b", type: "person", label: "乙" },
    ];
    data.relations = [{ id: "r", source: "", target: "b", type: "knows" }];
    w = mount(YdKnowledgeGraph, { props: { data, type: "radial", rootId: "" } });
    await nextTick();

    const keys = Object.keys(
      (w.emitted("layout-end")!.at(-1) as unknown[])[0] as Record<string, unknown>,
    );
    expect(keys).toHaveLength(2);
    const transforms = entities(w).map((el) => el.attributes("transform"));
    expect(new Set(transforms.filter(Boolean)).size).toBe(2);
  });

  test("空串 id 作为 expandDepth 起点：自动展开仍然生效（旧实现 !startId 判成无根）", async () => {
    const data = baseData();
    data.entities = [
      { id: "", type: "person", label: "空", expandable: true },
      { id: "b", type: "person", label: "乙", expandable: true },
    ];
    data.relations = [{ id: "r", source: "", target: "b", type: "knows" }];
    w = mount(YdKnowledgeGraph, {
      props: { data, type: "circular", expandDepth: 1, rootId: "", expandable: true },
    });
    await nextTick();

    const toggleText = (id: string) =>
      w!.find(`[data-entity-id="${id}"] .yd-knowledge-graph__entity-toggle-text`).text();

    // depth=1 只收集距离 0 的那一层，即根自身 `""` ⇒ 展开态是 `−`
    expect(toggleText("")).toBe("−");
    // 对照：距离 1 的 `b` 不在收集范围，仍是折叠态 `+` —— 这条防止「一切皆展开」的假绿
    expect(toggleText("b")).toBe("+");
  });

  test("空串 id 的实体可拖拽：坐标随指针变化（旧实现 !draggingId 丢弃全部移动）", async () => {
    const data = baseData();
    data.entities = [
      { id: "", type: "person", label: "空" },
      { id: "b", type: "person", label: "乙" },
    ];
    data.relations = [];
    w = mount(YdKnowledgeGraph, { props: { data, type: "circular" }, attachTo: document.body });
    await nextTick();

    const root = () => w!.find('[data-entity-id=""]');
    const before = root().attributes("transform");
    expect(before).toBeTruthy();

    root().element.dispatchEvent(pointerEvent("pointerdown", { clientX: 10, clientY: 10 }));
    await nextTick();
    window.dispatchEvent(pointerEvent("pointermove", { clientX: 90, clientY: 70 }));
    await nextTick();
    const moved = root().attributes("transform");
    window.dispatchEvent(pointerEvent("pointerup", { clientX: 90, clientY: 70 }));
    await nextTick();

    // 拖拽把坐标改写成指针的世界坐标：移动前后必须不同
    expect(moved).not.toBe(before);
    expect(root().attributes("transform")).toBe(moved);

    // 对照：非空 id 的实体同样能拖 —— 证明这条用例锚定的是「空串被当成无值」而非「拖拽整体失效」
    const other = () => w!.find('[data-entity-id="b"]');
    const otherBefore = other().attributes("transform");
    other().element.dispatchEvent(pointerEvent("pointerdown", { clientX: 10, clientY: 10 }));
    await nextTick();
    window.dispatchEvent(pointerEvent("pointermove", { clientX: 120, clientY: 100 }));
    await nextTick();
    window.dispatchEvent(pointerEvent("pointerup", { clientX: 120, clientY: 100 }));
    await nextTick();
    expect(other().attributes("transform")).not.toBe(otherBefore);
  });
});

function pointerEvent(type: string, init: Record<string, unknown>): PointerEvent {
  const ev = new MouseEvent(type, { bubbles: true, ...(init as MouseEventInit) });
  Object.assign(ev, { pointerId: 1, pointerType: "mouse", button: 0, ...init });
  return ev as PointerEvent;
}
