import { describe, test, expect, beforeEach, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

interface TableVm {
  toggleColumn: (key: string) => void;
  isColumnVisible: (key: string) => boolean;
  exportToCSV: (name?: string) => void;
  exportToExcel: (name?: string) => void;
  exportToJSON: (name?: string) => void;
}

function captureDownloads() {
  const blobs: Blob[] = [];
  const OrigBlob = globalThis.Blob;
  // @ts-expect-error 探针替身：记录每次下载产出的 Blob，以便断言内容
  globalThis.Blob = class extends OrigBlob {
    constructor(parts: BlobPart[], opts?: BlobPropertyBag) {
      super(parts, opts);
      blobs.push(this as unknown as Blob);
    }
  };
  const origCreate = globalThis.URL.createObjectURL;
  const origRevoke = globalThis.URL.revokeObjectURL;
  globalThis.URL.createObjectURL = () => "blob:test";
  globalThis.URL.revokeObjectURL = () => {};
  const origClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {};
  return {
    blobs,
    restore() {
      globalThis.Blob = OrigBlob;
      globalThis.URL.createObjectURL = origCreate;
      globalThis.URL.revokeObjectURL = origRevoke;
      HTMLAnchorElement.prototype.click = origClick;
    },
  };
}

async function mountTable() {
  const wrapper = mount(YdTable, {
    props: {
      columns: [
        { key: "a", title: "A列" },
        { key: "b", title: "B列" },
        { key: "c", title: "C列" },
      ],
      data: [{ a: 1, b: 2, c: 3 }],
      exportable: true,
    },
    attachTo: document.body,
  });
  await nextTick();
  return wrapper;
}

async function download(trigger: () => void, blobs: Blob[]): Promise<string> {
  trigger();
  await new Promise((r) => setTimeout(r, 20));
  return blobs[blobs.length - 1].text();
}

let restore: (() => void) | null = null;

// 可见性会持久化到 `yd-table-custom-default`，用例之间必须清空，否则前一例隐藏的列
// 会被下一例当作初始状态恢复（`toggleColumn` 是翻转而非设值，二次翻转即复原）。
beforeEach(() => {
  globalThis.localStorage?.clear();
});

afterEach(() => {
  restore?.();
  restore = null;
  globalThis.localStorage?.clear();
});

describe("表格导出遵循列可见性", () => {
  test("隐藏列不出现在 CSV 中，且与渲染表头一致", async () => {
    const cap = captureDownloads();
    restore = cap.restore;
    const wrapper = await mountTable();
    const vm = wrapper.vm as unknown as TableVm;

    vm.toggleColumn("b");
    await nextTick();
    expect(vm.isColumnVisible("b")).toBe(false);
    expect(wrapper.findAll("thead th").map((el) => el.text())).toEqual(["A列", "C列"]);

    const csv = await download(() => vm.exportToCSV("probe"), cap.blobs);
    // BOM + 表头 + 数据行；隐藏列既不进表头也不进数据
    expect(csv.replace(/^\uFEFF/, "")).toBe("A列,C列\n1,3");

    wrapper.unmount();
  });

  test("隐藏列不出现在 Excel 导出中", async () => {
    const cap = captureDownloads();
    restore = cap.restore;
    const wrapper = await mountTable();
    const vm = wrapper.vm as unknown as TableVm;

    vm.toggleColumn("b");
    await nextTick();

    const xml = await download(() => vm.exportToExcel("probe"), cap.blobs);
    expect(xml).toContain(">A列<");
    expect(xml).toContain(">C列<");
    // 隐藏列的表头与数据格都不该出现
    expect(xml).not.toContain(">B列<");

    wrapper.unmount();
  });

  test("隐藏列不出现在 JSON 导出中", async () => {
    const cap = captureDownloads();
    restore = cap.restore;
    const wrapper = await mountTable();
    const vm = wrapper.vm as unknown as TableVm;

    vm.toggleColumn("b");
    await nextTick();

    const json = JSON.parse(await download(() => vm.exportToJSON("probe"), cap.blobs)) as Array<
      Record<string, unknown>
    >;
    expect(json).toEqual([{ a: 1, c: 3 }]);

    wrapper.unmount();
  });

  test("全部可见时导出行为不变（正对照）", async () => {
    const cap = captureDownloads();
    restore = cap.restore;
    const wrapper = await mountTable();
    const vm = wrapper.vm as unknown as TableVm;

    expect(wrapper.findAll("thead th").map((el) => el.text())).toEqual(["A列", "B列", "C列"]);

    const csv = await download(() => vm.exportToCSV("probe"), cap.blobs);
    expect(csv.replace(/^\uFEFF/, "")).toBe("A列,B列,C列\n1,2,3");

    const json = JSON.parse(await download(() => vm.exportToJSON("probe"), cap.blobs)) as Array<
      Record<string, unknown>
    >;
    expect(json).toEqual([{ a: 1, b: 2, c: 3 }]);

    wrapper.unmount();
  });

  test("重新显示该列后它回到导出中（正对照）", async () => {
    const cap = captureDownloads();
    restore = cap.restore;
    const wrapper = await mountTable();
    const vm = wrapper.vm as unknown as TableVm;

    vm.toggleColumn("b");
    await nextTick();
    vm.toggleColumn("b");
    await nextTick();
    expect(vm.isColumnVisible("b")).toBe(true);

    const csv = await download(() => vm.exportToCSV("probe"), cap.blobs);
    expect(csv.replace(/^\uFEFF/, "")).toBe("A列,B列,C列\n1,2,3");

    wrapper.unmount();
  });
});
