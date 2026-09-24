# Notification 通知

通知提醒组件。

## 基本用法

```js
import { YdNotification } from "yd-admin";
YdNotification.success({ title: "标题", message: "内容" });
```

## 方法

| 方法名  | 说明 |
| ------- | ---- |
| success | 成功 |
| error   | 错误 |
| warning | 警告 |
| info    | 普通 |

## 说明

- `Notification({ variant })` 的 `variant` 取值 `info/success/warning/error`；旧 `type` 参数已废弃，过渡期仍可用
