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

describe("YdMarkdown", () => {
  let wrapper: ReturnType<typeof mount>;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders preview mode by default", () => {
    wrapper = mount(YdMarkdown);
    expect(wrapper.find(".yd-markdown").exists()).toBe(true);
    expect(wrapper.find("textarea").exists()).toBe(false);
  });

  test("editable shows textarea and toolbar", () => {
    wrapper = mount(YdMarkdown, { props: { editable: true } });
    expect(wrapper.find("textarea").exists()).toBe(true);
    expect(wrapper.find("[role=toolbar]").exists()).toBe(true);
  });

  test("showToolbar false hides toolbar", () => {
    wrapper = mount(YdMarkdown, { props: { editable: true, showToolbar: false } });
    expect(wrapper.find("[role=toolbar]").exists()).toBe(false);
  });

  test("showStats false hides stats bar", () => {
    wrapper = mount(YdMarkdown, { props: { editable: true, showStats: false } });
    expect(wrapper.find(".yd-markdown__stats-bar").exists()).toBe(false);
  });

  test("size prop applies class", () => {
    wrapper = mount(YdMarkdown, { props: { size: "small" } });
    expect(wrapper.find(".yd-markdown").classes()).toContain("yd-markdown--small");
  });

  test("fullscreen prop applies class", () => {
    wrapper = mount(YdMarkdown, { props: { fullscreen: true } });
    expect(wrapper.find(".yd-markdown").classes()).toContain("is-fullscreen");
  });

  test("theme prop applies class", () => {
    wrapper = mount(YdMarkdown, { props: { theme: "dark" } });
    expect(wrapper.find(".yd-markdown").classes()).toContain("yd-markdown--dark");
  });

  test("modelValue renders content in preview", async () => {
    wrapper = mount(YdMarkdown, { props: { modelValue: "# Title" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const content = wrapper.find(".yd-markdown__content");
    expect(content.exists()).toBe(true);
    expect(content.text()).toContain("Title");
  });

  test("exposed getValue returns value", () => {
    wrapper = mount(YdMarkdown, { props: { modelValue: "hello" } });
    expect(wrapper.vm.getValue()).toBe("hello");
  });

  test("exposed setValue updates value", async () => {
    wrapper = mount(YdMarkdown, { props: { editable: true } });
    wrapper.vm.setValue("new text");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["new text"]);
  });

  test("exposed getStats returns stats", () => {
    wrapper = mount(YdMarkdown, { props: { modelValue: "one two three", editable: true } });
    const stats = wrapper.vm.getStats();
    expect(stats.words).toBe(3);
    expect(stats.chars).toBe(13);
  });

  test("exposed toggleFullscreen toggles", async () => {
    wrapper = mount(YdMarkdown);
    wrapper.vm.toggleFullscreen();
    await nextTick();
    expect(wrapper.emitted("update:fullscreen")).toBeTruthy();
    expect(wrapper.emitted("update:fullscreen")![0]).toEqual([true]);
  });

  test("placeholder prop", () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, placeholder: "Type here..." },
    });
    expect(wrapper.find("textarea").attributes("placeholder")).toBe("Type here...");
  });

  test("showToc shows toc", async () => {
    wrapper = mount(YdMarkdown, {
      props: { showToc: true, modelValue: "## First\n## Second" },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    expect(wrapper.find(".yd-markdown__toc").exists()).toBe(true);
  });

  test("insertText inserts text", async () => {
    wrapper = mount(YdMarkdown, { props: { editable: true } });
    await nextTick();
    wrapper.vm.insertText("test");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    const emitted = wrapper.emitted("update:modelValue")!;
    expect(emitted[emitted.length - 1][0]).toContain("test");
  });
});
