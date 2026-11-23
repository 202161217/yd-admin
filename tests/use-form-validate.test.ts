import { expect, test, describe, vi, beforeEach } from "vite-plus/test";
import { ref } from "vue";
import { useFormValidate } from "../src/composables/use-form-validate";
import type { FormItemInstance } from "../src/components/form/types";

describe("useFormValidate", () => {
  let rules: Record<string, { required?: boolean; message?: string }>;
  let model: Record<string, unknown>;

  beforeEach(() => {
    rules = {
      name: { required: true, message: "姓名必填" },
      email: { required: true, message: "邮箱必填" },
      age: { required: false },
    };
    model = {
      name: "",
      email: "test@example.com",
      age: 25,
    };
  });

  describe("initialization", () => {
    test("creates errors object", () => {
      const { errors } = useFormValidate(rules, model);
      expect(errors).toBeDefined();
      expect(typeof errors).toBe("object");
    });

    test("creates items ref", () => {
      const { items } = useFormValidate(rules, model);
      expect(items).toBeDefined();
      expect(Array.isArray(items.value)).toBe(true);
    });

    test("accepts reactive rules", () => {
      const reactiveRules = ref(rules);
      const { errors } = useFormValidate(reactiveRules, model);
      expect(errors).toBeDefined();
    });

    test("accepts reactive model", () => {
      const reactiveModel = ref(model);
      const { errors } = useFormValidate(rules, reactiveModel);
      expect(errors).toBeDefined();
    });
  });

  describe("validateField", () => {
    test("returns null when field has no rules", async () => {
      const { validateField } = useFormValidate(rules, model);
      const result = await validateField("nonexistent");
      expect(result).toBeNull();
    });

    test("returns error when required field is empty", async () => {
      const { validateField } = useFormValidate(rules, model);
      const result = await validateField("name");
      expect(result).not.toBeNull();
      expect(result?.field).toBe("name");
    });

    test("returns null when field is valid", async () => {
      const { validateField } = useFormValidate(rules, model);
      const result = await validateField("email");
      expect(result).toBeNull();
    });

    test("updates errors object on validation failure", async () => {
      const { validateField, errors } = useFormValidate(rules, model);
      await validateField("name");
      expect(errors.name).toBeDefined();
      expect(errors.name.length).toBeGreaterThan(0);
    });

    test("clears errors on successful validation", async () => {
      model.name = "John";
      const { validateField } = useFormValidate(rules, model);
      // First validate with valid value
      const result = await validateField("name");
      expect(result).toBeNull();
    });

    test("throwing validator returns structured error and does not rethrow uncaught", async () => {
      const throwingRules = {
        name: {
          validator: () => {
            throw new Error("validator exploded");
          },
        },
      } as unknown as Record<string, { required?: boolean; message?: string }>;
      const { validateField, errors } = useFormValidate(throwingRules, { name: "x" });
      const uncaught = vi.fn();
      process.on("uncaughtException", uncaught);
      try {
        const result = await validateField("name");
        // 结构化拒绝里带的是 validator 抛出的 message
        expect(result?.message).toContain("validator exploded");
        expect(errors.name.length).toBeGreaterThan(0);
        // async-validator 默认会在 setTimeout 里重新抛 —— 让宏任务跑完再断言
        await new Promise((r) => setTimeout(r, 20));
        expect(uncaught).not.toHaveBeenCalled();
      } finally {
        process.off("uncaughtException", uncaught);
      }
    });
  });

  describe("validate", () => {
    test("returns valid when model is valid", async () => {
      model.name = "John";
      model.email = "john@example.com";
      const { validate } = useFormValidate(rules, model);
      const result = await validate();
      expect(result).toBeDefined();
      expect(result.valid).toBe(true);
    });

    test("returns result object with errors array", async () => {
      model.name = "John";
      model.email = "john@example.com";
      const { validate } = useFormValidate(rules, model);
      const result = await validate();
      expect(result.errors).toBeDefined();
      expect(Array.isArray(result.errors)).toBe(true);
    });
  });

  describe("resetFields", () => {
    test("calls resetField on all registered items", () => {
      const mockItem: FormItemInstance = {
        prop: "name",
        modelValue: "",
        validate: vi.fn(),
        resetField: vi.fn(),
        clearValidate: vi.fn(),
      };
      const { registerItem, resetFields } = useFormValidate(rules, model);
      registerItem(mockItem);

      resetFields();
      expect(mockItem.resetField).toHaveBeenCalled();
    });
  });

  describe("clearValidate", () => {
    test("clears specific fields when provided", () => {
      const mockItem: FormItemInstance = {
        prop: "name",
        modelValue: "",
        validate: vi.fn(),
        resetField: vi.fn(),
        clearValidate: vi.fn(),
      };
      const { registerItem, clearValidate, errors } = useFormValidate(rules, model);
      registerItem(mockItem);
      errors.name = [{ message: "error", field: "name" }];

      clearValidate(["name"]);

      expect(errors.name).toHaveLength(0);
      expect(mockItem.clearValidate).toHaveBeenCalled();
    });

    test("clears all fields when no fields provided", () => {
      const mockItem1: FormItemInstance = {
        prop: "name",
        modelValue: "",
        validate: vi.fn(),
        resetField: vi.fn(),
        clearValidate: vi.fn(),
      };
      const mockItem2: FormItemInstance = {
        prop: "email",
        modelValue: "",
        validate: vi.fn(),
        resetField: vi.fn(),
        clearValidate: vi.fn(),
      };
      const { registerItem, clearValidate, errors } = useFormValidate(rules, model);
      registerItem(mockItem1);
      registerItem(mockItem2);
      errors.name = [{ message: "error", field: "name" }];
      errors.email = [{ message: "error", field: "email" }];

      clearValidate();

      expect(errors.name).toHaveLength(0);
      expect(errors.email).toHaveLength(0);
    });
  });

  describe("registerItem", () => {
    test("adds item to items array", () => {
      const mockItem: FormItemInstance = {
        prop: "name",
        modelValue: "",
        validate: vi.fn(),
        resetField: vi.fn(),
        clearValidate: vi.fn(),
      };
      const { registerItem, items } = useFormValidate(rules, model);

      registerItem(mockItem);

      expect(items.value.length).toBe(1);
      expect(items.value[0].prop).toBe("name");
    });

    test("does not duplicate items", () => {
      const mockItem: FormItemInstance = {
        prop: "name",
        modelValue: "",
        validate: vi.fn(),
        resetField: vi.fn(),
        clearValidate: vi.fn(),
      };
      const { registerItem, items } = useFormValidate(rules, model);

      registerItem(mockItem);
      registerItem(mockItem);

      expect(items.value).toHaveLength(1);
    });
  });

  describe("unregisterItem", () => {
    test("removes item from items array", () => {
      const mockItem: FormItemInstance = {
        prop: "name",
        modelValue: "",
        validate: vi.fn(),
        resetField: vi.fn(),
        clearValidate: vi.fn(),
      };
      const { registerItem, unregisterItem, items } = useFormValidate(rules, model);
      registerItem(mockItem);

      unregisterItem(mockItem);

      expect(items.value).not.toContain(mockItem);
    });

    test("handles unregistering non-existent item", () => {
      const mockItem: FormItemInstance = {
        prop: "name",
        modelValue: "",
        validate: vi.fn(),
        resetField: vi.fn(),
        clearValidate: vi.fn(),
      };
      const { unregisterItem, items } = useFormValidate(rules, model);

      expect(() => unregisterItem(mockItem)).not.toThrow();
      expect(items.value).toHaveLength(0);
    });
  });
});
