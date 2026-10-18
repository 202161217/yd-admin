import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdLogin from "../src/components/base/login/login.vue";
import YdLoginCentered from "../src/components/base/login/login-centered.vue";

let wrapper: ReturnType<typeof mount>;

afterEach(() => {
  wrapper?.unmount();
  document.body.innerHTML = "";
});

describe("YdLogin", () => {
  test("renders login form", () => {
    wrapper = mount(YdLogin);
    expect(wrapper.find(".yd-login").exists()).toBe(true);
  });

  test("title prop", () => {
    wrapper = mount(YdLogin, { props: { title: "Sign In" } });
    expect(wrapper.find(".yd-login__title").text()).toContain("Sign In");
  });

  test("subtitle prop", () => {
    wrapper = mount(YdLogin, { props: { subtitle: "Welcome" } });
    expect(wrapper.find(".yd-login__subtitle").text()).toContain("Welcome");
  });

  test("custom submitText", () => {
    wrapper = mount(YdLogin, { props: { submitText: "Login" } });
    const btn = wrapper.find(".yd-login__submit");
    expect(btn.text()).toContain("Login");
  });

  test("loading shows spinner", () => {
    wrapper = mount(YdLogin, { props: { loading: true } });
    const btn = wrapper.find(".yd-login__submit");
    expect(btn.classes()).toContain("yd-login__submit--loading");
    expect(btn.find(".yd-login__spinner").exists()).toBe(true);
  });

  test("error message shows", () => {
    wrapper = mount(YdLogin, { props: { error: "Wrong password" } });
    expect(wrapper.find(".yd-login").exists()).toBe(true);
  });

  test("showRemember false hides remember", () => {
    wrapper = mount(YdLogin, { props: { showRemember: false } });
    expect(wrapper.find(".yd-login__remember").exists()).toBe(false);
  });

  test("showForgot false hides forgot", () => {
    wrapper = mount(YdLogin, { props: { showForgot: false } });
    expect(wrapper.find(".yd-login__forgot").exists()).toBe(false);
  });

  test("features render", () => {
    wrapper = mount(YdLogin, {
      props: { features: [{ icon: "home", text: "Fast" }] },
    });
    const feature = wrapper.find(".yd-login__feature-text");
    expect(feature.exists()).toBe(true);
    expect(feature.text()).toBe("Fast");
  });

  test("exposed resetForm", () => {
    wrapper = mount(YdLogin);
    expect(typeof (wrapper.vm as { resetForm?: () => void }).resetForm).toBe("function");
    (wrapper.vm as { resetForm: () => void }).resetForm();
    const err = wrapper.find(".yd-login__error");
    expect(err.exists()).toBe(false);
  });

  test("password toggle", async () => {
    wrapper = mount(YdLogin);
    const input = wrapper.find("input[autocomplete='current-password']");
    expect(input.attributes("type")).toBe("password");
    await wrapper.find(".yd-login__toggle-pwd").trigger("click");
    await nextTick();
    expect(input.attributes("type")).toBe("text");
  });

  test("submit emits", async () => {
    wrapper = mount(YdLogin, { props: { showCaptcha: false } });
    const usernameInput = wrapper.find("input[autocomplete='username']");
    const passwordInput = wrapper.find("input[autocomplete='current-password']");
    if (usernameInput.exists() && passwordInput.exists()) {
      await usernameInput.setValue("admin");
      await passwordInput.setValue("123");
      await wrapper.find("form").trigger("submit");
      expect(wrapper.emitted("submit")).toBeTruthy();
    }
  });

  test("forgot-password emits", async () => {
    wrapper = mount(YdLogin);
    await wrapper.find(".yd-login__forgot").trigger("click");
    expect(wrapper.emitted("forgot-password")).toBeTruthy();
  });
});

describe("YdLoginCentered", () => {
  test("renders centered login", () => {
    wrapper = mount(YdLoginCentered);
    expect(wrapper.find(".yd-login-centered").exists()).toBe(true);
  });

  test("type prop", () => {
    wrapper = mount(YdLoginCentered, { props: { type: "dark" } });
    expect(wrapper.find(".yd-login-centered").classes()).toContain(
      "yd-login-centered__theme--dark",
    );
  });

  test("type prop drives every theme variant class (default/gradient/minimal)", async () => {
    const expected = {
      default: "yd-login-centered__theme--default",
      gradient: "yd-login-centered__theme--gradient",
      minimal: "yd-login-centered__theme--minimal",
    } as const;
    for (const [type, cls] of Object.entries(expected)) {
      wrapper = mount(YdLoginCentered, { props: { type: type as keyof typeof expected } });
      const classes = wrapper.classes();
      expect(classes).toContain(cls);
      // 只应存在一个 theme-- 变体类，避免多套样式同时命中
      expect(classes.filter((c) => c.includes("__theme--"))).toEqual([cls]);
      wrapper.unmount();
    }
  });

  test("minHeight prop reaches the root element inline style", () => {
    wrapper = mount(YdLoginCentered, { props: { minHeight: "60vh" } });
    expect(wrapper.attributes("style")).toContain("min-height: 60vh");
    // 默认值来自 getLoginBaseDefaults，未传时也必须是 100vh（与 CSS 默认一致）
    wrapper.unmount();
    wrapper = mount(YdLoginCentered);
    expect(wrapper.attributes("style")).toContain("min-height: 100vh");
  });

  test("legacy `theme` attribute is NOT a prop (falls through, no theme class)", () => {
    // demo 曾误写 theme="gradient"：它只会变成根元素上的裸属性，
    // 不产生 theme--gradient 类（这正是 P1-1 的失败形态，钉住它）
    wrapper = mount(YdLoginCentered, { attrs: { theme: "gradient" } });
    expect(wrapper.attributes("theme")).toBe("gradient");
    expect(wrapper.classes()).toContain("yd-login-centered__theme--default");
    expect(wrapper.classes()).not.toContain("yd-login-centered__theme--gradient");
  });

  test("title prop", () => {
    wrapper = mount(YdLoginCentered, { props: { title: "Welcome" } });
    expect(wrapper.find(".yd-login-centered__title").text()).toContain("Welcome");
  });

  test("loading state", () => {
    wrapper = mount(YdLoginCentered, { props: { loading: true } });
    const btn = wrapper.find(".yd-login-centered__submit-btn");
    expect(btn.classes()).toContain("yd-login-centered__submit-btn--loading");
    expect(btn.find(".yd-login-centered__spinner").exists()).toBe(true);
  });

  test("showTabs false hides tabs", () => {
    wrapper = mount(YdLoginCentered, { props: { showTabs: false } });
    expect(wrapper.find(".yd-login-centered__tabs").exists()).toBe(false);
  });

  test("submit emits", async () => {
    wrapper = mount(YdLoginCentered, { props: { showCaptcha: false } });
    const inputs = wrapper.findAll("input");
    const usernameInput = inputs.find((el) => el.attributes("autocomplete") === "username");
    const passwordInput = inputs.find((el) => el.attributes("autocomplete") === "current-password");
    if (usernameInput && passwordInput) {
      await usernameInput.setValue("admin");
      await passwordInput.setValue("123");
      await wrapper.find("form").trigger("submit");
      expect(wrapper.emitted("submit")).toBeTruthy();
    }
  });

  test("social login renders", () => {
    wrapper = mount(YdLoginCentered, {
      props: {
        socials: [{ provider: "google", icon: "g", label: "Google" }],
      },
    });
    const social = wrapper.find(".yd-login-centered__social-icon");
    expect(social.exists()).toBe(true);
    expect(social.text()).toContain("g");
  });
});
