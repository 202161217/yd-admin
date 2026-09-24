/**
 * yd-admin - 后台管理框架通用组件库
 * 统一导出入口
 */

// Components
export * from "./components/index.ts";

// Composables
export * from "./composables/index.ts";

// Utils
export * from "./utils/index.ts";

// Types
export * from "./types/index.ts";

// Styles
export * from "./styles/index.ts";

// Constants
export * from "./constants/index.ts";

// Directives
export * from "./directives/index.ts";

// Stores
export * from "./stores/index.ts";

// Locales
export * from "./locales/index.ts";

// Resolver (for unplugin-vue-components)
export { YdAdminResolver } from "./resolver/index.ts";

// Router (路由模块) - 使用命名空间避免冲突
import * as YdRouter from "./router/index.js";
export { YdRouter };

// Plugin (Vue Plugin default export)
export { default as YdAdmin } from "./plugin.ts";
export type { YdAdminPluginOptions } from "./plugin.ts";

// Default export for app.use(YdAdmin)
export { default } from "./plugin.ts";
