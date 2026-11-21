---
title: 快速入门
description: yd-admin 安装与快速上手指南
---

# 快速入门

本文档将帮助你快速了解如何在项目中使用 yd-admin 组件库。

## 环境要求

- **Node.js**: `^22.18.0 || ^24.11.0 || >=26.0.0`（与工具链 `vite-plus` 的 `engines` 一致，见 `package.json`）
- **Vue**: 3.5.0 或更高版本
- **TypeScript**: 5.0.0 或更高版本（推荐）

## 安装

使用你喜欢的包管理器安装 yd-admin：

::: code-group

```bash [pnpm]
pnpm add yd-admin
```

```bash [npm]
npm install yd-admin
```

```bash [yarn]
yarn add yd-admin
```

```bash [bun]
bun add yd-admin
```

:::

## 引入样式

在项目的入口文件中引入 yd-admin 的样式文件：

```typescript
import "yd-admin/style.css";
```

### 按需样式（可选）

整包 `style.css` 之外，样式还按组件拆分为独立子路径（`yd-admin/styles/*.css`），
配合按需引入可以只下载用到的组件样式；`tokens.css` 含设计令牌，是所有组件样式的
前置依赖：

```typescript
import "yd-admin/tokens.css";
import "yd-admin/styles/button.css";
import "yd-admin/styles/input.css";
```

> 手写组件样式清单容易漏依赖（组件内部还依赖其它组件的样式）。
> 推荐用 `YdAdminResolver`（unplugin 自动导入）时开启样式注入，或直接引整包
> `style.css`。各入口的样式闭包规模见 [Tree-shaking 指南](./tree-shaking.md)。

## 使用方式

### 完整引入

如果你想一次性引入所有组件，可以使用完整引入方式：

```typescript
import { createApp } from "vue";
import YdAdmin from "yd-admin";
import "yd-admin/style.css";
import App from "./App.vue";

const app = createApp(App);
app.use(YdAdmin);
app.mount("#app");
```

### 按需引入（推荐）

为了获得更好的 tree-shaking 效果，推荐按需引入：

```typescript
import { YdButton, YdInput, YdSelect } from "yd-admin";
import "yd-admin/style.css";
```

### 按模块引入

你也可以按功能模块引入组件：

```typescript
// 只引入基础组件
import { YdButton, YdInput } from "yd-admin/base";

// 只引入表单组件
import { YdForm, YdFormItem } from "yd-admin/form";

// 只引入布局组件
import { YdLayout, YdSpace } from "yd-admin/layout";

// 只引入数据展示组件
import { YdTable, YdList } from "yd-admin/data-display";
```

## 插件选项

`app.use(YdAdmin, options)` 支持：

| 选项     | 类型            | 默认值     | 说明                                           |
| -------- | --------------- | ---------- | ---------------------------------------------- |
| `size`   | `ComponentSize` | `"medium"` | 全局组件尺寸                                   |
| `locale` | `string`        | `"zh-CN"`  | 默认语言（传了 `i18n` 时语义见下）             |
| `i18n`   | `HostI18n`      | —          | 复用宿主已有的 vue-i18n 实例（见下「国际化」） |

### 国际化

**不传 `i18n`**：组件库会**自建**一个 vue-i18n 实例。
（`vue-i18n` 是**可选** peer 依赖；未安装时自动回落到内置文案，界面不会显示 key 原文。）

```typescript
app.use(YdAdmin, { locale: "en-US" });
```

**传 `i18n`**：宿主应用已有自己的 vue-i18n 实例时，复用它可以避免「一个 app 里两套 i18n」。
组件库会把自带语言包 **合并**（`mergeLocaleMessage`）进该实例，语言状态与宿主共用同一份，
并且**不会**再安装第二个实例：

```typescript
import { createI18n } from "vue-i18n";

const i18n = createI18n({ legacy: false, locale: "zh-CN" });
app.use(i18n); // 宿主先装自己的
app.use(YdAdmin, { i18n });
```

> ⚠️ 传了 `i18n` 后，`locale` 选项**只有显式传入时**才会覆盖宿主的当前语言；不传则**沿用**
> 宿主已有的语言（否则「宿主用 fr-FR」会被悄悄改回 `zh-CN`）。
> 合并一律走 `mergeLocaleMessage`（**不**用 `setLocaleMessage`），故不会清掉宿主同语言的既有文案。

