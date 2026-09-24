/**
 * usePopperPosition 测试 — 空 trigger 回退、rect 代理、响应式重算与派生 style/arrowPlacement。
 */
import { describe, test, expect } from "vite-plus/test";
import { defineComponent, h, ref, computed } from "vue";
import { mount } from "@vue/test-utils";
import { usePopperPosition } from "../src/composables/use-popper-position";

function setup(triggerValue: HTMLElement | undefined) {
  const triggerRef = ref<HTMLElement | undefined>(triggerValue);
  const repositionKey = ref(0);
  const slot = {} as Record<string, unknown>;
  const Comp = defineComponent({
    setup() {
      const position = usePopperPosition({
        triggerRef,
        repositionKey,
        params: computed(() => ({
          placement: "bottom" as const,
          offset: 4,
          zIndex: 1000,
          variant: "tooltip" as const,
        })),
        fallback: { style: { color: "red" }, arrowPlacement: "top" },
      });
      slot.position = position.position;
      slot.style = position.style;
      slot.arrow = position.arrowPlacement;
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  return { wrapper, triggerRef, repositionKey, slot };
}

describe("usePopperPosition", () => {
  test("returns fallback style and arrow when trigger is missing", () => {
    const { slot, wrapper } = setup(undefined);
    expect(slot.style.value).toEqual({ color: "red" });
    expect(slot.arrow.value).toBe("top");
    wrapper.unmount();
  });

  test("uses default fallback arrow 'top' when fallback omits it", () => {
    const triggerRef = ref<HTMLElement | undefined>(undefined);
    const slot = {} as Record<string, unknown>;
    const Comp = defineComponent({
      setup() {
        const p = usePopperPosition({
          triggerRef,
          repositionKey: ref(0),
          params: computed(() => ({
            placement: "right" as const,
            offset: 0,
            zIndex: 1,
            variant: "tooltip" as const,
          })),
        });
        slot.arrow = p.arrowPlacement;
        return () => h("div");
      },
    });
    const wrapper = mount(Comp);
    expect(slot.arrow.value).toBe("top");
    wrapper.unmount();
  });

  test("computes position from trigger rect and produces derived refs", () => {
    const el = document.createElement("div");
    el.getBoundingClientRect = () =>
      ({ top: 10, left: 20, right: 120, bottom: 40, width: 100, height: 30 }) as DOMRect;
    const { slot, wrapper } = setup(el);
    expect(slot.position.value.style.position).toBe("fixed");
    expect(slot.style.value).toBe(slot.position.value.style);
    expect(slot.arrow.value).toBe(slot.position.value.arrowPlacement);
    wrapper.unmount();
  });

  test("recomputes when repositionKey or trigger changes", async () => {
    const triggerRef = ref<HTMLElement | undefined>(undefined);
    const repositionKey = ref(0);
    const slot = {} as Record<string, unknown>;
    const Comp = defineComponent({
      setup() {
        const p = usePopperPosition({
          triggerRef,
          repositionKey,
          params: computed(() => ({
            placement: "bottom" as const,
            offset: 4,
            zIndex: 1000,
            variant: "tooltip" as const,
          })),
        });
        slot.style = p.style;
        return () => h("div");
      },
    });
    const wrapper = mount(Comp);
    expect(slot.style.value).toEqual({});
    const el = document.createElement("div");
    el.getBoundingClientRect = () =>
      ({ top: 10, left: 5, right: 105, bottom: 40, width: 100, height: 30 }) as DOMRect;
    triggerRef.value = el;
    repositionKey.value++;
    await wrapper.vm.$nextTick();
    expect(slot.style.value.position).toBe("fixed");
    expect(slot.style.value.left).toContain("5px");
    wrapper.unmount();
  });
});
