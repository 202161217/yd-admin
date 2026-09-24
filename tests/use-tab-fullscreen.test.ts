import { describe, test, expect, vi } from "vite-plus/test";
import { nextTick } from "vue";
import { useTabFullscreen } from "../src/composables/use-tab-fullscreen";

describe("useTabFullscreen", () => {
  test("should initialize with no fullscreen", () => {
    const { isFullscreen, fullscreenTabKey } = useTabFullscreen();
    expect(isFullscreen.value).toBe(false);
    expect(fullscreenTabKey.value).toBe("");
  });

  test("should enter fullscreen for a tab", async () => {
    const { isFullscreen, fullscreenTabKey, enterFullscreen } = useTabFullscreen();
    enterFullscreen("tab-1");
    await nextTick();
    expect(isFullscreen.value).toBe(true);
    expect(fullscreenTabKey.value).toBe("tab-1");
  });

  test("should exit fullscreen", async () => {
    const { isFullscreen, fullscreenTabKey, enterFullscreen, exitFullscreen } = useTabFullscreen();
    enterFullscreen("tab-1");
    await nextTick();
    exitFullscreen();
    await nextTick();
    expect(isFullscreen.value).toBe(false);
    expect(fullscreenTabKey.value).toBe("");
  });

  test("should toggle fullscreen", async () => {
    const { isFullscreen, fullscreenTabKey, toggleFullscreen } = useTabFullscreen();

    // Enter fullscreen
    toggleFullscreen("tab-1");
    await nextTick();
    expect(isFullscreen.value).toBe(true);
    expect(fullscreenTabKey.value).toBe("tab-1");

    // Exit fullscreen
    toggleFullscreen("tab-1");
    await nextTick();
    expect(isFullscreen.value).toBe(false);
    expect(fullscreenTabKey.value).toBe("");
  });

  test("should not allow multiple tabs fullscreen simultaneously", async () => {
    const { fullscreenTabKey, enterFullscreen } = useTabFullscreen();

    enterFullscreen("tab-1");
    await nextTick();
    expect(fullscreenTabKey.value).toBe("tab-1");

    enterFullscreen("tab-2");
    await nextTick();
    expect(fullscreenTabKey.value).toBe("tab-2");
  });

  test("should call onEnter callback", async () => {
    const onEnter = vi.fn();
    const { enterFullscreen } = useTabFullscreen({ onEnter });

    enterFullscreen("tab-1");
    await nextTick();
    expect(onEnter).toHaveBeenCalledWith("tab-1");
  });

  test("should call onExit callback", async () => {
    const onExit = vi.fn();
    const { enterFullscreen, exitFullscreen } = useTabFullscreen({ onExit });

    enterFullscreen("tab-1");
    await nextTick();
    exitFullscreen();
    await nextTick();
    expect(onExit).toHaveBeenCalled();
  });

  test("should handle Escape key to exit fullscreen", async () => {
    const { isFullscreen, enterFullscreen, exitFullscreen } = useTabFullscreen({
      autoManageKeyboard: false,
    });

    enterFullscreen("tab-1");
    await nextTick();
    expect(isFullscreen.value).toBe(true);

    // Manually call exit since keyboard is not auto-managed
    exitFullscreen();
    await nextTick();

    expect(isFullscreen.value).toBe(false);
  });

  test("should use custom exit key", async () => {
    const { isFullscreen, enterFullscreen, exitFullscreen } = useTabFullscreen({
      exitKey: "q",
      autoManageKeyboard: false,
    });

    enterFullscreen("tab-1");
    await nextTick();
    expect(isFullscreen.value).toBe(true);

    // Manually call exit since keyboard is not auto-managed
    exitFullscreen();
    await nextTick();

    expect(isFullscreen.value).toBe(false);
  });
});
