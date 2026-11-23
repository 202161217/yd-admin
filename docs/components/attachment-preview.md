# AttachmentPreview 附件预览

用于展示 AI 对话中的附件（图片 / 文件），支持点击放大预览、按扩展名显示文件图标与格式化大小。

## 基本用法

:::demo

<div style="display: flex; flex-direction: column; gap: 16px; max-width: 400px;">
  <YdAttachmentPreview
    name="screenshot.png"
    url="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='120'%3E%3Crect width='200' height='120' fill='%23e5e7eb'/%3E%3Ctext x='100' y='60' text-anchor='middle' fill='%236b7280' font-family='Arial' font-size='14'%3Eimage%3C/text%3E%3C/svg%3E"
    :file-size="153600"
    type="image/png"
  />
  <YdAttachmentPreview name="report.pdf" :file-size="2457600" type="application/pdf" />
</div>
:::

<script setup>
import YdAttachmentPreview from '../../src/components/base/attachment-preview/attachment-preview.vue'
</script>

## 属性

| 属性名    | 类型               | 默认值   | 说明                                                    |
| --------- | ------------------ | -------- | ------------------------------------------------------- |
| name      | `string`           | `''`     | 文件名称（用于展示与图片识别）                          |
| url       | `string`           | `''`     | 文件 URL（图片附件展示缩略图）                          |
| fileSize  | `number`           | `0`      | 文件大小（字节，格式化显示 B/KB/MB）                    |
| type      | `string`           | `''`     | 文件 MIME 类型（`image/*` 判定为图片）                  |
| file      | `File`             | `-`      | 原生 `File` 对象；提供时自动派生 name/url/type/fileSize |
| removable | `boolean`          | `true`   | 是否显示删除按钮                                        |
| size      | `ComponentSize`    | config   | 尺寸                                                    |
| variant   | `'card' \| 'chip'` | `'card'` | 展示形态：`card` 卡片（带缩略图区域）/ `chip` 紧凑胶囊  |

## 事件

| 事件名 | 参数 | 说明         |
| ------ | ---- | ------------ |
| remove | -    | 点击删除按钮 |

## 说明

- 图片附件（`type` 以 `image/` 开头，或扩展名为 jpg/jpeg/png/gif/webp/svg）渲染缩略图，点击后 Teleport 到 `body` 全屏预览
- 非图片附件按扩展名显示对应图标（pdf/docx/xlsx/pptx/zip/mp3/mp4 等），未知类型回退到通用文件图标
- 提供 `file` 时，内部通过 `URL.createObjectURL` 生成预览地址，组件卸载时自动回收
- 支持通过 `url` 传入任意类型 URL；删除按钮不处理自身移除逻辑，仅派发 `remove` 事件

## 无障碍

- 缩略图是预览入口，带 `role="button"` + `tabindex="0"`，`Enter` / `Space` 均可打开预览（`<img>` 不能直接当按钮用，只能显式声明语义）。
- 缩略图与移除按钮的可访问名带文件名（`预览 photo.png` / `移除附件 photo.png`），语言包键为 `attachmentPreview.preview` / `attachmentPreview.remove`；**没有文件名**时改用不带占位符的 `previewGeneric` / `removeGeneric`，避免念出「移除附件 附件」。
- 预览浮层是 `role="dialog"` + `aria-modal="true"` + `aria-label`：
  - 打开后焦点落到浮层内第一个可聚焦元素（关闭按钮）；
  - `Tab` / `Shift+Tab` 在浮层内循环，不会漏到背后的页面；
  - `Esc` 关闭浮层，并把焦点**归还给缩略图**（WAI-ARIA dialog pattern 的收尾要求）；
  - 移除按钮默认 `opacity: 0`（靠父级 `:hover` 显形），因此额外用 `:focus-within` / `:focus-visible` 让键盘聚焦时也显形 —— 否则键盘用户会聚焦到一个「看不见」的按钮。
