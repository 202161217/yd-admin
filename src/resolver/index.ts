/**
 * yd-admin 按需导入解析器
 * 支持 unplugin-vue-components 自动导入
 *
 * 使用方式:
 * ```ts
 * // vite.config.ts
 * import Components from 'unplugin-vue-components/vite'
 * import { YdAdminResolver } from 'yd-admin/resolver'
 *
 * Components({
 *   resolvers: [YdAdminResolver()]
 * })
 * ```
 *
 * 样式按需（CSS 拆分，审计 #1）：
 *   - `yd-admin/tokens.css` —— 设计令牌，所有组件共享；同一说明符被 bundler 去重
 *   - `yd-admin/styles/<x>.css` —— 组件自有样式；依赖组件的样式由
 *     STYLE_MAP 的闭包清单以独立模块一并列出（零内联重复）
 *   清单由 scripts/build-styles.mjs 生成，check-registration.js 检查项 5 把关新鲜度。
 */

import { STYLE_ALIASES, STYLE_MAP } from "./style-map.generated";

// 定义解析器结果类型 (对齐 unplugin-vue-components 标准接口)
interface ResolverResult {
  importName: string;
  from: string;
  sideEffects?: string[];
}

// 定义解析器函数类型
type ComponentResolverFunc = (componentName: string) => ResolverResult | undefined;

// 设计令牌 —— 每个组件解析结果都带，bundler 对同一说明符只打包一份
const TOKENS_IMPORT = "yd-admin/tokens.css";

/**
 * 组件名 → 该组件需要的样式模块列表。
 * 有清单条目：令牌 + 依赖闭包各文件；无条目（零样式组件）：仅令牌。
 */
function styleSideEffects(componentName: string): string[] {
  const files = STYLE_MAP[componentName];
  return files ? [TOKENS_IMPORT, ...files.map((f) => `yd-admin/styles/${f}`)] : [TOKENS_IMPORT];
}

/**
 * YdAdmin 组件库解析器
 * 将 YdXxx 组件自动映射到 yd-admin 包
 */
export function YdAdminResolver(): ComponentResolverFunc {
  return (componentName: string): ResolverResult | undefined => {
    // 处理 Yd 开头的组件
    if (componentName.startsWith("Yd")) {
      return {
        importName: componentName,
        from: "yd-admin",
        sideEffects: styleSideEffects(componentName),
      };
    }

    // 处理全局组件: Message, Notification, Notice（命令式服务 → 承载样式的组件）
    const carrier = STYLE_ALIASES[componentName];
    if (carrier) {
      return {
        importName: componentName,
        from: "yd-admin",
        sideEffects: styleSideEffects(carrier),
      };
    }

    return undefined;
  };
}

export default YdAdminResolver;
