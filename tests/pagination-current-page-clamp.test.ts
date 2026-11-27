/**
 * `currentPage` 越界时的渲染与交互（第一百八十七轮）。
 *
 * `currentPage` 是受控 prop，但「总条数变小」时父组件往往来不及回写 ——
 * 用户输入筛选条件后 `total` 从 100 变成 30，`currentPage` 仍停在 5。
 * 旧实现直接拿它做高亮判据：
 *
 *   - 页码条只渲染 1/2/3，而 `page === currentPage` 一个都不命中 ⇒ **零高亮**；
 *   - `aria-current` 全部缺失，屏幕阅读器不知道当前在哪一页；
 *   - 「上一页」`:disabled="currentPage <= 1"` 为假（看起来可用），点击 emit 的 4
 *     又被 `handlePageChange` 的范围检查拒绝 ⇒ **点了毫无反应**，用户被困住。
 *
 * 修复：夹紧到 `[1, totalPages]` 后驱动渲染与翻页基准（不静默改父组件状态）。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick, ref } from "vue";
import YdPagination from "../src/components/navigation/pagination/pagination.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

const pageButtons = (w: ReturnType<typeof mount>) => w.findAll(".yd-pagination__btn");
const activeTexts = (w: ReturnType<typeof mount>) =>
  w.findAll(".yd-pagination__btn--active").map((n) => n.text());

describe("YdPagination — currentPage 越界", () => {
  test("total 收缩后仍显示唯一高亮与 aria-current，翻页可走出去", async () => {
    const page = ref(5);
    const total = ref(100);
    // 真实路径：父组件在筛选后只回写了 total，没重置 page
    const w = mount(
      {
        components: { YdPagination },
        setup: () => ({ page, total }),
        template: `<YdPagination v-model:current-page="page" :total="total" :page-size="10" />`,
      },
      {},
    );
    expect(activeTexts(w)).toEqual(["5"]);

    total.value = 30;
    await nextTick();

    // 夹紧到最后一页（3），高亮恰好一个
    expect(activeTexts(w)).toEqual(["3"]);
    expect(w.findAll("[aria-current='page']").length).toBe(1);
    expect(w.find("[aria-current='page']").text()).toBe("3");

    // 上一页现在真的可用，且回写正确值
    await pageButtons(w)[0]!.trigger("click");
    expect(page.value).toBe(2);
    await pageButtons(w).at(-1)!.trigger("click");
    expect(page.value).toBe(3);
    w.unmount();
  });

  test("NaN / 0 / 负数 currentPage 渲染为第 1 页", () => {
    for (const cp of [Number.NaN, 0, -3]) {
      const w = mount(YdPagination, { props: { total: 100, pageSize: 10, currentPage: cp } });
      expect(activeTexts(w)).toEqual(["1"]);
      expect(w.findAll("[aria-current='page']").length).toBe(1);
      w.unmount();
    }
  });

  test("超出末页的 currentPage 夹到末页", () => {
    const w = mount(YdPagination, { props: { total: 100, pageSize: 10, currentPage: 99 } });
    expect(activeTexts(w)).toEqual(["10"]);
    expect(w.find("[aria-current='page']").text()).toBe("10");
    w.unmount();
  });

  test("正向对照：合法 currentPage 未被夹紧逻辑误伤", async () => {
    const w = mount(YdPagination, { props: { total: 100, pageSize: 10, currentPage: 4 } });
    expect(activeTexts(w)).toEqual(["4"]);
    // 邻页窗口 3/4/5 都在
    const texts = pageButtons(w).map((b) => b.text());
    expect(texts).toContain("3");
    expect(texts).toContain("5");
    await pageButtons(w)
      .find((b) => b.text() === "5")!
      .trigger("click");
    expect(w.emitted("update:currentPage")?.at(-1)).toEqual([5]);
    w.unmount();
  });
});
