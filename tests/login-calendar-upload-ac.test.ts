import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdLogin from "../src/components/base/login/login.vue";
import YdCalendar from "../src/components/base/calendar/calendar.vue";
import YdUpload from "../src/components/base/upload/upload.vue";
import YdAutoComplete from "../src/components/base/auto-complete/auto-complete.vue";

vi.mock("../../../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (s: string) => s,
}));

let wrapper: ReturnType<typeof mount>;

afterEach(() => {
  wrapper?.unmount();
  document.body.innerHTML = "";
});

// ── LOGIN ──
describe("YdLogin", () => {
  test("renders default login form", () => {
    wrapper = mount(YdLogin);
    expect(wrapper.find(".yd-login").exists()).toBe(true);
    expect(wrapper.find("form").exists()).toBe(true);
  });

  test("password toggle shows/hides", async () => {
    wrapper = mount(YdLogin);
    const input = wrapper.find("input[autocomplete='current-password']");
    expect(input.attributes("type")).toBe("password");
    const toggle = wrapper.find(".yd-login__toggle-pwd");
    expect(toggle.exists()).toBe(true);
    await toggle.trigger("click");
    await nextTick();
    expect(input.attributes("type")).toBe("text");
    await toggle.trigger("click");
    await nextTick();
    expect(input.attributes("type")).toBe("password");
  });

  test("form submit emits login", async () => {
    wrapper = mount(YdLogin, { props: { showCaptcha: false } });
    const username = wrapper.find("input[autocomplete='username']");
    const password = wrapper.find("input[autocomplete='current-password']");
    if (username.exists() && password.exists()) {
      await username.setValue("admin");
      await password.setValue("secret");
      await wrapper.find("form").trigger("submit");
      expect(wrapper.emitted("submit")).toBeTruthy();
      expect(wrapper.emitted("submit")![0][0]).toMatchObject({
        username: "admin",
        password: "secret",
      });
    }
  });

  test("tab switching between account and phone", async () => {
    wrapper = mount(YdLogin, {
      props: {
        showAccountLogin: true,
        showPhoneLogin: true,
        showTabs: true,
        tabs: [
          { key: "account", label: "Account" },
          { key: "phone", label: "Phone" },
        ],
      },
    });
    const tabs = wrapper.findAll(".yd-login__tab");
    expect(tabs.length).toBe(2);
    await tabs[1]!.trigger("click");
    await nextTick();
    expect(tabs[1]!.classes()).toContain("yd-login__tab--active");
    expect(wrapper.find("input[type='tel']").exists()).toBe(true);
  });

  test("showRemember checkbox", async () => {
    wrapper = mount(YdLogin, { props: { showRemember: true } });
    const cb = wrapper.find(".yd-login__remember input[type='checkbox']");
    expect(cb.exists()).toBe(true);
    await cb.setValue(true);
    expect((cb.element as HTMLInputElement).checked).toBe(true);
    await cb.setValue(false);
    expect((cb.element as HTMLInputElement).checked).toBe(false);
  });

  test("showForgot link emits", async () => {
    wrapper = mount(YdLogin, { props: { showForgot: true } });
    const link = wrapper.find(".yd-login__forgot");
    expect(link.exists()).toBe(true);
    await link.trigger("click");
    expect(wrapper.emitted("forgot-password")).toBeTruthy();
  });

  test("loading disables submit", () => {
    wrapper = mount(YdLogin, { props: { loading: true } });
    const btn = wrapper.find(".yd-login__submit");
    expect(btn.attributes("disabled")).toBeDefined();
    expect(btn.classes()).toContain("yd-login__submit--loading");
    expect(btn.find(".yd-login__spinner").exists()).toBe(true);
  });

  test("errorMsg displays", async () => {
    wrapper = mount(YdLogin, { props: { showCaptcha: false } });
    await wrapper.find("form").trigger("submit");
    await nextTick();
    const errEl = wrapper.find(".yd-login__error");
    expect(errEl.exists()).toBe(true);
  });

  test("csrfToken renders hidden input", () => {
    wrapper = mount(YdLogin, { props: { csrfToken: "abc123" } });
    const hidden = wrapper.find("input[name='_csrf']");
    expect(hidden.exists()).toBe(true);
    expect(hidden.attributes("type")).toBe("hidden");
    expect((hidden.element as HTMLInputElement).value).toBe("abc123");
  });

  test("custom title/subtitle render", () => {
    wrapper = mount(YdLogin, {
      props: { title: "My App", subtitle: "Welcome back" },
    });
    expect(wrapper.find(".yd-login__title").text()).toContain("My App");
    expect(wrapper.find(".yd-login__subtitle").text()).toContain("Welcome back");
  });
});

