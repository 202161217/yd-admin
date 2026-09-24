# AudioMessage 语音消息

用于在对话中展示并播放 AI 生成的语音消息，支持播放/暂停、波形动效与时间显示。

## 基本用法

::::demo

<YdAudioMessage src="/demo-audio.mp3" title="AI 语音回复" :duration="24" />
::::

## 属性

| 属性名   | 类型            | 默认值      | 说明                       |
| -------- | --------------- | ----------- | -------------------------- |
| src      | `string`        | `''`        | 音频地址（必填）           |
| title    | `string`        | `''`        | 标题                       |
| duration | `number`        | `0`         | 总时长（秒），缺省读元数据 |
| autoPlay | `boolean`       | `false`     | 是否自动播放               |
| loop     | `boolean`       | `false`     | 是否循环播放               |
| size     | `ComponentSize` | config.size | 尺寸                       |

## 事件

| 事件名 | 参数 | 说明     |
| ------ | ---- | -------- |
| play   | `()` | 开始播放 |
| pause  | `()` | 暂停     |
| ended  | `()` | 播放结束 |

## 无障碍

播放/暂停按钮带 `aria-label`，整体为 `role="group"`。
