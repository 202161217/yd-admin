/**
 * T2.1 盲区第三批低交互组件：YdCard / YdDivider / YdSkeleton / YdTimeline
 * （此前各仅 1~4 处顺带引用，无专属测试文件）
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdCard from "../src/components/data-display/card/card.vue";
import YdDivider from "../src/components/layout/divider/divider.vue";
import YdSkeleton from "../src/components/feedback/skeleton/skeleton.vue";
import YdTimeline from "../src/components/data-display/timeline/timeline.vue";

describe("YdCard", () => {
  test("title 与三段插槽结构（header 覆盖 / body / footer 条件渲染）", () => {
    const w = mount(YdCard, {
      props: { title: "卡片标题" },
      slots: { default: "<p>正文</p>", footer: "<span>底部</span>" },
    });
    expect(w.find(".yd-card__title").text()).toBe("卡片标题");
    expect(w.find(".yd-card__body").text()).toContain("正文");
    expect(w.find(".yd-card__footer").exists()).toBe(true);
    w.unmount();

    const w2 = mount(YdCard, { slots: { default: "x" } });
    expect(w2.find(".yd-card__header").exists()).toBe(false); // 无 title 无 header 槽
    expect(w2.find(".yd-card__footer").exists()).toBe(false);
  });

  test("header 插槽覆盖默认标题", () => {
    const w = mount(YdCard, {
      props: { title: "默认标题" },
      slots: { header: "<h2 class='my-header'>自定义头</h2>" },
    });
    expect(w.find(".my-header").exists()).toBe(true);
    expect(w.find(".yd-card__title").exists()).toBe(false);
  });
});

describe("YdDivider", () => {
  test("内容插槽渲染于两条分隔线之间", () => {
    const w = mount(YdDivider, { slots: { default: " OR " } });
    expect(w.findAll(".yd-divider__line")).toHaveLength(2);
    expect(w.find(".yd-divider__content").text()).toBe("OR");
  });

  test("无内容时不渲染 content 节点", () => {
    const w = mount(YdDivider);
    expect(w.find(".yd-divider__content").exists()).toBe(false);
  });

  test("type=styled 变体与 align 类生效", () => {
    const w = mount(YdDivider, {
      props: { type: "dashed", align: "left" },
      slots: { default: "a" },
    });
    expect(w.html()).toContain("dashed");
    expect(w.html()).toContain("left");
  });
});

describe("YdSkeleton", () => {
  test("loading 时按 props 渲染骨架（avatar + title + rows 数量）", () => {
    const w = mount(YdSkeleton, { props: { loading: true, avatar: true, title: true, rows: 3 } });
    expect(w.find(".yd-skeleton__avatar").exists()).toBe(true);
    expect(w.find(".yd-skeleton__title").exists()).toBe(true);
    expect(w.findAll(".yd-skeleton__row")).toHaveLength(3);
  });

  test("loading=false 渲染默认插槽且骨架消失", () => {
    const w = mount(YdSkeleton, { props: { loading: false }, slots: { default: "<b>内容</b>" } });
    expect(w.find("b").text()).toBe("内容");
    expect(w.find(".yd-skeleton__row").exists()).toBe(false);
  });

  test("lastRowWidth 应用在最后一行", () => {
    const w = mount(YdSkeleton, {
      props: { loading: true, rows: 2, lastRowWidth: "60%" },
    });
    const rows = w.findAll(".yd-skeleton__row");
    expect(rows[0]!.attributes("style")).toBeUndefined();
    expect(rows[1]!.attributes("style")).toContain("60%");
  });
});

describe("YdTimeline", () => {
  const items = [
    { label: "创建", description: "初始化", content: "10:00" },
    { label: "发布", description: "上线", content: "12:00" },
  ];

  test("渲染 items 的 label / description / content 与 dot 颜色类", () => {
    const w = mount(YdTimeline, { props: { items, color: "success" } });
    const nodes = w.findAll(".yd-timeline__item");
    expect(nodes).toHaveLength(2);
    expect(nodes[0]!.find(".yd-timeline__label").text()).toBe("创建");
    expect(nodes[0]!.find(".yd-timeline__desc").text()).toBe("初始化");
    expect(nodes[0]!.find(".yd-timeline__content").text()).toContain("10:00");
    expect(nodes[0]!.find(".yd-timeline__dot--success").exists()).toBe(true);
  });

  test("dot-${index} 插槽覆盖默认圆点", () => {
    const w = mount(YdTimeline, {
      props: { items },
      slots: { "dot-0": "<span class='my-dot'>★</span>" },
    });
    expect(w.findAll(".yd-timeline__item")[0]!.find(".my-dot").exists()).toBe(true);
    expect(w.findAll(".yd-timeline__item")[1]!.find(".my-dot").exists()).toBe(false);
  });

  test("空 items 且 showEmpty 时渲染空状态", () => {
    const w = mount(YdTimeline, { props: { items: [], showEmpty: true } });
    expect(w.find(".yd-empty").exists()).toBe(true);
  });
});
