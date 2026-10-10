---
title: 快速入门
description: yd-admin 安装与快速上手指南
---

# 快速入门

本文档将帮助你快速了解如何在项目中使用 yd-admin 组件库。

## 环境要求

- **Node.js**: 18.0.0 或更高版本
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
