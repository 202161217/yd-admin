import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { nextTick, ref } from "vue";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";

// ⚠️ SecureStorage 的加解密往返用例必须先备好盐值。
// `src/utils/crypto.ts` 的 `getCryptoSalt()` 在 `VITE_CRYPTO_SALT` 未配置时直接抛错，
// 而 `setItem` 会静默吞掉该异常（只 warn）——表现为「写入成功但读回 null、零报错」。
// 此前靠根目录 `.env` 提供，但 `.env` 被 gitignore，CI 上必然失败；显式 stub 使测试自包含。
vi.stubEnv("VITE_CRYPTO_SALT", "vitest-crypto-salt");
vi.stubEnv("VITE_STORAGE_KEY", "vitest-storage-key");
vi.stubEnv("VITE_SESSION_STORAGE_KEY", "vitest-session-storage-key");

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

// ─── 1. Resolver ──────────────────────────────────────────────────────────────

describe("YdAdminResolver", () => {
  test("returns component data for Yd-prefixed names", async () => {
    const { YdAdminResolver } = await import("../src/resolver/index");
    const resolver = YdAdminResolver();
    const result = resolver("YdButton");
    expect(result).toBeDefined();
    expect(result!.importName).toBe("YdButton");
    expect(result!.from).toBe("yd-admin");
    // 按需样式（2026-11-02 CSS 拆分）：令牌 + 该组件的样式闭包，不再挂全量 style.css。
    // 详见 tests/resolver-style-map.test.ts。
    expect(result!.sideEffects).toContain("yd-admin/tokens.css");
    expect(result!.sideEffects).toContain("yd-admin/styles/button.css");
    expect(result!.sideEffects).not.toContain("yd-admin/style.css");
  });

  test("returns component data for global components", async () => {
    const { YdAdminResolver } = await import("../src/resolver/index");
    const resolver = YdAdminResolver();
    const result = resolver("Message");
    expect(result).toBeDefined();
    expect(result!.importName).toBe("Message");
    expect(result!.from).toBe("yd-admin");
  });

  test("filters non-Yd components", async () => {
    const { YdAdminResolver } = await import("../src/resolver/index");
    const resolver = YdAdminResolver();
    const result = resolver("Button");
    expect(result).toBeUndefined();
  });

  test("returns undefined for unknown global components", async () => {
    const { YdAdminResolver } = await import("../src/resolver/index");
    const resolver = YdAdminResolver();
    const result = resolver("SomeRandom");
    expect(result).toBeUndefined();
  });
});

// ─── 2. Plugin ────────────────────────────────────────────────────────────────

describe("YdAdmin plugin", () => {
  function createMockApp() {
    return {
      component: vi.fn(),
      provide: vi.fn(),
      use: vi.fn(),
      config: {
        globalProperties: {} as Record<string, unknown>,
      },
    };
  }

  // import("../src/plugin") 会拉起全部 130 个组件（transform 约 19s），
  // 该开销由本文件首个用例承担；单跑实测 20.6s，原 30000ms 上限在全量并发下
  // 只剩约 9s 余量会被 CPU 争用顶破（与 demo-apps / branch-push-11 同类装载抖动），
  // 放宽到 60s。
  test("install registers all components", async () => {
    const YdAdmin = (await import("../src/plugin")).default;
    const app = createMockApp();
    YdAdmin.install(app as any);
    expect(app.component).toHaveBeenCalled();
    const registeredNames = app.component.mock.calls.map((c: unknown[]) => c[0]);
    expect(registeredNames).toContain("YdButton");
    expect(registeredNames).toContain("YdInput");
    expect(registeredNames).toContain("YdModal");
  }, 60000);

  // 模块已被上一用例缓存，但 install() 仍要逐个 app.component() 注册 130 个组件，
  // 全量并发下会顶破默认超时，显式放宽。
  test("install with globalOptions", async () => {
    const YdAdmin = (await import("../src/plugin")).default;
    const app = createMockApp();
    YdAdmin.install(app as any, { size: "small", locale: "en-US" });
    expect(app.provide).toHaveBeenCalled();
    expect(app.config.globalProperties.$message).toBeDefined();
    expect(app.config.globalProperties.$modal).toBeDefined();
  }, 30000);

  test("install skips re-install by overwriting (no guard)", async () => {
    const YdAdmin = (await import("../src/plugin")).default;
    const app = createMockApp();
    YdAdmin.install(app as any);
    const firstCallCount = app.component.mock.calls.length;
    YdAdmin.install(app as any);
    expect(app.component.mock.calls.length).toBeGreaterThanOrEqual(firstCallCount);
    // 连续两次全量注册，同上显式放宽
  }, 30000);
});

