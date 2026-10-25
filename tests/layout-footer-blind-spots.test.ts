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

describe("YdLayoutFooter", () => {
  test("渲染 footer 语义标签、插槽与高度", () => {
    const w = mount(YdLayoutFooter, {
      props: { height: 48 },
      slots: { default: "<span>版权信息</span>" },
    });
    expect(w.element.tagName).toBe("FOOTER");
    expect(w.text()).toContain("版权信息");
    expect(w.attributes("style")).toContain("height: 48px");
  });

  test("tag prop 可换标签，class 合并", () => {
    const w = mount(YdLayoutFooter, { props: { tag: "div", class: "my-footer" } });
    expect(w.element.tagName).toBe("DIV");
    expect(w.classes()).toContain("my-footer");
  });
});
