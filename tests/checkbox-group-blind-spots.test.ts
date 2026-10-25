/**
 * T2.1 盲区第四批（收官）：YdImagePreviewGroup / YdLayoutContent / YdToolUi /
 * YdButtonGroup / YdCheckboxGroup / YdLayoutFooter / YdLoginCentered
 */
import { describe, expect, test } from "vite-plus/test";
import { defineComponent, h, inject } from "vue";
import { mount } from "@vue/test-utils";
import YdImagePreviewGroup from "../src/components/data-display/image/image-preview-group.vue";
import { IMAGE_PREVIEW_GROUP_KEY } from "../src/constants/injection-keys";
import YdLayoutContent from "../src/components/layout/layout/layout-content.vue";
import YdToolUi from "../src/components/base/generative-ui/tool-ui.vue";
import {
  registerToolRenderer,
  unregisterToolRenderer,
} from "../src/components/base/generative-ui/register-tool";
import YdButtonGroup from "../src/components/base/button-group/button-group.vue";
import YdCheckboxGroup from "../src/components/base/checkbox/checkbox-group.vue";
import YdLayoutFooter from "../src/components/layout/layout/layout-footer.vue";
import YdLoginCentered from "../src/components/base/login/login-centered.vue";

describe("YdCheckboxGroup", () => {
  const options = [
    { label: "苹果", value: "apple" },
    { label: "香蕉", value: "banana" },
    { label: "禁用项", value: "locked", disabled: true },
  ];

  test("渲染全部选项为复选框并带 aria-label", () => {
    const w = mount(YdCheckboxGroup, { props: { options, ariaLabel: "水果选择" } });
    expect(w.findAll("input[type='checkbox']")).toHaveLength(3);
    expect(w.find("[role='group']").attributes("aria-label")).toBe("水果选择");
    expect(w.text()).toContain("苹果");
  });

  test("勾选/取消经 update:modelValue 回写数组", async () => {
    const w = mount(YdCheckboxGroup, { props: { options, modelValue: [] } });
    const inputs = w.findAll("input[type='checkbox']");
    await inputs[0]!.setValue(true);
    expect(w.emitted("update:modelValue")!.at(-1)).toEqual([["apple"]]);
    await inputs[0]!.setValue(false);
    expect(w.emitted("update:modelValue")!.at(-1)).toEqual([[]]);
  });

  test("整体 disabled 时选项不可用", () => {
    const w = mount(YdCheckboxGroup, { props: { options, disabled: true } });
    for (const input of w.findAll("input[type='checkbox']")) {
      expect(input.attributes("disabled")).toBeDefined();
    }
  });
});
