import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdLogin from "../src/components/base/login/login.vue";
import YdLoginCentered from "../src/components/base/login/login-centered.vue";

/**
 * `YdLogin` / `YdLoginCentered` 的受控 `loading` / `error` prop 契约。
 *
 * 背景（2026-09-28 审计）：这两个组件此前**没有声明** `loading` / `error` prop，
 * 模板里的裸 `loading` 是靠在 `$attrs` 透传里"恰好"取到 —— 能跑，但：
 *   - 无类型检查（写错名字、传错类型都不报）
 *   - `error` 是字符串，会作为**原生 DOM 属性**渲染到根元素上
 *   - 文档无从描述（prop 表里根本没有）
 *
 * 现改为显式声明的受控 prop，并单向同步进 `useLoginForm` 状态。
 *
 * ⚠️ 注意 `error=""`（空串）是**合法值**，语义为"清除错误"，不能被当成"没传"。
 * 这是本项目 `optional-value-semantics` 类缺陷的高发点，故单列用例。
 */
let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

describe("YdLogin loading/error 受控 prop", () => {
  test("loading=true 时提交按钮禁用并显示 spinner", () => {
    wrapper = mount(YdLogin, { props: { loading: true, showCaptcha: false } });
    const btn = wrapper.find(".yd-login__submit");
    expect(btn.attributes("disabled")).toBeDefined();
    expect(btn.classes()).toContain("yd-login__submit--loading");
    expect(btn.find(".yd-login__spinner").exists()).toBe(true);
  });

  test("loading=false 时提交按钮可用、无 spinner", () => {
    wrapper = mount(YdLogin, { props: { loading: false, showCaptcha: false } });
    const btn = wrapper.find(".yd-login__submit");
    expect(btn.attributes("disabled")).toBeUndefined();
    expect(btn.classes()).not.toContain("yd-login__submit--loading");
    expect(btn.find(".yd-login__spinner").exists()).toBe(false);
  });

  test("loading 由 true→false 时按钮恢复可用（响应式）", async () => {
    wrapper = mount(YdLogin, { props: { loading: true, showCaptcha: false } });
    expect(wrapper.find(".yd-login__submit").attributes("disabled")).toBeDefined();
    await wrapper.setProps({ loading: false });
    await nextTick();
    expect(wrapper.find(".yd-login__submit").attributes("disabled")).toBeUndefined();
  });

  test("error 非空时渲染错误区且文案为传入值", async () => {
    wrapper = mount(YdLogin, { props: { showCaptcha: false } });
    await wrapper.setProps({ error: "账号或密码错误" });
    await nextTick();
    const errEl = wrapper.find(".yd-login__error");
    expect(errEl.exists()).toBe(true);
    expect(errEl.text()).toContain("账号或密码错误");
  });

  test("error 由非空→空串时清除错误（空串是合法值，不能当没传）", async () => {
    wrapper = mount(YdLogin, { props: { showCaptcha: false, error: "出错了" } });
    await nextTick();
    expect(wrapper.find(".yd-login__error").exists()).toBe(true);
    await wrapper.setProps({ error: "" });
    await nextTick();
    expect(wrapper.find(".yd-login__error").exists()).toBe(false);
  });

  test("error 不会被当作原生属性渲染到根元素上（已声明为 prop）", () => {
    wrapper = mount(YdLogin, { props: { showCaptcha: false, error: "x" } });
    const root = wrapper.find(".yd-login");
    expect(root.attributes("error")).toBeUndefined();
  });
});

describe("YdLoginCentered loading/error 受控 prop", () => {
  test("loading=true 时提交按钮禁用并显示 spinner", () => {
    wrapper = mount(YdLoginCentered, { props: { loading: true, showCaptcha: false } });
    const btn = wrapper.find(".yd-login-centered__submit-btn");
    expect(btn.attributes("disabled")).toBeDefined();
    expect(btn.classes()).toContain("yd-login-centered__submit-btn--loading");
    expect(btn.find(".yd-login-centered__spinner").exists()).toBe(true);
  });

  test("loading=false 时提交按钮可用", () => {
    wrapper = mount(YdLoginCentered, { props: { loading: false, showCaptcha: false } });
    const btn = wrapper.find(".yd-login-centered__submit-btn");
    expect(btn.attributes("disabled")).toBeUndefined();
    expect(btn.classes()).not.toContain("yd-login-centered__submit-btn--loading");
  });

  test("error 非空时渲染错误区", async () => {
    wrapper = mount(YdLoginCentered, { props: { showCaptcha: false } });
    await wrapper.setProps({ error: "登录失败" });
    await nextTick();
    expect(wrapper.find(".yd-login-centered__error-msg").exists()).toBe(true);
  });

  test("error 由非空→空串时清除错误", async () => {
    wrapper = mount(YdLoginCentered, { props: { showCaptcha: false, error: "登录失败" } });
    await nextTick();
    expect(wrapper.find(".yd-login-centered__error-msg").exists()).toBe(true);
    await wrapper.setProps({ error: "" });
    await nextTick();
    expect(wrapper.find(".yd-login-centered__error-msg").exists()).toBe(false);
  });
});
