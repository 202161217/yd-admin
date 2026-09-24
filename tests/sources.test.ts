/**
 * YdSources 测试 — 来源列表渲染、安全链接、折叠、loading/空状态与 select 事件。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdSources from "../src/components/base/sources/sources.vue";
import type { SourceItem } from "../src/components/base/sources/sources.vue";

const sources: SourceItem[] = [
  { title: "Docs", url: "https://example.com/1", snippet: "snippet one" },
  { title: "Local", url: "/docs/guide", snippet: "" },
];

describe("YdSources — rendering", () => {
  test("renders source titles and count", () => {
    const wrapper = mount(YdSources, { props: { sources } });
    expect(wrapper.text()).toContain("Docs");
    expect(wrapper.text()).toContain("Local");
    expect(wrapper.text()).toContain("2");
  });

  test("renders safe urls as anchors with external target", () => {
    const wrapper = mount(YdSources, { props: { sources } });
    const link = wrapper.find("a[href='https://example.com/1']");
    expect(link.exists()).toBe(true);
    expect(link.attributes("target")).toBe("_blank");
    expect(link.attributes("rel")).toContain("noopener");
  });

  test("does not render unsafe protocol urls as href", () => {
    const wrapper = mount(YdSources, {
      props: { sources: [{ title: "Bad", url: "javascript:alert(1)" }] },
    });
    expect(wrapper.find("a[href]").exists()).toBe(false);
    expect(wrapper.text()).toContain("Bad");
  });

  test("renders snippet when present", () => {
    const wrapper = mount(YdSources, { props: { sources } });
    expect(wrapper.text()).toContain("snippet one");
  });
});

describe("YdSources — collapsible", () => {
  test("collapses list when collapsible and defaultExpanded is false", () => {
    const wrapper = mount(YdSources, {
      props: { sources, collapsible: true, defaultExpanded: false },
    });
    expect(wrapper.find(".yd-sources__list").exists()).toBe(false);
    expect(wrapper.find(".yd-sources__header").attributes("aria-expanded")).toBe("false");
  });

  test("toggleExpanded reveals and hides the list", async () => {
    const wrapper = mount(YdSources, {
      props: { sources, collapsible: true, defaultExpanded: false },
    });
    await wrapper.find(".yd-sources__header").trigger("click");
    expect(wrapper.find(".yd-sources__list").exists()).toBe(true);
    await wrapper.find(".yd-sources__header").trigger("click");
    expect(wrapper.find(".yd-sources__list").exists()).toBe(false);
  });

  test("non-collapsible keeps list always visible", () => {
    const wrapper = mount(YdSources, {
      props: { sources, collapsible: false },
    });
    expect(wrapper.find(".yd-sources__list").exists()).toBe(true);
  });
});

describe("YdSources — states", () => {
  test("maxCount limits displayed sources", () => {
    const wrapper = mount(YdSources, { props: { sources, maxCount: 1 } });
    expect(wrapper.findAll(".yd-sources__item").length).toBe(1);
  });

  test("loading state replaces the list", () => {
    const wrapper = mount(YdSources, { props: { sources, loading: true } });
    expect(wrapper.find(".yd-sources__loading").exists()).toBe(true);
    expect(wrapper.find(".yd-sources__list").exists()).toBe(false);
  });

  test("empty state shows slot content", () => {
    const wrapper = mount(YdSources, {
      props: { sources: [] },
      slots: { empty: "no sources" },
    });
    expect(wrapper.find(".yd-sources__empty").exists()).toBe(true);
    expect(wrapper.text()).toContain("no sources");
  });
});

describe("YdSources — events", () => {
  test("emits select when a non-link area is clicked", async () => {
    const wrapper = mount(YdSources, {
      props: { sources: [{ title: "OnlyTitle", url: "" }] },
    });
    await wrapper.find(".yd-sources__item").trigger("click");
    const emitted = wrapper.emitted("select");
    expect(emitted).toBeTruthy();
    expect(emitted![0][0].title).toBe("OnlyTitle");
    expect(emitted![0][1]).toBe(0);
  });
});