### 语言包按需装载

组件库**只把默认语言（`zh-CN`）打入入口产物**，其余语言包（`zh-Hant` / `en-US`）
在切换到该语言时经动态 import 按需装载并合并进实例（`mergeLocaleMessage`），
装载完成后使用这些文案的组件自动重渲染。因此：

- 只用中文的应用不为其他语言支付包体（根入口入场成本因此下降约 39%）；
- **无 vue-i18n 的降级场景**（未安装 peer 依赖）下，切到非默认语言的**瞬间**
  组件可能先显示键名或默认语言文案，语言包装载完成后自动恢复——如果对瞬时
  文案有要求，请先 `await changeLocale(target)` 再渲染业务内容。

#### 内置语言包

| locale    | 语言     | 说明                                                           |
| --------- | -------- | -------------------------------------------------------------- |
| `zh-CN`   | 简体中文 | **基准包**，key 集合以它为准                                   |
| `zh-Hant` | 繁體中文 | 由简体包按**字符级**转换（OpenCC `s2t`）生成，不含地区特定用词 |
| `en-US`   | English  | —                                                              |

```typescript
import { supportedLocales, changeLocale } from "yd-admin";

await changeLocale("zh-Hant"); // 运行期切换；会同步 <html lang>
```

新增语言包 = **放一个文件 + 登记一条**：把 `src/locales/langs/<locale>.json` 放进目录即被
自动加载、并自动纳入 key 一致性校验（`scripts/check-locales.js` 的语言列表是**发现**出来的，
不是写死的），再在 `supportedLocales` 里补一条 `{ label, value }` 即可。

> ⚠️ `zh-Hant` 用**文字**子标签而不是地区子标签（`zh-TW` / `zh-HK`）：内容由字符级转换产出，
> 不含地区特定用词，文字标签才是对内容的准确描述。需要某地区的用词请**另开地区包**。

## TypeScript 支持

yd-admin 完全使用 TypeScript 编写，开箱即用的类型支持：

```vue
<script setup lang="ts">
import { ref } from "vue";
import { YdButton, YdInput } from "yd-admin";

const value = ref("");

function handleClick() {
  console.log("Button clicked!");
}
</script>

<template>
  <YdInput v-model="value" placeholder="请输入" />
  <YdButton @click="handleClick">提交</YdButton>
</template>
```

## 第一个组件

让我们创建一个简单的表单来验证安装是否成功：

```vue
<script setup>
import { ref } from "vue";
import { YdForm, YdFormItem, YdInput, YdButton, YdSelect } from "yd-admin";

const form = ref({
  name: "",
  region: "",
});

const options = [
  { label: "北京", value: "beijing" },
  { label: "上海", value: "shanghai" },
  { label: "广州", value: "guangzhou" },
];

function handleSubmit() {
  console.log("Form data:", form.value);
}
</script>

<template>
  <YdForm :model-value="form">
    <YdFormItem label="姓名" prop="name">
      <YdInput v-model="form.name" placeholder="请输入姓名" />
    </YdFormItem>
    <YdFormItem label="地区" prop="region">
      <YdSelect v-model="form.region" :options="options" placeholder="请选择地区" />
    </YdFormItem>
    <YdFormItem>
      <YdButton variant="primary" @click="handleSubmit">提交</YdButton>
    </YdFormItem>
  </YdForm>
</template>
```

## 下一步

- 阅读 [项目介绍](/guide/introduction) 了解更多设计理念
- 查看 [Design Token](/guide/design-tokens) 了解主题定制
- 浏览 [组件](/components/button) 文档查看所有可用组件

## 常见问题

### 样式没有生效？

确保在入口文件中引入了 `yd-admin/style.css`：

```typescript
import "yd-admin/style.css";
```

### TypeScript 类型报错？

确保你的 TypeScript 版本 >= 5.0，并且 `tsconfig.json` 中启用了 `moduleResolution: "bundler"` 或 `"node16"`：

```json
{
  "compilerOptions": {
    "moduleResolution": "bundler"
  }
}
```

### 按需引入没有生效？

确保你使用了支持 tree-shaking 的打包工具（如 Vite、Webpack 5），并且没有配置 `transpileDependencies` 排除 yd-admin。
