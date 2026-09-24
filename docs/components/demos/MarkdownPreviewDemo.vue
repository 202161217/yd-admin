<script setup>
import { ref } from "vue";
import YdMarkdown from "../../../src/components/base/markdown/markdown.vue";

const content = ref(`# Hello Markdown

这是一段 **Markdown** 内容，支持实时预览。

## 代码高亮

\`\`\`javascript
function greet(name) {
  console.log(\`Hello, \${name}!\`);
}
greet('World');
\`\`\`

## 列表

- 项目一
- 项目二
- 项目三

## 表格

| 名称 | 类型 | 说明 |
| ---- | ---- | ---- |
| id   | number | 编号 |
| name | string | 名称 |

> 这是一段引用文字。
`);
</script>

<template>
  <div class="markdown-preview-demo">
    <YdMarkdown v-model="content" editable />
  </div>
</template>

<style scoped>
.markdown-preview-demo {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  overflow: hidden;
}
</style>
