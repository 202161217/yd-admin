/**
 * isClickOutside 测试 — 目标/排除元素判定与空值守卫。
 */
import { describe, test, expect } from "vite-plus/test";
import { isClickOutside } from "../src/utils/click-outside";

function clickOn(element: HTMLElement): MouseEvent {
  const event = new MouseEvent("click", { bubbles: true });
  element.dispatchEvent(event);
  return event;
}

describe("isClickOutside", () => {
  test("returns false when click is inside the target", () => {
    const target = document.createElement("div");
    const inner = document.createElement("span");
    target.appendChild(inner);
    expect(isClickOutside(clickOn(inner), target)).toBe(false);
  });

  test("returns true when click is outside the target", () => {
    const target = document.createElement("div");
    const outside = document.createElement("span");
    expect(isClickOutside(clickOn(outside), target)).toBe(true);
  });

  test("returns false when click is inside an exclude element", () => {
    const target = document.createElement("div");
    const menu = document.createElement("div");
    const inner = document.createElement("span");
    menu.appendChild(inner);
    expect(isClickOutside(clickOn(inner), target, [menu])).toBe(false);
  });

  test("returns true when click is outside both target and excludes", () => {
    const target = document.createElement("div");
    const menu = document.createElement("div");
    const outside = document.createElement("span");
    expect(isClickOutside(clickOn(outside), target, [menu])).toBe(true);
  });

  test("returns false when event has no target", () => {
    const target = document.createElement("div");
    const event = new MouseEvent("click");
    expect(isClickOutside(event, target)).toBe(false);
  });

  test("returns false when target is missing", () => {
    const outside = document.createElement("span");
    expect(isClickOutside(clickOn(outside), null)).toBe(false);
  });

  test("returns false when clicking directly on the target element itself", () => {
    const target = document.createElement("div");
    expect(isClickOutside(clickOn(target), target)).toBe(false);
  });
});
