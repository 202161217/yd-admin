/**
 * Icon registry — re-exports from the canonical icon registry
 * in src/components/base/icon/registry.ts
 *
 * Kept for backward compatibility. New code should import directly
 * from "yd-admin" or from "src/components/base/icon/registry".
 */
export { registerIcon, getIcon, getIconRegistry } from "../components/base/icon/registry";

/**
 * Check if a string is a URL or allowed relative path (for icon sources)
 * 安全: data URI 仅允许安全的图片 MIME 类型，阻止 SVG+script 等 XSS 载荷
 */
export function isUrl(str: string): boolean {
  if (!str) return false;
  // Standard URL patterns
  if (/^https?:\/\//.test(str)) return true;
  // Allowed relative paths (from icon testing)
  if (/^\/(assets|src|images)\//.test(str)) return true;
  // data URIs — only allow safe raster image types (no SVG to prevent XSS)
  if (/^data:image\/(png|jpe?g|gif|webp|avif|bmp|ico);/.test(str)) return true;
  return false;
}

/**
 * Resolve a global component from appContext
 * Supports Vue 3.3+ globalProperties.$ namespace and direct globalProperties
 */
export function resolveGlobalComponent(
  appContext:
    | {
        app?: { config?: { globalProperties?: Record<string, unknown> } };
        config?: { globalProperties?: Record<string, unknown> };
      }
    | null
    | undefined,
  name: string,
): unknown {
  if (!appContext) return null;
  const gp =
    appContext.app?.config?.globalProperties ?? appContext.config?.globalProperties ?? null;
  if (!gp) return null;
  // Vue 3.3+ registers global components under $ namespace
  if (gp.$ && typeof gp.$ === "object" && name in (gp.$ as Record<string, unknown>)) {
    return (gp.$ as Record<string, unknown>)[name];
  }
  // Direct globalProperties lookup (Vue 3.3- fallback)
  if (name in gp) {
    return gp[name];
  }
  return null;
}
