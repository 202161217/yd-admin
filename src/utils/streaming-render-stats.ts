/**
 * 流式渲染性能计数器（R6 闸门）—— 已并入 `markdown-render-stats`。
 *
 * 保留此文件只是为了让既有 import 路径（`streaming-markdown.vue`、
 * `tests/streaming-block-render.test.ts`）继续可用；新代码请直接用
 * `markdown-render-stats`。两者指向**同一个对象**，重置互不影响彼此。
 */
export {
  streamingRenderStats,
  recordStreamingParseCall,
  resetStreamingRenderStats,
} from "./markdown-render-stats.js";
