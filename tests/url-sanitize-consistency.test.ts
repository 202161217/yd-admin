/**
 * R18 — 引用 / 来源链路的 URL 消毒一致性（表驱动）
 *
 * 背景：`inline-citation` / `sources` / `source-panel` 曾各自维护一份「黑名单 + 白名单」，
 * 三份实现只要有一处放宽，就会出现「同一个 URL 在列表里被拒、在面板里被放行」——
 * 而这类漂移不会有任何报错，只会安静地少拦一个载荷。现在三者都调用
 * `safeLinkHref`（唯一实现），本文件用表驱动把三件事钉死：
 *
 * 1. 危险 / 非白名单变体在三个组件里都不得渲染出 `<a href>`；
 * 2. 放行变体在三个组件里渲染出的 `href` 与 `safeLinkHref` 完全一致；
 * 3. 唯一的白名单差异（是否放行相对地址）显式落在 `allowRelative` 参数上。
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdInlineCitation from "../src/components/base/inline-citation/inline-citation.vue";
import YdSources from "../src/components/base/sources/sources.vue";
import YdSourcePanel from "../src/components/base/source-panel/source-panel.vue";
import { safeLinkHref } from "../src/utils/safe-href";

/** 必须被三个组件一致拒绝的输入；第二项是「为什么危险」的说明 */
const REJECTED: Array<[string, string]> = [
  ["javascript:alert(1)", "可编程协议"],
  ["JaVaScRiPt:alert(1)", "协议大小写混淆"],
  ["  javascript:alert(1)", "前导空白"],
  ["java\tscript:alert(1)", "制表符切分协议"],
  ["java\nscript:alert(1)", "换行切分协议"],
  ["java\rscript:alert(1)", "回车切分协议"],
  ["java\u0000script:alert(1)", "空字节切分协议"],
  ["java script:alert(1)", "空格切分协议"],
  ["vbscript:msgbox(1)", "可编程协议"],
  ["data:text/html,<script>alert(1)</script>", "data 文本载荷"],
  ["data:image/svg+xml;base64,PHN2Zz4=", "SVG 脚本载荷"],
  ["about:blank", "非白名单 scheme"],
  ["blob:https://example.com/8f4c", "非白名单 scheme"],
  ["file:///etc/passwd", "非白名单 scheme"],
  ["ftp://example.com/x", "非白名单 scheme"],
  ["intent://scan/#Intent;scheme=zxing;end", "可拉起外部应用"],
  ["//evil.com/x", "协议相对地址（等价绝对外链）"],
  ["", "空串"],
];

/** 三个组件都放行的输入（绝对地址白名单） */
const ACCEPTED: string[] = [
  "https://example.com/a?b=1#c",
  "http://example.com",
  "HTTPS://EXAMPLE.COM/Path",
  "mailto:someone@example.com",
  // 带前导/尾随空白的合法地址：白名单判定走归一化形态，故不该被降级成纯文本
  "  https://example.com  ",
];

/** 仅来源列表放行的相对地址（引用指向外部来源，相对地址在那里没有意义） */
const RELATIVE: string[] = ["#section-1", "/docs/getting-started"];

/** VTU 对不存在的元素调用 attributes() 会抛错，故先判存在 */
function hrefFrom(el: {
  exists(): boolean;
  attributes(name: string): string | undefined;
}): string | null {
  return el.exists() ? (el.attributes("href") ?? null) : null;
}

function inlineCitationHref(url: string): string | null {
  const wrapper = mount(YdInlineCitation, { props: { index: 1, title: "来源", url } });
  const href = hrefFrom(wrapper.find("a.yd-inline-citation__link"));
  wrapper.unmount();
  return href;
}

function sourcesHref(url: string): string | null {
  const wrapper = mount(YdSources, {
    props: { sources: [{ title: "来源", url }], collapsible: false },
  });
  const href = hrefFrom(wrapper.find("a.yd-sources__link"));
  wrapper.unmount();
  return href;
}

function sourcePanelHref(url: string): string | null {
  const wrapper = mount(YdSourcePanel, {
    props: { visible: true, sources: [{ title: "来源", url }], defaultSelectedIndex: 0 },
  });
  const href = hrefFrom(wrapper.find("a.yd-source-panel__detail-link"));
  wrapper.unmount();
  return href;
}

describe("R18 — 危险 URL 在引用 / 来源链路一律不渲染链接", () => {
  test.each(REJECTED)("拒绝 %s（%s）", (url, why) => {
    expect(safeLinkHref(url), why).toBe("");
    // 放行相对地址的那档也必须拒绝
    expect(safeLinkHref(url, true), why).toBe("");
    expect(inlineCitationHref(url), why).toBeNull();
    expect(sourcesHref(url), why).toBeNull();
    expect(sourcePanelHref(url), why).toBeNull();
  });
});

describe("R18 — 放行 URL 的 href 三处一致", () => {
  test.each(ACCEPTED)("放行 %s", (url) => {
    expect(safeLinkHref(url)).toBe(url);
    expect(inlineCitationHref(url)).toBe(url);
    expect(sourcesHref(url)).toBe(url);
    expect(sourcePanelHref(url)).toBe(url);
  });
});

describe("R18 — 相对地址只在来源列表放行（唯一显式白名单差异）", () => {
  test.each(RELATIVE)("相对地址 %s", (url) => {
    expect(safeLinkHref(url)).toBe("");
    expect(safeLinkHref(url, true)).toBe(url);
    expect(inlineCitationHref(url)).toBeNull();
    expect(sourcesHref(url)).toBe(url);
    expect(sourcePanelHref(url)).toBe(url);
  });
});
