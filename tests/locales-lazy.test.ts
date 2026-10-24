/**
 * locale 懒装载测试（T2.5）——独立文件保证全新模块状态：
 * eagerMessages 初始仅含默认语言；切换语言经 ensureLocalePack 动态装载后可用。
 */
import { describe, test, expect } from "vite-plus/test";
import {
  eagerMessages,
  changeLocale,
  getCurrentLocale,
  isLocaleLoaded,
  localeVersion,
  t,
  tArray,
} from "../src/locales";

describe("locale 懒装载（T2.5）", () => {
  test("初始仅预装默认语言 zh-CN", () => {
    expect(Object.keys(eagerMessages)).toEqual(["zh-CN"]);
    expect(isLocaleLoaded("zh-CN")).toBe(true);
    expect(isLocaleLoaded("en-US")).toBe(false);
    expect(getCurrentLocale()).toBe("zh-CN");
  });

  test("changeLocale 到懒语言：装载 → 切换 → t() 解析英文，eagerMessages 增长", async () => {
    const versionBefore = localeVersion.value;
    await changeLocale("en-US");
    expect(getCurrentLocale()).toBe("en-US");
    expect(isLocaleLoaded("en-US")).toBe(true);
    expect(Object.keys(eagerMessages).sort()).toEqual(["en-US", "zh-CN"]);
    expect(t("modal.confirm")).toBe("Confirm");
    expect(localeVersion.value).toBeGreaterThan(versionBefore);
    await changeLocale("zh-CN");
  });

  test("切换回 zh-CN 后 t() 恢复中文", async () => {
    await changeLocale("en-US");
    await changeLocale("zh-CN");
    expect(getCurrentLocale()).toBe("zh-CN");
    expect(t("modal.confirm")).toBe("确定");
  });

  test("重复切换同一懒语言：幂等（二次装载命中缓存）", async () => {
    await changeLocale("en-US");
    const versionAfterFirst = localeVersion.value;
    await changeLocale("zh-CN");
    await changeLocale("en-US");
    expect(t("modal.confirm")).toBe("Confirm");
    // 已装载语言不再触发装载信号
    expect(localeVersion.value).toBe(versionAfterFirst);
    await changeLocale("zh-CN");
  });

  test("不支持的语言：不切换且不污染状态", async () => {
    await changeLocale("xx-XX");
    expect(getCurrentLocale()).toBe("zh-CN");
    expect(isLocaleLoaded("xx-XX")).toBe(false);
  });

  test("tArray 在懒语言下解析数组项（datePicker.rangePlaceholder）", async () => {
    await changeLocale("en-US");
    const arr = tArray("datePicker.rangePlaceholder");
    expect(Array.isArray(arr)).toBe(true);
    expect(arr).toHaveLength(2);
    expect(arr[0]).not.toContain("."); // 不是 key 原文
    await changeLocale("zh-CN");
  });
});
