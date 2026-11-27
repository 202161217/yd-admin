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
  // ⚠️ `type` 在类型上是必填 string，但 JS 消费者与后端回填的数据经常整字段缺失。
  // 实测缺失时 `hashIndex` 里读 `key.length` 抛 TypeError，而调用点在挂载期的
  // `renderedEntities` computed 里 —— **整张图直接渲染失败**。归一放在这里（唯一汇合点），
  // `renderedEntities` / 图例 / 缩略图 / 搜索 / 详情面板五处消费点一并覆盖。
  const safeType = typeof type === "string" ? type : "";
  const declared = schema?.entityTypes?.[safeType];
  if (declared) {
    return {
      // 声明了类型却漏写 `label` 时原来直接透传非字符串值：图例渲染成空白，
      // `matchedIds` 里 `.toLowerCase()` 抛错。回退到类型名，与「未声明」分支口径一致。
      label: typeof declared.label === "string" && declared.label ? declared.label : safeType,
      color: declared.color ?? getDefaultEntityColor(safeType),
      shape: declared.shape ?? getDefaultEntityShape(safeType),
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
    label: safeType,
    color: getDefaultEntityColor(safeType),
    shape: getDefaultEntityShape(safeType),
  };
}

/** 解析关系类型配置，缺省时回退到兜底色 */
export function resolveRelationType(
  schema: KgSchema | undefined,
  type: string,
): KgRelationTypeConfig {
  const safeType = typeof type === "string" ? type : "";
  const declared = schema?.relationTypes?.[safeType];
  if (declared) {
    return {
      label: typeof declared.label === "string" && declared.label ? declared.label : safeType,
      color: declared.color ?? "#94a3b8",
      dashed: declared.dashed ?? false,
    };
  }
  return {
    label: safeType,
    color: "#94a3b8",
    dashed: false,
  };
}

/** 实体默认半径（size 缺省时） */
export const KG_DEFAULT_ENTITY_SIZE = 22;
