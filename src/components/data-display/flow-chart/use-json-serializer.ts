import { type Ref } from "vue";
import type { FlowNode, FlowConnection, FlowGroup, FlowData } from "./types";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { migrateFlowData, CURRENT_SCHEMA_VERSION } from "./migrate-flow-data";

/** Current schema version */
const SCHEMA_VERSION = CURRENT_SCHEMA_VERSION;

export interface SerializeOptions {
  /** Include viewport state */
  includeViewport?: boolean;
  /** Viewport state to include */
  viewport?: { zoom: number; panX: number; panY: number };
  /** Flow metadata */
  meta?: FlowData["meta"];
  /** Groups to include */
  groups?: FlowGroup[];
}

export interface DeserializeResult {
  success: boolean;
  data?: FlowData;
  error?: string;
}

/**
 * JSON serializer composable — import/export flow data in a portable JSON format.
 *
 * Format (FlowData):
 * ```json
 * {
 *   "version": 1,
 *   "meta": { "name": "...", "createdAt": "...", "updatedAt": "..." },
 *   "nodes": [...],
 *   "connections": [...],
 *   "groups": [...],
 *   "viewport": { "zoom": 1, "panX": 0, "panY": 0 }
 * }
 * ```
 *
 * @param nodes - Ref to current nodes
 * @param connections - Ref to current connections
 */
