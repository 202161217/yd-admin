<template>
  <div :class="classes" role="status" :aria-busy="isRunning">
    <!-- 状态图标 -->
    <div :class="[ns.e('icon'), `yd-agent-status-bar__icon--${status}`]">
      <YdIcon
        :name="isRunning ? 'spinner' : statusIcon"
        :size="18"
        :class="[isRunning && ns.e('spin')]"
      />
    </div>

    <!-- 信息区 -->
    <div :class="ns.e('info')">
      <div :class="ns.e('title')">
        {{ displayTitle }}
        <span
          v-if="statusLabel"
          :class="[ns.e('status'), `yd-agent-status-bar__status--${status}`]"
        >
          {{ statusLabel }}
        </span>
      </div>
      <div v-if="showDetail" :class="ns.e('detail')">
        <span v-if="totalSteps > 0">
          {{ t("agentStatusBar.progress", { current: currentStep, total: totalSteps }) }}
        </span>
        <span v-if="duration > 0">{{ formatDuration(duration) }}</span>
        <span v-if="tokens > 0">{{ formatTokens(tokens) }}</span>
      </div>
    </div>

    <!-- 进度条 -->
    <div v-if="progress !== undefined" :class="ns.e('progress')" aria-hidden="true">
      <div
        :class="[ns.e('progress-bar'), isRunning && ns.e('progress-bar--running')]"
        :style="{ width: `${normalizedProgress}%` }"
      ></div>
    </div>

    <!-- 停止按钮 -->
    <button
      v-if="showStop && isRunning"
      type="button"
      :class="ns.e('stop')"
      :aria-label="t('agentStatusBar.stop')"
      @click="$emit('stop')"
    >
      <YdIcon name="close" :size="14" />
    </button>
  </div>
</template>

<script setup lang="ts">
import "./agent-status-bar.css";
import { computed } from "vue";
import { cn } from "../../../utils";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import YdIcon from "../icon/icon.vue";
import type { ComponentSize } from "../../../types";
import type { StepStatus } from "../agent-workflow/types";

defineOptions({
  name: "YdAgentStatusBar",
});

interface Props {
  /** 当前状态 */
  status?: StepStatus;
  /** 标题文案 */
  title?: string;
  /** 状态徽标文案 */
  statusLabel?: string;
  /** 进度百分比 0-100（可选） */
  progress?: number;
  /** 当前完成步骤数 */
  currentStep?: number;
  /** 总步骤数 */
  totalSteps?: number;
  /** 已执行耗时（毫秒） */
  duration?: number;
  /** 消耗 tokens */
  tokens?: number;
  /** 是否显示详情 */
  showDetail?: boolean;
  /** 是否显示停止按钮 */
  showStop?: boolean;
  /** 尺寸 */
  size?: ComponentSize;
}

const props = withDefaults(defineProps<Props>(), {
  status: "pending",
  title: "",
  statusLabel: "",
  progress: undefined,
  currentStep: 0,
  totalSteps: 0,
  duration: 0,
  tokens: 0,
  showDetail: true,
  showStop: true,
  size: undefined,
});

defineEmits<{
  (e: "stop"): void;
}>();

const ns = useNamespace("yd-agent-status-bar");
const { size: configSize } = useConfig();
const { t } = useI18nSafe();

const resolvedSize = computed(() => props.size ?? configSize.value);
const isRunning = computed(() => props.status === "running");

const statusIcon = computed(() => {
  switch (props.status) {
    case "error":
      return "error-circle";
    case "warning":
      return "warning-circle";
    case "success":
      return "success-circle";
    case "approval":
      return "shield";
    case "running":
      return "spinner";
    default:
      return "info-circle";
  }
});

const displayTitle = computed(() => {
  if (props.title) return props.title;
  if (isRunning.value) return t("agentStatusBar.running");
  if (props.status === "success") return t("agentStatusBar.completed");
  if (props.status === "error") return t("agentStatusBar.failed");
  return t("agentStatusBar.pending");
});

const normalizedProgress = computed(() => {
  if (props.progress === undefined) return 0;
  return Math.max(0, Math.min(100, props.progress));
});

const classes = computed(() =>
  cn(
    "yd-agent-status-bar",
    `yd-agent-status-bar--${resolvedSize.value}`,
    `yd-agent-status-bar--${props.status}`,
  ),
);

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
}

function formatTokens(tokens: number): string {
  if (tokens < 1000) return `${tokens} tok`;
  return `${(tokens / 1000).toFixed(1)}k tok`;
}
</script>
