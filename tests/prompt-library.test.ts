/**
 * YdPromptLibrary 测试（I8/B4）—— 渲染、分类筛选、搜索、
 * 占位符替换、加载/空态与插槽。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdPromptLibrary from "../src/components/base/prompt-library/prompt-library.vue";
import type { PromptTemplate } from "../src/components/base/prompt-library/types";

const templates: PromptTemplate[] = [
  {
    id: "code-review",
    title: "代码评审",
    description: "审一遍改动",
    category: "研发",
    content: "请评审这段 {language} 代码：\n{code}",
    variables: [
      { name: "language", default: "TypeScript" },
      { name: "code", description: "待评审代码" },
    ],
  },
  {
    id: "translate",
    title: "翻译",
    category: "写作",
    content: "把下面内容翻译成 {target}",
    variables: [{ name: "target", default: "英文" }],
  },
  {
    id: "summarize",
    title: "总结",
    description: "提炼要点",
    category: "写作",
    content: "总结要点",
  },
];

describe("YdPromptLibrary — 渲染", () => {
  test("渲染全部模板与计数", () => {
    const wrapper = mount(YdPromptLibrary, { props: { templates } });
    expect(wrapper.findAll(".yd-prompt-library__card")).toHaveLength(3);
    expect(wrapper.text()).toContain("3 个模板");
    expect(wrapper.text()).toContain("代码评审");
    expect(wrapper.text()).toContain("审一遍改动");
  });

  test("变量数量徽标", () => {
    const wrapper = mount(YdPromptLibrary, { props: { templates } });
    expect(wrapper.text()).toContain("2 个变量");
    expect(wrapper.text()).toContain("1 个变量");
  });

  test("分类从模板自动推导（保持首次出现顺序）", () => {
    const wrapper = mount(YdPromptLibrary, { props: { templates } });
    const tabs = wrapper.findAll(".yd-prompt-library__tab");
    expect(tabs.map((t) => t.text())).toEqual(["全部", "研发", "写作"]);
  });

  test("显式 categories 优先于自动推导", () => {
    const wrapper = mount(YdPromptLibrary, {
      props: { templates, categories: ["全部自定义"] },
    });
    expect(wrapper.findAll(".yd-prompt-library__tab").map((t) => t.text())).toEqual([
      "全部",
      "全部自定义",
    ]);
  });
});

describe("YdPromptLibrary — 筛选与搜索", () => {
  test("点击分类只显示该分类模板", async () => {
    const wrapper = mount(YdPromptLibrary, { props: { templates } });
    const tabs = wrapper.findAll(".yd-prompt-library__tab");
    await tabs[1]!.trigger("click"); // 研发
    expect(wrapper.findAll(".yd-prompt-library__card")).toHaveLength(1);
    expect(wrapper.text()).toContain("代码评审");

    await wrapper.findAll(".yd-prompt-library__tab")[0]!.trigger("click"); // 全部
    expect(wrapper.findAll(".yd-prompt-library__card")).toHaveLength(3);
  });

  test("搜索按标题与描述过滤（大小写不敏感）", async () => {
    const wrapper = mount(YdPromptLibrary, { props: { templates } });
    const search = wrapper.find(".yd-prompt-library__search");
    (search.element as HTMLInputElement).value = "审";
    await search.trigger("input");
    expect(wrapper.findAll(".yd-prompt-library__card")).toHaveLength(1);

    (search.element as HTMLInputElement).value = "提炼"; // 命中 description
    await search.trigger("input");
    expect(wrapper.findAll(".yd-prompt-library__card")).toHaveLength(1);
    expect(wrapper.text()).toContain("总结");
  });

  test("搜索无结果时显示空态", async () => {
    const wrapper = mount(YdPromptLibrary, { props: { templates } });
    const search = wrapper.find(".yd-prompt-library__search");
    (search.element as HTMLInputElement).value = "zzz不存在";
    await search.trigger("input");
    expect(wrapper.find(".yd-prompt-library__empty").exists()).toBe(true);
  });

  test("searchable=false 时不渲染搜索框", () => {
    const wrapper = mount(YdPromptLibrary, { props: { templates, searchable: false } });
    expect(wrapper.find(".yd-prompt-library__search").exists()).toBe(false);
  });
});

describe("YdPromptLibrary — 选择与占位符", () => {
  test("选中模板 emit content，{var} 用 default 替换", async () => {
    const wrapper = mount(YdPromptLibrary, { props: { templates } });
    await wrapper.findAll(".yd-prompt-library__card")[0]!.trigger("click");

    const emitted = wrapper.emitted("select")!;
    const [tpl, content] = emitted[0]! as [PromptTemplate, string];
    expect(tpl.id).toBe("code-review");
    // language 有 default → 替换；code 无 default → 保留占位符
    expect(content).toBe("请评审这段 TypeScript 代码：\n{code}");
  });

  test("无变量的模板原样返回", async () => {
    const wrapper = mount(YdPromptLibrary, { props: { templates } });
    await wrapper.findAll(".yd-prompt-library__card")[2]!.trigger("click");
    const [, content] = wrapper.emitted("select")![0]! as [PromptTemplate, string];
    expect(content).toBe("总结要点");
  });

  test("未知占位符保持原样（不做递归展开）", () => {
    const wrapper = mount(YdPromptLibrary, {
      props: {
        templates: [{ id: "x", title: "x", content: "{a} {unknown}" }],
      },
    });
    return wrapper
      .find(".yd-prompt-library__card")
      .trigger("click")
      .then(() => {
        const [, content] = wrapper.emitted("select")![0]! as [PromptTemplate, string];
        expect(content).toBe("{a} {unknown}");
      });
  });
});

describe("YdPromptLibrary — 状态", () => {
  test("loading 态隐藏列表", () => {
    const wrapper = mount(YdPromptLibrary, { props: { templates, loading: true } });
    expect(wrapper.find(".yd-prompt-library__list").exists()).toBe(false);
    expect(wrapper.find(".yd-prompt-library__loading").exists()).toBe(true);
  });

  test("空态与 empty 插槽", () => {
    const wrapper = mount(YdPromptLibrary, { props: { templates: [] } });
    expect(wrapper.find(".yd-prompt-library__empty").text()).toBe("暂无模板");
    const scoped = mount(YdPromptLibrary, {
      props: { templates: [] },
      slots: { empty: "<span>nope</span>" },
    });
    expect(scoped.find(".yd-prompt-library__empty").text()).toBe("nope");
  });

  test("分类 tab 带 role=tab 与 aria-selected", async () => {
    const wrapper = mount(YdPromptLibrary, { props: { templates } });
    const tabs = wrapper.findAll('[role="tab"]');
    expect(tabs[0]!.attributes("aria-selected")).toBe("true"); // 默认「全部」
    await tabs[1]!.trigger("click");
    expect(wrapper.findAll('[role="tab"]')[1]!.attributes("aria-selected")).toBe("true");
    expect(wrapper.findAll('[role="tab"]')[0]!.attributes("aria-selected")).toBe("false");
  });
});
