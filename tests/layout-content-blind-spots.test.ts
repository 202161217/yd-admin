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

describe("YdLayoutContent", () => {
  test("渲染 main 元素与插槽，padding 生效", () => {
    const w = mount(YdLayoutContent, {
      props: { padding: 24 },
      slots: { default: "<p>内容</p>" },
    });
    expect(w.element.tagName).toBe("MAIN");
    expect(w.text()).toContain("内容");
    expect(w.attributes("style")).toContain("padding: 24px");
  });

  test("自定义 class 与 style 合并", () => {
    const w = mount(YdLayoutContent, {
      props: { class: "my-content", style: { color: "red" } },
    });
    expect(w.classes()).toContain("my-content");
    expect(w.attributes("style")).toContain("color");
  });
});
