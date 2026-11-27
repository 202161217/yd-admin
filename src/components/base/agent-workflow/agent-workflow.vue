<template>
  <div
    ref="rootRef"
    :class="classes"
    :data-theme="resolvedTheme"
    role="region"
    :aria-label="t('agentWorkflow.regionLabel')"
  >
    <!-- 概览条 -->
    <div v-if="showOverview && steps.length" :class="ns.e('overview')">
      <div :class="ns.e('overview-main')">
        <div
          :class="[
            ns.e('overview-status'),
            `yd-agent-workflow__overview-status--${overviewStatus}`,
          ]"
        >
          <YdIcon
            :name="isRunning ? 'spinner' : overviewIcon"
            :size="16"
            :class="[isRunning && ns.e('overview-spin')]"
          />
        </div>
        <div :class="ns.e('overview-info')">
          <div :class="ns.e('overview-title')">
            {{ isRunning ? t("agentWorkflow.running") : t("agentWorkflow.completed") }}
          </div>
          <div :class="ns.e('overview-meta')">
            <span>{{
              t("agentWorkflow.progress", { current: doneCount, total: steps.length })
            }}</span>
            <span v-if="totalDuration > 0">{{
              t("agentWorkflow.duration", { ms: totalDuration })
            }}</span>
            <span v-if="totalTokens > 0">{{ formatTokens(totalTokens) }}</span>
          </div>
        </div>
        <YdButton
          v-if="isRunning && showStop"
          class="yd-agent-workflow__overview-stop"
          variant="default"
          size="small"
          circle
          icon="stop"
          :title="t('agentWorkflow.stop')"
          @click="handleStop"
        />
      </div>
      <!-- 进度条（带流光动效） -->
      <div :class="ns.e('progress')" :aria-hidden="true">
        <div
          :class="[ns.e('progress-bar'), isRunning && ns.e('progress-bar--running')]"
          :style="{ width: `${progressPercent}%` }"
        ></div>
      </div>
    </div>

    <!-- 步骤列表 -->
    <div :class="[ns.e('steps'), isParallel && ns.e('steps--parallel')]">
      <div
        v-for="(step, index) in steps"
        :key="step.id || index"
        :class="[
          ns.e('step'),
          ns.em('step', step.status || 'pending'),
          ns.em('step', stepMode(step)),
        ]"
        :data-step-index="index"
      >
        <!-- 步骤头部（可点击折叠） -->
        <div :class="ns.e('step-row')">
          <button
            type="button"
            :class="ns.e('step-header')"
            :aria-expanded="isExpanded(step)"
            :aria-controls="isExpanded(step) ? stepBodyId(step, index) : undefined"
            @click="toggleStep(step)"
          >
            <span
              :class="[
                ns.e('step-icon'),
                step.status === 'running' && ns.em('step-icon', 'running'),
              ]"
            >
              <slot name="icon" :step="step" :index="index">
                <YdIcon
                  :name="stepStatusIcon(step.status)"
                  :size="16"
                  :spin="step.status === 'running'"
                />
              </slot>
            </span>

            <span :class="ns.e('step-content')">
              <span :class="ns.e('step-title')">
                <slot name="title" :step="step" :index="index">
                  {{ step.title || t("agentWorkflow.stepLabel", { n: index + 1 }) }}
                </slot>
                <span
                  v-if="step.statusLabel && !isExpanded(step)"
                  :class="[
                    ns.e('status-badge'),
                    `yd-agent-workflow__status-badge--${step.status || 'pending'}`,
                  ]"
                >
                  {{ step.statusLabel }}
                </span>
              </span>

              <!-- 折叠态摘要 -->
              <span v-if="!step.compact && !isExpanded(step)" :class="ns.e('step-summary')">
                {{ summaryText(step) }}
              </span>
              <span v-else-if="step.description" :class="ns.e('step-description')">
                {{ step.description }}
              </span>
            </span>

            <span :class="ns.e('step-meta')">
              <span v-if="step.mode === 'parallel'" :class="ns.e('parallel-tag')">
                <YdIcon name="expand-right" :size="12" />
                {{ t("agentWorkflow.parallel") }}
              </span>
              <span v-if="step.duration" :class="ns.e('step-duration')">
                {{ formatDuration(step.duration) }}
              </span>
              <span v-if="step.tokens" :class="ns.e('step-tokens')">
                {{ formatTokens(step.tokens) }}
              </span>
              <span v-if="collapsible" :class="ns.e('step-toggle')">
                <YdIcon :name="isExpanded(step) ? 'chevronUp' : 'chevronDown'" :size="14" />
              </span>
            </span>
          </button>

          <!-- 状态操作（重试/审批） -->
          <div v-if="stepActions(step).length" :class="ns.e('step-actions')">
            <YdButton
              v-if="hasStepAction(step, 'retry')"
              class="yd-agent-workflow__step-action yd-agent-workflow__step-action--retry"
              variant="default"
              size="small"
              round
              icon="refresh"
              @click="handleRetry(step)"
            >
              {{ t("agentWorkflow.retry") }}
            </YdButton>
            <YdButton
              v-if="hasStepAction(step, 'approve')"
              class="yd-agent-workflow__step-action yd-agent-workflow__step-action--approve"
              variant="default"
              size="small"
              round
              icon="check"
              @click="handleApprove(step)"
            >
              {{ t("agentWorkflow.approve") }}
            </YdButton>
            <YdButton
              v-if="hasStepAction(step, 'reject')"
              class="yd-agent-workflow__step-action yd-agent-workflow__step-action--reject"
              variant="default"
              size="small"
              round
              icon="close"
              @click="handleReject(step)"
            >
              {{ t("agentWorkflow.reject") }}
            </YdButton>
          </div>
        </div>

        <!-- 展开体 -->
        <Transition name="yd-expand">
          <div v-if="isExpanded(step)" :class="ns.e('step-body')" :id="stepBodyId(step, index)">
            <div class="yd-expand-inner">
              <slot name="content" :step="step" :index="index">
                <div v-if="step.input !== undefined" :class="ns.e('step-section')">
                  <div :class="ns.e('step-label')">{{ t("agentWorkflow.input") }}</div>
                  <YdCodeBlock
                    :code="stringifyJson(step.input)"
                    language="json"
                    :show-header="false"
                    :show-line-numbers="false"
                  />
                </div>
                <div v-if="step.output !== undefined" :class="ns.e('step-section')">
                  <div :class="ns.e('step-label')">{{ t("agentWorkflow.output") }}</div>
                  <YdCodeBlock
                    :code="stringifyJson(step.output)"
                    language="json"
                    :show-header="false"
                    :show-line-numbers="false"
                  />
                </div>
                <div v-if="step.error" :class="ns.e('step-error')">
                  <YdIcon name="alert-circle" :size="14" />
                  <span>{{ step.error }}</span>
                </div>
              </slot>

              <div v-if="step.children && step.children.length" :class="ns.e('step-children')">
                <YdAgentWorkflow
                  :steps="step.children"
                  :collapsible="collapsible"
                  :show-overview="false"
                  :size="size"
                />
              </div>
            </div>
          </div>
        </Transition>
      </div>
    </div>

    <!-- 执行时间线 -->
    <div v-if="showTimeline && steps.length" :class="ns.e('timeline')">
      <div :class="ns.e('timeline-header')">
        <span :class="ns.e('timeline-title')">{{ t("agentWorkflow.timeline") }}</span>
        <span :class="ns.e('timeline-duration')">{{ formatDuration(totalDuration) }}</span>
      </div>
      <div :class="ns.e('timeline-track')">
        <div
          v-for="(step, index) in steps"
          :key="step.id || index"
          :class="[ns.e('timeline-step'), ns.em('timeline-step', step.status || 'pending')]"
          :style="getTimelineStepStyle(step, index)"
          @click="scrollToStep(step, index)"
        >
          <div :class="ns.e('timeline-step-dot')"></div>
          <div :class="ns.e('timeline-step-label')">
            {{ step.title || t("agentWorkflow.stepLabel", { n: index + 1 }) }}
          </div>
        </div>
        <div :class="ns.e('timeline-progress')">
          <div
            :class="[
              ns.e('timeline-progress-bar'),
              isRunning && ns.em('timeline-progress-bar', 'running'),
            ]"
            :style="{ width: `${progressPercent}%` }"
          ></div>
        </div>
      </div>
    </div>

    <!-- 无障碍播报当前运行步骤 -->
    <div aria-live="polite" :class="ns.e('sr-only')">{{ liveRegionText }}</div>
  </div>
