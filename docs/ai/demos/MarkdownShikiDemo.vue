<script setup>
import { ref } from "vue";
import YdMarkdown from "../../../src/components/base/markdown/markdown.vue";

const content = ref(`YdMarkdown 的 \`highlighter="shiki"\` 走按需懒加载的代码高亮引擎：

\`\`\`ts
async function loadUser(id: string): Promise<User> {
  const res = await fetch(\`/api/users/\${id}\`);
  if (!res.ok) throw new Error("user not found");
  return res.json() as Promise<User>;
}
\`\`\`

行内代码如 \`Promise<User>\` 也会被一并着色。
`);
</script>

<template>
  <div class="ai-demo-box">
    <YdMarkdown :model-value="content" highlighter="shiki" />
  </div>
</template>

<style scoped>
.ai-demo-box {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  padding: 16px;
}
</style>
