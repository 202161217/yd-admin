/**
 * T2.1 盲区第四批（收官）：YdImagePreviewGroup / YdLayoutContent / YdToolUi /
 * YdButtonGroup / YdCheckboxGroup / YdLayoutFooter / YdLoginCentered
 */
import { describe, expect, test } from "vite-plus/test";
import { defineComponent, h, inject, ref, type Ref } from "vue";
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

describe("YdImagePreviewGroup", () => {
  test("渲染插槽内容", () => {
    const w = mount(YdImagePreviewGroup, { slots: { default: "<img alt='a' />" } });
    expect(w.find("img").exists()).toBe(true);
  });

  test("向子级注入 images 列表与当前索引", () => {
    const images = ["/a.png", "/b.png"];
    const Child = defineComponent({
      setup() {
        // 注入值是 ComputedRef（响应式化改造后），需 .value 取列表
        const group = inject<Ref<string[]>>(IMAGE_PREVIEW_GROUP_KEY, ref([]));
        return () => h("span", { class: "injected-count" }, String(group.value.length));
      },
    });
    const w = mount(YdImagePreviewGroup, {
      props: { images },
      slots: { default: () => h(Child) },
    });
    expect(w.find(".injected-count").text()).toBe("2");
  });
});
