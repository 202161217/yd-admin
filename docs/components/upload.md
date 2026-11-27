<script setup>
import { ref } from 'vue'
import YdUpload from '../../src/components/base/upload/upload.vue'
import YdButton from '../../src/components/base/button/button.vue'
const fileList = ref([])
async function mockCustomRequest() {
  await new Promise((resolve) => setTimeout(resolve, 600))
  return { url: 'https://example.com/file.png' }
}
</script>

# Upload 上传

文件上传组件。

## 基本用法

真实上传必须提供 `custom-request`（返回 `Promise<{ url?: string }>`）。文档演示环境无后端，使用 `mock-upload` 显式开启「延时假成功」的演示行为：

:::demo
<YdUpload :file-list="fileList" mock-upload>
<YdButton>点击上传</YdButton>
</YdUpload>
:::

## 自定义上传

:::demo
<YdUpload :file-list="fileList" :custom-request="mockCustomRequest" />
:::

## 属性

| 属性名         | 类型                                                       | 默认值   | 说明                                                                                                                       |
| -------------- | ---------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------- |
| file-list      | `UploadFile[]`                                             | `[]`     | 文件列表（`v-model:file-list`）。条目缺 `uid` 或 `uid` 重复时组件会自动补齐（后端回填的 `{ name, url, size }` 可直接传入） |
| multiple       | `boolean`                                                  | `false`  | 多文件选择                                                                                                                 |
| accept         | `string`                                                   | -        | 允许的文件类型                                                                                                             |
| disabled       | `boolean`                                                  | `false`  | 禁用上传（选择与删除均不可用）                                                                                             |
| tip            | `string`                                                   | `""`     | 提示文案（显示在选择区下方）                                                                                               |
| max-size       | `number`                                                   | `10`     | 单文件大小上限（MB，客户端校验，服务端应再次校验）；非有限值回落到 `10`                                                    |
| max-count      | `number`                                                   | `9`      | 文件数量上限；非有限值或 `< 1` 回落到 `9`                                                                                  |
| custom-request | `(file: File) => Promise<{ url?: string }>`                | -        | 自定义上传函数（唯一的真实上传通道）                                                                                       |
| before-upload  | `(file, fileList) => boolean \| Promise<boolean>`          | -        | 上传前校验，返回 `false` 取消                                                                                              |
| after-upload   | `(response, file) => Promise<{ success, url?, message? }>` | -        | 上传后服务端校验钩子                                                                                                       |
| mock-upload    | `boolean`                                                  | `false`  | 演示行为：未配置 `custom-request` 时延时置 success。**默认关闭**——无处理器时条目置 `error` 并输出控制台警告                |
| list-type      | `'text' \| 'picture'`                                      | `'text'` | 文件列表展示形态：文本行 / 图片缩略图                                                                                      |

## 事件

| 事件名          | 回调参数                   | 说明                                 |
| --------------- | -------------------------- | ------------------------------------ |
| update:fileList | `(fileList: UploadFile[])` | 列表变化                             |
| change          | `(file, fileList)`         | 单文件状态变化                       |
| remove          | `(file, fileList)`         | 移除文件                             |
| exceed          | `(file: File)`             | 超出限制                             |
| progress        | `(file, percent: number)`  | 上传进度变化（`customRequest` 上报） |
| validate-error  | `(file, message)`          | `after-upload` 返回 `success: false` |

## 方法（通过 ref 调用）

| 方法名        | 参数 | 说明                                                            |
| ------------- | ---- | --------------------------------------------------------------- |
| triggerBrowse | `—`  | 以编程方式打开系统文件选择框（等价于点击「选择文件」按钮）      |
| clearFiles    | `—`  | 清空文件列表并释放已创建的 Blob URL，同时触发 `update:fileList` |
