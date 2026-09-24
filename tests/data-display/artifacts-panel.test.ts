/**
 * YdArtifactsPanel 版本滑杆（I6）测试。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount, type VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
import { YdArtifactsPanel } from "../../src/components/data-display/artifact/index";
import type { ArtifactItem } from "../../src/components/data-display/artifact/types";

const artifacts: ArtifactItem[] = [
  {
    id: "a1",
    title: "计数器",
    type: "code",
    language: "vue",
    content: "v0",
    versions: ["v0", "v1", "v2"],
  },
];

function mountPanel() {
  return mount(YdArtifactsPanel, {
    props: { artifacts },
    attachTo: document.body,
  }) as VueWrapper;
}

describe("YdArtifactsPanel 版本滑杆", () => {
  test("多版本时显示滑杆，切换写入对应快照", async () => {
    const wrapper = mountPanel();
    const slider = wrapper.find(".yd-artifacts-panel__version-slider");
    expect(slider.exists()).toBe(true);
    expect(wrapper.text()).toContain("1/3");

    await slider.setValue("2");
    await nextTick();

    const emitted = wrapper.emitted("update:artifacts");
    expect(emitted).toBeTruthy();
    const next = emitted![emitted!.length - 1]![0] as ArtifactItem[];
    expect(next[0].content).toBe("v2");
    wrapper.unmount();
  });

  test("单版本时不显示滑杆", () => {
    const wrapper = mount(YdArtifactsPanel, {
      props: { artifacts: [{ id: "a1", title: "T", type: "code", content: "x" }] },
      attachTo: document.body,
    });
    expect(wrapper.find(".yd-artifacts-panel__version-slider").exists()).toBe(false);
    wrapper.unmount();
  });

  test("多版本时切换 diff 视图并展示增删统计", async () => {
    const wrapper = mountPanel();
    await wrapper.find(".yd-artifacts-panel__version-slider").setValue("1");
    await nextTick();

    // diff 按钮（版本 >1 时出现）
    const buttons = wrapper.findAll(".yd-artifacts-panel__btn");
    const diffBtn = buttons.find((b) => b.attributes("title") === "对比");
    expect(diffBtn).toBeTruthy();
    await diffBtn!.trigger("click");
    await nextTick();

    expect(wrapper.find(".yd-artifacts-panel__diff").exists()).toBe(true);
    expect(wrapper.find(".yd-artifacts-panel__diff-added").exists()).toBe(true);
    expect(wrapper.find(".yd-artifacts-panel__diff-removed").exists()).toBe(true);
    wrapper.unmount();
  });
});
