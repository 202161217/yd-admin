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

describe("YdButtonGroup", () => {
  test("渲染插槽内的按钮", () => {
    const w = mount(YdButtonGroup, {
      slots: { default: "<button>A</button><button>B</button>" },
    });
    expect(w.findAll("button")).toHaveLength(2);
    expect(w.classes()).toContain("yd-button-group");
  });

  test("vertical 与 size 类", () => {
    const w = mount(YdButtonGroup, { props: { vertical: true, size: "small" } });
    expect(w.classes()).toContain("yd-button-group--vertical");
    expect(w.classes()).toContain("yd-button-group--small");
  });
});
