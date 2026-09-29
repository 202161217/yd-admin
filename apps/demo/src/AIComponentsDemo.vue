<template>
  <div class="ai-demo">
    <section class="ai-demo-block">
      <h4 class="ai-demo-title">Artifacts 生成式画布</h4>
      <YdArtifactsPanel :artifacts="artifacts" />
    </section>

    <section class="ai-demo-block">
      <h4 class="ai-demo-title">ThoughtChain 思维链</h4>
      <YdThoughtChain :items="thoughts" title="推理过程" />
    </section>

    <section class="ai-demo-block">
      <h4 class="ai-demo-title">Mermaid 图表</h4>
      <YdMermaid code="graph TD; A[需求] --> B[方案]; B --> C[实现]" />
    </section>

    <section class="ai-demo-block">
      <h4 class="ai-demo-title">FileManager 文件管理器</h4>
      <YdFileManager :data="files" style="height: 280px" />
    </section>

    <section class="ai-demo-block">
      <h4 class="ai-demo-title">GenerativeUI 工具可交互 UI</h4>
      <YdGenerativeUi :calls="toolCalls" />
    </section>
  </div>
</template>

<script setup lang="ts">
import {
  YdArtifactsPanel,
  YdThoughtChain,
  YdMermaid,
  YdFileManager,
  YdGenerativeUi,
} from "yd-admin";
import type { ArtifactItem } from "../../../src/components/data-display/artifact/types";
import type { ThoughtNode } from "../../../src/components/base/thought-chain/types";
import type { FileItem } from "../../../src/components/base/file-manager/types";
import type { AiToolCall } from "../../../src/composables/use-chat";

const artifacts: ArtifactItem[] = [
  {
    id: "a1",
    title: "Counter.vue",
    type: "code",
    language: "vue",
    content:
      '\u003cscript setup>\nconst n = ref(0)\n\u003c/script>\n<template><button @click="n++">{{ n }}</button></template>',
  },
  {
    id: "m1",
    title: "README",
    type: "markdown",
    content: "# 示例\n\n这是一个 **Artifact** 文档。",
  },
  {
    id: "h1",
    title: "Preview",
    type: "html",
    content: "<h1 style='padding:16px'>HTML 沙箱预览</h1>",
  },
];

const thoughts: ThoughtNode[] = [
  {
    id: "1",
    title: "分析需求",
    status: "success",
    children: [
      { id: "1-1", title: "拆解任务", status: "running" },
      { id: "1-2", title: "检索资料", status: "pending" },
    ],
  },
  { id: "2", title: "生成代码", status: "error" },
];

const files: FileItem[] = [
  {
    id: "f1",
    name: "src",
    type: "folder",
    children: [
      { id: "f1-1", name: "index.ts", type: "file", size: 120 },
      { id: "f1-2", name: "app.vue", type: "file", size: 340 },
    ],
  },
  { id: "f2", name: "readme.md", type: "file", size: 80 },
];

const toolCalls: AiToolCall[] = [
  { name: "search", arguments: { q: "vue" }, status: "success", output: "3 results" },
  {
    name: "unknown-tool",
    arguments: { a: 1 },
    status: "running",
  },
];
</script>

<style scoped>
.ai-demo {
  display: flex;
  flex-direction: column;
  gap: var(--yd-spacing-lg);
}

.ai-demo-block {
  display: flex;
  flex-direction: column;
  gap: var(--yd-spacing-md);
}

.ai-demo-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--yd-text-default);
}
</style>
