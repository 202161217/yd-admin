import { describe, it, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdTaskQueue from "../src/components/base/task-queue/task-queue.vue";
import YdThoughtChain from "../src/components/base/thought-chain/thought-chain.vue";

/**
 * 动态 i18n 键的越界回落。
 *
 * `TaskQueueStatus` / `ThoughtStatus` 都只是编译期联合类型。JS 消费者与后端回填的
 * 数据可以带任意字符串，而 `t()` 在缺键时**返回 key 本身** —— 于是
 * `taskQueue.status.weird` 这串原始 key 会直接渲染到界面上、`thoughtChain.status.weird`
 * 会被读屏念出来。同族的 `tool-call` / `tool-ui` 都有 `|| 原值` 兜底，这两处没有。
 *
 * 归一点选在**唯一汇合处**（`statusOf()` / `status` computed），一处覆盖可见文本、
 * `aria-label`、`pendingCount` / `canCancel` / `canRetry` 与 CSS 修饰类全部下游。
 */

describe("动态状态键的越界回落", () => {
  it("task-queue：越界 status 回落为「排队中」而非渲染原始 key", () => {
    const w = mount(YdTaskQueue, {
      props: { items: [{ id: "1", title: "任务", status: "weird" as never }] },
    });
    const text = w.find(".yd-task-queue__status").text();
    expect(text).not.toContain("taskQueue.status.");
    expect(text).toBe("排队中");
  });

  it("task-queue：越界 status 不产生 CSS 里不存在的修饰类", () => {
    const w = mount(YdTaskQueue, {
      props: { items: [{ id: "1", title: "任务", status: "weird" as never }] },
    });
    expect(w.find(".yd-task-queue__item--weird").exists()).toBe(false);
    expect(w.find(".yd-task-queue__item--queued").exists()).toBe(true);
  });

  it("task-queue：越界 status 在待处理计数里按「排队中」算", () => {
    const w = mount(YdTaskQueue, {
      props: {
        items: [
          { id: "1", title: "甲", status: "weird" as never },
          { id: "2", title: "乙", status: "running" },
          { id: "3", title: "丙", status: "done" },
        ],
      },
    });
    // weird→queued，与 running 一起算 2 条待处理
    expect(w.find(".yd-task-queue__summary").text()).toContain("2");
  });

  it("thought-chain：越界 status 的 aria-label 不朗读原始 key", () => {
    const w = mount(YdThoughtChain, {
      props: { items: [{ id: "1", title: "节点", status: "weird" as never }] },
    });
    const label = w.find('[role="img"]').attributes("aria-label");
    expect(label).not.toContain("thoughtChain.status.");
    expect(label).toBe("等待中");
  });

  it("thought-chain：越界 status 不产生 CSS 里不存在的修饰类", () => {
    const w = mount(YdThoughtChain, {
      props: { items: [{ id: "1", title: "节点", status: "weird" as never }] },
    });
    const dot = w.find(".yd-thought-chain__dot");
    expect(dot.classes()).not.toContain("is-weird");
  });

  it("对照：合法 status 仍取到各自的本地化文案", () => {
    const queue = mount(YdTaskQueue, {
      props: { items: [{ id: "1", title: "任务", status: "running" }] },
    });
    expect(queue.find(".yd-task-queue__status").text()).toBe("执行中");

    const chain = mount(YdThoughtChain, {
      props: { items: [{ id: "1", title: "节点", status: "success" }] },
    });
    expect(chain.find('[role="img"]').attributes("aria-label")).toBe("已完成");
  });

  it("对照：未传 status 时走各自默认值（queued / pending）", () => {
    const queue = mount(YdTaskQueue, { props: { items: [{ id: "1", title: "任务" }] } });
    expect(queue.find(".yd-task-queue__status").text()).toBe("排队中");

    const chain = mount(YdThoughtChain, { props: { items: [{ id: "1", title: "节点" }] } });
    expect(chain.find('[role="img"]').attributes("aria-label")).toBe("等待中");
  });
});
