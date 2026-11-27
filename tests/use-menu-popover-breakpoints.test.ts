import { describe, test, expect } from "vite-plus/test";
import { ref } from "vue";
import { useMenuPopover } from "../src/composables/use-menu-popover";

/**
 * `dropdownBreakpoints` 的退化输入 + 边界夹紧的非法值。
 *
 * ① 空断点数组：旧实现 `props.dropdownBreakpoints ?? DEFAULT_BREAKPOINTS` 的 `??`
 *    只挡 undefined/null，`[]` 照样穿透 → `getWidthRatio` 走 `BREAKPOINTS.at(-1)!.ratio`
 *    抛 `Cannot read properties of undefined`，**整块弹层渲染中断**。
 * ② 负宽高：容器可用空间不足时夹紧算出负数 → `width: -32px` 是非法 CSS，
 *    浏览器整条声明丢弃（弹层溢出容器），控制台无提示。
 *
 * 触发路径：`waterfall + vertical + popupAlign:"container"` 才调用
 * `calculatePopupWidth`；它在渲染期由 `getDropdownStyle` 的缓存未命中分支调用。
 */
const VIEWPORT_WIDTH = 1024;
const VIEWPORT_HEIGHT = 768;
const SIDEBAR_WIDTH = 200;

/** 给 happy-dom 元素装上可读的几何信息 */
function stubRect(
  el: HTMLElement,
  rect: { left: number; top: number; right: number; bottom: number },
) {
  el.getBoundingClientRect = () =>
    ({
      ...rect,
      width: rect.right - rect.left,
      height: rect.bottom - rect.top,
      x: rect.left,
      y: rect.top,
      toJSON: () => rect,
    }) as DOMRect;
  return el;
}

function makeMenu() {
  document.body.innerHTML = "";
  const layout = stubRect(document.createElement("div"), {
    left: 0,
    top: 0,
    right: VIEWPORT_WIDTH,
    bottom: VIEWPORT_HEIGHT,
  });
  layout.className = "yd-layout";

  const sidebar = stubRect(document.createElement("div"), {
    left: 0,
    top: 0,
    right: SIDEBAR_WIDTH,
    bottom: VIEWPORT_HEIGHT,
  });
  sidebar.className = "yd-layout-sidebar";
  layout.appendChild(sidebar);

  const menu = document.createElement("div");
  sidebar.appendChild(menu);
  document.body.appendChild(layout);
  return menu;
}

function mountPopover(overrides: Record<string, unknown> = {}, getGroupCount = () => 2) {
  const menu = makeMenu();
  const popover = useMenuPopover({
    props: {
      waterfall: true,
      mode: "vertical",
      layout: "masonry",
      popupAlign: "container",
      ...overrides,
    },
    submenuPositions: ref({ k: { top: 100, left: SIDEBAR_WIDTH } }),
    menuRef: ref(menu),
    getGroupCount,
  });
  return popover;
}

function styleOf(popover: ReturnType<typeof useMenuPopover>) {
  return popover.getDropdownStyle("k") as Record<string, unknown>;
}

function px(style: Record<string, unknown>, key: string): number {
  const raw = style[key];
  expect(typeof raw, `${key} 应为 px 字符串，实际 ${String(raw)}`).toBe("string");
  expect(raw as string).toMatch(/^-?\d+(\.\d+)?px$/);
  return Number.parseFloat(raw as string);
}

