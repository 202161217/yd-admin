/**
 * flow-chart 数据迁移测试（B4）— migrateFlowData 单元行为 + 反序列化链路集成。
 *
 * 保证旧版本 FlowData（含无 version 字段的遗留数据）可以导入当前版本，
 * 未来版本数据被明确拒绝。
 */
import { describe, test, expect } from "vite-plus/test";
import { ref } from "vue";
import {
  migrateFlowData,
  CURRENT_SCHEMA_VERSION,
} from "../src/components/data-display/flow-chart/migrate-flow-data";
import { useJsonSerializer } from "../src/components/data-display/flow-chart/use-json-serializer";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";

describe("migrateFlowData — unit", () => {
  test("returns empty FlowData for null/primitive input", () => {
    for (const input of [null, undefined, "x", 42]) {
      const data = migrateFlowData(input);
      expect(data.version).toBe(CURRENT_SCHEMA_VERSION);
      expect(data.nodes).toEqual([]);
      expect(data.connections).toEqual([]);
    }
  });

  test("normalizes missing structure fields on legacy objects", () => {
    const data = migrateFlowData({ nodes: "not-an-array" });
    expect(data.version).toBe(CURRENT_SCHEMA_VERSION);
    expect(data.nodes).toEqual([]);
    expect(data.connections).toEqual([]);
  });

  test("bumps legacy version-less data to current version and preserves payload", () => {
    const nodes = [{ id: "n1", label: "N1", type: "rect", x: 1, y: 2 }];
    const connections = [{ id: "c1", from: "n1", to: "n1" }];
    const data = migrateFlowData({ nodes, connections, meta: { name: "legacy" } });
    expect(data.version).toBe(CURRENT_SCHEMA_VERSION);
    expect(data.nodes).toEqual(nodes);
    expect(data.connections).toEqual(connections);
    expect(data.meta).toEqual({ name: "legacy" });
  });

  test("is idempotent for current-version data", () => {
    const current = { version: CURRENT_SCHEMA_VERSION, nodes: [], connections: [] };
    expect(migrateFlowData(current)).toEqual(current);
  });
});

describe("deserialize — migration wiring", () => {
  function makeApi() {
    const nodes = ref<FlowNode[]>([]);
    const connections = ref<FlowConnection[]>([]);
    return useJsonSerializer(nodes, connections);
  }

  const legacyPayload = {
    nodes: [{ id: "n1", label: "N1", type: "rect", x: 0, y: 0 }],
    connections: [{ id: "c1", from: "n1", to: "n1" }],
  };

  test("fromJSON imports legacy JSON without version field", () => {
    const api = makeApi();
    const result = api.fromJSON(JSON.stringify(legacyPayload));
    expect(result.success).toBe(true);
    expect(result.data?.version).toBe(CURRENT_SCHEMA_VERSION);
    expect(result.data?.nodes[0]?.id).toBe("n1");
  });

  test("fromJSON imports explicit v0 JSON", () => {
    const api = makeApi();
    const result = api.fromJSON(JSON.stringify({ version: 0, ...legacyPayload }));
    expect(result.success).toBe(true);
    expect(result.data?.version).toBe(CURRENT_SCHEMA_VERSION);
  });

  test("migrated data still passes through structural validation", () => {
    const api = makeApi();
    // 遗留结构但连线引用不存在的节点 → 迁移后仍应被校验拦截
    const bad = api.fromJSON(
      JSON.stringify({
        nodes: legacyPayload.nodes,
        connections: [{ id: "c1", from: "ghost", to: "n1" }],
      }),
    );
    expect(bad.success).toBe(false);
    expect(bad.error).toBeDefined();
  });

  test("rejects JSON from a newer schema version", () => {
    const api = makeApi();
    const result = api.fromJSON(JSON.stringify({ version: 99, ...legacyPayload }));
    expect(result.success).toBe(false);
  });
});
