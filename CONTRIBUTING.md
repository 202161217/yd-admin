# 贡献指南

感谢你愿意为 yd-admin 做贡献。本仓库的构建与质量保障基于本地工具链，请先读完「环境」与「提交前」两节。

## 环境

| 项      | 要求                                                                  |
| ------- | --------------------------------------------------------------------- |
| Node.js | `^22.18.0 \|\| ^24.11.0 \|\| >=26.0.0`（见 `package.json` `engines`） |
| pnpm    | `11.16.0`（`packageManager`，建议 `corepack enable`）                 |
| 工具链  | Vite+ CLI `vp`（本仓库的 `check` / `fmt` / `pack` / `test` 均经由它） |

```bash
corepack enable
vp install          # 或 pnpm install
```

`prepare` 脚本会执行 `vp config && simple-git-hooks` 并安装本地 git hooks。若你不希望安装，可自行运行 `pnpm git-hooks:clean`，但提交前请手动跑完下面的检查链。

## 提交前检查

```bash
vp fmt <改动文件>          # 新增 .md / .vue / .ts / .css 也必须格式化，否则 vp check 会红
pnpm check                 # lint + 格式检查 + 静态守卫（清单见 AGENTS.md）
pnpm validate:types        # 库源码 vue-tsc
pnpm validate:types:docs   # 文档示例与 playground vue-tsc
pnpm test                  # 全量测试（基线耗时见 AGENTS.md，提交前建议跑）
```

日常小改动可用 `pnpm test:related <changed-src-file>` 只跑受影响的测试文件，但**全量 `pnpm test` 是唯一门禁**，related 绿不等于全绿。

> 当前 `pre-commit` hook 会串行执行 `pnpm check && pnpm validate:types && pnpm test`，耗时较长，请预留时间。

## 编码约定

- **单源规则**：命令清单、守卫列表、体积/覆盖率等实测基线只在根目录 `AGENTS.md` 维护，不要在 README 或其他文档里复制数字。
- 组件命名、注册、导出需一致；`pnpm guard` 会静态校验 barrel 导出与注册数组。
- 组件新增或删除内部 `Yd*` 依赖后，**必须**运行 `pnpm styles:build`，否则 `check-registration` 的样式清单新鲜度检查会失败。
- 新增组件页需同步 `docs/.vitepress/config.ts` 侧边栏（双向守卫：`pnpm guard:docs-sidebar`）。
- 组件文档的属性表、事件、插槽与方法由守卫比对源码；改 API 时文档要一起改。
- 设计 token 需成对命名（`-fg` / `-bg`）并满足对比度要求（`pnpm guard:contrast`）。
- 不要提交 `dist/`、`coverage/`、`.env` 及任何 AI 工具会话产物（已在 `.gitignore` 中）。

## 提交与 PR

- 提交信息使用约定式前缀：`feat` / `fix` / `refactor` / `test` / `docs` / `chore`，可带作用域，例如 `feat(upload): 支持图片卡片模式`。
- 提交走 `pnpm commit -m "..."`：固定提交身份（详见 [CODING_STANDARDS.md](./CODING_STANDARDS.md) §5.3）。
- 一个 PR 聚焦一件事；涉及行为变化时补充或更新对应测试与文档。
- PR 描述请说明动机、改动范围、验证方式与可能的兼容性影响，并完成模板中的检查清单。
- 新增 `docs/**` 下的 Markdown 会被 oxfmt 检查；提交前记得 `vp fmt`。

## 贡献许可

- 你提交的代码、文档与其它内容，视为按本项目的 [MIT License](./LICENSE) 授权给本项目及所有使用者。
- 请只提交你有权提交的内容；引入第三方代码、图片、字体或文案时，必须在 PR 中说明来源与许可证，并确认与 MIT 兼容。
- 请勿提交从其他项目复制但未注明来源的代码，也不要提交你无权再许可的私有代码。
- 你保留自己贡献的版权；本项目不会因合并 PR 而取得你的版权，但有权按 MIT 许可证分发你的贡献。

> 如果你代表公司或其他组织贡献，请确认你已获得该组织的授权。

## 报告问题

- 功能缺陷与需求 → 使用 `.github/ISSUE_TEMPLATE/` 中对应的模板。
- **安全漏洞 → 不要公开提交**，按 [SECURITY.md](./SECURITY.md) 的私下渠道报告。
