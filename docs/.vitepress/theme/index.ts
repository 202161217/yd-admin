import DefaultTheme from "vitepress/theme";
import type { Theme } from "vitepress";
import type { App } from "vue";
import { useComponents } from "@vitepress-code-preview/container";
import DemoPreview from "./components/DemoPreview.vue";
import ThemeToggle from "./playground/ThemeToggle.vue";
import PlaygroundApp from "./playground/PlaygroundApp.vue";
import PlaygroundLayout from "./playground/PlaygroundLayout.vue";
import PlaygroundForm from "./playground/PlaygroundForm.vue";
import PlaygroundDataDisplay from "./playground/PlaygroundDataDisplay.vue";
import PlaygroundNavigation from "./playground/PlaygroundNavigation.vue";
import TableEventsDemo from "./playground/TableEventsDemo.vue";
import TableResizeDemo from "./playground/TableResizeDemo.vue";
import ChatDemo from "./playground/ChatDemo.vue";
import AIComponentsDemo from "./playground/AIComponentsDemo.vue";
import KnowledgeGraphDemo from "./playground/KnowledgeGraphDemo.vue";
import PlaygroundAI from "./playground/PlaygroundAI.vue";
import YdAdmin from "../../../src/plugin.ts";
import "../../../src/styles/tokens.css";

export default {
  ...DefaultTheme,
  enhanceApp({ app }: { app: App }) {
    useComponents(app, DemoPreview);
    // 全局注册组件库：文档页里的 <Yd*> 标签与 :::demo 代码围栏会编译成
    // 独立的虚拟模块，页面级 import 无法作用于它们，只能靠全局注册解析。
    app.use(YdAdmin, {});
    // 全局注册 Playground 子组件（md 文件相对路径无法解析到真实文件）
    app.component("ThemeToggle", ThemeToggle);
    app.component("PlaygroundApp", PlaygroundApp);
    app.component("PlaygroundLayout", PlaygroundLayout);
    app.component("PlaygroundForm", PlaygroundForm);
    app.component("PlaygroundDataDisplay", PlaygroundDataDisplay);
    app.component("PlaygroundNavigation", PlaygroundNavigation);
    app.component("TableEventsDemo", TableEventsDemo);
    app.component("TableResizeDemo", TableResizeDemo);
    app.component("ChatDemo", ChatDemo);
    app.component("AIComponentsDemo", AIComponentsDemo);
    app.component("KnowledgeGraphDemo", KnowledgeGraphDemo);
    app.component("PlaygroundAI", PlaygroundAI);
  },
} satisfies Theme;
