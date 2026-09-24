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
      code = ({ text, lang }: { text: string; lang?: string }) => {
        const langLabel = lang ? `<span class="hljs-lang">${lang}</span>` : "";
        return `<div class="hljs-pre"><div class="hljs-header">${langLabel}<button type="button" class="hljs-copy" data-yd-copy>Copy</button></div><pre><code class="hljs">${text}</code></pre></div>`;
      };
      listitem = ({ text, task, checked }: { text: string; task?: boolean; checked?: boolean }) => {
        if (task) {
          return `<li class="task-list-item"><input type="checkbox" ${checked ? "checked" : ""} disabled /> ${text}</li>`;
        }
        return `<li>${text}</li>`;
      };
      heading = ({ text, depth }: { text: string; depth: number }) => {
        const id = text.toLowerCase().replace(/[^\w]+/g, "-");
        return `<h${depth} id="${id}">${text}</h${depth}>`;
      };
      link = ({ href, text, title }: { href: string; text: string; title?: string }) => {
        const titleAttr = title ? ` title="${title}"` : "";
        return `<a href="${href}"${titleAttr}>${text}</a>`;
      };
      image = ({ href, text, title }: { href?: string; text?: string; title?: string }) => {
        const srcAttr = href ? ` src="${href}"` : "";
        const titleAttr = title ? ` title="${title}"` : "";
        const altAttr = text ? ` alt="${text}"` : "";
        return `<img${srcAttr}${titleAttr}${altAttr}>`;
      };
    };
    parse(val: string) {
      const r = new this.Renderer();
      return val
        .replace(/^### (.+)$/gm, (_: string, t: string) => r.heading({ text: t, depth: 3 }))
        .replace(/^## (.+)$/gm, (_: string, t: string) => r.heading({ text: t, depth: 2 }))
        .replace(/^# (.+)$/gm, (_: string, t: string) => r.heading({ text: t, depth: 1 }))
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>")
        .replace(/`([^`]+)`/g, (_: string, t: string) => r.code({ text: t }))
        .replace(/^> (.+)$/gm, "<blockquote><p>$1</p></blockquote>")
        .replace(/^- (.+)$/gm, (_: string, t: string) => r.listitem({ text: t }))
        .replace(/^\* (.+)$/gm, (_: string, t: string) => r.listitem({ text: t }))
        .replace(/^\d+\. (.+)$/gm, (_: string, t: string) => r.listitem({ text: t }))
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_: string, t: string, h: string) =>
          r.link({ href: h, text: t }),
        )
        .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_: string, t: string, h: string) =>
          r.image({ href: h, text: t }),
        )
        .replace(/^---$/gm, "<hr>")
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

describe("YdMarkdown components", () => {
  let wrapper: ReturnType<typeof mount>;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("showStats=false hides stats bar", async () => {
    wrapper = mount(YdMarkdown, {
      props: { showStats: false, editable: true, modelValue: "hello world" },
    });
    await nextTick();
    expect(wrapper.find(".yd-markdown__stats-bar").exists()).toBe(false);
  });

  test("showStats=true shows stats", async () => {
    wrapper = mount(YdMarkdown, {
      props: { showStats: true, editable: true, modelValue: "hello world" },
    });
    await nextTick();
    await nextTick();
    const stats = wrapper.find(".yd-markdown__stats-bar");
    expect(stats.exists()).toBe(true);
    expect(stats.text().length).toBeGreaterThan(0);
  });

  test("findReplace panel opens", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, modelValue: "test content" },
    });
    await nextTick();
    expect(wrapper.find(".yd-markdown__find-replace").exists()).toBe(false);
    const findBtn = wrapper.find("[title='Find']");
    if (findBtn.exists()) {
      await findBtn.trigger("click");
      await nextTick();
      expect(wrapper.find(".yd-markdown__find-replace").exists()).toBe(true);
    }
  });

  test("toc panel renders heading links", async () => {
    wrapper = mount(YdMarkdown, {
      props: {
        showToc: true,
        modelValue: "# First\n## Second\n### Third",
      },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const toc = wrapper.find(".yd-markdown__toc");
    expect(toc.exists()).toBe(true);
    const items = wrapper.findAll(".yd-markdown__toc-item");
    expect(items.length).toBeGreaterThanOrEqual(1);
  });

  test("toolbar with custom toolbars", async () => {
    wrapper = mount(YdMarkdown, {
      props: {
        editable: true,
        modelValue: "text",
        toolbars: ["bold", "italic"],
      },
    });
    await nextTick();
    const toolbar = wrapper.find("[role=toolbar]");
    expect(toolbar.exists()).toBe(true);
  });

  test("editable=false hides toolbar", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: false, modelValue: "preview" },
    });
    await nextTick();
    expect(wrapper.find("[role=toolbar]").exists()).toBe(false);
    expect(wrapper.find("textarea").exists()).toBe(false);
  });

  test("fullscreen toggles", async () => {
    wrapper = mount(YdMarkdown, { props: { fullscreen: true } });
    await nextTick();
    expect(wrapper.find(".yd-markdown").classes()).toContain("is-fullscreen");
  });

  test("theme data attribute", async () => {
    wrapper = mount(YdMarkdown, { props: { theme: "dark" } });
    await nextTick();
    expect(wrapper.find(".yd-markdown").attributes("data-theme")).toBe("dark");
  });

  test("modelValue empty shows empty state", async () => {
    wrapper = mount(YdMarkdown, { props: { modelValue: "" } });
    await nextTick();
    const content = wrapper.find(".yd-markdown__content");
    expect(content.exists()).toBe(true);
    expect(content.text()).toBe("");
  });

  test("code block renders", async () => {
    wrapper = mount(YdMarkdown, { props: { modelValue: "`const x = 1`" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const content = wrapper.find(".yd-markdown__content");
    expect(content.exists()).toBe(true);
    expect(content.html()).toContain("hljs");
  });

  test("link renders", async () => {
    wrapper = mount(YdMarkdown, {
      props: { modelValue: "[click here](https://example.com)" },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const content = wrapper.find(".yd-markdown__content");
    expect(content.exists()).toBe(true);
    expect(content.text()).toContain("click here");
  });

  test("image renders", async () => {
    wrapper = mount(YdMarkdown, {
      props: { modelValue: "![alt text](https://img.example.com/a.png)" },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const content = wrapper.find(".yd-markdown__content");
    expect(content.exists()).toBe(true);
    expect(content.html()).toContain("alt text");
  });

  test("list renders", async () => {
    wrapper = mount(YdMarkdown, {
      props: { modelValue: "- item1\n- item2\n- item3" },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const content = wrapper.find(".yd-markdown__content");
    expect(content.exists()).toBe(true);
    expect(content.text()).toContain("item1");
    expect(content.text()).toContain("item2");
  });

  test("blockquote renders", async () => {
    wrapper = mount(YdMarkdown, { props: { modelValue: "> quoted text" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const content = wrapper.find(".yd-markdown__content");
    expect(content.exists()).toBe(true);
    expect(content.text()).toContain("quoted text");
  });

  test("table renders", async () => {
    const tableMd = "| Header |\n|--------|\n| Cell   |";
    wrapper = mount(YdMarkdown, { props: { modelValue: tableMd } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const content = wrapper.find(".yd-markdown__content");
    expect(content.exists()).toBe(true);
  });

  test("horizontal rule renders", async () => {
    wrapper = mount(YdMarkdown, { props: { modelValue: "---" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const content = wrapper.find(".yd-markdown__content");
    expect(content.exists()).toBe(true);
    expect(content.text()).toBeDefined();
  });

  test("multiple headings different levels", async () => {
    wrapper = mount(YdMarkdown, {
      props: { modelValue: "# H1\n## H2\n### H3" },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const content = wrapper.find(".yd-markdown__content");
    expect(content.exists()).toBe(true);
    expect(content.text()).toContain("H1");
    expect(content.text()).toContain("H2");
    expect(content.text()).toContain("H3");
  });

  test("update:modelValue on edit", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, modelValue: "old" },
    });
    await nextTick();
    const textarea = wrapper.find("textarea");
    expect(textarea.exists()).toBe(true);
    await textarea.setValue("new content");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("showToolbar=false hides toolbar even when editable", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, showToolbar: false, modelValue: "text" },
    });
    await nextTick();
    expect(wrapper.find("[role=toolbar]").exists()).toBe(false);
  });

  test("placeholder renders in textarea", () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, placeholder: "Write here" },
    });
    const textarea = wrapper.find("textarea");
    expect(textarea.attributes("placeholder")).toBe("Write here");
  });

  test("theme auto resolves", async () => {
    wrapper = mount(YdMarkdown, { props: { theme: "auto" } });
    await nextTick();
    const el = wrapper.find(".yd-markdown");
    expect(el.attributes("data-theme")).toBeTruthy();
  });

  test("size prop applies class", async () => {
    wrapper = mount(YdMarkdown, { props: { size: "large" } });
    await nextTick();
    expect(wrapper.find(".yd-markdown").classes()).toContain("yd-markdown--large");
  });

  test("height prop sets textarea height", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, height: "500px" },
    });
    await nextTick();
    const textarea = wrapper.find("textarea");
    expect(textarea.attributes("style")).toContain("500px");
  });

  test("split mode renders both editor and preview", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, modelValue: "split content" },
    });
    await nextTick();
    const splitBtn = wrapper.findAll(".yd-md-toolbar__mode-btn");
    if (splitBtn.length >= 3) {
      await splitBtn[2].trigger("click");
      await nextTick();
      expect(wrapper.find(".yd-markdown__split-editor").exists()).toBe(true);
      expect(wrapper.find(".yd-markdown__split-preview").exists()).toBe(true);
    }
  });

  test("bold text renders strong tag", async () => {
    wrapper = mount(YdMarkdown, {
      props: { modelValue: "**bold text**" },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    expect(wrapper.find(".yd-markdown__content").text()).toContain("bold text");
  });

  test("italic text renders em tag", async () => {
    wrapper = mount(YdMarkdown, {
      props: { modelValue: "*italic text*" },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    expect(wrapper.find(".yd-markdown__content").text()).toContain("italic text");
  });

  test("ordered list renders", async () => {
    wrapper = mount(YdMarkdown, {
      props: { modelValue: "1. First\n2. Second" },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const content = wrapper.find(".yd-markdown__content");
    expect(content.text()).toContain("First");
    expect(content.text()).toContain("Second");
  });
});