// ─── 3. Message ───────────────────────────────────────────────────────────────

describe("ydMessage", () => {
  test("shows message", async () => {
    const { Message } = await import("../src/components/feedback/message/index");
    const result = Message.info({ content: "hi" });
    expect(result).toBeDefined();
    expect(result.id).toMatch(/^yd-message-/);
    expect(document.body.querySelector("#" + result.id)).not.toBeNull();
    Message.destroy();
  });

  test("success type", async () => {
    const { Message } = await import("../src/components/feedback/message/index");
    const result = Message.success({ content: "ok" });
    expect(result.id).toMatch(/^yd-message-/);
    Message.destroy();
  });

  test("warning type", async () => {
    const { Message } = await import("../src/components/feedback/message/index");
    const result = Message.warning({ content: "careful" });
    expect(result.id).toMatch(/^yd-message-/);
    Message.destroy();
  });

  test("error type", async () => {
    const { Message } = await import("../src/components/feedback/message/index");
    const result = Message.error({ content: "fail" });
    expect(result.id).toMatch(/^yd-message-/);
    Message.destroy();
  });

  test("with duration", async () => {
    const { Message } = await import("../src/components/feedback/message/index");
    const result = Message.info({ content: "short", duration: 100 });
    expect(result.id).toMatch(/^yd-message-/);
    Message.destroy();
  });

  test("accepts string content", async () => {
    const { Message } = await import("../src/components/feedback/message/index");
    const result = Message.info("hello string");
    expect(result.id).toMatch(/^yd-message-/);
    Message.destroy();
  });

  test("config sets global options", async () => {
    const { Message } = await import("../src/components/feedback/message/index");
    Message.config({ top: 50, duration: 200 });
    const result = Message.info({ content: "configured" });
    expect(result.id).toMatch(/^yd-message-/);
    Message.destroy();
  });

  test("destroy clears all messages", async () => {
    const { Message } = await import("../src/components/feedback/message/index");
    Message.info({ content: "a" });
    Message.info({ content: "b" });
    Message.destroy();
    expect(document.body.querySelectorAll("[id^=yd-message-]").length).toBe(0);
  });
});

// ─── 4. Notification ──────────────────────────────────────────────────────────

describe("ydNotification", () => {
  test("shows notification", async () => {
    const { Notification } = await import("../src/components/feedback/notification/index");
    const result = Notification.info({ title: "Title", message: "Content" });
    expect(result).toBeDefined();
    expect(result.id).toMatch(/^yd-notification-/);
    Notification.closeAll();
  });

  test("with type", async () => {
    const { Notification } = await import("../src/components/feedback/notification/index");
    const result = Notification.success({ title: "OK", message: "Done" });
    expect(result.id).toMatch(/^yd-notification-/);
    Notification.closeAll();
  });

  test("with duration", async () => {
    const { Notification } = await import("../src/components/feedback/notification/index");
    const result = Notification.info({ title: "T", message: "M", duration: 100 });
    expect(result.id).toMatch(/^yd-notification-/);
    Notification.closeAll();
  });

  test("close by id", async () => {
    const { Notification } = await import("../src/components/feedback/notification/index");
    const result = Notification.info({ title: "T", message: "M" });
    Notification.close(result.id);
  });

  test("closeAll clears all", async () => {
    const { Notification } = await import("../src/components/feedback/notification/index");
    Notification.info({ title: "A", message: "1" });
    Notification.info({ title: "B", message: "2" });
    Notification.closeAll();
  });

  test("accepts string message", async () => {
    const { Notification } = await import("../src/components/feedback/notification/index");
    const result = Notification.info("just a message");
    expect(result.id).toMatch(/^yd-notification-/);
    Notification.closeAll();
  });
});

// ─── 4b. Notice (view-ui-plus compat) ────────────────────────────────────────

