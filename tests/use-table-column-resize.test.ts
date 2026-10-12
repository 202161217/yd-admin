/**
 * useTableColumnResize 测试 — 拖拽调宽、document 监听清理、列拖拽重排与宽度解析。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { useTableColumnResize } from "../src/composables/use-table-column-resize";
import type { Column } from "../src/components/data-display/table/types";

const COLS: Column[] = [
  { title: "A", key: "a", width: 100 },
  { title: "B", key: "b", draggable: true },
  { title: "C", key: "c" },
];

function setup(cols: Column[] = COLS) {
  const emit = vi.fn();
  const slot = {} as Record<string, unknown>;
  const Comp = defineComponent({
    setup() {
      const api = useTableColumnResize(() => cols, emit as never);
      slot.api = api;
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  return { wrapper, api: slot.api as ReturnType<typeof useTableColumnResize>, emit };
}

function mouse(type: string, clientX: number): MouseEvent {
  return new MouseEvent(type, { clientX, cancelable: true });
}

afterEach(() => {
  document.onmousemove = null;
  document.onmouseup = null;
});

describe("useTableColumnResize — width resize", () => {
  test("startResize records the origin and registers document listeners", () => {
    const { api } = setup();
    api.startResize(mouse("mousedown", 100), "a");
    document.dispatchEvent(mouse("mousemove", 140));
    // 覆盖记录 = 拖拽起点时的**声明宽度** + 拖拽后宽度
    expect(api.columnWidths.value.a).toEqual({ from: 100, to: "140px" });
    document.dispatchEvent(mouse("mouseup", 140));
  });

  test("width delta accumulates and clamps at 50px minimum", () => {
    const { api } = setup();
    api.startResize(mouse("mousedown", 100), "b");
    document.dispatchEvent(mouse("mousemove", 130));
    document.dispatchEvent(mouse("mousemove", 160)); // 每次移动后起点重置为当前 clientX
    expect(api.columnWidths.value.b).toEqual({ from: undefined, to: "160px" });
    document.dispatchEvent(mouse("mousemove", 10));
    expect(api.columnWidths.value.b).toEqual({ from: undefined, to: "50px" });
    document.dispatchEvent(mouse("mouseup", 10));
  });

  test("值未变时不重写覆盖表（避免空转重算）", () => {
    const { api } = setup();
    api.startResize(mouse("mousedown", 100), "a");
    document.dispatchEvent(mouse("mousemove", 140));
    const first = api.columnWidths.value.a;
    expect(first).toEqual({ from: 100, to: "140px" });
    // 同一位置再发一次：取整后仍是 140px → 不写入新对象
    document.dispatchEvent(mouse("mousemove", 140));
    expect(api.columnWidths.value.a).toBe(first);
    // 真正移动时才写入
    document.dispatchEvent(mouse("mousemove", 145));
    expect(api.columnWidths.value.a).toEqual({ from: 100, to: "145px" });
    document.dispatchEvent(mouse("mouseup", 145));
  });

  test("拖拽被 maxWidth 钳制（可解析为像素时）", () => {
    const { api } = setup([{ title: "A", key: "a", width: 100, maxWidth: 150 }]);
    api.startResize(mouse("mousedown", 0), "a");
    document.dispatchEvent(mouse("mousemove", 500)); // 想拉到 600px
    expect(api.columnWidths.value.a).toEqual({ from: 100, to: "150px" });
    document.dispatchEvent(mouse("mouseup", 500));
  });

  test("maxWidth 为百分比时不参与钳制（表达不出像素上限，交给 CSS）", () => {
    const { api } = setup([{ title: "A", key: "a", width: 100, maxWidth: "50%" }]);
    api.startResize(mouse("mousedown", 0), "a");
    document.dispatchEvent(mouse("mousemove", 400));
    expect(api.columnWidths.value.a).toEqual({ from: 100, to: "500px" });
    document.dispatchEvent(mouse("mouseup", 400));
  });

  test("mouseup emits column-resize and detaches listeners", () => {
    const { api, emit } = setup();
    api.startResize(mouse("mousedown", 0), "c");
    document.dispatchEvent(mouse("mousemove", 80));
    document.dispatchEvent(mouse("mouseup", 80));
    expect(emit).toHaveBeenCalledWith("column-resize", "c", "180px");
    const calls = emit.mock.calls.length;
    document.dispatchEvent(mouse("mousemove", 200));
    expect(emit.mock.calls.length).toBe(calls);
  });

  test("cleanupResizeListeners clears pending resize state", () => {
    const { api, emit } = setup();
    api.startResize(mouse("mousedown", 0), "a");
    document.dispatchEvent(mouse("mousemove", 30));
    api.cleanupResizeListeners();
    document.dispatchEvent(mouse("mouseup", 30));
    expect(emit).not.toHaveBeenCalled();
  });

  test("unmount cleans up resize listeners", () => {
    const { wrapper, api } = setup();
    api.startResize(mouse("mousedown", 0), "a");
    wrapper.unmount();
    expect(() => document.dispatchEvent(mouse("mousemove", 50))).not.toThrow();
  });

  test("getColumnWidth 返回有效宽度：覆盖优先 → 声明值 → undefined", () => {
    const { api } = setup();
    expect(api.getColumnWidth({ title: "A", key: "a", width: 100 })).toBe(100);
    expect(api.getColumnWidth({ title: "B", key: "b", width: "80px" })).toBe("80px");
    // 未声明宽度 → undefined（保持「不设置宽度、交给浏览器 auto」的语义，不是 "100px"）
    expect(api.getColumnWidth({ title: "C", key: "c" })).toBeUndefined();
    api.columnWidths.value.a = { from: 100, to: "200px" };
    expect(api.getColumnWidth({ title: "A", key: "a", width: 100 })).toBe("200px");
  });

  test("外部改声明宽度 → 覆盖失效（陈旧拖拽值不再盖住新声明值）", () => {
    const { api } = setup();
    api.columnWidths.value.a = { from: 100, to: "200px" };
    // 声明值仍等于拖拽起点 → 覆盖生效
    expect(api.getColumnWidth({ title: "A", key: "a", width: 100 })).toBe("200px");
    // 外部把声明值改掉 → 视为外部接管，覆盖失效
    expect(api.getColumnWidth({ title: "A", key: "a", width: 300 })).toBe(300);
  });

  test("父组件按 column-resize 回写宽度 → 渲染值保持不变", () => {
    const { api } = setup();
    api.columnWidths.value.a = { from: 100, to: "200px" };
    // 回写值 = 拖拽结果本身：覆盖虽失效，渲染值仍是 200px（无跳变）
    expect(api.getColumnWidth({ title: "A", key: "a", width: "200px" })).toBe("200px");
  });

  test("同义宽度比较：100 / '100' / '100px' / ' 100PX ' 均视为同义", () => {
    const { api } = setup();
    api.columnWidths.value.a = { from: 100, to: "200px" };
    expect(api.getColumnWidth({ title: "A", key: "a", width: "100px" })).toBe("200px");
    expect(api.getColumnWidth({ title: "A", key: "a", width: "100" })).toBe("200px");
    expect(api.getColumnWidth({ title: "A", key: "a", width: " 100PX " })).toBe("200px");
    // 负对照：百分比与像素不同义 → 覆盖失效
    api.columnWidths.value.p = { from: 100, to: "200px" };
    expect(api.getColumnWidth({ title: "P", key: "p", width: "50%" })).toBe("50%");
  });

  test("百分比宽度的拖拽起点不再把百分比当成同数字的 px（O4 同类）", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const { api } = setup([{ title: "P", key: "p", width: "50%" }]);
      api.startResize(mouse("mousedown", 0), "p");
      document.dispatchEvent(mouse("mousemove", 0));
      // 旧行为：起点 50（把 "50%" 当 50px）→ "50px"；新行为：不可解析 → 回落 100px
      expect(api.columnWidths.value.p).toEqual({ from: "50%", to: "100px" });
      document.dispatchEvent(mouse("mouseup", 0));
    } finally {
      warn.mockRestore();
    }
  });
});

describe("useTableColumnResize — column drag/drop", () => {
  test("handleColumnDragStart only starts for draggable columns", () => {
    const { api } = setup();
    api.handleColumnDragStart(0);
    expect(api.draggedColumnIndex.value).toBeNull();
    api.handleColumnDragStart(1);
    expect(api.draggedColumnIndex.value).toBe(1);
  });

  test("handleColumnDragOver tracks the hovered column when dragging", () => {
    const { api } = setup();
    api.handleColumnDragStart(1);
    api.handleColumnDragOver(2);
    expect(api.draggedOverColumnIndex.value).toBe(2);
    api.handleColumnDragOver(1);
    expect(api.draggedOverColumnIndex.value).toBe(2);
  });

  test("dragOver without an active drag is ignored", () => {
    const { api } = setup();
    api.handleColumnDragOver(2);
    expect(api.draggedOverColumnIndex.value).toBeNull();
  });

  test("handleColumnDragLeave clears the hover target", () => {
    const { api } = setup();
    api.handleColumnDragStart(1);
    api.handleColumnDragOver(2);
    api.handleColumnDragLeave();
    expect(api.draggedOverColumnIndex.value).toBeNull();
  });

  test("handleColumnDrop emits reorder and resets state", () => {
    const { api, emit } = setup();
    api.handleColumnDragStart(1);
    api.handleColumnDrop(2);
    expect(emit).toHaveBeenCalledWith("column-reorder", 1, 2);
    expect(api.draggedColumnIndex.value).toBeNull();
    expect(api.draggedOverColumnIndex.value).toBeNull();
  });

  test("drop onto the same index does not emit", () => {
    const { api, emit } = setup();
    api.handleColumnDragStart(1);
    api.handleColumnDrop(1);
    expect(emit).not.toHaveBeenCalled();
  });

  test("handleColumnDragEnd resets drag state", () => {
    const { api } = setup();
    api.handleColumnDragStart(1);
    api.handleColumnDragOver(2);
    api.handleColumnDragEnd();
    expect(api.draggedColumnIndex.value).toBeNull();
    expect(api.draggedOverColumnIndex.value).toBeNull();
  });
});
