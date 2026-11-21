---
layout: home

hero:
  name: "YD Admin"
  text: "Vue 3 后台管理组件库"
  tagline: "轻量、高效、主题可定制"
  actions:
    - theme: brand
      text: "开始使用"
      link: "/components/button"
    - theme: alt
      text: "查看组件"
      link: "/components/button"

features:
  - title: "轻量高效"
    details: "基于 Vue 3 + TypeScript，体积小，性能卓越"
  - title: "主题可定制"
    details: "支持自定义主题变量，灵活适应不同设计需求"
  - title: "类型安全"
    details: "完整的 TypeScript 类型定义，编辑器友好"
---

# YD Admin

YD Admin 是一个基于 Vue 3 的后台管理框架通用组件库，旨在提供轻量、高效、主题可定制的 UI 解决方案。除通用后台管理组件外，还内置 **30+ AI / 智能对话组件**（Chat、Copilot、流式渲染、工具调用、推理链路、知识图谱、语音输入等），可快速搭建 AI 助手类应用。

## 特性

- 🚀 轻量级、高性能
- 🎨 强大的主题定制能力
- 📦 按需加载
- 🛡️ 完整的 TypeScript 类型
- 🌐 国际化支持（zh-CN / en-US / zh-Hant）
- 🤖 内置 AI 对话组件：Chat / Copilot / 流式渲染 / 工具调用 / 知识图谱等

## 更新日志

近期重点：

- 代码高亮引擎统一切换为 shiki，移除 highlight.js 依赖（v0.5.0）
- 表格综合审计结案；事件审计补齐「文档承诺但未发射」的死事件
- `pnpm guard` 门禁扩展至 22 项检查（含类型导出闭包、测试质量冻结）
- 组件属性表全量覆盖，docs 侧新增独立 `vue-tsc` 类型门禁

> 完整版本历史（含每次发版的详细修复与测试记录）见仓库根目录 `CHANGELOG.md`。

## 安装

```bash
pnpm add yd-admin
```

## 快速开始

```vue
<script setup>
import { YdButton } from "yd-admin";
import "yd-admin/style.css";
</script>

<template>
  <YdButton variant="primary">主要按钮</YdButton>
</template>
```
