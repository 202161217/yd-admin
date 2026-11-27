import { ref, type Ref } from "vue";
import type { FlowNode, FlowConnection, FlowExportOptions } from "./types";
import { computeBoundingBox } from "./utils";
import { stripXmlIllegalChars } from "../../../utils/strip-xml-illegal";

/**
 * Export composable for flow charts.
 * Supports PNG, SVG, and JPEG export.
 *
 * @param svgRef - Ref to the SVG element
 * @param nodes - Ref to the node array
 * @param connections - Ref to the connection array
 */
export function useExport(
  svgRef: Ref<SVGSVGElement | null>,
  nodes: Ref<FlowNode[]>,
  _connections: Ref<FlowConnection[]>,
) {
  const isExporting = ref(false);

  /**
   * 导出选项归一化。
   *
   * `pixelRatio` / `quality` 的类型都是 `number`，`0` / `NaN` / `Infinity` /
   * 负数全部合法，而它们直接进入 `canvas.width` 与 `toBlob` 的质量参数。实测：
   *
   * | 输入 | 后果 |
   * | ---- | ---- |
   * | `pixelRatio: 0` / 负数 | `canvas.width = 0`（负值被钳到 0）⇒ `toBlob` 回调 **`null`** ⇒ `exportPng` 静默返回 `null`，**用户点击导出毫无反应、无报错** |
   * | `pixelRatio: NaN` / `Infinity` | 赋值后被浏览器钳到默认 `300×150` ⇒ 导出图**静默降级为缩略图** |
   * | `quality` 越界 | `toBlob` 的第三参数规范落域 `[0,1]`，越界值行为依实现而异；`NaN` 会走实现默认 |
   *
   * 回落 `2`（文档默认）。`quality` 钳到 `[0,1]`，`NaN` 回落 `0.92`。
   */
  function normalizePixelRatio(raw: number | undefined): number {
    return raw !== undefined && Number.isFinite(raw) && raw > 0 ? raw : 2;
  }

  function normalizeQuality(raw: number | undefined): number {
    if (raw === undefined || !Number.isFinite(raw)) return 0.92;
    return Math.min(1, Math.max(0, raw));
  }

  /**
   * 序列化导出用 SVG。
   *
   * `XMLSerializer` 只转义 `<` `&` `"`，**不过滤 XML 1.0 非法码点**（实测：控制字符
   * 原样出现在产物里）。节点标签 / 连线标签都是消费者数据，带一个 `\u0000` 就让整份
   * `.svg` 不良构 —— 图片查看器与下游渲染器直接解析失败。
   */
  function serializeSvg(svg: SVGSVGElement): string {
    return stripXmlIllegalChars(new XMLSerializer().serializeToString(svg));
  }

  /** 导出边距默认值（历史行为，`padding` 未传时沿用） */
  const DEFAULT_PADDING = 40;

  /**
   * `padding` 归一化。
   *
   * 类型是 `number`，`NaN` / `Infinity` / 负数全部合法。它直接进入
   * `computeBoundingBox` 的 `minX - padding` / `maxX + padding` ——
   * `NaN` 会让 `viewBox` 变成 `"NaN NaN NaN NaN"`（整图不可见）、`Infinity` 同理，
   * 而 `canvas.width` 被钳到 0 后 `toBlob` 回调收到 `null`（导出静默无反应）。
   * 负边距会把内容裁掉一圈，语义上不是"边距"。
   *
   * 回落默认值 40；`0` 合法（导出内容紧贴边界）。
   */
  function normalizePadding(raw: number | undefined): number {
    if (raw === undefined) return DEFAULT_PADDING;
    return Number.isFinite(raw) && raw >= 0 ? raw : DEFAULT_PADDING;
  }

  /**
   * Get the bounding box of all content (uses shared computeBoundingBox)
   *
   * `padding` 参与包围盒外扩：导出时传 0 得到紧贴内容的画布，
   * 不传时沿用 `DEFAULT_PADDING`（40）。
   */
  function getContentBounds(padding: number = DEFAULT_PADDING): {
    x: number;
    y: number;
    width: number;
    height: number;
  } {
    const bb = computeBoundingBox(nodes.value, normalizePadding(padding));
    if (!bb) return { x: 0, y: 0, width: 800, height: 600 };
    return { x: bb.minX, y: bb.minY, width: bb.width, height: bb.height };
  }

  /**
   * Clone SVG and prepare for export
   */
  function prepareSvgForExport(
    backgroundColor?: string,
    padding: number = DEFAULT_PADDING,
  ): SVGSVGElement | null {
    const svgEl = svgRef.value;
    if (!svgEl) return null;

    const bounds = getContentBounds(padding);

    // Clone the SVG
    const clone = svgEl.cloneNode(true) as SVGSVGElement;

    // Set explicit dimensions and viewBox
    clone.setAttribute("width", String(bounds.width));
    clone.setAttribute("height", String(bounds.height));
    clone.setAttribute("viewBox", `${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`);

    // Remove transform group (we want the raw coordinates)
    const transformGroup = clone.querySelector("g[transform]");
    if (transformGroup) {
      transformGroup.removeAttribute("transform");
    }

    // Add background if specified
    if (backgroundColor) {
      const bgRect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      bgRect.setAttribute("x", String(bounds.x));
      bgRect.setAttribute("y", String(bounds.y));
      bgRect.setAttribute("width", String(bounds.width));
      bgRect.setAttribute("height", String(bounds.height));
      bgRect.setAttribute("fill", backgroundColor);
      clone.insertBefore(bgRect, clone.firstChild);
    }

    // Add inline styles
    // 导出产物是独立 SVG 文档，外部 --yd-* 变量不可达：在导出时机解析主题 token 实际值并内联，
    // 使导出图随当前亮/暗主题渲染。token 不可解析（非 Element / 无样式表环境）时回退历史中性色。
    let nodeTextFill = "#262626";
    let labelFill = "#8c8c8c";
    try {
      const computedStyle = window.getComputedStyle(svgEl);
      nodeTextFill = computedStyle.getPropertyValue("--yd-color-fg").trim() || nodeTextFill;
      labelFill = computedStyle.getPropertyValue("--yd-color-muted-fg").trim() || labelFill;
    } catch {
      // keep fallbacks
    }
    const styles = document.createElement("style");
    styles.textContent = `
      .yd-flow-chart__node-text {
        font-size: 14px;
        fill: ${nodeTextFill};
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      }
      .yd-flow-chart__connection-label {
        font-size: 12px;
        fill: ${labelFill};
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      }
    `;
    clone.insertBefore(styles, clone.firstChild);

    return clone;
  }

  /**
   * Export as SVG
   */
  async function exportSvg(options: FlowExportOptions = {}): Promise<Blob | null> {
    isExporting.value = true;

    try {
      const svg = prepareSvgForExport(options.backgroundColor, options.padding);
      if (!svg) return null;

      const svgString = serializeSvg(svg);
      const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });

      return svgBlob;
    } finally {
      isExporting.value = false;
    }
  }

  /**
   * Export as PNG
   */
  async function exportPng(options: FlowExportOptions = {}): Promise<Blob | null> {
    isExporting.value = true;
    const { backgroundColor = "#ffffff" } = options;
    const pixelRatio = normalizePixelRatio(options.pixelRatio);

    try {
      const svg = prepareSvgForExport(backgroundColor, options.padding);
      if (!svg) return null;

      // 与 prepareSvgForExport 用同一份 padding 算 canvas 尺寸，
      // 否则 viewBox 与画布比例不一致 ⇒ 内容被拉伸/裁切
      const bounds = getContentBounds(options.padding);
      const canvas = document.createElement("canvas");
      canvas.width = bounds.width * pixelRatio;
      canvas.height = bounds.height * pixelRatio;

      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      // Scale for high DPI
      ctx.scale(pixelRatio, pixelRatio);

      // Draw background
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, bounds.width, bounds.height);

      // Convert SVG to image
      const svgString = serializeSvg(svg);
      const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(svgBlob);

      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0, bounds.width, bounds.height);
          URL.revokeObjectURL(url);

          canvas.toBlob(
            (blob) => {
              resolve(blob);
            },
            "image/png",
            1,
          );
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve(null);
        };
        img.src = url;
      });
    } finally {
      isExporting.value = false;
    }
  }

  /**
   * Export as JPEG
   */
  async function exportJpeg(options: FlowExportOptions = {}): Promise<Blob | null> {
    isExporting.value = true;
    const { backgroundColor = "#ffffff" } = options;
    const pixelRatio = normalizePixelRatio(options.pixelRatio);
    const quality = normalizeQuality(options.quality);

    try {
      const svg = prepareSvgForExport(backgroundColor, options.padding);
      if (!svg) return null;

      // 同 exportPng：viewBox 与 canvas 尺寸必须用同一份 padding
      const bounds = getContentBounds(options.padding);
      const canvas = document.createElement("canvas");
      canvas.width = bounds.width * pixelRatio;
      canvas.height = bounds.height * pixelRatio;

      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      ctx.scale(pixelRatio, pixelRatio);

      // JPEG doesn't support transparency, so fill white background
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, bounds.width, bounds.height);

      const svgString = serializeSvg(svg);
      const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(svgBlob);

      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0, bounds.width, bounds.height);
          URL.revokeObjectURL(url);

          canvas.toBlob(
            (blob) => {
              resolve(blob);
            },
            "image/jpeg",
            quality,
          );
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve(null);
        };
        img.src = url;
      });
    } finally {
      isExporting.value = false;
    }
  }

  /**
   * Download exported file
   *
   * ⚠️ `revokeObjectURL` 不能紧跟在 `click()` 后面同步调用：部分浏览器在下载真正开始前
   * 就回收 blob，结果是 **0 字节文件**且无任何报错。延后一个宏任务，等浏览器
   * 拿到 blob 引用后再撤销 —— 与 `chat-export.ts` / `use-table-export.ts` /
   * `artifacts-panel.vue` 同一规范。
   */
  function downloadBlob(blob: Blob, filename: string) {
    // SSR / 非安全上下文：无 document 或 createObjectURL 时静默返回，
    // 与 chat-export / use-table-export / artifacts-panel 同一契约。
    if (typeof document === "undefined" || typeof URL === "undefined") return;
    if (typeof URL.createObjectURL !== "function") return;

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    try {
      link.href = url;
      link.download = filename;
      link.rel = "noopener";
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
    } catch {
      // 无用户手势等场景下程序化点击会被拦截：立即回收，锚点由 finally 清理
      URL.revokeObjectURL(url);
      return;
    } finally {
      link.remove();
    }
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  /**
   * Export and download
   */
  async function exportAndDownload(
    format: "png" | "svg" | "jpeg" = "png",
    filename?: string,
    options: FlowExportOptions = {},
  ): Promise<boolean> {
    const defaultFilename = `flow-chart-${Date.now()}`;
    const name = filename || defaultFilename;

    let blob: Blob | null = null;

    switch (format) {
      case "svg":
        blob = await exportSvg(options);
        if (blob) downloadBlob(blob, `${name}.svg`);
        break;
      case "jpeg":
        blob = await exportJpeg(options);
        if (blob) downloadBlob(blob, `${name}.jpeg`);
        break;
      case "png":
      default:
        blob = await exportPng(options);
        if (blob) downloadBlob(blob, `${name}.png`);
        break;
    }

    return blob !== null;
  }

  return {
    isExporting,
    exportSvg,
    exportPng,
    exportJpeg,
    exportAndDownload,
    downloadBlob,
    getContentBounds,
  };
}
