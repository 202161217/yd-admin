# VoiceInput 语音输入

麦克风录音组件，支持录制、计时、取消与**实时振幅波形**。录制结束后通过 `stop` 事件返回音频 `Blob`、时长、实际 MIME 类型，以及（开启识别时的）识别文本。

内部走 [`useVoiceChat`](./voice-chat)，因此录音与识别可以一步到位。

## 基本用法

只录语音条（默认）：

```vue
<YdVoiceInput @stop="onStop" @error="onError" />
```

开启语音识别，把说的话转成文本填进输入框：

```vue
<YdVoiceInput transcribe @stop="onStop" @error="onError" />
```

```ts
function onStop({ text, blob, duration, fallbackToAttachment }) {
  if (!fallbackToAttachment) prompt.value += text;
  upload(blob);
}
```

## 受控录音

通过 `v-model:recording` 可从外部控制录音状态。

```vue
<YdVoiceInput v-model:recording="recording" />
```

## 属性

| 属性名     | 类型            | 默认值      | 说明                                                                 |
| ---------- | --------------- | ----------- | -------------------------------------------------------------------- |
| disabled   | `boolean`       | `false`     | 是否禁用                                                             |
| recording  | `boolean`       | `undefined` | 受控录音状态                                                         |
| size       | `ComponentSize` | config.size | 尺寸                                                                 |
| transcribe | `boolean`       | `false`     | 是否同时做语音识别；环境不支持时自动降级为只录音，不报错也不阻断录音 |

## 事件

| 事件名           | 参数                         | 说明                                               |
| ---------------- | ---------------------------- | -------------------------------------------------- |
| update:recording | `(value: boolean)`           | 录音状态变化                                       |
| start            | `()`                         | 开始录音                                           |
| stop             | `(payload: VoiceChatResult)` | 结束录音，返回音频与识别文本                       |
| cancel           | `()`                         | 取消录音                                           |
| error            | `(message: string)`          | 录音 / 权限 / 识别错误（**机器码**，不是 UI 文案） |

`stop` 的 payload：

| 字段                 | 类型      | 说明                                               |
| -------------------- | --------- | -------------------------------------------------- |
| text                 | `string`  | 识别文本；未开启 `transcribe` 或环境不支持时为空串 |
| blob                 | `Blob`    | 音频数据                                           |
| duration             | `number`  | 录制时长（秒，浮点）                               |
| mimeType             | `string`  | 实际使用的 MIME 类型                               |
| fallbackToAttachment | `boolean` | `true` = 没有可用文本，应当作附件上传              |

<script setup>
import YdVoiceInput from '../../src/components/base/voice-input/voice-input.vue'

function onStop({ blob, duration, text }) {
  console.log('录音时长', duration, '音频大小', blob.size, '识别文本', text)
}
function onError(message) {
  console.error(message)
}
</script>

## 无障碍

录音时显示的计时器**不进 live region** —— 它每秒自动刷新，若挂在 `aria-live` 上会让读屏每秒播报一次，把其他播报全部挤掉（WCAG 2.2.2）。录音状态通过按钮的 `aria-label` 与波形区域的 `aria-hidden` 表达；需要时长时从 `stop` 事件的 `duration` 字段读取。

## 浏览器支持

- 录音：`navigator.mediaDevices.getUserMedia` + `MediaRecorder`（现代浏览器均支持）
- 波形振幅：`AudioContext` + `AnalyserNode`；缺失时退化为确定性待机波形
- MIME 类型：通过 `MediaRecorder.isTypeSupported` **协商**（不再是硬编码的 `audio/webm`，Safari 上也能录）
- 语音识别（`transcribe`）：`SpeechRecognition` / `webkitSpeechRecognition`，详见 [useVoiceChat](./voice-chat#浏览器支持)
