import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import FlowToolbar from "../src/components/data-display/flow-chart/components/flow-toolbar.vue";

async function openSearch(w: ReturnType<typeof mount>) {
  const btn = w
    .findAll("button")
    .find((b) => (b.attributes("aria-label") || "").includes("搜索节点"));
  expect(btn, "搜索按钮应存在").toBeTruthy();
  await btn!.trigger("click");
  await nextTick();
  return w.find("input");
}

describe("YdFlowToolbar 的 searchQuery 是受控 prop", () => {
  test("父组件在外部改写 searchQuery 会反映到输入框", async () => {
    const w = mount(FlowToolbar, { props: { searchQuery: "" }, attachTo: document.body });
    await openSearch(w);

    await w.setProps({ searchQuery: "hello" });
    await nextTick();
    expect(w.find("input").element.value).toBe("hello");
    w.unmount();
  });

  test("外部清空 searchQuery 会清掉输入框内容", async () => {
    const w = mount(FlowToolbar, { props: { searchQuery: "abc" }, attachTo: document.body });
    await openSearch(w);
    expect(w.find("input").element.value).toBe("abc");

    await w.setProps({ searchQuery: "" });
    await nextTick();
    expect(w.find("input").element.value).toBe("");
    w.unmount();
  });

  test("用户输入仍然通过 update:searchQuery 回传（未被同步逻辑反向覆盖）", async () => {
    const w = mount(FlowToolbar, { props: { searchQuery: "" }, attachTo: document.body });
    const input = await openSearch(w);

    await input.setValue("node");
    const events = w.emitted("update:searchQuery") ?? [];
    expect(events.at(-1)).toEqual(["node"]);
    // 本地即时值不能被 props 的旧值冲掉
    expect(w.find("input").element.value).toBe("node");
    w.unmount();
  });

  test("父组件回写同值时不做多余同步（值相等短路）", async () => {
    const w = mount(FlowToolbar, { props: { searchQuery: "" }, attachTo: document.body });
    const input = await openSearch(w);
    await input.setValue("x");
    const before = w.emitted("update:searchQuery")!.length;

    await w.setProps({ searchQuery: "x" });
    await nextTick();
    expect(w.find("input").element.value).toBe("x");
    // 同步不应额外触发 emit
    expect(w.emitted("update:searchQuery")!.length).toBe(before);
    w.unmount();
  });
});
