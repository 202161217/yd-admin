/**
 * YdModal 必须始终有可访问名称。
 *
 * `role="dialog"` + `aria-modal="true"` 对读屏是「这是模态对话框，名称是 X」的
 * 承诺；名称为空时读屏只念「对话框」，用户无法判断弹的是哪一个（尤其同时存在
 * 多个 Modal 时）。原先只用 `aria-labelledby` 指向 `<h3>`，但 `title` 默认是
 * 空串 —— IDREF 能解析到元素、`textContent` 却是空的，属「指向了但等于没说」；
 * `showHeader=false` 时更连 IDREF 都不挂。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdModal from "../src/components/feedback/modal/modal.vue";

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

function mountModal(props: Record<string, unknown>) {
  wrapper = mount(YdModal, { props: { modelValue: true, ...props }, attachTo: document.body });
  return wrapper;
}

function dialog(): HTMLElement {
  const el = document.body.querySelector<HTMLElement>('[role="dialog"]');
  expect(el, "dialog must render").not.toBeNull();
  return el!;
}

describe("YdModal accessible name", () => {
  test("a titled modal points aria-labelledby at a non-empty title", async () => {
    mountModal({ title: "删除确认" });
    await nextTick();
    const d = dialog();
    const labelledBy = d.getAttribute("aria-labelledby");
    expect(labelledBy).toBeTruthy();
    expect(d.getAttribute("aria-label")).toBeNull();
    const titleEl = document.getElementById(labelledBy!);
    expect(titleEl, "aria-labelledby must resolve").not.toBeNull();
    expect(titleEl!.textContent).toBe("删除确认");
  });

  test("an untitled modal falls back to a localized name instead of an empty IDREF", async () => {
    mountModal({});
    await nextTick();
    const d = dialog();
    // 空标题时不得把 aria-labelledby 指向空的 h3 —— 那是「有引用、无名称」
    expect(d.getAttribute("aria-labelledby")).toBeNull();
    expect(d.getAttribute("aria-label")).toBeTruthy();
  });

  test("hiding the header still leaves an accessible name (consumer title wins)", async () => {
    mountModal({ showHeader: false, title: "无头对话框" });
    await nextTick();
    const d = dialog();
    expect(d.querySelectorAll("h3").length).toBe(0);
    expect(d.getAttribute("aria-labelledby")).toBeNull();
    expect(d.getAttribute("aria-label")).toBe("无头对话框");
  });

  test("hiding the header without a title still leaves the localized fallback", async () => {
    mountModal({ showHeader: false });
    await nextTick();
    const d = dialog();
    expect(d.getAttribute("aria-label")).toBeTruthy();
  });
});
