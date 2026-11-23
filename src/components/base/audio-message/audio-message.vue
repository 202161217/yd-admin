<template>
  <div :class="classes" role="group" :aria-label="title || t('audioMessage.label')">
    <!-- 播放/暂停按钮 -->
    <button
      type="button"
      :class="[ns.e('toggle'), isPlaying && ns.e('toggle--playing')]"
      :aria-label="isPlaying ? t('audioMessage.pause') : t('audioMessage.play')"
      @click="toggle"
    >
      <YdIcon v-if="isPlaying" name="pause" :size="16" aria-hidden="true" />
      <YdIcon v-else name="play" :size="16" aria-hidden="true" />
    </button>

    <!-- 波形/进度（可点击 seek，键盘可操作） -->
    <div :class="ns.e('body')">
      <div
        :class="ns.e('wave')"
        role="slider"
        tabindex="0"
        :aria-label="t('audioMessage.seek')"
        :aria-valuemin="0"
        :aria-valuemax="Math.round(resolvedDuration)"
        :aria-valuenow="Math.round(currentTime)"
        :aria-valuetext="timeText"
        @click="onWaveClick"
        @keydown="onWaveKeydown"
      >
        <span
          v-for="i in barCount"
          :key="i"
          :class="[ns.e('bar'), isPlayed(i - 1) && ns.e('bar--played')]"
          :style="{ height: `${barHeight(i - 1)}px` }"
        ></span>
      </div>
      <div :class="ns.e('meta')">
        <span :class="ns.e('title')">{{ title || t("audioMessage.title") }}</span>
        <span :class="ns.e('time')">{{ formatTime() }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./audio-message.css";
import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { cn } from "../../../utils/core";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import YdIcon from "../icon/icon.vue";
import type { ComponentSize } from "../../../types";

defineOptions({
  name: "YdAudioMessage",
});

interface Props {
  /** 音频地址 */
  src: string;
  /** 标题 */
  title?: string;
  /** 总时长（秒），缺省时从音频元数据读取 */
  duration?: number;
  /** 是否自动播放 */
  autoPlay?: boolean;
  /** 是否循环播放 */
  loop?: boolean;
  /** 波形数据（0~1 归一化振幅，可由录音侧 RMS 管线产出，按柱数均匀采样）；缺省用确定性占位波形 */
  waveform?: number[];
  /** 尺寸 */
  size?: ComponentSize;
}

const props = withDefaults(defineProps<Props>(), {
  src: "",
  title: "",
  duration: 0,
  autoPlay: false,
  loop: false,
  waveform: undefined,
  size: undefined,
});

const emit = defineEmits<{
  (e: "play"): void;
  (e: "pause"): void;
  (e: "ended"): void;
  /** 音频加载失败（`src` 失效 / 格式不支持） */
  (e: "error", message: string): void;
}>();

const ns = useNamespace("yd-audio-message");
const { size: configSize } = useConfig();
const { t } = useI18nSafe();

const isPlaying = ref(false);
const currentTime = ref(0);
const metadataDuration = ref(0);
let audio: HTMLAudioElement | null = null;

const resolvedSize = computed(() => props.size ?? configSize.value);
/**
 * 有效时长（秒）。
 *
 * `duration` 是消费者传入的 prop，必须归一：
 *  - `Infinity` → `aria-valuemax="Infinity"`（ARIA 要求有限数），时间文本变成
 *    `"00:00 / Infinity:NaN"`（`Math.floor(Infinity) % 60` 是 `NaN`）；
 *  - 负数 → `aria-valuemax="-30"` 低于 `aria-valuemin="0"`，是 ARIA 明确禁止的组合；
 *  - `NaN` → 回落到 `metadataDuration`（此处为 0，即「时长未知」）。
 * 归零后 `progress`、`timeText`、`aria-*` 全部落到「未知」口径，无需各自再判。
 */
const resolvedDuration = computed(() => {
  const raw = props.duration || metadataDuration.value;
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return raw;
});
const barCount = 24;

/** 键盘左右箭头的步长（秒） */
const SEEK_STEP = 5;

const classes = computed(() => cn("yd-audio-message", `yd-audio-message--${resolvedSize.value}`));

/** 播放进度 0~1；时长未知时为 0（波形全灰，不可 seek） */
const progress = computed(() => {
  const total = resolvedDuration.value;
  if (!total || total <= 0) return 0;
  return Math.min(1, Math.max(0, currentTime.value / total));
});

const timeText = computed(
  () => `${fmt(currentTime.value)} / ${fmt(resolvedDuration.value || currentTime.value)}`,
);

function barHeight(i: number): number {
  const data = props.waveform;
  if (data && data.length > 0) {
    // 归一化振幅均匀采样到 barCount 根柱，映射到与占位波形同量级的 4~30px
    const pos = data.length > 1 ? (i / (barCount - 1)) * (data.length - 1) : 0;
    const amp = Math.min(1, Math.max(0, Number(data[Math.round(pos)]) || 0));
    return 4 + Math.round(amp * 26);
  }
  // 无数据时的确定性占位波形（非随机，避免每次渲染跳动）
  return 8 + ((i * 13) % 22);
}

/** 第 `i` 根波形是否已经播过（进度条染色用） */
function isPlayed(i: number): boolean {
  if (progress.value <= 0) return false;
  return i / barCount < progress.value;
}

function formatTime(): string {
  return timeText.value;
}

function fmt(sec: number): string {
  // `Math.floor(Infinity)` 仍是 Infinity，`% 60` 得到 NaN → 输出 "Infinity:NaN"。
  // `el.currentTime` 在媒体尚未就绪时可能是 NaN，所以这里必须兜一层。
  if (!Number.isFinite(sec)) return "00:00";
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function toggle() {
  if (!audio) return;
  if (isPlaying.value) {
    audio.pause();
  } else {
    void audio.play()?.catch(() => {});
  }
}

/**
 * 跳转到指定比例位置。
 *
 * 时长未知（还没读到元数据）时直接返回 —— 此时 `ratio * total` 是 NaN，
 * 写进 `currentTime` 会把播放器打到异常状态。
 */
function seekTo(ratio: number): void {
  const total = resolvedDuration.value;
  if (!audio || !total || total <= 0) return;
  const clamped = Math.min(1, Math.max(0, ratio));
  const target = clamped * total;
  try {
    audio.currentTime = target;
  } catch {
    // 元数据尚未就绪时部分实现会抛错；保持原位置即可
    return;
  }
  currentTime.value = target;
}

function seekBy(delta: number): void {
  const total = resolvedDuration.value;
  if (!total || total <= 0) return;
  seekTo((currentTime.value + delta) / total);
}

function onWaveClick(event: MouseEvent): void {
  const el = event.currentTarget as HTMLElement | null;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0) return;
  seekTo((event.clientX - rect.left) / rect.width);
}

function onWaveKeydown(event: KeyboardEvent): void {
  switch (event.key) {
    case "ArrowRight":
    case "ArrowUp":
      seekBy(SEEK_STEP);
      break;
    case "ArrowLeft":
    case "ArrowDown":
      seekBy(-SEEK_STEP);
      break;
    case "Home":
      seekTo(0);
      break;
    case "End":
      seekTo(1);
      break;
    case " ":
    case "Enter":
      toggle();
      break;
    default:
      return;
  }
  // 只在真的处理了按键时阻止默认行为，避免吞掉 Tab 等
  event.preventDefault();
}

/* ── 媒体元素生命周期 ───────────────────────────────────────────────── */

function onTimeUpdate() {
  if (audio) currentTime.value = audio.currentTime;
}

function onEnded() {
  isPlaying.value = false;
  if (audio) audio.currentTime = 0;
  currentTime.value = 0;
  emit("ended");
}

function onPlay() {
  isPlaying.value = true;
  emit("play");
}

function onPause() {
  isPlaying.value = false;
  emit("pause");
}

function onLoadedMetadata() {
  metadataDuration.value = audio?.duration || 0;
}

function onAudioError() {
  isPlaying.value = false;
  emit("error", "audio_load_failed");
}

/**
 * 解绑并丢弃当前 `<audio>`。
 *
 * ⚠️ 所有监听都必须在这里用**具名函数**解绑：老实现给 `play` / `pause` /
 * `loadedmetadata` 挂的是匿名箭头函数，`onUnmounted` 里根本摘不掉 ——
 * 换源重建时会叠加出多份监听，表现是「一次播放触发 N 次 play 事件」。
 */
function teardown(): void {
  if (!audio) return;
  const el = audio;
  audio = null;
  el.removeEventListener("timeupdate", onTimeUpdate);
  el.removeEventListener("ended", onEnded);
  el.removeEventListener("play", onPlay);
  el.removeEventListener("pause", onPause);
  el.removeEventListener("loadedmetadata", onLoadedMetadata);
  el.removeEventListener("error", onAudioError);
  el.pause();
}

/** 按当前 `src` 重建播放器（首次挂载与换源共用） */
function setup(): void {
  teardown();
  isPlaying.value = false;
  currentTime.value = 0;
  metadataDuration.value = 0;

  if (!props.src || typeof Audio === "undefined") return;

  const el = new Audio(props.src);
  el.loop = props.loop;
  el.preload = "metadata";
  el.addEventListener("timeupdate", onTimeUpdate);
  el.addEventListener("ended", onEnded);
  el.addEventListener("play", onPlay);
  el.addEventListener("pause", onPause);
  el.addEventListener("loadedmetadata", onLoadedMetadata);
  el.addEventListener("error", onAudioError);
  audio = el;

  if (props.autoPlay) {
    void el.play()?.catch(() => {});
  }
}

onMounted(setup);
onUnmounted(teardown);

// 换源：重建播放器，否则组件会继续播旧音频（AI 场景里消息重生成很常见）
watch(
  () => props.src,
  () => setup(),
);

// loop 是即时生效的开关，不必重建
watch(
  () => props.loop,
  (value) => {
    if (audio) audio.loop = value;
  },
);
</script>
