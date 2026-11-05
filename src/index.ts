/**
 * yd-admin - 后台管理框架通用组件库
 * 统一导出入口
 */

// Components
export * from "./components/index.js";

// Composables
export * from "./composables/index.js";

// Utils
export * from "./utils/index.js";

// Types
export * from "./types/index.js";

// Styles
export * from "./styles/index.js";

// Constants
export * from "./constants/index.js";

// Stores
export * from "./stores/index.js";

// Locales
export * from "./locales/index.js";

// Resolver (for unplugin-vue-components)
export { YdAdminResolver } from "./resolver/index.js";

// Router (路由模块) - 使用命名空间避免冲突
import * as YdRouter from "./router/index.js";
export { YdRouter };

// Plugin (Vue Plugin default export)
export { default as YdAdmin } from "./plugin.js";
export type { YdAdminPluginOptions } from "./plugin.js";

// Default export for app.use(YdAdmin)
export { default } from "./plugin.js";
