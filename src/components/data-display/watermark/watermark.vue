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

// 每实例一块 canvas（实例内跨重渲染复用），不跨实例共享：
// 图片水印的 onload 是异步回调，共享画布会被其他实例/后到的渲染 resize+重绘，
// 迟到的 onload 再画再取就是脏图。SSR 下惰性创建。
let instanceCanvas: HTMLCanvasElement | null = null;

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

/** 渲染世代号：图片 onload 迟到时据此丢弃（renderWatermark 期间 props 已再变 / 已被新渲染覆盖） */
let renderToken = 0;

/** 单次平铺帧绘制：先整块重建画布（resize 同时重置变换矩阵），再按参数画一份单元 */
function drawTile(
  draw: (ctx: CanvasRenderingContext2D) => void,
  canvas: HTMLCanvasElement,
): CanvasRenderingContext2D | null {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const m = metrics.value;
  const rotateRad = (m.rotate * Math.PI) / 180;
  const rotatedWidth =
    Math.abs(m.width * Math.cos(rotateRad)) + Math.abs(m.height * Math.sin(rotateRad));
  const rotatedHeight =
    Math.abs(m.width * Math.sin(rotateRad)) + Math.abs(m.height * Math.cos(rotateRad));
  const gapX = m.gapX + rotatedWidth;
  const gapY = m.gapY + rotatedHeight;

  canvas.width = gapX;
  canvas.height = gapY;

  ctx.globalAlpha = m.opacity;
  // offsetX / offsetY：整块单元在平铺格子内的平移。`translate` 是**相对值**，
  // 与随后的 `rotate` 共用同一个已平移的坐标系 —— 偏移量因此不参与旋转，
  // 消费者拿到的是屏幕方向的直观位移。
  ctx.translate(gapX / 2 + m.offsetX, gapY / 2 + m.offsetY);
  ctx.rotate(rotateRad);
  ctx.font = `${props.fontWeight} ${m.fontSize}px ${props.fontFamily}`;
  ctx.fillStyle = props.fontColor;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  draw(ctx);
  return ctx;
}

/**
 * 归一化后的绘制度量 —— 画布尺寸、图片尺寸、平移与字体共用同一份来源。
 *
 * ⚠️ 图片分支曾直接用 `props.imageWidth!` 画图（非空断言绕过了归一化），
 * 而画布尺寸用的是 `finiteOr(props.imageWidth, 120)`：`imageWidth: NaN` 时两者
 * 不一致，图片按 `NaN` 宽绘制 ⇒ 整张图不出现（画布本身正常）。同一条数据必须
 * 只有一个来源。
 */
const metrics = computed(() => {
  const finiteOr = (raw: number | undefined, fallback: number) =>
    typeof raw === "number" && Number.isFinite(raw) ? raw : fallback;
  const isImage = !!props.image;
  const fontSize = finiteOr(props.fontSize, 14);
  return {
    isImage,
    fontSize,
    width: isImage ? finiteOr(props.imageWidth, 120) : fontSize * displayContent.value.length * 1.2,
    height: isImage ? finiteOr(props.imageHeight, 64) : fontSize * 2,
    rotate: finiteOr(props.rotate, -30),
    opacity: Math.min(1, Math.max(0, finiteOr(props.opacity, 1))),
    gapX: Math.max(0, finiteOr(props.gapX, 100)),
    gapY: Math.max(0, finiteOr(props.gapY, 80)),
    offsetX: finiteOr(props.offsetX, 0),
    offsetY: finiteOr(props.offsetY, 0),
  };
});

function renderWatermark() {
  if (props.disabled || !props.visible) {
    watermarkUrl.value = "";
    return;
  }

  if (!instanceCanvas && typeof document !== "undefined") {
    instanceCanvas = document.createElement("canvas");
  }
  const canvas = instanceCanvas;
  if (!canvas) return;

  const token = ++renderToken;

  if (props.image) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      // token 不匹配 = 已被新渲染/卸载取代：不写画布也不产出
      if (token !== renderToken) return;
      // onload 里**自带一次完整重建**（resize 重置矩阵）再画图，
      // 不依赖外层调用时留在 ctx 上的变换状态
      const m = metrics.value;
      const ctx = drawTile((c) => {
        c.drawImage(img, -m.width / 2, -m.height / 2, m.width, m.height);
      }, canvas);
      if (ctx) watermarkUrl.value = canvas.toDataURL();
    };
    img.onerror = () => {
      if (token !== renderToken) return;
      const ctx = drawTile((c) => {
        c.fillText(displayContent.value, 0, 0);
      }, canvas);
      if (ctx) watermarkUrl.value = canvas.toDataURL();
    };
    img.src = props.image;
  } else {
    const ctx = drawTile((c) => {
      c.fillText(displayContent.value, 0, 0);
    }, canvas);
    if (ctx) watermarkUrl.value = canvas.toDataURL();
  }
}

const containerStyle = "position: relative";

const overlayStyle = ref<string>("");

/** position → CSS background-position 关键字；未知值回落 left（与默认值一致） */
const positionKeyword = computed(() =>
  props.position === "center" || props.position === "right" ? props.position : "left",
);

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
    // tiled=false 时只铺一份，位置由 position 决定（文档：「非平铺时的位置」）。
    // 平铺时 position 无意义 —— `repeat` 会铺满，对齐只影响起始相位。
    props.tiled ? "background-repeat: repeat" : "background-repeat: no-repeat",
    props.tiled ? "" : `background-position: ${positionKeyword.value}`,
  ]
    .filter(Boolean)
    .join("; ");
}

watch(watermarkUrl, updateOverlayStyle);
// tiled / position / zIndex 不进 canvas，只影响覆盖层 CSS，因此单独驱动样式重算
watch([() => props.tiled, positionKeyword, () => props.zIndex], updateOverlayStyle);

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
    () => props.visible,
    () => props.disabled,
  ],
  // position / tiled / zIndex 不进 canvas，由 updateOverlayStyle 的样式 watch 处理，
  // 放进这里会白白触发一次 toDataURL（大画布下是毫秒级开销）
  () => renderWatermark(),
  { deep: true },
);

let observer: MutationObserver | null = null;

function startTamperGuard() {
  if (!containerRef.value || observer) return;
  // 缺 MutationObserver 时只是失去防篡改自愈能力，水印本身照常渲染 ——
  // 裸构造会让 onMounted 抛 TypeError、整个组件挂载失败，降级更划算。
  if (typeof MutationObserver === "undefined") return;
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
  debouncedRender.cancel();
  stopTamperGuard();
  // 作废迟到的图片 onload；canvas 是实例级 DOM 离体即 GC，引用不必置空
  renderToken++;
});
</script>
