/**
 * vClickOutside 指令测试 — mounted/updated/unmounted 与排除元素。
 */
import { describe, test, expect, vi, beforeEach, afterEach } from "vite-plus/test";
import { vClickOutside } from "../src/directives/click-outside";

function makeValue(value: unknown) {
  return { value, oldValue: undefined } as never;
}

function dispatchClick(target: Element) {
  target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
}

describe("vClickOutside", () => {
  let el: HTMLElement;
  let inside: HTMLElement;
  let outside: HTMLElement;

  beforeEach(() => {
    el = document.createElement("div");
    inside = document.createElement("span");
    el.appendChild(inside);
    outside = document.createElement("button");
    document.body.appendChild(el);
    document.body.appendChild(outside);
  });

  afterEach(() => {
    document.body.removeChild(el);
    document.body.removeChild(outside);
    if (el.__clickOutsideHandler__) {
      document.removeEventListener("click", el.__clickOutsideHandler__, true);
      delete el.__clickOutsideHandler__;
    }
  });

  test("mounted with a function handler fires on outside clicks only", () => {
    const handler = vi.fn();
    vClickOutside.mounted(el, makeValue(handler));
    dispatchClick(outside);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith(expect.any(MouseEvent));

    dispatchClick(inside);
    dispatchClick(el);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  test("object binding supports excludeRefs", () => {
    const handler = vi.fn();
    vClickOutside.mounted(el, makeValue({ handler, excludeRefs: [outside] }));
    dispatchClick(outside);
    dispatchClick(el);
    expect(handler).not.toHaveBeenCalled();

    const other = document.createElement("a");
    document.body.appendChild(other);
    dispatchClick(other);
    document.body.removeChild(other);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  test("updated swaps the listener to the new handler", () => {
    const first = vi.fn();
    const second = vi.fn();
    vClickOutside.mounted(el, makeValue(first));
    vClickOutside.updated(el, makeValue(second));

    dispatchClick(outside);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  test("unmounted removes the listener", () => {
    const handler = vi.fn();
    vClickOutside.mounted(el, makeValue(handler));
    vClickOutside.unmounted(el);
    dispatchClick(outside);
    expect(handler).not.toHaveBeenCalled();
    expect(el.__clickOutsideHandler__).toBeUndefined();
  });

  test("unmounted tolerates a missing handler", () => {
    vClickOutside.unmounted(el);
    vClickOutside.unmounted(document.createElement("div"));
  });
});
