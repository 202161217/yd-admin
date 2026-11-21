/**
 * happy-dom 布局度量桩。
 *
 * happy-dom 不做真实布局，`clientWidth` / `offsetWidth` / `offsetLeft` 等恒为 0，
 * 任何「容器宽度 < 内容宽度」驱动的分支（滚动箭头、溢出检测）在默认环境下
 * 结构性不可达。本桩按元素 class 注入假尺寸，让被测组件的度量逻辑走通——
 * 测的是组件对度量的响应，不是度量本身。
 *
 * 用法：文件内 `installLayoutMock()`，`afterEach` 里 `restoreLayout()`。
 */
import { vi } from "vite-plus/test";

type RestoreFn = () => void;

const activeRestores: RestoreFn[] = [];

/**
 * 按「选择器片段 → 尺寸」注入。匹配规则：element.className 含 key。
 * 未匹配到的元素保持 happy-dom 原值（0）。
 *
 * `offsetLeftStep`：同类元素按调用序号注入递增 offsetLeft（happy-dom 不做
 * flex 布局，所有兄弟元素 offsetLeft 恒 0，横向溢出检测因此永远算不出内容
 * 宽度）。首个匹配元素为 0，第 n 个为 n × offsetLeftStep。
 */
export function installLayoutMetrics(
  rules: Array<{
    match: string;
    clientWidth?: number;
    offsetWidth?: number;
    offsetLeft?: number;
    offsetLeftStep?: number;
    scrollWidth?: number;
  }>,
): void {
  const proto = HTMLElement.prototype as unknown as Record<string, PropertyDescriptor | undefined>;
  const descriptorNames = ["clientWidth", "offsetWidth", "offsetLeft", "scrollWidth"] as const;

  const originals = new Map<string, PropertyDescriptor>();
  for (const name of descriptorNames) {
    const d = Object.getOwnPropertyDescriptor(HTMLElement.prototype, name);
    if (d) originals.set(name, d);
  }

  // 按元素实例分配 offsetLeft：首次读到的元素 0，之后按出现顺序递增。
  // 用 WeakMap + 分配序号缓存，避免 checkScroll 每轮重读导致数值膨胀。
  const leftAssignments = new WeakMap<HTMLElement, number>();
  const leftCounters = new Map<string, number>();

  const readRule = (el: Element) =>
    rules.find((r) => typeof el.className === "string" && el.className.includes(r.match));

  for (const name of descriptorNames) {
    const original = originals.get(name);
    if (!original?.get) continue;
    Object.defineProperty(HTMLElement.prototype, name, {
      configurable: true,
      get(this: HTMLElement) {
        const rule = readRule(this);
        if (!rule) return original.get!.call(this);
        if (name === "offsetLeft" && rule.offsetLeftStep !== undefined) {
          const el = this as HTMLElement;
          let assigned = leftAssignments.get(el);
          if (assigned === undefined) {
            assigned = leftCounters.get(rule.match) ?? 0;
            leftCounters.set(rule.match, assigned + 1);
            leftAssignments.set(el, assigned);
          }
          return assigned * rule.offsetLeftStep;
        }
        const faked = rule[name];
        if (faked !== undefined) return faked;
        return original.get!.call(this);
      },
    });
  }

  activeRestores.push(() => {
    for (const [name, d] of originals) {
      Object.defineProperty(HTMLElement.prototype, name, d);
    }
    void proto;
  });
}

export function restoreLayoutMetrics(): void {
  while (activeRestores.length) activeRestores.pop()!();
}
