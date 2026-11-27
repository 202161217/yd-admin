/**
 * 点击浮层内部不应被判定为「点击外部」（第一百六十四轮）。
 *
 * `handleClickOutside` 只判 `triggerRef.contains(target)` —— 它假设「不在触发器里
 * 就是外部」。面板被 `Teleport` 到 `body`，因此**面板内部的每一次点击都要靠
 * `@click.stop` 拦住**，否则会冒到 document 被当成外部点击。
 *
 * 真机实测（`date-picker` / `date-range-picker` / `time-picker` 三个面板左上角
 * 4px 的空白处）：前两个有 `@click.stop`、点后仍开；`time-picker` 缺这一行，
 * 点后**立即关闭** —— 用户想滚到某个小时，手一碰列间距面板就没了。
 *
 * 判据落在「面板打开 → 点面板自身 → 是否仍打开」这条链上，与 `@click.stop`
 * 的具体写法解耦（`@mousedown.stop` 或 stopPropagation 都算正确实现）。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount, type VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTimePicker from "../src/components/base/time-picker/time-picker.vue";
import YdDatePicker from "../src/components/base/date-picker/date-picker.vue";
import YdDateRangePicker from "../src/components/base/date-picker/date-range-picker.vue";

let wrapper: VueWrapper | null = null;

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.replaceChildren();
});

async function openAndGetPanel(
  comp: Parameters<typeof mount>[0],
  props: Record<string, unknown>,
  inputSelector: string,
  panelSelector: string,
): Promise<HTMLElement | null> {
  wrapper = mount(comp, { props, attachTo: document.body });
  await wrapper.find(inputSelector).trigger("click");
  await nextTick();
  await nextTick();
  return document.body.querySelector<HTMLElement>(panelSelector);
}

/**
 * 模拟「点击面板内部」：派发到面板根元素上，并让事件**真的冒泡到 document**
 * —— 这正是 `@click.stop` 要阻断的路径。不能只断言「面板节点收到 click」，
 * 那样无论有没有 stop 都会通过（假绿）。
 */
async function clickPanelAndCheckOpen(panel: HTMLElement, panelSelector: string): Promise<boolean> {
  panel.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  await nextTick();
  await nextTick();
  return !!document.body.querySelector(panelSelector);
}

describe("点击浮层内部不关闭面板", () => {
  test("time-picker：点击面板内部仍保持打开", async () => {
    const panel = await openAndGetPanel(
      YdTimePicker,
      { modelValue: "12:30:00" },
      "input",
      ".yd-time-picker__panel",
    );
    expect(panel, "面板应已打开").not.toBeNull();
    const stillOpen = await clickPanelAndCheckOpen(panel!, ".yd-time-picker__panel");
    expect(stillOpen, "点击面板内部后不应关闭").toBe(true);
  });

  test("正向对照：time-picker 点击面板外部仍会关闭", async () => {
    const panel = await openAndGetPanel(
      YdTimePicker,
      { modelValue: "12:30:00" },
      "input",
      ".yd-time-picker__panel",
    );
    expect(panel).not.toBeNull();
    // 外部点击：派发到 body 下的一个无关节点
    const outside = document.createElement("div");
    document.body.appendChild(outside);
    outside.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    await nextTick();
    await nextTick();
    expect(document.body.querySelector(".yd-time-picker__panel"), "点击外部应关闭").toBeNull();
  });

  test("date-picker：点击面板内部仍保持打开（既有正确实现）", async () => {
    const panel = await openAndGetPanel(
      YdDatePicker,
      { modelValue: "" },
      "input",
      ".yd-date-picker__panel",
    );
    expect(panel, "面板应已打开").not.toBeNull();
    const stillOpen = await clickPanelAndCheckOpen(panel!, ".yd-date-picker__panel");
    expect(stillOpen).toBe(true);
  });

  test("date-range-picker：点击面板内部仍保持打开（既有正确实现）", async () => {
    const panel = await openAndGetPanel(
      YdDateRangePicker,
      { modelValue: [] },
      "input",
      ".yd-date-range__panel",
    );
    expect(panel, "面板应已打开").not.toBeNull();
    const stillOpen = await clickPanelAndCheckOpen(panel!, ".yd-date-range__panel");
    expect(stillOpen).toBe(true);
  });
});
