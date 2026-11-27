/**
 * `YdTimePicker` 的键盘游标必须「看得见、听得到、跟得手」。
 *
 * 触发器的 `role="combobox"` 与面板三列的 `role="listbox"` 是一份完整承诺：
 * 方向键在时/分/秒三列间移动、上下键改当前列。但焦点始终停在触发器 `<input>`
 * 上（面板走 Teleport，项是 `div[role=option]` 不可聚焦），于是「当前在哪一列、
 * 改到了哪个值」只能靠两条派生通道表达：
 *
 * 1. `.yd-time-picker__column--active` 修饰类 —— 视觉落点；
 * 2. 触发器上的 `aria-activedescendant` —— 读屏落点。
 *
 * 修复前两者都不存在：CSS 补偿写的是 `:focus-within`（焦点从不进面板 ⇒ 一次都
 * 没命中过），`aria-activedescendant` 压根没绑，实测按完 `ArrowRight` 后
 * `document.activeElement === BODY`、三列 `:focus-within` 全 false。读屏只知道
 * 「对话框开着」，听不出方向键动了哪一列。
 *
 * 另外两条同源缺陷：
 * - **点击列不同步游标** —— 点了分钟列再按 `ArrowUp`，改的仍是小时列
 *   （实测 `10:45:30` → `09:45:30`）；
 * - **`showSeconds` 中途关掉后游标停在 2** —— 第三列已不渲染，上下键落进 `else`
 *   分支改 `selectedSecond`，界面上完全没反应。
 */
import { describe, test, expect, beforeEach, afterEach } from "vite-plus/test";
import { mount, type VueWrapper } from "@vue/test-utils";
import { defineComponent, nextTick, ref } from "vue";
import YdTimePicker from "../src/components/base/time-picker/time-picker.vue";
import { readFileSync } from "node:fs";
import { join } from "node:path";

let wrapper: VueWrapper | null = null;

/** 受控宿主：`modelValue` 不回写时，键盘改值后组件内部状态与 props 会分叉 */
function mountControlled(initial = "10:20:30", showSeconds = true) {
  const Host = defineComponent({
    components: { YdTimePicker },
    setup() {
      const val = ref(initial);
      const seconds = ref(showSeconds);
      return { val, seconds };
    },
    template: `<YdTimePicker v-model="val" :show-seconds="seconds" />`,
  });
  return mount(Host, { attachTo: document.body });
}

function columns() {
  return Array.from(document.body.querySelectorAll<HTMLElement>(".yd-time-picker__column"));
}

function activeColumnIndex() {
  return columns().findIndex((c) => c.classList.contains("yd-time-picker__column--active"));
}

function activedescendant() {
  return document.body
    .querySelector<HTMLInputElement>(".yd-time-picker__input")
    ?.getAttribute("aria-activedescendant");
}

async function openPanel(wrapper: VueWrapper) {
  await wrapper.find("input").trigger("click");
  await nextTick();
  await nextTick();
}

beforeEach(() => {
  document.body.innerHTML = "";
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.innerHTML = "";
});

