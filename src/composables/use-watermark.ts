/**
 * Watermark composable
 * 全局水印功能
 */
import { ref, type Ref } from "vue";
import { generateId, debounce, THROTTLE_DEFAULTS } from "../utils/core";
import { safeQuerySelector } from "../utils/safe-query-selector";
import { logger } from "../utils/logger.js";
import { onEvent } from "../utils/event-registry";
import { t } from "../locales/index.js";

export interface WatermarkOptions {
  /** 水印内容 */
  content?: string;
  /** 图片水印 */
  image?: string;
  /** 图片宽度 */
  imageWidth?: number;
  /** 图片高度 */
  imageHeight?: number;
  /** 字体大小 */
  fontSize?: number;
  /** 字体颜色 */
  fontColor?: string;
  /** 字体 */
  fontFamily?: string;
  /** 字体粗细 */
  fontWeight?: number | string;
  /** 旋转角度 */
  rotate?: number;
  /** 透明度 */
  opacity?: number;
  /** 水平间距 */
  gapX?: number;
  /** 垂直间距 */
  gapY?: number;
  /** 水平偏移 */
  offsetX?: number;
  /** 垂直偏移 */
  offsetY?: number;
  /** 位置模式: tiled-平铺, single-单个 */
  mode?: "tiled" | "single";
  /** 单个模式时的对齐位置 */
  position?: "left" | "center" | "right";
  /** 水印层级 */
  zIndex?: number;
}

/**
 * 归一化后的水印配置。
 *
 * `image` 有意写成可选：文字水印下它就是 `undefined`，用
 * `Required<WatermarkOptions>` 会逼出一个 `undefined as unknown as string`
 * 的类型谎言（`config.value.image` 声明为 `string`、实际恒为 `undefined`）。
 */
export type ResolvedWatermarkConfig = Required<Omit<WatermarkOptions, "image">> & {
  image?: string;
};

const DEFAULT_WATERMARK: ResolvedWatermarkConfig = {
  content: t("watermark.content"),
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
  mode: "tiled",
  position: "left",
  zIndex: 9999,
};

function resolveDefaults(options: WatermarkOptions): ResolvedWatermarkConfig {
  // 不能写成 `{ ...DEFAULT_WATERMARK, ...options }`：消费者常把多份配置展开合并，
  // 其中 `fontSize: undefined` 这类显式空值同样会覆盖默认值，拼出 `undefinedpx`。
  const resolved = { ...DEFAULT_WATERMARK };
  for (const key of Object.keys(options) as (keyof WatermarkOptions)[]) {
    const value = options[key];
    if (value !== undefined) {
      Object.assign(resolved, { [key]: value });
    }
  }
  return resolved;
}

/**
 * 创建全局水印
 *
 * @param container - 水印容器元素或选择器
 * @param options - 水印配置
 * @returns 控制对象
 *
 * @example
 * ```ts
 * const { update, remove } = createWatermark('#app', {
 *   content: '版权所有',
 *   fontSize: 16,
 *   rotate: -15,
 * });
 * ```
 */
