import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { ref } from "vue";
import { useJsonSerializer } from "../src/components/data-display/flow-chart/use-json-serializer";
import { useFlowSerialization } from "../src/components/data-display/flow-chart/use-flow-serialization";

function makeApi() {
  return useJsonSerializer(ref([]), ref([]));
}

function captureLinks() {
  const links: HTMLAnchorElement[] = [];
  vi.spyOn(HTMLElement.prototype, "click").mockImplementation(function (this: HTMLElement) {
    links.push(this as HTMLAnchorElement);
  });
  return links;
}

function stubUrl() {
  vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:x"), revokeObjectURL: vi.fn() });
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/**
 * 同库四处下载实现（`chat-export.ts` / `use-table-export.ts` / `artifacts-panel.vue` /
 * `use-export.ts`）都做了三件事：清洗文件名 + 空名回退、`document` / `createObjectURL`
 * 环境守卫、`click()` 抛错时回收 URL。`use-json-serializer.downloadJSON` 此前三件全无。
 */
describe("useJsonSerializer — downloadJSON 文件名校验", () => {
  test("路径分隔符与控制字符被清洗，不原样进入 download", () => {
    stubUrl();
    const links = captureLinks();
    makeApi().downloadJSON('a/b:c*?"<>|d');
    const download = links[0]?.download ?? "";
    expect(download).not.toContain("/");
    expect(download).not.toContain(":");
    expect(download).not.toContain("*");
    expect(download).not.toContain("?");
    expect(download).not.toContain('"');
    expect(download).not.toContain("<");
  });

  test("空串 / 纯空白名回退到带扩展名的默认名", () => {
    stubUrl();
    for (const raw of ["", "   ", "..."]) {
      vi.restoreAllMocks();
      stubUrl();
      const links = captureLinks();
      makeApi().downloadJSON(raw);
      // 修复前 a.download = ""（浏览器自行起名，产物无扩展名）
      expect(links[0]?.download).toMatch(/^flowchart-\d+\.json$/);
    }
  });

  test("未传文件名同样带 .json 扩展名", () => {
    stubUrl();
    const links = captureLinks();
    makeApi().downloadJSON();
    expect(links[0]?.download).toMatch(/^flowchart-\d+\.json$/);
  });
});

describe("useJsonSerializer — downloadJSON 失败路径", () => {
  test("click 抛错时立即回收 URL 且不外抛", () => {
    stubUrl();
    vi.spyOn(HTMLElement.prototype, "click").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => makeApi().downloadJSON("f")).not.toThrow();
    // 修复前：异常直接冒泡，revokeObjectURL 一次都没调
    expect(vi.mocked(URL.revokeObjectURL)).toHaveBeenCalledTimes(1);
  });

  test("同步阶段不撤销，宏任务后恰好撤销一次", async () => {
    stubUrl();
    captureLinks();
    const revoke = vi.mocked(URL.revokeObjectURL);
    // 前面的用例各自排入过宏任务撤销，先排空再清计数，只观测本次调用
    await new Promise((r) => setTimeout(r, 0));
    revoke.mockClear();

    makeApi().downloadJSON("f");
    expect(revoke).not.toHaveBeenCalled();
    await new Promise((r) => setTimeout(r, 0));
    expect(revoke).toHaveBeenCalledTimes(1);
  });

  test("无 document 时静默返回，不抛错（SSR）", () => {
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:x"), revokeObjectURL: vi.fn() });
    vi.stubGlobal("document", undefined);
    expect(() => makeApi().downloadJSON("f")).not.toThrow();
  });

  test("无 createObjectURL 时静默返回，不抛错", () => {
    vi.stubGlobal("URL", {});
    expect(() => makeApi().downloadJSON("f")).not.toThrow();
  });
});

/**
 * 工具栏「导出 JSON」与 `exportJSON()` 暴露方法都走 `handleJsonExport`。
 * 修复前它先 `serializeCurrent()`（含 viewport / groups）交给 emit，
 * 再用无参 `downloadJSON()` 重新序列化一遍写盘 —— 落盘文件里 `groups: []`、
 * 整键缺 `viewport`，与事件载荷不是同一份数据，恢复时视图丢失且无任何报错。
 */
describe("useFlowSerialization — 落盘内容与 emit 载荷同源", () => {
  function setup() {
    const blobs: Blob[] = [];
    vi.spyOn(HTMLElement.prototype, "click").mockImplementation(() => {});
    vi.stubGlobal("URL", {
      createObjectURL: vi.fn((b: Blob) => {
        blobs.push(b);
        return "blob:x";
      }),
      revokeObjectURL: vi.fn(),
    });

    const nodesRef = ref([{ id: "n1", label: "A", x: 0, y: 0, type: "default" }]);
    const serializer = useJsonSerializer(nodesRef, ref([]));
    const emitted: { e: string; data: unknown }[] = [];
    const api = useFlowSerialization({
      jsonSerializer: serializer,
      viewport: { zoom: ref(1.5), panX: ref(80), panY: ref(-20) },
      groups: ref([{ id: "g1", label: "G", nodeIds: ["n1"] }]),
      setGroups: () => {},
      emit: (e: string, data: unknown) => emitted.push({ e, data }),
    });
    return { api, blobs, emitted };
  }

  test("文件内容包含 groups 与 viewport，与事件载荷一致", async () => {
    const { api, blobs, emitted } = setup();
    api.handleJsonExport();

    const written = JSON.parse((await blobs[0].text()) || "{}");
    expect(written.groups).toEqual([{ id: "g1", label: "G", nodeIds: ["n1"] }]);
    expect(written.viewport).toEqual({ zoom: 1.5, panX: 80, panY: -20 });
    expect(written).toEqual(emitted[0].data);
  });
});

describe("useJsonSerializer — importFromFile 同步抛错时 promise 必须 settle", () => {
  test("readAsText 抛错时返回 fileReadFailed 而非永久挂起", async () => {
    const original = FileReader.prototype.readAsText;
    FileReader.prototype.readAsText = () => {
      throw new DOMException("gone", "NotFoundError");
    };
    try {
      const result = await makeApi().importFromFile(new File(["{}"], "d.json"));
      expect(result.success).toBe(false);
      expect(result.error).toBeTruthy();
    } finally {
      FileReader.prototype.readAsText = original;
    }
  });
});
