import DefaultTheme from "vitepress/theme";
import type { Theme } from "vitepress";
import type { App } from "vue";
import { useComponents } from "@vitepress-code-preview/container";
import DemoPreview from "./components/DemoPreview.vue";
import YdAdmin from "../../../src/plugin.ts";
import "../../../src/styles/tokens.css";

export default {
  ...DefaultTheme,
  enhanceApp({ app }: { app: App }) {
    useComponents(app, DemoPreview);
    // 全局注册组件库：文档页里的 <Yd*> 标签与 :::demo 代码围栏会编译成
    // 独立的虚拟模块，页面级 import 无法作用于它们，只能靠全局注册解析。
    app.use(YdAdmin, {});
  },
} satisfies Theme;
