/**
 * createWatermark / removeWatermark 测试 — 创建、单例模式、清理与容器缺失降级。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { createWatermark, removeWatermark } from "../src/composables/use-watermark";

afterEach(() => {
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("createWatermark", () => {
  test("appends a watermark element and makes container relative", () => {
    const container = document.createElement("div");
    container.id = "app";
    document.body.appendChild(container);

    createWatermark(container, { content: "机密" });

    const wm = container.querySelector(".yd-watermark-global");
    expect(wm).toBeTruthy();
    expect(wm!.id.startsWith("wm_")).toBe(true);
    expect(container.style.position).toBe("relative");
  });

  test("resolves a container by selector", () => {
    const container = document.createElement("div");
    container.id = "app2";
    document.body.appendChild(container);

    createWatermark("#app2", { content: "watermark" });

    expect(container.querySelector(".yd-watermark-global")).toBeTruthy();
  });

  test("single mode renders the text content", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);

    const { config } = createWatermark(container, { mode: "single", content: "Hello" });

    expect(config.value.content).toBe("Hello");
    const wm = container.querySelector(".yd-watermark-global");
    expect(wm!.textContent).toBe("Hello");
  });

  test("single mode renders an image when provided", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);

    createWatermark(container, { mode: "single", image: "https://example.com/wm.png" });

    const img = container.querySelector(".yd-watermark-global img");
    expect(img).toBeTruthy();
    expect((img as HTMLImageElement).src).toBe("https://example.com/wm.png");
  });

  test("tiled mode tolerates a missing canvas context", () => {
    vi.stubGlobal(
      "HTMLCanvasElement",
      class {
        width = 0;
        height = 0;
        style = {};
        getContext() {
          return null;
        }
      },
    );
    const container = document.createElement("div");
    document.body.appendChild(container);

    createWatermark(container, { content: "tiled" });

    expect(container.querySelector(".yd-watermark-global")).toBeTruthy();
  });

  test("remove detaches the watermark element", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);

    const { remove } = createWatermark(container, { content: "x" });
    remove();
    expect(container.querySelector(".yd-watermark-global")).toBeNull();
  });

  test("remove is idempotent", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);

    const { remove } = createWatermark(container, { content: "x" });
    remove();
    remove();
    expect(container.querySelector(".yd-watermark-global")).toBeNull();
  });

  test("update re-creates the watermark element", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);

    const { update } = createWatermark(container, { content: "v1" });
    const first = container.querySelector(".yd-watermark-global");
    update();
    const second = container.querySelector(".yd-watermark-global");
    expect(second).toBeTruthy();
    expect(second).not.toBe(first);
  });

  test("logs an error and returns no-ops when container is missing", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const api = createWatermark("#missing", { content: "x" });

    expect(errorSpy).toHaveBeenCalled();
    expect(() => {
      api.update();
      api.remove();
    }).not.toThrow();
  });
});

describe("removeWatermark", () => {
  test("removes the watermark from a container by element", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    createWatermark(container, { content: "x" });
    expect(container.querySelector(".yd-watermark-global")).toBeTruthy();

    removeWatermark(container);
    expect(container.querySelector(".yd-watermark-global")).toBeNull();
  });

  test("tolerates missing containers", () => {
    expect(() => removeWatermark("#nope")).not.toThrow();
  });
});
