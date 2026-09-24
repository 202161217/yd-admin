/**
 * Shared chart data sampling algorithms
 * MinMax: bucket-based min/max extraction
 * LTTB: Largest Triangle Three Buckets for visual fidelity
 */

export function sampleMinMax(values: number[], threshold: number): number[] {
  if (values.length <= threshold) return values;
  const bucketSize = Math.ceil(values.length / (threshold / 2));
  const result: number[] = [];
  for (let i = 0; i < values.length; i += bucketSize) {
    const bucket = values.slice(i, i + bucketSize);
    result.push(
      bucket.reduce((a, b) => Math.min(a, b), Infinity),
      bucket.reduce((a, b) => Math.max(a, b), -Infinity),
    );
  }
  return result;
}

export function sampleLttb(values: number[], threshold: number): number[] {
  if (values.length === 0) return [];
  if (values.length <= threshold) return values;
  const target = Math.floor(threshold / 2);
  const sampled: number[] = [values[0]!];
  const bucketSize = (values.length - 2) / (target - 2);

  // 前缀和预处理，使每个桶的平均值可在 O(1) 内求得，
  // 取代原先逐元素求和的内层循环，消除重复扫描，整体复杂度降为 O(n)。
  const prefixY = Array.from({ length: values.length + 1 }, () => 0);
  prefixY[0] = 0;
  for (let k = 0; k < values.length; k++) prefixY[k + 1] = prefixY[k]! + values[k]!;

  let prevIndex = 0;
  for (let i = 1; i < target - 1; i++) {
    const avgStart = Math.floor((i - 1) * bucketSize) + 1;
    const avgEnd = Math.min(Math.floor(i * bucketSize) + 1, values.length - 1);
    const count = avgEnd - avgStart;
    // 桶内 Y 平均值：利用前缀和 O(1) 计算
    const avgY = count > 0 ? (prefixY[avgEnd]! - prefixY[avgStart]!) / count : 0;
    // 桶内 X 平均值：索引为连续整数，平均值即区间中点
    const avgX = count > 0 ? (avgStart + avgEnd - 1) / 2 : 0;

    const rangeStart = Math.floor((i - 1) * bucketSize) + 1;
    const rangeEnd = Math.min(Math.floor(i * bucketSize) + 1, values.length);
    let maxArea = -1;
    let maxIdx = rangeStart;
    for (let j = rangeStart; j < rangeEnd; j++) {
      const area = Math.abs(
        (prevIndex - avgX) * (values[j]! - values[prevIndex]!) -
          (prevIndex - j) * (avgY - values[prevIndex]!),
      );
      if (area > maxArea) {
        maxArea = area;
        maxIdx = j;
      }
    }
    sampled.push(values[maxIdx]!);
    prevIndex = maxIdx;
  }
  sampled.push(values[values.length - 1]!);
  return sampled;
}