</template>

<script setup lang="ts">
import "./agent-workflow.css";
import { ref, computed, watch, useId } from "vue";
import { cn } from "../../../utils/core";
import { scrollBehavior } from "../../../utils/prefers-reduced-motion";
import { formatDuration, formatTokens as formatTokensShared } from "../../../utils/format-duration";
import { useConfig } from "../../../composables/use-config";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { useNamespace } from "../../../composables/use-namespace";
import YdIcon from "../icon/icon.vue";
import YdButton from "../button/button.vue";
import YdCodeBlock from "../code-block/code-block.vue";
import type { ComponentSize } from "../../../types";
import type { WorkflowStep, StepStatus, WorkflowMode } from "./types";

defineOptions({
  name: "YdAgentWorkflow",
});

interface Props {
  steps?: WorkflowStep[];
  collapsible?: boolean;
  /** 是否显示顶部概览条 */
  showOverview?: boolean;
  /** 是否显示底部时间线 */
  showTimeline?: boolean;
  /** 尺寸 */
  size?: ComponentSize;
  /** 是否默认展开所有步骤 */
  defaultExpanded?: boolean;
  /** 运行中是否显示“停止”按钮 */
  showStop?: boolean;
  /** 失败步骤是否提供“重试”入口 */
  retryable?: boolean;
  /** 待审批步骤是否提供“通过/拒绝”操作 */
  approvable?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  steps: () => [],
  collapsible: true,
  showOverview: true,
  showTimeline: false,
  size: undefined,
  defaultExpanded: false,
  showStop: true,
  retryable: true,
  approvable: true,
});
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const steps = computed<WorkflowStep[]>(() => {
  const list = Array.isArray(props.steps) ? props.steps : [];
  return list.some((step) => !step) ? list.filter(Boolean) : list;
});

