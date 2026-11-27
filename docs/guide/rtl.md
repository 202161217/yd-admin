# RTL（从右到左）支持

> 状态：**CSS 层已完成**（逻辑属性迁移 100%），**JS 方位映射已接线**（浮层 / 抽屉 / 标签栏滚动）。
> 表格横向虚拟滚动是**已知限制**，见文末。

## 快速开始

```vue
<YdConfigProvider text-direction="rtl">
  <App />
</YdConfigProvider>
```

`textDirection` 接受 `"ltr"`（默认）| `"rtl"`，会做两件事：

1. 渲染到 Provider 根元素的 `dir` 属性；
2. **同步到 `<html dir>`** —— 这一条是必须的，原因见下节。

卸载时会把 `<html dir>` 还原成挂载前的值，不会污染宿主页面。

## 为什么必须同步到 `<html>`

`[dir]` 是**祖先选择器**，而本库有 30 处 `<Teleport to="body">`。Teleport 出去的
节点在 DOM 上不再是 Provider 的后代，`[dir="rtl"]` 对它们完全失效。

实测（happy-dom）：

```
YdTooltip 弹层挂载后 closest('[data-theme="dark"]')  ===  null
```

也就是说**暗色主题在 Teleport 浮层上本来就是丢的**（`tooltip.css` 的
`[data-theme="dark"] .yd-tooltip` 从来没生效过）。RTL 会原样重演这个问题，
所以方向走 `<html>` 这条路 —— 所有节点都是 `<html>` 的后代。

库内既有先例：`changeLocale()` 同步 `<html lang>`（`src/locales/index.ts`）。

> `provide` / `inject` **不受** Teleport 影响（Vue 的组件树没变），
> 所以 `useDirection()` 在浮层组件里能正常读到 `textDirection`。

## 多实例：`<html dir>` 是一份全局状态

`<html dir>` 是**全局唯一属性**，而 `YdConfigProvider` 可以有任意多个实例：
嵌套布局（外壳 LTR + 内容区 RTL）、微前端分区各包一层、弹层里再包一层。

每实例各持一份「挂载前原值」的快照会互相覆盖 —— 实测三种错法：

| 场景                                | 错误表现                                         |
| ----------------------------------- | ------------------------------------------------ |
| 内层 RTL 卸载，外层仍是 RTL         | 方向被残留的旧值改掉                             |
| 两个 RTL Provider，**先卸载**的那个 | 整站方向提前变回 LTR（「关一个弹窗方向就变了」） |
| 最后一个卸载后                      | 残留上一个实例写的值                             |

实现上是一个**模块级方向栈**（`src/composables/use-html-direction.ts`，与
`useEscapeLayer` 同构）：只有栈顶层决定 `<html dir>`，出栈后由新栈顶重新应用，
栈空时才还原到**首个实例挂载前**的原值。

```ts
// 内部用法（YdConfigProvider 已封装，通常不需要自己调）
useHtmlDirection(() => props.textDirection);
```

> 若你在同页挂载多个 `YdConfigProvider`，`<html dir>` 由**最后挂载**的那个决定；
> 它卸载后回落到上一个仍在的实例，全部卸载后恢复挂载前的值。不需要手动清理。

`textDirection: "ltr"` 的语义是**移除属性**（让样式表默认 LTR 生效），而不是写
`dir="ltr"` —— 后者会让 `[dir="ltr"]` 选择器意外命中。

## CSS 层：逻辑属性

