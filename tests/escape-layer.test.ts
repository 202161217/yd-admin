/**
 * 五审 H：Escape 层级协调。
 *
 * 缺陷（修复前实测复现）：
 *   ① Modal 内打开 YdSelect，按一次 Escape → 下拉与 Modal 同时关闭；
 *   ② 两层 Modal 叠开，按一次 Escape → 两层同时关闭。
 * 修复后只有「最近打开的一层」响应。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, ref } from "vue";
import YdModal from "../src/components/feedback/modal/modal.vue";
import YdSelect from "../src/components/base/select/select.vue";
import ShortcutHelpOverlay from "../src/components/data-display/flow-chart/components/shortcut-help-overlay.vue";
import {
  getEscapeLayerDepth,
  resetEscapeLayers,
  useEscapeLayer,
} from "../src/composables/use-escape-layer";

const mounted: { unmount: () => void }[] = [];

afterEach(() => {
  for (const w of mounted.splice(0)) w.unmount();
  document.body.innerHTML = "";
  resetEscapeLayers();
});

function track<T extends { unmount: () => void }>(w: T): T {
  mounted.push(w);
  return w;
}

/** happy-dom 不派发 Transition after-enter —— 手动调用（与 modal-extra 一致） */
function fireAfterEnter(wrapper: ReturnType<typeof mount>) {
  // ⚠️ 旧实现取 `wrapper.vm.$.subTree.component.setupState`，但这两个集成用例的
  // 根是自定义包装组件 —— 该路径下永远是 undefined，`onAfterEnter` 从未被调用，
  // Modal 的 document 级 Escape 监听**根本没装上**，用例因此长期空转
  // （2026-11-23 实测：把 `trapFocus` 的 Escape 分支整段禁用，"Modal 内 Select"
  // 仍为绿）。必须沿组件树向下找持有 onAfterEnter 的那个 setupState。
  const walk = (node: any, depth = 0): any => {
    if (!node || depth > 8) return null;
    const ss = node.component?.setupState;
    if (ss && ("onAfterEnterWrapped" in ss || "onAfterEnter" in ss)) return ss;
    return walk(node.component?.subTree ?? node.subTree, depth + 1);
  };
  const ss = walk((wrapper.vm as any).$);
  (ss?.onAfterEnterWrapped ?? ss?.onAfterEnter)?.();
}

function pressEscape(target: EventTarget = document) {
  target.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
}

describe("Escape 层级栈（单元）", () => {
  test("只有最后打开的层是栈顶", async () => {
    const a = ref(false);
    const b = ref(false);
    let layerA: ReturnType<typeof useEscapeLayer> | null = null;
    let layerB: ReturnType<typeof useEscapeLayer> | null = null;

    const host = track(
      mount(
        defineComponent({
          setup() {
            layerA = useEscapeLayer(() => a.value);
            layerB = useEscapeLayer(() => b.value);
            return () => h("div");
          },
        }),
      ),
    );
    await nextTick();

    expect(getEscapeLayerDepth()).toBe(0);

    a.value = true;
    await nextTick();
    expect(layerA!.isTopmost()).toBe(true);

    b.value = true;
    await nextTick();
    expect(layerA!.isTopmost()).toBe(false);
    expect(layerB!.isTopmost()).toBe(true);

    b.value = false;
    await nextTick();
    expect(layerA!.isTopmost()).toBe(true);

    a.value = false;
    await nextTick();
    expect(getEscapeLayerDepth()).toBe(0);
    host.unmount();
    mounted.length = 0;
  });

  test("同一事件只能被认领一次", async () => {
    const a = ref(true);
    const b = ref(false);
    let layerA: ReturnType<typeof useEscapeLayer> | null = null;
    let layerB: ReturnType<typeof useEscapeLayer> | null = null;
    track(
      mount(
        defineComponent({
          setup() {
            layerA = useEscapeLayer(() => a.value);
            layerB = useEscapeLayer(() => b.value);
            return () => h("div");
          },
        }),
      ),
    );
    await nextTick();

    const event = new KeyboardEvent("keydown", { key: "Escape" });
    expect(layerA!.claim(event)).toBe(true);
    // 同一次按键，第二层不得重复消费
    expect(layerA!.claim(event)).toBe(false);
    expect(layerB!.claim(event)).toBe(false);
  });

  test("卸载时自动出栈", async () => {
    const open = ref(true);
    const wrapper = mount(
      defineComponent({
        setup() {
          useEscapeLayer(() => open.value);
          return () => h("div");
        },
      }),
    );
    await nextTick();
    expect(getEscapeLayerDepth()).toBe(1);
    wrapper.unmount();
    expect(getEscapeLayerDepth()).toBe(0);
  });
});

