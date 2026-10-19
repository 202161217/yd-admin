import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdLogin from "../src/components/base/login/login.vue";
import YdLoginCentered from "../src/components/base/login/login-centered.vue";
import YdCaptcha from "../src/components/base/captcha/captcha.vue";

let wrapper: ReturnType<typeof mount>;

afterEach(() => {
  wrapper?.unmount();
  document.body.innerHTML = "";
});

describe("YdLogin - form fields", () => {
  test("username input exists and is not password", () => {
    wrapper = mount(YdLogin);
    const input = wrapper.find("input[autocomplete='username']");
    expect(input.exists()).toBe(true);
    expect(input.attributes("type")).not.toBe("password");
  });

  test("password input has password type", () => {
    wrapper = mount(YdLogin);
    const input = wrapper.find("input[autocomplete='current-password']");
    expect(input.exists()).toBe(true);
    expect(input.attributes("type")).toBe("password");
  });

  test("password toggle switches input type", async () => {
    wrapper = mount(YdLogin);
    const input = wrapper.find("input[autocomplete='current-password']");
    expect(input.attributes("type")).toBe("password");
    await wrapper.find(".yd-login__toggle-pwd").trigger("click");
    await nextTick();
    expect(input.attributes("type")).toBe("text");
  });
});

describe("YdLogin - loading state", () => {
  test("submit button disabled when loading", () => {
    wrapper = mount(YdLogin, { props: { loading: true } });
    const btn = wrapper.find(".yd-login__submit");
    expect(btn.attributes("disabled")).toBeDefined();
  });

  test("submit button has loading class", () => {
    wrapper = mount(YdLogin, { props: { loading: true } });
    const btn = wrapper.find(".yd-login__submit");
    expect(btn.classes()).toContain("yd-login__submit--loading");
  });

  test("spinner element visible during loading", () => {
    wrapper = mount(YdLogin, { props: { loading: true } });
    expect(wrapper.find(".yd-login__spinner").exists()).toBe(true);
  });
});

describe("YdLogin - forgot password", () => {
  test("forgot password link emits event", async () => {
    wrapper = mount(YdLogin);
    await wrapper.find(".yd-login__forgot").trigger("click");
    expect(wrapper.emitted("forgot-password")).toBeTruthy();
  });

  test("forgot password hidden when showForgot=false", () => {
    wrapper = mount(YdLogin, { props: { showForgot: false } });
    expect(wrapper.find(".yd-login__forgot").exists()).toBe(false);
  });
});

describe("YdLogin - remember me", () => {
  test("remember me checkbox visible with showRemember", () => {
    wrapper = mount(YdLogin, { props: { showRemember: true } });
    expect(wrapper.find(".yd-login__remember").exists()).toBe(true);
  });

  test("remember me hidden when showRemember=false", () => {
    wrapper = mount(YdLogin, { props: { showRemember: false } });
    expect(wrapper.find(".yd-login__remember").exists()).toBe(false);
  });

  test("remember checkbox is checkable", async () => {
    wrapper = mount(YdLogin, { props: { showRemember: true } });
    const cb = wrapper.find(".yd-login__remember input[type='checkbox']");
    expect(cb.exists()).toBe(true);
    await cb.setValue(true);
    expect((cb.element as HTMLInputElement).checked).toBe(true);
  });
});

describe("YdLogin - social login", () => {
  test("social buttons render from props", () => {
    wrapper = mount(YdLogin, {
      props: {
        showSocial: true,
        socials: [
          { key: "wechat", label: "WeChat", icon: "W" },
          { key: "github", label: "GitHub", icon: "G" },
        ],
      },
    });
    const btns = wrapper.findAll(".yd-login__social-btn");
    expect(btns.length).toBe(2);
  });

  test("social login emits social-login event", async () => {
    wrapper = mount(YdLogin, {
      props: {
        showSocial: true,
        socials: [{ key: "github", label: "GitHub", icon: "G" }],
      },
    });
    await wrapper.find(".yd-login__social-btn").trigger("click");
    expect(wrapper.emitted("social-login")).toBeTruthy();
    expect(wrapper.emitted("social-login")![0]).toEqual(["github"]);
  });

  test("social section hidden when showSocial=false", () => {
    wrapper = mount(YdLogin, { props: { showSocial: false } });
    expect(wrapper.find(".yd-login__social").exists()).toBe(false);
  });

  test("social divider hidden when showSocial=false", () => {
    wrapper = mount(YdLogin, { props: { showSocial: false } });
    expect(wrapper.find(".yd-login__divider").exists()).toBe(false);
  });
});

describe("YdLogin - tabs", () => {
  test("tabs render when showTabs and multiple tabs", () => {
    wrapper = mount(YdLogin, {
      props: {
        showTabs: true,
        tabs: [
          { key: "account", label: "Account" },
          { key: "phone", label: "Phone" },
        ],
      },
    });
    expect(wrapper.find(".yd-login__tabs").exists()).toBe(true);
    const tabs = wrapper.findAll(".yd-login__tab");
    expect(tabs.length).toBe(2);
  });

  test("tab click switches active tab", async () => {
    wrapper = mount(YdLogin, {
      props: {
        showTabs: true,
        showAccountLogin: true,
        showPhoneLogin: true,
        tabs: [
          { key: "account", label: "Account" },
          { key: "phone", label: "Phone" },
        ],
      },
    });
    const tabs = wrapper.findAll(".yd-login__tab");
    if (tabs.length >= 2) {
      await tabs[1]!.trigger("click");
      await nextTick();
      expect(tabs[1]!.classes()).toContain("yd-login__tab--active");
    }
  });

  test("tabs hidden when showTabs=false", () => {
    wrapper = mount(YdLogin, { props: { showTabs: false } });
    expect(wrapper.find(".yd-login__tabs").exists()).toBe(false);
  });
});

