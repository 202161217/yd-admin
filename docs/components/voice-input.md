# VoiceInput 语音输入

麦克风录音组件，支持录制、计时、取消，录制结束后通过 `stop` 事件返回音频 `Blob` 与时长。

## 基本用法

::::demo

<YdVoiceInput @stop="onStop" @error="onError" />
::::

## 受控录音

通过 `v-model:recording` 可从外部控制录音状态。

## 属性

| 属性名    | 类型            | 默认值      | 说明         |
| --------- | --------------- | ----------- | ------------ |
| disabled  | `boolean`       | `false`     | 是否禁用     |
| recording | `boolean`       | `undefined` | 受控录音状态 |
| size      | `ComponentSize` | config.size | 尺寸         |

## 事件

| 事件名           | 参数                   | 说明               |
| ---------------- | ---------------------- | ------------------ |
| update:recording | `(value: boolean)`     | 录音状态变化       |
| start            | `()`                   | 开始录音           |
| stop             | `({ blob, duration })` | 结束录音，返回音频 |
| cancel           | `()`                   | 取消录音           |
| error            | `(message: string)`    | 录音/权限错误      |

<script setup>
import YdVoiceInput from '../../src/components/base/voice-input/voice-input.vue'

function onStop({ blob, duration }) {
  console.log('录音时长', duration, '音频大小', blob.size)
}
function onError(message) {
  console.error(message)
}
</script>

## 浏览器支持

依赖 `navigator.mediaDevices.getUserMedia` 与 `MediaRecorder`，在支持 WebRTC 的现代浏览器中可用。
