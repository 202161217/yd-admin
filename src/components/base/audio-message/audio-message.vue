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

    <!-- 波形/进度 -->
    <div :class="ns.e('body')">
      <div :class="ns.e('wave')" :aria-hidden="true">
        <span
          v-for="i in barCount"
          :key="i"
          :class="[ns.e('bar'), isPlaying && ns.e('bar--active')]"
          :style="{ height: `${barHeight(i)}px` }"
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
import { ref, computed, onMounted, onUnmounted } from "vue";
import { cn } from "../../../utils";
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
  /** 尺寸 */
  size?: ComponentSize;
}

const props = withDefaults(defineProps<Props>(), {
  src: "",
  title: "",
  duration: 0,
  autoPlay: false,
  loop: false,
  size: undefined,
});

const emit = defineEmits<{
  (e: "play"): void;
  (e: "pause"): void;
  (e: "ended"): void;
}>();

const ns = useNamespace("yd-audio-message");
const { size: configSize } = useConfig();
const { t } = useI18nSafe();

const isPlaying = ref(false);
const currentTime = ref(0);
const metadataDuration = ref(0);
let audio: HTMLAudioElement | null = null;

const resolvedSize = computed(() => props.size ?? configSize.value);
const resolvedDuration = computed(() => props.duration || metadataDuration.value);
const barCount = 24;

const classes = computed(() => cn("yd-audio-message", `yd-audio-message--${resolvedSize.value}`));

function barHeight(i: number): number {
  const base = 8 + ((i * 13) % 22);
  return base;
}

function formatTime(): string {
  const total = resolvedDuration.value || currentTime.value;
  return `${fmt(currentTime.value)} / ${fmt(total)}`;
}

function fmt(sec: number): string {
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

function onTimeUpdate() {
  if (audio) currentTime.value = audio.currentTime;
}

function onEnded() {
  isPlaying.value = false;
  if (audio) audio.currentTime = 0;
  currentTime.value = 0;
  emit("ended");
}

onMounted(() => {
  if (!props.src || typeof Audio === "undefined") return;
  audio = new Audio(props.src);
  audio.loop = props.loop;
  audio.addEventListener("timeupdate", onTimeUpdate);
  audio.addEventListener("ended", onEnded);
  audio.addEventListener("play", () => {
    isPlaying.value = true;
    emit("play");
  });
  audio.addEventListener("pause", () => {
    isPlaying.value = false;
    emit("pause");
  });
  audio.addEventListener("loadedmetadata", () => {
    metadataDuration.value = audio?.duration || 0;
  });
  if (props.autoPlay) {
    audio.play()?.catch(() => {});
  }
});

onUnmounted(() => {
  audio?.pause();
  audio?.removeEventListener("timeupdate", onTimeUpdate);
  audio?.removeEventListener("ended", onEnded);
  audio = null;
});
</script>
