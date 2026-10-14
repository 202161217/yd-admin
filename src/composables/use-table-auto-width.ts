/**
 * use-table-auto-width — 列宽 `auto`（内容自适应）的**实测**部分。
 *
 * ## 为什么需要它
 *
 * 普通（真实 `<table>`）模式下，`table-layout: auto` 由**浏览器原生**承担
 * 「按内容排 + 撑满容器」；虚拟模式是 `display: flex` 的 div 行，**没有**这个算法 ——
 * 每个 `<div>` 单元格独立按自己那一行的内容定宽，于是：
 * ① 同一列在不同行宽度不同 → **列与列跨行错位**；② 整行不撑满容器。
 * 本 composable 负责在虚拟模式下**全局实测一次**列的内容固有宽，
 * 再由 `distributeAutoWidths` 分配（见 `table-column-auto-width.ts`）。
 *
 * ## 测量技术：克隆真实单元格
 *
 * 对每列的**已渲染单元格**（表头 `th` + 当前渲染的行 `td`）做一次深克隆，
 * 抹掉行内样式后置 `width: max-content`，量 `getBoundingClientRect().width`，取各列最大值。
 *
 * ⚠️ **为什么不用 `Range.getBoundingClientRect()`**：它对**纯文本**单元格很准
 * （真机实测：被 `overflow: hidden` 裁到 86px 的单元格，Range 仍给出 252px 的内容宽，
 * 与未裁剪的对照单元格**逐像素一致**），但一旦单元格里是 `width: 100%` 的块级子元素
 * （插槽 / 图标容器），Range 量到的就是**单元格自身宽** → 「自适应」退化成「原样不变」，
 * **且不报错**。克隆法量的是「内容在 `max-content` 下的固有宽」，没有这个退化。
 *
 * ⚠️ **不用 `scrollWidth`**：单元格内容比列窄时 `scrollWidth === clientWidth`
 * （真机实测：内容固有宽 14px 的单元格，`scrollWidth` 给 144），拿不到固有宽。
 *
 * ## 实测的**时机与频次**（刻意保守）
 *
 * 只在「**测量输入**变了」时重测：容器宽、可用宽、各 `auto` 列的 `key/minWidth/maxWidth`、
 * 以及**数据引用**。**滚动时绝不重测** —— 虚拟模式只渲染可视行，若跟着滚动重测，
 * 列宽会随「当前可视内容」抖动。代价是「首屏没渲染到的超长内容不参与实测」，
 * 已在 `docs/components/table.md` 声明。
 */

import { ref, onUnmounted } from "vue";
import type { Ref } from "vue";
import type { Column } from "../components/data-display/table/types.js";
import {
  autoWidthClamps,
  distributeAutoWidths,
  isAutoColumnWidth,
  type AutoWidthEntry,
} from "./table-column-auto-width.js";
import { parseOptionalColumnWidthToPx } from "./table-column-width.js";

export interface UseTableAutoWidthOptions {
  /** 是否启用（虚拟模式 + 容器就绪）。关闭时清空结果，调用方回落到 CSS 的 `auto`。 */
  getEnabled: () => boolean;
  /** 测量范围（滚动容器）：其中所有 `[data-col-key]` 单元格都参与实测 */
  getContainerEl: () => HTMLElement | undefined;
  /**
   * **声明为 `auto` 的列**（可见叶子列、按渲染顺序）。
   *
   * ⚠️ 必须是**原始列定义**上的 `width === "auto"`，不能传「已解析成像素的有效列」——
   * 有效列的 `width` 已经是本 composable 上一轮算出的数字，再判一次 `auto` 会得到 `false`，
   * 于是第二帧起就「没有 auto 列了」，能力静默失效。
   */
  getAutoColumns: () => Column[];
  /**
   * 可分配给 `auto` 列的像素宽 = 容器可视宽 − 非 auto 列宽 − 行首特殊列宽。
   * `<= 0` 表示算不出（容器未就绪 / 非 auto 列已吃满）→ 只实测、不均分。
   */
  getAvailable: () => number;
  /** 数据引用（仅用于判断「是否需要重测」；换数据要重测） */
  getDataRef: () => unknown;
}

export interface UseTableAutoWidthReturn {
  /** `auto` 列的最终像素宽（键 = 列 key）；未启用 / 不可测时为空 Map */
  autoWidths: Ref<Map<string, number>>;
  /** 取某列的 auto 宽；非 auto 列 / 未测出 → `undefined`（调用方回落 `col.width`） */
  getAutoWidth: (col: Column) => number | undefined;
  /** 触发一次测量（由 `onMounted` / `onUpdated` 调用；输入未变时是空操作） */
  scheduleMeasure: () => void;
}

