import type { ComputedRef, InjectionKey } from "vue";

/**
 * 响应式断点类型
 * - xs: <576px 手机
 * - sm: ≥576px 平板竖屏
 * - md: ≥768px 平板横屏
 * - lg: ≥992px 桌面
 * - xl: ≥1200px 大桌面
 * - xxl: ≥1400px 超大桌面
 */
export type { Breakpoint } from "../../../constants/breakpoints";

/**
 * 断点阈值映射（px）
 */
export { BREAKPOINT_VALUES } from "../../../constants/breakpoints";

/**
 * Layout 尺寸配置
 */
export interface LayoutSize {
  /** 侧边栏宽度 */
  siderWidth: number;
  /** 折叠后侧边栏宽度 */
  siderCollapsedWidth: number;
  /** 头部高度 */
  headerHeight: number;
}

/**
 * 布局主题（明暗模式 + 企业主题）
 * - corporate: 企业主题（侧边栏深蓝 + 浅色头部 + 内容区浅色，见 themes.css 的 [data-theme="corporate"]）
 */
export type LayoutTheme = "light" | "dark" | "corporate";

/**
 * 默认菜单数据
 */
export const DEFAULT_LAYOUT_SIZE: LayoutSize = {
  siderWidth: 200,
  siderCollapsedWidth: 48,
  headerHeight: 40,
};

/**
 * 字段映射配置 - 用于将后端数据字段映射到组件期望的字段名
 */
export interface MenuFieldMapping {
  /** 唯一标识字段名，默认 'id' */
  id?: string;
  /** 显示标题字段名，默认 'name' */
  name?: string;
  /** 图标字段名，默认 'icon' */
  icon?: string;
  /** 路由路径字段名，默认 'path' */
  path?: string;
  /** 子菜单字段名，默认 'children' */
  children?: string;
  /** 图片字段名，默认 'image' */
  image?: string;
  /** 元数据字段名，默认 'meta' */
  meta?: string;
  /** 禁用字段名，默认 'disabled' */
  disabled?: string;
  /** 排序字段名，默认 'order' */
  order?: string;
}

/** 默认字段映射 */
export const DEFAULT_FIELD_MAPPING: Required<MenuFieldMapping> = {
  id: "id",
  name: "name",
  icon: "icon",
  path: "path",
  children: "children",
  image: "image",
  meta: "meta",
  disabled: "disabled",
  order: "order",
};

/**
 * 用户信息字段映射
 */
export interface UserInfoFieldMapping {
  /** 用户名，默认 'name' */
  name?: string;
  /** 头像URL，默认 'avatar' */
  avatar?: string;
  /** 部门，默认 'department' */
  department?: string;
  /** 邮箱，默认 'email' */
  email?: string;
}

/** 默认用户信息字段映射 */
export const DEFAULT_USERINFO_MAPPING: Required<UserInfoFieldMapping> = {
  name: "name",
  avatar: "avatar",
  department: "department",
  email: "email",
};

/** 菜单项 */
export interface MenuItem {
  /** 唯一标识 */
  key: string;
  /** 显示标题 */
  label: string;
  /** 图标 - 支持字符串、组件名或图标对象 */
  icon?: string | { component: string; props?: Record<string, unknown> };
  /** 子菜单（支持同步数组或异步加载函数） */
  children?: MenuItem[] | (() => Promise<MenuItem[]>);
  /** 额外的自定义 VNode 内容（渲染在标签右侧） */
  extra?: unknown;
  /**
   * 徽标内容（数字或短文本）。
   *
   * ⚠️ layout 自身不渲染它 —— `layout-sidebar.vue` 把 `menuItems` 透传给 `YdMenu`，
   * 由 `navigation/menu/menu-item-content.vue` 渲染成 `yd-menu__badge--{type}`。
   * 此前该字段漏声明，导致「运行时能渲染、编译期 TS2353 拦截」的类型盲区
   * （同 `badgeType`）。`YdMenu` 侧的同名字段在 `use-menu-renderer.ts`。
   */
  badge?: string | number;
  /** 徽标配色，默认 `primary`。语义同 `YdMenu` 的 `badgeType` */
  badgeType?: "primary" | "success" | "warning" | "danger" | "info";
  /** 是否禁用 */
  disabled?: boolean;
  /** 路由路径（用于面包屑和路由集成） */
  path?: string;
  /** 路由配置（用于 vue-router） */
  route?: string | Record<string, unknown>;
  /** 权限标识（需要拥有的权限才能显示） */
  permission?: string | string[];
  /** 角色标识（需要拥有的角色才能显示） */
  roles?: string[];
  /** 是否隐藏（不显示但保留路径） */
  hidden?: boolean;
  /** 是否新窗口打开 */
  external?: boolean;
  /** 打开方式 */
  target?: "_blank" | "_self" | "_parent" | "_top";
  /** 描述/提示 */
  description?: string;
  /** 原始数据引用（保留从后端传入的完整数据，供消费端事件回调使用） */
  raw?: Record<string, unknown>;
}

