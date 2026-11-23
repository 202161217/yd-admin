// Layout 核心组件 barrel
export { default as YdLayout } from "./layout.vue";
export { default as YdLayoutSidebar } from "./layout-sidebar.vue";
export { default as YdLayoutHeader } from "./layout-header.vue";
export { default as YdLayoutContent } from "./layout-content.vue";
export { default as YdLayoutFooter } from "./layout-footer.vue";
// YdLayoutSettings 是 layout 内部子组件，不对外暴露

// Types & Constants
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
} from "./types.js";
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
} from "./types.js";