describe("Notice (view-ui-plus compat)", () => {
  test("Notice.info works", async () => {
    const { Notice } = await import("../src/components/feedback/notification/index");
    const result = Notice.info({ title: "T", message: "M" });
    expect(result.id).toMatch(/^yd-notification-/);
    Notice.destroy();
  });

  test("Notice.destroy clears all", async () => {
    const { Notice } = await import("../src/components/feedback/notification/index");
    Notice.info({ title: "A", message: "1" });
    Notice.destroy();
  });
});

// ─── 5. Modal factory ────────────────────────────────────────────────────────

describe("Modal factory", () => {
  afterEach(async () => {
    const { Modal } = await import("../src/components/feedback/modal/modal-factory");
    Modal.destroy();
  });

  test("Modal.info opens", async () => {
    const { Modal } = await import("../src/components/feedback/modal/modal-factory");
    Modal.info({ title: "Info", content: "Details" });
    expect(document.body.querySelector("[id^=yd-modal-]")).not.toBeNull();
  });

  test("Modal.success opens", async () => {
    const { Modal } = await import("../src/components/feedback/modal/modal-factory");
    Modal.success({ title: "Success", content: "Done" });
    expect(document.body.querySelector("[id^=yd-modal-]")).not.toBeNull();
  });

  test("Modal.warning opens", async () => {
    const { Modal } = await import("../src/components/feedback/modal/modal-factory");
    Modal.warning({ title: "Warning", content: "Careful" });
    expect(document.body.querySelector("[id^=yd-modal-]")).not.toBeNull();
  });

  test("Modal.error opens", async () => {
    const { Modal } = await import("../src/components/feedback/modal/modal-factory");
    Modal.error({ title: "Error", content: "Failed" });
    expect(document.body.querySelector("[id^=yd-modal-]")).not.toBeNull();
  });

  test("Modal.confirm opens", async () => {
    const { Modal } = await import("../src/components/feedback/modal/modal-factory");
    Modal.confirm({ title: "Confirm", content: "Are you sure?" });
    expect(document.body.querySelector("[id^=yd-modal-]")).not.toBeNull();
  });

  test("Modal.config sets global options", async () => {
    const { Modal } = await import("../src/components/feedback/modal/modal-factory");
    Modal.config({ okText: "Yes", cancelText: "No" });
    Modal.info({ title: "Config" });
    expect(document.body.querySelector("[id^=yd-modal-]")).not.toBeNull();
  });

  test("Modal.destroy clears all", async () => {
    const { Modal } = await import("../src/components/feedback/modal/modal-factory");
    Modal.info({ title: "A" });
    Modal.info({ title: "B" });
    Modal.destroy();
    expect(document.body.querySelectorAll("[id^=yd-modal-]").length).toBe(0);
  });

  test("Modal with onOk callback", async () => {
    const { Modal } = await import("../src/components/feedback/modal/modal-factory");
    const onOk = vi.fn();
    Modal.confirm({ title: "C", content: "OK?", onOk });
    expect(document.body.querySelector("[id^=yd-modal-]")).not.toBeNull();
  });
});

// ─── 6. useMenuMasonry ────────────────────────────────────────────────────────

describe("useMenuMasonry", () => {
  test("initializes with items ref", async () => {
    const { useMenuMasonry } = await import("../src/composables/use-menu-masonry");
    const container = document.createElement("div");
    document.body.appendChild(container);
    const containerRef = ref<HTMLElement | null>(container);
    const itemCount = ref(0);

    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h("div");
        },
      }),
    );

    const { positions, containerHeight } = useMenuMasonry({
      containerRef,
      columnCount: 4,
      columnGap: 16,
      rowGap: 16,
      itemCount,
    });

    expect(positions.value).toEqual([]);
    expect(containerHeight.value).toBe(0);

    wrapper.unmount();
  });

  test("recalculate is callable", async () => {
    const { useMenuMasonry } = await import("../src/composables/use-menu-masonry");
    const container = document.createElement("div");
    document.body.appendChild(container);
    const containerRef = ref<HTMLElement | null>(container);
    const itemCount = ref(0);

    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h("div");
        },
      }),
    );

    const { recalculate } = useMenuMasonry({ containerRef, itemCount });
    recalculate();
    await nextTick();

    wrapper.unmount();
  });

  test("accepts Ref<number> columnCount", async () => {
    const { useMenuMasonry } = await import("../src/composables/use-menu-masonry");
    const container = document.createElement("div");
    document.body.appendChild(container);
    const containerRef = ref<HTMLElement | null>(container);
    const itemCount = ref(0);
    const columnCount = ref(3);

    const wrapper = mount(
      defineComponent({
        setup() {
          return () => h("div");
        },
      }),
    );

    const { positions } = useMenuMasonry({ containerRef, columnCount, itemCount });
    expect(positions.value).toEqual([]);

    wrapper.unmount();
  });
});

