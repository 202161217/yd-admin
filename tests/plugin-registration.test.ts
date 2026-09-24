/**
 * 全局注册守卫（运行时侧）
 *
 * `src/plugin.ts` 的安装循环对「没有 name 的组件」是静默跳过的，所以
 * `app.use(YdAdmin)` 会「看起来成功」但模板里 `<YdXxx>` 解析不到。
 * 静态侧由 `scripts/check-registration.js` 拦（pnpm guard），本测试从
 * **运行时**验证 `app.component()` 真的能取回每一个 barrel 导出的组件，
 * 两边互补：守卫查源码声明，测试查真实注册结果。
 */
import { describe, test, expect } from "vite-plus/test";
import { createApp } from "vue";
import YdAdmin from "../src/plugin";

import * as baseBarrel from "../src/components/base";
import * as formBarrel from "../src/components/form";
import * as layoutBarrel from "../src/components/layout";
import * as dataDisplayBarrel from "../src/components/data-display";
import * as navigationBarrel from "../src/components/navigation";
import * as feedbackBarrel from "../src/components/feedback";
import * as configProviderBarrel from "../src/components/config-provider";

const BARRELS: Record<string, Record<string, unknown>> = {
  base: baseBarrel as unknown as Record<string, unknown>,
  form: formBarrel as unknown as Record<string, unknown>,
  layout: layoutBarrel as unknown as Record<string, unknown>,
  "data-display": dataDisplayBarrel as unknown as Record<string, unknown>,
  navigation: navigationBarrel as unknown as Record<string, unknown>,
  feedback: feedbackBarrel as unknown as Record<string, unknown>,
  "config-provider": configProviderBarrel as unknown as Record<string, unknown>,
};

/** barrel 里所有 `YdXxx` 形式的导出名 */
const expectedNames: { name: string; category: string }[] = [];
for (const [category, barrel] of Object.entries(BARRELS)) {
  for (const key of Object.keys(barrel)) {
    if (/^Yd[A-Z][A-Za-z0-9]*$/.test(key)) expectedNames.push({ name: key, category });
  }
}

function createPluginApp() {
  const app = createApp({ render: () => null });
  app.use(YdAdmin);
  return app;
}

describe("YdAdmin 插件 — 全局注册", () => {
  test("barrel 导出的每个组件都能被 app.component() 取回", () => {
    const app = createPluginApp();
    const missing = expectedNames
      .filter(({ name }) => !app.component(name))
      .map(({ name, category }) => `${category}/${name}`);

    expect(expectedNames.length).toBeGreaterThan(100);
    expect(missing).toEqual([]);
  }, 30000);

  test("注册名与导出名一致（防止 defineOptions 写错名字）", () => {
    const app = createPluginApp();
    const mismatched: string[] = [];
    for (const { name } of expectedNames) {
      const comp = app.component(name) as { name?: string } | undefined;
      if (comp && comp.name !== name) {
        mismatched.push(`${name} → ${String(comp.name)}`);
      }
    }
    expect(mismatched).toEqual([]);
  }, 30000);

  test("安装命令式 API 与 locale 切换入口", () => {
    const app = createPluginApp();
    const globals = app.config.globalProperties as Record<string, unknown>;
    expect(globals.$message).toBeTruthy();
    expect(globals.$notice).toBeTruthy();
    expect(globals.$notification).toBeTruthy();
    expect(globals.$modal).toBeTruthy();
    expect(globals.$loadingBar).toBeTruthy();
    expect(typeof globals.$ydLocale).toBe("function");
  }, 30000);
});
