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

describe("YdLoginCentered", () => {
  test("默认渲染 i18n 标题与副标题", () => {
    const w = mount(YdLoginCentered, { attachTo: document.body });
    expect(w.text()).toContain("系统登录");
    expect(w.text()).toContain("高效、简洁、易用的后台管理系统");
    w.unmount();
  });

  test("type 视觉预设生效（gradient）", () => {
    const w = mount(YdLoginCentered, { props: { type: "gradient" }, attachTo: document.body });
    expect(w.html()).toContain("gradient");
    w.unmount();
  });

  test("受控 error 展示错误信息", () => {
    const w = mount(YdLoginCentered, {
      props: { error: "账号或密码错误" },
      attachTo: document.body,
    });
    expect(w.text()).toContain("账号或密码错误");
    w.unmount();
  });
});