// ─── 7. useWatermark ──────────────────────────────────────────────────────────

describe("useWatermark", () => {
  test("initializes and creates watermark element", async () => {
    const { createWatermark } = await import("../src/composables/use-watermark");
    const container = document.createElement("div");
    document.body.appendChild(container);

    const wm = createWatermark(container, { content: "Test Watermark" });
    expect(wm).toBeDefined();
    expect(typeof wm.update).toBe("function");
    expect(typeof wm.remove).toBe("function");
    expect(typeof wm.cleanup).toBe("function");

    const el = container.querySelector(".yd-watermark-global");
    expect(el).not.toBeNull();

    wm.cleanup();
  });

  test("update recreates watermark", async () => {
    const { createWatermark } = await import("../src/composables/use-watermark");
    const container = document.createElement("div");
    document.body.appendChild(container);

    const wm = createWatermark(container, { content: "v1" });
    wm.update();
    await nextTick();
    const el = container.querySelector(".yd-watermark-global");
    expect(el).not.toBeNull();

    wm.cleanup();
  });

  test("remove destroys watermark", async () => {
    const { createWatermark } = await import("../src/composables/use-watermark");
    const container = document.createElement("div");
    document.body.appendChild(container);

    const wm = createWatermark(container, { content: "gone" });
    wm.remove();
    const el = container.querySelector(".yd-watermark-global");
    expect(el).toBeNull();
  });

  test("cleanup unsubscribes and removes", async () => {
    const { createWatermark } = await import("../src/composables/use-watermark");
    const container = document.createElement("div");
    document.body.appendChild(container);

    const wm = createWatermark(container, { content: "cleanup" });
    wm.cleanup();
    const el = container.querySelector(".yd-watermark-global");
    expect(el).toBeNull();
  });

  test("removeWatermark utility works", async () => {
    const { createWatermark, removeWatermark } = await import("../src/composables/use-watermark");
    const container = document.createElement("div");
    document.body.appendChild(container);

    createWatermark(container, { content: "util" });
    removeWatermark(container);
    const el = container.querySelector(".yd-watermark-global");
    expect(el).toBeNull();
  });

  test("with single mode", async () => {
    const { createWatermark } = await import("../src/composables/use-watermark");
    const container = document.createElement("div");
    container.style.width = "200px";
    container.style.height = "200px";
    document.body.appendChild(container);

    const wm = createWatermark(container, { content: "single", mode: "single" });
    const el = container.querySelector(".yd-watermark-global");
    expect(el).not.toBeNull();

    wm.cleanup();
  });

  test("container not found returns noop", async () => {
    const { createWatermark } = await import("../src/composables/use-watermark");
    const wm = createWatermark("#nonexistent", { content: "none" });
    expect(typeof wm.update).toBe("function");
    expect(typeof wm.remove).toBe("function");
  });
});

// ─── 8. SecureStorage ─────────────────────────────────────────────────────────

