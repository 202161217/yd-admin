# Mention 提及

在输入中通过 `@` 前缀触发人员/实体候选，对标 Element Plus `el-mention` 单行形态。

## 基本用法

:::demo

<YdMention
  :options="[
    { value: 'alice' },
    { value: 'bob' },
    { value: 'alina' },
  ]"
  placeholder="输入 @ 触发提及"
/>

:::

## 属性

| 属性名       | 类型                                              | 默认值  | 说明                       |
| ------------ | ------------------------------------------------- | ------- | -------------------------- |
| modelValue   | `string`                                          | `''`    | 输入值（v-model 双向绑定） |
| prefix       | `string`                                          | `'@'`   | 触发前缀                   |
| options      | `MentionOption[]`（`{ value, label?, disabled?}`) | `[]`    | 候选列表                   |
| placeholder  | `string`                                          | `''`    | 占位提示                   |
| disabled     | `boolean`                                         | `false` | 是否禁用                   |
| filterOption | `(pattern, option) => boolean`                    | —       | 自定义过滤（缺省包含匹配） |

## 事件

| 事件名            | 说明             | 参数                |
| ----------------- | ---------------- | ------------------- |
| update:modelValue | 输入值变化       | `(value)`           |
| change            | 输入值提交       | `(value)`           |
| search            | 前缀后搜索词变化 | `(pattern, prefix)` |
| select            | 选中候选         | `(option)`          |

## 说明

- 下拉支持 ↑/↓ 高亮、Enter/Tab 选中、Esc 关闭
- 选中后前缀片段被替换为 `prefix + value`，光标落在其后

## 插槽

| 插槽名 | 说明                                      |
| ------ | ----------------------------------------- |
| option | 自定义下拉候选项；作用域参数 `{ option }` |
