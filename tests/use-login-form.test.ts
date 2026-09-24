/**
 * useLoginForm 测试 — 账户/手机登录校验、验证码、发送倒计时、重置与状态控制。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { defineComponent, h, ref, nextTick } from "vue";
import { mount } from "@vue/test-utils";
import { useLoginForm } from "../src/composables/use-login-form";
import type { UseLoginFormOptions } from "../src/composables/use-login-form";

function setup(options: UseLoginFormOptions = {}) {
  const slot = {} as Record<string, unknown>;
  const Comp = defineComponent({
    setup() {
      slot.api = useLoginForm(options);
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  return { api: slot.api as ReturnType<typeof useLoginForm>, wrapper };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useLoginForm — validation", () => {
  test("account submit fails on empty credentials", () => {
    const { api } = setup();
    expect(api.handleSubmit()).toBe(false);
    expect(api.errorMsg.value).not.toBe("");
    api.formData.username = "admin";
    api.formData.password = "123";
    expect(api.handleSubmit()).toBe(true);
    expect(api.errorMsg.value).toBe("");
  });

  test("phone tab validates phone format and code", () => {
    const { api } = setup({ defaultTab: "phone" });
    expect(api.activeTab.value).toBe("phone");
    api.formData.phone = "123";
    expect(api.handleSubmit()).toBe(false);
    expect(api.errorMsg.value).not.toBe("");
    api.formData.phone = "13800138000";
    api.formData.code = "123456";
    expect(api.handleSubmit()).toBe(true);
  });

  test("custom validators override default rules", () => {
    const { api } = setup({
      validators: {
        account: {
          username: () => "custom name error",
          password: () => "",
        },
      },
    });
    expect(api.handleSubmit()).toBe(false);
    expect(api.errorMsg.value).toBe("custom name error");
  });

  test("client captcha validation checks case-insensitive code", () => {
    const captchaCode = ref("ABCD");
    const captchaKey = ref(0);
    const { api } = setup({ showCaptcha: true, captchaCode, captchaKey });
    api.formData.captchaCode = "wrong";
    expect(api.handleSubmit()).toBe(false);
    expect(api.errorMsg.value).not.toBe("");
    expect(captchaKey.value).toBe(1);
    api.formData.captchaCode = "abcd";
    api.formData.username = "u";
    api.formData.password = "p";
    expect(api.handleSubmit()).toBe(true);
  });

  test("server captcha mode only requires a filled code", () => {
    const { api } = setup({ showCaptcha: true, captchaMode: "server" });
    api.formData.captchaCode = "anything";
    api.formData.username = "u";
    api.formData.password = "p";
    expect(api.handleSubmit()).toBe(true);
  });

  test("refreshCaptcha clears the code and bumps the key on next tick", async () => {
    const captchaKey = ref(5);
    const { api } = setup({ showCaptcha: true, captchaKey });
    api.formData.captchaCode = "XYZ";
    api.refreshCaptcha();
    expect(api.formData.captchaCode).toBe("");
    expect(captchaKey.value).toBe(5);
    await nextTick();
    expect(captchaKey.value).toBe(6);
  });
});

describe("useLoginForm — send code & countdown", () => {
  test("handleSendCode validates phone and starts a countdown", () => {
    vi.useFakeTimers();
    const onSendCode = vi.fn();
    const { api } = setup({ onSendCode });
    api.handleSendCode();
    expect(api.errorMsg.value).not.toBe("");
    api.formData.phone = "13800138000";
    api.handleSendCode();
    expect(onSendCode).toHaveBeenCalledWith("13800138000");
    expect(api.countdown.value).toBe(60);
    vi.advanceTimersByTime(3000);
    expect(api.countdown.value).toBe(57);
  });

  test("countdown reaches zero and clears the interval", () => {
    vi.useFakeTimers();
    const { api } = setup();
    api.formData.phone = "13800138000";
    api.handleSendCode();
    vi.advanceTimersByTime(61000);
    expect(api.countdown.value).toBe(0);
  });

  test("send is ignored while a countdown is active", () => {
    vi.useFakeTimers();
    const onSendCode = vi.fn();
    const { api } = setup({ onSendCode });
    api.formData.phone = "13800138000";
    api.handleSendCode();
    api.handleSendCode();
    expect(onSendCode).toHaveBeenCalledTimes(1);
  });

  test("handleSendCaptchaCode starts its own countdown", () => {
    vi.useFakeTimers();
    const onSendCaptchaCode = vi.fn();
    const { api } = setup({ captchaType: "sms", onSendCaptchaCode });
    api.handleSendCaptchaCode();
    expect(onSendCaptchaCode).toHaveBeenCalled();
    expect(api.captchaCountdown.value).toBe(60);
    vi.advanceTimersByTime(2000);
    expect(api.captchaCountdown.value).toBe(58);
  });

  test("unmount clears pending timers", () => {
    vi.useFakeTimers();
    const { api, wrapper } = setup();
    api.formData.phone = "13800138000";
    api.handleSendCode();
    wrapper.unmount();
    vi.advanceTimersByTime(5000);
    expect(api.countdown.value).toBe(60);
  });
});

describe("useLoginForm — state helpers", () => {
  test("resetForm restores defaults", () => {
    const { api } = setup();
    api.formData.username = "admin";
    api.formData.password = "pw";
    api.formData.remember = true;
    api.showPassword.value = true;
    api.setError("boom");
    api.resetForm();
    expect(api.formData.username).toBe("");
    expect(api.formData.password).toBe("");
    expect(api.formData.remember).toBe(false);
    expect(api.showPassword.value).toBe(false);
    expect(api.errorMsg.value).toBe("");
  });

  test("setLoading and setError update state", () => {
    const { api } = setup();
    api.setLoading(true);
    expect(api.loading.value).toBe(true);
    api.setError("custom error");
    expect(api.errorMsg.value).toBe("custom error");
  });
});