describe("SecureStorage", () => {
  test("createSecureStorage creates instance", async () => {
    const { createSecureStorage } = await import("../src/utils/secure-storage/storage");
    const storage = createSecureStorage("local", "test-key-123");
    expect(storage).toBeDefined();
    expect(storage.type).toBe("local");
  });

  test("setItem and getItem round-trip", async () => {
    const { createSecureStorage } = await import("../src/utils/secure-storage/storage");
    const storage = createSecureStorage("local", "roundtrip-key");
    await storage.setItem("test-rw", { value: 42 });
    const result = await storage.getItem<{ value: number }>("test-rw");
    expect(result).toEqual({ value: 42 });
    storage.removeItem("test-rw");
  });

  test("removeItem deletes key", async () => {
    const { createSecureStorage } = await import("../src/utils/secure-storage/storage");
    const storage = createSecureStorage("local", "remove-key");
    await storage.setItem("test-del", "to-delete");
    storage.removeItem("test-del");
    const result = await storage.getItem("test-del");
    expect(result).toBeNull();
  });

  test("clear removes all items", async () => {
    const { createSecureStorage } = await import("../src/utils/secure-storage/storage");
    const storage = createSecureStorage("local", "clear-key");
    await storage.setItem("c1", "a");
    await storage.setItem("c2", "b");
    storage.clear();
    expect(await storage.getItem("c1")).toBeNull();
    expect(await storage.getItem("c2")).toBeNull();
  });

  test("getItem returns null for missing key", async () => {
    const { createSecureStorage } = await import("../src/utils/secure-storage/storage");
    const storage = createSecureStorage("local", "missing-key");
    const result = await storage.getItem("nonexistent-key");
    expect(result).toBeNull();
  });

  test("with expiration", async () => {
    const { createSecureStorage } = await import("../src/utils/secure-storage/storage");
    const storage = createSecureStorage("local", "expire-key");
    await storage.setItem("exp", "data", { expiresIn: 1 });
    const result = await storage.getItem("exp");
    expect(result).toBe("data");
    storage.removeItem("exp");
  });

  test("session type creates instance", async () => {
    const { createSecureStorage } = await import("../src/utils/secure-storage/storage");
    const storage = createSecureStorage("session", "session-key");
    expect(storage).toBeDefined();
    expect(storage.type).toBe("session");
  });
});

// ─── 9. useClipboard ──────────────────────────────────────────────────────────

describe("useClipboard", () => {
  test("copy and paste nodes", async () => {
    const { useClipboard } =
      await import("../src/components/data-display/flow-chart/use-clipboard");
    const nodes = ref([
      { id: "n1", label: "Node 1", x: 0, y: 0 },
      { id: "n2", label: "Node 2", x: 100, y: 100 },
    ]);
    const connections = ref([{ id: "c1", from: "n1", to: "n2" }]);

    const { copy, paste, hasContent, state } = useClipboard(nodes, connections);
    expect(hasContent.value).toBe(false);

    copy(["n1"]);
    expect(hasContent.value).toBe(true);
    expect(state.value.nodes.length).toBe(1);
    expect(state.value.connections.length).toBe(0);

    const newIds = paste();
    expect(newIds.length).toBe(1);
    expect(nodes.value.length).toBe(3);
  });

  test("cut removes nodes", async () => {
    const { useClipboard } =
      await import("../src/components/data-display/flow-chart/use-clipboard");
    const nodes = ref([
      { id: "n1", label: "A", x: 0, y: 0 },
      { id: "n2", label: "B", x: 50, y: 50 },
    ]);
    const connections = ref([{ id: "c1", from: "n1", to: "n2" }]);

    const { cut } = useClipboard(nodes, connections);
    cut(["n1"]);
    expect(nodes.value.length).toBe(1);
    expect(nodes.value[0]!.id).toBe("n2");
    expect(connections.value.length).toBe(0);
  });

  test("clear empties clipboard", async () => {
    const { useClipboard } =
      await import("../src/components/data-display/flow-chart/use-clipboard");
    const nodes = ref([{ id: "n1", label: "X", x: 0, y: 0 }]);
    const connections = ref([]);

    const { copy, clear, hasContent } = useClipboard(nodes, connections);
    copy(["n1"]);
    expect(hasContent.value).toBe(true);
    clear();
    expect(hasContent.value).toBe(false);
  });

  test("copy with connections", async () => {
    const { useClipboard } =
      await import("../src/components/data-display/flow-chart/use-clipboard");
    const nodes = ref([
      { id: "n1", label: "A", x: 0, y: 0 },
      { id: "n2", label: "B", x: 50, y: 50 },
    ]);
    const connections = ref([{ id: "c1", from: "n1", to: "n2" }]);

    const { copy, state } = useClipboard(nodes, connections);
    copy(["n1", "n2"]);
    expect(state.value.connections.length).toBe(1);
  });

  test("copy with copyConnections=false", async () => {
    const { useClipboard } =
      await import("../src/components/data-display/flow-chart/use-clipboard");
    const nodes = ref([
      { id: "n1", label: "A", x: 0, y: 0 },
      { id: "n2", label: "B", x: 50, y: 50 },
    ]);
    const connections = ref([{ id: "c1", from: "n1", to: "n2" }]);

    const { copy, state } = useClipboard(nodes, connections, { copyConnections: false });
    copy(["n1", "n2"]);
    expect(state.value.connections.length).toBe(0);
  });

  test("paste on empty clipboard returns empty", async () => {
    const { useClipboard } =
      await import("../src/components/data-display/flow-chart/use-clipboard");
    const nodes = ref([]);
    const connections = ref([]);

    const { paste } = useClipboard(nodes, connections);
    const result = paste();
    expect(result).toEqual([]);
  });

  test("copy with empty ids does nothing", async () => {
    const { useClipboard } =
      await import("../src/components/data-display/flow-chart/use-clipboard");
    const nodes = ref([{ id: "n1", label: "A", x: 0, y: 0 }]);
    const connections = ref([]);

    const { copy, hasContent } = useClipboard(nodes, connections);
    copy([]);
    expect(hasContent.value).toBe(false);
  });

  test("respects maxItems option", async () => {
    const { useClipboard } =
      await import("../src/components/data-display/flow-chart/use-clipboard");
    const nodes = ref([
      { id: "n1", label: "A", x: 0, y: 0 },
      { id: "n2", label: "B", x: 10, y: 10 },
      { id: "n3", label: "C", x: 20, y: 20 },
    ]);
    const connections = ref([]);

    const { copy, state } = useClipboard(nodes, connections, { maxItems: 2 });
    copy(["n1", "n2", "n3"]);
    expect(state.value.nodes.length).toBe(2);
  });
});

