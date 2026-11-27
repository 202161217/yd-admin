/**
 * YdKnowledgeGraph —— 实体的 `highlighted` 状态必须有视觉表现。
 *
 * 三条文档承诺都依赖它：
 * - `highlightNeighbors: true`「悬停是否高亮邻居」
 * - `highlightPath(source, target)`「高亮最短路径」
 * - 「点击边…并高亮其两端实体」
 *
 * 但实现对 `highlighted` 只做了一件事：拼进类名 `.yd-kg-entity--highlighted`，
 * 而全库**没有这条 CSS 规则**，`fill` / `stroke` / `strokeWidth` 三个视觉属性也都不读它。
 * 后果是悬停一个实体时只有连线变粗（`kg-relation` 的 stroke-width 读了 highlighted），
 * 邻居**节点**毫无变化 —— 一半的高亮是隐形的。
 *
 * 与第二百六十八轮 `YdSelect` 的 `--focused` 是同一条缺陷的另一形态：
 * 那里缺 CSS 规则，这里连属性绑定都没接上。
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import KgEntity from "../src/components/data-display/knowledge-graph/components/kg-entity.vue";

const base = {
  entity: { id: "e1", name: "Entity 1", type: "person" },
  radius: 20,
  color: "#aabbcc",
};

describe("YdKnowledgeGraph – entity highlighted is visible", () => {
  test("highlighted changes the stroke color", () => {
    const plain = mount(KgEntity, { props: { ...base, highlighted: false } });
    const hi = mount(KgEntity, { props: { ...base, highlighted: true } });

    const plainStroke = plain.find("polygon, rect, circle, path").attributes("stroke");
    const hiStroke = hi.find("polygon, rect, circle, path").attributes("stroke");

    expect(plainStroke).toBeTruthy();
    expect(hiStroke).toBeTruthy();
    expect(hiStroke).not.toBe(plainStroke);
    expect(hiStroke).toContain("selected-ring");

    plain.unmount();
    hi.unmount();
  });

  test("highlighted widens the stroke", () => {
    const plain = mount(KgEntity, { props: { ...base, highlighted: false } });
    const hi = mount(KgEntity, { props: { ...base, highlighted: true } });

    const plainWidth = Number(plain.find("polygon, rect, circle, path").attributes("stroke-width"));
    const hiWidth = Number(hi.find("polygon, rect, circle, path").attributes("stroke-width"));

    expect(hiWidth).toBeGreaterThan(plainWidth);

    plain.unmount();
    hi.unmount();
  });

  test("selection outranks highlighting", () => {
    const selected = mount(KgEntity, { props: { ...base, selected: true, highlighted: true } });
    const width = Number(selected.find("polygon, rect, circle, path").attributes("stroke-width"));
    expect(width).toBe(3);
    selected.unmount();
  });

  test("focus outranks highlighting", () => {
    const focused = mount(KgEntity, { props: { ...base, focused: true, highlighted: true } });
    const width = Number(focused.find("polygon, rect, circle, path").attributes("stroke-width"));
    expect(width).toBe(2);
    focused.unmount();
  });

  test("a plain entity keeps the neutral border", () => {
    const plain = mount(KgEntity, { props: base });
    const stroke = plain.find("polygon, rect, circle, path").attributes("stroke");
    expect(stroke).toContain("knowledge-graph-border");
    expect(Number(plain.find("polygon, rect, circle, path").attributes("stroke-width"))).toBe(1);
    plain.unmount();
  });
});
