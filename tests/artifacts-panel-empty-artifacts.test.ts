/**
 * YdArtifactsPanel 的 `artifacts` 默认值。
 *
 * 原声明为必填 `artifacts: ArtifactItem[]`，setup 里直接 `props.artifacts[0]?.id`。
 * 消费方的产物列表几乎总是异步加载的（`ref<ArtifactItem[]>()` 在请求回来前是
 * `undefined`），此时 setup 抛 `Cannot read properties of undefined (reading '0')`
 * ——整个组件连空状态都渲染不出来，且报错发生在 setup 而非渲染阶段，很难归因。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdArtifactsPanel from "../src/components/data-display/artifact/artifacts-panel.vue";

const ITEM = { id: "a1", title: "Code", type: "code" as const, content: "x" };

describe("YdArtifactsPanel · artifacts 默认值", () => {
  test("不传 artifacts 可正常挂载（空状态）", () => {
    const w = mount(YdArtifactsPanel);
    expect(w.find(".yd-artifacts-panel").exists()).toBe(true);
  });

  test("artifacts 显式传 undefined 可正常挂载", () => {
    const w = mount(YdArtifactsPanel, { props: { artifacts: undefined } });
    expect(w.find(".yd-artifacts-panel").exists()).toBe(true);
  });

  test("空数组与缺省行为一致", () => {
    const w = mount(YdArtifactsPanel, { props: { artifacts: [] } });
    expect(w.find(".yd-artifacts-panel").exists()).toBe(true);
  });

  test("有数据时正常渲染条目（对照组）", () => {
    const w = mount(YdArtifactsPanel, { props: { artifacts: [ITEM] } });
    expect(w.html()).toContain("Code");
  });

  test("从 undefined 变为有数据时能渲染出来", async () => {
    const w = mount(YdArtifactsPanel, { props: { artifacts: undefined } });
    await w.setProps({ artifacts: [ITEM] });
    expect(w.html()).toContain("Code");
  });
});