/**
 * 从被量元素上**复制到克隆体**的样式属性。
 *
 * ⚠️ 必须复制：克隆体被挂到 `document.body` 下（`position: fixed`，不影响页面布局），
 * 因而**脱离了 `.yd-table` 的样式上下文** —— 依赖祖先选择器 / 继承的字号、
 * 字体、内边距、边框都会失配。逐条复制**计算后**的值，测量才与真实渲染一致。
 * 用连字符小写的 CSS 属性名（配合 `setProperty` / `getPropertyValue`）。
 */
const COPIED_STYLE_PROPS = [
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "font-variant",
  "font-stretch",
  "letter-spacing",
  "word-spacing",
  "line-height",
  "text-transform",
  "text-indent",
  "direction",
  "writing-mode",
  "padding-left",
  "padding-right",
  "border-left-width",
  "border-right-width",
  "border-left-style",
  "border-right-style",
  "border-top-left-radius",
  "border-top-right-radius",
  "border-bottom-left-radius",
  "border-bottom-right-radius",
  "white-space",
  "box-sizing",
] as const;

/** 测量用容器：`position: fixed` 脱离文档流，不影响任何滚动区 */
function createProbe(): HTMLElement {
  const probe = document.createElement("div");
  probe.setAttribute("aria-hidden", "true");
  // 供测试识别「这个元素是测量容器」（jsdom 里只能靠桩量宽，必须能认出它）
  probe.setAttribute("data-yd-auto-width-probe", "");
  probe.style.cssText =
    "position:fixed;left:-10000px;top:0;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none;";
  document.body.appendChild(probe);
  return probe;
}