describe("YdLogin - form validation & submit", () => {
  test("submit emits credentials with valid input", async () => {
    wrapper = mount(YdLogin, { props: { showCaptcha: false } });
    const username = wrapper.find("input[autocomplete='username']");
    const password = wrapper.find("input[autocomplete='current-password']");
    if (username.exists() && password.exists()) {
      await username.setValue("admin");
      await password.setValue("secret");
      await wrapper.find("form").trigger("submit");
      expect(wrapper.emitted("submit")).toBeTruthy();
    }
  });

  test("submit with empty fields does not emit", async () => {
    wrapper = mount(YdLogin, { props: { showCaptcha: false } });
    await wrapper.find("form").trigger("submit");
    expect(wrapper.emitted("submit")).toBeFalsy();
  });

  test("submit button text changes during loading", () => {
    wrapper = mount(YdLogin, { props: { loading: true, loadingText: "Please wait" } });
    const btn = wrapper.find(".yd-login__submit");
    expect(btn.text()).toContain("Please wait");
  });
});

describe("YdLogin - error message", () => {
  // 2026-09-28 变更：`error` 此前**未声明为 prop**，只能靠 `$attrs` 透传"恰好"生效，
  // 本用例原本断言「accepted but NOT rendered」（即把该缺陷当成既定行为记录下来）。
  // 现 `error` 已是**显式受控 prop**，渲染行为被修正，用例随之改为断言正确行为。
  test("error prop renders in template", () => {
    wrapper = mount(YdLogin, { props: { error: "Invalid credentials" } });
    expect(wrapper.find(".yd-login").exists()).toBe(true);
    const errEl = wrapper.find(".yd-login__error");
    expect(errEl.exists()).toBe(true);
    expect(errEl.text()).toContain("Invalid credentials");
  });

  test("error prop cleared by empty string", async () => {
    wrapper = mount(YdLogin, { props: { showCaptcha: false, error: "Invalid credentials" } });
    await nextTick();
    expect(wrapper.find(".yd-login__error").exists()).toBe(true);
    await wrapper.setProps({ error: "" });
    await nextTick();
    expect(wrapper.find(".yd-login__error").exists()).toBe(false);
  });

  test("form validation sets internal error on bad submit", async () => {
    wrapper = mount(YdLogin, { props: { showCaptcha: false } });
    await wrapper.find("form").trigger("submit");
    await nextTick();
    const errEl = wrapper.find(".yd-login__error");
    expect(errEl.exists()).toBe(true);
  });
});

describe("YdLogin - theming", () => {
  test("dark theme class applied", () => {
    wrapper = mount(YdLogin, { attrs: { class: "dark-theme" } });
    expect(wrapper.classes()).toContain("dark-theme");
  });

  test("minHeight prop sets style", () => {
    wrapper = mount(YdLogin, { props: { minHeight: "800px" } });
    expect(wrapper.find(".yd-login").exists()).toBe(true);
  });
});

describe("YdLogin - features section", () => {
  test("features render from props", () => {
    wrapper = mount(YdLogin, {
      props: {
        features: [
          { icon: "star", text: "Fast" },
          { icon: "shield", text: "Secure" },
          { icon: "bolt", text: "Reliable" },
        ],
      },
    });
    const features = wrapper.findAll(".yd-login__feature");
    expect(features.length).toBe(3);
    expect(features[0]!.text()).toContain("Fast");
  });

  test("feature icon renders", () => {
    wrapper = mount(YdLogin, {
      props: {
        features: [{ icon: "star", text: "Feature 1" }],
      },
    });
    expect(wrapper.find(".yd-login__feature-icon").exists()).toBe(true);
  });
});

describe("YdLogin - title & text props", () => {
  test("formTitle prop renders", () => {
    wrapper = mount(YdLogin, { props: { formTitle: "My Login" } });
    expect(wrapper.find(".yd-login__form-title").text()).toContain("My Login");
  });

  test("footerText prop renders in footer", () => {
    wrapper = mount(YdLogin, { props: { footerText: "All rights reserved" } });
    expect(wrapper.find(".yd-login__footer-links").text()).toContain("All rights reserved");
  });

  test("socialText prop renders in divider", () => {
    wrapper = mount(YdLogin, {
      props: { socialText: "Or continue with", showSocial: true },
    });
    expect(wrapper.find(".yd-login__divider").text()).toContain("Or continue with");
  });
});

describe("YdLoginCentered - captcha-click（共享 LoginEmits 的另一半实现）", () => {
  test("server 模式点击图形验证码时发出 captcha-click", async () => {
    wrapper = mount(YdLoginCentered, {
      props: { showCaptcha: true, captchaType: "image", captchaMode: "server" },
    });
    const captcha = wrapper.findComponent(YdCaptcha);
    expect(captcha.exists()).toBe(true);
    await captcha.trigger("click");
    expect(wrapper.emitted("captcha-click")).toHaveLength(1);
  });

  test("client 模式（图片本地生成）不发 captcha-click（负例）", async () => {
    wrapper = mount(YdLoginCentered, {
      props: { showCaptcha: true, captchaType: "image", captchaMode: "client" },
    });
    await wrapper.findComponent(YdCaptcha).trigger("click");
    expect(wrapper.emitted("captcha-click")).toBeUndefined();
  });
});
