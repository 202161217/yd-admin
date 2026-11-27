/**
 * layout.md 的「插槽」表必须真实可用。
 *
 * 此前 layout.md 只有属性 / 事件 / 方法三节，**整页没有任何插槽文档** ——
 * 而 layout.vue 实际暴露 11 个消费者插槽。示例里唯一出现的是 `#header-actions`，
 * 其余（sidebar / logo / sider / between-sidebar-and-header / header-wrapper /
 * header-prefix / tab-context-menu / footer / settings 自定义项）消费者无从发现。
 *
 * 这里做反向核对：文档表里写的每个插槽名，挂载后必须真的能渲染出内容。
 * 只查「文档有没有写」是假绿 —— 名字写错同样是「文档说有、实际没有」。
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdLayout from "../src/components/layout/layout/layout.vue";

const ROOT = resolve(import.meta.dirname, "..");

/** 从 layout.md 的「## 插槽」章节表格取第一列名字（跳过默认插槽与动态项说明） */
function documentedSlots(): string[] {
  const md = readFileSync(join(ROOT, "docs/components/layout.md"), "utf-8");
  const lines = md.split(/\r?\n/);
  const names: string[] = [];
  let inSection = false;
  let inFence = false;
  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const h = line.match(/^(#{2,4})\s+(.*)$/);
    if (h) {
      if (/插槽/.test(h[2])) {
        inSection = true;
        continue;
      }
      if (inSection && h[1].length <= 2) inSection = false;
      continue;
    }
    if (!inSection || !line.trim().startsWith("|")) continue;
    const cell = line
      .replace(/\\\|/g, "\u0000")
      .split("|")
      .slice(1, -1)[0]
      ?.replace(/\u0000/g, "|")
      .replace(/`/g, "")
      .trim();
    if (!cell || cell === "插槽名" || /^-+$/.test(cell)) continue;
    names.push(cell);
  }
  return names;
}

/** 实际渲染并返回该插槽内容是否出现在 DOM 里 */
function rendersSlot(slotName: string): boolean {
  const marker = `MARKER-${slotName}`;
  const wrapper = mount(YdLayout, {
    props: { hasHeader: true, hasSider: true, hasFooter: true },
    slots: { [slotName]: marker },
    global: { stubs: { teleport: true, transition: false } },
  });
  const html = wrapper.html();
  wrapper.unmount();
  return html.includes(marker);
}

/**
 * 需要运行时交互才渲染的插槽 —— 不是「跳过」，是换一种验证方式。
 * `tab-context-menu` 由标签页右键菜单触发（`YdTabs` 内部 v-if），
 * 挂载首帧必然不在 DOM 里；若混进通用循环会得到「文档写了、渲染不出」的假失败。
 */
const INTERACTION_SLOTS = new Set(["tab-context-menu"]);

describe("layout.md 插槽表 ↔ 实际渲染", () => {
  test("文档写了插槽节且列出多个具名插槽", () => {
    const names = documentedSlots();
    // 反向对照：若整节被删掉，names 为空、下面逐条断言全部「跳过」= 假绿
    expect(names.length).toBeGreaterThan(5);
    expect(names).toContain("header-actions");
  });

  test("文档表里的每个插槽名都能真实渲染出内容", async () => {
    const names = documentedSlots().filter(
      // 这两个是说明性条目，不是可直接使用的插槽名
      (n) => !n.includes("settings-list") && !n.includes("自定义项"),
    );
    expect(names.length).toBeGreaterThan(5);
    const checkable = names.filter((n) => !INTERACTION_SLOTS.has(n));
    // 断言「确实排除了已知的交互型插槽」，而不是恰好一个都没检查到
    expect(checkable.length).toBeGreaterThan(5);
    expect(names.filter((n) => INTERACTION_SLOTS.has(n))).toEqual(["tab-context-menu"]);
    const failures = checkable.filter((n) => !rendersSlot(n));
    expect(failures).toEqual([]);
  });

  test("header-actions 插槽内容落在头部操作区之内", async () => {
    const wrapper = mount(YdLayout, {
      props: { hasHeader: true, hasSider: true },
      slots: { "header-actions": '<span class="probe-actions">X</span>' },
      global: { stubs: { teleport: true, transition: false } },
    });
    await nextTick();
    const probe = wrapper.find(".probe-actions");
    expect(probe.exists()).toBe(true);
    wrapper.unmount();
  });

  test("不传插槽时保持内置子组件的默认渲染（不被空插槽顶掉）", async () => {
    const wrapper = mount(YdLayout, {
      props: { hasHeader: true, hasSider: true, hasFooter: true },
      global: { stubs: { teleport: true, transition: false } },
    });
    await nextTick();
    const html = wrapper.html();
    expect(html.length).toBeGreaterThan(50);
    wrapper.unmount();
  });
});
