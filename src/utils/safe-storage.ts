/**
 * 存储安全访问（第九十三轮）。
 *
 * ## 为什么需要这个模块：`typeof localStorage` 不是安全探针
 *
 * 通行写法 `if (typeof localStorage !== "undefined") { localStorage.getItem(...) }`
 * 假设「访问 localStorage 最多得到 undefined」。但 `localStorage` 是 `window` 上的
 * **访问器属性（getter）**，`typeof` 对已声明标识符会照常**触发 getter**。于是：
 *
 * - Chrome / Edge 屏蔽第三方 Cookie 的 iframe、`<iframe sandbox>`（无 `allow-same-origin`）：
 *   读取 `localStorage` 即抛 `SecurityError: Access is denied for this document.`
 * - 此时探针本身就在抛错 —— 凡是把探针直接写在 setup / 模块顶层的地方，
 *   组件**挂载即崩**，用户看到白屏且清缓存也无从恢复。
 *
 * `typeof` 只对**未声明**标识符返回 `"undefined"`；`window` 缺失（真 SSR）才是它能守住的情形。
 *
 * ## 契约
 *
 * 返回 `Storage | null`。`null` 表示「本上下文拿不到存储」，调用方按「没有持久化」
 * 降级（读 → 默认值，写 → 静默跳过）。**读写操作仍由调用方各自 try/catch** ——
 * 因为存在「getter 不抛但 setItem 抛」的环境（Safari 旧版隐私模式抛
 * `QuotaExceededError`），探测存在性无法代替探测可写性，而写探针会污染存储。
 *
 * ⚠️ 不要把结果缓存到模块级常量：同一份代码可能在同页的不同 iframe 上下文里跑
 * （微前端 / 沙箱面板），可用性并不全局一致。
 */
export function getSafeStorage(type: "local" | "session" = "local"): Storage | null {
  try {
    const resolved: Storage | undefined = type === "local" ? localStorage : sessionStorage;
    return resolved ?? null;
  } catch {
    return null;
  }
}
