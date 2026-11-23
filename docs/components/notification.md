# Notification 通知

全局通知提醒，常驻页面右上角，用于反馈操作结果或系统事件（保存成功、审批驳回、任务完成等）。

## 基本用法

:::demo

<div>
  <YdButton variant="primary" @click="notify('success')">成功通知</YdButton>
  <YdButton variant="warning" @click="notify('warning')">警告通知</YdButton>
  <YdButton variant="error" @click="notify('error')">错误通知</YdButton>
  <YdButton @click="notify('info')">普通通知</YdButton>
</div>

:::

```js
import { Notification } from "yd-admin";

Notification.success({ title: "标题", message: "内容" });
```

## 关闭与时长

`duration: 0` 表示不自动关闭；点击右上角关闭按钮或调用 `Notification.close(id)` 手动关闭。

:::demo

<div>
  <YdButton @click="notifySticky">不自动关闭</YdButton>
  <YdButton variant="error" @click="closeAll">关闭全部</YdButton>
</div>

:::

<script setup>
import { Notification } from '../../../src/components/feedback/notification'

const notify = (variant) => {
  const titles = { success: '保存成功', warning: '配额即将用尽', error: '操作失败', info: '新版本已发布' }
  const messages = {
    success: '项目「数据看板」已保存',
    warning: 'API 调用量已使用 90%，建议升级套餐',
    error: '网络异常，请稍后重试',
    info: 'v0.6.0 新增 AI 组件族，详见更新日志',
  }
  Notification[variant]({ title: titles[variant], message: messages[variant] })
}
const notifySticky = () => {
  Notification.info({ title: '手动关闭', message: 'duration: 0，不会自动消失', duration: 0 })
}
const closeAll = () => Notification.closeAll()
</script>

## 方法

| 方法名                           | 说明                              |
| -------------------------------- | --------------------------------- |
| success / error / warning / info | 打开对应变体的通知，返回 `{ id }` |
| close(id)                        | 关闭指定通知                      |
| closeAll()                       | 关闭全部通知                      |

## 选项

| 选项     | 类型                                          | 默认值 | 说明                                                           |
| -------- | --------------------------------------------- | ------ | -------------------------------------------------------------- |
| title    | `string`                                      | —      | 标题                                                           |
| message  | `string`                                      | —      | 正文（`desc` 为 view-ui-plus 兼容别名）                        |
| variant  | `'info' \| 'success' \| 'warning' \| 'error'` | `info` | 语义变体；旧 `type` 参数已废弃，过渡期仍可用                   |
| duration | `number`                                      | `4500` | 自动关闭毫秒数，`0` 表示不自动关闭；非有限值 / 负数回落 `4500` |
| closable | `boolean`                                     | `true` | 是否显示关闭按钮                                               |
| offset   | `number`                                      | `0`    | 顶部堆叠基准（px，内部重排写入）；非有限值回落 `0`             |
