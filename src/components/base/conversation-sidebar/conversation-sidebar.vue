<template>
  <div :class="classes" role="navigation" :aria-label="t('conversationSidebar.label')">
    <!-- 新建会话 -->
    <div v-if="showNewChat" :class="ns.e('header')">
      <YdButton variant="primary" block @click="$emit('new-conversation')">
        <YdIcon name="plus" :size="16" />
        {{ newChatLabel || t("conversationSidebar.newChat") }}
      </YdButton>
    </div>

    <!-- 会话列表 -->
    <div :class="ns.e('list')" role="list">
      <div
        v-for="conv in visibleConversations"
        :key="conv.id"
        :class="[ns.e('row'), conv.id === currentConversationId && ns.e('row--active')]"
        role="listitem"
      >
        <button
          type="button"
          :class="ns.e('item')"
          :aria-current="conv.id === currentConversationId ? 'page' : undefined"
          @click="$emit('select', conv.id)"
        >
          <div :class="ns.e('icon')">
            <slot name="icon" :conversation="conv">
              <YdIcon name="message-circle" :size="18" />
            </slot>
          </div>
          <div :class="ns.e('info')">
            <slot name="title" :conversation="conv">
              <div :class="ns.e('title')">{{ conv.title }}</div>
            </slot>
            <div v-if="showTimestamp && conv.updatedAt" :class="ns.e('time')">
              {{ formatTime(conv.updatedAt) }}
            </div>
          </div>
        </button>
        <button
          v-if="deletable"
          type="button"
          :class="ns.e('delete')"
          :aria-label="t('conversationSidebar.delete', { title: conv.title })"
          @click="$emit('delete', conv.id)"
        >
          <YdIcon name="trash" :size="14" />
        </button>
      </div>
    </div>

    <!-- 空状态 -->
    <div v-if="!conversations.length" :class="ns.e('empty')">
      <slot name="empty">
        {{ t("conversationSidebar.empty") }}
      </slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./conversation-sidebar.css";
import { computed, onMounted, ref } from "vue";
import { cn } from "../../../utils/core";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { dt } from "../../../locales/index.js";
import YdButton from "../button/button.vue";
import YdIcon from "../icon/icon.vue";
import type { ComponentSize } from "../../../types";

defineOptions({
  name: "YdConversationSidebar",
});

export interface ConversationSidebarItem {
  id: string;
  title: string;
  updatedAt?: number | string | Date;
  [key: string]: unknown;
}

interface Props {
  /** 会话列表 */
  conversations?: ConversationSidebarItem[];
  /** 当前选中会话 id */
  currentConversationId?: string;
  /** 是否显示新建会话按钮 */
  showNewChat?: boolean;
  /** 新建会话按钮文案 */
  newChatLabel?: string;
  /** 是否可删除 */
  deletable?: boolean;
  /** 是否显示时间戳 */
  showTimestamp?: boolean;
  /**
   * 最多渲染的会话条数（I7/C2）：超出的截断，避免数百条会话全量渲染。
   * `0`（默认）= 不截断，与 YdSources 的 maxCount 约定一致。
   */
  maxCount?: number;
  /** 尺寸 */
  size?: ComponentSize;
}

const props = withDefaults(defineProps<Props>(), {
  conversations: () => [],
  currentConversationId: "",
  showNewChat: true,
  newChatLabel: "",
  deletable: true,
  maxCount: 0,
  showTimestamp: false,
  size: undefined,
});

// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const conversations = computed<ConversationSidebarItem[]>(() => props.conversations ?? []);

defineEmits<{
  (e: "select", id: string): void;
  (e: "new-conversation"): void;
  (e: "delete", id: string): void;
}>();

const ns = useNamespace("yd-conversation-sidebar");

/** 截断后的可见会话（0 = 不截断，与 YdSources 的 maxCount 约定一致） */
const visibleConversations = computed(() => {
  const raw = props.maxCount;
  // ⚠️ `max === undefined || max <= 0` 挡不住 NaN：`NaN <= 0` 为 false，
  //    于是 `slice(0, NaN)` 返回**空数组** —— 整份会话列表静默消失（实测 3 项 → 0 项）。
  //    `null` 同理（`Number(null)` 是 0，碰巧走对了分支，但仍应按"非法"处理）。
  if (typeof raw !== "number" || !Number.isFinite(raw)) return conversations.value;
  const max = Math.floor(raw);
  if (max <= 0 || conversations.value.length <= max) {
    return conversations.value;
  }
  return conversations.value.slice(0, max);
});
const { size: configSize } = useConfig();
const { t } = useI18nSafe();

const resolvedSize = computed(() => props.size ?? configSize.value);

const classes = computed(() =>
  cn("yd-conversation-sidebar", `yd-conversation-sidebar--${resolvedSize.value}`),
);

/**
 * 相对时间是「渲染时刻」的函数，服务端与客户端读到的时间不可能完全一致：
 * 服务端渲染「刚刚」、浏览器水合时可能已是「1 分钟前」→ Vue 报
 * `Hydration text content mismatch`。首帧（服务端 + 客户端首次渲染）统一输出
 * 空串，挂载后再计算，两端首帧因此逐字相同。
 */
const mounted = ref(false);
onMounted(() => {
  mounted.value = true;
});

function formatTime(value: number | string | Date): string {
  if (!mounted.value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const now = Date.now();
  const diff = now - date.getTime();
  if (diff < 60000) return t("conversationSidebar.justNow");
  if (diff < 3600000) return t("conversationSidebar.minutesAgo", { n: Math.floor(diff / 60000) });
  if (diff < 86400000) return t("conversationSidebar.hoursAgo", { n: Math.floor(diff / 3600000) });
  // 走 `dt()` 而非 `toLocaleDateString()`：后者不带 locale 参数时按**浏览器默认语言**
  // 格式化，与组件库 i18n 语言无关 —— 切成英文后这里仍输出 `2026/11/19`。
  // `dt()` 内部经 `safeIntlLocale` 归一 locale，并带 formatter 缓存。
  return dt(date, { dateStyle: "medium" });
}
</script>