const emit = defineEmits<{
  stop: [step?: WorkflowStep];
  retry: [step: WorkflowStep];
  approve: [step: WorkflowStep];
  reject: [step: WorkflowStep];
}>();

const ns = useNamespace("yd-agent-workflow");
const { size: configSize, theme: configTheme } = useConfig();
const { t } = useI18nSafe();
const resolvedTheme = computed<"light" | "dark">(() =>
  configTheme.value === "dark" ? "dark" : "light",
);
const expandedSteps = ref(new Set<string | number>());
const instanceId = `aw-${useId()}`;

function stepBodyId(step: WorkflowStep, index: number): string {
  return `${instanceId}-body-${String(step.id ?? index)}`;
}

const resolvedSize = computed(() => props.size ?? configSize.value);

const classes = computed(() => cn(ns.b(), `yd-agent-workflow--${resolvedSize.value}`));

const rootRef = ref<HTMLElement | null>(null);

// —— 并行/串行判定 ——
function stepMode(step: WorkflowStep): WorkflowMode {
  return step.mode === "parallel" ? "parallel" : "serial";
}

const isParallel = computed(() => steps.value.some((s) => s.mode === "parallel"));

// —— 状态汇总 ——
const statusCounts = computed<Record<StepStatus, number>>(() => {
  const map: Record<StepStatus, number> = {
    pending: 0,
    running: 0,
    success: 0,
    error: 0,
    warning: 0,
    approval: 0,
  };
  const walk = (list: WorkflowStep[]): void => {
    for (const s of list) {
      map[s.status ?? "pending"]++;
      if (s.children?.length) walk(s.children);
    }
  };
  walk(steps.value);
  return map;
});

const isRunning = computed(() => statusCounts.value.running > 0);
const doneCount = computed(
  () => statusCounts.value.success + statusCounts.value.error + statusCounts.value.warning,
);
const overviewStatus = computed<StepStatus>(() => {
  if (statusCounts.value.running) return "running";
  if (statusCounts.value.error) return "error";
  if (statusCounts.value.warning) return "warning";
  if (statusCounts.value.approval) return "approval";
  return "success";
});
const overviewIcon = computed(() => {
  switch (overviewStatus.value) {
    case "error":
      return "error-circle";
    case "warning":
      return "warning-circle";
    case "approval":
      return "shield";
    case "success":
      return "success-circle";
    default:
      return "info-circle";
  }
});
const progressPercent = computed(() => {
  if (!steps.value.length) return 0;
  return Math.min(100, Math.round((doneCount.value / steps.value.length) * 100));
});

const totalDuration = computed(() => {
  let sum = 0;
  const walk = (list: WorkflowStep[]) =>
    list.forEach((s) => {
      if (s.duration) sum += s.duration;
      if (s.children?.length) walk(s.children);
    });
  walk(steps.value);
  return sum;
});
const totalTokens = computed(() => {
  let sum = 0;
  const walk = (list: WorkflowStep[]) =>
    list.forEach((s) => {
      if (s.tokens) sum += s.tokens;
      if (s.children?.length) walk(s.children);
    });
  walk(steps.value);
  return sum;
});

