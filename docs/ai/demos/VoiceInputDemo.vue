<script setup>
/**
 * 场景 5：语音链路 —— 录音 + 识别，识别不可用时**降级为纯附件**。
 *
 * `VoiceChatResult.fallbackToAttachment === true` 表示这次没有可用文本
 * （环境没有 Web Speech，或没开 `transcribe`），调用方应把 `blob` 当附件发出去，
 * 而不是把空串当成用户输入。识别是**加分项**：它任何一步失败都不该让录音白录。
 */
import { onMounted, onUnmounted, ref, watch } from "vue";
import YdVoiceInput from "../../../src/components/base/voice-input/voice-input.vue";

const recording = ref(false);
const resultText = ref("");
const fallbackToAttachment = ref(false);
const blobSize = ref(0);
const duration = ref(0);
const errorText = ref("");
const speechSupported = ref(false);

/**
 * 录音期间「已经录了多久」的活探针（秒，0 表示未在录）。
 *
 * ⚠️ 这不是页面装饰，是**核验脚本的同步点**：`blobSize` 只在 `stop` 之后才有值，
 * 「等到真的录出数据再停」就必须有一个录音期间就存在的信号。
 * 拿它而不是等固定时长，是因为全新 profile 的首轮 `getUserMedia` + 编码器协商
 * 明显更慢（实测同是等 1200ms：首轮 0 字节，第二三轮 11~12KB）——
 * 固定等待会让测量窗口被一次性开销整段吃掉。
 */
const liveSeconds = ref(0);
let liveTimer = null;

function clearLiveTimer() {
  if (liveTimer) clearInterval(liveTimer);
  liveTimer = null;
}

watch(recording, (value) => {
  clearLiveTimer();
  if (!value) return;
  liveSeconds.value = 0;
  liveTimer = setInterval(() => (liveSeconds.value += 1), 1000);
});

onUnmounted(clearLiveTimer);

onMounted(() => {
  speechSupported.value = Boolean(
    window.SpeechRecognition || window.webkitSpeechRecognition || false,
  );
});

function handleStop(payload) {
  resultText.value = payload.text ?? "";
  fallbackToAttachment.value = Boolean(payload.fallbackToAttachment);
  blobSize.value = payload.blob?.size ?? 0;
  duration.value = Number.isFinite(payload.duration) ? payload.duration : 0;
  recording.value = false;
}

function handleError(message) {
  errorText.value = message;
  recording.value = false;
}
</script>

<template>
  <div class="ai-demo-box" data-verify="voice-input">
    <YdVoiceInput
      v-model:recording="recording"
      transcribe
      @stop="handleStop"
      @error="handleError"
    />

    <p class="ai-demo-result">
      <template v-if="resultText">
        识别文本：<strong>{{ resultText }}</strong>
      </template>
      <template v-else-if="blobSize > 0">
        未产出文本（已降级为纯附件），录音 {{ blobSize }} 字节 / {{ duration.toFixed(1) }} 秒。
      </template>
      <template v-else> 还没有录音结果。 </template>
    </p>

    <span
      class="ai-demo-status"
      data-verify="vi-status"
      :data-recording="String(recording)"
      :data-speech-supported="String(speechSupported)"
      :data-fallback="String(fallbackToAttachment)"
      :data-text-length="resultText.length"
      :data-blob-size="blobSize"
      :data-live-seconds="liveSeconds"
      :data-error="errorText"
    >
      录音：{{ recording ? "进行中" : "空闲" }} · 识别能力：{{
        speechSupported ? "可用" : "不可用"
      }}
    </span>
  </div>
</template>

<style scoped>
.ai-demo-box {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  padding: 16px;
}
.ai-demo-result {
  margin: 12px 0 8px;
  min-height: 22px;
}
.ai-demo-status {
  font-size: 12px;
  opacity: 0.75;
}
</style>
