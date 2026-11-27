<template>
  <div
    :class="classes"
    role="group"
    :aria-label="formItemContext?.labelId ? undefined : t('voiceInput.label')"
    :aria-labelledby="formItemContext?.labelId"
    v-bind="formItemContext?.errorAriaAttrs?.value"
  >
    <!-- 录音按钮 -->
    <button
      type="button"
      :class="[ns.e('btn'), isActive && ns.e('btn--recording')]"
      :disabled="isDisabled || isFinalizing"
      :aria-label="isActive ? t('voiceInput.stop') : t('voiceInput.start')"
      @click="toggle"
    >
      <YdIcon v-if="!isActive" name="mic" :size="18" aria-hidden="true" />
      <YdIcon v-else name="stop" :size="18" aria-hidden="true" />
    </button>

    <!-- 录音状态 -->
    <template v-if="isActive">
      <!-- 计时器不进 live region：它每秒自动刷新，包在 aria-live 里会让读屏每秒播报一次 -->
      <div :class="ns.e('timer')">
        {{ formattedDuration }}
      </div>
      <div :class="ns.e('wave')" aria-hidden="true">
        <span
          v-for="i in barCount"
          :key="i"
          :class="[ns.e('bar'), ns.e('bar--active')]"
          :style="{ height: `${waveHeight(i - 1)}px` }"
        ></span>
      </div>
      <button
        type="button"
        :class="ns.e('cancel')"
        :aria-label="t('voiceInput.cancel')"
        :disabled="isFinalizing"
        @click="cancel"
      >
        <YdIcon name="close" :size="14" aria-hidden="true" />
      </button>
    </template>
  </div>
</template>

<script setup lang="ts">
import "./voice-input.css";
import { computed, inject, watch } from "vue";
import { cn } from "../../../utils/core";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { useVoiceChat, VOICE_CHAT_PHASES } from "../../../composables/use-voice-chat.js";
import { AUDIO_RECORDER_BAR_COUNT } from "../../../composables/use-audio-recorder.js";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
import YdIcon from "../icon/icon.vue";
import type { FormContext } from "../../form/types";
import type { FormItemContext } from "../../../constants/injection-keys";
import type { ComponentSize } from "../../../types";
import type { VoiceChatResult } from "../../../composables/use-voice-chat.js";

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
  /**
   * 是否在录音的同时做语音识别（默认 `false` = 只录语音条）。
   *
   * 开启后 `stop` 事件的 `text` 才会非空；环境不支持 Web Speech 时自动降级为
   * 「只录音」，不会报错也不会阻断录音。
   */
  transcribe?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
  recording: undefined,
  size: undefined,
  transcribe: false,
});

const emit = defineEmits<{
  (e: "update:recording", value: boolean): void;
  (e: "start"): void;
  /**
   * 录音结束。payload 是完整的 `VoiceChatResult`：
   * `text` 为空串时表示这次只产出了音频（未开启识别 / 环境不支持）。
   */
  (e: "stop", payload: VoiceChatResult): void;
  (e: "cancel"): void;
  (e: "error", message: string): void;
}>();

const ns = useNamespace("yd-voice-input");
const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
/** `<YdForm disabled>` 的全局禁用；同族控件都走这条链，本组件原先漏了 */
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);
const { size: configSize } = useConfig();
const { t } = useI18nSafe();

const barCount = AUDIO_RECORDER_BAR_COUNT;

/**
 * 波形呈现增益。
 *
 * `computeAudioLevels` 返回的是**诚实 RMS**（正常说话大约 0.05~0.3），
 * 直接映射到像素高度会让波形几乎看不出起伏。增益属于呈现层，所以放在这里，
 * 而不是污染那个可单测的纯函数。
 *
 * ⚠️ 取 3 而不是更大：`createIdleLevels` 的降级值域（0.06~0.3）是按这条增益
 * 反推对齐的。增益调大后待机波形会整体顶到上限，变成一排等高柱子。
 */
const WAVE_GAIN = 3;
const WAVE_MIN_HEIGHT = 4;
const WAVE_MAX_HEIGHT = 24;

const chat = useVoiceChat({
  // 用 getter 而不是拍平的值：prop 变化时能实时生效
  transcribe: () => props.transcribe,
  onResult: (result) => {
    emit("stop", result);
  },
});

const phase = chat.phase;
const isActive = computed(() => phase.value !== VOICE_CHAT_PHASES.idle);
const isFinalizing = computed(() => phase.value === VOICE_CHAT_PHASES.finalizing);

const resolvedSize = computed(() => props.size ?? configSize.value);

const classes = computed(() =>
  cn(
    "yd-voice-input",
    `yd-voice-input--${resolvedSize.value}`,
    isActive.value && "yd-voice-input--recording",
    isFinalizing.value && "yd-voice-input--finalizing",
  ),
);

const formattedDuration = computed(() => {
  const m = Math.floor(chat.duration.value / 60);
  const s = chat.duration.value % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
});

function waveHeight(index: number): number {
  const level = chat.levels.value[index] ?? 0;
  const boosted = Math.min(1, level * WAVE_GAIN);
  return WAVE_MIN_HEIGHT + boosted * (WAVE_MAX_HEIGHT - WAVE_MIN_HEIGHT);
}

async function start() {
  if (isDisabled.value || isActive.value) return;
  const started = await chat.start();
  if (started) emit("start");
}

function stop() {
  chat.stop();
}

function cancel() {
  chat.cancel();
  emit("cancel");
}

function toggle() {
  if (isFinalizing.value) return;
  if (phase.value === VOICE_CHAT_PHASES.recording) stop();
  else void start();
}

// 内部阶段 → 对外 v-model:recording
watch(chat.recording, (value) => emit("update:recording", value));

// 录音与识别的错误码统一从链路里出来，组件只负责转发
watch(chat.error, (message) => {
  if (message) emit("error", message);
});

// 外部受控状态同步（v-model:recording）
watch(
  () => props.recording,
  (value) => {
    if (value === true && phase.value === VOICE_CHAT_PHASES.idle) void start();
    else if (value === false && phase.value === VOICE_CHAT_PHASES.recording) stop();
  },
);
</script>