describe("time-picker 键盘游标可见性与可播报性", () => {
  test("首帧游标落在小时列（有且仅有一列）", async () => {
    wrapper = mountControlled();
    await openPanel(wrapper);
    expect(activeColumnIndex()).toBe(0);
    expect(
      columns().filter((c) => c.classList.contains("yd-time-picker__column--active")),
    ).toHaveLength(1);
  });

  test("ArrowRight / ArrowLeft 移动游标并同步 aria-activedescendant", async () => {
    wrapper = mountControlled();
    await openPanel(wrapper);
    const input = wrapper.find("input");

    expect(activedescendant()).toMatch(/-0-10$/);

    await input.trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    expect(activeColumnIndex()).toBe(1);
    // 值仍是 20，但族别换成了分钟列（列下标 1）
    expect(activedescendant()).toMatch(/-1-20$/);

    await input.trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    expect(activeColumnIndex()).toBe(2);
    expect(activedescendant()).toMatch(/-2-30$/);

    // 右端不越界
    await input.trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    expect(activeColumnIndex()).toBe(2);

    await input.trigger("keydown", { key: "ArrowLeft" });
    await nextTick();
    expect(activeColumnIndex()).toBe(1);
  });

  test("aria-activedescendant 指向的节点真实存在且是该列的选中项", async () => {
    wrapper = mountControlled();
    await openPanel(wrapper);
    const id = activedescendant();
    expect(id).toBeTruthy();
    const target = document.getElementById(id!);
    expect(target, `aria-activedescendant 指向不存在的 id：${id}`).not.toBeNull();
    expect(target!.getAttribute("role")).toBe("option");
    expect(target!.getAttribute("aria-selected")).toBe("true");
    expect(target!.textContent?.trim()).toBe("10");
  });

  test("上下键改值后 aria-activedescendant 跟随新值", async () => {
    wrapper = mountControlled();
    await openPanel(wrapper);
    const input = wrapper.find("input");
    await input.trigger("keydown", { key: "ArrowUp" });
    await nextTick();
    expect(activedescendant()).toMatch(/-0-9$/);
    const target = document.getElementById(activedescendant()!);
    expect(target!.textContent?.trim()).toBe("09");
  });

  test("点击某一列同步游标：点分钟列后 ArrowUp 改的是分钟", async () => {
    wrapper = mountControlled();
    await openPanel(wrapper);
    const minuteItems = columns()[1].querySelectorAll<HTMLElement>(".yd-time-picker__item");
    minuteItems[45].click();
    await nextTick();

    expect(activeColumnIndex()).toBe(1);

    await wrapper.find("input").trigger("keydown", { key: "ArrowUp" });
    await nextTick();
    await nextTick();
    expect((wrapper.vm as unknown as { val: string }).val).toBe("10:44:30");
  });

  test("点击秒列同步游标", async () => {
    wrapper = mountControlled();
    await openPanel(wrapper);
    const secondItems = columns()[2].querySelectorAll<HTMLElement>(".yd-time-picker__item");
    secondItems[15].click();
    await nextTick();
    expect(activeColumnIndex()).toBe(2);

    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await nextTick();
    expect((wrapper.vm as unknown as { val: string }).val).toBe("10:20:16");
  });

  test("showSeconds 关掉后游标回落到分钟列，上下键仍然有效", async () => {
    wrapper = mountControlled("10:20:30", true);
    await openPanel(wrapper);
    const input = wrapper.find("input");
    await input.trigger("keydown", { key: "ArrowRight" });
    await input.trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    expect(activeColumnIndex()).toBe(2);

    (wrapper.vm as unknown as { seconds: boolean }).seconds = false;
    await nextTick();
    await nextTick();

    // 第三列已不渲染 —— 游标必须落在仍在的第二列
    expect(columns()).toHaveLength(2);
    expect(activeColumnIndex()).toBe(1);

    await input.trigger("keydown", { key: "ArrowUp" });
    await nextTick();
    await nextTick();
    expect((wrapper.vm as unknown as { val: string }).val).toBe("10:19");
  });

  test("showSeconds 为 false 时 ArrowRight 停在分钟列（不越界到不存在的秒列）", async () => {
    wrapper = mountControlled("10:20:30", false);
    await openPanel(wrapper);
    const input = wrapper.find("input");
    await input.trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    expect(activeColumnIndex()).toBe(1);
    await input.trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    expect(activeColumnIndex()).toBe(1);
    expect(columns()).toHaveLength(2);
  });

  test("面板关闭时不绑 aria-activedescendant（避免悬空 idref）", async () => {
    wrapper = mountControlled();
    await openPanel(wrapper);
    expect(activedescendant()).toBeTruthy();

    await wrapper.find("input").trigger("keydown", { key: "Escape" });
    await nextTick();
    expect(document.body.querySelector(".yd-time-picker__panel")).toBeNull();
    expect(activedescendant()).toBeNull();
  });

  test("`.yd-time-picker__column--active` 在样式表里有对应规则", () => {
    // 类名写了、规则没写 —— 与「规则写了、类名不存在」一样零效果、零报错，
    // 而 vue-tsc 与全部守卫都不读 CSS 选择器。这条断言把两侧锁在一起。
    const css = readFileSync(
      join(process.cwd(), "src/components/base/time-picker/time-picker.css"),
      "utf8",
    );
    const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(withoutComments).toMatch(/\.yd-time-picker__column--active\s*\{/);
    // 旧的 `:focus-within` 补偿必须已移除：焦点从不进入面板，留着只会误导
    expect(withoutComments).not.toMatch(/:focus-within/);
  });
});
