/**
 * YdAudioMessage 测试 — 标题渲染、时间格式化、换源重载、进度 seek。
 *
 * ⚠️ happy-dom 没有 `Audio` 构造器，涉及播放的用例必须先装 `installMockAudio()`；
 * 不装的用例走「无 Audio」降级路径（组件对 `typeof Audio === "undefined"` 有防御）。
 */
import { describe, test, expect, afterEach, vi } from "vite-plus/test";
import { mount, type VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
import YdAudioMessage from "../src/components/base/audio-message/audio-message.vue";
import { installMockAudio, resetMediaMocks } from "./helpers/media-mocks.js";

afterEach(() => resetMediaMocks());

const WAVE_WIDTH = 240;

/**
 * 给波形条装一个可用的 `getBoundingClientRect`。
 *
 * happy-dom 的元素没有布局，`getBoundingClientRect()` 恒返回全 0 —— 组件的
 * `if (rect.width <= 0) return` 守卫会让点击 seek 直接静默返回（**看起来像没实现**）。
 * 必须先给出真实宽度才能测到 seek 逻辑。
 */
function stubWaveRect(wrapper: VueWrapper): HTMLElement {
  const el = wrapper.find(".yd-audio-message__wave").element as HTMLElement;
  el.getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      right: WAVE_WIDTH,
      bottom: 32,
      width: WAVE_WIDTH,
      height: 32,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect;
  return el;
}

async function clickWave(el: HTMLElement, clientX: number): Promise<void> {
  el.dispatchEvent(new MouseEvent("click", { clientX, bubbles: true }));
  await nextTick();
}

async function pressKey(el: HTMLElement, key: string): Promise<void> {
  el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  await nextTick();
}

describe("YdAudioMessage", () => {
  test("renders title", () => {
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3", title: "AI 语音回复" } });
    expect(wrapper.text()).toContain("AI 语音回复");
  });

  test("waveform prop 驱动柱高（满幅 → 30px），缺省回落占位波形", () => {
    const withData = mount(YdAudioMessage, {
      props: { src: "/a.mp3", duration: 10, waveform: [1, 1, 1, 1] },
    });
    const bars = withData.findAll(".yd-audio-message__bar");
    expect(bars.length).toBeGreaterThan(0);
    expect(bars[0]!.attributes("style")).toContain("height: 30px");

    const fallback = mount(YdAudioMessage, { props: { src: "/a.mp3", duration: 10 } });
    const fallbackBars = fallback.findAll(".yd-audio-message__bar");
    // 占位波形首柱 = 8 + (0*13 % 22) = 8px
    expect(fallbackBars[0]!.attributes("style")).toContain("height: 8px");
  });

  test("renders formatted duration", () => {
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3", duration: 75 } });
    // 75s -> 01:15
    expect(wrapper.text()).toContain("01:15");
  });

  test("plays and pauses", async () => {
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3", duration: 10 } });
    const toggle = wrapper.find(".yd-audio-message__toggle");
    expect(toggle.exists()).toBe(true);
    // 无 Audio 环境下 toggle 静默返回，不抛错
    await toggle.trigger("click");
    expect(wrapper.find(".yd-audio-message").exists()).toBe(true);
  });

  test("renders time when no duration provided", () => {
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3" } });
    expect(wrapper.find(".yd-audio-message__time").exists()).toBe(true);
  });
});

describe("YdAudioMessage — 播放控制", () => {
  test("点击按钮播放/暂停并派发事件", async () => {
    const { instances } = installMockAudio();
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3" } });

    await wrapper.find(".yd-audio-message__toggle").trigger("click");
    expect(wrapper.emitted("play")).toBeTruthy();
    expect(wrapper.find(".yd-audio-message__toggle--playing").exists()).toBe(true);
    expect(instances[0].paused).toBe(false);

    await wrapper.find(".yd-audio-message__toggle").trigger("click");
    expect(wrapper.emitted("pause")).toBeTruthy();
    expect(wrapper.find(".yd-audio-message__toggle--playing").exists()).toBe(false);
  });

  test("timeupdate 驱动时间与已播放波形染色", async () => {
    const { instances } = installMockAudio();
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3", duration: 100 } });

    instances[0].currentTime = 50;
    instances[0].emit("timeupdate");
    await nextTick();

    expect(wrapper.text()).toContain("00:50 / 01:40");
    // 50% 进度 → 24 根里前 12 根染上
    expect(wrapper.findAll(".yd-audio-message__bar--played")).toHaveLength(12);
    expect(wrapper.find(".yd-audio-message__wave").attributes("aria-valuenow")).toBe("50");
  });

  test("loadedmetadata 补齐时长", async () => {
    const { instances } = installMockAudio();
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3" } });

    instances[0].duration = 125;
    instances[0].emit("loadedmetadata");
    await nextTick();

    expect(wrapper.text()).toContain("02:05");
  });

  test("播放结束后回到起点并派发 ended", async () => {
    const { instances } = installMockAudio();
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3", duration: 10 } });

    instances[0].currentTime = 10;
    instances[0].emit("timeupdate");
    instances[0].emit("ended");
    await nextTick();

    expect(wrapper.emitted("ended")).toBeTruthy();
    expect(instances[0].currentTime).toBe(0);
    expect(wrapper.text()).toContain("00:00");
  });

  test("加载失败派发 error", async () => {
    const { instances } = installMockAudio();
    const wrapper = mount(YdAudioMessage, { props: { src: "/broken.mp3" } });

    instances[0].emit("error");
    await nextTick();

    expect(wrapper.emitted("error")).toEqual([["audio_load_failed"]]);
  });
});

describe("YdAudioMessage — 换源重载", () => {
  test("src 变化时重建播放器，旧实例被解绑且不残留监听", async () => {
    const { instances } = installMockAudio();
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3" } });
    expect(instances).toHaveLength(1);

    await wrapper.setProps({ src: "/b.mp3" });

    expect(instances).toHaveLength(2);
    expect(instances[1].src).toBe("/b.mp3");
    // 老实现给 play/pause/loadedmetadata 挂的是匿名函数，摘不掉 → 换源后事件会重复派发
    expect(instances[0].listeners.get("timeupdate")?.size ?? 0).toBe(0);
    expect(instances[0].listeners.get("play")?.size ?? 0).toBe(0);
    expect(instances[0].listeners.get("pause")?.size ?? 0).toBe(0);
    expect(instances[0].listeners.get("loadedmetadata")?.size ?? 0).toBe(0);
  });

  test("换源后进度与播放态复位", async () => {
    const { instances } = installMockAudio();
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3", duration: 100 } });

    await wrapper.find(".yd-audio-message__toggle").trigger("click");
    instances[0].currentTime = 60;
    instances[0].emit("timeupdate");
    await nextTick();
    expect(wrapper.findAll(".yd-audio-message__bar--played")).toHaveLength(15);

    await wrapper.setProps({ src: "/b.mp3" });

    expect(wrapper.findAll(".yd-audio-message__bar--played")).toHaveLength(0);
    expect(wrapper.find(".yd-audio-message__toggle--playing").exists()).toBe(false);
    expect(instances[1].currentTime).toBe(0);
  });

  test("src 变成空串时不创建播放器（也不抛错）", async () => {
    const { instances } = installMockAudio();
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3" } });

    await wrapper.setProps({ src: "" });
    expect(instances).toHaveLength(1); // 没有新建

    await wrapper.setProps({ src: "/c.mp3" });
    expect(instances).toHaveLength(2);
  });

  test("loop 变化即时生效，不重建播放器", async () => {
    const { instances } = installMockAudio();
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3" } });

    await wrapper.setProps({ loop: true });
    expect(instances[0].loop).toBe(true);
    expect(instances).toHaveLength(1);
  });
});

describe("YdAudioMessage — 进度 seek", () => {
  test("点击波形按比例跳转", async () => {
    const { instances } = installMockAudio();
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3", duration: 100 } });
    const wave = stubWaveRect(wrapper);

    await clickWave(wave, WAVE_WIDTH * 0.25);
    expect(instances[0].currentTime).toBe(25);
    expect(wrapper.text()).toContain("00:25");

    await clickWave(wave, WAVE_WIDTH);
    expect(instances[0].currentTime).toBe(100);

    await clickWave(wave, 0);
    expect(instances[0].currentTime).toBe(0);
  });

  test("点击超出边界时 clamp 到 0~时长", async () => {
    const { instances } = installMockAudio();
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3", duration: 100 } });
    const wave = stubWaveRect(wrapper);

    await clickWave(wave, WAVE_WIDTH * 2);
    expect(instances[0].currentTime).toBe(100);

    await clickWave(wave, -50);
    expect(instances[0].currentTime).toBe(0);
  });

  test("时长未知时不 seek（避免把 currentTime 写成 NaN）", async () => {
    const { instances } = installMockAudio();
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3" } });
    const wave = stubWaveRect(wrapper);

    await clickWave(wave, WAVE_WIDTH * 0.5);
    expect(instances[0].currentTime).toBe(0);
  });

  test("键盘：方向键步进 5 秒，Home/End 到两端", async () => {
    const { instances } = installMockAudio();
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3", duration: 100 } });
    const wave = stubWaveRect(wrapper);

    await pressKey(wave, "ArrowRight");
    expect(instances[0].currentTime).toBe(5);

    await pressKey(wave, "ArrowLeft");
    expect(instances[0].currentTime).toBe(0);

    // 起点再左移不会变成负数
    await pressKey(wave, "ArrowLeft");
    expect(instances[0].currentTime).toBe(0);

    await pressKey(wave, "End");
    expect(instances[0].currentTime).toBe(100);

    await pressKey(wave, "Home");
    expect(instances[0].currentTime).toBe(0);
  });

  test("键盘：空格 / 回车切换播放", async () => {
    installMockAudio();
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3", duration: 100 } });
    const wave = stubWaveRect(wrapper);

    await pressKey(wave, " ");
    expect(wrapper.emitted("play")).toBeTruthy();

    await pressKey(wave, "Enter");
    expect(wrapper.emitted("pause")).toBeTruthy();
  });

  test("无关按键被忽略（不吞掉 Tab 等默认行为）", async () => {
    const { instances } = installMockAudio();
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3", duration: 100 } });
    const wave = stubWaveRect(wrapper);

    const event = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    wave.dispatchEvent(event);
    await nextTick();

    expect(event.defaultPrevented).toBe(false);
    expect(instances[0].currentTime).toBe(0);
  });

  test("进度条暴露 slider 语义", () => {
    installMockAudio();
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3", duration: 100 } });
    const wave = wrapper.find(".yd-audio-message__wave");

    expect(wave.attributes("role")).toBe("slider");
    expect(wave.attributes("tabindex")).toBe("0");
    expect(wave.attributes("aria-valuemin")).toBe("0");
    expect(wave.attributes("aria-valuemax")).toBe("100");
    expect(wave.attributes("aria-valuenow")).toBe("0");
    expect(wave.attributes("aria-valuetext")).toBe("00:00 / 01:40");
    expect(wave.attributes("aria-label")).toBeTruthy();
  });

  test("卸载时解绑全部监听并暂停", async () => {
    const { instances } = installMockAudio();
    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3" } });

    await wrapper.find(".yd-audio-message__toggle").trigger("click");
    expect(instances[0].paused).toBe(false);

    wrapper.unmount();
    expect(instances[0].paused).toBe(true);
    expect(instances[0].listeners.get("timeupdate")?.size ?? 0).toBe(0);
  });
});

describe("YdAudioMessage — 无 Audio 环境降级", () => {
  test("无 Audio 构造器时挂载不抛错、按钮点击静默", async () => {
    vi.stubGlobal("Audio", undefined);

    const wrapper = mount(YdAudioMessage, { props: { src: "/a.mp3", duration: 10 } });
    await wrapper.find(".yd-audio-message__toggle").trigger("click");

    expect(wrapper.find(".yd-audio-message").exists()).toBe(true);
    expect(wrapper.emitted("play")).toBeFalsy();
  });
});