export function useTableAutoWidth(options: UseTableAutoWidthOptions): UseTableAutoWidthReturn {
  const autoWidths = ref<Map<string, number>>(new Map());
  let probe: HTMLElement | null = null;
  /** 上一次测量时的「输入指纹」；相同则跳过测量 */
  let measuredSignature: string | null = null;

  function getProbe(): HTMLElement | null {
    if (typeof document === "undefined") return null;
    if (!probe) probe = createProbe();
    return probe;
  }

  /**
   * 造一个「内容固有宽」测量用克隆体（含 padding / border）。
   *
   * ⚠️ **不在此处挂载**：挂载/移除会强制浏览器重排（reflow）。曾经的实现
   *    每个单元格各挂一次量一次 → N×M 次强制重排（B3-2）。现在由调用方
   *    **一次性批量挂载、统一量宽、统一移除**，一整轮测量只触发一次布局。
   */
  function buildProbeClone(cell: Element): HTMLElement | null {
    if (!getProbe()) return null;
    const computed = getComputedStyle(cell);
    const clone = cell.cloneNode(true) as HTMLElement;
    clone.removeAttribute("id");
    clone.removeAttribute("data-col-key");
    clone.removeAttribute("style");
    for (const prop of COPIED_STYLE_PROPS) {
      const value = computed.getPropertyValue(prop);
      if (value) clone.style.setProperty(prop, value);
    }
    clone.style.setProperty("width", "max-content");
    clone.style.setProperty("min-width", "0");
    clone.style.setProperty("max-width", "none");
    clone.style.setProperty("display", "inline-block");
    clone.style.setProperty("position", "static");
    clone.style.setProperty("box-sizing", "border-box");
    return clone;
  }

  /**
   * `auto` 列清单（按渲染顺序）。
   *
   * ⚠️ 仍然**再过一次 `isAutoColumnWidth`**（纵深防御）：调用方若把「有效列」
   * （`width` 已被解析成像素）传进来，这里若不过滤，会把普通定宽列也量一遍并
   * 写回一个「实测宽度」—— 表现为「定宽列被内容悄悄改宽」，且**不报错**。
   */
  function autoColumns(): Column[] {
    return options.getAutoColumns().filter((col) => isAutoColumnWidth(col.width));
  }

  function measureNow(): void {
    const container = options.getContainerEl();
    if (!container) return;
    const columns = autoColumns();
    if (columns.length === 0) {
      if (autoWidths.value.size > 0) autoWidths.value = new Map();
      return;
    }
    // 一次扫描建「列 key → 单元格」索引：避免每列各扫一遍 DOM
    const cellsByKey = new Map<string, Element[]>();
    for (const cell of container.querySelectorAll("[data-col-key]")) {
      const key = cell.getAttribute("data-col-key");
      if (!key) continue;
      const list = cellsByKey.get(key);
      if (list) list.push(cell);
      else cellsByKey.set(key, [cell]);
    }
    // B3-2：批量测量 —— 先统一挂载全部克隆体，再统一量宽，最后统一移除。
    // 曾经的实现「挂一个→量一个→移除一个」会让每次 getBoundingClientRect
    // 都撞上一次强制重排（N × M 次），列多 / 行长时整表明显卡顿。
    const host = getProbe();
    const measuredByKey = new Map<string, number>();
    if (host) {
      const mounted: Array<{ clone: HTMLElement; key: string }> = [];
      for (const col of columns) {
        for (const cell of cellsByKey.get(col.key) ?? []) {
          const clone = buildProbeClone(cell);
          if (!clone) continue;
          host.appendChild(clone);
          mounted.push({ clone, key: col.key });
        }
      }
      for (const { clone, key } of mounted) {
        const width = clone.getBoundingClientRect().width;
        const prev = measuredByKey.get(key);
        if (prev === undefined || width > prev) measuredByKey.set(key, width);
      }
      for (const { clone } of mounted) host.removeChild(clone);
    }
    const entries: AutoWidthEntry[] = columns.map((col) => ({
      key: col.key,
      measured: measuredByKey.get(col.key) ?? 0,
      ...autoWidthClamps(col, parseOptionalColumnWidthToPx),
    }));
    const next = distributeAutoWidths({ entries, available: options.getAvailable() });
    if (!sameWidths(next, autoWidths.value)) autoWidths.value = next;
  }

  function sameWidths(a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>): boolean {
    if (a.size !== b.size) return false;
    for (const [key, value] of a) {
      if (b.get(key) !== value) return false;
    }
    return true;
  }

  /**
   * 测量输入的指纹。
   *
   * ⚠️ **不含**「当前渲染了哪些行」：滚动时可视行一直在变，若把它算进指纹就会
   * 每帧重测 → 列宽随可视内容抖动（见文件头注释）。
   */
  function signature(): string {
    const parts: string[] = [String(options.getAvailable())];
    for (const col of autoColumns()) {
      const clamps = autoWidthClamps(col, parseOptionalColumnWidthToPx);
      parts.push(`${col.key}|${clamps.min ?? ""}|${clamps.max ?? ""}`);
    }
    return parts.join(";");
  }

  function scheduleMeasure(): void {
    if (!options.getEnabled()) {
      measuredSignature = null;
      if (autoWidths.value.size > 0) autoWidths.value = new Map();
      return;
    }
    const columns = autoColumns();
    if (columns.length === 0) {
      measuredSignature = null;
      if (autoWidths.value.size > 0) autoWidths.value = new Map();
      return;
    }
    // ⚠️ 先比指纹再碰 DOM：本函数挂在 `onUpdated` 上，虚拟模式**滚动时每帧都会调用**。
    //    指纹是纯计算（几个字符串），`querySelector` 才是要避免的那一步。
    const next = `d${dataId(options.getDataRef())}|${signature()}`;
    if (next === measuredSignature) return;
    const container = options.getContainerEl();
    if (!container) return;
    // ⚠️ 还没有任何单元格（首帧：数据未到 / 行未渲染）→ **不要**记账，
    //    否则指纹被锁死，等数据到位后同一帧不再重测 → 静默不生效。
    if (!container.querySelector("[data-col-key]")) return;
    measuredSignature = next;
    measureNow();
  }

  function getAutoWidth(col: Column): number | undefined {
    if (!isAutoColumnWidth(col.width)) return undefined;
    return autoWidths.value.get(col.key);
  }

  onUnmounted(() => {
    if (probe?.parentNode) probe.parentNode.removeChild(probe);
    probe = null;
  });

  return { autoWidths, getAutoWidth, scheduleMeasure };
}

/**
 * 给「数据引用」分配稳定编号（`WeakMap`，不阻止回收）。
 *
 * ⚠️ 用**引用身份**而不是内容：内容哈希要遍历全表（大表上是纯浪费），
 * 而本函数只用来判断「是不是同一份数据」。
 */
const dataIds = new WeakMap<object, number>();
let dataIdSeq = 0;

function dataId(value: unknown): number {
  if (value === null || (typeof value !== "object" && typeof value !== "function")) return 0;
  // 上面两道守卫已经把 `value` 收窄成非 null 的 `object`，无需再断言
  let id = dataIds.get(value);
  if (id === undefined) {
    id = ++dataIdSeq;
    dataIds.set(value, id);
  }
  return id;
}