export function createWatermark(container: string | HTMLElement, options: WatermarkOptions = {}) {
  // `container` 是消费者传入的裸选择器：写错（`.foo[` / `#1abc`）会让
  // `querySelector` 抛 `DOMException`。写错与「没找到容器」同语义，统一走日志 + 空实现。
  const containerEl: HTMLElement | null =
    typeof container === "string" ? safeQuerySelector(container) : container;

  // 两条分支必须返回**同一个形状**：`cleanup` / `config` 只在找到容器时才存在，
  // 会让选择器写错的消费者拿到 `TypeError: cleanup is not a function`。
  if (!containerEl) {
    logger.watermark.error("Container not found:", container);
    return {
      update: () => {},
      remove: () => {},
      cleanup: () => {},
      config: ref(resolveDefaults(options)) as Ref<ResolvedWatermarkConfig>,
    };
  }

  const config: ResolvedWatermarkConfig = resolveDefaults(options);
  const watermarkId = generateId("wm_");
  let watermarkEl: HTMLElement | null = null;
  let isCleared = false; // 防止重复清理

  const createWatermarkElement = () => {
    const el = document.createElement("div");
    el.className = "yd-watermark-global";
    el.id = watermarkId;
    el.style.cssText = `
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      overflow: hidden;
      z-index: ${config.zIndex};
    `;

    // Create watermark items based on mode
    if (config.mode === "single") {
      const item = createSingleWatermark(config);
      el.appendChild(item);
    } else {
      const items = createTiledWatermarks(config, containerEl);
      items.forEach((item) => el.appendChild(item));
    }

    return el;
  };

  const createSingleWatermark = (cfg: typeof config) => {
    const item = document.createElement("div");
    item.style.cssText = `
      position: absolute;
      display: flex;
      align-items: center;
      justify-content: center;
    `;

    if (cfg.image) {
      const img = document.createElement("img");
      img.src = cfg.image;
      img.style.cssText = `
        width: ${cfg.imageWidth}px;
        height: ${cfg.imageHeight}px;
        opacity: ${cfg.opacity};
        transform: rotate(${cfg.rotate}deg);
      `;
      item.appendChild(img);
    } else {
      item.style.cssText += `
        font-size: ${cfg.fontSize}px;
        font-family: ${cfg.fontFamily};
        font-weight: ${String(cfg.fontWeight)};
        color: ${cfg.fontColor};
        opacity: ${cfg.opacity};
        white-space: nowrap;
        transform: rotate(${cfg.rotate}deg);
      `;
      item.textContent = cfg.content;
    }

    // Position
    const rect = containerEl.getBoundingClientRect();
    let left = cfg.offsetX;
    let top = cfg.offsetY;

    if (cfg.position === "center") {
      left = (rect.width - cfg.imageWidth) / 2 + cfg.offsetX;
      top = (rect.height - cfg.imageHeight) / 2 + cfg.offsetY;
    } else if (cfg.position === "right") {
      left = rect.width - cfg.imageWidth - cfg.offsetX;
    }

    item.style.left = `${left}px`;
    item.style.top = `${top}px`;

    return item;
  };

  const createTiledWatermarks = (cfg: typeof config, container: HTMLElement): HTMLElement[] => {
    const canvas = document.createElement("canvas");
    const rect = container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    canvas.style.cssText = `
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    `;
    const ctx = canvas.getContext("2d");
    if (!ctx) return [];
    ctx.scale(dpr, dpr);

    const fontSize = cfg.fontSize;
    const rotate = cfg.rotate;
    const gapXVal = cfg.gapX;
    const gapYVal = cfg.gapY;
    const rotateRad = (rotate * Math.PI) / 180;

    ctx.globalAlpha = cfg.opacity;
    ctx.font = `${cfg.fontWeight} ${fontSize}px ${cfg.fontFamily}`;
    ctx.fillStyle = cfg.fontColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Measure text for spacing
    const metrics = ctx.measureText(cfg.content);
    const textWidth = metrics.width;
    const textHeight = fontSize * 1.2;
    const rotatedW =
      Math.abs(textWidth * Math.cos(rotateRad)) + Math.abs(textHeight * Math.sin(rotateRad));
    const rotatedH =
      Math.abs(textWidth * Math.sin(rotateRad)) + Math.abs(textHeight * Math.cos(rotateRad));

    const gapX = gapXVal + rotatedW;
    const gapY = gapYVal + rotatedH;

    const cols = Math.ceil(rect.width / gapX) + 1;
    const rows = Math.ceil(rect.height / gapY) + 1;

    for (let row = -1; row < rows; row++) {
      for (let col = -1; col < cols; col++) {
        const x = cfg.offsetX + col * gapX + (row % 2 === 0 ? gapX / 2 : 0) + textWidth / 2;
        const y = cfg.offsetY + row * gapY + textHeight / 2;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rotateRad);
        ctx.fillText(cfg.content, 0, 0);
        ctx.restore();
      }
    }

    return [canvas];
  };

  /**
   * 移除当前挂着的节点（内部原语）。
   *
   * ⚠️ `update()` 不能调 `remove()`：后者会把 `isCleared` 置为 `true`，而
   * `update()` 紧接着又把新节点插回 DOM —— 于是「元素在树上」与「已清理」
   * 同时成立，此后 `remove()` / `cleanup()` 全部早退，水印永久残留。
   * 实测：`create → update (resize 自动触发) → remove()` 后节点仍在。
   * 两件事必须分开：`detach()` 只摘节点，`remove()` 额外记录「已清理」。
   */
  const detach = () => {
    if (watermarkEl?.parentNode) {
      watermarkEl.parentNode.removeChild(watermarkEl);
    }
    watermarkEl = null;
  };

  const update = () => {
    isCleared = false; // 重新更新时重置清理状态
    detach();
    watermarkEl = createWatermarkElement();
    containerEl.appendChild(watermarkEl);
  };

  const remove = () => {
    if (isCleared) return;
    detach();
    isCleared = true;
  };

  // Apply position style to container
  if (containerEl) {
    const originalPosition = containerEl.style.position;
    if (originalPosition !== "absolute" && originalPosition !== "relative") {
      containerEl.style.position = "relative";
    }
  }

  // Initial render
  update();

  // 使用防抖优化 resize 事件处理
  const debouncedHandleResize = debounce(() => {
    if (config.mode === "tiled") {
      update();
    }
  }, THROTTLE_DEFAULTS.resize);

  const unsubscribeResize = onEvent("resize", debouncedHandleResize);

  // 返回清理函数供外部调用（需在组件 onUnmounted 中调用 cleanup()）
  const cleanup = () => {
    unsubscribeResize();
    debouncedHandleResize.cancel();
    remove();
  };

  return {
    update,
    remove,
    cleanup, // 显式清理函数，供非Vue组件上下文使用
    config: ref<ResolvedWatermarkConfig>(config),
  };
}

/**
 * 移除全局水印
 */
export function removeWatermark(container: string | HTMLElement) {
  const containerEl = typeof container === "string" ? safeQuerySelector(container) : container;

  if (containerEl) {
    const watermark = containerEl.querySelector(".yd-watermark-global");
    if (watermark) {
      containerEl.removeChild(watermark);
    }
  }
}