全库 CSS 已迁移到 [CSS Logical Properties](https://developer.mozilla.org/docs/Web/CSS/CSS_logical_properties_and_values)：

| 物理属性                        | 逻辑属性                                     |
| ------------------------------- | -------------------------------------------- |
| `margin-left` / `padding-right` | `margin-inline-start` / `padding-inline-end` |
| `border-left` / `border-right`  | `border-inline-start` / `border-inline-end`  |
| `border-top-left-radius`        | `border-start-start-radius`                  |
| `text-align: left`              | `text-align: start`                          |
| `left` / `right`                | `inset-inline-start` / `inset-inline-end`    |
| `float: right`                  | `float: inline-end`                          |

**在 LTR 下这些与物理属性严格等价**，前提有两条，由守卫硬性拦截：

1. 全库不使用 `writing-mode`（保持默认 `horizontal-tb`）；
2. CSS 里不出现 `direction: ltr|rtl`（方向只由 `dir` 属性控制）。

例外走 `scripts/check-rtl-physical.js` 的 `DIRECTION_ALLOWLIST`（目前 2 项，都是代码块强制 LTR）。

### 新增样式时

`scripts/check-rtl-physical.js`（`pnpm guard` 的一部分）**冻结了存量债务，只允许收缩**。
新写 `margin-left` / `left:` / `text-align: left` 会直接失败，请改用逻辑属性。

基线现状：**3 处 / 2 文件**（`copilot.css` 2 处、`source-panel.css` 1 处），
全部是 `translateX(±100%)` 驱动的滑入面板 —— 锚点必须与位移方向同侧，
改逻辑属性会让面板从错误的一侧飞入。

### 三类自动豁免（不是欠债）

1. **对称块**：`left: 0; right: 0` **同值**。RTL 下结果相同。
   （`left: auto; right: 12px` 这类**不是**对称，会被要求迁移。）
2. **居中块**：含 `left: 50%` / `right: 50%`。整块豁免 —— 气泡箭头用
   `border-left: none` + `rotate(45deg)` 拼出来，那两条边是**几何**不是方向。
3. **显式方向修饰类**：选择器带 `--left` / `--right`（`.yd-drawer--left`）。
   方向由 prop 值决定，CSS 保持物理是正确的。

## JS 层：方位名映射

`useDirection()` 提供：

```ts
const { textDirection, isRtl, dirSign, mirrorSide } = useDirection();
```

`mirrorPlacement(placement, isRtl)` 是纯函数，把 12 方位 placement 按方向镜像：

| LTR                   | RTL                   |
| --------------------- | --------------------- |
| `left` / `left-start` | `right` / `right-end` |
| `bottom-start`        | `bottom-end`          |
| `top`                 | `top`（主轴不变）     |

**已接线的位置**：

- `usePopperPosition` → tooltip / popover / popconfirm / inline-citation 的 placement
- `YdDrawer` 的 `placement` 类名
- `YdTabBar` 的 `translateX` 符号与左右箭头显隐
- `YdMenu` 子菜单的展开侧（`submenuPositions` 同时记录 `left` 与 `rtlRight`）

**未接线（不需要）**：所有 `getBoundingClientRect()` 定位数学。物理坐标在 RTL 下本来就是对的，
需要改的只是「用户说 left 时该给哪个物理侧」这层语义。

### 表格固定列

`useTableFixed` 输出 `insetInlineStart` / `insetInlineEnd` 而不是 `left` / `right`，
浏览器自动镜像。`Column.fixed` 是**用户意图**（钉在起始侧），不是物理侧。

## 已知限制

### 表格横向虚拟滚动

`useTableVirtual` / `useTableVirtualX` 读 `el.scrollLeft` 做可视区间计算。
RTL 下各浏览器语义不一致（Chrome/FF 为负值、Safari 从 max 递减），
没有低成本跨浏览器归一化方案，**未做适配**。

影响范围：`virtualScroll` + 横向溢出的宽表在 RTL 下可视区间可能不准。
固定列本身（`position: sticky` + 逻辑 inset）仍正常工作。

### Canvas / SVG 坐标系

`flow-chart` / `knowledge-graph` / `chart` / `watermark` / `captcha` 的画布内部
**保持物理坐标系**（不镜像）。这是有意的：镜像一张图的坐标系会让所有
节点坐标、连线路径、拖拽手感全部反直觉。只镜像它们的 UI 外壳（工具栏、属性面板）。

### 无逻辑等价物的 11 处

`linear-gradient(to right|left)`（8 处）· `box-shadow: inset 3px 0`（2 处）·
`background-position: right top`（1 处）—— CSS 没有对应的逻辑语法。
这些在 RTL 下仍是 LTR 视觉，属可接受的细节偏差。

## 浏览器支持

逻辑属性需要：

- Chrome / Edge **87+**（`border-start-start-radius` 等圆角逻辑属性要 **89+**）
- Safari **15+**（完整支持）
- Firefox **66+**

本库构建目标是 Vite 的 `baseline-widely-available`（chrome111 / safari16.4），
**不会**对逻辑属性做降级 —— 因此 `dist/style.css` 里是逻辑属性原文，
由消费者的 bundler 按自己的 target 决定是否降级。

> ⚠️ 如果你的构建目标低于 Chrome 107 / Safari 16，lightningcss 等工具会生成
> `:lang(ar)` 形式的 polyfill 分支 —— 它按**语言**判定方向，中文 UI + `dir="rtl"`
> 会被判成 LTR，**看起来做了 polyfill 实际完全不生效**。这种情况下建议提高基线，
> 或自行补一层 `[dir="rtl"]` 覆盖。
