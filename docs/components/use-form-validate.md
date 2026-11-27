# useFormValidate 表单验证

`useFormValidate` 是 `YdForm` 内部的校验引擎：基于 async-validator 维护字段注册表、校验错误与重置/清除状态。

> 两个参数都是**必填**：`rules` 与 `model`（各自可传 `ref` 或普通对象）。
>
> ⚠️ **它只校验「已注册的字段实例」，而 `YdFormItem` 只向祖先 `YdForm` 注册**。
> 因此在 `<YdForm>` 之外新调用一次 `useFormValidate(...)` 拿到的是**空注册表**，
> `validate()` 会直接返回 `{ valid: true, errors: [] }` —— 它校验不到组件树里的任何字段。
> 需要校验 `<YdForm>` 内的字段时，请用表单实例：`formRef.value.validate()`。

## 类型定义

```typescript
function useFormValidate(
  rules: Ref<FormRules> | FormRules,
  model: Ref<Record<string, unknown>> | Record<string, unknown>,
): UseFormValidateReturn;

interface UseFormValidateReturn {
  errors: Record<string, ValidateError[]>;
  items: Ref<FormItemInstance[]>;
  validate: () => Promise<ValidateResult>;
  validateField: (prop: string) => Promise<ValidateError | null>;
  resetFields: (resetType?: "initial" | "empty") => void;
  clearValidate: (fields?: string[]) => void;
  registerItem: (item: FormItemInstance) => void;
  unregisterItem: (item: FormItemInstance) => void;
}
```

`errors` 是 **`reactive` 对象而非 `Ref`**；`validate()` 在失败时**不抛异常**，而是返回 `ValidateResult` 并同时写入 `errors`。

## 与 YdForm 配合

最常见的场景是校验 `<YdForm>` 内的字段 —— 此时**不要**自己调用 `useFormValidate`，
用表单实例的 `validate()`，它复用 `YdForm` 内部的那一份注册表：

```vue
<script setup lang="ts">
import { ref } from "vue";
import type { FormInstance, FormRules } from "yd-admin";

const formRef = ref<FormInstance>();
const formData = ref({ username: "" });
const rules: FormRules = {
  username: [{ required: true, message: "请输入用户名", trigger: "blur" }],
};

const handleSubmit = async () => {
  // 失败时不会抛，检查返回值
  const result = await formRef.value!.validate();
  if (!result.valid) {
    console.log(result.errors);
    return;
  }
  // 通过验证后的提交逻辑
};
</script>

<template>
  <YdForm ref="formRef" :rules="rules" :model-value="formData">
    <YdFormItem label="用户名" prop="username">
      <YdInput v-model="formData.username" />
    </YdFormItem>
    <YdButton @click="handleSubmit">提交</YdButton>
  </YdForm>
</template>
```

## 独立使用

脱离 `YdForm` 时需要自己维护注册表：`items` 只由 `registerItem` 填充，
而 `YdFormItem` 只会向祖先 `YdForm` 注册。因此独立用法必须自建字段实例并调用
`registerItem`，否则 `validate()` 会因为没有字段而直接通过。

```ts
import { reactive, ref } from "vue";
import { useFormValidate } from "yd-admin";
import type { FormRules, FormItemInstance } from "yd-admin";

const model = reactive({ username: "" });
const rules: FormRules = { username: [{ required: true, message: "请输入用户名" }] };

const { validate, validateField, errors, registerItem, unregisterItem } = useFormValidate(
  rules,
  model,
);

const item: FormItemInstance = {
  prop: "username",
  modelValue: ref(""),
  validate: (value) => validateField("username").then((e) => e), // 自定义取值/校验
  resetField: () => {},
  clearField: () => {},
  clearValidate: () => {},
};
registerItem(item);

// 卸载时务必注销，否则该实例会一直被 validate() 遍历
// unregisterItem(item);
```

> `validate()` 会把结果同时写入 `errors`（按字段名分键，通过的字段置空），
> 并把校验器抛出的异常按**校验失败**处理 —— 它不会 fail-open。

## 选项

| 参数    | 类型                                                      | 说明                                      |
| ------- | --------------------------------------------------------- | ----------------------------------------- |
| `rules` | `Ref<FormRules> \| FormRules`                             | 字段规则表；传 `ref` 时修改规则会立即生效 |
| `model` | `Ref<Record<string, unknown>> \| Record<string, unknown>` | 表单数据源                                |

## 返回值

| 返回             | 类型                                               | 说明                                                          |
| ---------------- | -------------------------------------------------- | ------------------------------------------------------------- |
| `errors`         | `Record<string, ValidateError[]>`                  | 当前校验错误（`reactive` 对象，按字段名分键）                 |
| `items`          | `Ref<FormItemInstance[]>`                          | 已注册的字段实例                                              |
| `validate`       | `() => Promise<ValidateResult>`                    | 校验全部字段；**不抛异常**，结果见返回值与 `errors`           |
| `validateField`  | `(prop: string) => Promise<ValidateError \| null>` | 校验单个字段；通过返回 `null`，失败返回首个错误               |
| `resetFields`    | `(resetType?: "initial" \| "empty") => void`       | 重置。默认 `"initial"` 恢复创建时初始值；`"empty"` 清空字段值 |
| `clearValidate`  | `(fields?: string[]) => void`                      | 清除校验状态；不传则清除全部                                  |
| `registerItem`   | `(item: FormItemInstance) => void`                 | 注册字段实例（`YdFormItem` 挂载时调用）                       |
| `unregisterItem` | `(item: FormItemInstance) => void`                 | 注销字段实例（`YdFormItem` 卸载时调用）                       |

## 相关组件

- [Form 表单](./form)
- [FormItem 表单项](./form-item)
