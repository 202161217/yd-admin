<template>
  <div :class="emptyClasses">
    <div v-if="$slots.image || imageUrl || type !== 'none'" :class="e('icon-wrapper')">
      <slot name="image">
        <img
          v-if="imageUrl"
          :src="imageUrl"
          :alt="imageAlt"
          :style="imageStyle"
          :class="e('image')"
        />
        <div v-else-if="iconName" :class="e('icon-circle')">
          <YdIcon :name="iconName" :size="iconSize" />
        </div>
      </slot>
    </div>
    <div v-if="$slots.title || title" :class="e('title')">
      <slot name="title">{{ title }}</slot>
    </div>
    <div :class="e('description')">
      <slot>{{ resolvedDescription }}</slot>
    </div>
    <div v-if="$slots.action" :class="e('action')">
      <slot name="action" />
    </div>
  </div>
</template>

<script setup lang="ts">
import "./empty.css";
import { computed } from "vue";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import YdIcon from "../../base/icon/icon.vue";
import type { EmptyType, EmptySize } from "../../../types";
import type { CSSProperties } from "vue";

const { e, m } = useNamespace("yd-empty");
const { t } = useI18nSafe();
defineOptions({ name: "YdEmpty" });

interface Props {
  /** 标题文本 */
  title?: string;
  /** 描述文本 */
  description?: string;
  /** 类型预设 */
  type?: EmptyType;
  /** 尺寸 */
  size?: EmptySize;
  /** 自定义图片 URL */
  imageUrl?: string;
  /**
   * 自定义图片的替代文本。默认空串 = 装饰性图片（读屏跳过）。
   * 不写 `alt` 属性时浏览器会朗读 URL 文件名，因此必须显式渲染。
   */
  imageAlt?: string;
  /** 自定义图标名 */
  icon?: string;
  /** 图片样式 */
  imageStyle?: CSSProperties;
}

const props = withDefaults(defineProps<Props>(), {
  title: "",
  description: "",
  type: "default",
  size: "medium",
  imageUrl: "",
  imageAlt: "",
  icon: "",
  imageStyle: () => ({}),
});

/** 尺寸 → icon 大小映射 */
const iconSizeMap: Record<EmptySize, number> = { small: 40, medium: 64, large: 96 };
const iconSize = computed(() => iconSizeMap[props.size]);

/** 类型 → 图标名映射 */
const iconNameMap: Record<string, string> = {
  default: "info-circle",
  search: "search",
  network: "wifi-off",
  success: "success-circle",
  warning: "warning-circle",
  error: "error-circle",
};

/** 优先使用自定义 icon，其次按 type 映射 */
const iconName = computed(() => {
  if (props.icon) return props.icon;
  return iconNameMap[props.type] || "";
});

/** 描述文本：优先使用 prop，其次按 type 使用 i18n */
const typeI18nKeyMap: Record<string, string> = {
  default: "empty.description",
  search: "empty.search",
  network: "empty.network",
  success: "empty.success",
  warning: "empty.warning",
  error: "empty.error",
};

const resolvedDescription = computed(() => {
  if (props.description) return props.description;
  const key = typeI18nKeyMap[props.type] || "empty.description";
  return t(key);
});

/** 样式类 */
const emptyClasses = computed(() => cn("yd-empty", m(props.size), m(`type-${props.type}`)));
</script>
