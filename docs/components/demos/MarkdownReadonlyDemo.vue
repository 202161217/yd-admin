<script setup>
import YdMarkdown from "../../../src/components/base/markdown/markdown.vue";

const content = `# Markdown 预览

这是一个 **只读预览** 模式的示例。

## 功能特性

- 支持 GFM 语法
- 代码高亮
- 表格渲染
- 任务列表

## 代码示例

\`\`\`typescript
interface User {
  id: number;
  name: string;
}

const user: User = { id: 1, name: 'Admin' };
\`\`\`

## 任务列表

- [x] 已完成任务
- [ ] 待办任务
- [ ] 另一个任务

| 属性 | 类型 | 默认值 |
| ---- | ---- | ------ |
| modelValue | string | '' |
| editable | boolean | false |
`;
</script>

<template>
  <div class="markdown-readonly-demo">
    <YdMarkdown :model-value="content" />
  </div>
</template>

<style scoped>
.markdown-readonly-demo {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  overflow: hidden;
}
</style>
