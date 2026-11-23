/**
 * `YdAudioMessage` 的 `duration` 是消费者传入的 prop，但直接驱动三处输出：
 *  - `aria-valuemax`（ARIA 要求有限数，且不得小于 `aria-valuemin`）
 *  - `aria-valuetext`（用户可读时间文本）
 *  - `progress`（波形染色比例）
 *
 * 旧实现的缺陷（都已实测）：
 *  - `Infinity` → `aria-valuemax="Infinity"`、`aria-valuetext="00:00 / Infinity:NaN"`
 *    （`Math.floor(Infinity) % 60` 是 `NaN`）；
 *  - `-30` → `aria-valuemax="-30"` 低于 `aria-valuemin="0"`，ARIA 明确禁止。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdAudioMessage from "../src/components/base/audio-message/audio-message.vue";
import { resetMediaMocks } from "./helpers/media-mocks.js";

afterEach(() => resetMediaMocks());

function aria(w: ReturnType<typeof mount>, name: string): string | null {
  return w.find("[role=slider]").attributes(name) ?? null;
}

function text(w: ReturnType<typeof mount>): string {
  return w.find(".yd-audio-message__time").text();
}

describe("YdAudioMessage — duration 退化输入", () => {
  test("Infinity 不产出 'Infinity' / 'Infinity:NaN'", () => {
    const w = mount(YdAudioMessage, {
      props: { src: "/a.mp3", duration: Number.POSITIVE_INFINITY },
    });
    expect(aria(w, "aria-valuemax")).toBe("0");
    expect(aria(w, "aria-valuenow")).toBe("0");
    expect(text(w)).toBe("00:00 / 00:00");
    expect(text(w)).not.toContain("Infinity");
    expect(text(w)).not.toContain("NaN");
    w.unmount();
  });

  test("负数不会让 aria-valuemax 低于 aria-valuemin", () => {
    const w = mount(YdAudioMessage, { props: { src: "/a.mp3", duration: -30 } });
    const max = Number(aria(w, "aria-valuemax"));
    const min = Number(aria(w, "aria-valuemin"));
    expect(max).toBeGreaterThanOrEqual(min);
    expect(max).toBe(0);
    expect(text(w)).toBe("00:00 / 00:00");
    w.unmount();
  });

  test("NaN 回落到「时长未知」而不是字面量", () => {
    const w = mount(YdAudioMessage, { props: { src: "/a.mp3", duration: Number.NaN } });
    expect(aria(w, "aria-valuemax")).toBe("0");
    expect(text(w)).toBe("00:00 / 00:00");
    w.unmount();
  });

  test("合法时长不受影响", () => {
    const w = mount(YdAudioMessage, { props: { src: "/a.mp3", duration: 75 } });
    expect(aria(w, "aria-valuemax")).toBe("75");
    expect(aria(w, "aria-valuemin")).toBe("0");
    expect(text(w)).toContain("01:15");
    w.unmount();
  });

  test("小数时长四舍五入进 aria，文本保持整秒", () => {
    const w = mount(YdAudioMessage, { props: { src: "/a.mp3", duration: 62.7 } });
    expect(aria(w, "aria-valuemax")).toBe("63");
    expect(text(w)).toContain("01:02");
    w.unmount();
  });
});
