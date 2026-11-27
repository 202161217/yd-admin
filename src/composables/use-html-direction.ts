/**
 * `useHtmlDirection` —— 把书写方向同步到 `<html dir>`，支持多实例共存。
 *
 * ## 为什么需要「栈」而不是「快照」
 *
 * `<html dir>` 是**全局唯一属性**，但 `YdConfigProvider` 可以有任意多个实例：
 * 嵌套布局（外壳 LTR + 内容区 RTL）、微前端分区各自包一层、弹层里再包一层。
 * 每实例各持一份「挂载前原值」的快照会互相覆盖，实测三种错法：
 *
 * 1. 内层卸载时把自己看到的 `rtl` 写回 —— 外层要求的 `ltr` 丢失；
 * 2. 两个 RTL 实例中**先卸载**的那个提前还原成 `ltr`（「关一个弹窗整站方向变了」）；
 * 3. 最后一个卸载后残留上一个实例写的值。
 *
 * 方案与 `use-escape-layer.ts` 同构：**只有栈顶层决定全局属性**，出栈后由新栈顶
 * 重新应用；栈空时才还原到首个实例挂载前的原值。
 *
 * ## 为什么必须独立成模块
 *
 * 早先这套逻辑写在 `config-provider.vue` 的 `<script setup>` 里，出现两个问题：
 *
 * - `const dirLayerId = ++dirSeq` 这类**不依赖 setup 本地变量**的初始化表达式会被
 *   编译期提升，整页只求值一次 ⇒ 所有实例共用同一 id，卸载任意一个就把栈里
 *   唯一那层删掉；
 * - 栈数组与基线在不同实例间**不是同一个对象**（实测两个 Provider 各自持有
 *   一份空栈，第二个 `push` 时看不到第一个），于是「栈」根本不成立。
 *
 * 放在普通模块文件里，模块级变量天然是全局单例，不依赖编译器行为。
 */
import { onUnmounted, toValue, watch, type MaybeRefOrGetter } from "vue";

interface DirLayer {
  id: number;
  dir: string | undefined;
}

let seq = 0;
/** 后入栈的在末尾 = 最近挂载的优先 */
const stack: DirLayer[] = [];
/** 首个实例入栈前的 `<html dir>` 原值；栈空时还原 */
let baseline: string | null | undefined;

function applyTop(): void {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  if (stack.length === 0) {
    // 栈空：还原到首个实例挂载前的状态
    if (baseline === undefined) return;
    if (baseline === null) html.removeAttribute("dir");
    else html.setAttribute("dir", baseline);
    baseline = undefined;
    return;
  }
  const top = stack[stack.length - 1]!;
  if (top.dir === "rtl") html.setAttribute("dir", "rtl");
  else html.removeAttribute("dir");
}

/**
 * 把一个实例接入方向栈。
 *
 * @param dir 该实例期望的方向；`"rtl"` 写 `dir="rtl"`，其余（`"ltr"` / `undefined`）
 *            移除属性 —— 让样式表的默认 LTR 生效，而不是留下 `dir="ltr"`：
 *            后者会让 `[dir="ltr"]` 选择器意外命中，与「没配置方向」不等价。
 */
export function useHtmlDirection(dir: MaybeRefOrGetter<string | undefined>): void {
  // 服务端无人消费该属性，且栈是模块级状态 —— 在 SSR 里入栈会在长驻进程内泄漏
  //（渲染只执行、不卸载，`onUnmounted` 永不触发）。客户端水合会重新执行 setup。
  if (typeof document === "undefined") return;

  const layerId = ++seq;

  watch(
    () => toValue(dir),
    (value) => {
      if (baseline === undefined) {
        baseline = document.documentElement.getAttribute("dir");
      }
      const existing = stack.findIndex((l) => l.id === layerId);
      if (existing >= 0) stack.splice(existing, 1);
      stack.push({ id: layerId, dir: value });
      applyTop();
    },
    { immediate: true },
  );

  onUnmounted(() => {
    const at = stack.findIndex((l) => l.id === layerId);
    if (at < 0) return;
    stack.splice(at, 1);
    applyTop();
  });
}

/** 已入栈实例数（测试与诊断用） */
export function getHtmlDirectionDepth(): number {
  return stack.length;
}

/** 清空方向栈与基线（仅测试用） */
export function resetHtmlDirection(): void {
  stack.length = 0;
  baseline = undefined;
}
