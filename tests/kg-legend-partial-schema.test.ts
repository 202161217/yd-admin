/**
 * KgLegend 对部分 schema 的容错
 *
 * `KgSchema.entityTypes` / `relationTypes` 在类型上是必填，但本组件的
 * `resolveEntityType` / `resolveRelationType` 用的是 `schema?.entityTypes?.[type]`，
 * 设计上就允许「只声明一半」。图例这两个 computed 曾是唯一没跟上该约定的地方：
 * 只判 `!props.schema`，然后直接 `Object.entries(props.schema.entityTypes)` ——
 * 数据驱动场景（JSON 来自后端 / 用户配置）漏掉任一字段时抛
 * `TypeError: Cannot convert undefined or null to object`，整个图渲染失败。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import KgLegend from "../src/components/data-display/knowledge-graph/components/kg-legend.vue";
import type { KgSchema } from "../src/components/data-display/knowledge-graph/types";

const baseProps = {
  hiddenEntityTypes: new Set<string>(),
  hiddenRelationTypes: new Set<string>(),
};

function mountLegend(schema: KgSchema | undefined) {
  return mount(KgLegend, { props: { ...baseProps, schema } });
}

describe("KgLegend — 部分 schema 容错", () => {
  test("只有 entityTypes 时不抛错，且只渲染实体图例", () => {
    const wrapper = mountLegend({ entityTypes: { person: { label: "人物" } } } as KgSchema);
    expect(wrapper.findAll("button")).toHaveLength(1);
  });

  test("只有 relationTypes 时不抛错，且只渲染关系图例", () => {
    const wrapper = mountLegend({ relationTypes: { link: { label: "关联" } } } as KgSchema);
    expect(wrapper.findAll("button")).toHaveLength(1);
  });

  test("空 schema 对象渲染 0 个图例项而不是崩溃", () => {
    const wrapper = mountLegend({} as KgSchema);
    expect(wrapper.findAll("button")).toHaveLength(0);
  });

  test("schema 完全缺失同样安全", () => {
    const wrapper = mountLegend(undefined);
    expect(wrapper.findAll("button")).toHaveLength(0);
  });

  test("完整 schema 两类图例都渲染（对照，防止守卫把正常路径一起拦掉）", () => {
    const wrapper = mountLegend({
      entityTypes: { person: { label: "人物" } },
      relationTypes: { link: { label: "关联" } },
    });
    expect(wrapper.findAll("button")).toHaveLength(2);
  });
});
