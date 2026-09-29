import { getCurrentInstance, h, type VNode } from "vue";
import { isUrl, resolveGlobalComponent } from "../../../utils/icons";

export interface MenuItem {
  label: string;
  key: string;
  /** 图标 - 支持字符串、组件名或图标对象 */
  icon?: string | { component: string; props?: Record<string, unknown> };
  disabled?: boolean;
  route?: string;
  badge?: string | number;
  badgeType?: "primary" | "success" | "warning" | "danger" | "info";
  image?: string;
  children?: MenuItem[] | (() => Promise<MenuItem[]>);
  /** 额外的自定义 VNode 内容（渲染在标签右侧） */
  extra?: unknown;
  /** 权限标识 */
  permission?: string | string[];
  /** 是否隐藏 */
  hidden?: boolean;
  /** 内部标记：图标加载失败 */
  _iconError?: boolean;
  /** 内部标记：子菜单加载中 */
  _loading?: boolean;
  /** 原始数据引用（由 mapMenuItems 填充，供事件回调使用） */
  raw?: Record<string, unknown>;
}

/**
 * YdMenu 渲染期菜单项类型。
 *
 * 与 layout 的 `MenuItem`（`components/layout/layout/types.ts`）**不是同一个类型**：
 * 这里额外带 `badge` / `badgeType` / `image`，以及渲染期内部标记 `_iconError` / `_loading`。
 * 因为两者名字相同且都从组件 barrel 透出会造成 `export *` 名称冲突（静默丢符号），
 * 故对外以 `MenuRenderItem` 导出。
 */
export type MenuRenderItem = MenuItem;

/**
 * 生成首字母图标 SVG
 */
function generateInitialIcon(label: string): VNode {
  const initial = label.charAt(0).toUpperCase();

  return h(
    "svg",
    {
      width: "20",
      height: "20",
      viewBox: "0 0 24 24",
      fill: "none",
      class: "yd-menu__initial-icon",
    },
    [
      // 边框
      h("rect", {
        x: "2",
        y: "2",
        width: "20",
        height: "20",
        rx: "4",
        ry: "4",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: "1.5",
      }),
      // 文字
      h(
        "text",
        {
          x: "5", // 水平居中 (ViewBox中心)
          y: "13", // 垂直居中 (ViewBox中心)
          textAnchor: "middle", // 水平居中对齐
          dominantBaseline: "middle", // 垂直居中对齐
          fill: "currentColor",
          fontSize: "10", // 适合20x20图标的文字大小
          fontWeight: "bold",
          dy: "0.2em", // 垂直微调，确保文字在视觉上居中
        },
        initial,
      ),
    ],
  );
}

/**
 * 渲染图标 - 支持字符串图标、组件图标、URL图片图标，带加载失败回退
 * 可在任何 menu 子组件中安全调用（自动获取当前组件实例上下文）
 */
export function useRenderIcon() {
  const instance = getCurrentInstance();

  function renderIcon(
    icon?: string | { component: string; props?: Record<string, unknown> },
    item?: MenuItem,
  ): (() => VNode | string | null) | null {
    // 如果没有图标，生成首字母图标
    if (!icon && item) {
      return () => generateInitialIcon(item.label);
    }

    if (!icon) return null;

    // 1) URL 字符串 → 渲染为 <img>
    if (typeof icon === "string" && isUrl(icon)) {
      return () =>
        h("img", {
          src: icon,
          class: "yd-menu-icon-image",
          alt: "",
          onError: () => {
            if (item) item._iconError = true;
          },
        });
    }

    // 2) 对象格式 { component, props } → 通过 globalProperties 查找组件
    if (typeof icon === "object" && "component" in icon) {
      const componentName = (icon as { component: string }).component;
      const iconProps = (icon as { props?: Record<string, unknown> }).props || {};

      const globalComp = resolveGlobalComponent(instance?.appContext ?? null, componentName);

      if (globalComp) {
        return () =>
          h(globalComp, {
            ...(iconProps as Record<string, unknown>),
            onError: () => {
              if (item) item._iconError = true;
            },
          });
      }

      console.warn(`[YdAdmin] Icon component "${componentName}" not found in globalProperties`);
      if (item) item._iconError = true;
      return null;
    }

    // 3) 字符串格式 → 尝试从 globalProperties 查找组件
    if (typeof icon === "string") {
      const globalComp = resolveGlobalComponent(instance?.appContext ?? null, icon);
      if (globalComp) return () => h(globalComp);
      return () => icon;
    }

    return null;
  }

  return { renderIcon };
}
