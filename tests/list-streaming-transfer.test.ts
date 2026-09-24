/**
 * YdList, YdStreamingMarkdown, YdTransfer – branch coverage tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdList from "../src/components/data-display/list/list.vue";
import YdStreamingMarkdown from "../src/components/base/streaming-markdown/streaming-markdown.vue";
import YdTransfer from "../src/components/base/transfer/transfer.vue";
import type { TransferOption } from "../src/components/base/transfer/transfer.types";

afterEach(() => {
  document.body.innerHTML = "";
});

const testData: TransferOption[] = [
  { label: "Apple", value: "a" },
  { label: "Banana", value: "b" },
  { label: "Cherry", value: "c" },
  { label: "Date", value: "d", disabled: true },
];

describe("YdList", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders list items", () => {
    const data = [{ name: "A" }, { name: "B" }, { name: "C" }];
    wrapper = mount(YdList, { props: { dataSource: data } });
    expect(wrapper.findAll("[role='listitem']")).toHaveLength(3);
  });

  test("bordered list", () => {
    wrapper = mount(YdList, { props: { bordered: true } });
    expect(wrapper.find(".yd-list--bordered").exists()).toBe(true);
  });

  test("split list default", () => {
    wrapper = mount(YdList);
    expect(wrapper.find(".yd-list--split").exists()).toBe(true);
  });

  test("split false removes class", () => {
    wrapper = mount(YdList, { props: { split: false } });
    expect(wrapper.find(".yd-list--split").exists()).toBe(false);
  });

  test("loading state", () => {
    wrapper = mount(YdList, { props: { loading: true } });
    expect(wrapper.find("[role='status']").exists()).toBe(true);
  });

  test("empty state shows YdEmpty", () => {
    wrapper = mount(YdList, { props: { dataSource: [] } });
    expect(wrapper.findComponent({ name: "YdEmpty" }).exists()).toBe(true);
  });

  test("item click emits click event", async () => {
    const data = [{ name: "Click Me" }];
    wrapper = mount(YdList, { props: { dataSource: data } });
    await wrapper.find("[role='listitem']").trigger("click");
    await nextTick();
    expect(wrapper.emitted("click")).toBeTruthy();
    expect(wrapper.emitted("item-click")).toBeTruthy();
  });

  test("height as number", () => {
    wrapper = mount(YdList, { props: { height: 300 } });
    const body = wrapper.find(".yd-list__body");
    expect(body.attributes("style")).toContain("max-height: 300px");
  });

  test("height as string", () => {
    wrapper = mount(YdList, { props: { height: "50vh" } });
    const body = wrapper.find(".yd-list__body");
    expect(body.attributes("style")).toContain("max-height: 50vh");
  });

  test("skeleton mode renders skeleton", () => {
    wrapper = mount(YdList, { props: { skeleton: true, skeletonRows: 3 } });
    expect(wrapper.find("[role='status']").exists()).toBe(true);
  });

  test("disabledKeys disables items", () => {
    const data = [{ name: "X" }, { name: "Y" }];
    wrapper = mount(YdList, { props: { dataSource: data, disabledKeys: ["0"] } });
    expect(wrapper.findAll("[role='listitem']")).toHaveLength(2);
  });
});

describe("YdStreamingMarkdown", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders streaming container", () => {
    wrapper = mount(YdStreamingMarkdown, { props: { content: "**hello**" } });
    expect(wrapper.find(".yd-streaming-markdown").exists()).toBe(true);
  });

  test("streaming true adds streaming class", () => {
    wrapper = mount(YdStreamingMarkdown, {
      props: { content: "text", streaming: true, final: false },
    });
    expect(wrapper.classes().some((c) => c.includes("streaming"))).toBe(true);
  });

  test("cursor element present when streaming and showCursor", () => {
    wrapper = mount(YdStreamingMarkdown, {
      props: { content: "hi", streaming: true, showCursor: true, final: false },
    });
    expect(wrapper.find(".yd-streaming-markdown__cursor").exists()).toBe(true);
  });

  test("cursor hidden when final", () => {
    wrapper = mount(YdStreamingMarkdown, {
      props: { content: "done", streaming: false, final: true, showCursor: true },
    });
    expect(wrapper.find(".yd-streaming-markdown__cursor").exists()).toBe(false);
  });

  test("empty content renders empty html", async () => {
    wrapper = mount(YdStreamingMarkdown, { props: { content: "" } });
    await nextTick();
    const html = wrapper.find(".yd-streaming-markdown__content").html();
    expect(html).toBeTruthy();
  });

  test("size prop applies class", () => {
    wrapper = mount(YdStreamingMarkdown, {
      props: { content: "x", size: "small" },
    });
    expect(wrapper.classes()).toContain("yd-streaming-markdown--small");
  });
});

describe("YdTransfer", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders transfer panels", () => {
    wrapper = mount(YdTransfer, { props: { data: testData } });
    expect(wrapper.findAll(".yd-transfer__panel").length).toBe(2);
  });

  test("select items in source panel", async () => {
    wrapper = mount(YdTransfer, { props: { data: testData } });
    const sourceItem = wrapper.findAll(".yd-transfer__panel")[0].findAll(".yd-transfer__item")[0];
    await sourceItem.trigger("click");
    await nextTick();
    expect(sourceItem.classes()).toContain("yd-transfer__item--selected");
  });

  test("move right button transfers selected items", async () => {
    wrapper = mount(YdTransfer, { props: { data: testData } });
    const sourceItem = wrapper.findAll(".yd-transfer__panel")[0].findAll(".yd-transfer__item")[0];
    await sourceItem.trigger("click");
    await nextTick();
    const moveRight = wrapper.findAll(".yd-transfer__actions button")[0];
    await moveRight.trigger("click");
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("change")).toBeTruthy();
  });

  test("move left button transfers back", async () => {
    wrapper = mount(YdTransfer, {
      props: { data: testData, modelValue: ["a", "b"] },
    });
    const targetItem = wrapper.findAll(".yd-transfer__panel")[1].findAll(".yd-transfer__item")[0];
    await targetItem.trigger("click");
    await nextTick();
    const moveLeft = wrapper.findAll(".yd-transfer__actions button")[1];
    await moveLeft.trigger("click");
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("titles prop renders custom panel headers", () => {
    wrapper = mount(YdTransfer, {
      props: { data: testData, titles: ["Source", "Target"] },
    });
    expect(wrapper.text()).toContain("Source");
    expect(wrapper.text()).toContain("Target");
  });

  test("searchable input exists", () => {
    wrapper = mount(YdTransfer, { props: { data: testData, searchable: true } });
    const inputs = wrapper.findAll("input[type='text']");
    expect(inputs.length).toBeGreaterThanOrEqual(1);
  });

  test("disabled option cannot be selected", async () => {
    wrapper = mount(YdTransfer, { props: { data: testData } });
    const disabledItem = wrapper.findAll(".yd-transfer__panel")[0].findAll(".yd-transfer__item")[3];
    await disabledItem.trigger("click");
    await nextTick();
    expect(disabledItem.classes()).not.toContain("yd-transfer__item--selected");
  });

  test("select-change event fires on selection", async () => {
    wrapper = mount(YdTransfer, { props: { data: testData } });
    const item = wrapper.findAll(".yd-transfer__panel")[0].findAll(".yd-transfer__item")[0];
    await item.trigger("click");
    await nextTick();
    expect(wrapper.emitted("select-change")).toBeTruthy();
  });

  test("loading prop shows loading indicator", () => {
    wrapper = mount(YdTransfer, { props: { data: testData, loading: true } });
    expect(wrapper.find(".yd-transfer__loading").exists()).toBe(true);
  });
});
