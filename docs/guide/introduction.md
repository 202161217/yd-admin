---
title: 项目介绍
description: 了解 yd-admin 的设计理念和特性
---

# 项目介绍

yd-admin 是一个基于 Vue 3 的后台管理框架通用组件库，旨在为开发者提供高质量、类型安全、易于定制的 UI 组件。

## 设计理念

### 🎯 简洁至上

我们相信好的 API 应该是直观的。yd-admin 的每个组件都遵循"最少配置"原则，让你专注于业务逻辑而非 UI 细节。

### 🎨 主题定制

通过三层 Design Token 架构，你可以轻松定制整个组件库的视觉风格，包括颜色、间距、圆角等。

```
Component Tokens → Semantic Tokens → Primitive Tokens
```

### ⚡ 性能优先

- **Tree-shaking**: 按需引入，只打包使用的组件
- **虚拟滚动**: 大数据量场景下保持流畅
- **懒加载**: 图片、图表等重型组件支持懒加载

### 🔒 类型安全

完整的 TypeScript 类型定义，提供出色的 IDE 支持和编译时检查。

## 组件分类

yd-admin 提供 110+ 个组件，覆盖后台管理系统的所有常见场景：

### 基础组件

按钮、输入框、选择器、开关、复选框等基础表单控件。

### 数据展示

表格、列表、卡片、图表、时间线等数据展示组件。

### 反馈组件

对话框、抽屉、消息提示、通知等用户反馈组件。

### 布局组件

页面布局、栅格、间距、分割线等布局工具。

### 导航组件

菜单、标签页、面包屑、分页等导航组件。

### 表单组件

表单、表单项、动态表单、筛选条件等表单相关组件。

### 配置组件

全局配置、主题切换等配置管理组件。

### AI 组件

聊天气泡、会话容器、流式文本等 AI 对话相关组件。

## 技术栈

- **Vue 3**: Composition API + `<script setup>`
- **TypeScript**: 完整类型支持
- **CSS Variables**: 运行时主题切换
- **Vite+**: 现代化构建工具

## 浏览器支持

| 浏览器  | 版本          |
| ------- | ------------- |
| Chrome  | 最近 2 个版本 |
| Firefox | 最近 2 个版本 |
| Safari  | 最近 2 个版本 |
| Edge    | 最近 2 个版本 |

## 许可证

yd-admin 以 **MIT License** 发布，Copyright © 2026 JYD。你可以商用、修改、闭源分发，但必须保留版权声明与许可声明；软件不提供任何担保。

- 完整许可文本：[LICENSE](https://github.com/202161217/yd-admin/blob/main/LICENSE)
- 许可范围、品牌与再分发注意事项：[开源许可](./license)
- 第三方组件版权与许可证：[THIRD-PARTY-NOTICES.md](https://github.com/202161217/yd-admin/blob/main/THIRD-PARTY-NOTICES.md)
