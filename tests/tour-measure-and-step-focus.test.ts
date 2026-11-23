/**
 * YdTour 的定位与切步契约（第四十六轮）。
 *
 * 三个此前无人覆盖的缺陷：
 * ① 挂载即打开（`:model-value="true"`）走的是 onMounted → syncFromProps，
 *    从不测量目标 —— 高亮框整个缺失、面板退回居中。
 * ② next()/prev() 换步后不重新测量 —— 高亮框停在上一目标上。
 * ③ 「上一步」仅在 current > 0 时渲染，焦点落在其上时回退会把焦点丢给
 *    body，Tab 随即逃出模态面板。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTour from "../src/components/feedback/tour/tour.vue";

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

function addTarget(id: string, rect: [number, number, number, number]) {
  const [top, left, width, height] = rect;
  const el = document.createElement("div");
  el.id = id;
  el.getBoundingClientRect = () =>
    ({ top, left, bottom: top + height, right: left + width, width, height }) as DOMRect;
  document.body.appendChild(el);
  return el;
}

function highlightStyle(): string {
  const el = document.body.querySelector<HTMLElement>(".yd-tour__highlight");
  return el?.getAttribute("style") ?? "NONE";
}

function panel(): HTMLElement {
  return document.body.querySelector<HTMLElement>(".yd-tour__panel")!;
}

function buttonByText(text: string): HTMLElement {
  const found = Array.from(panel().querySelectorAll<HTMLElement>("button")).find(
    (b) => b.textContent?.trim() === text,
  );
  if (!found) throw new Error(`button ${text} not found`);
  return found;
}

describe("YdTour target measuring", () => {
  test("measures the target when mounted already open", async () => {
    const target = addTarget("tour-open", [100, 100, 200, 40]);
    wrapper = mount(YdTour, {
      props: { modelValue: true, steps: [{ target: "#tour-open", title: "S1" }] },
      attachTo: document.body,
    });
    await nextTick();
    await nextTick();

    // 高亮框是目标外扩 6px
    expect(highlightStyle()).toContain("top: 94px");
    expect(highlightStyle()).toContain("left: 94px");
    // 面板贴目标下方（bottom 140 + 10），不是居中态
    expect(panel().getAttribute("style")).toContain("top: 150px");

    target.remove();
  });

  test("re-measures after next(), and drops the highlight on a target-less step", async () => {
    const a = addTarget("tour-a", [50, 50, 100, 30]);
    const b = addTarget("tour-b", [300, 200, 150, 50]);
    wrapper = mount(YdTour, {
      props: {
        modelValue: true,
        steps: [
          { target: "#tour-a", title: "A" },
          { target: "#tour-b", title: "B" },
          { title: "C" },
        ],
      },
      attachTo: document.body,
    });
    await nextTick();
    await nextTick();
    expect(highlightStyle()).toContain("top: 44px");

    buttonByText("下一步").click();
    await nextTick();
    await nextTick();
    expect(highlightStyle()).toContain("top: 294px");
    expect(highlightStyle()).toContain("left: 194px");

    buttonByText("下一步").click();
    await nextTick();
    await nextTick();
    // 第三步无 target：高亮框必须消失，面板回居中
    expect(highlightStyle()).toBe("NONE");
    expect(panel().getAttribute("style")).toContain("translate(-50%, -50%)");

    a.remove();
    b.remove();
  });

  test("re-measures after prev()", async () => {
    const a = addTarget("tour-pa", [50, 50, 100, 30]);
    const b = addTarget("tour-pb", [300, 200, 150, 50]);
    wrapper = mount(YdTour, {
      props: {
        modelValue: true,
        startCurrent: 1,
        steps: [
          { target: "#tour-pa", title: "A" },
          { target: "#tour-pb", title: "B" },
        ],
      },
      attachTo: document.body,
    });
    await nextTick();
    await nextTick();
    expect(highlightStyle()).toContain("top: 294px");

    buttonByText("上一步").click();
    await nextTick();
    await nextTick();
    expect(highlightStyle()).toContain("top: 44px");

    a.remove();
    b.remove();
  });

  test("a target that does not exist falls back to the centred panel", async () => {
    wrapper = mount(YdTour, {
      props: { modelValue: true, steps: [{ target: "#tour-missing", title: "S" }] },
      attachTo: document.body,
    });
    await nextTick();
    await nextTick();
    expect(highlightStyle()).toBe("NONE");
    expect(panel().getAttribute("style")).toContain("translate(-50%, -50%)");
  });
});

describe("YdTour focus stays inside when the step changes", () => {
  test("prev() removes the focused prev button but focus stays in the panel", async () => {
    wrapper = mount(YdTour, {
      props: {
        modelValue: true,
        startCurrent: 1,
        steps: [{ title: "A" }, { title: "B" }],
      },
      attachTo: document.body,
    });
    await nextTick();
    await nextTick();

    const prevBtn = buttonByText("上一步");
    prevBtn.focus();
    expect(document.activeElement).toBe(prevBtn);

    prevBtn.click();
    await nextTick();
    await nextTick();

    // 第一步没有「上一步」按钮，焦点必须被接回面板内
    expect(panel().contains(document.activeElement), "focus must not fall to body").toBe(true);
    expect(
      Array.from(panel().querySelectorAll("button")).some(
        (b) => b.textContent?.trim() === "上一步",
      ),
    ).toBe(false);
  });
});