// —— 展开/折叠 ——
function toggleStep(step: WorkflowStep) {
  if (!props.collapsible) return;
  const key = step.id ?? steps.value.indexOf(step);
  if (expandedSteps.value.has(key)) expandedSteps.value.delete(key);
  else expandedSteps.value.add(key);
}

function isExpanded(step: WorkflowStep): boolean {
  if (!props.collapsible) return true;
  const key = step.id ?? steps.value.indexOf(step);
  return expandedSteps.value.has(key);
}

// —— 状态操作（停止 / 重试 / 审批） ——
function handleStop() {
  emit("stop");
}

function handleRetry(step: WorkflowStep) {
  emit("retry", step);
}

function handleApprove(step: WorkflowStep) {
  emit("approve", step);
}

function handleReject(step: WorkflowStep) {
  emit("reject", step);
}

type StepAction = "retry" | "approve" | "reject";

function hasStepAction(step: WorkflowStep, action: StepAction): boolean {
  if (action === "retry") return props.retryable && step.status === "error";
  if (action === "approve") return props.approvable && step.status === "approval";
  return props.approvable && step.status === "approval";
}

function stepActions(step: WorkflowStep): StepAction[] {
  const list: StepAction[] = [];
  if (hasStepAction(step, "retry")) list.push("retry");
  if (hasStepAction(step, "approve")) list.push("approve");
  if (hasStepAction(step, "reject")) list.push("reject");
  return list;
}

// —— 文本格式化 ——
function summaryText(step: WorkflowStep): string {
  if (step.summary) return step.summary;
  if (step.description) return step.description;
  return "";
}

function formatTokens(tokens: number): string {
  return formatTokensShared(tokens, "tokens");
}

function stringifyJson(obj: unknown): string {
  if (typeof obj === "string") return obj;
  try {
    return JSON.stringify(obj, null, 2);
  } catch {
    return String(obj);
  }
}

// —— 时间线 ——
function getTimelineStepStyle(step: WorkflowStep, index: number): Record<string, string> {
  if (!steps.value.length) return {};
  if (steps.value.length === 1) return { left: "50%" };
  const percent = (index / (steps.value.length - 1)) * 100;
  return { left: `${percent}%` };
}

function scrollToStep(step: WorkflowStep, index: number) {
  // 在组件根内查询：document.querySelector 只命中页面第一个匹配，
  // 多实例 / 嵌套 children 场景会滚动到别的实例的同名步骤
  const key = step.id ?? index;
  const stepElement = rootRef.value?.querySelector(`[data-step-index="${index}"]`);
  if (stepElement) {
    // 写死 "smooth" 会绕过 tokens/animation.css 的 scroll-behavior 契约（见 scrollBehavior 注释）
    stepElement.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
    if (props.collapsible && !expandedSteps.value.has(key)) {
      expandedSteps.value.add(key);
    }
  }
}

// —— 状态图标（统一走 YdIcon registry 复用）——
function stepStatusIcon(status?: StepStatus): string {
  return `step-${status || "pending"}`;
}

// —— 无障碍播报 ——
const liveRegionText = computed(() => {
  const running = steps.value.find((s) => s.status === "running");
  if (running) return t("agentWorkflow.announceRunning", { title: running.title || "" });
  return t("agentWorkflow.announceDone");
});

/**
 * `defaultExpanded` 落定（只应用一次）。
 *
 * ⚠️ 不能写成 setup 顶层的 `if (props.defaultExpanded)`：步骤常在挂载后异步到达，
 * 那时 `steps` 还是 `[]`，一次性的展开会把空列表遍历完就结束 —— 表现为
 * 「声明了 defaultExpanded 却全部折叠」。与 `YdTree` / `YdTable` 的
 * `defaultExpandAll` 保持同一套「数据首次非空时生效」语义。
 */
let defaultExpandedApplied = false;

function applyDefaultExpanded() {
  if (defaultExpandedApplied) return;
  if (!props.defaultExpanded) return;
  if (steps.value.length === 0) return;
  steps.value.forEach((step, i) => expandedSteps.value.add(step.id ?? i));
  defaultExpandedApplied = true;
}

applyDefaultExpanded();

// 自动展开运行中的步骤
watch(
  () => steps.value,
  (list) => {
    if (!props.collapsible) return;
    applyDefaultExpanded();
    list.forEach((step, index) => {
      if (step.status === "running") expandedSteps.value.add(step.id ?? index);
    });
  },
  { deep: true, immediate: true },
);

defineExpose({
  expandAll: () => steps.value.forEach((s, i) => expandedSteps.value.add(s.id ?? i)),
  collapseAll: () => expandedSteps.value.clear(),
});
</script>
