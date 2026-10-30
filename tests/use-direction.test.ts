/**
 * useDirection / mirrorPlacement — RTL 方位映射
 *
 * 为什么需要专门测 `mirrorPlacement`：它是**纯函数但极易写错**。
 * 最容易踩的坑是连续 `replace`（`-start` → `-end` 再被换回 `-start`，
 * 结果等于原值，看起来像没生效），因此这里逐条钉住 12 个方位。
 */
import { describe, test, expect } from "vite-plus/test";
import { defineComponent, h, provide, ref } from "vue";
import { mount } from "@vue/test-utils";
import { useDirection, mirrorPlacement } from "../src/composables/use-direction";
import { YD_CONFIG_KEY } from "../src/constants/injection-keys";
import type { TextDirection } from "../src/types";

const ALL_PLACEMENTS = [
  "top",
  "top-start",
  "top-end",
  "bottom",
  "bottom-start",
  "bottom-end",
  "left",
  "left-start",
  "left-end",
  "right",
  "right-start",
  "right-end",
] as const;

describe("mirrorPlacement", () => {
  test("ltr 下原样返回全部 12 个方位", () => {
    for (const p of ALL_PLACEMENTS) expect(mirrorPlacement(p, false)).toBe(p);
  });

  test("rtl 下 left ⇄ right，top / bottom 主轴不变", () => {
    expect(mirrorPlacement("left", true)).toBe("right");
    expect(mirrorPlacement("right", true)).toBe("left");
    expect(mirrorPlacement("top", true)).toBe("top");
    expect(mirrorPlacement("bottom", true)).toBe("bottom");
  });

  test("rtl 下 start ⇄ end 后缀翻转（含 top/bottom 主轴）", () => {
    expect(mirrorPlacement("top-start", true)).toBe("top-end");
    expect(mirrorPlacement("top-end", true)).toBe("top-start");
    expect(mirrorPlacement("bottom-start", true)).toBe("bottom-end");
    expect(mirrorPlacement("bottom-end", true)).toBe("bottom-start");
    expect(mirrorPlacement("left-start", true)).toBe("right-end");
    expect(mirrorPlacement("left-end", true)).toBe("right-start");
    expect(mirrorPlacement("right-start", true)).toBe("left-end");
    expect(mirrorPlacement("right-end", true)).toBe("left-start");
  });

  test("rtl 下镜像两次回到原值（对合性）", () => {
    for (const p of ALL_PLACEMENTS) {
      expect(mirrorPlacement(mirrorPlacement(p, true), true)).toBe(p);
    }
  });

  test("非法输入原样返回，不抛错", () => {
    expect(mirrorPlacement("diagonal" as "top", true)).toBe("diagonal");
    expect(mirrorPlacement("" as "top", true)).toBe("");
  });
});

function captureDirection(dir?: TextDirection) {
  const slot = { current: null as null | ReturnType<typeof useDirection> };
  // `provide` 与 `inject` 不能在同一组件内生效（inject 只看**父级** provides），
  // 所以消费方必须是子组件 —— 这也正是真实使用场景（Provider 包住子树）。
  const Child = defineComponent({
    setup() {
      slot.current = useDirection();
      return () => h("div");
    },
  });
  const Parent = defineComponent({
    setup() {
      if (dir) {
        provide(YD_CONFIG_KEY, {
          theme: ref("light"),
          locale: ref("zh-CN"),
          size: ref("medium"),
          zIndex: ref(1000),
          textDirection: ref(dir),
        });
      }
      return () => h(Child);
    },
  });
  mount(Parent);
  return slot.current!;
}

describe("useDirection", () => {
  test("无 Provider 时回退 ltr", () => {
    const d = captureDirection();
    expect(d.textDirection.value).toBe("ltr");
    expect(d.isRtl.value).toBe(false);
    expect(d.dirSign.value).toBe(1);
  });

  test("rtl 时 dirSign 为 -1", () => {
    const d = captureDirection("rtl");
    expect(d.textDirection.value).toBe("rtl");
    expect(d.isRtl.value).toBe(true);
    expect(d.dirSign.value).toBe(-1);
  });

  test("mirrorSide 只翻左右，上下不动", () => {
    const ltr = captureDirection("ltr");
    expect(ltr.mirrorSide("left")).toBe("left");
    expect(ltr.mirrorSide("right")).toBe("right");

    const rtl = captureDirection("rtl");
    expect(rtl.mirrorSide("left")).toBe("right");
    expect(rtl.mirrorSide("right")).toBe("left");
    expect(rtl.mirrorSide("top")).toBe("top");
    expect(rtl.mirrorSide("bottom")).toBe("bottom");
  });
});

// ===========================================================================
// 接线断言：光有 mirrorPlacement 不够，要证明它**真的被调用**
//
// ⚠️ 这类测试的价值在于「删掉接线就红」。如果只测 mirrorPlacement 纯函数，
// 把 usePopperPosition 里的 mirrorPlacement(...) 删掉，全部测试仍然绿。
// ===========================================================================
import { usePopperPosition } from "../src/composables/use-popper-position";
import { computed, type Ref } from "vue";
import type { ComputePopperPositionParams } from "../src/composables/popper-position";

/** 假 trigger：固定 rect（左 100 / 右 200 / 宽 100） */
function fakeTrigger(): Ref<HTMLElement | undefined> {
  const el = {
    getBoundingClientRect: () => ({
      top: 100,
      left: 100,
      right: 200,
      bottom: 120,
      width: 100,
      height: 20,
    }),
  } as unknown as HTMLElement;
  return ref(el) as unknown as Ref<HTMLElement | undefined>;
}

function runPopper(dir: TextDirection, placement: ComputePopperPositionParams["placement"]) {
  const out = { style: {} as Record<string, string> };
  const Child = defineComponent({
    setup() {
      const { style } = usePopperPosition({
        triggerRef: fakeTrigger(),
        repositionKey: ref(0),
        params: computed(() => ({
          placement,
          offset: 8,
          zIndex: 1000,
          variant: "popover" as const,
        })),
      });
      out.style = style.value;
      return () => h("div");
    },
  });
  const Parent = defineComponent({
    setup() {
      provide(YD_CONFIG_KEY, {
        theme: ref("light"),
        locale: ref("zh-CN"),
        size: ref("medium"),
        zIndex: ref(1000),
        textDirection: ref(dir),
      });
      return () => h(Child);
    },
  });
  mount(Parent);
  return out.style;
}

describe("接线：usePopperPosition 在 RTL 下镜像 placement", () => {
  test("LTR：placement=left 时弹层在 trigger 左侧（left = 100 - 8）", () => {
    const style = runPopper("ltr", "left");
    expect(style.left).toBe("92px");
  });

  test("RTL：placement=left 镜像成 right，弹层落到 trigger 右侧（left = 200 + 8）", () => {
    // 这是「删掉接线就红」的那条：不镜像的话结果仍是 92px。
    const style = runPopper("rtl", "left");
    expect(style.left).toBe("208px");
  });

  test("RTL：placement=right 镜像成 left", () => {
    expect(runPopper("rtl", "right").left).toBe("92px");
  });

  test("RTL：top / bottom 主轴不受影响", () => {
    expect(runPopper("rtl", "top").left).toBe(runPopper("ltr", "top").left);
    expect(runPopper("rtl", "bottom").left).toBe(runPopper("ltr", "bottom").left);
  });
});
