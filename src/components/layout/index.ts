// Layout components
export { default as YdSpace } from "./space/space.vue";
export { default as YdDivider } from "./divider/divider.vue";
export { default as YdSplit } from "./split/split.vue";
export { default as YdCrudPage } from "./crud-page/crud-page.vue";

// Layout system
export { default as YdLayout } from "./layout/layout.vue";
export { default as YdLayoutSidebar } from "./layout/layout-sidebar.vue";
export { default as YdLayoutHeader } from "./layout/layout-header.vue";
export { default as YdLayoutContent } from "./layout/layout-content.vue";
export { default as YdLayoutFooter } from "./layout/layout-footer.vue";

// Types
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
} from "./layout/types.js";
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
} from "./layout/types.js";
export type { CrudPageFilter, CrudPageButtonConfig, CrudPageAction } from "./crud-page/types.js";
