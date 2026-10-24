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
import { registerToolRenderer, unregisterToolRenderer } from "../src/components/base/generative-ui/register-tool";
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
        const group = inject<string[]>(IMAGE_PREVIEW_GROUP_KEY, []);
        return () => h("span", { class: "injected-count" }, String(group.length));
      },
    });
    const w = mount(YdImagePreviewGroup, {
      props: { images },
      slots: { default: () => h(Child) },
    });
    expect(w.find(".injected-count").text()).toBe("2");
  });
});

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

describe("YdToolUi", () => {
  const call = { name: "web_search", arguments: { query: "vue3" }, status: "success" };

  test("头部渲染工具名与状态，默认折叠（无 body）", () => {
    const w = mount(YdToolUi, { props: { call } });
    expect(w.find(".yd-tool-ui__name").text()).toBe("web_search");
    expect(w.find(".yd-tool-ui__status").text()).toBe("success");
    expect(w.find(".yd-tool-ui__body").exists()).toBe(false);
    expect(w.find(".yd-tool-ui__head").attributes("aria-expanded")).toBe("false");
  });

  test("点击头部展开：无注册渲染器时显示格式化参数 JSON", async () => {
    const w = mount(YdToolUi, { props: { call } });
    await w.find(".yd-tool-ui__head").trigger("click");
    expect(w.find(".yd-tool-ui__body").exists()).toBe(true);
    expect(w.find(".yd-tool-ui__head").attributes("aria-expanded")).toBe("true");
    expect(w.find(".yd-tool-ui__raw").text()).toContain('"query": "vue3"');
  });

  test("defaultExpanded 直接展开", () => {
    const w = mount(YdToolUi, { props: { call, defaultExpanded: true } });
    expect(w.find(".yd-tool-ui__body").exists()).toBe(true);
  });

  test("注册的自定义渲染器优先生效", async () => {
    registerToolRenderer("custom_tool", () =>
      h("div", { class: "custom-render" }, "自定义渲染"),
    );
    try {
      const w = mount(YdToolUi, {
        props: { call: { name: "custom_tool", arguments: {} }, defaultExpanded: true },
      });
      expect(w.find(".custom-render").text()).toBe("自定义渲染");
    } finally {
      unregisterToolRenderer("custom_tool");
    }
  });
});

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
