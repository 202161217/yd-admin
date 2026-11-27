/**
 * YdTable 列自定义面板（第九十四轮）
 *
 * 背景：`CustomConfig.enabled` / `CustomConfig.showToolbarButton` /
 * `ToolbarConfig.custom` 三个公开配置项长期只有声明与文档、**没有任何实现**。
 * `cols.toggle()` / `defaultHidden` / localStorage 持久化全都在位，唯独没有
 * 进入的 UI 入口 —— 消费者按文档同时打开三者，工具栏里什么都没有。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdTable from "../src/components/data-display/table/table.vue";
import type { Column } from "../src/components/data-display/table/types";

const columns: Column[] = [
  { key: "name", title: "姓名" },
  { key: "age", title: "年龄" },
  { key: "city", title: "城市" },
];

function mountTable(props: Record<string, unknown> = {}) {
  return mount(YdTable, {
    props: {
      columns,
      data: [{ name: "张三", age: 30, city: "北京" }],
      ...props,
    },
    attachTo: document.body,
  });
}

/** 工具栏里「列」按钮（`aria-label` 唯一识别，图标按钮没有文本） */
function columnButtons() {
  return Array.from(document.querySelectorAll<HTMLButtonElement>('button[aria-label="列"]'));
}

function panel() {
  return document.querySelector<HTMLElement>(".yd-table__column-toggle-panel");
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdTable — 列自定义面板", () => {
  test("未开启 customConfig.enabled 时不渲染「列」按钮", () => {
    mountTable({ customConfig: { storageKey: "no-enabled" }, toolbarConfig: { custom: true } });
    expect(columnButtons()).toHaveLength(0);
  });

  test("开启 enabled 后「列」按钮出现，点击展开面板", async () => {
    const wrapper = mountTable({
      customConfig: { enabled: true, storageKey: "panel-basic" },
      toolbarConfig: { custom: true },
    });
    expect(columnButtons()).toHaveLength(1);
    expect(panel()).toBeNull();

    await columnButtons()[0]!.click();
    await wrapper.vm.$nextTick();

    expect(panel()).not.toBeNull();
    const labels = Array.from(document.querySelectorAll(".yd-table__column-toggle-item")).map(
      (el) => el.textContent?.trim(),
    );
    expect(labels).toEqual(["姓名", "年龄", "城市"]);
    wrapper.unmount();
  });

  test("取消勾选一列后表头列数减少（可见性真的生效）", async () => {
    const wrapper = mountTable({
      customConfig: { enabled: true, storageKey: "panel-hide" },
      toolbarConfig: { custom: true },
    });
    await columnButtons()[0]!.click();
    await wrapper.vm.$nextTick();

    expect(document.querySelectorAll("thead th").length).toBe(3);

    const checkboxes = Array.from(
      document.querySelectorAll<HTMLInputElement>(".yd-table__column-toggle-item input"),
    );
    checkboxes[1]!.checked = false;
    checkboxes[1]!.dispatchEvent(new Event("change"));
    await wrapper.vm.$nextTick();

    expect(document.querySelectorAll("thead th").length).toBe(2);
    wrapper.unmount();
  });

  test("最后一列的勾选框被禁用（不允许零可见列）", async () => {
    const wrapper = mountTable({
      customConfig: { enabled: true, storageKey: "panel-last", defaultHidden: ["age", "city"] },
      toolbarConfig: { custom: true },
    });
    await columnButtons()[0]!.click();
    await wrapper.vm.$nextTick();

    const checkboxes = Array.from(
      document.querySelectorAll<HTMLInputElement>(".yd-table__column-toggle-item input"),
    );
    const visible = checkboxes.filter((cb) => cb.checked);
    expect(visible).toHaveLength(1);
    // 唯一可见列 => 禁用，勾不掉的最后一列
    expect(visible[0]!.disabled).toBe(true);
    // 隐藏的两列仍可重新勾上
    expect(checkboxes.filter((cb) => !cb.checked).every((cb) => !cb.disabled)).toBe(true);
    wrapper.unmount();
  });

  test("showToolbarButton=false 时不渲染「列」按钮（负向对照）", () => {
    mountTable({
      customConfig: { enabled: true, storageKey: "panel-off", showToolbarButton: false },
      toolbarConfig: { custom: true },
    });
    expect(columnButtons()).toHaveLength(0);
  });

  test("点击面板外部关闭面板", async () => {
    const wrapper = mountTable({
      customConfig: { enabled: true, storageKey: "panel-outside" },
      toolbarConfig: { custom: true },
    });
    await columnButtons()[0]!.click();
    await wrapper.vm.$nextTick();
    expect(panel()).not.toBeNull();

    document.body.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await wrapper.vm.$nextTick();
    expect(panel()).toBeNull();
    wrapper.unmount();
  });
});

describe("YdTable — 列自定义面板的 ARIA 接线（第二百七十六轮）", () => {
  test("展开后：触发器 aria-haspopup=dialog、aria-controls 解析到真实面板；面板 role=dialog 且有可访问名", async () => {
    const wrapper = mountTable({
      customConfig: { enabled: true, storageKey: "panel-aria-open" },
      toolbarConfig: { custom: true },
    });
    const trigger = columnButtons()[0]!;
    // 关闭态：不携带 aria-controls（悬空 idref）
    expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
    expect(trigger.getAttribute("aria-controls")).toBeNull();

    await trigger.click();
    await wrapper.vm.$nextTick();

    const opened = panel();
    expect(opened).not.toBeNull();
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const controls = trigger.getAttribute("aria-controls");
    expect(controls).toBeTruthy();
    // aria-controls 必须命中真实存在的节点（IDREF 可解析），且就是面板本身
    expect(document.getElementById(controls!)).toBe(opened);
    expect(opened!.getAttribute("role")).toBe("dialog");
    expect(opened!.getAttribute("aria-label")).toBeTruthy();
    wrapper.unmount();
  });

  test("关闭后：aria-controls 撤销（不悬挂指向已卸载面板的 idref）", async () => {
    const wrapper = mountTable({
      customConfig: { enabled: true, storageKey: "panel-aria-close" },
      toolbarConfig: { custom: true },
    });
    const trigger = columnButtons()[0]!;
    await trigger.click();
    await wrapper.vm.$nextTick();
    expect(panel()).not.toBeNull();
    expect(trigger.getAttribute("aria-controls")).toBeTruthy();

    document.body.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await wrapper.vm.$nextTick();
    expect(panel()).toBeNull();
    expect(trigger.getAttribute("aria-controls")).toBeNull();
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    wrapper.unmount();
  });
});
