/**
 * chart-sampling 测试 — MinMax 分桶与 LTTB 采样。
 */
import { describe, test, expect } from "vite-plus/test";
import {
  sampleMinMax,
  sampleLttb,
} from "../src/components/data-display/chart/composables/chart-sampling";

describe("sampleMinMax", () => {
  test("returns input unchanged when within threshold", () => {
    const values = [1, 2, 3];
    expect(sampleMinMax(values, 4)).toBe(values);
  });

  test("buckets extract min and max pairs", () => {
    // bucketSize = ceil(8/2) = 4
    expect(sampleMinMax([1, 5, 2, 8, 3, 9, 4, 10], 4)).toEqual([1, 8, 3, 10]);
  });

  test("odd thresholds halve to floor bucket size", () => {
    // threshold 6 → bucketSize = ceil(8/3) = 3
    expect(sampleMinMax([1, 5, 2, 8, 3, 9, 4, 10], 6)).toEqual([1, 5, 3, 9, 4, 10]);
  });

  test("empty input returns empty array", () => {
    expect(sampleMinMax([], 4)).toEqual([]);
  });
});

describe("sampleLttb", () => {
  test("returns empty for empty input", () => {
    expect(sampleLttb([], 4)).toEqual([]);
  });

  test("returns input when within threshold", () => {
    const v = [1, 2, 3, 4];
    expect(sampleLttb(v, 4)).toBe(v);
  });

  test("target=2 keeps first and last points only", () => {
    expect(sampleLttb([1, 2, 3, 4, 5, 6], 4)).toEqual([1, 6]);
  });

  test("larger series samples within threshold preserving endpoints", () => {
    const v = Array.from({ length: 100 }, (_, i) => Math.sin(i / 10) * 10);
    const out = sampleLttb(v, 20);
    expect(out.length).toBeLessThanOrEqual(20);
    expect(out[0]).toBe(v[0]);
    expect(out[out.length - 1]).toBe(v[99]);
  });
});
