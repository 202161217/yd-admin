# YdMessage 评估报告

## 基本信息

- 路径: src/components/feedback/message/
- 复杂度: 中
- 评分: 87%B (13/15)

## 1. UI 评估 (15%)

- 状态样式: hover 半透明
- CSS 变量: 支持
- 评分: 12/15

## 2. API 评估 (25%)

- Props: type, duration, closeable, icon
- Emits: close
- 评分: 21/25

## 3. 逻辑评估 (20%)

- 函数式调用, 正确处理 unmount
- 评分: 17/20

## 4. 安全性评估 (15%)

- v-html 无风险, 内容安全
- 评分: 14/15

## 5. 性能评估 (15%)

- remove 正确清理 DOM
- 评分: 13/15

## 6. 代码质量 (10%)

- TypeScript 类型完整
- 评分: 10/10

## 问题

- P1: 缺 keyboard dismiss 支持
