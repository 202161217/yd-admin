/**
 * `YdArtifactsPanel` 版本对比区的语义角色（第二百轮）。
 *
 * 修复前：容器写的是 `role="table"`，而 `diffResult` 是 `diffLines()` 产出的
 * **逐行文本**（add / remove / equal），没有列、没有行头，内部也没有任何
 * `role="row"` / `role="cell"`。等于向读屏承诺一个行列结构却完全不给兑现 ——
 * 读屏只能播报「表格 0 行 0 列」，整段 diff 反而被排除在内容之外。
 *
 * 正确语义是有序的行列表：`role="list"` + 每行 `role="listitem"`，
 * 并把 `+` / `-` 符号补上可访问名（符号本身在视觉上已区分，但读屏读不出含义）。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdArtifactsPanel from "../src/components/data-display/artifact/artifacts-panel.vue";

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

/** 两版内容的 diff：`line1` 相同，`line2` 被替换成 `CHANGED` ⇒ equal + remove + add 三行 */
async function mountWithDiff() {
  wrapper = mount(YdArtifactsPanel, {
    props: {
      artifacts: [
        {
          id: "a1",
          type: "code",
          title: "A",
          content: "line1\nCHANGED",
          versions: ["line1\nline2", "line1\nCHANGED"],
          createdAt: 1,
        },
      ],
      modelValue: "a1",
    },
    attachTo: document.body,
  });
  await nextTick();

  const buttons = Array.from(document.body.querySelectorAll("button"));
  const diffButton = buttons.find((b) => b.getAttribute("aria-label") === "对比");
  // 反向对照：按钮找不到时后续断言会全部跳过，必须先确认它存在
  expect(diffButton, "版本数 > 1 时应渲染「对比」按钮").toBeDefined();
  diffButton!.click();
  await nextTick();
  await nextTick();

  const body = document.body.querySelector<HTMLElement>("[class*='diff-body']");
  expect(body, "点击后必须渲染对比区").not.toBeNull();
  return body!;
}

describe("YdArtifactsPanel 版本对比的语义角色", () => {
  test("容器是 list 而不是 table", async () => {
    const body = await mountWithDiff();
    expect(body.getAttribute("role"), "逐行文本不是表格，用 table 会播报 0 行 0 列").toBe("list");
    expect(body.getAttribute("aria-label")).toBe("对比");
  });

  test("每一行都是 listitem，且数量与 diff 行数一致", async () => {
    const body = await mountWithDiff();
    const items = Array.from(body.children);
    expect(items.length, "equal + remove + add 三行").toBe(3);
    expect(
      items.map((el) => el.getAttribute("role")),
      "行子元素必须全部带 listitem，不能有裸 <div>",
    ).toEqual(["listitem", "listitem", "listitem"]);
  });

  test("新增 / 删除行带可访问名，相同行不带（不播报噪音）", async () => {
    const body = await mountWithDiff();
    const labels = Array.from(body.querySelectorAll("[role='listitem']")).map(
      (el) => el.querySelector("span")?.getAttribute("aria-label") ?? null,
    );
    // 三行顺序：equal / remove / add
    expect(labels[0], "未变更的行不应额外播报").toBeNull();
    expect(labels[1]).toBe("删除行");
    expect(labels[2]).toBe("新增行");
  });

  test("不再残留 role=table（负向锚点）", async () => {
    await mountWithDiff();
    expect(
      document.body.querySelector("[role='table']"),
      "该区域没有任何 row/cell，table 角色是空头承诺",
    ).toBeNull();
  });
});
