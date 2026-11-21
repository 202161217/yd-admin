---
name: 集成问题
about: 在集成 yd-admin 到项目时遇到的问题
title: "[Integration] "
labels: integration
assignees: ""
---

## 集成方式

- [ ] 完整引入 (`app.use(YdAdmin)`)
- [ ] 按需引入 (`import { YdButton } from "yd-admin"`)
- [ ] 自动导入 (unplugin-vue-components + resolver)

## 环境信息

- yd-admin 版本: [例如 0.1.22]
- 构建工具: [Vite / Vite+ / Webpack]
- Node 版本:
- 包管理器: [pnpm / npm / yarn]

## 问题描述

清晰简洁地描述你遇到的问题。

## 复现步骤

1. 用你的包管理器安装（如 `pnpm add yd-admin` / `npm install yd-admin`）
2. 在代码中引入 `...`
3. 运行你的应用的 dev / build 命令
4. 看到错误

## 错误信息

```
粘贴完整的错误信息或控制台输出
```

## 项目配置

```ts
// vite.config.ts / package.json 相关配置
```

## 额外信息

在此添加关于集成问题的其他上下文。