// ─── 10. useFormSchema ────────────────────────────────────────────────────────

describe("useFormSchema", () => {
  test("initializes with form ref", async () => {
    const { useFormSchema } = await import("../src/components/form/useFormSchema");
    const schema = [
      { name: "username", label: "Username", defaultValue: "admin" },
      { name: "email", label: "Email", defaultValue: "" },
    ];
    const { modelValue, schema: outSchema, actions } = useFormSchema(schema);
    expect(modelValue.username).toBe("admin");
    expect(modelValue.email).toBe("");
    expect(outSchema.value.length).toBe(2);
    expect(typeof actions.getValues).toBe("function");
  });

  test("validate passes with valid data", async () => {
    const { useFormSchema } = await import("../src/components/form/useFormSchema");
    const schema = [
      {
        name: "name",
        label: "Name",
        rules: [{ required: true, message: "Required" }],
      },
    ];
    const { actions } = useFormSchema(schema, { name: "John" });
    const result = await actions.validate();
    expect(result.valid).toBe(true);
    expect(result.errors.length).toBe(0);
  });

  test("validate fails with missing required field", async () => {
    const { useFormSchema } = await import("../src/components/form/useFormSchema");
    const schema = [
      {
        name: "name",
        label: "Name",
        rules: [{ required: true, message: "Name is required" }],
      },
    ];
    const { actions } = useFormSchema(schema, { name: "" });
    const result = await actions.validate();
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBe(1);
    expect(result.errors[0]!.field).toBe("name");
  });

  test("setFieldValue updates model", async () => {
    const { useFormSchema } = await import("../src/components/form/useFormSchema");
    const schema = [{ name: "x", defaultValue: 1 }];
    const { modelValue, actions } = useFormSchema(schema);
    actions.setFieldValue("x", 99);
    expect(modelValue.x).toBe(99);
  });

  test("getValues returns current values", async () => {
    const { useFormSchema } = await import("../src/components/form/useFormSchema");
    const schema = [{ name: "a", defaultValue: 10 }];
    const { actions } = useFormSchema(schema);
    const vals = actions.getValues();
    expect(vals.a).toBe(10);
  });

  test("resetFields restores defaults", async () => {
    const { useFormSchema } = await import("../src/components/form/useFormSchema");
    const schema = [{ name: "x", defaultValue: 5 }];
    const { modelValue, actions } = useFormSchema(schema);
    actions.setFieldValue("x", 100);
    actions.resetFields();
    expect(modelValue.x).toBe(5);
  });

  test("submit returns values when valid", async () => {
    const { useFormSchema } = await import("../src/components/form/useFormSchema");
    const schema = [
      {
        name: "email",
        rules: [{ required: true }],
      },
    ];
    const { actions } = useFormSchema(schema, { email: "test@example.com" });
    const result = await actions.submit();
    expect(result.email).toBe("test@example.com");
  });

  test("submit returns errors when invalid", async () => {
    const { useFormSchema } = await import("../src/components/form/useFormSchema");
    const schema = [
      {
        name: "email",
        rules: [{ required: true }],
      },
    ];
    const { actions } = useFormSchema(schema, { email: "" });
    const result = await actions.submit();
    expect(result.valid).toBe(false);
  });

  test("schema with conditional fields", async () => {
    const { useFormSchema } = await import("../src/components/form/useFormSchema");
    const schema = [
      { name: "type", defaultValue: "a" },
      { name: "detail", if: "type === 'a'" },
    ];
    const { schema: outSchema } = useFormSchema(schema);
    expect(outSchema.value.length).toBe(2);
  });
});

