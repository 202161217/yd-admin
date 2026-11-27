<template>
  <section :class="classes" :aria-label="title || t('taskQueue.label')">
    <header :class="ns.e('header')">
      <span :class="ns.e('title')">{{ title || t("taskQueue.title") }}</span>
      <span :class="ns.e('summary')">
        {{ t("taskQueue.summary", { pending: pendingCount, total: items.length }) }}
      </span>
    </header>

    <ol v-if="items.length" :class="ns.e('list')">
      <li
        v-for="(item, index) in items"
        :key="item.id"
        :class="[ns.e('item'), `yd-task-queue__item--${statusOf(item)}`]"
      >
        <span :class="ns.e('index')" aria-hidden="true">{{ index + 1 }}</span>

        <div :class="ns.e('info')">
          <span :class="ns.e('name')">{{ item.title }}</span>
          <span v-if="item.description" :class="ns.e('desc')">{{ item.description }}</span>
          <span v-if="item.status === 'failed' && item.error" :class="ns.e('error')">
            {{ item.error }}
          </span>
          <!-- running 时展示进度条（有 progress 才渲染） -->
          <span
            v-if="statusOf(item) === 'running' && item.progress !== undefined"
            :class="ns.e('progress')"
            role="progressbar"
            :aria-valuemin="0"
            :aria-valuemax="100"
            :aria-valuenow="clampProgress(item.progress)"
            :aria-label="item.title"
          >
            <span
              :class="ns.e('progress-fill')"
              :style="{ width: `${clampProgress(item.progress)}%` }"
            ></span>
          </span>
        </div>

        <span :class="[ns.e('status'), ns.is(statusOf(item))]">
          {{ t(`taskQueue.status.${statusOf(item)}`) }}
        </span>

        <div :class="ns.e('actions')">
          <button
            v-if="cancellable && canCancel(item)"
            type="button"
            :class="ns.e('action')"
            :aria-label="t('taskQueue.cancelItem', { title: item.title })"
            :title="t('taskQueue.cancel')"
            @click="$emit('cancel', item.id)"
          >
            <YdIcon name="close" :size="13" aria-hidden="true" />
          </button>
          <button
            v-if="retryable && canRetry(item)"
            type="button"
            :class="ns.e('action')"
            :aria-label="t('taskQueue.retryItem', { title: item.title })"
            :title="t('taskQueue.retry')"
            @click="$emit('retry', item.id)"
          >
            <YdIcon name="refresh" :size="13" aria-hidden="true" />
          </button>
        </div>
      </li>
    </ol>

    <div v-else :class="ns.e('empty')">
      <slot name="empty">{{ t("taskQueue.empty") }}</slot>
    </div>
  </section>
</template>

<script setup lang="ts">
import "./task-queue.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import type { ComponentSize } from "../../../types";
import YdIcon from "../icon/icon.vue";
import type { TaskQueueItem, TaskQueueStatus } from "./types";

defineOptions({
  name: "YdTaskQueue",
});

interface Props {
  /** 队列项（按传入顺序展示） */
  items?: TaskQueueItem[];
  /** 面板标题（缺省走 i18n） */
  title?: string;
  /** 是否允许取消排队中 / 执行中的任务 */
  cancellable?: boolean;
  /** 是否允许重试失败的任务 */
  retryable?: boolean;
  /** 尺寸 */
  size?: ComponentSize;
}

const props = withDefaults(defineProps<Props>(), {
  items: () => [],
  title: "",
  cancellable: true,
  retryable: true,
  size: undefined,
});

// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
// 数组项也可能为 null（后端稀疏结果 / `any` 化的接口层）：`statusOf(item)` 读
// `item.status` 会抛 TypeError，症状与上一条相同 —— 整个队列白屏。
const items = computed<TaskQueueItem[]>(() => {
  const list = Array.isArray(props.items) ? props.items : [];
  return list.some((item) => !item) ? list.filter(Boolean) : list;
});

const emit = defineEmits<{
  /** 取消任务 */
  (e: "cancel", id: string): void;
  /** 重试失败任务 */
  (e: "retry", id: string): void;
}>();

const ns = useNamespace("yd-task-queue");
const { size: configSize } = useConfig();
const { t } = useI18nSafe();

const resolvedSize = computed(() => props.size ?? configSize.value);
const classes = computed(() => cn("yd-task-queue", `yd-task-queue--${resolvedSize.value}`));

const VALID_STATUS: readonly TaskQueueStatus[] = [
  "queued",
  "running",
  "done",
  "failed",
  "cancelled",
];

/**
 * 未显式给 status 时按「排队中」处理（新建队列项的默认语义）。
 *
 * 越界值同样回落：`TaskQueueStatus` 只是编译期约束，JS 消费者与后端回填的数据
 * 可能带任意字符串。原样透传会让 `t(\`taskQueue.status.${…}\`)` 缺键、把
 * `taskQueue.status.weird` 这串原始 key 直接渲染到界面上（`t()` 缺键时返回 key 本身），
 * 同时生成一条 CSS 里不存在的修饰类。
 */
function statusOf(item: TaskQueueItem): TaskQueueStatus {
  const raw = item.status;
  return raw && VALID_STATUS.includes(raw) ? raw : "queued";
}

/** 待处理数量（queued + running） */
const pendingCount = computed(
  () => items.value.filter((i) => ["queued", "running"].includes(statusOf(i))).length,
);

function canCancel(item: TaskQueueItem): boolean {
  const s = statusOf(item);
  return s === "queued" || s === "running";
}

function canRetry(item: TaskQueueItem): boolean {
  return statusOf(item) === "failed";
}

/**
 * 进度归一：宽度样式与 `aria-valuenow` 必须同源，否则同一元素上会同时出现
 * `aria-valuenow="150"` 与 `width: 100%` 两条互相矛盾的事实。
 * 非有限数（NaN / ±Infinity）按 0 处理 —— ARIA 不接受 "NaN"。
 */
function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}
</script>
