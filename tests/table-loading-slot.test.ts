/**
 * YdTable 加载态自定义（B11 · `loading` 插槽）测试。
 *
 * 背景：`empty` 插槽早已存在（B10），但 `loading` 态只能靠 `loadingText` 改文案，
 * 放不了自定义内容。本插槽为**纯增量**：不传时默认内容（`YdSpin` + 文案）与历史一致。
 *
 * ⚠️ 顺带钉死既有的**状态优先级**：`skeleton` > `loading` > `empty` > 数据。
 * 加插槽不该改变这条链（否则「传了 loading 插槽就再也看不到骨架屏」）。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

const COLUMNS = [{ key: "name", title: "Name" }];
const DATA = [{ name: "a" }];

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

describe("YdTable loading 插槽（B11）", () => {
  test("不传插槽：仍渲染内置 YdSpin（默认行为不变）", async () => {
    wrapper = mount(YdTable, { props: { columns: COLUMNS, data: DATA, loading: true } });
    await nextTick();
    const overlay = wrapper.findAll(".yd-table__loading");
    expect(overlay.length).toBe(1);
    expect(overlay[0]!.findAll(".yd-spin").length).toBe(1);
    expect(overlay[0]!.text()).toBe("加载中...");
    // 遮罩不吞数据行
    expect(wrapper.findAll("tbody tr").length).toBe(1);
  });

  test("传插槽：自定义内容替换默认 Spin", async () => {
    wrapper = mount(YdTable, {
      props: { columns: COLUMNS, data: DATA, loading: true },
      slots: { loading: '<div class="my-loading">自定义加载</div>' },
    });
    await nextTick();
    const overlay = wrapper.findAll(".yd-table__loading");
    expect(overlay.length).toBe(1);
    const custom = overlay[0]!.findAll(".my-loading");
    expect(custom.length).toBe(1);
    expect(custom[0]!.text()).toBe("自定义加载");
    // 插槽完全替换默认 Spin（overlay 文本只剩插槽内容）
    expect(overlay[0]!.findAll(".yd-spin").length).toBe(0);
    expect(overlay[0]!.text()).toBe("自定义加载");
  });

  test("正对照：loading=false 时遮罩与插槽都不渲染", async () => {
    wrapper = mount(YdTable, {
      props: { columns: COLUMNS, data: DATA, loading: false },
      slots: { loading: '<div class="my-loading">自定义加载</div>' },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-table__loading").length).toBe(0);
    expect(wrapper.findAll(".my-loading").length).toBe(0);
    // 数据行正常渲染
    expect(wrapper.findAll("tbody tr").length).toBe(1);
  });

  test("状态优先级未被破坏：skeleton 开启时 loading 遮罩（含插槽）不渲染", async () => {
    wrapper = mount(YdTable, {
      props: { columns: COLUMNS, data: DATA, loading: true, skeleton: true },
      slots: { loading: '<div class="my-loading">自定义加载</div>' },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-table__skeleton-wrapper").length).toBe(1);
    expect(wrapper.findAll(".yd-table__loading").length).toBe(0);
    expect(wrapper.findAll(".my-loading").length).toBe(0);
  });
});
