<template>
  <div :class="classes" role="group" :aria-label="t('voiceInput.label')">
    <!-- 录音按钮 -->
    <button
      type="button"
      :class="[ns.e('btn'), isRecording && ns.e('btn--recording')]"
      :disabled="disabled"
      :aria-label="isRecording ? t('voiceInput.stop') : t('voiceInput.start')"
      @click="toggle"
    >
      <YdIcon v-if="!isRecording" name="mic" :size="18" aria-hidden="true" />
      <YdIcon v-else name="stop" :size="18" aria-hidden="true" />
    </button>

    <!-- 录音状态 -->
    <template v-if="isRecording">
      <div :class="ns.e('timer')" :aria-live="isRecording ? 'polite' : 'off'">
        {{ formattedDuration }}
      </div>
      <div :class="ns.e('wave')" aria-hidden="true">
        <span
          v-for="i in waveBars"
          :key="i"
          :class="[ns.e('bar'), ns.e('bar--active')]"
          :style="{ height: `${waveHeight(i)}px`, animationDelay: `${(i % 5) * 0.1}s` }"
        ></span>
      </div>
      <button
        type="button"
        :class="ns.e('cancel')"
        :aria-label="t('voiceInput.cancel')"
        @click="cancel"
      >
        <YdIcon name="close" :size="14" aria-hidden="true" />
      </button>
    </template>
  </div>
</template>

<script setup lang="ts">
import "./voice-input.css";
import { ref, computed, watch, onUnmounted } from "vue";
import { cn } from "../../../utils";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import YdIcon from "../icon/icon.vue";
import type { ComponentSize } from "../../../types";

defineOptions({
  name: "YdVoiceInput",
});

interface Props {
  /** 是否禁用 */
  disabled?: boolean;
  /** 外部控制的录音状态（v-model:recording） */
  recording?: boolean;
  /** 尺寸 */
  size?: ComponentSize;
}

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
  recording: undefined,
  size: undefined,
});

const emit = defineEmits<{
  (e: "update:recording", value: boolean): void;
  (e: "start"): void;
  (e: "stop", payload: { blob: Blob; duration: number }): void;
  (e: "cancel"): void;
  (e: "error", message: string): void;
}>();

const ns = useNamespace("yd-voice-input");
const { size: configSize } = useConfig();
const { t } = useI18nSafe();

const isRecording = ref(false);
const recordedSeconds = ref(0);
const waveBars = 12;
let mediaRecorder: MediaRecorder | null = null;
let chunks: Blob[] = [];
let timer: ReturnType<typeof setInterval> | null = null;
let startTime = 0;
let stream: MediaStream | null = null;

const resolvedSize = computed(() => props.size ?? configSize.value);

const classes = computed(() =>
  cn(
    "yd-voice-input",
    `yd-voice-input--${resolvedSize.value}`,
    isRecording.value && "yd-voice-input--recording",
  ),
);

const formattedDuration = computed(() => {
  const m = Math.floor(recordedSeconds.value / 60);
  const s = recordedSeconds.value % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
});

function waveHeight(i: number): number {
  return 8 + ((i * 7) % 18);
}

function start() {
  if (props.disabled || isRecording.value) return;
  if (!navigator.mediaDevices?.getUserMedia) {
    emit("error", "Recording not supported");
    return;
  }
  void (async () => {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorder = recorder;
      chunks = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        const duration = (Date.now() - startTime) / 1000;
        stopTimer();
        isRecording.value = false;
        stream?.getTracks().forEach((tr) => tr.stop());
        stream = null;
        mediaRecorder = null;
        emit("update:recording", false);
        emit("stop", { blob, duration });
      };
      recorder.start();
      startTime = Date.now();
      recordedSeconds.value = 0;
      timer = setInterval(() => {
        recordedSeconds.value = Math.floor((Date.now() - startTime) / 1000);
      }, 1000);
      isRecording.value = true;
      emit("update:recording", true);
      emit("start");
    } catch {
      emit("error", "Microphone access denied");
    }
  })();
}

function stop() {
  if (mediaRecorder && mediaRecorder.state !== "inactive") {
    mediaRecorder.stop();
  }
}

function cancel() {
  if (timer) stopTimer();
  if (mediaRecorder && mediaRecorder.state !== "inactive") {
    mediaRecorder.onstop = null;
    try {
      mediaRecorder.stop();
    } catch {
      /* noop */
    }
  }
  stream?.getTracks().forEach((tr) => tr.stop());
  stream = null;
  mediaRecorder = null;
  chunks = [];
  recordedSeconds.value = 0;
  isRecording.value = false;
  emit("update:recording", false);
  emit("cancel");
}

function toggle() {
  if (isRecording.value) stop();
  else start();
}

function stopTimer() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

// 外部受控状态同步（v-model:recording）
watch(
  () => props.recording,
  (val) => {
    if (val === true && !isRecording.value) start();
    else if (val === false && isRecording.value) stop();
  },
);

onUnmounted(() => {
  stopTimer();
  stream?.getTracks().forEach((tr) => tr.stop());
  stream = null;
});
</script>
