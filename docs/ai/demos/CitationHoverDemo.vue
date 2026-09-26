<script setup>
/**
 * 场景 4：行内引用 `[n]` 的 hover / 键盘聚焦预览卡。
 *
 * 预览卡 Teleport 到 `body`，且**只放文本、不放可点击元素** —— `role="tooltip"`
 * 的语义前提就是内容非交互，否则键盘用户会聚焦进卡片内部却无法用 `Escape` 退出。
 * 鼠标 `mouseenter` 与键盘 `focusin` 等价生效（WAI-ARIA 要求 hover 与 focus 等价）。
 *
 * 这里挂一个只监听 `body` 直接子节点的 MutationObserver，把「卡片是否展开」
 * 反映到状态行上，既方便观察也让真机脚本可以断言。
 */
import { onBeforeUnmount, onMounted, ref } from "vue";
import YdInlineCitation from "../../../src/components/base/inline-citation/inline-citation.vue";

const sources = [
  {
    index: 1,
    title: "2026 Q3 经营分析",
    summary: "订阅收入环比 +18.2%，占总收入 71%，收入质量持续改善。",
    url: "https://example.com/q3-report",
  },
  {
    index: 2,
    title: "客户留存白皮书",
    summary: "企业客户次月留存 91%，显著高于个人客户。",
    url: "https://example.com/retention",
  },
];

const previewOpen = ref(false);
const previewText = ref("");
let observer = null;

function syncPreview() {
  const card = document.querySelector(".yd-inline-citation__preview");
  previewOpen.value = Boolean(card);
  previewText.value = card ? (card.textContent ?? "").trim() : "";
}

onMounted(() => {
  // 预览卡是 body 的直接子节点（Teleport），故不必 subtree
  observer = new MutationObserver(syncPreview);
  observer.observe(document.body, { childList: true });
  syncPreview();
});

onBeforeUnmount(() => {
  observer?.disconnect();
  observer = null;
});
</script>

<template>
  <div class="ai-demo-box" data-verify="citation-hover">
    <p class="ai-demo-prose">
      本季度订阅收入环比增长 12.4%<YdInlineCitation
        v-bind="sources[0]"
      />，企业客户贡献了主要增量<YdInlineCitation v-bind="sources[1]" />。把鼠标移到角标上、或用
      <kbd>Tab</kbd> 聚焦，都会弹出预览卡。
    </p>

    <span
      class="ai-demo-status"
      data-verify="ch-status"
      :data-preview-open="String(previewOpen)"
      :data-preview-text="previewText"
    >
      预览卡：{{ previewOpen ? "已展开" : "未展开" }}
    </span>
  </div>
</template>

<style scoped>
.ai-demo-box {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  padding: 16px;
}
.ai-demo-prose {
  margin: 0 0 12px;
  line-height: 1.9;
}
.ai-demo-status {
  font-size: 12px;
  opacity: 0.75;
}
</style>
