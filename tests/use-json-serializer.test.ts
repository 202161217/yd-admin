/**
 * use-json-serializer 测试 — 序列化、反序列化校验、JSON 解析与文件导入导出。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { ref } from "vue";
import { useJsonSerializer } from "../src/components/data-display/flow-chart/use-json-serializer";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";

function makeApi() {
  const nodes = ref<FlowNode[]>([{ id: "n1", label: "N1", type: "rect", x: 0, y: 0 }]);
  const connections = ref<FlowConnection[]>([{ id: "c1", from: "n1", to: "n1" }]);
  return useJsonSerializer(nodes, connections);
}

function validData() {
  return {
    version: 1,
    nodes: [{ id: "n1", label: "N1", type: "rect", x: 0, y: 0 }],
    connections: [{ id: "c1", from: "n1", to: "n1" }],
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("useJsonSerializer — serialize", () => {
  test("serialize returns versioned data without viewport by default", () => {
    const api = makeApi();
    const data = api.serialize();
    expect(data.version).toBe(1);
    expect(data.meta!.updatedAt).toBeDefined();
    expect(data.meta!.createdAt).toBeDefined();
    expect(data.nodes).toEqual([{ id: "n1", label: "N1", type: "rect", x: 0, y: 0 }]);
    expect(data.viewport).toBeUndefined();
    expect(data.groups).toEqual([]);
  });

  test("serialize preserves meta createdAt and includes viewport when requested", () => {
    const api = makeApi();
    const data = api.serialize({
      meta: { name: "Flow", createdAt: "2020-01-01T00:00:00.000Z" },
      includeViewport: true,
      viewport: { zoom: 2, panX: 3, panY: 4 },
    });
    expect(data.meta!.name).toBe("Flow");
    expect(data.meta!.createdAt).toBe("2020-01-01T00:00:00.000Z");
    expect(data.viewport).toEqual({ zoom: 2, panX: 3, panY: 4 });
  });

  test("toJSON stringifies with indentation", () => {
    const api = makeApi();
    const json = api.toJSON();
    const parsed = JSON.parse(json);
    expect(parsed.version).toBe(1);
    expect(json).toContain("\n");
  });
});

describe("useJsonSerializer — deserialize validation", () => {
  test("rejects non-object data", () => {
    const api = makeApi();
    const invalid = api.deserialize(null);
    expect(invalid.success).toBe(false);
    expect(typeof invalid.error).toBe("string");
    expect(invalid.error!.length).toBeGreaterThan(0);

    expect(api.deserialize("x").success).toBe(false);
  });

  test("migrates version-less legacy data, still rejects newer version", () => {
    const api = makeApi();
    // B4：无 version 字段但带完整结构的遗留数据先迁移再通过（version 归一为当前值）
    const legacy = api.deserialize({
      nodes: validData().nodes,
      connections: validData().connections,
    });
    expect(legacy.success).toBe(true);
    expect(legacy.data?.version).toBe(1);

    const newer = api.deserialize({ ...validData(), version: 999 });
    expect(newer.success).toBe(false);
    expect(newer.error).toBeDefined();
  });

  test("still rejects version-less data without nodes/connections structure", () => {
    const api = makeApi();
    const garbage = api.deserialize({ meta: { name: "x" } });
    expect(garbage.success).toBe(false);
    expect(garbage.error).toBeDefined();

    const empty = api.deserialize({});
    expect(empty.success).toBe(false);
  });

  test("migrates explicit version 0 data to current schema", () => {
    const api = makeApi();
    const v0 = api.deserialize({ ...validData(), version: 0 });
    expect(v0.success).toBe(true);
    expect(v0.data?.version).toBe(1);
    expect(v0.data?.nodes).toHaveLength(1);
    expect(v0.data?.connections).toHaveLength(1);
  });

  test("rejects missing or malformed nodes", () => {
    const api = makeApi();
    expect(api.deserialize({ ...validData(), nodes: "x" }).success).toBe(false);
    expect(api.deserialize({ ...validData(), nodes: [null] }).success).toBe(false);
    expect(api.deserialize({ ...validData(), nodes: [{ id: 1 }] }).success).toBe(false);
    expect(
      api.deserialize({ ...validData(), nodes: [{ id: "a", label: "A", x: "0", y: 0 }] }).success,
    ).toBe(false);
  });

  test("rejects missing or malformed connections", () => {
    const api = makeApi();
    expect(api.deserialize({ ...validData(), connections: "x" }).success).toBe(false);
    expect(api.deserialize({ ...validData(), connections: [null] }).success).toBe(false);
    expect(api.deserialize({ ...validData(), connections: [{ id: 1 }] }).success).toBe(false);
    expect(
      api.deserialize({ ...validData(), connections: [{ id: "c", from: "ghost", to: "n1" }] })
        .success,
    ).toBe(false);
    expect(
      api.deserialize({ ...validData(), connections: [{ id: "c", from: "n1", to: "ghost" }] })
        .success,
    ).toBe(false);
  });

  test("rejects malformed groups", () => {
    const api = makeApi();
    const withGroups = { ...validData(), groups: [{ id: 1 }] };
    expect(api.deserialize(withGroups).success).toBe(false);

    const missingFields = { ...validData(), groups: [{ id: "g1" }] };
    expect(api.deserialize(missingFields).success).toBe(false);

    const badNodeIds = { ...validData(), groups: [{ id: "g1", label: "G", nodeIds: "x" }] };
    expect(api.deserialize(badNodeIds).success).toBe(false);
  });

  test("distinct validation failures surface distinct messages", () => {
    const api = makeApi();
    const invalidFormat = api.deserialize(null).error;
    const missingVersion = api.deserialize({ ...validData(), version: undefined }).error;
    const missingNodes = api.deserialize({ ...validData(), nodes: "x" }).error;
    const missingConnections = api.deserialize({ ...validData(), connections: "x" }).error;
    expect(missingVersion).not.toBe(invalidFormat);
    expect(missingNodes).not.toBe(missingVersion);
    expect(missingConnections).not.toBe(missingNodes);
  });

  test("accepts valid data including optional groups", () => {
    const api = makeApi();
    const result = api.deserialize({
      ...validData(),
      groups: [{ id: "g1", label: "G", nodeIds: ["n1"] }],
    });
    expect(result.success).toBe(true);
    expect(result.data!.nodes).toHaveLength(1);
    expect(result.data!.groups).toHaveLength(1);
    expect(result.data!.meta).toEqual({});
  });
});

describe("useJsonSerializer — fromJSON / validate / import", () => {
  test("fromJSON parses valid strings and reports syntax errors", () => {
    const api = makeApi();
    expect(api.fromJSON(JSON.stringify(validData())).success).toBe(true);
    const bad = api.fromJSON("{oops");
    expect(bad.success).toBe(false);
    expect(typeof bad.error).toBe("string");
    expect(bad.error!.length).toBeGreaterThan(0);
  });

  test("validate reports validity and syntax errors", () => {
    const api = makeApi();
    expect(api.validate(JSON.stringify(validData()))).toEqual({ valid: true });
    // B4：非数值 version 视为遗留数据，结构完整则迁移后通过校验
    expect(api.validate(JSON.stringify({ ...validData(), version: "x" })).valid).toBe(true);
    expect(api.validate("{bad").valid).toBe(false);
  });

  test("importFromFile reads text and resolves result", async () => {
    const api = makeApi();
    const reader = {
      onload: null as null | (() => void),
      onerror: null as null | (() => void),
      readAsText: vi.fn(),
      result: "",
    };
    vi.stubGlobal("FileReader", function () {
      return reader;
    });

    const promise = api.importFromFile({} as File);
    reader.result = JSON.stringify(validData());
    reader.onload!();
    expect(await promise).toMatchObject({ success: true });
  });

  test("importFromFile resolves error on read failure", async () => {
    const api = makeApi();
    const reader = {
      onload: null as null | (() => void),
      onerror: null as null | (() => void),
      readAsText: vi.fn(),
      result: "",
    };
    vi.stubGlobal("FileReader", function () {
      return reader;
    });

    const promise = api.importFromFile({} as File);
    reader.onerror!();
    const result = await promise;
    expect(result.success).toBe(false);
    expect(typeof result.error).toBe("string");
  });
});

describe("useJsonSerializer — downloadJSON", () => {
  test("downloadJSON clicks a blob link", () => {
    const capturedLinks: HTMLElement[] = [];
    vi.spyOn(HTMLElement.prototype, "click").mockImplementation(function (this: HTMLElement) {
      capturedLinks.push(this);
    });
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:json"), revokeObjectURL: vi.fn() });

    const api = makeApi();
    api.downloadJSON("flow-data");
    expect(capturedLinks).toHaveLength(1);
    const a = capturedLinks[0] as HTMLAnchorElement;
    expect(a.download).toBe("flow-data");
    expect(a.href).toBe("blob:json");
  });
});
