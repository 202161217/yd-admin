# AudioMessage 语音消息

用于在对话中展示并播放 AI 生成的语音消息，支持播放/暂停、**进度可视化与 seek**、时间显示。

## 基本用法

::::demo

<YdAudioMessage src="/demo-audio.wav" title="AI 语音回复" />
::::

## 进度与 seek

波形同时是进度条：

- **已播放部分**按 `currentTime / duration` 染色，进度一眼可见；
- **点击波形**任意位置跳转到对应比例；
- **键盘**：`←` / `→` 步进 5 秒，`Home` / `End` 到两端，`空格` / `回车` 切换播放。

进度条带 `role="slider"` 与 `aria-valuenow` / `aria-valuemax` / `aria-valuetext`，读屏可播报当前位置。

> 时长未知（还没读到元数据、也没传 `duration`）时 seek 会被忽略 —— 此时比例算出来是 `NaN`，写进 `currentTime` 会把播放器打到异常状态。

## 换源重载

`src` 变化时组件会**重建播放器**并复位进度与播放态，而不是继续播旧音频。AI 场景里消息重生成、切换版本都会换源，这条是必需的。

`loop` 是即时生效的开关，变化时不会重建播放器。

## 属性

| 属性名   | 类型            | 默认值      | 说明                                                             |
| -------- | --------------- | ----------- | ---------------------------------------------------------------- |
| src      | `string`        | `''`        | 音频地址（必填）                                                 |
| title    | `string`        | `''`        | 标题                                                             |
| duration | `number`        | `0`         | 总时长（秒），缺省读元数据                                       |
| autoPlay | `boolean`       | `false`     | 是否自动播放                                                     |
| loop     | `boolean`       | `false`     | 是否循环播放                                                     |
| waveform | `number[]`      | —           | 波形数据（0~1 归一化振幅，按柱数均匀采样）；缺省用确定性占位波形 |
| size     | `ComponentSize` | config.size | 尺寸                                                             |

## 事件

| 事件名 | 参数                | 说明                     |
| ------ | ------------------- | ------------------------ |
| play   | `()`                | 开始播放                 |
| pause  | `()`                | 暂停                     |
| ended  | `()`                | 播放结束                 |
| error  | `(message: string)` | 加载失败（`src` 失效等） |

## 无障碍

- 播放/暂停按钮带 `aria-label`，整体为 `role="group"`；
- 进度条为 `role="slider"` + `tabindex="0"`，可聚焦、可键盘操作，带 `aria-valuetext`（`00:12 / 01:40` 形式）。

## 降级

无 `Audio` 构造器（SSR / 测试环境）时组件不抛错，按钮点击静默返回。
