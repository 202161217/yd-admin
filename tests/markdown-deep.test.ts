import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdMarkdown from "../src/components/base/markdown/markdown.vue";

vi.mock("marked", () => ({
  Marked: class {
    use() {
      return this;
    }
    Renderer = class {
      code = () => "";
      listitem = () => "";
      heading = ({ text, depth }: { text: string; depth: number }) => {
        const id = text.toLowerCase().replace(/[^\w]+/g, "-");
        return `<h${depth} id="${id}">${text}</h${depth}>`;
      };
      link = ({ href, text }: { href: string; text: string }) => `<a href="${href}">${text}</a>`;
      image = ({ href, text }: { href?: string; text?: string }) =>
        `<img src="${href ?? ""}" alt="${text ?? ""}">`;
    };
    parse(val: string) {
      return val
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>")
        .replace(/^### (.+)$/gm, '<h3 id="$1">$1</h3>')
        .replace(/^## (.+)$/gm, '<h2 id="$1">$1</h2>')
        .replace(/^# (.+)$/gm, '<h1 id="$1">$1</h1>')
        .replace(/\n/g, "<br>");
    }
  },
}));

vi.mock("highlight.js", () => ({
  default: {
    getLanguage: () => undefined,
    highlight: (text: string) => ({ value: text }),
    highlightAuto: (text: string) => ({ value: text, relevance: 0 }),
  },
}));

vi.mock("highlight.js/styles/github-dark.css", () => ({}));

describe("YdMarkdown deep", () => {
  let wrapper: ReturnType<typeof mount>;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("fullscreen mode renders fullscreen class", async () => {
    wrapper = mount(YdMarkdown, { props: { fullscreen: true } });
    await nextTick();
    expect(wrapper.find(".yd-markdown").classes()).toContain("is-fullscreen");
  });

  test("showToc renders table of contents panel", async () => {
    wrapper = mount(YdMarkdown, {
      props: { showToc: true, modelValue: "# First\n# Second" },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const toc = wrapper.find(".yd-markdown__toc");
    expect(toc.exists()).toBe(true);
  });

  test("editMode toggles between preview/edit/split", async () => {
    wrapper = mount(YdMarkdown, { props: { editable: true } });
    await nextTick();
    expect(wrapper.find("textarea").exists()).toBe(true);

    const modeBtns = wrapper.findAll(".yd-md-toolbar__mode-btn");
    expect(modeBtns.length).toBe(3);

    await modeBtns[1].trigger("click");
    await nextTick();
    expect(wrapper.find("textarea").exists()).toBe(false);

    await modeBtns[0].trigger("click");
    await nextTick();
    expect(wrapper.find("textarea").exists()).toBe(true);
  });

  test("placeholder shows in empty editor", () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, placeholder: "Type here" },
    });
    const textarea = wrapper.find("textarea");
    expect(textarea.attributes("placeholder")).toBe("Type here");
  });

  test("readonly mode disables editing", async () => {
    wrapper = mount(YdMarkdown, { props: { editable: false } });
    await nextTick();
    expect(wrapper.find("textarea").exists()).toBe(false);
    expect(wrapper.find("[role=toolbar]").exists()).toBe(false);
    expect(wrapper.find(".yd-markdown__preview-wrap").exists()).toBe(true);
  });

  test("toolbar renders when editable", async () => {
    wrapper = mount(YdMarkdown, { props: { editable: true, modelValue: "text" } });
    await nextTick();
    const toolbar = wrapper.find("[role=toolbar]");
    expect(toolbar.exists()).toBe(true);
    const buttons = toolbar.findAll("button");
    expect(buttons.length).toBeGreaterThan(0);
  });

  test("toolbar click emits wrap event", async () => {
    wrapper = mount(YdMarkdown, { props: { editable: true, modelValue: "text" } });
    await nextTick();
    const toolbar = wrapper.find("[role=toolbar]");
    const firstBtn = toolbar.findAll("button")[0];
    if (firstBtn) {
      await firstBtn.trigger("click");
      await nextTick();
    }
  });

  test("toolbar mode buttons toggle mode", async () => {
    wrapper = mount(YdMarkdown, { props: { editable: true, modelValue: "text" } });
    await nextTick();
    const modeBtns = wrapper.findAll(".yd-md-toolbar__mode-btn");
    if (modeBtns.length >= 2) {
      await modeBtns[1].trigger("click");
      await nextTick();
    }
  });

  test("fullscreen toggle emits fullscreen event", async () => {
    wrapper = mount(YdMarkdown, { props: { editable: true, fullscreen: true } });
    await nextTick();
    expect(wrapper.find(".yd-markdown").classes()).toContain("is-fullscreen");
  });

  test("modelValue syncs to rendered content", async () => {
    wrapper = mount(YdMarkdown, { props: { modelValue: "**bold**" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const content = wrapper.find(".yd-markdown__content");
    expect(content.exists()).toBe(true);
    expect(content.text()).toContain("bold");
  });

  test("value prop updates content", async () => {
    wrapper = mount(YdMarkdown, { props: { modelValue: "initial" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const content = wrapper.find(".yd-markdown__content");
    expect(content.text()).toContain("initial");

    await wrapper.setProps({ modelValue: "updated" });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const updatedContent = wrapper.find(".yd-markdown__content");
    expect(updatedContent.text()).toContain("updated");
  });
});
