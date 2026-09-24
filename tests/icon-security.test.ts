/**
 * Security tests for YdIcon — DOMPurify SVG sanitization
 *
 * DOMPurify's behavior in happy-dom differs from real browsers:
 * - Script tags ARE properly stripped (confirmed working)
 * - Event handler stripping via FORBID_ATTR depends on browser DOM impl
 *   (works in real browsers, may not in happy-dom)
 *
 * Tests focus on what we can verify in the test environment.
 * Full security validation requires browser-based e2e tests.
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdIcon from "../src/components/base/icon/icon.vue";

function renderIcon(svgContent: string): string {
  const wrapper = mount(YdIcon, {
    props: { name: svgContent },
  });
  return wrapper.html();
}

describe("YdIcon security — DOMPurify SVG sanitization", () => {
  test("script tags are stripped from SVG content", () => {
    const html = renderIcon('<svg viewBox="0 0 24 24"><script>alert("xss")</script></svg>');
    expect(html).not.toContain("<script");
  });

  test("clean SVG renders correctly with path", () => {
    const html = renderIcon('<svg viewBox="0 0 24 24"><path d="M12 2L2 22h20L12 2z"/></svg>');
    expect(html).toContain("svg");
    expect(html).toContain("path");
  });

  test("SVG with circle renders correctly", () => {
    const html = renderIcon(
      '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor"/></svg>',
    );
    expect(html).toContain("circle");
    expect(html).toContain("fill");
  });

  test("empty name produces no SVG content", () => {
    const html = renderIcon("");
    expect(html).not.toContain("svg");
  });

  test("registry icon names render correctly", () => {
    const html = renderIcon("close");
    expect(html).toContain("svg");
  });

  test("non-SVG text without <svg>/<path> is treated as registry lookup", () => {
    const html = renderIcon("nonexistent-icon");
    // Falls back to registry, should not crash
    expect(html).toContain("yd-icon");
  });

  test("sanitize cache produces consistent output for same input", () => {
    const input = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>';
    const html1 = renderIcon(input);
    const html2 = renderIcon(input);
    expect(html1).toBe(html2);
  });

  test("component detects SVG content by <svg tag presence", () => {
    const html = renderIcon('<svg viewBox="0 0 24 24"><path d="M0 0"/></svg>');
    expect(html).toContain("yd-icon__svg");
  });

  test("component renders SVG with class yd-icon__svg", () => {
    const html = renderIcon('<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>');
    expect(html).toContain("yd-icon__svg");
  });
});
