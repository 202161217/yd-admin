import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite-plus";
import vue from "@vitejs/plugin-vue";
import Components from "unplugin-vue-components/vite";
import { YdAdminResolver } from "../../src/resolver/index.ts";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root,
  envDir: fileURLToPath(new URL("../..", import.meta.url)),
  plugins: [
    vue(),
    Components({
      dirs: ["../../src/components"],
      extensions: ["vue"],
      dts: "./components.d.ts",
      resolvers: [YdAdminResolver()],
    }),
  ],
  resolve: {
    alias: {
      "yd-admin": fileURLToPath(new URL("../../src", import.meta.url)),
    },
  },
  build: {
    cssMinify: true,
  },
  staged: {
    "*": "vp check --fix",
  },
  lint: {
    options: {
      typeAware: true,
      typeCheck: false,
    },
  },
  fmt: {},
});
