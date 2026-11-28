## 变更说明

<!-- 简述这个 PR 做了什么、为什么需要它 -->

## 关联 Issue

<!-- 例如 Closes #123；没有则写「无」 -->

## 变更类型

- [ ] Bug 修复
- [ ] 新功能 / 新组件
- [ ] 重构（无行为变化）
- [ ] 文档
- [ ] 测试 / 工程配置

## 检查清单

- [ ] 已对**所有改动文件**（含新增 `.md`）运行 `vp fmt`
- [ ] `pnpm check` 通过（lint + 格式 + 22 项守卫）
- [ ] `pnpm validate:types` 通过
- [ ] 涉及文档示例时 `pnpm validate:types:docs` 通过
- [ ] `pnpm test` 全量通过（若只跑了 `pnpm test:related`，请在此说明原因）
- [ ] 组件新增/删除内部 `Yd*` 依赖后已运行 `pnpm styles:build`
- [ ] 组件 API 变更已同步文档属性表 / 事件 / 插槽 / 方法
- [ ] 新增组件页已同步 `docs/.vitepress/config.ts` 侧边栏
- [ ] 未提交 `dist/`、`coverage/`、`.env` 与 AI 会话产物

## 验证方式

<!-- 跑了哪些命令、结果如何；涉及 UI 时说明是否做过浏览器实测 -->

## 兼容性影响

<!-- 是否改变公开 API / 默认行为 / 样式渲染；没有则写「无」 -->
