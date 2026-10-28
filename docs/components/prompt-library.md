# PromptLibrary 提示词模板库

提示词模板的浏览、筛选与选择。对标 Ant Design X 的 Prompts 组件：模板可分类、可搜索，选中时把 `{var}` 占位符按 `variables[].default` 代入后交给调用方（通常是填进 `YdPromptInput`）。

## 基本用法

```vue
<script setup>
import { YdPromptLibrary } from "yd-admin";
import type { PromptTemplate } from "yd-admin";

const templates: PromptTemplate[] = [
  {
    id: "code-review",
    title: "代码评审",
    description: "审一遍改动",
    category: "研发",
    content: "请评审这段 {language} 代码：\n{code}",
    variables: [
      { name: "language", default: "TypeScript" },
      { name: "code", description: "待评审代码" },
    ],
  },
];
</script>

<template>
  <YdPromptLibrary :templates="templates" @select="(tpl, content) => (input = content)" />
</template>
```

## 属性

| 属性名     | 类型               | 默认值      | 说明                                     |
| ---------- | ------------------ | ----------- | ---------------------------------------- |
| templates  | `PromptTemplate[]` | `[]`        | 模板清单                                 |
| categories | `string[]`         | —           | 分类清单；缺省从模板 `category` 自动推导 |
| title      | `string`           | `''`        | 面板标题（缺省走 i18n）                  |
| searchable | `boolean`          | `true`      | 是否显示搜索框（按标题与描述过滤）       |
| loading    | `boolean`          | `false`     | 加载中                                   |
| size       | `ComponentSize`    | config.size | 尺寸                                     |

## 事件

| 事件名 | 参数                                          | 说明                                             |
| ------ | --------------------------------------------- | ------------------------------------------------ |
| select | `(template: PromptTemplate, content: string)` | 选中模板；`content` 已代入 `variables[].default` |

## 插槽

| 插槽名 | 参数 | 说明     |
| ------ | ---- | -------- |
| empty  | —    | 空态内容 |

## 占位符替换规则

模板正文里的 `{name}` 会按 `variables` 中**同名且提供了 `default`** 的项替换：

- 有 `default` → 直接代入；
- 无 `default`（或未在 `variables` 中声明）→ **保留原样**，交由调用方后续填充；
- 只做**单次**替换，不做递归展开（避免模板正文含 `{}` 时被反复解析）。

## 无障碍

- 分类筛选为 `role="tablist"` + `role="tab"` + `aria-selected`；
- 搜索框、模板卡片均带 `aria-label` 或可见文本，卡片为原生 `button`；
- 分类与卡片均有 `:focus-visible` 焦点环。
