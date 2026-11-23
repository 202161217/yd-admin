# useVoiceChat 语音链路

把**录音**（`MediaRecorder`）与**语音识别**（Web Speech API）合成一条链的组合式。`useVoiceChat` 是链路入口，`useAudioRecorder` 是它内部的录音半环（也可单独使用）。

```
start() ─┬─ MediaRecorder 开始录音   ──┐
         └─ SpeechRecognition 开始识别 ┘   ← 两路并行
stop()  ─┬─ recorder.stop() → onstop 产出 Blob  ──┐
         └─ voice.stop()    → onend  产出最终文本 ┘   ← 两路 join
                        ↓
              onResult({ text, blob, duration, mimeType, fallbackToAttachment })
```

## 为什么需要这一层

录音与识别**各自异步收尾**，谁先到不一定：

- 识别引擎可能早就因为静音自己 `onend` 了；
- 录音 `onstop` 在部分实现里比识别收尾更快；
- 识别可能中途报错，且报错后**不一定**补一个 `onend`。

直接在组件里写「先停录音、再等识别」会在任一路先行时丢数据，或者在识别报错后永远卡在「识别中…」。`useVoiceChat` 用 `audioSettled` / `waitingForSpeech` / `speechFailed` 三个标志做 join，两条回调都汇到同一个 `maybeFinish()`，**两路都到齐才产出一次**。

## 基本用法

```ts
import { useVoiceChat } from "yd-admin";

const voice = useVoiceChat({
  lang: "zh-CN",
  // 去掉语音识别常见的句尾句号
  transformTranscript: (text) => text.replace(/[。，]$/, ""),
  onResult: ({ text, blob, fallbackToAttachment }) => {
    if (fallbackToAttachment) {
      // 环境不支持识别（或识别没拿到任何文字）→ 只能当附件发
      uploadAttachment(blob);
    } else {
      promptInput.value += text;
      uploadAttachment(blob);
    }
  },
  onError: (message) => console.error(message),
});

await voice.start(); // 录音 + 识别同时开跑
voice.stop(); // 收尾，两路到齐后触发 onResult
```

`phase` 有三个状态，界面据此区分「录音中」与「收尾中」：

| 值           | 含义                                              |
| ------------ | ------------------------------------------------- |
| `idle`       | 待机                                              |
| `recording`  | 正在录音（识别同步进行）                          |
| `finalizing` | 已按下停止，正在等两路收尾（界面显示「识别中…」） |

## `useVoiceChat` 选项

| 选项                | 类型                                | 默认值   | 说明                                                         |
| ------------------- | ----------------------------------- | -------- | ------------------------------------------------------------ |
| lang                | `string`                            | `zh-CN`  | 识别语言（透传 `useVoice`）                                  |
| transcribe          | `MaybeRefOrGetter<boolean>`         | `true`   | 是否启用识别；置 `false` 等价于「只录语音条」                |
| barCount            | `number`                            | `12`     | 波形条数（上限 256；非有限值 / 负数回落 12，`0` = 不要波形） |
| levelInterval       | `number`                            | `100`    | 振幅采样间隔（毫秒；非有限值 / `0` / 负数回落 100）          |
| mimeTypes           | `readonly string[]`                 | 内置候选 | 候选 MIME 类型                                               |
| transformTranscript | `(text: string) => string`          | —        | 文本后处理钩子（产出结果前调用）                             |
| onResult            | `(result: VoiceChatResult) => void` | —        | 收尾且产出结果时回调（取消不触发）                           |
| onError             | `(message: string) => void`         | —        | 录音错误 + 识别错误都走这里                                  |
| onPhaseChange       | `(phase: VoiceChatPhase) => void`   | —        | 阶段变化回调                                                 |

## `useVoiceChat` 返回

| 字段            | 类型                     | 说明                                             |
| --------------- | ------------------------ | ------------------------------------------------ |
| supported       | `Ref<boolean>`           | 是否具备录音能力（链路的**硬前提**）             |
| speechSupported | `Ref<boolean>`           | 是否具备识别能力（缺失则自动降级为纯附件）       |
| phase           | `Ref<VoiceChatPhase>`    | 当前阶段                                         |
| recording       | `Ref<boolean>`           | 是否正在录音（= `phase === "recording"`）        |
| duration        | `Ref<number>`            | 已录时长（秒，整数）                             |
| levels          | `Ref<number[]>`          | 实时振幅，值域 0~1，长度恒为 `barCount`          |
| usingAnalyser   | `Ref<boolean>`           | `levels` 是否由真实 `AnalyserNode` 驱动          |
| transcript      | `Ref<string>`            | 已确认的识别文本（累积）                         |
| interim         | `Ref<string>`            | 临时识别结果（未确认）                           |
| error           | `Ref<string \| null>`    | 录音错误码优先，其次是识别错误码                 |
| start           | `() => Promise<boolean>` | 开始；返回录音是否真的开始                       |
| stop            | `() => void`             | 正常结束，两路到齐后产出结果                     |
| cancel          | `() => void`             | 取消：丢弃录音与在途识别结果，**不产出**任何东西 |

`VoiceChatResult`：

