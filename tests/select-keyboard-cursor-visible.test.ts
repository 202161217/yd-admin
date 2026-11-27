/**
 * YdSelect —— 键盘游标必须有可见样式。
 *
 * `focusedIndex` 驱动 `aria-activedescendant`（读屏会播报），同时给当前行挂
 * `.yd-select__option--focused`。但这个类此前**没有任何 CSS 规则**：
 * 键盘用户按方向键时游标在移动、读屏在播报，屏幕上却完全看不出高亮在哪 ——
 * 只有鼠标 hover 才有 `:hover` 反馈。
 *
 * 同族 `YdDropdown` 的 `--highlighted` 一直有规则（且带 `:not(--disabled)` 守卫），
 * 这里是落单的那一处。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import YdSelect from "../src/components/base/select/select.vue";

const options = ["a", "b", "c"].map((v) => ({ label: `Opt ${v}`, value: v }));

describe("YdSelect – keyboard cursor is visible", () => {
  const wrappers: ReturnType<typeof mount>[] = [];

  afterEach(() => {
    wrappers.splice(0).forEach((w) => w.unmount());
    document.body.innerHTML = "";
  });

  async function openAndMove(key: string) {
    const wrapper = mount(YdSelect, { props: { options }, attachTo: document.body });
    wrappers.push(wrapper);
    const trigger = wrapper.find("[role='combobox']");
    await trigger.trigger("click");
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 50));
    trigger.element.dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    );
    await nextTick();
    return wrapper;
  }

  test("select.css declares the focused rule", () => {
    const css = readFileSync(join(process.cwd(), "src/components/base/select/select.css"), "utf8");
    // 规则必须真的命中 `.yd-select__option--focused`（允许后接 :not / :hover 等）
    expect(css).toMatch(/\.yd-select__option--focused[^,{]*\{/);
  });

  test("the rule excludes disabled rows", () => {
    const css = readFileSync(join(process.cwd(), "src/components/base/select/select.css"), "utf8");
    const block = /\.yd-select__option--focused([^,{]*)\{/.exec(css);
    expect(block).not.toBeNull();
    expect(block![1]).toContain("--disabled");
  });

  test("the cursor uses outline so it can coexist with the selected background", () => {
    const css = readFileSync(join(process.cwd(), "src/components/base/select/select.css"), "utf8");
    const block = /\.yd-select__option--focused([^,{]*)\{([^}]*)\}/.exec(css);
    expect(block).not.toBeNull();
    // outline 与 --active 的 background 不争抢同一属性 —— 两者可同时可见
    expect(block![2]).toContain("outline");
    expect(block![2]).not.toContain("background");
  });

  test("the rule is declared before --active so selection wins", () => {
    const css = readFileSync(join(process.cwd(), "src/components/base/select/select.css"), "utf8");
    const focusedAt = css.indexOf(".yd-select__option--focused");
    const activeAt = css.indexOf(".yd-select__option--active");
    expect(focusedAt).toBeGreaterThan(-1);
    expect(activeAt).toBeGreaterThan(-1);
    expect(focusedAt).toBeLessThan(activeAt);
  });

  test("ArrowDown puts the class on exactly one row", async () => {
    await openAndMove("ArrowDown");
    const rows = Array.from(document.body.querySelectorAll('[role="option"]'));
    const focused = rows.filter((el) => el.className.includes("--focused"));
    expect(focused.length).toBe(1);
    // 且与 aria-activedescendant 指向同一行
    const listbox = document.body.querySelector('[role="listbox"]') as HTMLElement;
    const trigger = document.body.querySelector('[role="combobox"]') as HTMLElement;
    const id =
      trigger.getAttribute("aria-activedescendant") ??
      listbox?.getAttribute("aria-activedescendant");
    if (id) {
      expect(focused[0]!.id).toBe(id);
    }
  });

  test("a disabled row never receives the class", async () => {
    const withDisabled = [
      { label: "A", value: "a" },
      { label: "B", value: "b", disabled: true },
      { label: "C", value: "c" },
    ];
    const wrapper = mount(YdSelect, { props: { options: withDisabled }, attachTo: document.body });
    wrappers.push(wrapper);
    const trigger = wrapper.find("[role='combobox']");
    await trigger.trigger("click");
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 50));

    for (let i = 0; i < 4; i++) {
      trigger.element.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }),
      );
      await nextTick();
      const focused = Array.from(document.body.querySelectorAll('[role="option"]')).filter((el) =>
        el.className.includes("--focused"),
      );
      for (const row of focused) {
        expect(row.className).not.toContain("--disabled");
      }
    }
  });
});
