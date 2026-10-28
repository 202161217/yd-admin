/**
 * YdTaskQueue 测试（I9/B5）—— 队列渲染、状态语义、取消/重试门控、
 * 进度条、空态与计数。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdTaskQueue from "../src/components/base/task-queue/task-queue.vue";
import type { TaskQueueItem } from "../src/components/base/task-queue/types";

const items: TaskQueueItem[] = [
  { id: "t1", title: "抓取文档", status: "queued" },
  { id: "t2", title: "生成摘要", status: "running", progress: 42 },
  { id: "t3", title: "写入知识库", status: "done" },
  { id: "t4", title: "同步索引", status: "failed", error: "连接超时" },
  { id: "t5", title: "清理缓存", status: "cancelled" },
];

describe("YdTaskQueue — 渲染", () => {
  test("按传入顺序渲染全部条目与序号", () => {
    const wrapper = mount(YdTaskQueue, { props: { items } });
    const rows = wrapper.findAll(".yd-task-queue__item");
    expect(rows).toHaveLength(5);
    expect(rows[0]!.text()).toContain("抓取文档");
    expect(rows[4]!.text()).toContain("清理缓存");
    expect(rows[0]!.find(".yd-task-queue__index").text()).toBe("1");
  });

  test("状态文案与语义类名", () => {
    const wrapper = mount(YdTaskQueue, { props: { items } });
    const rows = wrapper.findAll(".yd-task-queue__item");
    expect(rows[0]!.classes()).toContain("yd-task-queue__item--queued");
    expect(rows[1]!.classes()).toContain("yd-task-queue__item--running");
    expect(rows[3]!.classes()).toContain("yd-task-queue__item--failed");
    expect(wrapper.text()).toContain("排队中");
    expect(wrapper.text()).toContain("执行中");
    expect(wrapper.text()).toContain("已完成");
    expect(wrapper.text()).toContain("已取消");
  });

  test("未给 status 默认按 queued 处理", () => {
    const wrapper = mount(YdTaskQueue, { props: { items: [{ id: "x", title: "x" }] } });
    expect(wrapper.find(".yd-task-queue__item").classes()).toContain("yd-task-queue__item--queued");
  });

  test("待处理计数只含 queued + running", () => {
    const wrapper = mount(YdTaskQueue, { props: { items } });
    expect(wrapper.find(".yd-task-queue__summary").text()).toContain("2 / 5");
  });

  test("失败项展示错误信息", () => {
    const wrapper = mount(YdTaskQueue, { props: { items } });
    expect(wrapper.find(".yd-task-queue__error").text()).toBe("连接超时");
  });
});

describe("YdTaskQueue — 进度", () => {
  test("running + progress 渲染 progressbar 且宽度正确", () => {
    const wrapper = mount(YdTaskQueue, { props: { items } });
    const bar = wrapper.find('[role="progressbar"]');
    expect(bar.exists()).toBe(true);
    expect(bar.attributes("aria-valuenow")).toBe("42");
    expect(bar.find(".yd-task-queue__progress-fill").attributes("style")).toContain("width: 42%");
  });

  test("progress 越界被夹紧到 0~100", () => {
    const wrapper = mount(YdTaskQueue, {
      props: { items: [{ id: "p", title: "p", status: "running", progress: 180 }] },
    });
    expect(wrapper.find(".yd-task-queue__progress-fill").attributes("style")).toContain(
      "width: 100%",
    );
  });

  test("非 running 状态不渲染进度条（即使带 progress）", () => {
    const wrapper = mount(YdTaskQueue, {
      props: { items: [{ id: "q", title: "q", status: "queued", progress: 50 }] },
    });
    expect(wrapper.find('[role="progressbar"]').exists()).toBe(false);
  });
});

describe("YdTaskQueue — 取消与重试", () => {
  test("queued / running 可取消，其余不可", () => {
    const wrapper = mount(YdTaskQueue, { props: { items } });
    const rows = wrapper.findAll(".yd-task-queue__item");
    const cancelBtn = (i: number) =>
      rows[i]!.findAll(".yd-task-queue__action").find((b) => b.attributes("title") === "取消任务");
    expect(cancelBtn(0)).toBeTruthy(); // queued
    expect(cancelBtn(1)).toBeTruthy(); // running
    expect(cancelBtn(2)).toBeFalsy(); // done
    expect(cancelBtn(3)).toBeFalsy(); // failed
  });

  test("点击取消 emit cancel(id)", async () => {
    const wrapper = mount(YdTaskQueue, { props: { items } });
    const btn = wrapper
      .findAll(".yd-task-queue__item")[0]!
      .findAll(".yd-task-queue__action")
      .find((b) => b.attributes("title") === "取消任务")!;
    await btn.trigger("click");
    expect(wrapper.emitted("cancel")![0]).toEqual(["t1"]);
  });

  test("仅 failed 可重试；点击 emit retry(id)", async () => {
    const wrapper = mount(YdTaskQueue, { props: { items } });
    const retryButtons = wrapper
      .findAll(".yd-task-queue__action")
      .filter((b) => b.attributes("title") === "重试任务");
    expect(retryButtons).toHaveLength(1);

    await retryButtons[0]!.trigger("click");
    expect(wrapper.emitted("retry")![0]).toEqual(["t4"]);
  });

  test("cancellable / retryable 关闭时对应按钮消失", () => {
    const wrapper = mount(YdTaskQueue, {
      props: { items, cancellable: false, retryable: false },
    });
    expect(wrapper.findAll(".yd-task-queue__action")).toHaveLength(0);
  });

  test("操作按钮带可访问名（含任务标题）", () => {
    const wrapper = mount(YdTaskQueue, { props: { items } });
    const cancel = wrapper
      .findAll(".yd-task-queue__action")
      .find((b) => b.attributes("title") === "取消任务")!;
    expect(cancel.attributes("aria-label")).toBe("取消任务 抓取文档");
  });
});

describe("YdTaskQueue — 状态与插槽", () => {
  test("空态与 empty 插槽", () => {
    const wrapper = mount(YdTaskQueue, { props: { items: [] } });
    expect(wrapper.find(".yd-task-queue__empty").text()).toBe("队列为空");

    const scoped = mount(YdTaskQueue, {
      props: { items: [] },
      slots: { empty: "<span>nope</span>" },
    });
    expect(scoped.find(".yd-task-queue__empty").text()).toBe("nope");
  });

  test("自定义 title 覆盖 i18n 默认值", () => {
    const wrapper = mount(YdTaskQueue, { props: { items, title: "我的队列" } });
    expect(wrapper.find(".yd-task-queue__title").text()).toBe("我的队列");
  });
});
