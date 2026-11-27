/**
 * 宿主弹层里的「轻量浮层」也必须是独立的一层（第二百一十一轮）。
 *
 * 判据：`Escape` 命中时只关最上面那一层。此前 6 个浮层各自在元素 / document 上
 * 裸监听 Escape，与 Modal 的焦点陷阱互不知情 —— 一次按键同时收起浮层并关掉宿主。
 *
 * 每条用例都带反向对照（浮层关掉后第二次 Escape 必须能关掉 Modal）：
 * 缺了它，「Modal 未关」在「Modal 压根没响应按键」时同样成立。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, ref } from "vue";
import YdModal from "../src/components/feedback/modal/modal.vue";
import YdAutoComplete from "../src/components/base/auto-complete/auto-complete.vue";
import YdMention from "../src/components/base/mention/mention.vue";
import YdPromptInput from "../src/components/base/prompt-input/prompt-input.vue";
import YdDropdown from "../src/components/navigation/dropdown/dropdown.vue";
import YdContextMenu from "../src/components/feedback/context-menu/context-menu.vue";
import YdTable from "../src/components/data-display/table/table.vue";
import { getEscapeLayerDepth, resetEscapeLayers } from "../src/composables/use-escape-layer";

const mounted: { unmount: () => void }[] = [];

afterEach(() => {
  for (const w of mounted.splice(0)) w.unmount();
  document.body.innerHTML = "";
  localStorage.clear();
  resetEscapeLayers();
});

function track<T extends { unmount: () => void }>(w: T): T {
  mounted.push(w);
  return w;
}

/** happy-dom 不派发 Transition after-enter —— 手动调用（与 escape-layer.test.ts 一致） */
function fireAfterEnter(wrapper: ReturnType<typeof mount>) {
  const walk = (node: any, depth = 0): any => {
    if (!node || depth > 8) return null;
    const ss = node.component?.setupState;
    if (ss && ("onAfterEnterWrapped" in ss || "onAfterEnter" in ss)) return ss;
    return walk(node.component?.subTree ?? node.subTree, depth + 1);
  };
  const ss = walk((wrapper.vm as any).$);
  (ss?.onAfterEnterWrapped ?? ss?.onAfterEnter)?.();
}

async function tick(): Promise<void> {
  await nextTick();
  await new Promise((r) => setTimeout(r, 0));
  await nextTick();
}

function pressEscape(target: EventTarget = document) {
  target.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
}

function hostModal(open: { value: boolean }, child: () => unknown) {
  return defineComponent({
    setup() {
      return () =>
        h(
          YdModal,
          {
            modelValue: open.value,
            "onUpdate:modelValue": (v: boolean) => (open.value = v),
            title: "host",
            teleport: false,
          },
          { default: child },
        );
    },
  });
}

/**
 * 统一断言：面板打开时栈深 2 → 一次 Escape 只关面板 → 第二次 Escape 关掉 Modal。
 *
 * `panel` 用函数而非节点：面板可能被重新渲染，取一次快照会失效。
 */
async function assertNestedEscape(options: {
  open: { value: boolean };
  openPanel: () => Promise<EventTarget | null>;
  panel: () => Element | null;
  label: string;
}): Promise<void> {
  const { open, openPanel, panel, label } = options;
  const from = await openPanel();
  expect(from, `${label}：面板未打开，本用例会空转`).not.toBeNull();
  expect(panel(), `${label}：面板应已渲染`).not.toBeNull();
  expect(getEscapeLayerDepth(), `${label}：面板开启后应在栈内`).toBe(2);

  pressEscape(from!);
  await tick();

  expect(panel(), `${label}：一次 Escape 应关掉面板`).toBeNull();
  expect(open.value, `${label}：宿主 Modal 必须保持打开`).toBe(true);

  // 反向对照：面板出栈后，Modal 必须仍能被 Escape 关掉（证明监听真的装上了）
  pressEscape(document);
  await tick();
  expect(open.value, `${label}：Modal 未响应 Escape —— 上一段断言是空转`).toBe(false);
}

