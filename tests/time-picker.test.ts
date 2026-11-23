/**
 * YdTimePicker time-picker component tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTimePicker from "../src/components/base/time-picker/time-picker.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdTimePicker", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders input with placeholder", () => {
    wrapper = mount(YdTimePicker, {
      props: { placeholder: "Select time" },
    });
    expect(wrapper.find("input").attributes("placeholder")).toBe("Select time");
  });

  test("modelValue displays in input", () => {
    wrapper = mount(YdTimePicker, {
      props: { modelValue: "14:30:00" },
    });
    expect((wrapper.find("input").element as HTMLInputElement).value).toBe("14:30:00");
  });

  test("disabled prevents opening", async () => {
    wrapper = mount(YdTimePicker, {
      props: { disabled: true },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-time-picker__panel")).toBeNull();
  });

  test("click opens panel", async () => {
    wrapper = mount(YdTimePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-time-picker__panel")).not.toBeNull();
  });

  test("panel shows hours and minutes", async () => {
    wrapper = mount(YdTimePicker, { props: { showSeconds: false } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const columns = document.body.querySelectorAll(".yd-time-picker__column");
    expect(columns.length).toBe(2);
  });

  test("panel shows seconds column when showSeconds", async () => {
    wrapper = mount(YdTimePicker, { props: { showSeconds: true } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const columns = document.body.querySelectorAll(".yd-time-picker__column");
    expect(columns.length).toBe(3);
  });

  test("selecting hour emits update:modelValue", async () => {
    wrapper = mount(YdTimePicker, { props: { showSeconds: false } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const columns = document.body.querySelectorAll(".yd-time-picker__column");
    const hours = columns[0].querySelectorAll(".yd-time-picker__item");
    (hours[14] as HTMLElement).click();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("selecting minute emits change", async () => {
    wrapper = mount(YdTimePicker, { props: { showSeconds: false } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const columns = document.body.querySelectorAll(".yd-time-picker__column");
    const minutes = columns[1].querySelectorAll(".yd-time-picker__item");
    (minutes[30] as HTMLElement).click();
    expect(wrapper.emitted("change")).toBeTruthy();
  });

  test("keyboard Enter opens panel", async () => {
    wrapper = mount(YdTimePicker);
    await wrapper.find("input").trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(document.body.querySelector(".yd-time-picker__panel")).not.toBeNull();
  });

  test("keyboard Escape closes panel", async () => {
    wrapper = mount(YdTimePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-time-picker__panel")).not.toBeNull();
    await wrapper.find("input").trigger("keydown", { key: "Escape" });
    await nextTick();
    expect(document.body.querySelector(".yd-time-picker__panel")).toBeNull();
  });

  test("keyboard ArrowDown opens panel when closed", async () => {
    wrapper = mount(YdTimePicker);
    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(document.body.querySelector(".yd-time-picker__panel")).not.toBeNull();
  });

  test("keyboard ArrowUp/Down navigates values", async () => {
    wrapper = mount(YdTimePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "ArrowUp" });
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    expect(wrapper.emitted("update:modelValue").length).toBeGreaterThanOrEqual(2);
  });

  test("keyboard ArrowLeft/Right switches column", async () => {
    wrapper = mount(YdTimePicker, { props: { showSeconds: true } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "ArrowRight" });
    await wrapper.find("input").trigger("keydown", { key: "ArrowRight" });
    await wrapper.find("input").trigger("keydown", { key: "ArrowUp" });
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("aria attributes", () => {
    wrapper = mount(YdTimePicker);
    const input = wrapper.find("input");
    expect(input.attributes("role")).toBe("combobox");
    // 面板是三列滚轮，不是单一 listbox —— 列各自才是 listbox
    expect(input.attributes("aria-haspopup")).toBe("dialog");
    expect(input.attributes("aria-controls")).toBeUndefined();
  });

  test("size class applies", () => {
    wrapper = mount(YdTimePicker, { props: { size: "large" } });
    expect(wrapper.classes()).toContain("yd-time-picker--large");
  });
});

describe("YdTimePicker — modelValue 回填与 format 生效", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  /** 打开面板后，把三列的高亮项文本取出来 */
  function activeItems() {
    return Array.from(document.body.querySelectorAll(".yd-time-picker__item--active")).map((el) =>
      (el.textContent ?? "").trim(),
    );
  }

  /** 点第 index 个小时项（0 起） */
  async function clickHour(index: number) {
    const hours = document.body
      .querySelectorAll(".yd-time-picker__column")[0]
      .querySelectorAll(".yd-time-picker__item");
    (hours[index] as HTMLElement).click();
    await nextTick();
  }

  test("modelValue 会回填到面板高亮（而非恒从 00:00:00 起选）", async () => {
    wrapper = mount(YdTimePicker, { props: { modelValue: "13:45:30" }, attachTo: document.body });
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(activeItems()).toEqual(["13", "45", "30"]);
  });

  test("外部更新 modelValue 后面板高亮同步", async () => {
    wrapper = mount(YdTimePicker, { props: { modelValue: "01:02:03" }, attachTo: document.body });
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(activeItems()).toEqual(["01", "02", "03"]);

    await wrapper.setProps({ modelValue: "22:11:44" });
    await nextTick();
    expect(activeItems()).toEqual(["22", "11", "44"]);
  });

  test("format 决定输出格式（默认 HH:mm:ss）", async () => {
    wrapper = mount(YdTimePicker, { props: { modelValue: "", format: "HH:mm" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await clickHour(9);
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual(["09:00"]);
  });

  test("format 的单字母令牌不补零", async () => {
    wrapper = mount(YdTimePicker, { props: { modelValue: "", format: "H:m:s" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await clickHour(9);
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual(["9:0:0"]);
  });

  test("showSeconds=false 时即便 format 含 ss 也不输出秒", async () => {
    wrapper = mount(YdTimePicker, {
      props: { modelValue: "", showSeconds: false, format: "HH:mm:ss" },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await clickHour(9);
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual(["09:00"]);
  });

  test("format 的默认值仍是 HH:mm:ss（不回退到旧硬编码行为）", async () => {
    wrapper = mount(YdTimePicker, { props: { modelValue: "" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await clickHour(9);
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual(["09:00:00"]);
  });
});
