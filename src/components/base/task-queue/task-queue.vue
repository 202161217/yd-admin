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
            :aria-valuenow="item.progress"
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

/** 未显式给 status 时按「排队中」处理（新建队列项的默认语义） */
function statusOf(item: TaskQueueItem): TaskQueueStatus {
  return item.status ?? "queued";
}

/** 待处理数量（queued + running） */
const pendingCount = computed(
  () => props.items.filter((i) => ["queued", "running"].includes(statusOf(i))).length,
);

function canCancel(item: TaskQueueItem): boolean {
  const s = statusOf(item);
  return s === "queued" || s === "running";
}

function canRetry(item: TaskQueueItem): boolean {
  return statusOf(item) === "failed";
}

function clampProgress(value: number): number {
  return Math.min(100, Math.max(0, value));
}
</script>
