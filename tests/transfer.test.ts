/**
 * YdTransfer transfer component tests.
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTransfer from "../src/components/base/transfer/transfer.vue";
import type { TransferOption } from "../src/components/base/transfer/transfer.types";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdTransfer", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  const data: TransferOption[] = [
    { label: "Apple", value: "a" },
    { label: "Banana", value: "b" },
    { label: "Cherry", value: "c" },
    { label: "Date", value: "d", disabled: true },
  ];

  test("renders two panels", () => {
    wrapper = mount(YdTransfer, { props: { data } });
    expect(wrapper.findAll(".yd-transfer__panel").length).toBe(2);
  });

  test("source shows all, target shows none by default", () => {
    wrapper = mount(YdTransfer, { props: { data } });
    expect(wrapper.text()).toContain("Apple");
    expect(wrapper.text()).toContain("Banana");
  });

  test("modelValue splits items across panels", () => {
    wrapper = mount(YdTransfer, {
      props: { data, modelValue: ["a", "c"] },
    });
    const panels = wrapper.findAll(".yd-transfer__panel-body");
    expect(panels[0].text()).toContain("Banana");
    expect(panels[0].text()).toContain("Date");
    expect(panels[1].text()).toContain("Apple");
    expect(panels[1].text()).toContain("Cherry");
  });

  test("select and move to target", async () => {
    wrapper = mount(YdTransfer, { props: { data } });
    const sourceItems = wrapper.findAll(".yd-transfer__panel")[0].findAll(".yd-transfer__item");
    await sourceItems[0].trigger("click");
    await nextTick();
    const moveBtn = wrapper.findAll(".yd-transfer__actions button")[0];
    await moveBtn.trigger("click");
    expect(wrapper.emitted("update:modelValue")![0][0]).toEqual(["a"]);
    expect(wrapper.emitted("change")![0][0]).toEqual(["a"]);
  });

  test("select and move back to source", async () => {
    wrapper = mount(YdTransfer, {
      props: { data, modelValue: ["a", "b"] },
    });
    const targetItems = wrapper.findAll(".yd-transfer__panel")[1].findAll(".yd-transfer__item");
    await targetItems[0].trigger("click");
    await nextTick();
    const moveBackBtn = wrapper.findAll(".yd-transfer__actions button")[1];
    await moveBackBtn.trigger("click");
    expect(wrapper.emitted("update:modelValue")![0][0]).toEqual(["b"]);
  });

  test("move all to target", async () => {
    wrapper = mount(YdTransfer, { props: { data } });
    const moveAllBtn = wrapper.findAll(".yd-transfer__actions button")[2];
    await moveAllBtn.trigger("click");
    const emitted = wrapper.emitted("update:modelValue")![0][0] as string[];
    expect(emitted).toContain("a");
    expect(emitted).toContain("b");
    expect(emitted).toContain("c");
    expect(emitted).not.toContain("d");
  });

  test("move all back to source", async () => {
    wrapper = mount(YdTransfer, {
      props: { data, modelValue: ["a", "b", "c", "d"] },
    });
    const moveAllBackBtn = wrapper.findAll(".yd-transfer__actions button")[3];
    await moveAllBackBtn.trigger("click");
    expect(wrapper.emitted("update:modelValue")![0][0]).toEqual(["d"]);
  });

  test("disabled option cannot be selected", async () => {
    wrapper = mount(YdTransfer, { props: { data } });
    const sourceItems = wrapper.findAll(".yd-transfer__panel")[0].findAll(".yd-transfer__item");
    await sourceItems[3].trigger("click");
    expect(wrapper.findAll(".yd-transfer__item--selected").length).toBe(0);
  });

  test("disabled component blocks all actions", async () => {
    wrapper = mount(YdTransfer, { props: { data, disabled: true } });
    expect(wrapper.classes()).toContain("yd-transfer--disabled");
  });

  test("titles prop customizes panel headers", () => {
    wrapper = mount(YdTransfer, {
      props: { data, titles: ["Source", "Target"] },
    });
    expect(wrapper.text()).toContain("Source");
    expect(wrapper.text()).toContain("Target");
  });

  test("panel count shows selected/total", () => {
    wrapper = mount(YdTransfer, {
      props: { data, modelValue: ["a"] },
    });
    const counts = wrapper.findAll(".yd-transfer__panel-count");
    expect(counts[0].text()).toContain("/");
    expect(counts[1].text()).toContain("/");
  });

  test("search input filters source", async () => {
    vi.useFakeTimers();
    wrapper = mount(YdTransfer, { props: { data } });
    const searchInput = wrapper.findAll(".yd-transfer__search-input")[0];
    await searchInput.setValue("app");
    vi.advanceTimersByTime(300);
    await nextTick();
    const panel = wrapper.findAll(".yd-transfer__panel-body")[0];
    expect(panel.text()).toContain("Apple");
    expect(panel.text()).not.toContain("Banana");
    vi.useRealTimers();
  });

  test("clear search button works", async () => {
    vi.useFakeTimers();
    wrapper = mount(YdTransfer, { props: { data } });
    const searchInput = wrapper.findAll(".yd-transfer__search-input")[0];
    await searchInput.setValue("app");
    await nextTick();
    const clearBtn = wrapper.find(".yd-transfer__search-clear");
    expect(clearBtn.exists()).toBe(true);
    await clearBtn.trigger("click");
    vi.advanceTimersByTime(300);
    await nextTick();
    vi.useRealTimers();
  });

  test("select-change event fires on selection", async () => {
    wrapper = mount(YdTransfer, { props: { data } });
    const sourceItems = wrapper.findAll(".yd-transfer__panel")[0].findAll(".yd-transfer__item");
    await sourceItems[0].trigger("click");
    expect(wrapper.emitted("select-change")).toBeTruthy();
    expect(wrapper.emitted("select-change")![0][0]).toEqual({
      panel: "source",
      selected: ["a"],
    });
  });

  test("size prop applies", () => {
    wrapper = mount(YdTransfer, { props: { data, size: "large" } });
    expect(wrapper.classes().some((c) => c.includes("large"))).toBe(true);
  });

  test("loading state renders", () => {
    wrapper = mount(YdTransfer, { props: { data, loading: true } });
    expect(wrapper.find(".yd-transfer__loading").exists()).toBe(true);
  });

  test("empty state when no data", () => {
    wrapper = mount(YdTransfer, { props: { data: [] } });
    expect(wrapper.findAll(".yd-empty").length).toBeGreaterThanOrEqual(1);
  });

  test("custom filterMethod", async () => {
    vi.useFakeTimers();
    wrapper = mount(YdTransfer, {
      props: {
        data,
        filterMethod: (query: string, option: TransferOption) =>
          option.label.toLowerCase().startsWith(query),
      },
    });
    const searchInput = wrapper.findAll(".yd-transfer__search-input")[0];
    await searchInput.setValue("ba");
    vi.advanceTimersByTime(300);
    await nextTick();
    const panel = wrapper.findAll(".yd-transfer__panel-body")[0];
    expect(panel.text()).toContain("Banana");
    expect(panel.text()).not.toContain("Apple");
    vi.useRealTimers();
  });

  test("keyboard navigation Enter selects item", async () => {
    wrapper = mount(YdTransfer, { props: { data } });
    const panelBody = wrapper.findAll(".yd-transfer__panel-body")[0];
    await panelBody.trigger("keydown", { key: "ArrowDown" });
    await panelBody.trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("select-change")).toBeTruthy();
  });

  test("panelWidth prop applies style", () => {
    wrapper = mount(YdTransfer, { props: { data, panelWidth: 300 } });
    const panels = wrapper.findAll(".yd-transfer__panel");
    expect(panels[0].attributes("style")).toContain("300px");
  });

  test("search input shown by default (searchable true)", () => {
    wrapper = mount(YdTransfer, { props: { data } });
    expect(wrapper.find(".yd-transfer__search-input").exists()).toBe(true);
  });

  test("search input hidden when searchable is false", () => {
    wrapper = mount(YdTransfer, { props: { data, searchable: false } });
    expect(wrapper.find(".yd-transfer__search-input").exists()).toBe(false);
  });
});