| 字段                 | 类型       | 说明                                         |
| -------------------- | ---------- | -------------------------------------------- |
| text                 | `string`   | 识别文本；降级时为空串                       |
| blob                 | `Blob`     | 录音数据                                     |
| duration             | `number`   | 实际录制时长（秒，浮点）                     |
| mimeType             | `string`   | 实际使用的 MIME 类型（浏览器未报告时为空串） |
| waveform             | `number[]` | 录音期真实振幅包络（0~1）；降级环境为空数组  |
| fallbackToAttachment | `boolean`  | `true` = 没有可用文本，应当作附件上传        |

### 从录音到回放的真实波形

`waveform` 是录音期的振幅采样快照，可直接喂给回放组件，得到与录音一致的真实波形
（而不是占位图案）：

```vue
<YdAudioMessage :src="url" :waveform="result.waveform" :duration="result.duration" />
```

无 `AnalyserNode` 的降级环境里 `waveform` 为空数组，`YdAudioMessage` 自动回落到确定性占位波形。

## `useAudioRecorder`

链路里的录音半环。也可单独用（例如只做「按住说话」的语音条）。

```ts
import { useAudioRecorder } from "yd-admin";

const recorder = useAudioRecorder({
  onStop: ({ blob, duration, mimeType }) => upload(blob),
});

await recorder.start();
recorder.stop(); // 正常结束，触发 onStop
recorder.cancel(); // 取消：不产出、不触发 onStop
```

| 字段          | 类型                              | 说明                                    |
| ------------- | --------------------------------- | --------------------------------------- |
| supported     | `Ref<boolean>`                    | 是否具备录音能力                        |
| recording     | `Ref<boolean>`                    | 是否正在录音                            |
| duration      | `Ref<number>`                     | 已录时长（秒，整数）                    |
| levels        | `Ref<number[]>`                   | 实时振幅，值域 0~1                      |
| usingAnalyser | `Ref<boolean>`                    | `levels` 是否由真实 `AnalyserNode` 驱动 |
| error         | `Ref<AudioRecorderError \| null>` | 错误码                                  |
| start         | `() => Promise<boolean>`          | 开始录音                                |
| stop          | `() => void`                      | 正常结束并产出音频                      |
| cancel        | `() => void`                      | 取消：不产出音频、不触发 `onStop`       |

在组件 / `effectScope` 内使用时，作用域停止会自动 `cancel()` 释放麦克风。

## 导出的纯函数

这三个函数不依赖任何浏览器 API，可直接单测：

| 函数                                               | 作用                                                             |
| -------------------------------------------------- | ---------------------------------------------------------------- |
| `pickAudioMimeType(isTypeSupported?, candidates?)` | 按优先级协商一个可用 MIME；全不支持时返回 `""`（表示「不指定」） |
| `computeAudioLevels(data, barCount)`               | 时域采样 → 每段 RMS（0~1，**不做显示增益**）                     |
| `createIdleLevels(barCount?)`                      | 无 `AudioContext` 时的确定性待机波形                             |

`computeAudioLevels` 用的是**时域** RMS 而不是频域能量：需求是「真实振幅」，时域 RMS 正是振幅的量度；频域分布会把高频噪声一起放大，视觉上跳动与说话音量不成比例。返回值是**诚实的 RMS**，显示增益属于呈现层。

`createIdleLevels` 的量级（0.06~~0.3）刻意与真实语音对齐，而不是归一化到 0~~1：呈现层对真实振幅有一层显示增益（正常说话 RMS 只有 0.05~0.3，不放大看不出起伏），待机值若顶到 1，经同一层增益后会被 clamp 成一排等高柱子。

## 降级矩阵

| 环境                                     | 行为                                                                 |
| ---------------------------------------- | -------------------------------------------------------------------- |
| 无 `getUserMedia` / `MediaRecorder`      | `supported=false`，`start()` 返回 `false` 并置 `error`               |
| 无 `AudioContext`                        | 录音照常，`levels` 退化为确定性待机波形，`usingAnalyser=false`       |
| 无 `SpeechRecognition`                   | 录音照常，走**纯附件**路径（`text=""`、`fallbackToAttachment=true`） |
| `MediaRecorder.isTypeSupported` 全不支持 | 不传 `mimeType`，交给浏览器自己挑                                    |
| 带协商出的 `mimeType` 构造仍抛错         | 退化为不带选项再构造一次                                             |
| 识别中途报错（`not-allowed` 等）         | 立刻停止等待（不赌引擎会补 `onend`），已识别片段仍保留，录音照常产出 |
| 识别在录音期间因静音自行结束             | 不影响录音阶段；`stop()` 时不再空等                                  |

> 识别是**加分项**：它任何一步失败都不该让录音白录。只有录音失败才让 `start()` 返回 `false`。

## 浏览器支持

- 录音：`navigator.mediaDevices.getUserMedia` + `MediaRecorder`（现代浏览器均支持）
- 识别：`SpeechRecognition` / `webkitSpeechRecognition`（Chrome / Edge 支持；Firefox 需 `speech-recognition` 标志；Safari 支持有限）
- 振幅可视化：`AudioContext` + `AnalyserNode`

不支持识别时**不需要**做任何额外处理，链路会自动降级为「只产出音频」。
