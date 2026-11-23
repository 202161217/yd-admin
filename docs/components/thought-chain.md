# YdThoughtChain

线性思维链步骤条：以时间线呈现「思考步骤」，节点按状态着色（pending 灰 / running 蓝脉冲 / success 绿 / error 红），支持 children 嵌套。对标 Ant Design X 的 ThoughtChain 组件。

## 用法

```vue
<YdThoughtChain :items="items" title="推理过程" />
```

```ts
import type { ThoughtNode } from "yd-admin";

const items: ThoughtNode[] = [
  {
    id: "1",
    title: "分析需求",
    status: "success",
    children: [{ id: "1-1", title: "拆解任务", status: "running" }],
  },
  { id: "2", title: "生成代码", status: "error" },
];
```

## Props

| 属性  | 类型            | 说明     |
| ----- | --------------- | -------- |
| items | `ThoughtNode[]` | 节点列表 |
| title | `string`        | 标题     |

## ThoughtNode 字段

| 字段        | 类型            | 说明                                                                 |
| ----------- | --------------- | -------------------------------------------------------------------- |
| id          | `string`        | 唯一标识（必填）                                                     |
| title       | `string`        | 节点标题（必填）                                                     |
| description | `string`        | 描述文本，存在时标题右侧出现展开/收起按钮                            |
| status      | `ThoughtStatus` | 节点状态，决定状态点颜色与动效                                       |
| icon        | `string`        | 节点图标名（见 icon registry），渲染在状态点与标题之间；不传则不占位 |
| children    | `ThoughtNode[]` | 子节点，递归渲染为嵌套列表                                           |

```ts
const items: ThoughtNode[] = [{ id: "1", title: "检索资料", status: "success", icon: "search" }];
```

## 状态色

pending 灰、running 蓝脉冲（呼吸动画）、success 绿、error 红；`prefers-reduced-motion` 下关闭动画。
