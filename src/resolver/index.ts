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
 */

// 定义解析器结果类型 (对齐 unplugin-vue-components 标准接口)
interface ResolverResult {
  importName: string;
  from: string;
  sideEffects?: string[];
}

// 定义解析器函数类型
type ComponentResolverFunc = (componentName: string) => ResolverResult | undefined;

// 需要引入样式的组件前缀
const STYLE_IMPORT = "yd-admin/style.css";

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
        sideEffects: [STYLE_IMPORT],
      };
    }

    // 处理全局组件: Message, Notification
    if (componentName === "Message" || componentName === "Notification") {
      return {
        importName: componentName,
        from: "yd-admin",
        sideEffects: [STYLE_IMPORT],
      };
    }

    return undefined;
  };
}

export default YdAdminResolver;
