# useFormValidate 表单验证

`useFormValidate` 是表单验证组合式函数，基于 async-validator 提供声明式表单校验能力。

## 类型定义

```typescript
function useFormValidate(): UseFormValidateReturn;

interface UseFormValidateReturn {
  validate: (fields?: string | string[]) => Promise<boolean>;
  validateField: (field: string) => Promise<boolean>;
  clearValidate: (fields?: string | string[]) => void;
  resetFields: () => void;
  errors: Ref<Record<string, ValidationError[]>>;
}
```

## 基本用法

```vue
<script setup lang="ts">
import { useFormValidate } from "yd-admin";
import type { FormInstance } from "yd-admin";

const formRef = ref<FormInstance>();
const { validate, clearValidate, errors } = useFormValidate();

const handleSubmit = async () => {
  try {
    await validate();
    // 通过验证后的提交逻辑
  } catch {
    // 验证失败，errors 已自动更新
  }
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

## 返回值

| 返回            | 类型                                                | 说明                 |
| --------------- | --------------------------------------------------- | -------------------- |
| `validate`      | `(fields?: string \| string[]) => Promise<boolean>` | 校验全部或指定字段   |
| `validateField` | `(field: string) => Promise<boolean>`               | 校验单个字段         |
| `clearValidate` | `(fields?: string \| string[]) => void`             | 清除校验状态         |
| `resetFields`   | `() => void`                                        | 重置字段值并清除校验 |
| `errors`        | `Ref<Record<string, ValidationError[]>>`            | 当前校验错误         |

## 相关组件

- [Form 表单](./form)
- [FormItem 表单项](./form-item)
