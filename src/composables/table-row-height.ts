/**
 * 变高行（`autoRowHeight`）的行高偏移量计算 —— **纯函数，便于单测**。
 *
 * ## 为什么需要它
 *
 * 固定行高时「第 i 行的位置」是 `i × rowHeight`，一行乘法即可；变高行时每一行的高度
 * 都可能不同，位置必须靠**前缀和**才能得到，而「滚动到某个位置时该从第几行开始渲染」
 * 又必须在**对数时间**内求出（行数上万时线性扫描每帧跑不起）。
 *
 * ## 语义：`rowHeight` 是**下界**，不是初值
 *
 * 未实测的行按 `fallback`（= `rowHeight`）计入偏移量；实测行按实测值计入。
 * 组件侧对自适应行用的是 `min-height: rowHeight`，因此**实测值必然 ≥ fallback**，
 * 两套数字不会互相矛盾。这与 vxe-table 的 `getRowMaxHeight()`（取实测与配置的**较大者**）
 * 是同一语义 —— 配置的 `rowHeight` 是「最小行高」，内容更高时自动变高。
 *
 * ⚠️ 不要把它改成「实测值优先、可以比 `rowHeight` 小」：那会让 `autoRowHeight` 打开后
 * 矮内容行整体变矮，与关闭时**不是同一套视觉基线**。
 */

/**
 * 计算行位置前缀和。
 *
 * @param measured 已实测的行高，键 = **行下标**（不是行 key）；未命中的下标用 `fallback`
 * @param count    总行数
 * @param fallback 未实测行的行高（= `rowHeight`）
 * @returns `offsets[i]` = 第 `i` 行（含）之前的高度之和；长度 `count + 1`，`offsets[0] === 0`
 */
export function buildRowOffsets(
  measured: ReadonlyMap<number, number>,
  count: number,
  fallback: number,
): number[] {
  const offsets: number[] = [0];
  let acc = 0;
  for (let i = 0; i < count; i++) {
    const h = measured.get(i);
    // ⚠️ 必须判 `> 0`：实测到 0 的行（未挂载 / `display: none` / 内容为空）不能当成
    //    「这一行没有高度」，否则偏移量会塌陷、后续行全部上移并与前一行重叠。
    acc += h != null && h > 0 ? h : fallback;
    offsets.push(acc);
  }
  return offsets;
}

/**
 * 二分查找：返回「最后一个满足 `offsets[i] <= offset`」的 `i`。
 *
 * `offsets` 单调不减（行高恒 > 0），故可二分。
 * - 求「视口顶部落在第几行」→ 传 `scrollTop`；
 * - 求「视口底部落在第几行」→ 传 `scrollTop + 视口高 - 1`，再加 1 得到**开区间右端**。
 *
 * 返回值恒在 `[0, offsets.length - 1]` 内：
 * `offset < 0` 时返回 0；`offset` 超出总高时返回最后一个下标（= `count`）。
 *
 * ⚠️ 行高为 0 的行（`fallback` 传 0 的边界用法）会让 `offsets` 出现**相等项**，
 * 此时返回的是这一段相等项里的**最后一个** —— 这是有意的：跳过零高行，不与它们重叠。
 */
export function findRowAtOffset(offsets: readonly number[], offset: number): number {
  let lo = 0;
  let hi = offsets.length - 1;
  while (lo < hi) {
    // 上取中位：`lo = mid` 时必须保证 `mid > lo`，否则死循环
    const mid = (lo + hi + 1) >> 1;
    if (offsets[mid]! <= offset) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}
