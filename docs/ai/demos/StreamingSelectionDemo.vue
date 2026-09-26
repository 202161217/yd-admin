<script setup>
/**
 * 场景 1：长回答流式渲染时，用户已经划好的选区不能丢。
 *
 * 这是块级增量渲染（R6）最容易被回退破坏的行为：如果实现改成「每个分片都
 * 整块替换 innerHTML」，那么 DOM 节点会被整体换掉，选区锚点随之脱离文档、
 * 选区立刻塌缩 —— 用户正划着词就被打断，且**不报任何错**。
 *
 * 演示里把选区状态直接暴露成可读的 DOM 属性（`data-sel-length` /
 * `data-sel-alive`），既方便人肉观察，也让真机脚本能断言。
 */
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import YdStreamingMarkdown from "../../../src/components/base/streaming-markdown/streaming-markdown.vue";

/** 刻意写长：保证流式期间有足够时间让「早期块」稳定下来 */
const FULL_TEXT = `# 季度经营分析

本季度整体表现平稳，营收环比增长 **12.4%**，其中订阅收入贡献了主要增量。

## 收入结构

- 订阅收入：¥4,280 万，环比 +18.2%
- 一次性交付：¥1,140 万，环比 -3.1%
- 增值服务：¥620 万，环比 +6.7%

订阅占比首次超过七成，说明收入质量在改善。

## 成本与毛利

毛利率维持在 68% 左右，主要成本项是算力与带宽。算力单价本季度下降了约 9%，
抵消了用量增长带来的成本压力。

## 留存

次月留存 84.1%，较上季度提升 1.8 个百分点。企业客户留存明显好于个人客户，
这与我们去年调整的交付策略一致。

## 风险

1. 大客户集中度仍然偏高，前五大客户占收入 31%；
2. 算力单价虽然下降，但用量增速更快，长期成本压力仍在；
3. 竞品在价格上持续施压，需要关注毛利空间。

## 下季度重点

把交付周期从平均 11 天压到 8 天以内，同时把企业客户的续约率提到 90% 以上。

> 提示：上面这些块在流式过程中会**逐块稳定**。请先在已经稳定的段落里划选一段文字，
> 然后观察右侧状态——选区长度不变、锚点仍在文档里，说明增量渲染没有重建 DOM。
`;

const content = ref("");
const streaming = ref(false);
const cursor = ref(0);
const selText = ref("");
const selAlive = ref(false);
let timer = null;

const CHUNK_CHARS = 10;
const CHUNK_INTERVAL = 55;

function stopStreaming() {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
  streaming.value = false;
}

function startStreaming() {
  stopStreaming();
  if (cursor.value >= FULL_TEXT.length) cursor.value = 0;
  streaming.value = true;
  timer = setInterval(() => {
    cursor.value = Math.min(cursor.value + CHUNK_CHARS, FULL_TEXT.length);
    content.value = FULL_TEXT.slice(0, cursor.value);
    if (cursor.value >= FULL_TEXT.length) stopStreaming();
  }, CHUNK_INTERVAL);
}

function reset() {
  stopStreaming();
  cursor.value = 0;
  content.value = "";
  selText.value = "";
  selAlive.value = false;
}

/** 采样当前选区：长度 + 锚点是否还挂在文档上 */
function sampleSelection() {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
    selText.value = "";
    selAlive.value = false;
    return;
  }
  selText.value = selection.toString();
  selAlive.value = Boolean(selection.anchorNode && selection.anchorNode.isConnected);
}

// 每个分片落地后再采样：DOM 补丁发生在 nextTick，采样必须晚于它
watch(content, async () => {
  await nextTick();
  sampleSelection();
});

onMounted(() => {
  startStreaming();
});

onBeforeUnmount(stopStreaming);
</script>

<template>
  <div class="ai-demo-box" data-verify="streaming-selection">
    <YdStreamingMarkdown :content="content" :streaming="streaming" :final="!streaming" />

    <div class="ai-demo-row">
      <button type="button" class="ai-demo-btn" data-verify="ss-start" @click="startStreaming">
        开始流式
      </button>
      <button type="button" class="ai-demo-btn" data-verify="ss-reset" @click="reset">重置</button>
      <span
        class="ai-demo-status"
        data-verify="ss-status"
        :data-sel-length="selText.length"
        :data-sel-alive="String(selAlive)"
        :data-streaming="String(streaming)"
      >
        选区 {{ selText.length }} 字 · 锚点仍挂载：{{ selAlive ? "是" : "否" }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.ai-demo-box {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  padding: 16px;
}
.ai-demo-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}
.ai-demo-btn {
  padding: 6px 12px;
  border: 1px solid var(--vp-c-border);
  border-radius: 6px;
  cursor: pointer;
}
.ai-demo-status {
  font-size: 12px;
  opacity: 0.75;
}
</style>
