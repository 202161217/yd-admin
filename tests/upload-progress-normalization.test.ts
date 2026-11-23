/**
 * `YdUpload` 的进度归一：`fileList` 是**消费者传入的 prop**，`progress` 由外部写入，
 * 组件不能假设其合法。
 *
 * 旧实现的缺陷（两条都静默发生、无任何报错）：
 *  ① `NaN` 能通过模板的 `!= null` 判定 → 文字直接渲染成字面量 `"NaN%"`；
 *  ② 超出 0~100（如 `180`）→ `width: 180%` 溢出轨道。
 *
 * 内部 `onProgress` 路径的 `Math.min/max` 同样挡不住 `NaN`（对 `NaN` 原样返回）。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdUpload from "../src/components/base/upload/upload.vue";
import type { UploadFile, CustomRequestContext } from "../src/components/base/upload/types";

function makeFile(progress: number | undefined): UploadFile {
  return {
    uid: "u1",
    name: "a.png",
    size: 1024,
    status: "uploading",
    progress,
  };
}

function mountWith(list: UploadFile[]) {
  return mount(YdUpload, { props: { fileList: list, listType: "text" }, attachTo: document.body });
}

function widthOf(w: ReturnType<typeof mount>): string | undefined {
  const bar = w.find(".yd-upload__file-progress-bar");
  return bar.exists() ? (bar.element as HTMLElement).style.width : undefined;
}

function textOf(w: ReturnType<typeof mount>): string {
  const pct = w.find(".yd-upload__file-percent");
  return pct.exists() ? pct.text() : "";
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("YdUpload — 消费者传入的 progress 归一", () => {
  test("NaN 不渲染成字面量 'NaN%'，回到「进度未知」", () => {
    const w = mountWith([makeFile(Number.NaN)]);
    expect(textOf(w)).toBe("");
    expect(widthOf(w)).toBe("");
    // 未知态由 CSS 动画表达
    expect(w.find(".yd-upload__file-progress-bar--indeterminate").exists()).toBe(true);
    w.unmount();
  });

  test("超大值夹到 100%", () => {
    const w = mountWith([makeFile(180)]);
    expect(widthOf(w)).toBe("100%");
    expect(textOf(w)).toBe("100%");
    w.unmount();
  });

  test("负值夹到 0%", () => {
    const w = mountWith([makeFile(-20)]);
    expect(widthOf(w)).toBe("0%");
    expect(textOf(w)).toBe("0%");
    w.unmount();
  });

  test("Infinity 回到「进度未知」而不是撑满", () => {
    const w = mountWith([makeFile(Number.POSITIVE_INFINITY)]);
    expect(widthOf(w)).toBe("");
    expect(textOf(w)).toBe("");
    w.unmount();
  });

  test("undefined 保持「进度未知」且不加 0% 宽度", () => {
    const w = mountWith([makeFile(undefined)]);
    expect(widthOf(w)).toBe("");
    expect(textOf(w)).toBe("");
    expect(w.find(".yd-upload__file-progress-bar--indeterminate").exists()).toBe(true);
    w.unmount();
  });

  test("合法值原样显示（含小数取整）", () => {
    const w = mountWith([makeFile(33.6)]);
    expect(widthOf(w)).toBe("33.6%");
    expect(textOf(w)).toBe("34%");
    w.unmount();
  });

  test("0 与 undefined 语义不同：0 是真实的 0%", () => {
    const w = mountWith([makeFile(0)]);
    expect(widthOf(w)).toBe("0%");
    expect(textOf(w)).toBe("0%");
    expect(w.find(".yd-upload__file-progress-bar--indeterminate").exists()).toBe(false);
    w.unmount();
  });
});

describe("YdUpload — 内部 onProgress 上报归一", () => {
  async function run(
    w: ReturnType<typeof mount>,
  ): Promise<{ progress: unknown[] | undefined; list: UploadFile[] | undefined }> {
    const input = w.find("input");
    Object.defineProperty(input.element, "files", {
      value: [new File(["data"], "a.png", { type: "image/png" })],
    });
    await input.trigger("change");
    await nextTick();
    await nextTick();
    const emitted = w.emitted("progress") as [[UploadFile, number]] | undefined;
    const listEmitted = w.emitted("update:fileList") as [[UploadFile[]]] | undefined;
    return {
      progress: emitted?.[0],
      list: listEmitted?.at(-1)?.[0],
    };
  }

  test("NaN 上报被忽略：不 emit、不写入状态", async () => {
    const w = mount(YdUpload, {
      props: {
        listType: "text",
        customRequest: vi.fn((_f: File, ctx?: CustomRequestContext) => {
          ctx?.onProgress(Number.NaN);
          return Promise.resolve({});
        }),
      },
      attachTo: document.body,
    });
    const { progress } = await run(w);
    expect(progress).toBeUndefined();
    w.unmount();
  });

  test("180 被夹到 100 并 emit 夹紧值", async () => {
    const w = mount(YdUpload, {
      props: {
        listType: "text",
        customRequest: vi.fn((_f: File, ctx?: CustomRequestContext) => {
          ctx?.onProgress(180);
          return Promise.resolve({});
        }),
      },
      attachTo: document.body,
    });
    const { progress } = await run(w);
    expect(progress?.[1]).toBe(100);
    w.unmount();
  });

  test("-20 被夹到 0 并 emit 夹紧值", async () => {
    const w = mount(YdUpload, {
      props: {
        listType: "text",
        customRequest: vi.fn((_f: File, ctx?: CustomRequestContext) => {
          ctx?.onProgress(-20);
          return Promise.resolve({});
        }),
      },
      attachTo: document.body,
    });
    const { progress } = await run(w);
    expect(progress?.[1]).toBe(0);
    w.unmount();
  });

  test("合法上报原样 emit", async () => {
    const w = mount(YdUpload, {
      props: {
        listType: "text",
        customRequest: vi.fn((_f: File, ctx?: CustomRequestContext) => {
          ctx?.onProgress(42);
          return Promise.resolve({});
        }),
      },
      attachTo: document.body,
    });
    const { progress } = await run(w);
    expect(progress?.[1]).toBe(42);
    w.unmount();
  });
});
