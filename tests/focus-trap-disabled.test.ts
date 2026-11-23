/**
 * `FOCUSABLE_SELECTOR` 必须排除禁用控件。
 *
 * `focus()` 对 `disabled` 元素是静默 no-op，选中它等于「没有聚焦任何东西」。
 * 弹窗里第一个控件常常是表单未填完时禁用的「确定」按钮 —— 旧选择器
 * （`useOverlay.onAfterEnter` 用的那份）会选中它，导致打开弹窗后焦点留在 `body`，
 * 键盘用户没有入口。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { FOCUSABLE_SELECTOR } from "../src/composables/use-focus-trap";

/** 修复前 `useOverlay.onAfterEnter` 使用的选择器（无 disabled 排除） */
const LEGACY_SELECTOR = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

let host: HTMLDivElement | null = null;

function setup(html: string): HTMLDivElement {
  host = document.createElement("div");
  host.innerHTML = html;
  document.body.appendChild(host);
  return host;
}

describe("FOCUSABLE_SELECTOR", () => {
  afterEach(() => {
    host?.remove();
    host = null;
  });

  test("跳过禁用的首个 button，落到下一个可用控件", () => {
    const el = setup(`
      <button disabled class="confirm">确定</button>
      <button class="cancel">取消</button>
    `);
    expect((el.querySelector(LEGACY_SELECTOR) as HTMLElement).className).toBe("confirm");
    expect((el.querySelector(FOCUSABLE_SELECTOR) as HTMLElement).className).toBe("cancel");

    (el.querySelector(LEGACY_SELECTOR) as HTMLElement).focus();
    expect(document.activeElement).toBe(document.body);

    (el.querySelector(FOCUSABLE_SELECTOR) as HTMLElement).focus();
    expect((document.activeElement as HTMLElement).className).toBe("cancel");
  });

  test("跳过禁用的 input/textarea/select", () => {
    const el = setup(`
      <input disabled class="i">
      <textarea disabled class="t"></textarea>
      <select disabled class="s"><option>x</option></select>
      <input class="ok">
    `);
    expect((el.querySelector(FOCUSABLE_SELECTOR) as HTMLElement).className).toBe("ok");
  });

  test("正常控件仍按文档顺序取首个（对照组）", () => {
    const el = setup(`<button class="a">A</button><button class="b">B</button>`);
    expect((el.querySelector(FOCUSABLE_SELECTOR) as HTMLElement).className).toBe("a");
  });

  test("tabindex=-1 仍然被排除（对照组）", () => {
    const el = setup(
      `<div tabindex="-1" class="skip">x</div><div tabindex="0" class="take">y</div>`,
    );
    expect((el.querySelector(FOCUSABLE_SELECTOR) as HTMLElement).className).toBe("take");
  });
});
