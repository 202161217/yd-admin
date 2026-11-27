/**
 * 知识图谱对「类型必填、运行时缺失」的消费者数据容错（第二百四十五轮）
 *
 * `KgEntity.id` / `type` / `label` 与 `KgEntityTypeConfig.label` 在类型上都是必填
 * string，但 JS 消费者与后端回填的数据经常整字段缺失 —— 类型系统不是运行时守卫。
 * 实测五处：
 *  ① `matchedIds` 的 `e.label.toLowerCase()` —— 搜索时抛 TypeError（Vue 吞进
 *     errorHandler），**全部实体消失**，控制台无报错；
 *  ② `matchedIds` 的 `e.id.toLowerCase()` —— 同上，且被 ① 的短路掩盖（只有查询词
 *     不匹配 label 时才走到）；
 *  ③ `resolveEntityType(...).label.toLowerCase()` —— schema 声明了类型但漏写
 *     `label` 时同样抛错；
 *  ④ `hashIndex` 的 `key.length` —— 实体缺 `type` 时在**挂载期**抛
 *     `TypeError: Cannot read properties of undefined (reading 'length')`；
 *  ⑤ `resolveEntityType` 的 `label: declared.label` 裸透传 —— 图例渲染成空白文本。
 *
 * 归一放在唯一汇合点 `kg-schema.ts`（`renderedEntities` / 图例 / 缩略图 / 搜索 /
 * 详情面板五处消费点全部经它），`matchedIds` 侧另加同族口径（flow-chart 的
 * `use-search.ts` 早就写成 `node.label?.toLowerCase()`）。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdKnowledgeGraph from "../src/components/data-display/knowledge-graph/knowledge-graph.vue";
import KgLegend from "../src/components/data-display/knowledge-graph/components/kg-legend.vue";
import {
  resolveEntityType,
  resolveRelationType,
} from "../src/components/data-display/knowledge-graph/kg-schema";
import type { KgData, KgSchema } from "../src/components/data-display/knowledge-graph/types";

interface Harness {
  wrapper: ReturnType<typeof mount>;
  errors: unknown[];
}

function mountGraph(data: unknown, extra: Record<string, unknown> = {}): Harness {
  const errors: unknown[] = [];
  const wrapper = mount(YdKnowledgeGraph, {
    props: { data: data as KgData, showSearch: true, ...extra },
    attachTo: document.body,
    global: { config: { errorHandler: (e: unknown) => errors.push(e) } },
  });
  return { wrapper, errors };
}

async function typeQuery(wrapper: ReturnType<typeof mount>, q: string): Promise<void> {
  const input = wrapper.find(".yd-knowledge-graph__search-input");
  expect(input.exists()).toBe(true);
  await input.setValue(q);
  await nextTick();
  await nextTick();
}

function cleanup(wrapper: ReturnType<typeof mount>): void {
  wrapper.unmount();
  document.body.innerHTML = "";
}

describe("YdKnowledgeGraph — 消费者数据缺字段不崩", () => {
  test("实体缺 label：搜索不崩，配对实体照常渲染与弱化（缺陷 ①）", async () => {
    const { wrapper, errors } = mountGraph({
      entities: [
        { id: "a", type: "person" }, // 缺 label
        { id: "b", type: "person", label: "Bob" },
      ],
      relations: [],
    });
    await nextTick();
    const before = wrapper.findAll("[data-kg-node='entity']").length;
    // "b" 只命中 Bob —— 缺 label 的实体应被跳过而不是让整张图消失。
    // （不能用 "o"：它同时命中类型名 "person"，那是既有的类型名参与匹配语义。）
    await typeQuery(wrapper, "b");
    const nodes = wrapper.findAll("[data-kg-node='entity']");
    const dimmed = nodes.filter((n) => n.classes().includes("is-dimmed")).length;
    const count = wrapper.find(".yd-knowledge-graph__search-count").text();
    cleanup(wrapper);
    expect({ before, nodes: nodes.length, dimmed, count, errCount: errors.length }).toEqual({
      before: 2,
      nodes: 2,
      dimmed: 1,
      count: "1 / 2",
      errCount: 0,
    });
  });

  test("实体缺 id：不匹配的查询词也不崩，且不计入命中数（缺陷 ②）", async () => {
    const { wrapper, errors } = mountGraph({
      entities: [
        { type: "person", label: "Alice" }, // 缺 id
        { id: "b", type: "person", label: "Bob" },
      ],
      relations: [],
    });
    await nextTick();
    // "zzz" 对 label 不匹配 ⇒ 必然走到 id 分支；有 id 命中的实现会短路掩盖此处
    await typeQuery(wrapper, "zzz");
    const count = wrapper.find(".yd-knowledge-graph__search-count").text();
    cleanup(wrapper);
    expect({ count, errCount: errors.length }).toEqual({ count: "0 / 2", errCount: 0 });
  });

  test("schema 声明了类型但漏写 label：搜索不崩，类型名参与匹配（缺陷 ③）", async () => {
    const { wrapper, errors } = mountGraph({
      entities: [
        { id: "a", type: "person", label: "Alice" },
        { id: "b", type: "org", label: "ACME" },
      ],
      relations: [],
      // person 声明了 color 但没 label ⇒ 回退成类型名 "person"
      schema: { entityTypes: { person: { color: "#f00" } } },
    });
    await nextTick();
    await typeQuery(wrapper, "person");
    const count = wrapper.find(".yd-knowledge-graph__search-count").text();
    cleanup(wrapper);
    expect({ count, errCount: errors.length }).toEqual({ count: "1 / 2", errCount: 0 });
  });

  test("实体缺 type：挂载期不崩，仍按兜底配置渲染（缺陷 ④）", async () => {
    const { wrapper, errors } = mountGraph({
      entities: [
        { id: "a", label: "Alice" }, // 缺 type
        { id: "b", type: "person", label: "Bob" },
      ],
      relations: [],
    });
    await nextTick();
    const nodes = wrapper.findAll("[data-kg-node='entity']").length;
    cleanup(wrapper);
    expect({ nodes, errCount: errors.length }).toEqual({ nodes: 2, errCount: 0 });
  });

  test("关系缺 type / schema 关系类型缺 label：详情面板与图例不崩（缺陷 ③ 同族）", async () => {
    const { wrapper, errors } = mountGraph({
      entities: [
        { id: "a", type: "person", label: "Alice" },
        { id: "b", type: "person", label: "Bob" },
      ],
      // 关系缺 type ⇒ resolveRelationType(undefined type) 不得抛错
      relations: [{ id: "r1", sourceId: "a", targetId: "b" }],
      schema: { relationTypes: { knows: { color: "#00f" } } },
    });
    await nextTick();
    const nodes = wrapper.findAll("[data-kg-node='entity']").length;
    cleanup(wrapper);
    expect({ nodes, errCount: errors.length }).toEqual({ nodes: 2, errCount: 0 });
  });
});

describe("KgLegend — 声明的类型漏写 label 时回退类型名（缺陷 ⑤）", () => {
  const baseProps = {
    hiddenEntityTypes: new Set<string>(),
    hiddenRelationTypes: new Set<string>(),
  };

  test("实体类型缺 label：图例文本是类型名而不是空串", () => {
    const schema = { entityTypes: { person: { color: "#f00" } } } as unknown as KgSchema;
    const wrapper = mount(KgLegend, { props: { ...baseProps, schema } });
    const text = wrapper.find("button").text();
    wrapper.unmount();
    expect(text).toContain("person");
    expect(text).not.toBe("");
  });

  test("关系类型缺 label：图例文本是类型名而不是空串", () => {
    const schema = { relationTypes: { knows: { color: "#00f" } } } as unknown as KgSchema;
    const wrapper = mount(KgLegend, { props: { ...baseProps, schema } });
    const text = wrapper.find("button").text();
    wrapper.unmount();
    expect(text).toContain("knows");
  });

  test("正对照：有 label 时用 label 而不是类型名", () => {
    const schema = {
      entityTypes: { person: { label: "人物" } },
      relationTypes: { knows: { label: "认识" } },
    } as KgSchema;
    const wrapper = mount(KgLegend, { props: { ...baseProps, schema } });
    const texts = wrapper.findAll("button").map((b) => b.text());
    wrapper.unmount();
    expect(texts).toEqual(["人物", "认识"]);
  });
});

describe("resolveEntityType / resolveRelationType — 归一化单测", () => {
  test("正对照：声明的 label / color 原样生效", () => {
    const schema = {
      entityTypes: { person: { label: "人物", color: "#123456", shape: "rect", size: 40 } },
      relationTypes: { knows: { label: "认识", color: "#abcdef", dashed: true } },
    } as KgSchema;
    expect(resolveEntityType(schema, "person")).toMatchObject({
      label: "人物",
      color: "#123456",
      shape: "rect",
      size: 40,
    });
    expect(resolveRelationType(schema, "knows")).toEqual({
      label: "认识",
      color: "#abcdef",
      dashed: true,
    });
  });

  test("正对照：未声明的类型回退到类型名 + 确定性兜底色", () => {
    const a = resolveEntityType(undefined, "ghost");
    expect(a.label).toBe("ghost");
    expect(typeof a.color).toBe("string");
    expect(a.color).toMatch(/^#[0-9a-f]{6}$/i);
    // 同一类型两次解析结果必须一致（哈希确定性）
    expect(resolveEntityType(undefined, "ghost").color).toBe(a.color);
    expect(resolveRelationType(undefined, "link").label).toBe("link");
  });

  test("非字符串 type 回退为空串而非抛错（缺陷 ④ 根因）", () => {
    expect(() => resolveEntityType(undefined, undefined as unknown as string)).not.toThrow();
    const cfg = resolveEntityType(undefined, undefined as unknown as string);
    expect(cfg.label).toBe("");
    expect(cfg.color).toMatch(/^#[0-9a-f]{6}$/i);
    expect(() => resolveRelationType(undefined, null as unknown as string)).not.toThrow();
    expect(resolveRelationType(undefined, null as unknown as string).label).toBe("");
  });

  test("声明类型漏写 label 时回退类型名；空串 label 同样回退", () => {
    const schema = {
      entityTypes: { person: { color: "#f00" }, org: { label: "", color: "#0f0" } },
      relationTypes: { knows: { color: "#00f" } },
    } as unknown as KgSchema;
    expect(resolveEntityType(schema, "person").label).toBe("person");
    expect(resolveEntityType(schema, "org").label).toBe("org");
    expect(resolveRelationType(schema, "knows").label).toBe("knows");
  });
});