describe("Modal 内的浮层 × Escape 层级", () => {
  test("auto-complete 候选面板打开时，Escape 只关面板", async () => {
    const open = ref(true);
    const value = ref("");
    const wrapper = track(
      mount(
        hostModal(open, () =>
          h(YdAutoComplete, {
            options: [
              { label: "Apple", value: "apple" },
              { label: "Banana", value: "banana" },
            ],
            modelValue: value.value,
            "onUpdate:modelValue": (v: string) => (value.value = v),
          }),
        ),
        { attachTo: document.body },
      ),
    );
    fireAfterEnter(wrapper);
    await tick();

    await assertNestedEscape({
      open,
      label: "auto-complete",
      openPanel: async () => {
        // Escape 监听挂在输入框上（选项是裸 div，不参与焦点），事件源必须是它
        const input = document.body.querySelector(".yd-auto-complete input") as HTMLInputElement;
        input.dispatchEvent(new FocusEvent("focus"));
        input.focus();
        await tick();
        return document.body.querySelector(".yd-auto-complete__dropdown") ? input : null;
      },
      panel: () => document.body.querySelector(".yd-auto-complete__dropdown"),
    });
  });

  test("mention 候选面板打开时，Escape 只关面板", async () => {
    const open = ref(true);
    const value = ref("");
    const wrapper = track(
      mount(
        hostModal(open, () =>
          h(YdMention, {
            options: [{ value: "alice" }, { value: "alina" }],
            modelValue: value.value,
            "onUpdate:modelValue": (v: string) => (value.value = v),
          }),
        ),
        { attachTo: document.body },
      ),
    );
    fireAfterEnter(wrapper);
    await tick();

    await assertNestedEscape({
      open,
      label: "mention",
      openPanel: async () => {
        const input = document.body.querySelector(".yd-mention__input") as HTMLInputElement;
        input.value = "hi @al";
        input.setSelectionRange(6, 6);
        input.dispatchEvent(new Event("input", { bubbles: true }));
        await tick();
        // Escape 监听挂在输入框上，事件源必须是它
        return document.body.querySelector(".yd-mention__dropdown") ? input : null;
      },
      panel: () => document.body.querySelector(".yd-mention__dropdown"),
    });
  });

  test("prompt-input 命令菜单打开时，Escape 只关菜单", async () => {
    const open = ref(true);
    const value = ref("/trans");
    const wrapper = track(
      mount(
        hostModal(open, () =>
          h(YdPromptInput, {
            modelValue: value.value,
            "onUpdate:modelValue": (v: string) => (value.value = v),
            commands: [{ key: "translate", label: "翻译", description: "翻译文本" }],
          }),
        ),
        { attachTo: document.body },
      ),
    );
    fireAfterEnter(wrapper);
    await tick();

    await assertNestedEscape({
      open,
      label: "prompt-input",
      openPanel: async () => {
        const textarea = document.body.querySelector(
          ".yd-prompt-input__textarea, .yd-prompt-input textarea",
        ) as HTMLTextAreaElement;
        textarea.dispatchEvent(new FocusEvent("focus"));
        textarea.focus();
        await tick();
        // Escape 监听挂在 textarea 上，事件源必须是它
        return document.querySelector(".yd-prompt-input__commands") ? textarea : null;
      },
      panel: () => document.querySelector(".yd-prompt-input__commands"),
    });
  });

  test("dropdown 菜单打开时，Escape 只关菜单", async () => {
    const open = ref(true);
    const wrapper = track(
      mount(
        hostModal(open, () =>
          h(
            YdDropdown,
            {
              trigger: "click",
              items: [
                { label: "Edit", key: "edit" },
                { label: "Copy", key: "copy" },
              ],
            },
            { default: () => h("span", "menu") },
          ),
        ),
        { attachTo: document.body },
      ),
    );
    fireAfterEnter(wrapper);
    await tick();

    await assertNestedEscape({
      open,
      label: "dropdown",
      openPanel: async () => {
        const trigger = document.body.querySelector(".yd-dropdown") as HTMLElement;
        trigger.click();
        await tick();
        return document.querySelector(".yd-dropdown__menu");
      },
      panel: () => document.querySelector(".yd-dropdown__menu"),
    });
  });

  test("context-menu 打开时，Escape 只关菜单", async () => {
    const open = ref(true);
    const menuVisible = ref(true);
    const wrapper = track(
      mount(
        hostModal(open, () =>
          h(YdContextMenu, {
            visible: menuVisible.value,
            "onUpdate:visible": (v: boolean) => (menuVisible.value = v),
            items: [{ key: "copy", label: "Copy" }],
            x: 10,
            y: 10,
          }),
        ),
        { attachTo: document.body },
      ),
    );
    fireAfterEnter(wrapper);
    await tick();

    await assertNestedEscape({
      open,
      label: "context-menu",
      openPanel: async () => document.querySelector(".yd-context-menu"),
      panel: () => document.querySelector(".yd-context-menu"),
    });
  });

  test("table 列面板打开时，Escape 只关面板", async () => {
    const open = ref(true);
    const wrapper = track(
      mount(
        hostModal(open, () =>
          h(YdTable, {
            data: [{ a: 1, b: 2 }],
            columns: [
              { key: "a", title: "A" },
              { key: "b", title: "B" },
            ],
            toolbarConfig: { custom: true },
            customConfig: { enabled: true, storageKey: "escape-layer-table" },
          }),
        ),
        { attachTo: document.body },
      ),
    );
    fireAfterEnter(wrapper);
    await tick();

    await assertNestedEscape({
      open,
      label: "table",
      openPanel: async () => {
        const btn = document.querySelector(".yd-table__column-toggle button") as HTMLElement | null;
        btn?.click();
        await tick();
        return document.querySelector(".yd-table__column-toggle-panel");
      },
      panel: () => document.querySelector(".yd-table__column-toggle-panel"),
    });
  });
});