describe("Escape 层间协调（集成）", () => {
  test("Modal 内的快捷键帮助浮层打开时，Escape 只关浮层", async () => {
    const modalVisible = ref(true);
    const helpVisible = ref(true);
    const wrapper = track(
      mount(
        defineComponent({
          setup() {
            return () =>
              h(
                YdModal,
                {
                  modelValue: modalVisible.value,
                  "onUpdate:modelValue": (v: boolean) => (modalVisible.value = v),
                  title: "host",
                  teleport: false,
                },
                {
                  default: () =>
                    h(ShortcutHelpOverlay, {
                      visible: helpVisible.value,
                      onClose: () => (helpVisible.value = false),
                    }),
                },
              );
          },
        }),
        { attachTo: document.body },
      ),
    );
    await nextTick();
    fireAfterEnter(wrapper);

    const dialog = document.body.querySelector(
      ".yd-flow-chart__shortcut-help",
    ) as HTMLElement | null;
    expect(dialog, "快捷键浮层应已渲染（否则本用例空转）").not.toBeNull();

    pressEscape(dialog!);
    await nextTick();
    await nextTick();

    expect(helpVisible.value, "浮层应已关闭").toBe(false);
    expect(modalVisible.value, "宿主 Modal 必须保持打开").toBe(true);

    // 防空转：浮层关掉后，Modal 必须仍能被 Escape 关掉（证明监听真的装上了）
    pressEscape(document);
    await nextTick();
    await nextTick();
    expect(modalVisible.value, "Modal 未响应 Escape —— 上一段断言是空转").toBe(false);
  });

  test("Modal 内的 Select 下拉打开时，Escape 只关下拉", async () => {
    const modalVisible = ref(true);
    const selectValue = ref("");
    const wrapper = track(
      mount(
        defineComponent({
          setup() {
            return () =>
              h(
                YdModal,
                {
                  modelValue: modalVisible.value,
                  "onUpdate:modelValue": (v: boolean) => (modalVisible.value = v),
                  title: "host",
                  teleport: false,
                },
                {
                  default: () =>
                    h(YdSelect, {
                      modelValue: selectValue.value,
                      "onUpdate:modelValue": (v: string) => (selectValue.value = v),
                      options: [
                        { label: "A", value: "a" },
                        { label: "B", value: "b" },
                      ],
                    }),
                },
              );
          },
        }),
        { attachTo: document.body },
      ),
    );
    await nextTick();
    fireAfterEnter(wrapper);

    const trigger = document.body.querySelector('[role="combobox"]') as HTMLElement | null;
    expect(trigger, "select 触发器应渲染（否则本用例空转）").not.toBeNull();
    trigger!.click();
    await nextTick();
    await nextTick();
    expect(document.body.querySelector('[role="listbox"]'), "下拉应已展开").not.toBeNull();

    pressEscape(trigger!);
    await nextTick();
    await nextTick();

    expect(document.body.querySelector('[role="listbox"]'), "下拉应已关闭").toBeNull();
    expect(modalVisible.value, "宿主 Modal 必须保持打开").toBe(true);

    // 防空转：下拉关掉后，Modal 必须仍能被 Escape 关掉（证明监听真的装上了）
    selectValue.value = "";
    pressEscape(document);
    await nextTick();
    await nextTick();
    expect(modalVisible.value, "Modal 未响应 Escape —— 上一段断言是空转").toBe(false);
  });

  test("两层 Modal 叠开时，一次 Escape 只关最上层", async () => {
    const base = ref(true);
    const top = ref(true);
    const wrapper = track(
      mount(
        defineComponent({
          setup() {
            return () => [
              h(
                YdModal,
                {
                  modelValue: base.value,
                  "onUpdate:modelValue": (v: boolean) => (base.value = v),
                  title: "base",
                  teleport: false,
                },
                { default: () => h("span", "base") },
              ),
              h(
                YdModal,
                {
                  modelValue: top.value,
                  "onUpdate:modelValue": (v: boolean) => (top.value = v),
                  title: "top",
                  teleport: false,
                },
                { default: () => h("span", "top") },
              ),
            ];
          },
        }),
        { attachTo: document.body },
      ),
    );
    await nextTick();

    const children = (
      wrapper.vm.$ as unknown as {
        subTree: {
          children: { component?: { setupState?: { onAfterEnterWrapped?: () => void } } }[];
        };
      }
    ).subTree.children;
    for (const child of children) child?.component?.setupState?.onAfterEnterWrapped?.();
    expect(getEscapeLayerDepth(), "两层 Modal 都应入栈").toBe(2);

    pressEscape();
    await nextTick();
    await nextTick();

    expect(top.value, "上层应关闭").toBe(false);
    expect(base.value, "下层必须保持打开").toBe(true);
  });
});