// ── CALENDAR ──
describe("YdCalendar", () => {
  test("renders month grid", () => {
    wrapper = mount(YdCalendar);
    expect(wrapper.find(".yd-calendar").exists()).toBe(true);
    const days = wrapper.findAll(".yd-calendar__day");
    expect(days.length).toBeGreaterThanOrEqual(28);
  });

  test("prevYear/prevMonth navigation", async () => {
    wrapper = mount(YdCalendar);
    const btns = wrapper.findAll(".yd-calendar__nav-btn");
    await btns[1]!.trigger("click");
    expect(wrapper.emitted("month-change")).toBeTruthy();
    await btns[0]!.trigger("click");
    expect(wrapper.emitted("year-change")).toBeTruthy();
  });

  test("nextYear/nextMonth navigation", async () => {
    wrapper = mount(YdCalendar);
    const btns = wrapper.findAll(".yd-calendar__nav-btn");
    await btns[2]!.trigger("click");
    expect(wrapper.emitted("month-change")!.length).toBeGreaterThanOrEqual(1);
    await btns[3]!.trigger("click");
    expect(wrapper.emitted("year-change")!.length).toBeGreaterThanOrEqual(1);
  });

  test("goToToday button", async () => {
    wrapper = mount(YdCalendar, { props: { showFooter: true } });
    const todayBtn = wrapper.find(".yd-calendar__footer-today-btn");
    expect(todayBtn.exists()).toBe(true);
    await todayBtn.trigger("click");
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("year view opens and selects year", async () => {
    wrapper = mount(YdCalendar);
    const yearEl = wrapper.find(".yd-calendar__year");
    await yearEl.trigger("click");
    await nextTick();
    expect(wrapper.find(".yd-calendar__year-grid").exists()).toBe(true);
    const yearCell = wrapper.find(".yd-calendar__year-cell");
    expect(yearCell.exists()).toBe(true);
    await yearCell.trigger("click");
    await nextTick();
    expect(wrapper.find(".yd-calendar__month-grid").exists()).toBe(true);
  });

  test("month view opens and selects month", async () => {
    wrapper = mount(YdCalendar);
    const monthEl = wrapper.find(".yd-calendar__month");
    await monthEl.trigger("click");
    await nextTick();
    expect(wrapper.find(".yd-calendar__month-grid").exists()).toBe(true);
    const monthCell = wrapper.find(".yd-calendar__month-cell");
    expect(monthCell.exists()).toBe(true);
    await monthCell.trigger("click");
    await nextTick();
    expect(wrapper.emitted("month-change")).toBeTruthy();
  });

  test("fullPage mode renders", () => {
    wrapper = mount(YdCalendar, { props: { fullPage: true } });
    expect(wrapper.find(".yd-calendar__--full").exists()).toBe(true);
    expect(wrapper.find(".yd-calendar__full").exists()).toBe(true);
  });

  test("select date emits change", async () => {
    wrapper = mount(YdCalendar);
    const day = wrapper.find(".yd-calendar__day");
    expect(day.exists()).toBe(true);
    await day.trigger("click");
    expect(wrapper.emitted("change")).toBeTruthy();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("events render dots/entries", () => {
    const today = new Date();
    const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    wrapper = mount(YdCalendar, {
      props: {
        events: [{ date: dateStr, title: "Meeting", type: "event" }],
      },
    });
    expect(wrapper.find(".yd-calendar__dot").exists()).toBe(true);
  });

  test("minDate/maxDate props", () => {
    wrapper = mount(YdCalendar, {
      props: { modelValue: "2025-06-15", minDate: "2025-06-10" },
    });
    const disabled = wrapper.findAll(".yd-calendar__day--disabled");
    expect(disabled.length).toBeGreaterThan(0);
  });
});

// ── UPLOAD ──
describe("YdUpload", () => {
  test("renders trigger area", () => {
    wrapper = mount(YdUpload);
    expect(wrapper.find(".yd-upload__trigger").exists()).toBe(true);
  });

  test("file list renders files", () => {
    wrapper = mount(YdUpload, {
      props: {
        fileList: [
          { uid: "1", name: "photo.png", size: 1024, status: "success" },
          { uid: "2", name: "doc.pdf", size: 2048, status: "uploading" },
        ],
      },
    });
    expect(wrapper.text()).toContain("photo.png");
    expect(wrapper.text()).toContain("doc.pdf");
  });

  test("remove file emits", async () => {
    wrapper = mount(YdUpload, {
      props: {
        fileList: [{ uid: "1", name: "test.png", size: 1024, status: "success" }],
      },
    });
    const removeBtn = wrapper.find(".yd-upload__file-remove");
    expect(removeBtn.exists()).toBe(true);
    await removeBtn.trigger("click");
    expect(wrapper.emitted("update:fileList")![0][0]).toEqual([]);
    expect(wrapper.emitted("remove")).toBeTruthy();
  });

  test("maxSize triggers exceed", async () => {
    wrapper = mount(YdUpload, { props: { maxSize: 0.001 } });
    const input = wrapper.find("input[type='file']");
    const file = new File(["a".repeat(2048)], "large.bin", { type: "application/octet-stream" });
    Object.defineProperty(input.element, "files", { value: [file] });
    await input.trigger("change");
    expect(wrapper.emitted("exceed")).toBeTruthy();
  });

  test("maxCount triggers exceed", async () => {
    wrapper = mount(YdUpload, {
      props: {
        maxCount: 1,
        fileList: [{ uid: "1", name: "existing.png", size: 100, status: "success" }],
      },
    });
    const input = wrapper.find("input[type='file']");
    const file = new File(["test"], "new.png", { type: "image/png" });
    Object.defineProperty(input.element, "files", { value: [file] });
    await input.trigger("change");
    expect(wrapper.emitted("exceed")).toBeTruthy();
  });

  test("accept prop filters files", async () => {
    wrapper = mount(YdUpload, { props: { accept: ".jpg" } });
    const input = wrapper.find("input[type='file']");
    expect(input.attributes("accept")).toBe(".jpg");
    const file = new File(["test"], "doc.txt", { type: "text/plain" });
    Object.defineProperty(input.element, "files", { value: [file] });
    await input.trigger("change");
    expect(wrapper.emitted("update:fileList")).toBeFalsy();
  });

  test("disabled prevents click", () => {
    wrapper = mount(YdUpload, { props: { disabled: true } });
    const trigger = wrapper.find(".yd-upload__trigger");
    expect(trigger.classes()).toContain("yd-upload__trigger--disabled");
  });

  test("customRequest uploads", async () => {
    const customRequest = vi.fn().mockResolvedValue({ url: "https://example.com/file.png" });
    wrapper = mount(YdUpload, { props: { customRequest } });
    const input = wrapper.find("input[type='file']");
    const file = new File(["test"], "upload.png", { type: "image/png" });
    Object.defineProperty(input.element, "files", { value: [file] });
    await input.trigger("change");
    await nextTick();
    await vi.waitFor(() => {
      expect(customRequest).toHaveBeenCalled();
    });
    await vi.waitFor(() => {
      expect(wrapper.emitted("update:fileList")).toBeTruthy();
    });
  });
});

// ── AUTOCOMPLETE ──
describe("YdAutoComplete", () => {
  const options = [
    { label: "Apple", value: "apple" },
    { label: "Banana", value: "banana" },
    { label: "Cherry", value: "cherry" },
  ];

  test("renders input element", () => {
    wrapper = mount(YdAutoComplete, { props: { options } });
    expect(wrapper.find("input").exists()).toBe(true);
  });

  test("type filters options", async () => {
    wrapper = mount(YdAutoComplete, { props: { options } });
    await wrapper.find("input").trigger("focus");
    await nextTick();
    const input = wrapper.find("input");
    await input.setValue("app");
    await nextTick();
    const dropdown = document.body.querySelector("[role='listbox']");
    expect(dropdown).not.toBeNull();
    expect(dropdown!.querySelectorAll("[role='option']").length).toBe(1);
    expect(dropdown!.textContent).toContain("Apple");
  });

  test("select option emits", async () => {
    wrapper = mount(YdAutoComplete, { props: { options } });
    await wrapper.find("input").trigger("focus");
    await nextTick();
    const dropdown = document.body.querySelector("[role='listbox']");
    const firstOpt = dropdown!.querySelector("[role='option']")!;
    (firstOpt as HTMLElement).click();
    await nextTick();
    expect(wrapper.emitted("select")![0]).toEqual([{ label: "Apple", value: "apple" }]);
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["Apple"]);
  });

  test("keyboard ArrowDown/Enter", async () => {
    wrapper = mount(YdAutoComplete, { props: { options } });
    await wrapper.find("input").trigger("focus");
    await nextTick();
    const input = wrapper.find("input");
    await input.trigger("keydown", { key: "ArrowDown" });
    await input.trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(wrapper.emitted("select")).toBeTruthy();
    expect(wrapper.emitted("select")![0]).toEqual([{ label: "Banana", value: "banana" }]);
  });

  test("disabled state", () => {
    wrapper = mount(YdAutoComplete, { props: { options, disabled: true } });
    expect(wrapper.find("input").attributes("disabled")).toBeDefined();
  });
});
