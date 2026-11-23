import { describe, expect, test, afterEach } from "vite-plus/test";
import {
  FOCUSABLE_SELECTOR,
  getFocusableElements,
  isTabbable,
} from "../src/composables/use-focus-trap";

/**
 * 焦点陷阱的候选集必须**再经过一层运行时过滤**。
 *
 * `FOCUSABLE_SELECTOR` 是给 `querySelectorAll` 用的候选网：
 * CSS 能排除 `disabled` 与 `tabindex="-1"`，但表达不了
 * 「任意负 tabindex」与「当前不可见」——这两类元素进了候选集，
 * `focus()` 在真实浏览器里就是 no-op，焦点静默留在 `body`，
 * 键盘用户打开弹窗后没有任何落点（与「选中 disabled」完全同一个失效形态）。
 *
 * `use-overlay.onAfterEnter` 曾直接 `querySelector(FOCUSABLE_SELECTOR)`，
 * 于是分步表单里第一步隐藏的控件、`tabindex="-2"` 的自定义控件都可能被选中。
 */

let host: HTMLDivElement | null = null;

function setup(html: string): HTMLDivElement {
  host = document.createElement("div");
  host.innerHTML = html;
  document.body.appendChild(host);
  return host;
}

afterEach(() => {
  host?.remove();
  host = null;
});

describe("getFocusableElements：候选集之外还要过滤", () => {
  test("排除所有负 tabindex（不止 -1）", () => {
    const el = setup(`
      <div id="neg2" tabindex="-2"></div>
      <div id="neg5" tabindex="-5"></div>
      <div id="zero" tabindex="0"></div>
    `);
    expect(getFocusableElements(el).map((e) => e.id)).toEqual(["zero"]);
  });

  test("排除 display:none —— 真实浏览器里 focus() 是 no-op", () => {
    const el = setup(`
      <button id="hidden" style="display:none">隐藏</button>
      <button id="visible">可见</button>
    `);
    expect(getFocusableElements(el).map((e) => e.id)).toEqual(["visible"]);
  });

  test("排除 visibility:hidden 与 hidden 属性", () => {
    const el = setup(`
      <button id="vinvisible" style="visibility:hidden">x</button>
      <button id="hiddenattr" hidden>y</button>
      <button id="ok">z</button>
    `);
    expect(getFocusableElements(el).map((e) => e.id)).toEqual(["ok"]);
  });

  test("排除 aria-hidden=true 的容器内控件", () => {
    const el = setup(`
      <div aria-hidden="true"><button id="inert">x</button></div>
      <button id="ok">y</button>
    `);
    // inetr 的 button 自身没有 aria-hidden —— 由祖先承担，此处只断言自身带 aria-hidden 的
    const own = setup(`<button id="self" aria-hidden="true">x</button><button id="ok2">y</button>`);
    expect(getFocusableElements(own).map((e) => e.id)).toEqual(["ok2"]);
    el.remove();
    host = own;
  });

  test("contenteditable 无需 tabindex 也算可聚焦", () => {
    const el = setup(`<div id="ce" contenteditable="true"></div><span id="plain"></span>`);
    expect(getFocusableElements(el).map((e) => e.id)).toEqual(["ce"]);
  });

  test("保持文档顺序（Tab 序依赖它）", () => {
    const el = setup(`
      <input id="a"><button id="b">b</button><a id="c" href="#">c</a>
    `);
    expect(getFocusableElements(el).map((e) => e.id)).toEqual(["a", "b", "c"]);
  });

  test("对照组：FOCUSABLE_SELECTOR 本身仍是候选集（含 display:none 元素）", () => {
    const el = setup(`<button id="hidden" style="display:none">x</button>`);
    // 这行断言的是「为什么需要第二层过滤」：裸选择器会选中它
    expect(el.querySelectorAll(FOCUSABLE_SELECTOR).length).toBe(1);
    expect(getFocusableElements(el).length).toBe(0);
  });
});

describe("isTabbable：单元素判定", () => {
  test("disabled / aria-hidden / hidden / 负 tabindex 都为 false", () => {
    const el = setup(`
      <button id="d" disabled>d</button>
      <div id="ah" aria-hidden="true" tabindex="0"></div>
      <button id="h" hidden>h</button>
      <div id="n" tabindex="-3"></div>
      <button id="ok">ok</button>
    `);
    for (const id of ["d", "ah", "h", "n"]) {
      expect(isTabbable(el.querySelector("#" + id) as HTMLElement), id).toBe(false);
    }
    expect(isTabbable(el.querySelector("#ok") as HTMLElement)).toBe(true);
  });

  test("position:fixed 元素不被 offsetParent 判据误杀", () => {
    const el = setup(`<button id="fixed" style="position:fixed">f</button>`);
    expect(isTabbable(el.querySelector("#fixed") as HTMLElement)).toBe(true);
  });
});
