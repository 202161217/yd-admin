# ChatWelcome 欢迎屏

AI 聊天页面的空态欢迎屏，展示品牌图标、标题、描述以及可点击的建议问题卡片。

## 基本用法

:::demo

<div style="max-width: 480px;">
  <YdChatWelcome
    icon="sparkles"
    title="我能帮您做些什么？"
    description="向我提问，了解数据分析、代码编写等能力。"
    :suggestions="['帮我写一段 Vue 组件', '总结一下本周进展', '生成一份图表']"
    @select="onSelect"
  />
  <div v-if="selected" style="margin-top: 12px; color: #2563eb;">已选择：{{ selected }}</div>
</div>
:::

<script setup>
import { ref } from 'vue'
import YdChatWelcome from '../../src/components/base/chat-welcome/chat-welcome.vue'

const selected = ref('')
function onSelect(text) {
  selected.value = text
}
</script>

## 属性

| 属性名             | 类型       | 默认值     | 说明                                    |
| ------------------ | ---------- | ---------- | --------------------------------------- |
| icon               | `string`   | `sparkles` | 欢迎屏图标名称                          |
| title              | `string`   | `''`       | 标题（默认取自 i18n）                   |
| description        | `string`   | `''`       | 描述文案（默认取自 i18n）               |
| suggestions        | `string[]` | `[]`       | 建议问题卡片（空数组隐藏）              |
| suggestionIcon     | `string`   | —          | 建议卡片图标（透传 `YdButton`）         |
| suggestionDisabled | `boolean`  | `false`    | 禁用全部建议卡片（流式/加载中锁定交互） |

> 说明：未显式传 `suggestions` 时使用语言包缺省建议；`[]` 表示不展示建议。

## 事件

| 事件名 | 参数             | 说明         |
| ------ | ---------------- | ------------ |
| select | `(text: string)` | 点击建议卡片 |

## 插槽

暂无默认插槽。

## 无障碍

图标默认 `aria-hidden`；建议卡片渲染为可聚焦的按钮，并以 `role="list"` + `aria-label`（「建议问题」）分组，读屏用户可定位该组并得知建议条数。
