<template>
  <div :class="classes" role="article" :aria-label="displayName">
    <!-- 头像纯装饰：可访问名已由根节点的 aria-label 提供，读屏不必再念一遍图标 -->
    <div v-if="showAvatar" :class="ns.e('avatar')" :style="avatarStyle" aria-hidden="true">
      <YdAvatar v-if="role === 'assistant'" :size="resolvedAvatarSize">
        <YdIcon name="sparkles" />
      </YdAvatar>
      <YdAvatar v-else :size="resolvedAvatarSize">
        <YdIcon name="user" />
      </YdAvatar>
    </div>

    <!-- Content -->
    <div :class="ns.e('content')">
      <!-- Name -->
      <div v-if="name || showName" :class="ns.e('name')">
        {{ displayName }}
      </div>

      <!-- Message bubble -->
      <!-- 可访问名已提到 role="article" 的根节点上：aria-label 挂在无语义的 div 上会被忽略 -->
      <div :class="ns.e('bubble')">
        <slot />
        <!-- R10：操作区（消息操作 / 编辑触发）随气泡内联，保持原 chat-page 结构契约 -->
        <slot name="actions" />
      </div>

      <!-- Timestamp -->
      <div v-if="showTimestamp" :class="ns.e('time')">
        {{ formattedTime }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./chat-bubble.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { dt } from "../../../locales/index.js";
import type { ComponentSize } from "../../../types";
import YdAvatar from "../../base/avatar/avatar.vue";
import YdIcon from "../icon/icon.vue";

defineOptions({
  name: "YdChatBubble",
});

/**
 * 根节点用 `role="article"` 而非 `role="listitem"`（R20）。
 *
 * ⚠️ 气泡挂在 `YdConversation` 里，而 `YdConversation` 的根节点是 `role="log"`，
 * **不是** `role="list"` —— 孤立的 `listitem` 没有 `list` 祖先属于无效 ARIA，
 * 辅助技术会直接忽略它，既拿不到列表语义也拿不到可访问名。
 * 会话气泡更贴切的语义是「文章」：有作者（角色）、有正文、可被单独引用。
 *
 * ⚠️ 这段说明必须放在 `<script>` 里：写在 `<template>` 顶层会让组件变成多根
 * fragment，后果是 `$attrs` 不再透传到根元素，且 `@vue/test-utils` 的
 * `attributes()` 读不到根节点属性（`vm.$el` 指向 fragment 锚点）。
 */

/**
 * 气泡角色。`tool` 供会话流渲染工具消息（R10 起 chat-page 的 AiChatRole 含 tool），
 * 视觉上沿用 assistant 样式（与 R10 前 chat-page 的实际表现一致）。
 */
type BubbleRole = "user" | "assistant" | "system" | "tool";

interface Props {
  /** 消息角色 */
  role?: BubbleRole;
  /** 显示名称 */
  name?: string;
  /** 是否显示头像 */
  showAvatar?: boolean;
  /** 是否显示名称 */
  showName?: boolean;
  /** 是否显示时间 */
  showTimestamp?: boolean;
  /** 时间戳 */
  timestamp?: Date | string | number;
  /** 尺寸 */
  size?: ComponentSize;
  /**
   * 视觉变体（R10）：
   * - `default` 独立气泡：宽松内边距 + --yd-radius-xl 圆角
   * - `compact` 会话流专用：收紧内边距 + --yd-ai-radius 圆角 + 描边 + 宽度约束
   *   对齐 YdChatPage 的消息区排版，供 chat-page 复用同一套气泡视觉
   */
  variant?: "default" | "compact";
  /** 是否显示描边（compact 变体默认带描边，与 chat-page 原视觉一致） */
  bordered?: boolean;
  /** 头像尺寸覆盖（像素）；不传则按 size 映射 */
  avatarSize?: number;
}

const props = withDefaults(defineProps<Props>(), {
  role: "assistant",
  showAvatar: true,
  showName: false,
  showTimestamp: false,
  variant: "default",
});

const ns = useNamespace("yd-chat-bubble");
const { size: configSize } = useConfig();
const { t } = useI18nSafe();

const resolvedSize = computed(() => props.size ?? configSize.value);

const displayName = computed(() => {
  if (props.name) return props.name;
  // 此前只有 assistant / 其它两分支，`tool` 会显示成「你」（真实缺陷，I5/A2 修复）
  if (props.role === "assistant") return t("chatBubble.assistant");
  if (props.role === "tool") return t("chatBubble.tool");
  return t("chatBubble.user");
});

const mappedAvatarSize = computed((): ComponentSize => {
  const sizeMap: Record<string, ComponentSize> = {
    mini: "mini",
    small: "mini",
    medium: "small",
    large: "medium",
  };
  return sizeMap[resolvedSize.value] || "small";
});

/**
 * 显式像素头像尺寸。脏值有两条独立的失效路径：
 * ① 内联盒（本组件的 `avatarStyle`）在负值时写出 `width: -20px` —— 元素塌陷；
 * ② 该值同时传给 `YdAvatar` 的 `size` prop，`NaN` / `Infinity` 在那边也不做校验。
 * 归一成"有限正数或 undefined"，两条路径共用同一个判定。
 */
const safeAvatarSize = computed(() => {
  const v = props.avatarSize;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : undefined;
});

/** 头像尺寸：显式像素优先，否则按 size 映射到 ComponentSize */
const resolvedAvatarSize = computed(
  (): ComponentSize | number => safeAvatarSize.value ?? mappedAvatarSize.value,
);

/** 显式像素头像时需同时约束容器盒（YdAvatar 数字尺寸与容器对齐） */
const avatarStyle = computed(() => {
  const v = safeAvatarSize.value;
  if (v === undefined) return undefined;
  return { width: `${v}px`, height: `${v}px` };
});

const formattedTime = computed(() => {
  if (!props.timestamp) return "";
  // 走 `dt()` 而非 `toLocaleTimeString([])`：后者不带 locale 参数时按**浏览器默认
  // 语言**格式化，与组件库 i18n 语言无关。`dt()` 内部已处理 Invalid Date（返回空串），
  // 经 `safeIntlLocale` 归一 locale，并带 formatter 缓存。
  return dt(props.timestamp, { hour: "2-digit", minute: "2-digit" });
});

const classes = computed(() =>
  cn(
    "yd-chat-bubble",
    `yd-chat-bubble--${props.role}`,
    `yd-chat-bubble--${resolvedSize.value}`,
    `yd-chat-bubble--${props.variant}`,
    props.bordered && "yd-chat-bubble--bordered",
  ),
);
</script>
