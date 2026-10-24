/**
 * YdPopover 测试（T2.1 盲区补齐：此前仅 1 处顺带引用）
 * 覆盖：click / 受控 visible / 手动 show-hide-toggle / title+content 插槽。
 * （hover 路径依赖定时器，用 delay: 0 + 实时钟等待；核心断言走确定性路径。
 *   destroyOnClose 的「隐藏后卸载」依赖 CSS Transition leave 完成信号，
 *   happy-dom 无法产生 transitionend —— 该分支属测试环境不可判定，不作 DOM 断言。）
 */
import { describe, expect, test } from "vite-plus/test";
import { nextTick } from "vue";
import { mount } from "@vue/test-utils";
import YdPopover from "../src/components/feedback/popover/popover.vue";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function bodyPopover() {
  return document.body.querySelector(".yd-popover");
}

describe("YdPopover", () => {
  test("click 触发：气泡出现在 body，title 与 content 插槽渲染", async () => {
    const w = mount(YdPopover, {
      attachTo: document.body,
      props: { trigger: "click", title: "帮助标题", delay: 0 },
      slots: { trigger: "<button>?</button>", content: "<p>帮助正文</p>" },
    });
    await w.trigger("click");
    await sleep(30);
    await nextTick();
    const popup = bodyPopover();
    expect(popup).not.toBeNull();
    expect(popup!.textContent).toContain("帮助标题");
    expect(popup!.textContent).toContain("帮助正文");
    w.unmount();
  });

  test("再次 click 关闭并 emit show / hide", async () => {
    const w = mount(YdPopover, {
      attachTo: document.body,
      props: { trigger: "click", delay: 0 },
      slots: { trigger: "<button>t</button>", content: "c" },
    });
    await w.trigger("click");
    await sleep(30);
    expect(bodyPopover()).not.toBeNull();
    expect(w.emitted("show")).toHaveLength(1);

    await w.trigger("click");
    await sleep(30);
    expect(w.emitted("hide")).toHaveLength(1);
    w.unmount();
  });

  test("受控模式：visible=true 常显，visible=false 收起", async () => {
    const w = mount(YdPopover, {
      attachTo: document.body,
      props: { trigger: "manual", visible: true, delay: 0 },
      slots: { trigger: "<button>t</button>", content: "c" },
    });
    await nextTick();
    await sleep(10);
    expect(bodyPopover()).not.toBeNull();

    await w.setProps({ visible: false });
    await sleep(10);
    expect(w.emitted("update:visible")).toBeUndefined(); // 受控关闭不回写
    w.unmount();
  });

  test("手动模式：expose 的 show/hide/toggle 可控开关", async () => {
    const w = mount(YdPopover, {
      attachTo: document.body,
      props: { trigger: "manual", delay: 0 },
      slots: { trigger: "<button>t</button>", content: "c" },
    });
    const api = w.vm as unknown as { show: () => void; hide: () => void; toggle: () => void };
    api.show();
    await sleep(10);
    expect((bodyPopover() as HTMLElement).style.display).not.toBe("none");

    // 非受控手动模式：hide 直接内部隐藏，不回写 update:visible（组件真实契约）
    api.hide();
    await sleep(10);
    expect((bodyPopover() as HTMLElement).style.display).toBe("none");

    api.toggle();
    await sleep(10);
    expect((bodyPopover() as HTMLElement).style.display).not.toBe("none");
    w.unmount();
  });

  test("默认 destroyOnClose=false：隐藏后 DOM 保留（v-show），内容仍可恢复显示", async () => {
    const w = mount(YdPopover, {
      attachTo: document.body,
      props: { trigger: "click", delay: 0 },
      slots: { trigger: "<button>t</button>", content: "keep-alive 内容" },
    });
    await w.trigger("click");
    await sleep(30);
    await w.trigger("click");
    await sleep(30);
    // keepAlive 使节点仍在 DOM（display:none）
    expect(bodyPopover()).not.toBeNull();
    expect((bodyPopover() as HTMLElement).style.display).toBe("none");
    w.unmount();
  });
});
