/**
 * 浮层关闭后的焦点归还（同族对照：dropdown / date-picker 早有此行为）
 *
 * 气泡里是真实按钮，键盘用户 Tab 进去按 Enter 后气泡被 `v-if` 卸载，
 * 浏览器把 `activeElement` 复位成 `<body>`，后续 Tab 从页首开始。
 */
import { describe, expect, test } from "vite-plus/test";
import { nextTick } from "vue";
import { mount } from "@vue/test-utils";
import YdPopconfirm from "../src/components/feedback/popconfirm/popconfirm.vue";

function bodyPopover() {
  return document.body.querySelector(".yd-popconfirm__popover") as HTMLElement | null;
}

async function open(wrapper: ReturnType<typeof mount>) {
  await wrapper.find(".trg").trigger("click");
  await nextTick();
  await nextTick();
}

function trigger(wrapper: ReturnType<typeof mount>) {
  return wrapper.find(".yd-popconfirm").element as HTMLElement;
}

describe("YdPopconfirm 关闭后焦点归还触发器", () => {
  test("焦点在气泡内按 Escape：回到触发器而非 body", async () => {
    const w = mount(YdPopconfirm, {
      attachTo: document.body,
      props: { title: "确认删除？" },
      slots: { default: "<button class='trg'>删除</button>" },
    });
    await open(w);
    const popup = bodyPopover()!;
    expect(popup).not.toBeNull();

    const cancelBtn = popup.querySelector(".yd-button") as HTMLElement;
    cancelBtn.focus();
    // 正对照：焦点确实在气泡内（否则下面的断言等于没验证任何东西）
    expect(document.activeElement).toBe(cancelBtn);

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await nextTick();
    await nextTick();

    expect(bodyPopover()).toBeNull();
    expect(document.activeElement).toBe(trigger(w));
    expect(document.activeElement).not.toBe(document.body);
    w.unmount();
  });

  test("点击气泡内的取消按钮：焦点回到触发器", async () => {
    const w = mount(YdPopconfirm, {
      attachTo: document.body,
      props: { title: "确认删除？" },
      slots: { default: "<button class='trg'>删除</button>" },
    });
    await open(w);
    const cancelBtn = bodyPopover()!.querySelector(".yd-button") as HTMLElement;
    cancelBtn.focus();
    expect(document.activeElement).toBe(cancelBtn);

    cancelBtn.click();
    await nextTick();
    await nextTick();

    expect(bodyPopover()).toBeNull();
    expect(document.activeElement).toBe(trigger(w));
    w.unmount();
  });

  test("反向下限：焦点不在气泡内（点击页面别处关闭）时不抢焦点", async () => {
    const w = mount(YdPopconfirm, {
      attachTo: document.body,
      props: { title: "确认删除？" },
      slots: { default: "<button class='trg'>删除</button>" },
    });
    await open(w);
    expect(bodyPopover()).not.toBeNull();

    const outside = document.createElement("button");
    document.body.appendChild(outside);
    outside.focus();
    expect(document.activeElement).toBe(outside);

    document.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await nextTick();
    await nextTick();

    expect(bodyPopover()).toBeNull();
    // 关键：关闭不能把用户刚点到的元素抢走
    expect(document.activeElement).toBe(outside);
    outside.remove();
    w.unmount();
  });
});
