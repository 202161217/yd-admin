import DefaultTheme from "vitepress/theme";
import type { Theme } from "vitepress";
import type { App } from "vue";
import { useComponents } from "@vitepress-code-preview/container";
import DemoPreview from "./components/DemoPreview.vue";
import "../../../src/styles/tokens.css";

export default {
  ...DefaultTheme,
  enhanceApp({ app }: { app: App }) {
    useComponents(app, DemoPreview);
  },
} satisfies Theme;
