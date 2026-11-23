// Layout components
export { default as YdSpace } from "./space/space.vue";
export { default as YdDivider } from "./divider/divider.vue";
export { default as YdSplit } from "./split/split.vue";
export { default as YdCrudPage } from "./crud-page/crud-page.vue";

// Layout system — 统一经 layout/layout/ barrel 导出
export {
  YdLayout,
  YdLayoutSidebar,
  YdLayoutHeader,
  YdLayoutContent,
  YdLayoutFooter,
} from "./layout/index.js";
export type {
  LayoutTheme,
  LayoutSize,
  Breakpoint,
  MenuItem,
  UserInfo,
  LayoutContext,
  WatermarkConfig,
  SettingItem,
  SettingItemType,
  MenuPreset,
  SettingsPreset,
  TabsPreset,
  TabItem,
  MenuFieldMapping,
  UserInfoFieldMapping,
} from "./layout/index.js";
export {
  DEFAULT_LAYOUT_SIZE,
  DEFAULT_SETTINGS,
  SETTINGS_PRESETS,
  MINIMAL_SETTINGS,
  MENU_PRESETS,
  TABS_PRESETS,
  DEFAULT_MENU_ITEMS,
  MINIMAL_MENU_ITEMS,
  DEFAULT_TABS,
  MINIMAL_TABS,
  BREAKPOINT_VALUES,
  LAYOUT_CONTEXT_KEY,
} from "./layout/index.js";
export type { CrudPageFilter, CrudPageButtonConfig, CrudPageAction } from "./crud-page/types.js";
