import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick, ref } from "vue";
import YdTableFilterDropdown from "../src/components/data-display/table/table-filter-dropdown.vue";
import YdMarkdown from "../src/components/base/markdown/markdown.vue";
import YdChatPage from "../src/components/base/chat-page/chat-page.vue";

/**
 * 输入法组合期间按 Enter 是「确认候选词」，不是「提交 / 前进」。
 *
 * 三处站点（chat-page 编辑框、markdown 查找/替换框、table 文本筛选框）此前都没有
 * `isComposing` 判定，用户输入拼音后按 Enter 选词，会当场提交半截拼音或跳走。
 * 库内已有三处正确范本：`table-body.handleEditorKeydown`、
 * `flow-toolbar.handleSearchKeydown`、`use-inline-edit.handleKeydown`。
 *
 * 每条用例都成对：组合 Enter 必须无动作，紧随其后的普通 Enter 必须仍然生效
 * —— 后半句是「保护没有把功能一起关掉」的对照。
 */

describe("IME composition Enter does not trigger submit actions", () => {
  test("table 文本筛选框：组合 Enter 不 apply，普通 Enter 仍 apply", async () => {
    const filterState = ref({ value: "zhong", operator: "contains" as const });
    const wrapper = mount(YdTableFilterDropdown, {
      props: {
        column: { key: "name", title: "Name", filterType: "text" },
        filterState,
      },
      attachTo: document.body,
    });
    await nextTick();
    const input = wrapper.find("input.yd-table__filter-input");
    expect(input.exists()).toBe(true);

    await input.trigger("keydown", { key: "Enter", isComposing: true });
    expect(wrapper.emitted("apply")).toBeUndefined();

    await input.trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("apply")).toHaveLength(1);

    wrapper.unmount();
  });

  test("markdown 查找框：组合 Enter 不前进，普通 Enter 仍前进", async () => {
    const wrapper = mount(YdMarkdown, {
      props: { modelValue: "aaa bbb aaa", editable: true },
      attachTo: document.body,
    });
    await nextTick();
    const findBtn = wrapper
      .findAll("button")
      .find((b) => (b.attributes("title") || "").includes("查找替换"));
    expect(findBtn).toBeTruthy();
    await findBtn!.trigger("click");
    await nextTick();

    const input = wrapper.find(".yd-markdown__find-replace-input");
    expect(input.exists()).toBe(true);
    const readCount = () => wrapper.find(".yd-markdown__find-replace-count").text();

    await input.setValue("aaa");
    await nextTick();
    expect(readCount()).toBe("1/2");

    // 组合 Enter：计数必须原样不动
    await input.trigger("keydown", { key: "Enter", isComposing: true });
    await nextTick();
    expect(readCount()).toBe("1/2");

    // 对照：普通 Enter 确实还会前进（否则「没变化」可能只是功能坏了）
    await input.trigger("keydown", { key: "Enter" });
    await nextTick();
    await input.trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(readCount()).toBe("2/2");

    wrapper.unmount();
  });

  test("markdown 替换框：组合 Enter 不执行替换", async () => {
    const wrapper = mount(YdMarkdown, {
      props: { modelValue: "aaa bbb aaa", editable: true },
      attachTo: document.body,
    });
    await nextTick();
    const findBtn = wrapper
      .findAll("button")
      .find((b) => (b.attributes("title") || "").includes("查找替换"));
    expect(findBtn).toBeTruthy();
    await findBtn!.trigger("click");
    await nextTick();

    const findInput = wrapper.find(".yd-markdown__find-replace-input");
    await findInput.setValue("aaa");
    await nextTick();
    const replaceInput = wrapper.findAll(".yd-markdown__find-replace-input")[1];
    expect(replaceInput.exists()).toBe(true);
    await replaceInput.setValue("ZZZ");
    await nextTick();

    // 先让编辑器光标选中第一个匹配，使普通 Enter 有可替换的目标
    const textarea = wrapper.find("textarea.yd-markdown__textarea").element as HTMLTextAreaElement;
    textarea.setSelectionRange(0, 3);

    const valueBefore = (wrapper.vm as unknown as { getValue: () => string }).getValue();
    await replaceInput.trigger("keydown", { key: "Enter", isComposing: true });
    await nextTick();
    expect((wrapper.vm as unknown as { getValue: () => string }).getValue()).toBe(valueBefore);

    await replaceInput.trigger("keydown", { key: "Enter" });
    await nextTick();
    expect((wrapper.vm as unknown as { getValue: () => string }).getValue()).toBe("ZZZ bbb aaa");

    wrapper.unmount();
  });

  test("chat-page 消息编辑框：组合 Enter 不提交，普通 Enter 仍提交", async () => {
    const wrapper = mount(YdChatPage, {
      props: { messages: [{ id: "m1", role: "user", content: "hello" }] },
      attachTo: document.body,
    });
    await nextTick();

    const editBtn = wrapper.findAll("button").find((b) => {
      const label = b.attributes("aria-label") || b.attributes("title") || "";
      return label.includes("编辑") || label.toLowerCase().includes("edit");
    });
    expect(editBtn).toBeTruthy();
    await editBtn!.trigger("click");
    await nextTick();

    const textarea = wrapper.find("textarea.yd-chat-page__edit-input");
    expect(textarea.exists()).toBe(true);
    await textarea.setValue("nihao");

    await textarea.trigger("keydown", { key: "Enter", isComposing: true });
    expect(wrapper.emitted("edit-message-commit")).toBeUndefined();
    // 编辑态必须仍然保持（组合 Enter 不能顺手退出编辑）
    expect(wrapper.find("textarea.yd-chat-page__edit-input").exists()).toBe(true);

    await textarea.trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("edit-message-commit")).toEqual([["m1", "nihao"]]);

    wrapper.unmount();
  });
});
