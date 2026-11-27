import { describe, it, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { h } from "vue";
import YdList from "../src/components/data-display/list/list.vue";

describe("YdList", () => {
  // Basic rendering
  describe("basic rendering", () => {
    it("renders empty list by default", () => {
      const wrapper = mount(YdList);
      expect(wrapper.find(".yd-list").exists()).toBe(true);
    });

    it("renders list items from dataSource", () => {
      const data = [{ name: "Item 1" }, { name: "Item 2" }, { name: "Item 3" }];
      const wrapper = mount(YdList, { props: { dataSource: data } });
      expect(wrapper.findAll(".yd-list__item")).toHaveLength(3);
    });

    it("renders header when provided", () => {
      const wrapper = mount(YdList, { props: { header: "Test Header" } });
      expect(wrapper.find(".yd-list__header").text()).toBe("Test Header");
    });

    it("renders footer when provided", () => {
      const wrapper = mount(YdList, { props: { footer: "Test Footer" } });
      expect(wrapper.find(".yd-list__footer").text()).toBe("Test Footer");
    });
  });

  // Props
  describe("props", () => {
    it("applies bordered class when bordered is true", () => {
      const wrapper = mount(YdList, { props: { bordered: true } });
      expect(wrapper.find(".yd-list--bordered").exists()).toBe(true);
    });

    it("applies split class by default", () => {
      const wrapper = mount(YdList);
      expect(wrapper.find(".yd-list--split").exists()).toBe(true);
    });

    it("removes split class when split is false", () => {
      const wrapper = mount(YdList, { props: { split: false } });
      expect(wrapper.find(".yd-list--split").exists()).toBe(false);
    });

    it("applies height style when height is number", () => {
      const wrapper = mount(YdList, { props: { height: 400 } });
      const body = wrapper.find(".yd-list__body");
      expect(body.attributes("style")).toContain("max-height: 400px");
    });

    it("applies height style when height is string", () => {
      const wrapper = mount(YdList, { props: { height: "50vh" } });
      const body = wrapper.find(".yd-list__body");
      expect(body.attributes("style")).toContain("max-height: 50vh");
    });
  });

  // Empty state
  describe("empty state", () => {
    it("shows empty state by default when dataSource is empty", () => {
      const wrapper = mount(YdList, { props: { dataSource: [] } });
      expect(wrapper.findComponent({ name: "YdEmpty" }).exists()).toBe(true);
    });

    it("hides empty state when showEmpty is false", () => {
      const wrapper = mount(YdList, {
        props: { dataSource: [], showEmpty: false },
      });
      expect(wrapper.findComponent({ name: "YdEmpty" }).exists()).toBe(false);
    });

    it("passes emptyText to YdEmpty", () => {
      const wrapper = mount(YdList, {
        props: { dataSource: [], emptyText: "No data" },
      });
      expect(wrapper.findComponent({ name: "YdEmpty" }).props("description")).toBe("No data");
    });
  });

  // Skeleton
  describe("skeleton", () => {
    it("shows skeleton when skeleton is true", () => {
      const wrapper = mount(YdList, { props: { skeleton: true } });
      expect(wrapper.find(".yd-list__skeleton-wrapper").exists()).toBe(true);
    });

    it("renders correct number of skeleton rows", () => {
      const wrapper = mount(YdList, {
        props: { skeleton: true, skeletonRows: 3 },
      });
      expect(wrapper.findAll(".yd-list__item--skeleton")).toHaveLength(3);
    });

    it("shows avatar when skeletonConfig.avatar is true", () => {
      const wrapper = mount(YdList, {
        props: {
          skeleton: true,
          skeletonConfig: { avatar: true },
        },
      });
      expect(wrapper.find(".yd-list__skeleton-avatar").exists()).toBe(true);
    });

    it("renders correct number of skeleton lines", () => {
      const wrapper = mount(YdList, {
        props: {
          skeleton: true,
          skeletonRows: 1,
          skeletonConfig: { lines: 3 },
        },
      });
      expect(wrapper.findAll(".yd-list__skeleton-line")).toHaveLength(4); // 1 title + 3 lines
    });
  });

  // Loading state
  describe("loading state", () => {
    it("shows loading overlay when loading is true", () => {
      const wrapper = mount(YdList, { props: { loading: true } });
      expect(wrapper.find(".yd-list__loading").exists()).toBe(true);
    });

    it("hides loading overlay when loading is false", () => {
      const wrapper = mount(YdList, { props: { loading: false } });
      expect(wrapper.find(".yd-list__loading").exists()).toBe(false);
    });

    it("passes loadingText to YdSpin", () => {
      const wrapper = mount(YdList, {
        props: { loading: true, loadingText: "Loading..." },
      });
      expect(wrapper.findComponent({ name: "YdSpin" }).props("tip")).toBe("Loading...");
    });
  });

  // Disabled and selected states
  describe("disabled and selected states", () => {
    const dataSource = [{ id: 1 }, { id: 2 }, { id: 3 }];

    it("applies disabled class to specified items", () => {
      const wrapper = mount(YdList, {
        props: { dataSource, disabledKeys: [2], rowKey: "id" },
      });
      const items = wrapper.findAll(".yd-list__item");
      expect(items[1].classes()).toContain("yd-list__item--disabled");
    });

    it("applies selected class to specified item", () => {
      const wrapper = mount(YdList, {
        props: { dataSource, selectedKey: 1, rowKey: "id" },
      });
      const items = wrapper.findAll(".yd-list__item");
      expect(items[0].classes()).toContain("yd-list__item--selected");
    });

    it("marks the selected item with aria-current instead of illegal aria-selected on listitem", () => {
      const wrapper = mount(YdList, {
        props: { dataSource, selectedKey: 1, rowKey: "id" },
      });
      const items = wrapper.findAll("[role='listitem']");
      expect(items[0].attributes("aria-current")).toBe("true");
      expect(items[1].attributes("aria-current")).toBeUndefined();
      expect(items[0].attributes("aria-selected")).toBeUndefined();
      expect(items[1].attributes("aria-selected")).toBeUndefined();
    });

    it("does not emit click event on disabled item", async () => {
      const wrapper = mount(YdList, {
        props: { dataSource, disabledKeys: [2], rowKey: "id" },
      });
      await wrapper.findAll(".yd-list__item")[1].trigger("click");
      expect(wrapper.emitted("click")).toBeUndefined();
    });

    it("emits update:selectedKey when item is clicked", async () => {
      const wrapper = mount(YdList, {
        props: { dataSource, selectedKey: 1, rowKey: "id" },
      });
      await wrapper.findAll(".yd-list__item")[1].trigger("click");
      expect(wrapper.emitted("update:selectedKey")).toBeTruthy();
      expect(wrapper.emitted("update:selectedKey")![0]).toEqual([2]);
    });
  });

  // Events
  describe("events", () => {
    const dataSource = [{ name: "Item 1" }, { name: "Item 2" }];

    it("emits click event when item is clicked", async () => {
      const wrapper = mount(YdList, { props: { dataSource } });
      await wrapper.findAll(".yd-list__item")[0].trigger("click");
      expect(wrapper.emitted("click")).toBeTruthy();
      expect(wrapper.emitted("click")![0]).toEqual([dataSource[0], 0]);
    });

    it("emits item-click event for backward compatibility", async () => {
      const wrapper = mount(YdList, { props: { dataSource } });
      await wrapper.findAll(".yd-list__item")[0].trigger("click");
      expect(wrapper.emitted("item-click")).toBeTruthy();
      expect(wrapper.emitted("item-click")![0]).toEqual([dataSource[0], 0]);
    });
  });

  // Slots
  describe("slots", () => {
    it("renders custom item content via default slot", () => {
      const dataSource = [{ name: "Custom Item" }];
      const wrapper = mount(YdList, {
        props: { dataSource },
        slots: {
          default: ({ item }: { item: Record<string, unknown> }) =>
            h("div", { class: "custom" }, item.name as string),
        },
      });
      expect(wrapper.find(".custom").text()).toBe("Custom Item");
    });

    it("renders custom header via header slot", () => {
      const wrapper = mount(YdList, {
        slots: {
          header: () => h("div", { class: "custom-header" }, "Custom Header"),
        },
      });
      expect(wrapper.find(".custom-header").exists()).toBe(true);
    });

    it("renders custom footer via footer slot", () => {
      const wrapper = mount(YdList, {
        slots: {
          footer: () => h("div", { class: "custom-footer" }, "Custom Footer"),
        },
      });
      expect(wrapper.find(".custom-footer").exists()).toBe(true);
    });
  });

  // Virtual scroll
  describe("virtual scroll", () => {
    it("applies virtual class when virtual is true", () => {
      const dataSource = Array.from({ length: 100 }, (_, i) => ({ id: i }));
      const wrapper = mount(YdList, {
        props: { dataSource, virtual: true, height: 400 },
      });
      expect(wrapper.find(".yd-list--virtual").exists()).toBe(true);
    });

    it("renders virtual spacer with correct height", () => {
      const dataSource = Array.from({ length: 100 }, (_, i) => ({ id: i }));
      const wrapper = mount(YdList, {
        props: { dataSource, virtual: true, rowHeight: 48, height: 400 },
      });
      const spacer = wrapper.find(".yd-list__virtual-spacer");
      expect(spacer.attributes("style")).toContain("height: 4800px");
    });

    it("uses height (not maxHeight) on body when virtual is enabled with height prop", () => {
      const dataSource = Array.from({ length: 100 }, (_, i) => ({ id: i }));
      const wrapper = mount(YdList, {
        props: { dataSource, virtual: true, rowHeight: 48, height: 400 },
      });
      const body = wrapper.find(".yd-list__body");
      // Virtual scroll needs a fixed height container, not maxHeight
      expect(body.attributes("style")).toContain("height: 400px");
      expect(body.attributes("style")).not.toContain("max-height");
    });

    it("uses maxHeight on body when virtual is disabled (non-virtual with height)", () => {
      const dataSource = Array.from({ length: 5 }, (_, i) => ({ id: i }));
      const wrapper = mount(YdList, {
        props: { dataSource, virtual: false, height: 400 },
      });
      const body = wrapper.find(".yd-list__body");
      // Non-virtual: maxHeight is fine, content can be shorter
      expect(body.attributes("style")).toContain("max-height: 400px");
    });
  });

  // rowKey
  describe("rowKey", () => {
    it("uses rowKey to generate stable keys for list items", () => {
      const dataSource = [
        { id: 1, title: "Item 1" },
        { id: 2, title: "Item 2" },
      ];
      const wrapper = mount(YdList, {
        props: { dataSource, rowKey: "id" },
      });
      const items = wrapper.findAll(".yd-list__item");
      expect(items).toHaveLength(2);
      expect(items[0].find(".yd-list__item-title").text()).toBe("Item 1");
      expect(items[1].find(".yd-list__item-title").text()).toBe("Item 2");
    });
  });

  // Scroll methods
  describe("scrollTo", () => {
    it("exposes scrollTo method", () => {
      const wrapper = mount(YdList);
      expect(typeof wrapper.vm.scrollTo).toBe("function");
    });
  });

  describe("scrollToIndex", () => {
    it("exposes scrollToIndex method", () => {
      const wrapper = mount(YdList);
      expect(typeof wrapper.vm.scrollToIndex).toBe("function");
    });

    it("clamps index to valid range (negative)", () => {
      const wrapper = mount(YdList, {
        props: { dataSource: [{ id: 1 }, { id: 2 }], virtual: true, rowHeight: 48, height: 100 },
      });
      // Should not throw with negative index
      expect(() => wrapper.vm.scrollToIndex(-5)).not.toThrow();
    });

    it("clamps index to valid range (beyond length)", () => {
      const wrapper = mount(YdList, {
        props: { dataSource: [{ id: 1 }, { id: 2 }], virtual: true, rowHeight: 48, height: 100 },
      });
      // Should not throw with index > length
      expect(() => wrapper.vm.scrollToIndex(100)).not.toThrow();
    });
  });

  // Accessibility: aria-busy
  describe("aria-busy", () => {
    it("sets aria-busy on root when loading", () => {
      const wrapper = mount(YdList, { props: { loading: true } });
      expect(wrapper.find("[role='list']").attributes("aria-busy")).toBe("true");
    });
    it("does not set aria-busy when not loading", () => {
      const wrapper = mount(YdList);
      expect(wrapper.find("[role='list']").attributes("aria-busy")).toBeUndefined();
    });
  });

  // Accessibility: body must NOT be a live region (it wraps the whole auto-updating
  // list; re-announcing on every data replacement is WCAG 2.2.2 chatter. Loading is
  // announced by the overlay's own role="status".)
  describe("aria-live", () => {
    it("does not turn the whole body into a live region", () => {
      const wrapper = mount(YdList);
      expect(wrapper.find(".yd-list__body").attributes("aria-live")).toBeUndefined();
    });
  });

  // scroll-end dedup
  describe("scroll-end dedup", () => {
    it("hasReachedEnd starts as false", () => {
      const wrapper = mount(YdList, {
        props: { virtual: true, rowHeight: 48, height: 100 },
      });
      expect(wrapper.vm.hasReachedEnd).toBe(false);
    });
  });

  // Virtual scroll: cache invalidation on data reference change
  describe("virtual scroll cache", () => {
    it("re-renders when dataSource is replaced with same-length array", async () => {
      const data1 = [
        { id: 1, title: "Old 1" },
        { id: 2, title: "Old 2" },
        { id: 3, title: "Old 3" },
      ];
      const wrapper = mount(YdList, {
        props: { dataSource: data1, virtual: true, rowHeight: 48, height: 200 },
      });
      expect(wrapper.findAll(".yd-list__item-title")[0].text()).toBe("Old 1");

      const data2 = [
        { id: 1, title: "New 1" },
        { id: 2, title: "New 2" },
        { id: 3, title: "New 3" },
      ];
      await wrapper.setProps({ dataSource: data2 });
      expect(wrapper.findAll(".yd-list__item-title")[0].text()).toBe("New 1");
    });
  });

  // Virtual scroll: overflow auto without height prop
  describe("virtual scroll overflow", () => {
    it("sets overflow:auto on body when virtual is enabled without height", () => {
      const wrapper = mount(YdList, {
        props: { virtual: true, dataSource: Array.from({ length: 10 }, (_, i) => ({ id: i })) },
      });
      const body = wrapper.find(".yd-list__body");
      expect(body.attributes("style")).toContain("overflow: auto");
    });
  });

  // Virtual scroll: totalHeight lastNonZeroHeight fallback
  describe("totalHeight fallback", () => {
    it("preserves lastNonZeroHeight across data clear and repopulate", async () => {
      const data = Array.from({ length: 5 }, (_, i) => ({ id: i }));
      const wrapper = mount(YdList, {
        props: { dataSource: data, virtual: true, rowHeight: 48, height: 200 },
      });
      const spacer = wrapper.find(".yd-list__virtual-spacer");
      expect(spacer.attributes("style")).toContain("height: 240px");

      // Clear data — virtual spacer disappears (isVirtual = false)
      await wrapper.setProps({ dataSource: [] });
      expect(wrapper.find(".yd-list__virtual-spacer").exists()).toBe(false);

      // Repopulate with same count — spacer reappears using lastNonZeroHeight
      await wrapper.setProps({ dataSource: data });
      const spacerAfter = wrapper.find(".yd-list__virtual-spacer");
      expect(spacerAfter.attributes("style")).toContain("height: 240px");
    });
  });

  // Accessibility: aria-setsize / aria-posinset
  describe("aria-setsize and aria-posinset", () => {
    it("sets aria-setsize and aria-posinset on list items", () => {
      const data = [{ id: 1 }, { id: 2 }, { id: 3 }];
      const wrapper = mount(YdList, { props: { dataSource: data } });
      const items = wrapper.findAll("[role='listitem']");
      expect(items[0].attributes("aria-setsize")).toBe("3");
      expect(items[0].attributes("aria-posinset")).toBe("1");
      expect(items[1].attributes("aria-posinset")).toBe("2");
      expect(items[2].attributes("aria-posinset")).toBe("3");
    });
  });

  // Accessibility: skeleton role=status
  describe("skeleton accessibility", () => {
    it("sets role=status and aria-label on skeleton wrapper", () => {
      const wrapper = mount(YdList, { props: { skeleton: true } });
      const skeleton = wrapper.find(".yd-list__skeleton-wrapper");
      expect(skeleton.attributes("role")).toBe("status");
      expect(skeleton.attributes("aria-label")).toBe("加载中...");
    });
  });

  // Accessibility: loading role=status
  describe("loading accessibility", () => {
    it("sets role=status on loading overlay", () => {
      const wrapper = mount(YdList, { props: { loading: true } });
      expect(wrapper.find(".yd-list__loading").attributes("role")).toBe("status");
    });
  });
});
