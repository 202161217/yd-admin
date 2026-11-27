import { type Ref } from "vue";
import type { FlowNode, FlowConnection, FlowGroup, FlowData } from "./types";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { sanitizeFilename } from "../../../utils/chat-export";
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
    // `NaN` 是合法 `number`，但 `NaN > v` 与 `NaN < v` 同时为 false —— 两个版本分支
    // 全部跳过，脏版本号原样透传。按遗留数据处理（走迁移归一）。
    if (typeof obj.version !== "number" || Number.isNaN(obj.version)) {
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
      // `typeof x === "number"` 放行 `NaN` / `±Infinity`（文本路径经 JSON.parse 会转 null
      // 而落到这里，但直接传对象、或 JSON 文本里的 `1e999` 会解析成 Infinity 而穿过）。
      // 这些值一路传到 `translate(${x}, ${y})` → 非法 SVG transform → 节点静默消失。
      if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) {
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

    // viewport 是可选字段，缺失/非对象一律按「未提供」处理；但给了就必须三项都是有限数。
    // `useFlowSerialization` 会把它直接写进 `panX/panY`（裸 ref，无 setter 归一），
    // 脏值一路拼进 `translate(${panX}, ${panY})` → 非法 SVG transform → 整图消失。
    let viewport: FlowData["viewport"];
    if (obj.viewport && typeof obj.viewport === "object") {
      const vp = obj.viewport as Record<string, unknown>;
      if (!Number.isFinite(vp.zoom) || !Number.isFinite(vp.panX) || !Number.isFinite(vp.panY)) {
        return { success: false, error: t("flowChart.invalidViewport") };
      }
      viewport = vp as unknown as FlowData["viewport"];
    }

    return {
      success: true,
      data: {
        version: obj.version as number,
        meta: (obj.meta as FlowData["meta"]) ?? {},
        nodes: obj.nodes as FlowNode[],
        connections: obj.connections as FlowConnection[],
        groups,
        viewport,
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
   * ⚠️ 与 `chat-export.ts` / `use-table-export.ts` / `artifacts-panel.vue` 同一规范，
   * 三件事缺一不可：
   * 1. `sanitizeFilename` 清洗文件名 —— 消费者传入的 `/`、`:` 在 Windows 上会让下载
   *    失败或落成别的路径；纯空白 / 纯点号返回空串，必须 `||` 回退，否则拼出 `.json`
   *    隐藏文件。
   * 2. `revokeObjectURL` 延后一个宏任务：紧跟 `click()` 同步撤销会让部分浏览器
   *    在下载真正开始前回收 blob，产出 **0 字节文件**。
   * 3. 点击抛错时立即回收，且锚点必须挂进文档（Firefox 对游离节点不触发下载）。
   *
   * SSR / 无 `URL.createObjectURL` 的环境直接返回：裸 `document.createElement` 会在
   * 模块求值后的首次调用抛 `ReferenceError`，而这个方法从工具栏点击进入，无 try 保护。
   */
  function downloadJSON(filename?: string, options?: SerializeOptions, data?: FlowData): void {
    if (typeof document === "undefined" || typeof URL === "undefined") return;
    if (typeof URL.createObjectURL !== "function") return;

    const safeName = sanitizeFilename(filename ?? "") || `flowchart-${Date.now()}.json`;
    const json = data ? JSON.stringify(data, null, 2) : toJSON(options);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    try {
      a.href = url;
      a.download = safeName;
      a.rel = "noopener";
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
    } catch {
      URL.revokeObjectURL(url);
      return;
    } finally {
      a.remove();
    }
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  /**
   * Import from a File object (e.g., file input).
   *
   * ⚠️ `readAsText` 会同步抛错（底层文件已在磁盘上被删除 → `NotFoundError`、
   * 同一 reader 重复读取 → `InvalidStateError`）。不包 try 的话 promise 永不
   * settle，调用方的 `await` 永久挂起且没有任何提示。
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
      try {
        reader.readAsText(file);
      } catch {
        resolve({ success: false, error: t("flowChart.fileReadFailed") });
      }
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
