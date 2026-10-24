/**
 * YdPopconfirm 测试（T2.1 盲区补齐：此前仅 1 处顺带引用）
 * click 触发 → body 上的确认气泡；confirm/cancel 事件 + 关闭；文案与图标配置。
 */
import { describe, expect, test } from "vite-plus/test";
import { nextTick } from "vue";
import { mount } from "@vue/test-utils";
import YdPopconfirm from "../src/components/feedback/popconfirm/popconfirm.vue";

async function open(wrapper: ReturnType<typeof mount>) {
  await wrapper.trigger("click");
  await nextTick();
  await nextTick();
}

function bodyPopover() {
  return document.body.querySelector(".yd-popconfirm__popover");
}

describe("YdPopconfirm", () => {
  test("click 触发后在 body 上渲染 role=dialog 气泡并显示标题", async () => {
    const w = mount(YdPopconfirm, {
      attachTo: document.body,
      props: { title: "确认删除？" },
      slots: { default: "<button>删除</button>" },
    });
    expect(bodyPopover()).toBeNull();
    await open(w);
    const popup = bodyPopover();
    expect(popup).not.toBeNull();
    expect(popup!.getAttribute("role")).toBe("dialog");
    expect(popup!.textContent).toContain("确认删除？");
    w.unmount();
  });

  test("点击确认按钮：emit confirm 并关闭气泡", async () => {
    const w = mount(YdPopconfirm, {
      attachTo: document.body,
      props: { title: "确认？" },
      slots: { default: "go" },
    });
    await open(w);
    const buttons = bodyPopover()!.querySelectorAll("button");
    await buttons[1]!.click();
    await nextTick();
    expect(w.emitted("confirm")).toHaveLength(1);
    expect(w.emitted("cancel")).toBeUndefined();
    expect(bodyPopover()).toBeNull();
    w.unmount();
  });

  test("点击取消按钮：emit cancel 并关闭气泡", async () => {
    const w = mount(YdPopconfirm, {
      attachTo: document.body,
      props: { title: "确认？" },
      slots: { default: "go" },
    });
    await open(w);
    const buttons = bodyPopover()!.querySelectorAll("button");
    await buttons[0]!.click();
    await nextTick();
    expect(w.emitted("cancel")).toHaveLength(1);
    expect(w.emitted("confirm")).toBeUndefined();
    expect(bodyPopover()).toBeNull();
    w.unmount();
  });

  test("自定义确认/取消文案生效", async () => {
    const w = mount(YdPopconfirm, {
      attachTo: document.body,
      props: { title: "确认？", confirmText: "好的", cancelText: "再想想" },
      slots: { default: "go" },
    });
    await open(w);
    const text = bodyPopover()!.textContent!;
    expect(text).toContain("好的");
    expect(text).toContain("再想想");
    w.unmount();
  });

  test("hideIcon 隐藏问号图标", async () => {
    const w = mount(YdPopconfirm, {
      attachTo: document.body,
      props: { title: "确认？", hideIcon: true },
      slots: { default: "go" },
    });
    await open(w);
    expect(bodyPopover()!.querySelector(".yd-popconfirm__icon")).toBeNull();
    w.unmount();
  });

  test("Enter 键盘触发打开", async () => {
    const w = mount(YdPopconfirm, {
      attachTo: document.body,
      props: { title: "键盘可达？" },
      slots: { default: "go" },
    });
    await w.trigger("keydown.enter");
    await nextTick();
    await nextTick();
    expect(bodyPopover()).not.toBeNull();
    w.unmount();
  });
});
