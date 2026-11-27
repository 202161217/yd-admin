/**
 * Escape 层级栈 —— 让「最近打开的一层」独占 Escape。
 *
 * 问题：Modal / Drawer 的焦点陷阱在 document 上监听 Escape，而 Select /
 * DatePicker 等下拉在自身元素上监听 Escape。两者互不知情，一次按键会同时
 * 关掉下拉与宿主弹窗；两层 Modal 叠开时也会一起关闭（五审 H 实测复现）。
 *
 * 方案：所有可 Escape 关闭的层在「打开」时入栈、「关闭」时出栈；Escape 到达
 * 时只有栈顶层允许响应。上层用 capture 阶段监听并 `stopPropagation()`，
 * 使事件根本到不了 document 级监听与祖先元素 —— 因此不需要改动每个组件的
 * 监听位置，只需在各自的 Escape 处理前问一句「我是不是栈顶」。
 *
 * 用法（在组件的 Escape 处理里）：
 * ```ts
 * const layer = useEscapeLayer(() => visible.value);
 * // 处理函数内（事件来自 listener 时）：
 * if (!layer.claim(event)) return;
 * ```
 * 层级随响应式状态自动出入栈，无需手动配对，避免「开关不同步导致栈泄漏」。
 */
import { onUnmounted, toValue, watch, type MaybeRefOrGetter } from "vue";

interface LayerEntry {
  id: number;
}

let seq = 0;
/** 后打开的在末尾 = 视觉上更靠上 */
const stack: LayerEntry[] = [];

function push(id: number): void {
  const existing = stack.findIndex((l) => l.id === id);
  if (existing >= 0) stack.splice(existing, 1);
  stack.push({ id });
}

function remove(id: number): void {
  const at = stack.findIndex((l) => l.id === id);
  if (at >= 0) stack.splice(at, 1);
}

/**
 * 当前栈顶层的 id（无层时为 `null`）。
 * 供需要直接安装 document 级监听的旧代码判断是否轮到自己响应。
 */
export function getTopEscapeLayerId(): number | null {
  return stack.length ? stack[stack.length - 1]!.id : null;
}

/** 已入栈层数（测试与诊断用） */
export function getEscapeLayerDepth(): number {
  return stack.length;
}

/** 清空层级栈（仅测试用） */
export function resetEscapeLayers(): void {
  stack.length = 0;
}

/**
 * 已被某一层消费的 Escape 事件。
 *
 * 仅靠「是否栈顶」不够：栈顶层关闭后会**同步**出栈，紧随其后的另一个
 * document 级监听（如第二层 Modal 的焦点陷阱）看到的已经是新栈顶，
 * 会同一次按键连关两层。因此处理结果要挂在事件对象上。
 */
const consumedEvents = new WeakSet<Event>();

/**
 * 以「栈顶」身份认领本次 Escape。
 *
 * @returns `true` 表示本层应当处理；`false` 表示事件已被上层消费或本层不在栈顶
 */
export function tryClaimEscape(event: Event, isTopmost: () => boolean): boolean {
  if (consumedEvents.has(event)) return false;
  if (!isTopmost()) return false;
  consumedEvents.add(event);
  return true;
}

export interface UseEscapeLayerReturn {
  /** 当前实例的层 id */
  layerId: number;
  /** 本层是否为栈顶（不是则不应处理 Escape） */
  isTopmost: () => boolean;
  /** 认领本次 Escape：栈顶且未被消费时返回 `true` */
  claim: (event: Event) => boolean;
}

/**
 * 把一个「可 Escape 关闭的层」接入层级栈。
 *
 * @param active 该层当前是否处于打开状态；变化时自动入栈 / 出栈
 */
export function useEscapeLayer(active: MaybeRefOrGetter<boolean>): UseEscapeLayerReturn {
  const layerId = ++seq;

  /**
   * 服务端渲染时不入栈。
   *
   * `watch` 是 `immediate: true`，首帧即打开的面板会在 SSR 的 setup 阶段入栈；
   * 而 SSR 只渲染、不卸载，`onUnmounted` 的 remove 永远不会执行 —— 每次请求都
   * 在模块级 `stack` 留下一条，长驻进程里无界增长（实测三次 0 → 1 → 2 → 3）。
   * 客户端水合会重新执行 setup，那时有 document，照常入栈。
   */
  const ssr = typeof document === "undefined";

  /**
   * 参数类型是 `MaybeRefOrGetter`，三种写法都必须支持。
   *
   * ⚠️ 不能用 `typeof active === "function" ? active() : active === true`：
   * `Ref` 既不是函数、也不 `=== true`，后者恒为 `false` —— 层级永远不入栈，
   * `claim()` 恒 `false`，该组件对 Escape 完全静默。类型检查放行、无运行时告警，
   * 症状与「不在栈顶」逐字节相同（实测 `depth = 0`）。
   */
  const read = () => toValue(active) === true;

  if (!ssr) {
    watch(
      read,
      (on) => {
        if (on) push(layerId);
        else remove(layerId);
      },
      { immediate: true, flush: "sync" },
    );

    onUnmounted(() => remove(layerId));
  }

  return {
    layerId,
    isTopmost: () => getTopEscapeLayerId() === layerId,
    claim: (event: Event) => tryClaimEscape(event, () => getTopEscapeLayerId() === layerId),
  };
}
