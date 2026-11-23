import { ref, type Ref } from "vue";
import type { FlowNode, FlowConnection, FlowExportOptions } from "./types";
import { computeBoundingBox } from "./utils";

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
   * Get the bounding box of all content (uses shared computeBoundingBox)
   */
  function getContentBounds(): {
    x: number;
    y: number;
    width: number;
    height: number;
  } {
    const bb = computeBoundingBox(nodes.value, 40);
    if (!bb) return { x: 0, y: 0, width: 800, height: 600 };
    return { x: bb.minX, y: bb.minY, width: bb.width, height: bb.height };
  }

  /**
   * Clone SVG and prepare for export
   */
  function prepareSvgForExport(
    backgroundColor?: string,
    _padding: number = 40,
  ): SVGSVGElement | null {
    const svgEl = svgRef.value;
    if (!svgEl) return null;

    const bounds = getContentBounds();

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

      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(svg);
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
    const { pixelRatio = 2, backgroundColor = "#ffffff" } = options;

    try {
      const svg = prepareSvgForExport(backgroundColor, options.padding);
      if (!svg) return null;

      const bounds = getContentBounds();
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
      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(svg);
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
    const { pixelRatio = 2, quality = 0.92, backgroundColor = "#ffffff" } = options;

    try {
      const svg = prepareSvgForExport(backgroundColor, options.padding);
      if (!svg) return null;

      const bounds = getContentBounds();
      const canvas = document.createElement("canvas");
      canvas.width = bounds.width * pixelRatio;
      canvas.height = bounds.height * pixelRatio;

      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      ctx.scale(pixelRatio, pixelRatio);

      // JPEG doesn't support transparency, so fill white background
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, bounds.width, bounds.height);

      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(svg);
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
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    try {
      link.href = url;
      link.download = filename;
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