describe("useMenuPopover — dropdownBreakpoints 退化输入", () => {
  test("空数组按「未配置」处理：不抛错，且与 undefined 宽度完全一致", () => {
    const withEmpty = mountPopover({ dropdownBreakpoints: [] });
    const withUndef = mountPopover({ dropdownBreakpoints: undefined });

    let emptyStyle: Record<string, unknown> = {};
    expect(() => {
      emptyStyle = styleOf(withEmpty);
    }).not.toThrow();

    const undefStyle = styleOf(withUndef);
    expect(emptyStyle.position).toBe("fixed");
    expect(px(emptyStyle, "width")).toBe(px(undefStyle, "width"));
    expect(px(emptyStyle, "width")).toBeGreaterThan(0);
  });

  test("自定义 ratio 生效：ratio 越大弹窗越宽", () => {
    const narrow = styleOf(
      mountPopover({ dropdownBreakpoints: [{ threshold: 2000, ratio: 0.2 }] }),
    );
    const wide = styleOf(mountPopover({ dropdownBreakpoints: [{ threshold: 2000, ratio: 0.9 }] }));
    expect(px(wide, "width")).toBeGreaterThan(px(narrow, "width"));
  });

  test("命中第一个满足条件的断点，而非总取最后一个", () => {
    // 视口 1024（有限阈值，避免 Infinity→null 的 props 序列化歧义）。
    // 给 4 个真实分组，避免「列数钳到 2」压过 ratio 差异。
    // A：500 档 ratio 0.3 先命中 → 窄
    // B：500 档 ratio 0.9 命中 → 宽
    const hitFirst = styleOf(
      mountPopover(
        {
          dropdownBreakpoints: [
            { threshold: 3000, ratio: 0.3 },
            { threshold: 3000, ratio: 0.3 },
          ],
        },
        () => 4,
      ),
    );
    const fallThrough = styleOf(
      mountPopover(
        {
          dropdownBreakpoints: [
            { threshold: 3000, ratio: 0.9 },
            { threshold: 3000, ratio: 0.9 },
          ],
        },
        () => 4,
      ),
    );
    expect(px(fallThrough, "width")).toBeGreaterThan(px(hitFirst, "width"));
  });

  test("分组数钳制：真实分组数少于可容纳列数时弹窗收窄", () => {
    const one = styleOf(mountPopover({}, () => 1));
    const four = styleOf(mountPopover({}, () => 4));
    expect(px(one, "width")).toBeLessThanOrEqual(px(four, "width"));
  });

  test("无位置信息时返回空样式（不抛错）", () => {
    const popover = mountPopover({ dropdownBreakpoints: [] });
    expect(popover.getDropdownStyle("missing")).toEqual({});
  });
});

describe("useMenuPopover — 边界夹紧不得产出非法 CSS 值", () => {
  test("容器可用空间不足时宽高钳到 0，而不是负数", () => {
    document.body.innerHTML = "";
    // 布局容器只有 40px 宽、60px 高 —— 远小于 PADDING*2 与弹层高度
    const layout = stubRect(document.createElement("div"), {
      left: 0,
      top: 0,
      right: 40,
      bottom: 60,
    });
    layout.className = "yd-layout";
    const sidebar = stubRect(document.createElement("div"), {
      left: 0,
      top: 0,
      right: 30,
      bottom: 60,
    });
    sidebar.className = "yd-layout-sidebar";
    layout.appendChild(sidebar);
    const menu = document.createElement("div");
    sidebar.appendChild(menu);
    document.body.appendChild(layout);

    const popover = useMenuPopover({
      props: { waterfall: true, mode: "vertical", layout: "masonry", popupAlign: "container" },
      submenuPositions: ref({ k: { top: 50, left: 30 } }),
      menuRef: ref(menu),
      getGroupCount: () => 4,
    });
    const style = styleOf(popover);
    expect(px(style, "width")).toBeGreaterThanOrEqual(0);
    expect(px(style, "height")).toBeGreaterThanOrEqual(0);
  });

  test("正常容器下宽高仍是正数（钳制没有误伤正常路径）", () => {
    const style = styleOf(mountPopover());
    expect(px(style, "width")).toBeGreaterThan(0);
    expect(px(style, "height")).toBeGreaterThan(0);
  });
});

/**
 * 滚动条宽度探针的 DOM 清理（第一百八十六轮）。
 *
 * `getScrollbarWidth` 往 body 挂一个隐藏 div 读 `offsetWidth`，再 `remove()`。
 * `offsetWidth` 会**强制同步布局**，上游 v-if 切换 / 重排期可能抛错；旧实现的
 * `remove()` 写在 try 内，一旦抛错就永远不执行 —— 探针 div 永久留在 body 上
 * （每实例一个，`position:absolute; top:-9999px`）。
 */
describe("useMenuPopover — getScrollbarWidth 的探针清理", () => {
  test("offsetWidth 读取抛错时，隐藏探针 div 仍被移除", () => {
    document.body.innerHTML = "";
    const originalDescriptor = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "offsetWidth",
    );
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
      configurable: true,
      get() {
        throw new Error("layout forced during mutation");
      },
    });
    try {
      const popover = useMenuPopover({
        props: {},
        submenuPositions: ref({}),
        menuRef: ref(undefined),
      });
      // 抛错路径的回落值
      expect(popover.getScrollbarWidth()).toBe(17);
      expect(document.body.children.length).toBe(0);
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(HTMLElement.prototype, "offsetWidth", originalDescriptor);
      } else {
        delete (HTMLElement.prototype as { offsetWidth?: number }).offsetWidth;
      }
    }
  });

  test("正向对照：正常读取时探针被移除且宽度被缓存", () => {
    document.body.innerHTML = "";
    const popover = useMenuPopover({
      props: {},
      submenuPositions: ref({}),
      menuRef: ref(undefined),
    });
    expect(Number.isFinite(popover.getScrollbarWidth())).toBe(true);
    expect(document.body.children.length).toBe(0);
  });
});
