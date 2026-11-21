<template>
  <div ref="containerRef" :class="ns.b()" :style="containerStyle">
    <slot />
    <div v-if="visible && !disabled" :class="ns.e('overlay')" :style="overlayStyle" />
  </div>
</template>

<script setup lang="ts">
import "./watermark.css";
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import { debounce } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { onEvent } from "../../../utils/event-registry";
import { useI18nSafe } from "../../../composables/use-i18n.js";

const ns = useNamespace("yd-watermark");
const { t } = useI18nSafe();

// Reuse a single canvas to avoid memory leaks from repeated createElement
// Lazy-init to avoid crashing in SSR environments
let sharedCanvas: HTMLCanvasElement | null = null;
let sharedCtx: CanvasRenderingContext2D | null = null;

function ensureCanvas(): CanvasRenderingContext2D | null {
  if (!sharedCanvas && typeof document !== "undefined") {
    sharedCanvas = document.createElement("canvas");
    sharedCtx = sharedCanvas.getContext("2d");
  }
  return sharedCtx;
}

defineOptions({
  name: "YdWatermark",
});

export interface WatermarkProps {
  /** 水印内容（文本或图片URL） */
  content?: string;
  /** 图片水印源 */
  image?: string;
  /** 图片宽度 */
  imageWidth?: number;
  /** 图片高度 */
  imageHeight?: number;
  /** 文字大小 */
  fontSize?: number;
  /** 文字颜色 */
  fontColor?: string;
  /** 文字字体 */
  fontFamily?: string;
  /** 文字粗细 */
  fontWeight?: number | string;
  /** 水印旋转角度 */
  rotate?: number;
  /** 水印透明度 */
  opacity?: number;
  /** 水印间距（水平） */
  gapX?: number;
  /** 水印间距（垂直） */
  gapY?: number;
  /** 水印偏移（水平） */
  offsetX?: number;
  /** 水印偏移（垂直） */
  offsetY?: number;
  /** 水印位置 */
  position?: "left" | "center" | "right";
  /** 是否铺满 */
  tiled?: boolean;
  /** 水印层级 */
  zIndex?: number;
  /** 是否可见 */
  visible?: boolean;
  /** 是否禁用 */
  disabled?: boolean;
}

const props = withDefaults(defineProps<WatermarkProps>(), {
  content: "",
  image: undefined,
  imageWidth: 120,
  imageHeight: 64,
  fontSize: 14,
  fontColor: "rgba(0, 0, 0, 0.15)",
  fontFamily: "sans-serif",
  fontWeight: "normal",
  rotate: -30,
  opacity: 1,
  gapX: 100,
  gapY: 80,
  offsetX: 0,
  offsetY: 0,
  position: "left",
  tiled: true,
  zIndex: 9999,
  visible: true,
  disabled: false,
});

const displayContent = computed(() => props.content || t("watermark.content"));

const containerRef = ref<HTMLElement | null>(null);
const watermarkUrl = ref("");

function renderWatermark() {
  if (props.disabled || !props.visible) {
    watermarkUrl.value = "";
    return;
  }

  const ctx = ensureCanvas();
  const canvas = sharedCanvas;
  if (!ctx || !canvas) return;

  const isImage = !!props.image;
  const width = isImage ? props.imageWidth : props.fontSize! * displayContent.value.length * 1.2;
  const height = isImage ? props.imageHeight : props.fontSize! * 2;
  const rotateRad = (props.rotate! * Math.PI) / 180;
  const rotatedWidth =
    Math.abs(width * Math.cos(rotateRad)) + Math.abs(height * Math.sin(rotateRad));
  const rotatedHeight =
    Math.abs(width * Math.sin(rotateRad)) + Math.abs(height * Math.cos(rotateRad));

  const gapX = props.gapX! + rotatedWidth;
  const gapY = props.gapY! + rotatedHeight;

  canvas.width = gapX;
  canvas.height = gapY;

  ctx.globalAlpha = props.opacity;
  ctx.translate(gapX / 2, gapY / 2);
  ctx.rotate(rotateRad);

  if (isImage && props.image) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      ctx.drawImage(
        img,
        -props.imageWidth! / 2,
        -props.imageHeight! / 2,
        props.imageWidth!,
        props.imageHeight!,
      );
      watermarkUrl.value = canvas.toDataURL();
    };
    img.onerror = () => {
      ctx.font = `${props.fontWeight} ${props.fontSize}px ${props.fontFamily}`;
      ctx.fillStyle = props.fontColor;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(displayContent.value, 0, 0);
      watermarkUrl.value = canvas.toDataURL();
    };
    img.src = props.image;
  } else {
    ctx.font = `${props.fontWeight} ${props.fontSize}px ${props.fontFamily}`;
    ctx.fillStyle = props.fontColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(displayContent.value, 0, 0);
    watermarkUrl.value = canvas.toDataURL();
  }
}

