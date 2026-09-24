/**
 * highlight.js 精简包的类型声明
 * ============================================================
 * `highlight.js/lib/common` 仅包含 46 种常用语言，显著减小按需加载体积。
 * 原包 exports map 只为根路径（"."）提供 types，此处为子路径补一个
 * 与根包同构的 default 导出声明，规避 strict TS 的模块解析报错。
 */
declare module "highlight.js/lib/common" {
  import hljs from "highlight.js";
  export default hljs;
}
