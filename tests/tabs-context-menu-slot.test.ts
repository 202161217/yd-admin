import { mount } from "@vue/test-utils";
import { describe, test, expect } from "vite-plus/test";
import { nextTick } from "vue";
import YdTabs from "../src/components/navigation/tabs/tabs.vue";

describe("verify: YdTabs context-menu slot", () => {
  test("custom context-menu slot replaces builtin items", async () => {
    const wrapper = mount(YdTabs, {
      props: {
        modelValue: "a",
        items: [
          { key: "a", title: "A" },
          { key: "b", title: "B" },
        ],
        contextMenuItems: ["refresh", "close"],
      },
      slots: { "context-menu": '<span class="probe-tabs-ctx">TCTX</span>' },
      global: { stubs: { teleport: true } },
      attachTo: document.body,
    });
    await nextTick();
    const tabs = wrapper.findAll('[role="tab"]');
    expect(tabs.length).toBe(2);
    await tabs[0].trigger("contextmenu");
    await nextTick();
    await nextTick();
    const inBody = document.body.querySelector(".probe-tabs-ctx") !== null;
    const builtin = document.body.querySelector(".yd-tabs__ctx-item") !== null;
    console.log("probe rendered:", inBody, "| builtin rendered:", builtin);
    expect(inBody).toBe(true);
    expect(builtin).toBe(false);
  });

  test("no custom slot keeps builtin items", async () => {
    const wrapper = mount(YdTabs, {
      props: {
        modelValue: "a",
        items: [{ key: "a", title: "A" }],
        contextMenuItems: ["refresh"],
      },
      global: { stubs: { teleport: true } },
      attachTo: document.body,
    });
    await nextTick();
    await wrapper.find('[role="tab"]').trigger("contextmenu");
    await nextTick();
    await nextTick();
    expect(document.body.querySelector(".yd-tabs__ctx-item") !== null).toBe(true);
  });
});