const containerStyle = "position: relative";

const overlayStyle = ref<string>("");

function updateOverlayStyle() {
  if (!watermarkUrl.value) {
    overlayStyle.value = "";
    return;
  }
  const size = watermarkUrl.value.length > 0 ? `url(${watermarkUrl.value})` : "";
  overlayStyle.value = [
    "position: absolute",
    "top: 0",
    "left: 0",
    "width: 100%",
    "height: 100%",
    "pointer-events: none",
    "overflow: hidden",
    `z-index: ${props.zIndex}`,
    `background-image: ${size}`,
    "background-repeat: repeat",
  ].join("; ");
}

watch(watermarkUrl, updateOverlayStyle);

const debouncedRender = debounce(renderWatermark, 300);

// ⚠️ 必须用**多源数组形式** `watch([() => a, ...], cb)`。
// 写成 `watch(() => [a, b, ...], cb)` 时每次返回**新数组**，`Object.is` 恒不等 →
// 源永远「变化」，配合下面的 `deep: true` 会让任意响应式依赖变化都触发一次
// **全量 canvas 重绘**（长挂载 + 父级频繁更新时是持续无谓开销）。
watch(
  [
    () => displayContent.value,
    () => props.image,
    () => props.imageWidth,
    () => props.imageHeight,
    () => props.fontSize,
    () => props.fontColor,
    () => props.fontFamily,
    () => props.fontWeight,
    () => props.rotate,
    () => props.opacity,
    () => props.gapX,
    () => props.gapY,
    () => props.offsetX,
    () => props.offsetY,
    () => props.position,
    () => props.tiled,
    () => props.visible,
    () => props.disabled,
  ],
  () => renderWatermark(),
  { deep: true },
);

let observer: MutationObserver | null = null;

function startTamperGuard() {
  if (!containerRef.value || observer) return;
  observer = new MutationObserver((mutations) => {
    if (props.disabled || !props.visible) return;
    for (const m of mutations) {
      if (m.type === "childList") {
        for (const node of Array.from(m.removedNodes)) {
          if (node instanceof HTMLElement && node.classList.contains(ns.e("overlay"))) {
            containerRef.value?.appendChild(node);
          }
        }
      }
      if (m.type === "attributes" && m.attributeName === "style") {
        renderWatermark();
      }
    }
  });
  // attributeFilter 收窄到 style：防篡改只关心样式改动，
  // 不加过滤时容器内任意属性变更（如 Vue 的 data-v hash、aria 更新）都会唤醒回调
  observer.observe(containerRef.value, {
    childList: true,
    attributes: true,
    attributeFilter: ["style"],
    subtree: true,
  });
}

function stopTamperGuard() {
  observer?.disconnect();
  observer = null;
}

const unsubscribeResize = onEvent("resize", debouncedRender);

onMounted(() => {
  renderWatermark();
  startTamperGuard();
});

onUnmounted(() => {
  unsubscribeResize();
  stopTamperGuard();
});
</script>
