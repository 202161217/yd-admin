/**
 * 表单规则「透传字段」行为回归 —— 对应 `config-consumers` 基线的 `FormRule.whitespace`。
 *
 * 背景（2026-10-20 实测）：`FormRule` 的字段被**整体**交给 `new AsyncValidator(...)`
 * （`use-form-validate.ts:65` / `form-item.vue:198`），没有任何属性读取 ⇒ 静态守卫
 * `check-config-consumers` 看不见 `whitespace`，只能靠本文件证明它**确实生效**。
 *
 * 同时钉住一条更容易踩的坑：`validator` 必须用 `callback` 报错。实测「同步返回字符串」
 * 会让 async-validator 一直等 callback（校验永久挂起），「返回 resolve 的 Promise」
 * 会被判定为通过 —— 两者都不报错，是最难排查的静默失败。
 */
import { expect, test, describe } from "vite-plus/test";
import { ref } from "vue";
import { useFormValidate } from "../src/composables/use-form-validate";
import type { FormRule, FormRules } from "../src/components/form/types";

/** 走真实链路校验单个字段，返回错误消息（通过则返回 null） */
async function validateOne(rule: FormRule, value: unknown): Promise<string | null> {
  const rules = ref<FormRules>({ field: [rule] });
  const model = ref<Record<string, unknown>>({ field: value });
  const { validateField } = useFormValidate(rules, model);
  const err = await validateField("field");
  return err ? err.message : null;
}

describe("FormRule 透传给 async-validator 的字段", () => {
  describe("whitespace（基线例外项，需行为证明其生效）", () => {
    test("whitespace: true 时纯空白字符串视为空 → 报必填", async () => {
      const msg = await validateOne({ required: true, whitespace: true, message: "必填" }, "   ");
      expect(msg).toBe("必填");
    });

    test("负例：不传 whitespace 时同样的值通过（差异确实来自该字段）", async () => {
      const msg = await validateOne({ required: true, message: "必填" }, "   ");
      expect(msg).toBe(null);
    });

    test("whitespace: true 不会误伤含非空白字符的值", async () => {
      const msg = await validateOne({ required: true, whitespace: true, message: "必填" }, " a ");
      expect(msg).toBe(null);
    });

    test("whitespace: true 时真正的空串仍报必填", async () => {
      const msg = await validateOne({ required: true, whitespace: true, message: "必填" }, "");
      expect(msg).toBe("必填");
    });
  });

  describe("validator 的生效姿势（callback 风格）", () => {
    test("callback(msg) 报错生效", async () => {
      const msg = await validateOne(
        { validator: (_rule, _value, callback) => callback("自定义错误") },
        "x",
      );
      expect(msg).toBe("自定义错误");
    });

    test("不调用 callback 视为通过", async () => {
      const msg = await validateOne({ validator: (_rule, _value, callback) => callback() }, "x");
      expect(msg).toBe(null);
    });

    test("异步 validator 也走 callback", async () => {
      const msg = await validateOne(
        {
          validator: (_rule, _value, callback) => {
            Promise.resolve().then(() => callback("异步错误"));
          },
        },
        "x",
      );
      expect(msg).toBe("异步错误");
    });
  });

  describe("transform（校验前转换）", () => {
    test("transform 的结果参与后续校验", async () => {
      const msg = await validateOne(
        { required: true, transform: (v) => String(v).trim(), message: "必填" },
        "   ",
      );
      expect(msg).toBe("必填");
    });
  });
});
