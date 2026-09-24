<template>
  <span :class="classes">
    <a
      v-if="sourceUrl"
      :href="sourceUrl"
      :target="external ? '_blank' : undefined"
      :rel="external ? 'noopener noreferrer' : undefined"
      :class="ns.e('link')"
      :aria-label="accessLabel"
      @click="handleClick"
    >
      <span :class="ns.e('text')">{{ displayIndex }}</span>
    </a>
    <button
      v-else
      type="button"
      :class="ns.e('button')"
      :aria-label="accessLabel"
      :title="props.title"
      @click="handleClick"
    >
      <span :class="ns.e('text')">{{ displayIndex }}</span>
    </button>
  </span>
</template>

<script setup lang="ts">
import "./inline-citation.css";
import { computed } from "vue";
import { safeHref } from "../../../utils/safe-href.js";
import { cn } from "../../../utils";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";

defineOptions({ name: "YdInlineCitation" });

interface Props {
  /** 引用序号，渲染为 [n] */
  index?: number;
  /** 来源标题（tooltip / aria-label） */
  title?: string;
  /** 来源 URL；提供时渲染为链接并默认可点击打开 */
  url?: string;
  /** 是否新窗口打开 */
  external?: boolean;
  /** 视觉变体 */
  variant?: "filled" | "ghost";
}

const props = withDefaults(defineProps<Props>(), {
  index: 0,
  title: "",
  url: "",
  external: true,
  variant: "ghost",
});

const emit = defineEmits<{
  /** 点击引用 */
  select: [index: number];
}>();

const ns = useNamespace("yd-inline-citation");
const { t } = useI18nSafe();

const displayIndex = computed(() => `[${Math.max(props.index, 0)}]`);
const accessLabel = computed(() => props.title || `${t("inlineCitation.source")} ${props.index}`);

const sourceUrl = computed(() => {
  if (!props.url) return "";
  // 经 safeHref 剥离空白/控制字符混淆并拦截 javascript:/vbscript:/data:，
  // 再以正向白名单限定仅有 http(s)/mailto，杜绝 about:/blob:/intent: 等可导航外部应用的 scheme。
  const cleaned = safeHref(props.url);
  if (!cleaned) return "";
  return /^(https?:\/\/|mailto:)/i.test(cleaned) ? cleaned : "";
});

const classes = computed(() => cn("yd-inline-citation", `yd-inline-citation--${props.variant}`));

function handleClick() {
  emit("select", props.index);
}
</script>
