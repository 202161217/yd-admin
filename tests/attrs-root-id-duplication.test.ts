/**
 * 显式 `id` 不得在文档里出现两次。
 *
 * 六个组件（input-number / pin-input / time-picker / date-picker / cascader /
 * prompt-input）的根是包裹用 `<div>`，真正的表单控件在内部；`mergedId` 把消费者的
 * `id` 绑到内部控件后，若根元素仍自动继承同一份 attrs，文档里就有两个同 id 的元素。
 * 后果全部静默：`label[for]` 的目标有歧义（浏览器取第一个）、
 * `getElementById` / `querySelectorAll("#id")` 返回 2 个、辅助技术把两个控件报成同一个。
 *
 * 对照：`color-picker` 用 `inheritAttrs: false` + 剔除 `id` 的 `restAttrs`
 * 早已处理这一点，本文件把它作为「已知正确」的参照一起断言。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { h, defineComponent } from "vue";
import YdInputNumber from "../src/components/base/input-number/input-number.vue";
import YdPinInput from "../src/components/base/pin-input/pin-input.vue";
import YdTimePicker from "../src/components/base/time-picker/time-picker.vue";
import YdDatePicker from "../src/components/base/date-picker/date-picker.vue";
import YdCascader from "../src/components/base/cascader/cascader.vue";
import YdPromptInput from "../src/components/base/prompt-input/prompt-input.vue";
import YdColorPicker from "../src/components/base/color-picker/color-picker.vue";
import YdForm from "../src/components/form/form/form.vue";
import YdFormItem from "../src/components/form/form-item/form-item.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

/** [名字, 组件, 额外 props, 内部控件的选择器] */
const CASES: Array<[string, unknown, Record<string, unknown>, string]> = [
  ["input-number", YdInputNumber, {}, "input"],
  ["pin-input", YdPinInput, { length: 3 }, "input"],
  ["time-picker", YdTimePicker, {}, "input"],
  ["date-picker", YdDatePicker, {}, "input"],
  ["cascader", YdCascader, { options: [] }, "input"],
  ["prompt-input", YdPromptInput, {}, "textarea"],
];

describe("显式 id 的落点", () => {
  for (const [name, Comp, extra, innerSelector] of CASES) {
    test(`${name}：id 只落在内部控件上`, () => {
      const wrapper = mount(Comp as never, {
        props: { ...extra, id: "probe-id" } as never,
        attachTo: document.body,
      });

      const hits = document.querySelectorAll('[id="probe-id"]');
      expect(hits).toHaveLength(1);
      expect(hits[0].tagName.toLowerCase()).toBe(innerSelector);

      const inner = (wrapper.element as HTMLElement).querySelector(innerSelector);
      expect(inner?.getAttribute("id")).toBe("probe-id");

      wrapper.unmount();
    });

    test(`${name}：class / data-* 仍落在根元素上`, () => {
      const wrapper = mount(Comp as never, {
        props: { ...extra, id: "probe-id", class: "user-cls", "data-x": "1" } as never,
        attachTo: document.body,
      });

      const root = wrapper.element as HTMLElement;
      expect(root.classList.contains("user-cls")).toBe(true);
      expect(root.getAttribute("data-x")).toBe("1");

      wrapper.unmount();
    });

    test(`${name}：未传 id 时根元素不渲染 id 属性`, () => {
      const wrapper = mount(Comp as never, {
        props: { ...extra } as never,
        attachTo: document.body,
      });

      expect((wrapper.element as HTMLElement).getAttribute("id")).toBeNull();

      wrapper.unmount();
    });
  }

  test("pin-input：显式 id 时各格子仍互不相同（首格沿用）", () => {
    const wrapper = mount(YdPinInput, {
      props: { length: 3, id: "otp" },
      attachTo: document.body,
    });

    const ids = wrapper.findAll("input").map((i) => i.attributes("id"));
    expect(ids).toEqual(["otp", "otp-2", "otp-3"]);
    expect(wrapper.element.getAttribute("id")).toBeNull();

    wrapper.unmount();
  });

  test("FormItem 内 label[for] 精确命中一个元素", () => {
    const Host = defineComponent({
      render() {
        return h(YdForm, null, {
          default: () => h(YdFormItem, { label: "Age" }, { default: () => h(YdInputNumber) }),
        });
      },
    });
    const wrapper = mount(Host, { attachTo: document.body });

    const forId = wrapper.find("label").attributes("for");
    expect(forId).toBeTruthy();
    expect(document.querySelectorAll(`#${CSS.escape(forId!)}`)).toHaveLength(1);

    wrapper.unmount();
  });

  test("对照：color-picker（既有正确实现）同样只有一个元素带该 id", () => {
    const wrapper = mount(YdColorPicker, {
      props: { id: "cp-id" },
      attachTo: document.body,
    });

    expect(document.querySelectorAll('[id="cp-id"]')).toHaveLength(1);
    expect(wrapper.element.classList.contains("yd-color-picker-wrapper")).toBe(true);

    wrapper.unmount();
  });
});