// ─── 11. useMenuRenderer ──────────────────────────────────────────────────────

describe("useMenuRenderer", () => {
  test("useRenderIcon renders string icon", async () => {
    const { useRenderIcon } = await import("../src/components/navigation/menu/use-menu-renderer");
    const { renderIcon } = useRenderIcon();
    const fn = renderIcon("home");
    expect(typeof fn).toBe("function");
    const vnode = fn();
    expect(vnode).toBe("home");
  });

  test("useRenderIcon returns null for no icon without item", async () => {
    const { useRenderIcon } = await import("../src/components/navigation/menu/use-menu-renderer");
    const { renderIcon } = useRenderIcon();
    const result = renderIcon(undefined);
    expect(result).toBeNull();
  });

  test("useRenderIcon generates initial icon when no icon but item provided", async () => {
    const { useRenderIcon } = await import("../src/components/navigation/menu/use-menu-renderer");
    const { renderIcon } = useRenderIcon();
    const fn = renderIcon(undefined, { label: "Dashboard", key: "d" });
    expect(typeof fn).toBe("function");
    const vnode = fn();
    expect(vnode).toBeDefined();
  });

  test("useRenderIcon with URL icon", async () => {
    const { useRenderIcon } = await import("../src/components/navigation/menu/use-menu-renderer");
    const { renderIcon } = useRenderIcon();
    const fn = renderIcon("https://example.com/icon.png");
    expect(typeof fn).toBe("function");
    const vnode = fn();
    expect(vnode).toBeDefined();
  });

  test("useRenderIcon with object icon returns null when component not found", async () => {
    const { useRenderIcon } = await import("../src/components/navigation/menu/use-menu-renderer");
    const { renderIcon } = useRenderIcon();
    const result = renderIcon({ component: "NonExistent" });
    expect(result).toBeNull();
  });

  test("isUrl utility works for URLs", async () => {
    const { isUrl } = await import("../src/utils/icons");
    expect(isUrl("https://example.com/img.png")).toBe(true);
    expect(isUrl("http://example.com/img.png")).toBe(true);
    expect(isUrl("/assets/icon.png")).toBe(true);
    expect(isUrl("relative/path.png")).toBe(false);
    expect(isUrl("")).toBe(false);
  });

  test("resolveGlobalComponent finds global properties", async () => {
    const { resolveGlobalComponent } = await import("../src/utils/icons");
    const fakeComponent = { name: "MyComp" };
    const ctx = {
      app: {
        config: {
          globalProperties: { MyComp: fakeComponent },
        },
      },
    };
    expect(resolveGlobalComponent(ctx, "MyComp")).toBe(fakeComponent);
  });

  test("resolveGlobalComponent returns null for missing", async () => {
    const { resolveGlobalComponent } = await import("../src/utils/icons");
    expect(resolveGlobalComponent(null, "X")).toBeNull();
    expect(resolveGlobalComponent({ app: { config: { globalProperties: {} } } }, "X")).toBeNull();
  });
});
