# Message 消息

全局消息提示。

## 用法

```js
import { YdMessage } from "yd-admin";
YdMessage.success("操作成功");
```

## 方法

| 方法名  | 说明     |
| ------- | -------- |
| success | 成功消息 |
| error   | 错误消息 |
| warning | 警告消息 |
| info    | 提示     |
| loading | 加载中   |

## 说明

- 支持对象调用 `YdMessage({ content, variant })`，`variant` 取值 `info/success/warning/error`；旧 `type` 参数已废弃，过渡期仍可用
- Message 使用单例模式，整个应用只有一个实例
- 直接挂载组件，无需包装组件
- 支持链式调用
