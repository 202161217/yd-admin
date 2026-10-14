/**
 * 2026-10-14 综合审计复现用例（REPRO）。
 *
 * 对应 `docs/reviews/CODE_REVIEW_2026-10-14.md` 的两条 P0。
 * 这两条用例**现在是红的**；修复后必须转绿，并转为正式的回归断言
 * （本仓无 CI，本地 `pnpm test` 是唯一门禁 —— 先复现、再修复、后转正）。
 *
 * P0-1：remote/proxy 模式 `remoteTotal` 快照化 → total/totalPages 冻结
 * P0-2：`#expand` 插槽链路断裂 → 非虚拟（默认）模式展开行内容不渲染
 */
import { describe, test, expect, afterEach, beforeAll } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";
import zhCN from "../src/locales/langs/zh-CN.json";
import { getI18nInstance } from "../src/locales";

beforeAll(() => {
  const i18n = getI18nInstance();
  if (i18n) {
    i18n.global.setLocaleMessage("zh-CN", zhCN);
  }
});

const columns = [
  { key: "name", title: "Name" },
  { key: "age", title: "Age" },
];
const data = [
  { name: "Alice", age: 25 },
  { name: "Bob", age: 30 },
];

describe("audit repro — P0-1 remote total snapshot", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("远程模式下 props.total 变化后分页总数应同步更新", async () => {
    wrapper = mount(YdTable, {
      props: { columns, data, remote: true, pagination: true, total: 10, pageSize: 5 },
    });
    expect(wrapper.text()).toContain("共 10 条");

    await wrapper.setProps({ total: 100 });
    await nextTick();
    // 远程请求返回新 total 后，分页器必须立刻反映
    expect(wrapper.text()).toContain("共 100 条");
  });
});

describe("audit repro — P0-2 expand row content", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("非虚拟（默认）模式下点击展开图标后应渲染 #expand 插槽内容", async () => {
    wrapper = mount(YdTable, {
      props: { columns, data, expandable: true },
      slots: {
        expand: `<div class="expand-content">ROW-DETAIL</div>`,
      },
    });

    // 前置自证：展开图标存在（否则后面的断言是空过）
    const icon = wrapper.find(".yd-table__expand-icon");
    expect(icon.exists()).toBe(true);
    await icon.trigger("click");
    await nextTick();

    // ✨ 修复后此处应可见：
    // 1. 展开行容器存在
    // 2. 插槽内容被渲染进去
    const expandRow = wrapper.find(".yd-table__expand-row");
    expect(expandRow.exists()).toBe(true);
    expect(wrapper.find(".expand-content").exists()).toBe(true);
    expect(wrapper.text()).toContain("ROW-DETAIL");
  });
});
