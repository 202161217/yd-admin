# 可访问性（a11y）普查报告

> 日期：2026-08-29 ｜ 对应综合方案 F 维度（P5）
> 对标：WAI-ARIA APG patterns（Element Plus / Ant Design Vue 同期基线）

## 一、普查数据（脚本统计）

- `role=` 属性使用：覆盖 dialog、radiogroup、radio、listbox、option 等模式（新增组件已内置）
- `aria-*` 属性使用：aria-modal、aria-labelledby、aria-checked、aria-selected、aria-label、aria-expanded、aria-invalid 等
- `@media (prefers-reduced-motion: reduce)` 已在 `tokens/animation.css` 全局生效

## 二、已覆盖项（本次新增组件按基线一次做对）

| 组件           | 模式                                                               | 状态        |
| -------------- | ------------------------------------------------------------------ | ----------- |
| YdModal        | `role="dialog"` + `aria-modal` + ESC 关闭 + 聚焦管理（useOverlay） | ✅          |
| YdSegmented    | radiogroup/radio + aria-checked + 方向键导航                       | ✅ 本批新增 |
| YdMention      | listbox/option + aria-selected + 键盘导航                          | ✅ 本批新增 |
| YdDescriptions | 结构化 label/content 对                                            | ✅ 本批新增 |
| YdTable        | 表头排序按钮 aria-label、汇总行 aria-rowindex                      | ✅ 本批增强 |
| YdInputTag     | 移除按钮 aria-label（i18n）                                        | ✅ 本批新增 |

## 三、存量 gap 清单（后续批次逐项修复）

| #   | 项                          | 现状                                                                                    | 动作 |
| --- | --------------------------- | --------------------------------------------------------------------------------------- | ---- |
| F1  | Modal/Drawer 焦点圈闭       | ✅ 已修复：共享 `use-focus-trap` 抽取并接入 Modal/Drawer（Tab 循环 + 打开聚焦首个元素） |
| F2  | Dropdown 触发器 aria        | ✅ 复核已合规（aria-expanded + has-haspopup + role=menu/separator）                     |
| F3  | Tabs/TabBar roving tabindex | ✅ 复核已合规（role=tab + aria-selected + tabindex roving）                             |
| F4  | FormItem 错误关联           | ✅ 已修复：错误行生成固定 id，content 容器 aria-describedby + aria-invalid              |
| F5  | Slider 值语义               | ✅ 复核已合规（role=slider + aria-valuenow/min/max/valuetext）                          |
| F6  | Table 排序                  | ✅ 已修复：三处排序表头补 aria-sort（ascending/descending）                             |

> 执行策略：每完成一项在本表打勾；新增组件设计文档强制包含 a11y 节（D3 基线第 9 条）。