/** 用户权限（规范定义收口于 src/types/user.ts，此处转发保持既有导入路径不变） */
export type { UserPermissions } from "../../../types";

/** 用户信息 */
export interface UserInfo {
  /** 用户名 */
  name: string;
  /** 头像 */
  avatar?: string;
  /** 角色 */
  role?: string;
}

/** 布局上下文 */
export interface LayoutContext {
  /** 是否折叠 */
  collapsed: boolean;
  /** 主题 */
  theme: LayoutTheme;
  /** 切换折叠 */
  toggleCollapsed: () => void;
  /** 设置折叠 */
  setCollapsed: (collapsed: boolean) => void;
}

/** Layout context injection key */
// ⚠️ 类型必须是 `InjectionKey<ComputedRef<LayoutContext>>` —— layout.vue provide 的
// 是一个 computed（响应式），不是裸对象。此前只写 `Symbol("layoutContext")`，
// TS 推断成 `symbol`，消费者 `inject()` 拿到 `unknown` 或按 LayoutContext 使用，
// 运行时读到的是 ref 对象本身，`.collapsed` 恒为 undefined。
export const LAYOUT_CONTEXT_KEY: InjectionKey<ComputedRef<LayoutContext>> = Symbol("layoutContext");

/** 水印配置 */
export interface WatermarkConfig {
  /** 水印内容（文本或图片URL） */
  content?: string;
  /** 图片水印源 */
  image?: string;
  /** 图片宽度 */
  imageWidth?: number;
  /** 图片高度 */
  imageHeight?: number;
  /** 文字大小 */
  fontSize?: number;
  /** 文字颜色 */
  fontColor?: string;
  /** 文字字体 */
  fontFamily?: string;
  /** 文字粗细 */
  fontWeight?: number | string;
  /** 水印旋转角度 */
  rotate?: number;
  /** 水印透明度 */
  opacity?: number;
  /** 水印间距（水平） */
  gapX?: number;
  /** 水印间距（垂直） */
  gapY?: number;
  /** 水印偏移（水平） */
  offsetX?: number;
  /** 水印偏移（垂直） */
  offsetY?: number;
  /** 水印位置 */
  position?: "left" | "center" | "right";
  /** 是否铺满 */
  tiled?: boolean;
  /** 水印层级 */
  zIndex?: number;
  /** 是否可见 */
  visible?: boolean;
}

/**
 * 菜单预设类型
 */
export type MenuPreset = "default" | "minimal" | "full" | "none";

/**
 * 设置预设类型
 */
export type SettingsPreset = "default" | "minimal" | "full" | "none";

/**
 * 标签页预设类型
 */
export type TabsPreset = "default" | "minimal" | "full" | "none";

/**
 * 设置项类型
 */
export type SettingItemType =
  | "theme"
  | "fontSize"
  | "siderWidth"
  | "collapsed"
  | "waterfall"
  | "footerText"
  | "custom";

/**
 * 设置项
 */
export interface SettingItem {
  /** 唯一标识 */
  key: string;
  /** 显示标签 */
  label: string;
  /** 设置类型 */
  type: SettingItemType;
  /** 自定义组件 slot 名称（当 type 为 custom 时使用） */
  slot?: string;
  /** 权限/条件控制（可显示的条件） */
  visible?: boolean;
}

/**
 * 标签页项
 */
export interface TabItem {
  /** 唯一标识 */
  key: string;
  /** 显示标题 */
  label: string;
  /** 图标 */
  icon?: string;
  /** 悬停提示内容 */
  description?: string;
  /** 路由路径 */
  path?: string;
  /** 关闭是否刷新（刷新后重新恢复） */
  reload?: boolean;
  /** 是否可关闭 */
  closable?: boolean;
  /** 是否禁用 */
  disabled?: boolean;
  /** 懒加载组件 */
  component?: string;
  /** 是否禁用悬停提示框（默认 false，为 true 时鼠标悬停不显示 tooltip） */
  tooltipDisabled?: boolean;
  /** 悬停提示框中是否显示刷新按钮（默认 true，需 tooltipDisabled 不为 true） */
  tooltipRefresh?: boolean;
  /** 悬停提示框中是否显示关闭按钮（默认 true，需 tooltipDisabled 不为 true 且 closable 为 true） */
  tooltipClose?: boolean;
  /** 右键菜单项配置，不传则显示全部默认项（刷新/关闭/关闭右侧/关闭其他/关闭全部/全屏）
   * 可以是固定的 action 数组，也可以是动态生成函数 */
  contextMenu?:
    | ("refresh" | "close" | "closeRight" | "closeOthers" | "closeAll" | "fullscreen")[]
    | ((
        tab: TabItem,
      ) => ("refresh" | "close" | "closeRight" | "closeOthers" | "closeAll" | "fullscreen")[]);
}

