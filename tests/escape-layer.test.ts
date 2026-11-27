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
import YdImage from "../src/components/data-display/image/image.vue";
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

  /**
   * `MaybeRefOrGetter` 的三种写法必须等价。
   *
   * 旧实现 `typeof active === "function" ? active() : active === true` 把
   * **裸 `Ref`** 判成 `false`（`Ref` 不是函数），层级从未入栈、`claim()` 恒
   * `false` —— 该组件对 Escape 完全静默，且症状与「不在栈顶」逐字节相同。
   */
  test("裸 Ref 与 getter 等价入栈", async () => {
    const viaRef = ref(true);
    const viaGetter = ref(false);
    let refLayer: ReturnType<typeof useEscapeLayer> | null = null;
    let getterLayer: ReturnType<typeof useEscapeLayer> | null = null;
    track(
      mount(
        defineComponent({
          setup() {
            refLayer = useEscapeLayer(viaRef);
            getterLayer = useEscapeLayer(() => viaGetter.value);
            return () => h("div");
          },
        }),
      ),
    );
    await nextTick();
    expect(getEscapeLayerDepth(), "裸 Ref 形式必须入栈").toBe(1);
    expect(refLayer!.isTopmost()).toBe(true);

    viaGetter.value = true;
    await nextTick();
    expect(getEscapeLayerDepth(), "getter 形式必须与之等价").toBe(2);
    expect(refLayer!.isTopmost()).toBe(false);
    expect(getterLayer!.isTopmost()).toBe(true);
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

  /**
   * 全屏 / 预览类浮层必须与 Modal 同处一个层级栈。
   *
   * 它们此前只在自身元素上 `@keydown`（或挂在 `window` 上），与 Modal 的
   * document 级焦点陷阱互不知情 —— 一次 Escape 会同时退出全屏并关闭宿主弹窗。
   * 判据用「Modal 保持打开」+ 反向对照「全屏确实关了」，两者缺一都会让
   * 「压根没渲染」伪装成通过。
   */
  test("Modal 内的 Image 预览打开时，Escape 只关预览", async () => {
    const modalVisible = ref(true);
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
                    h(YdImage, {
                      src: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
                      preview: true,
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

    const imageRoot = document.body.querySelector(".yd-image") as HTMLElement | null;
    expect(imageRoot, "Image 应已渲染（否则本用例空转）").not.toBeNull();
    imageRoot!.click();
    await nextTick();
    await nextTick();

    const preview = document.body.querySelector(".yd-image__preview") as HTMLElement | null;
    expect(preview, "预览层应已打开").not.toBeNull();

    // 预览层的 keydown 监听挂在自身元素上 —— 事件必须从它内部派发
    pressEscape(preview!);
    await nextTick();
    await nextTick();

    expect(
      document.body.querySelector(".yd-image__preview"),
      "预览层应已关闭（否则「Modal 未关」是空验证）",
    ).toBeNull();
    expect(modalVisible.value, "宿主 Modal 必须保持打开").toBe(true);

    // 反向对照：预览关掉后 Modal 仍能被 Escape 关掉（证明监听真的装上了）
    pressEscape(document);
    await nextTick();
    await nextTick();
    expect(modalVisible.value, "Modal 未响应 Escape —— 上一段断言是空转").toBe(false);
  });
});
