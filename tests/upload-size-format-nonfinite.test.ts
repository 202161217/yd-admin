/**
 * `YdUpload` 的 `formatSize` —— 消费者传入的 `fileList` 里 `size` 可以是任意 `number`。
 *
 * 缺陷（第一百四十六轮）：`bytes < 1024` / `bytes < 1024*1024` 对 `NaN` 与 `Infinity`
 * 恒为 false，于是直接落到 MB 分支、把 `"NaN MB"` / `"Infinity MB"` 渲染上屏；
 * `-Infinity` 与负值则匹配第一条判据，渲染 `"-Infinity B"` / `"-5 B"`。
 * 同族 `attachment-preview.vue` 的 `formattedSize` 早已有 `Number.isFinite` 守卫。
 *
 * ⚠️ 负向验证时注意：这里断言的是**渲染文本里不出现**坏字面量，所以断言必须
 * 落在 `formatSize` 的输出上（`.yd-upload__card-size` / `.yd-upload__file-size`），
 * 而不是 `wrapper.text()` 全文 —— 后者会包含文件名等无关内容。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdUpload from "../src/components/base/upload/upload.vue";
import type { UploadFile } from "../src/components/base/upload/types";

function makeFile(size: number): UploadFile {
  return { uid: "u1", name: "a.txt", size, status: "success" };
}

/** 取所有尺寸文本节点（两种列表形态共用同一个 formatSize） */
function sizeTexts(size: number): string[] {
  const wrapper = mount(YdUpload, { props: { fileList: [makeFile(size)] } });
  return wrapper.findAll(".yd-upload__card-size, .yd-upload__file-size").map((n) => n.text());
}

describe("YdUpload formatSize — 非有限/负尺寸不得渲染成字面量", () => {
  test("正向对照：正常尺寸仍然按档位格式化", () => {
    expect(sizeTexts(512)).toEqual(["512 B"]);
    expect(sizeTexts(2048)).toEqual(["2.0 KB"]);
    expect(sizeTexts(5 * 1024 * 1024)).toEqual(["5.0 MB"]);
  });

  test("Infinity 不渲染成 'Infinity MB'", () => {
    const texts = sizeTexts(Infinity);
    expect(texts.length).toBeGreaterThan(0);
    for (const t of texts) expect(t).not.toContain("Infinity");
  });

  test("NaN 不渲染成 'NaN MB'", () => {
    const texts = sizeTexts(NaN);
    expect(texts.length).toBeGreaterThan(0);
    for (const t of texts) expect(t).not.toContain("NaN");
  });

  test("-Infinity 不渲染成 '-Infinity B'", () => {
    const texts = sizeTexts(-Infinity);
    expect(texts.length).toBeGreaterThan(0);
    for (const t of texts) expect(t).not.toContain("Infinity");
  });

  test("负尺寸不渲染成 '-5 B'", () => {
    const texts = sizeTexts(-5);
    expect(texts.length).toBeGreaterThan(0);
    for (const t of texts) expect(t).not.toContain("-5");
  });

  test("KB→MB 舍入跨档时让给 MB，不渲染不存在的刻度 1024.0 KB", () => {
    // 1048525 B 在 KB 档 toFixed(1) 后是 "1024.0"（1048524 才是 "1023.9"），
    // 若仍按原始值 < 1MB 留在 KB 档就渲染出刻度上不存在的 1024.0 KB。
    expect(sizeTexts(1048524)).toEqual(["1023.9 KB"]);
    expect(sizeTexts(1048525)).toEqual(["1.0 MB"]);
    expect(sizeTexts(1048575)).toEqual(["1.0 MB"]);
    expect(sizeTexts(1048576)).toEqual(["1.0 MB"]);
    // 同值不能两种写法
    expect(sizeTexts(1048525)).toEqual(sizeTexts(1048576));
  });
});