export function useJsonSerializer(nodes: Ref<FlowNode[]>, connections: Ref<FlowConnection[]>) {
  const { t } = useI18nSafe();

  /**
   * Serialize current flow data to a FlowData object.
   */
  function serialize(options?: SerializeOptions): FlowData {
    const now = new Date().toISOString();

    return {
      version: SCHEMA_VERSION,
      meta: {
        ...options?.meta,
        updatedAt: now,
        createdAt: options?.meta?.createdAt ?? now,
      },
      nodes: nodes.value.map((n) => ({ ...n })),
      connections: connections.value.map((c) => ({ ...c })),
      groups: options?.groups ?? [],
      viewport: options?.includeViewport
        ? (options.viewport ?? { zoom: 1, panX: 0, panY: 0 })
        : undefined,
    };
  }

  /**
   * Serialize to JSON string.
   */
  function toJSON(options?: SerializeOptions): string {
    return JSON.stringify(serialize(options), null, 2);
  }

  /**
   * Deserialize a FlowData object, validating structure.
   *
   * 旧版本数据（version 低于当前值，含不带 version 字段的遗留数据）会先经
   * migrateFlowData 迁移到当前 schema 再做结构校验；未来版本数据直接拒绝。
   */
  function deserialize(data: unknown): DeserializeResult {
    if (!data || typeof data !== "object") {
      return { success: false, error: t("flowChart.invalidFormat") };
    }

    let obj = data as Record<string, unknown>;

    // Version check
    if (typeof obj.version !== "number") {
      // 遗留数据（无 version 字段）：至少要带 nodes/connections 结构才值得迁移，
      // 否则维持原有 missingVersion 报错语义
      if (!Array.isArray(obj.nodes) && !Array.isArray(obj.connections)) {
        return { success: false, error: t("flowChart.missingVersion") };
      }
      obj = migrateFlowData(data) as unknown as Record<string, unknown>;
    } else if (obj.version > SCHEMA_VERSION) {
      return {
        success: false,
        error: t("flowChart.unsupportedVersion", {
          version: String(obj.version),
          current: String(SCHEMA_VERSION),
        }),
      };
    } else if (obj.version < SCHEMA_VERSION) {
      obj = migrateFlowData(data) as unknown as Record<string, unknown>;
    }

    // Validate nodes
    if (!Array.isArray(obj.nodes)) {
      return { success: false, error: t("flowChart.missingNodes") };
    }

    for (const n of obj.nodes) {
      if (!n || typeof n !== "object") {
        return { success: false, error: t("flowChart.invalidNodeData") };
      }
      const node = n as Record<string, unknown>;
      if (typeof node.id !== "string" || typeof node.label !== "string") {
        return { success: false, error: t("flowChart.missingNodeFields") };
      }
      if (typeof node.x !== "number" || typeof node.y !== "number") {
        return { success: false, error: t("flowChart.missingNodeCoords", { id: String(node.id) }) };
      }
    }

    // Validate connections
    if (!Array.isArray(obj.connections)) {
      return { success: false, error: t("flowChart.missingConnections") };
    }

    const nodeIds = new Set(obj.nodes.map((n) => (n as Record<string, unknown>).id));
    for (const c of obj.connections) {
      if (!c || typeof c !== "object") {
        return { success: false, error: t("flowChart.invalidConnectionData") };
      }
      const conn = c as Record<string, unknown>;
      if (
        typeof conn.id !== "string" ||
        typeof conn.from !== "string" ||
        typeof conn.to !== "string"
      ) {
        return { success: false, error: t("flowChart.missingConnectionFields") };
      }
      if (!nodeIds.has(conn.from)) {
        return {
          success: false,
          error: t("flowChart.connectionFromNotExist", {
            id: String(conn.id),
            from: String(conn.from),
          }),
        };
      }
      if (!nodeIds.has(conn.to)) {
        return {
          success: false,
          error: t("flowChart.connectionToNotExist", { id: String(conn.id), to: String(conn.to) }),
        };
      }
    }

    // Validate groups (optional)
    let groups: FlowGroup[] = [];
    if (obj.groups && Array.isArray(obj.groups)) {
      for (const g of obj.groups) {
        if (!g || typeof g !== "object") {
          return { success: false, error: t("flowChart.invalidGroupData") };
        }
        const group = g as Record<string, unknown>;
        if (typeof group.id !== "string" || typeof group.label !== "string") {
          return { success: false, error: t("flowChart.missingGroupFields") };
        }
        if (!Array.isArray(group.nodeIds)) {
          return {
            success: false,
            error: t("flowChart.missingGroupNodeIds", { id: String(group.id) }),
          };
        }
      }
      groups = obj.groups as FlowGroup[];
    }

    return {
      success: true,
      data: {
        version: obj.version as number,
        meta: (obj.meta as FlowData["meta"]) ?? {},
        nodes: obj.nodes as FlowNode[],
        connections: obj.connections as FlowConnection[],
        groups,
        viewport: obj.viewport as FlowData["viewport"],
      },
    };
  }

  /**
   * Parse JSON string and deserialize.
   */
  function fromJSON(json: string): DeserializeResult {
    try {
      const parsed = JSON.parse(json);
      return deserialize(parsed);
    } catch (e) {
      return {
        success: false,
        error: t("flowChart.jsonParseFailed", {
          error: e instanceof Error ? e.message : String(e),
        }),
      };
    }
  }

  /**
   * Validate a JSON string without fully deserializing.
   */
  function validate(json: string): { valid: boolean; error?: string } {
    try {
      const parsed = JSON.parse(json);
      const result = deserialize(parsed);
      return { valid: result.success, error: result.error };
    } catch (e) {
      return {
        valid: false,
        error: t("flowChart.jsonSyntaxError", {
          error: e instanceof Error ? e.message : String(e),
        }),
      };
    }
  }

  /**
   * Export as a downloadable JSON file.
   *
   * ⚠️ `revokeObjectURL` 延后一个宏任务：紧跟 `click()` 同步撤销会让部分浏览器
   * 在下载真正开始前回收 blob，产出 **0 字节文件**（与 `use-export.ts` 的
   * `downloadBlob` 同一规范）。
   */
  function downloadJSON(filename?: string, options?: SerializeOptions): void {
    const json = toJSON(options);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename ?? `flowchart-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  /**
   * Import from a File object (e.g., file input).
   */
  function importFromFile(file: File): Promise<DeserializeResult> {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = fromJSON(reader.result as string);
        resolve(result);
      };
      reader.onerror = () => {
        resolve({ success: false, error: t("flowChart.fileReadFailed") });
      };
      reader.readAsText(file);
    });
  }

  return {
    serialize,
    toJSON,
    deserialize,
    fromJSON,
    validate,
    downloadJSON,
    importFromFile,
    SCHEMA_VERSION,
  };
}
