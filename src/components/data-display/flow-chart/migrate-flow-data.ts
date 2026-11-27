import type { FlowData } from "./types";

/**
 * Current schema version. Increment when the FlowData structure changes in a
 * backward-incompatible way.
 */
export const CURRENT_SCHEMA_VERSION = 1;

/**
 * Migrate a legacy FlowData object to the current schema version.
 *
 * This function applies sequential migrations (0→1, 1→2, …) so that data
 * exported from any older version can be imported into the current release.
 * Each migration step is idempotent and safe to skip if the data is already
 * at or beyond that target version.
 */
export function migrateFlowData(data: unknown): FlowData {
  // Guard against null/undefined input
  if (!data || typeof data !== "object") {
    return createEmptyFlowData();
  }

  const obj = data as Record<string, unknown>;
  // `NaN` / `±Infinity` 是合法 `number`，但 `NaN < 1` 恒 false 会让下面的
  // 0 → 1 迁移被整个跳过，产物版本号原样返回成脏值。非有限值按"无 version"处理。
  let version = typeof obj.version === "number" && Number.isFinite(obj.version) ? obj.version : 0;

  // Migration 0 → 1: initial schema stabilization
  if (version < 1) {
    version = 1;
    // v1 is the first stable version — no structural changes needed for
    // data exported from the component itself (it always wrote version: 1).
    // This migration mainly serves as a placeholder for future upgrades.
  }

  // Future migrations go here:
  // if (version < 2) { ...; version = 2; }

  return {
    version,
    nodes: Array.isArray(obj.nodes) ? (obj.nodes as FlowData["nodes"]) : [],
    connections: Array.isArray(obj.connections) ? (obj.connections as FlowData["connections"]) : [],
    meta: obj.meta && typeof obj.meta === "object" ? obj.meta : undefined,
  };
}

function createEmptyFlowData(): FlowData {
  return {
    version: CURRENT_SCHEMA_VERSION,
    nodes: [],
    connections: [],
  };
}