/**
 * 默认设置项列表
 */
export const DEFAULT_SETTINGS: SettingItem[] = [
  { key: "theme", label: "主题", type: "theme" },
  { key: "fontSize", label: "字体大小", type: "fontSize" },
  { key: "siderWidth", label: "侧边栏宽度", type: "siderWidth" },
  { key: "collapsed", label: "折叠侧边栏", type: "collapsed" },
  { key: "waterfall", label: "菜单模式", type: "waterfall" },
];

/**
 * 最小化设置
 */
export const MINIMAL_SETTINGS: SettingItem[] = [{ key: "theme", label: "主题", type: "theme" }];

/**
 * 设置预设映射
 */
export const SETTINGS_PRESETS: Record<SettingsPreset, SettingItem[]> = {
  default: DEFAULT_SETTINGS,
  minimal: MINIMAL_SETTINGS,
  full: DEFAULT_SETTINGS,
  none: [],
};

/**
 * 示例菜单数据 - 通用管理后台
 */
export const DEFAULT_MENU_ITEMS: MenuItem[] = [
  {
    key: "dashboard",
    label: "工作台",
    icon: "home",
    path: "/dashboard",
  },
  {
    key: "system",
    label: "系统管理",
    icon: "setting",
    children: [
      {
        key: "system-user",
        label: "用户管理",
        path: "/system/user",
        children: [
          { key: "system-user-list", label: "用户列表", path: "/system/user/list" },
          { key: "system-user-add", label: "新增用户", path: "/system/user/add" },
          { key: "system-user-role", label: "角色分配", path: "/system/user/role" },
        ],
      },
      {
        key: "system-menu",
        label: "菜单管理",
        path: "/system/menu",
        children: [
          { key: "system-menu-list", label: "菜单列表", path: "/system/menu/list" },
          { key: "system-menu-add", label: "新增菜单", path: "/system/menu/add" },
        ],
      },
      {
        key: "system-role",
        label: "角色管理",
        path: "/system/role",
      },
    ],
  },
  {
    key: "content",
    label: "内容管理",
    icon: "file-text",
    children: [
      {
        key: "content-article",
        label: "文章管理",
        path: "/content/article",
        children: [
          { key: "content-article-list", label: "文章列表", path: "/content/article/list" },
          { key: "content-article-add", label: "发布文章", path: "/content/article/add" },
          { key: "content-article-category", label: "分类管理", path: "/content/article/category" },
        ],
      },
      {
        key: "content-comment",
        label: "评论管理",
        path: "/content/comment",
        children: [
          { key: "content-comment-list", label: "评论列表", path: "/content/comment/list" },
          { key: "content-comment-audit", label: "评论审核", path: "/content/comment/audit" },
        ],
      },
    ],
  },
  {
    key: "order",
    label: "订单管理",
    icon: "order",
    children: [
      { key: "order-list", label: "订单列表", path: "/order/list" },
      { key: "order-refund", label: "退款管理", path: "/order/refund" },
    ],
  },
];

/**
 * 最小化菜单
 */
export const MINIMAL_MENU_ITEMS: MenuItem[] = [
  { key: "home", label: "首页", icon: "home", path: "/" },
];

/**
 * 菜单预设映射
 */
export const MENU_PRESETS: Record<MenuPreset, MenuItem[]> = {
  default: DEFAULT_MENU_ITEMS,
  minimal: MINIMAL_MENU_ITEMS,
  full: DEFAULT_MENU_ITEMS,
  none: [],
};

/**
 * 示例标签页数据
 */
export const DEFAULT_TABS: TabItem[] = [
  { key: "home", label: "工作台", path: "/dashboard", closable: false },
];

/**
 * 最小化标签页
 */
export const MINIMAL_TABS: TabItem[] = [];

/**
 * 标签页预设映射
 */
export const TABS_PRESETS: Record<TabsPreset, TabItem[]> = {
  default: DEFAULT_TABS,
  minimal: MINIMAL_TABS,
  full: DEFAULT_TABS,
  none: [],
};
