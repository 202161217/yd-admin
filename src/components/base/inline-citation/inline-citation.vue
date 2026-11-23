<template>
  <span
    ref="triggerRef"
    :class="classes"
    @mouseenter="onMouseEnter"
    @mouseleave="onMouseLeave"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
  >
    <a
      v-if="sourceUrl"
      :href="sourceUrl"
      :target="external ? '_blank' : undefined"
      :rel="external ? 'noopener noreferrer' : undefined"
      :class="ns.e('link')"
      :aria-label="accessLabel"
      :aria-describedby="describedBy"
      @click="handleClick"
    >
      <span :class="ns.e('text')">{{ displayIndex }}</span>
    </a>
    <button
      v-else
      type="button"
      :class="ns.e('button')"
      :aria-label="accessLabel"
      :aria-describedby="describedBy"
      @click="handleClick"
    >
      <span :class="ns.e('text')">{{ displayIndex }}</span>
    </button>
    <Teleport to="body">
      <Transition name="yd-inline-citation">
        <!--
          预览卡刻意**只放文本、不放可点击元素**：`role="tooltip"` 的语义要求
          内容非交互（WAI-ARIA），否则键盘用户会聚焦到 tooltip 内部而无法用
          Escape 关闭。真正的「打开来源」动作由触发元素自身承担。
        -->
        <div
          v-if="previewOpen"
          :id="previewId"
          ref="popupRef"
          :class="ns.e('preview')"
          :style="previewStyle"
          role="tooltip"
        >
          <p v-if="props.title" :class="ns.e('preview-title')">{{ props.title }}</p>
          <p v-if="props.summary" :class="ns.e('preview-summary')">{{ props.summary }}</p>
          <p v-if="sourceUrl" :class="ns.e('preview-url')">{{ sourceUrl }}</p>
          <p v-if="sourceUrl" :class="ns.e('preview-hint')">{{ t("inlineCitation.openHint") }}</p>
          <span :class="[ns.e('arrow'), ns.e(`arrow--${arrowPlacement}`)]" />
        </div>
      </Transition>
    </Teleport>
  </span>
</template>

<script setup lang="ts">
import "./inline-citation.css";
import { computed, ref, useId } from "vue";
import { safeLinkHref } from "../../../utils/safe-href.js";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { usePopper } from "../../../composables/use-popper";
import { usePopperPosition } from "../../../composables/use-popper-position";
import { Z_INDEX } from "../../../styles/tokens";

defineOptions({ name: "YdInlineCitation" });

interface Props {
  /** 引用序号，渲染为 [n] */
  index?: number;
  /** 来源标题（预览卡首行 / aria-label） */
  title?: string;
  /** 来源摘要（预览卡第二行） */
  summary?: string;
  /** 来源 URL；提供时渲染为链接并默认可点击打开 */
  url?: string;
  /** 是否新窗口打开 */
  external?: boolean;
  /** 视觉变体 */
  variant?: "filled" | "ghost";
  /** 预览卡出现方位（视口空间不足时自动翻转） */
  placement?: "top" | "bottom";
}

const props = withDefaults(defineProps<Props>(), {
  index: 0,
  title: "",
  summary: "",
  url: "",
  external: true,
  variant: "ghost",
  placement: "top",
});

const emit = defineEmits<{
  /** 点击引用 */
  select: [index: number];
}>();

const ns = useNamespace("yd-inline-citation");
const { t } = useI18nSafe();

/**
 * 引用序号直接以 `[N]` 形式上屏，`Math.max(NaN, 0)` 会原样返回 `NaN` ——
 * 未归一时用户看到的是字面量 **`[NaN]`**；`Infinity` 则是 `[Infinity]`。
 * 两者都不报错，只是正文里多出一段看不懂的文字。`select` 事件也带同一个值，
 * 消费者据它去索引来源数组会拿到 `undefined`。
 */
const safeIndex = computed(() => {
  const v = props.index;
  return typeof v === "number" && Number.isFinite(v) ? Math.max(Math.trunc(v), 0) : 0;
});
const displayIndex = computed(() => `[${safeIndex.value}]`);
const accessLabel = computed(
  () => props.title || `${t("inlineCitation.source")} ${safeIndex.value}`,
);

const sourceUrl = computed(() =>
  // allowRelative=false：引用指向的是外部来源，`#锚点` / `/站内路径` 在这里没有意义，
  // 而来源列表（sources / source-panel）需要它们，故白名单差异显式落在参数上。
  safeLinkHref(props.url),
);

const classes = computed(() => cn("yd-inline-citation", `yd-inline-citation--${props.variant}`));

// 预览卡：hover 与键盘聚焦等价（WAI-ARIA tooltip 模式），
// 故直接复用 usePopper 的 hover 触发（它已把 focusin 一并接管）。
const popupRef = ref<HTMLElement>();
const popper = usePopper({
  trigger: "hover",
  delay: 120,
  onScroll: "reposition",
  repositionOnResize: true,
  excludePopupFromClickOutside: true,
  clickOpenDelay: false,
  interactiveHover: false,
  popupRef,
});

const { triggerRef, visible, repositionKey, onMouseEnter, onMouseLeave, onFocusIn, onFocusOut } =
  popper;

// 没有可展示内容时不弹空卡（空 tooltip 对读屏用户是纯噪音）
const previewable = computed(() => Boolean(props.title || props.summary || sourceUrl.value));
const previewOpen = computed(() => visible.value && previewable.value);

const previewId = `yd-inline-citation-preview-${useId()}`;
// 卡片仅在展开时存在于 DOM，故 aria-describedby 也只在这时挂上
// （指向不存在的 id 属于无效引用）
const describedBy = computed(() => (previewOpen.value ? previewId : undefined));

// 定位统一由 usePopperPosition 计算；arrowPlacement 取**翻转后**的最终方位，
// 因此箭头永远贴在卡片朝向触发元素的那一侧
const { style: previewStyle, arrowPlacement } = usePopperPosition({
  triggerRef,
  repositionKey,
  params: computed(() => ({
    placement: props.placement,
    offset: 8,
    zIndex: Z_INDEX.OVERLAY,
    variant: "tooltip",
  })),
});

function handleClick() {
  emit("select", safeIndex.value);
}
</script>
