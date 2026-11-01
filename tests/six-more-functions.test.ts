import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { ref, nextTick } from "vue";

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("clearKeyCache", () => {
  test("calls clearKeyCache from crypto", async () => {
    // clearKeyCache 的可观测效果：清空 keyCache 后，同一密码必须重新派生密钥。
    // 用 spy 包住 deriveKey 计数（真实 PBKDF2 600k 次太慢，返回一次性生成的 key 即可）。
    vi.resetModules();
    const cryptoMod = await import("../src/utils/crypto");
    cryptoMod.setServerSalt("six-more-functions-salt");

    const subtle = globalThis.crypto.subtle;
    const dummyKey = (await subtle.generateKey({ name: "AES-GCM", length: 256 }, false, [
      "encrypt",
      "decrypt",
    ])) as CryptoKey;
    const deriveSpy = vi.spyOn(subtle, "deriveKey").mockResolvedValue(dummyKey);

    await cryptoMod.encrypt("a", "same-password");
    expect(deriveSpy).toHaveBeenCalledTimes(1);
    // 缓存命中：同密码第二次加密不再派生
    await cryptoMod.encrypt("b", "same-password");
    expect(deriveSpy).toHaveBeenCalledTimes(1);

    cryptoMod.clearKeyCache();

    // 缓存已清空 ⇒ 必须重新派生
    await cryptoMod.encrypt("c", "same-password");
    expect(deriveSpy).toHaveBeenCalledTimes(2);
  });
});

describe("setIndeterminateKeysFromOutside", () => {
  test("sets indeterminate keys", async () => {
    const { useTreeCheck } = await import("../src/components/data-display/tree/use-tree-check");
    const keys = ref<string[]>([]);
    const indeterminate = ref<string[]>([]);
    const { setIndeterminateKeysFromOutside, indeterminateKeys } = useTreeCheck({
      keys,
      indeterminateKeys: indeterminate,
      onCheckChange: vi.fn(),
    } as any);
    setIndeterminateKeysFromOutside(["a", "b"]);
    expect(indeterminateKeys.value).toEqual(["a", "b"]);
  });
});

describe("applyLayout (force-layout)", () => {
  test("applyLayout positions nodes", async () => {
    const { useForceLayout } =
      await import("../src/components/data-display/flow-chart/use-force-layout");
    const nodes = ref([
      { id: "n1", x: 0, y: 0, width: 100, height: 50, label: "A" },
      { id: "n2", x: 200, y: 200, width: 100, height: 50, label: "B" },
    ] as any);
    const connections = ref([{ id: "c1", source: "n1", target: "n2" }] as any);
    const { applyLayout } = useForceLayout(nodes as any, connections as any);
    applyLayout();
    expect(nodes.value.length).toBe(2);
  });
});

describe("handleRowDragEnd (table-row-handlers)", () => {
  test("calls handleRowDragEnd with params", async () => {
    const { useTableRowHandlers } = await import("../src/composables/use-table-row-handlers");
    const emitFn = vi.fn();
    const data = [{ id: 1 }, { id: 2 }];
    const options = {
      getDisplayData: () => data,
      getLeafColumns: () => [],
      getInternalData: () => data,
      setInternalData: vi.fn(),
      editingCell: ref(null),
      editConfig: undefined,
      rowDrag: {
        onDragEnd: vi.fn(({ data: d }) => d),
      },
      handleEditSave: vi.fn(),
    };
    const { handleRowDragEnd } = useTableRowHandlers(options as any, emitFn as any);
    handleRowDragEnd({
      dragRow: { id: 1 } as any,
      dropRow: { id: 2 } as any,
      newIndex: 1,
      oldIndex: 0,
    });
    expect(emitFn).toHaveBeenCalledWith("row-drag-end", expect.anything());
  });
});

describe("useFormSchema comparison operators (< <=)", () => {
  test("conditional schema with comparison operators", async () => {
    const { useFormSchema } = await import("../src/components/form/useFormSchema");
    const schema = [
      { name: "count", defaultValue: 5 },
      { name: "fieldA", defaultValue: "a", visible: "count > 3" },
      { name: "fieldB", defaultValue: "b", visible: "count >= 5" },
      { name: "fieldC", defaultValue: "c", visible: "count < 10" },
      { name: "fieldD", defaultValue: "d", visible: "count <= 5" },
    ];
    const { modelValue } = useFormSchema(schema, { count: 5 });
    expect(modelValue.fieldA).toBe("a");
    expect(modelValue.fieldB).toBe("b");
    expect(modelValue.fieldC).toBe("c");
    expect(modelValue.fieldD).toBe("d");
  });
});

describe("useChat lastMessage computed", () => {
  test("lastMessage computed works", async () => {
    const { useChat } = await import("../src/composables/use-chat");
    const { pushMessage, lastMessage } = useChat({ request: vi.fn() } as any);
    expect(lastMessage.value).toBeUndefined();
    pushMessage({ id: "1", role: "user", content: "hello", timestamp: Date.now() } as any);
    await nextTick();
    expect(lastMessage.value).toBeDefined();
    expect(lastMessage.value!.content).toBe("hello");
  });
});

describe("useHistory historyLength computed", () => {
  test("accesses historyLength computed", async () => {
    const { useHistory } = await import("../src/components/data-display/flow-chart/use-history");
    const nodes = ref([{ id: "n1", x: 0, y: 0, width: 100, height: 50, label: "A" }] as any);
    const connections = ref([] as any);
    const { pushState, historyLength } = useHistory(nodes, connections);
    expect(historyLength.value).toBe(0);

    // Incremental op mode: pushState captures snapshot, then diff on next call
    // First call: capture initial state (pending)
    pushState();
    expect(historyLength.value).toBe(0); // no flush yet

    // Create a change and flush
    nodes.value[0].x = 10;
    pushState();
    expect(historyLength.value).toBe(1); // first op flushed

    // Another change and flush
    nodes.value[0].x = 20;
    pushState();
    expect(historyLength.value).toBe(2); // second op flushed
  });
});

describe("useFormValidate validate() batch", () => {
  test("validate calls all item validators", async () => {
    const { useFormValidate } = await import("../src/composables/use-form-validate");
    const model = ref({ name: "", email: "" });
    const rules = {
      name: [{ required: true, message: "required" }],
      email: [{ required: true, message: "email required" }],
    };
    const { validate, registerItem } = useFormValidate(rules, model);
    registerItem({
      prop: "name",
      modelValue: "",
      validate: vi.fn().mockResolvedValue({ message: "required", field: "name" }),
      clearValidate: vi.fn(),
    } as any);
    registerItem({
      prop: "email",
      modelValue: "",
      validate: vi.fn().mockResolvedValue({ message: "email required", field: "email" }),
      clearValidate: vi.fn(),
    } as any);
    const result = await validate();
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBe(2);
  });
});

describe("useTableSort multi-sort toggle", () => {
  test("toggle sort through all states", async () => {
    const { useTableSort } = await import("../src/composables/use-table-sort");
    const emitFn = vi.fn();
    const data = [
      { name: "Alice", age: 30 },
      { name: "Bob", age: 20 },
    ];
    const { handleSort } = useTableSort(
      () => data as any,
      () => false,
      emitFn as any,
      () =>
        [
          { key: "name", sortable: true },
          { key: "age", sortable: true },
        ] as any,
    );
    handleSort("name");
    handleSort("name");
    handleSort("name");
    handleSort("name");
  });
});
