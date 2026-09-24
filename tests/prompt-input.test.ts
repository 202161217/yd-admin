/**
 * YdPromptInput 组件测试 — 覆盖文件附件（真实 File 对象）与提交载荷
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdPromptInput from "../src/components/base/prompt-input/prompt-input.vue";

function makeFile(name: string, content = "data", type = "text/plain"): File {
  return new File([content], name, { type });
}

describe("YdPromptInput — submit payload", () => {
  test("emits submit with message and real File objects", async () => {
    const file = makeFile("a.txt");
    const wrapper = mount(YdPromptInput, {
      props: { files: [file], modelValue: "hello" },
    });
    await wrapper.find("textarea").setValue("hello");
    await wrapper.find("button.yd-prompt-input__submit").trigger("click");
    const emitted = wrapper.emitted("submit");
    expect(emitted).toBeTruthy();
    const [message, files] = emitted![0] as [string, File[]];
    expect(message).toBe("hello");
    expect(files).toHaveLength(1);
    expect(files[0]).toBeInstanceOf(File);
    expect(files[0]!.name).toBe("a.txt");
    expect(files[0]!.size).toBe(file.size);
  });

  test("submit clears input and files", async () => {
    const wrapper = mount(YdPromptInput, {
      props: { files: [makeFile("a.txt")], modelValue: "hello" },
    });
    await wrapper.find("textarea").setValue("hello");
    await wrapper.find("button.yd-prompt-input__submit").trigger("click");
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual([""]);
    expect(wrapper.emitted("update:files")!.at(-1)).toEqual([[]]);
  });

  test("submit button disabled when input and files are empty", async () => {
    const wrapper = mount(YdPromptInput, { props: { modelValue: "" } });
    expect(
      (wrapper.find("button.yd-prompt-input__submit").element as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  test("submit is emitted via Enter key", async () => {
    const wrapper = mount(YdPromptInput, { props: { modelValue: "" } });
    await wrapper.find("textarea").setValue("ask");
    await wrapper.find("textarea").trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("submit")).toBeTruthy();
  });

  test("does not submit while streaming", async () => {
    const wrapper = mount(YdPromptInput, {
      props: { modelValue: "ask", streaming: true },
    });
    await wrapper.find("textarea").setValue("ask");
    await wrapper.find("textarea").trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("submit")).toBeFalsy();
  });
});

describe("YdPromptInput — file attachments", () => {
  test("drop adds real File objects and emits update:files", async () => {
    const file = makeFile("pic.png", "x", "image/png");
    const wrapper = mount(YdPromptInput, { props: { allowAttachments: true } });
    await wrapper.trigger("drop", {
      dataTransfer: { files: [file] },
    });
    const emitted = wrapper.emitted("update:files");
    expect(emitted).toBeTruthy();
    const files = emitted!.at(-1)![0] as File[];
    expect(files).toHaveLength(1);
    expect(files[0]).toBeInstanceOf(File);
    expect(files[0]!.type).toBe("image/png");
    // 父组件将 emit 的 files 回传 prop 后，附件预览展示真实文件名
    // R10 后附件胶囊由 YdAttachmentPreview variant="chip" 渲染
    await wrapper.setProps({ files });
    expect(
      wrapper.find(".yd-attachment-preview__chip-name, .yd-prompt-input__attachment-name").text(),
    ).toBe("pic.png");
  });

  test("drop is ignored when attachments are disabled", async () => {
    const wrapper = mount(YdPromptInput, { props: { allowAttachments: false } });
    await wrapper.trigger("drop", {
      dataTransfer: { files: [makeFile("a.txt")] },
    });
    expect(wrapper.emitted("update:files")).toBeFalsy();
  });

  test("drag enter/leave toggles drop hint", async () => {
    const wrapper = mount(YdPromptInput, { props: { allowAttachments: true } });
    expect(wrapper.find(".yd-prompt-input__drop-hint").exists()).toBe(false);
    await wrapper.trigger("dragenter");
    expect(wrapper.find(".yd-prompt-input__drop-hint").exists()).toBe(true);
    await wrapper.trigger("dragleave");
    expect(wrapper.find(".yd-prompt-input__drop-hint").exists()).toBe(false);
  });

  test("remove attachment button emits update:files without it", async () => {
    const file = makeFile("a.txt");
    const wrapper = mount(YdPromptInput, {
      props: { files: [file, makeFile("b.txt")] },
    });
    // R10：移除按钮由 YdAttachmentPreview chip 变体渲染
    const removeButtons = wrapper.findAll(
      ".yd-attachment-preview__chip-remove, .yd-prompt-input__attachment-remove",
    );
    expect(removeButtons).toHaveLength(2);
    await removeButtons[0]!.trigger("click");
    const files = wrapper.emitted("update:files")!.at(-1)![0] as File[];
    expect(files).toHaveLength(1);
    expect(files[0]!.name).toBe("b.txt");
  });

  test("paste with image and no text adds attachment", async () => {
    const file = makeFile("shot.png", "x", "image/png");
    const wrapper = mount(YdPromptInput, { props: { allowAttachments: true } });
    await wrapper.find("textarea").trigger("paste", {
      clipboardData: {
        files: [file],
        getData: () => "",
      },
    });
    const files = wrapper.emitted("update:files")!.at(-1)![0] as File[];
    expect(files).toHaveLength(1);
    expect(files[0]).toBeInstanceOf(File);
  });

  test("paste with text is ignored", async () => {
    const file = makeFile("shot.png", "x", "image/png");
    const wrapper = mount(YdPromptInput, { props: { allowAttachments: true } });
    await wrapper.find("textarea").trigger("paste", {
      clipboardData: {
        files: [file],
        getData: () => "some text",
      },
    });
    expect(wrapper.emitted("update:files")).toBeFalsy();
  });
});

describe("YdPromptInput — commands", () => {
  test("shows command menu for matching slash command", async () => {
    const wrapper = mount(YdPromptInput, {
      props: {
        modelValue: "/trans",
        commands: [{ key: "translate", label: "翻译", description: "翻译文本" }],
      },
    });
    await wrapper.find("textarea").trigger("focus");
    expect(wrapper.find(".yd-prompt-input__commands").exists()).toBe(true);
  });

  test("selecting command emits command and replaces text", async () => {
    const wrapper = mount(YdPromptInput, {
      props: {
        modelValue: "/trans",
        commands: [{ key: "translate", label: "翻译", description: "翻译文本" }],
      },
    });
    await wrapper.find("textarea").trigger("focus");
    await wrapper.find(".yd-prompt-input__command").trigger("click");
    expect(wrapper.emitted("command")).toBeTruthy();
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual(["/translate "]);
  });
});
