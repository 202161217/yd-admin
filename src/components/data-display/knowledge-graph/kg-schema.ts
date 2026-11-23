import type { KgEntityTypeConfig, KgRelationTypeConfig, KgSchema } from "./types";

/**
 * 本体（schema）→ 视觉映射
 *
 * 纯函数模块，不依赖 Vue，便于单测与 tree-shaking。
 * 当 data.schema 缺省时，提供确定性兜底色板，保证组件开箱即用。
 */

/** 兜底调色板（与 --yd-chart-color-* 保持一致语义，但为数据级色值） */
export const KG_DEFAULT_PALETTE = [
  "#3b82f6",
  "#ef4444",
  "#22c55e",
  "#f59e0b",
  "#8b5cf6",
  "#06b6d4",
  "#ec4899",
  "#14b8a6",
  "#f97316",
  "#6366f1",
] as const;

const KG_DEFAULT_SHAPES = ["circle", "rect", "diamond", "hexagon"] as const;

/** 基于字符串做稳定的哈希，保证同一 type 始终对应同一颜色 */
function hashIndex(key: string, modulo: number): number {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return hash % modulo;
}

export function getDefaultEntityColor(type: string): string {
  return KG_DEFAULT_PALETTE[hashIndex(type, KG_DEFAULT_PALETTE.length)]!;
}

export function getDefaultEntityShape(type: string): KgEntityTypeConfig["shape"] {
  return KG_DEFAULT_SHAPES[hashIndex(type, KG_DEFAULT_SHAPES.length)]!;
}

/** 解析实体类型配置，缺省时回退到兜底色板/形状 */
export function resolveEntityType(schema: KgSchema | undefined, type: string): KgEntityTypeConfig {
  const declared = schema?.entityTypes?.[type];
  if (declared) {
    return {
      label: declared.label,
      color: declared.color ?? getDefaultEntityColor(type),
      shape: declared.shape ?? getDefaultEntityShape(type),
      icon: declared.icon,
      // ⚠️ `size` 是消费者 schema 里的 `number`：`NaN` / `Infinity` / 负数都合法。
      // 下游 `radius = size / 2` 直接进 `rect x="-r" width="r*2"` 与 polygon points ——
      // 实测 `size: NaN` 渲染出 `rect x="NaN" width="NaN"`，**实体整体消失**（circle /
      // polygon 全部不出现，控制台无报错，看起来就像「数据没加载」）。这里是唯一汇合点：
      // `renderedEntities`、图例、命中测试都从它取 radius。
      size:
        typeof declared.size === "number" && Number.isFinite(declared.size) && declared.size > 0
          ? declared.size
          : undefined,
    };
  }
  return {
    label: type,
    color: getDefaultEntityColor(type),
    shape: getDefaultEntityShape(type),
  };
}

/** 解析关系类型配置，缺省时回退到兜底色 */
export function resolveRelationType(
  schema: KgSchema | undefined,
  type: string,
): KgRelationTypeConfig {
  const declared = schema?.relationTypes?.[type];
  if (declared) {
    return {
      label: declared.label,
      color: declared.color ?? "#94a3b8",
      dashed: declared.dashed ?? false,
    };
  }
  return {
    label: type,
    color: "#94a3b8",
    dashed: false,
  };
}

/** 实体默认半径（size 缺省时） */
export const KG_DEFAULT_ENTITY_SIZE = 22;
