# InputTag 标签输入

通过输入快速创建一组标签，支持分隔符即时成标签、最大数量与新增校验。

## 基本用法

:::demo

<YdInputTag v-model="tags" placeholder="输入后回车，逗号分隔可批量添加" />

:::

## 属性

| 属性名          | 类型                                             | 默认值     | 说明                                      |
| --------------- | ------------------------------------------------ | ---------- | ----------------------------------------- |
| modelValue      | `string[]`                                       | `[]`       | 标签值数组（v-model 双向绑定）            |
| placeholder     | `string`                                         | `''`       | 占位提示                                  |
| maxTags         | `number`                                         | —          | 最大标签数，超出后阻止新增                |
| allowDuplicates | `boolean`                                        | `false`    | 是否允许重复标签                          |
| clearable       | `boolean`                                        | `false`    | 是否可清空                                |
| disabled        | `boolean`                                        | `false`    | 是否禁用                                  |
| readonly        | `boolean`                                        | `false`    | 是否只读                                  |
| beforeAdd       | `(value: string) => boolean \| Promise<boolean>` | —          | 新增前校验钩子，返回 false 阻止添加       |
| size            | `ComponentSize`                                  | `'medium'` | 尺寸（回落 Form 上下文 / ConfigProvider） |

## 事件

| 事件名            | 说明         | 参数     |
| ----------------- | ------------ | -------- |
| update:modelValue | 标签数组变化 | `(tags)` |
| change            | 标签数组提交 | `(tags)` |
| add               | 新增标签     | `(tag)`  |
| remove            | 移除标签     | `(tag)`  |
| clear             | 清空         | —        |

## 说明

- 回车提交当前输入；输入逗号/分号分隔的文本会即时拆分为多个标签
- 输入为空时按退格删除末位标签
- 中文输入法组合期间回车/分隔符不会误提交

<script setup>
import { ref } from "vue";

const tags = ref([]);
</script>

## 插槽

| 插槽名 | 说明                                       |
| ------ | ------------------------------------------ |
| tag    | 自定义每个标签的内容；作用域参数 `{ tag }` |
