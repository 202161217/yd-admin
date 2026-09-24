/// <reference types="vite/client" />

/**
 * Vite 环境变量类型扩展
 * 注意: 原先的 vite-env.d.ts 已合并至此文件
 */

interface ImportMetaEnv {
  readonly VITE_STORAGE_KEY: string;
  readonly VITE_CRYPTO_SALT: string;
  readonly VITE_SESSION_STORAGE_KEY: string;
  readonly DEV: boolean;
  readonly PROD: boolean;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
  glob: (patterns: string | string[], options?: object) => Record<string, () => Promise<unknown>>;
}

declare module "*.vue" {
  import type { DefineComponent } from "vue";
  const component: DefineComponent<object, object, unknown>;
  export default component;
}

declare module "*.css";
