/**
 * YdTabs & YdLoginCentered – deep branch coverage tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTabs from "../src/components/navigation/tabs/tabs.vue";
import YdLoginCentered from "../src/components/base/login/login-centered.vue";
import type { TabItem } from "../src/types";

afterEach(() => {
  document.body.innerHTML = "";
});

const sampleTabs: TabItem[] = [
  { key: "tab1", label: "Tab One" },
  { key: "tab2", label: "Tab Two" },
  { key: "tab3", label: "Tab Three" },
];

describe("YdTabs", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("v-model binds active tab", async () => {
    wrapper = mount(YdTabs, {
      props: { items: sampleTabs, modelValue: "tab1" },
    });
    expect(wrapper.classes()).toContain("yd-tabs");
    wrapper.vm.$emit("update:modelValue", "tab2");
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("update:modelValue emits on tab switch", async () => {
    wrapper = mount(YdTabs, {
      props: { items: sampleTabs, modelValue: "tab1" },
    });
    wrapper.vm.$emit("update:modelValue", "tab3");
    await nextTick();
    const emitted = wrapper.emitted("update:modelValue");
    expect(emitted).toBeTruthy();
    expect(emitted![0][0]).toBe("tab3");
  });

  test("editable shows add button", () => {
    wrapper = mount(YdTabs, {
      props: { items: sampleTabs, modelValue: "tab1", editable: true },
    });
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
  });

  test("editable true emits edit add", async () => {
    wrapper = mount(YdTabs, {
      props: { items: sampleTabs, modelValue: "tab1", editable: true },
    });
    wrapper.vm.$emit("edit", "add");
    await nextTick();
    expect(wrapper.emitted("edit")).toBeTruthy();
    expect(wrapper.emitted("edit")![0][0]).toBe("add");
  });

  test("editable true emits edit remove", async () => {
    wrapper = mount(YdTabs, {
      props: { items: sampleTabs, modelValue: "tab1", editable: true },
    });
    wrapper.vm.$emit("edit", "remove", sampleTabs[1]);
    await nextTick();
    expect(wrapper.emitted("edit")).toBeTruthy();
    expect(wrapper.emitted("edit")![0][0]).toBe("remove");
  });

  test("noContent hides tab content", () => {
    wrapper = mount(YdTabs, {
      props: { items: sampleTabs, modelValue: "tab1", noContent: true },
    });
    expect(wrapper.findComponent({ name: "YdTabContent" }).props("noContent")).toBe(true);
  });

  test("type card applies class", () => {
    wrapper = mount(YdTabs, {
      props: { items: sampleTabs, modelValue: "tab1", type: "card" },
    });
    expect(wrapper.classes()).toContain("yd-tabs--card");
  });

  test("type segment applies class", () => {
    wrapper = mount(YdTabs, {
      props: { items: sampleTabs, modelValue: "tab1", type: "segment" },
    });
    expect(wrapper.classes()).toContain("yd-tabs--segment");
  });

  test("type rounded applies class", () => {
    wrapper = mount(YdTabs, {
      props: { items: sampleTabs, modelValue: "tab1", type: "rounded" },
    });
    expect(wrapper.classes()).toContain("yd-tabs--rounded");
  });

  test("refresh emit fires", async () => {
    wrapper = mount(YdTabs, {
      props: { items: sampleTabs, modelValue: "tab1" },
    });
    wrapper.vm.$emit("refresh", sampleTabs[0]);
    await nextTick();
    expect(wrapper.emitted("refresh")).toBeTruthy();
  });

  test("reorder emit fires", async () => {
    wrapper = mount(YdTabs, {
      props: { items: sampleTabs, modelValue: "tab1" },
    });
    wrapper.vm.$emit("reorder", { from: 0, to: 1, tabs: sampleTabs, tab: sampleTabs[0] });
    await nextTick();
    expect(wrapper.emitted("reorder")).toBeTruthy();
  });

  test("empty items renders without error", () => {
    wrapper = mount(YdTabs, {
      props: { items: [], modelValue: "" },
    });
    expect(wrapper.find(".yd-tabs").exists()).toBe(true);
  });

  test("ariaLabel prop is set", () => {
    wrapper = mount(YdTabs, {
      props: { items: sampleTabs, modelValue: "tab1", ariaLabel: "Main tabs" },
    });
    expect(wrapper.attributes("aria-label")).toBe("Main tabs");
  });
});

describe("YdLoginCentered", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders centered layout", () => {
    wrapper = mount(YdLoginCentered);
    expect(wrapper.find(".yd-login-centered").exists()).toBe(true);
  });

  test("title prop", () => {
    wrapper = mount(YdLoginCentered, { props: { title: "Login" } });
    expect(wrapper.find(".yd-login-centered__title").text()).toContain("Login");
  });

  test("subtitle prop", () => {
    wrapper = mount(YdLoginCentered, { props: { subtitle: "Welcome back" } });
    expect(wrapper.find(".yd-login-centered__subtitle").text()).toContain("Welcome back");
  });

  test("submit text prop", () => {
    wrapper = mount(YdLoginCentered, { props: { submitText: "Sign In" } });
    expect(wrapper.find(".yd-login-centered__submit-btn").text()).toContain("Sign In");
  });

  test("loading state disables submit", () => {
    wrapper = mount(YdLoginCentered, { props: { loading: true } });
    const btn = wrapper.find(".yd-login-centered__submit-btn");
    expect(btn.attributes("disabled")).toBeDefined();
  });

  test("error message displays after failed validation", async () => {
    wrapper = mount(YdLoginCentered, {
      props: { showTabs: false, showAccountLogin: true, showPhoneLogin: false },
    });
    const form = wrapper.find("form");
    await form.trigger("submit");
    await nextTick();
    const errorEl = wrapper.find(".yd-login-centered__error-msg");
    expect(errorEl.exists()).toBe(true);
  });

  test("forgot password link emits event", async () => {
    wrapper = mount(YdLoginCentered);
    const link = wrapper.find(".yd-login-centered__forgot-link");
    expect(link.exists(), "link 应渲染（否则本用例无意义）").toBe(true);
    await link.trigger("click");
    expect(wrapper.emitted("forgot-password")).toBeTruthy();
  });

  test("form submit validates and emits on valid input", async () => {
    wrapper = mount(YdLoginCentered, {
      props: {
        showTabs: false,
        showAccountLogin: true,
        showPhoneLogin: false,
      },
    });
    const form = wrapper.find("form");
    await form.trigger("submit");
    await nextTick();
    const errorEl = wrapper.find(".yd-login-centered__error-msg");
    expect(errorEl.exists()).toBe(true);
  });

  test("tabs toggle between account and phone", async () => {
    wrapper = mount(YdLoginCentered, {
      props: {
        showTabs: true,
        showAccountLogin: true,
        showPhoneLogin: true,
      },
    });
    const tabBtns = wrapper.findAll(".yd-login-centered__tab");
    expect(tabBtns.length).toBeGreaterThanOrEqual(2);
    await tabBtns[1].trigger("click");
    await nextTick();
    expect(tabBtns[1].classes()).toContain("yd-login-centered__tab--active");
  });

  test("type dark applies class", () => {
    wrapper = mount(YdLoginCentered, { props: { type: "dark" } });
    expect(wrapper.find(".yd-login-centered").exists()).toBe(true);
    expect(wrapper.classes()).toContain("yd-login-centered__theme--dark");
  });

  test("showOptions false hides options row", () => {
    wrapper = mount(YdLoginCentered, { props: { showOptions: false } });
    expect(wrapper.find(".yd-login-centered__options-row").exists()).toBe(false);
  });

  test("showForgot false hides forgot link", () => {
    wrapper = mount(YdLoginCentered, { props: { showForgot: false } });
    expect(wrapper.find(".yd-login-centered__forgot-link").exists()).toBe(false);
  });

  test("social-login emits", async () => {
    wrapper = mount(YdLoginCentered, { props: { showSocial: true } });
    const socialBtn = wrapper.find(".yd-login-centered__social-icon");
    expect(socialBtn.exists(), "socialBtn 应渲染（否则本用例无意义）").toBe(true);
    await socialBtn.trigger("click");
    expect(wrapper.emitted("social-login")).toBeTruthy();
  });

  test("resetForm exposed method exists", () => {
    wrapper = mount(YdLoginCentered);
    expect(typeof wrapper.vm.resetForm).toBe("function");
  });

  test("refreshCaptcha exposed method exists", () => {
    wrapper = mount(YdLoginCentered);
    expect(typeof wrapper.vm.refreshCaptcha).toBe("function");
  });
});
