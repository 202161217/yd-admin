# yd-admin P0–P2 综合整改计划

> 制定日期：2026-11-10 · 基线 HEAD：`4950c66` · 分支：`master`
> 本文是**计划**，不含已执行的修复。所有数字来自本次只读排查（未改动源码、未重建产物）。
> 工作区现状：有未跟踪目录 `.workbuddy/`（本次分析产出，见 T10），其余干净。

---

## 0. 排查结论：计划的证据基础

### 0.1 P0 — 构建产物与门禁可信度

| #   | 证据                                                                                                                                                                                                                                                                                     | 结论                                                                                                                                                                                                       |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | `validate:entry-closure` 实跑失败：13/14 入口超基线，根入口 2397→2410 KB、`form/index` +11 KB，其余多为 `+0 KB`                                                                                                                                                                          | 判定是**字节级严格 `>`**（`v.bytes > base.bytes`），+1 字节即红。多数入口只是 <1 KB 的微增，不是引入重依赖                                                                                                 |
| E2  | 基线测于 2026-11-03，`dist/` 最新文件时间 2026-11-06 00:26                                                                                                                                                                                                                               | 中间夹着 13 个提交 / 106 个 `src` 文件改动，即 0.5.1 全量合规整改（107 文件 / +1104 −776）与 playground 迁移；`package.json` 在该窗口内**无新增运行时依赖**                                                |
| E3  | `src/` 有 141 个文件晚于 2026-11-06，最新 2026-11-09 20:48                                                                                                                                                                                                                               | 当前 `dist/` 是「半旧产物」：既非基线时产物，也非最新源码产物。任何归因结论都必须先重建                                                                                                                    |
| E4  | `readPackEntries()` 正则只解析出 **14** 个 JS 入口；`vite.config.ts` 实际有 17 个 `pack.entry`（16 个 JS + 1 个 CSS）。`data-display/knowledge-graph`、`engines/kg-force` 因写成多行 `resolve(\n root,\n "path",\n)` 带尾逗号而**静默漏解析**；两者在 `dist/` 中确实存在（392 B / 68 B） | 守卫存在覆盖盲区：门禁「绿」时也未监控这两个入口。基线同样只有 14 项，掩盖了这个缺口                                                                                                                       |
| E5  | `pnpm build` = `vp pack && node scripts/build-styles.mjs`；`pack.exports: true` 会**完整重写** `package.json` 的 `exports`；`build-styles.mjs` 会重写 `src/resolver/style-map.generated.ts`、重新注入 CSS 子路径、并调 `vp fmt` 格式化生成文件                                           | 两个**被 git 跟踪**的文件会被构建改写。重建后必须审查 diff，不能当无害副作用丢弃。`prepublishOnly` 用 `vp pack --clean`（清 dist），`build` 用 `vp pack`（不清），残留 chunk 会让 `size-report` 文件数虚高 |
| E6  | `CODING_STANDARDS.md` §6.2 与 `README.md`「构建发布」都写 `vp pack`；`AGENTS.md` 明确「单独跑 `vp pack` 不产出按需 CSS，也不注入 CSS 的 `exports` 子路径，必须走 `pnpm build`」                                                                                                          | **照现有发布文档操作，会发布缺 `dist/tokens.css`、缺 155 个 `dist/styles/*.css`、缺 CSS 导出子路径的残缺包**。这是本次排查发现的最高风险项                                                                 |

### 0.2 P1 — 文档一致性与 demo 门禁缺口

| #   | 证据                                                                                                                                                                                                                            | 结论                                                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E7  | 11-06 的三个提交是有意迁移：`5f2c03e` 删 `apps/demo` 与根 `index.html`、`aa5a962` 新增 playground、`17d7f6b` 同步 `package.json` **删除** `validate:types:demo` 并更新 demo-tags 守卫                                           | 正确动作是**删除文档里的失效条目**，不是补回脚本（demo 已不存在，补脚本无意义）                                                                               |
| E8  | `docs/tsconfig.demos.json` 的 `include` 含 `.vitepress/**/*.vue`；playground 下 14 个 `.vue` 因此已被 `validate:types:docs` 覆盖。`check-demo-tags.js` 已改为扫 `docs/.vitepress/theme/playground/`                             | 类型检查与标签解析已有替代路径，文档写明替代关系即可                                                                                                          |
| E9  | `check-prop-drift.js` 的 `walkFiles` **跳过点目录**；扫描目标 `docs/**/*.vue`（点目录被跳过）+ `apps/**/*.vue`（目录不存在，0 文件）。playground 里共 **446 处** `Yd` 标签用法（123 个按钮、31 个卡片……）                       | **真实门禁缺口**：迁移后 demo 侧属性名漂移防护整体失守。`check-demo-tags` 只查标签能否解析，不查 prop 名；`strictTemplates` 关闭使 `vue-tsc` 也抓不到静态属性 |
| E10 | 活文档失效引用：`agents.md` 第 35/39/40/49/50/57/119/120 行；`README.md` 第 350–358、374 行；`CODING_STANDARDS.md` 第 558/559/574/595 行与 §6.2。`check-prop-drift.js`、`check-matrix-citations.js` 内仍有 `apps/` 死路径与注释 | 影响范围可控；`docs/reviews`、`docs/analysis` 历史文、`CHANGELOG` 历史条目、`.omo/archive` 属**时点记录，不改**                                               |
| E11 | `CHANGELOG.md` 有 `[0.5.1] - 2026-11-06`，最新 tag 为 `v0.5.0`；11-06 之后 30 个提交未记录                                                                                                                                      | 版本、tag、变更日志三者不同步；发版口径需先确认                                                                                                               |
| E12 | 本会话 `npm view yd-admin version` 超时（registry 不可达）                                                                                                                                                                      | 远端版本需在**有网环境**确认，不阻塞其余任务，但阻塞 publish                                                                                                  |

### 0.3 P2 — 质量信号与流程卫生

| #   | 证据                                                                                                                                                       | 结论                                                                                            |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| E13 | `vite.config.ts` 的 `coverage.thresholds` 无 `enabled: true`；无 CI；`coverage/` 报告停在 2026-08-30；`AGENTS.md` 的 88.83/81.82/86.78 是 10-30 手工复测值 | 覆盖率**不是门禁**，仓库已明确降级为本地按需工具；但 `README`「代码质量状态」措辞仍易被读成全绿 |
| E14 | `CODING_STANDARDS.md` §6.3 是 2026-10-13 的明确决策「不接入 CI」，理由充分（Gitee 无 Go 流水线、GitHub Actions 从未触发并已删除）                          | 不推翻该决策；改进方向是把本地链固化，减少漏跑                                                  |
| E15 | `.gitignore` 含 `.workbuddy-ai/` 但**不含** `.workbuddy/`                                                                                                  | 工作区出现未跟踪目录，属卫生问题，非功能问题                                                    |

### 0.4 相比上一轮盘点新增的发现

1. 入口闭包守卫**漏解析 2 个入口**（E4）。
2. 发布文档写的构建命令会产出**残缺包**（E6）。
3. playground 迁移造成**属性漂移守卫覆盖归零**（E9）。
4. `pnpm build` 会改写两个被跟踪文件，重建有副作用（E5）。

这四项把「文档漂移」从文字问题升级为「门禁与发布正确性」问题，因此本计划把发布命令纠错提到 P0、把守卫修复拆成独立任务。

---

## 1. 分级依据

| 级别   | 判据                                                      | 任务                                                          | 阻塞关系                          |
| ------ | --------------------------------------------------------- | ------------------------------------------------------------- | --------------------------------- |
| **P0** | 直接威胁「产物正确性 / 门禁可信度」，或会让下一次发版出错 | T1 守卫解析修复 · T2 安全重建 · T3 基线收敛 · T4 发布命令纠错 | **阻塞发版**；T1→T2→T3 必须串行   |
| **P1** | 不破坏产物，但会持续误导操作、或存在静默的防护缺口        | T5 活文档清理 · T6 playground 属性漂移覆盖 · T7 发版收口      | T5/T6 可并行；T7 依赖 P0 全部完成 |
| **P2** | 长期 hygiene，不影响当前交付                              | T8 覆盖率定位 · T9 本地链固化 · T10 工作区卫生                | 独立，可在发版后做                |

---

## 2. 执行顺序与依赖

```
T1 修守卫解析（含防复发断言）
  └→ T2 备份 + pnpm build + 审查被跟踪文件 diff
       └→ T3 一次性 --report 复核 16 入口 → 决策树 → 一次性 --update-baseline + 归因
T4 发布命令纠错（可与 T1 并行，必须在 T7 之前）

T5 活文档清理 ─┐
T6 playground 守卫 ─┴→ T7 远端版本确认 → 版本号 → CHANGELOG → 完整验证链 → publish + tag

T8 / T9 / T10（独立，不阻塞）
```

**关键顺序决策**：把 T1（守卫修复）放在 T2/T3 之前，是为了让**基线只更新一次**。如果先按旧逻辑更新 14 项基线、再修守卫加入 2 个入口，会产生两次基线变更和两份归因，难以审计。合并后一次 `--update-baseline` 同时完成「收录 2 个新入口」与「收录 0.5.1 合规整改增量」，CHANGELOG 写一条完整归因即可。

---

## 3. 阶段一：P0（阻塞发版）

### T1 · 修复 `check-entry-closure.js` 的入口解析盲区

- **目标**：16 个 JS 入口全部纳入监控，且今后配置写法变化不会静默漏解析。
- **改动**：`scripts/check-entry-closure.js` 的 `readPackEntries()`。
  1. 正则末尾由 `["']\s*\)` 放宽为 `["']\s*,?\s*\)`（容忍多行 `resolve` 的尾逗号）。
  2. **加防复发断言**：用 `pack.entry` 块内 `resolve(` 的出现次数减去 CSS 入口数做交叉校验，解析结果与之不符直接报错退出，不再静默继续。硬编码「16」会随配置漂移，用相对计数。
- **验证**：
  - `node scripts/check-entry-closure.js --report` 应打印 16 行、含 `data-display/knowledge-graph` 与 `engines/kg-force`；
  - 负向验证：临时把 `vite.config.ts` 某入口改成带尾逗号的多行写法，断言仍解析到同一入口数，然后还原。
- **回滚**：单文件 `git checkout -- scripts/check-entry-closure.js`。
- **风险**：低。只读脚本，不碰产物与基线。

### T2 · 安全重建 `dist/`

- **前置**：`git status --short` 记录现状；把 `package.json`、`src/resolver/style-map.generated.ts` 复制到**仓库外**临时目录备份。
- **步骤**：
  1. `pnpm build`（**不是** `vp pack`，理由见 E5/E6）。
  2. `git diff --stat -- package.json src/resolver/style-map.generated.ts` —— 预期可能有变化：`pack.exports` 重写 exports 顺序/内容，`style-map` 因 11-09 的 upload 重构等组件依赖变化而更新。
  3. 若两者有 diff：**作为正式变更保留并纳入提交**（它们是生成物但需要入库，AGENTS.md 明确 `style-map.generated.ts` 提交入库且由 `check-registration` 检查项 5 把关），不要 revert 掉，否则 `pnpm guard` 会立刻报新鲜度漂移。
  4. `pnpm validate:exports` → `pnpm validate:size` → `node scripts/check-entry-closure.js --report`。
- **验收**：`dist/` 最新文件时间 ≥ `src/` 最新文件时间；`dist/tokens.css` 与 `dist/styles/*.css` 存在；exports 校验通过。
- **回滚**：`git checkout -- package.json src/resolver/style-map.generated.ts`；`dist/` 未被跟踪，重新构建即可。
- **风险**：中。`vp pack` 会重写 exports，若手工维护过 CSS 子路径会被抹掉，但 `build-styles.mjs` 会幂等注入回来，需在步骤 2 中确认 `./tokens.css` 与 `./styles/*.css` 仍在。

### T3 · 基线收敛（决策树，不允许直接放宽）

- **前置**：T1 + T2 完成。
- **决策树**（按 `node scripts/check-entry-closure.js --report` 结果）：
  - **A. 全部增量 ≤ 15 KB、模块数不变、无新增裸依赖** → 与 E2 的 0.5.1 合规整改归因吻合，属基线过期。执行 `node scripts/check-entry-closure.js --update-baseline`，在 `CHANGELOG` 记录：「基线重测于 2026-11-10，收录 0.5.1 合规整改增量（13 提交 / 106 src 文件）与 2 个此前漏解析的入口；无新增运行时依赖」。
  - **B. 某入口突增 > 50 KB 或模块数增加** → **不更新基线**。按报告里的 Top 5 模块定位，检查是否新增 `export *` 或重依赖，修 export 结构后回到 T2。
  - **C. 解析出的入口数 ≠ 16** → T1 断言失效，回到 T1。
- **禁止**：修改 `v.bytes > base.bytes` 判定、给基线加容差、用 `--update-baseline` 掩盖未归因的增长。AGENTS.md 的「基线只允许收缩」规则保持。
- **验收**：`pnpm validate:entry-closure` 绿；`scripts/entry-closure-baseline.json` 有 16 项；负向验证（人为把某入口基线下调 10 KB → 立即报红 → 还原）。
- **回滚**：`git checkout -- scripts/entry-closure-baseline.json`。

### T4 · 发布命令纠错

- **改动**（最小、只改活文档）：
  - `CODING_STANDARDS.md` §6.2 第 2 步 `vp pack` → `pnpm build`；§6.1 `vp dev` → `pnpm docs:dev`；第 574 行说明同步。
  - `README.md`「开发预览」`vp dev` → `pnpm docs:dev`；「构建发布」`vp pack` → `pnpm build`。
  - 在 §6.2 补一句约束：`vp pack` 单独跑不产出按需 CSS，发布必须走 `pnpm build`（`prepublishOnly` 已用 `vp pack --clean` + `build-styles.mjs`）。
- **验收**：`grep -n 'vp pack\|vp dev' README.md CODING_STANDARDS.md` 只剩 watch 场景与说明性文字；发布流程指向 `pnpm build`。
- **风险**：低，纯文档。

### 阶段一验收总表

| 命令                            | 期望                                                                                                                      |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`                    | 全绿（22 守卫）                                                                                                           |
| `pnpm validate:types` / `:docs` | 0 error                                                                                                                   |
| `pnpm validate:exports`         | passed                                                                                                                    |
| `pnpm validate:size`            | passed                                                                                                                    |
| `pnpm validate:entry-closure`   | **passed，16 个入口**                                                                                                     |
| `git status --short`            | 仅预期变更：`check-entry-closure.js`、`entry-closure-baseline.json`、`package.json`、`style-map.generated.ts`、3 份活文档 |

---

## 4. 阶段二：P1

### T5 · 活文档清理（历史归档不动）

- **改动范围（白名单）**：`agents.md`（git 中实际是小写文件名）、`README.md`、`CODING_STANDARDS.md`。
- **动作**：
  1. 删除 `agents.md` 中关于 `apps/demo` 独立项目、根 `index.html`、`validate:types:demo`、`guard:demo-tags` 扫 `apps/**`、`components.d.ts`、`AIComponentsDemo.vue` 的失效条目（第 35/39/40/49/50/119/120 行）。
  2. 第 57 行验证链删 `validate:types:demo`，改为 `pnpm docs:dev` 用于预览；补一句「playground 的 `.vue` 由 `validate:types:docs` 覆盖（`docs/tsconfig.demos.json` 含 `.vitepress/**/*.vue`），标签解析由已改为扫 playground 的 `check-demo-tags` 覆盖」。
  3. `CODING_STANDARDS.md` 第 595 行的本地链命令删 `validate:types:demo`；第 558/559/574 行改预览方式。
  4. `README.md` 开发段落同步。
  5. 同步 `agents.md` 里的陈旧数字：验证链「20 guards」→ 22；「114 组件目录」→ 118（实测）；单源规则不变。
  6. 清理 `scripts/check-prop-drift.js`、`scripts/check-matrix-citations.js` 中失效的 `apps/demo/src` 路径与注释（前者随 T6 一起做）。
- **明确不改**：`CHANGELOG.md` 历史条目、`docs/reviews/**`、`docs/analysis/**` 旧文、`.omo/archive/**`、`.trae/**`。这些是时点记录，改写会破坏可追溯性；如需说明，在 `agents.md` 加一句「历史评审文档中的 `apps/demo` 均指 2026-11-06 迁移前的结构」。
- **验收**：`grep -rn 'vp dev\|validate:types:demo' agents.md README.md CODING_STANDARDS.md` 无命中；`pnpm check` 与 `pnpm validate:types:docs` 全绿。
- **风险**：低。`agents.md` 是单源文档，改数字时注意别把基线数据一起改错。

### T6 · 补回 playground 的属性漂移覆盖（先报告、后阻断）

- **背景**：E9，446 处用法目前无 prop 名检查。一次性接入可能炸出一批存量漂移，必须分两步。
- **步骤**：
  1. 在 `check-prop-drift.js` 的 `BARE_TARGETS` / `TARGETS` 中显式加入 `docs/.vitepress/theme/playground/**/*.vue`；`walkFiles` 跳过点目录的设计保留（避免扫进 `.vitepress/cache`），改用**显式白名单目录**单独递归。
  2. 同时删除 `walkFiles(join(ROOT, "apps"))` 死路径（目录已不存在，返回空数组）。
  3. 先加**只读报告模式**（脚本目前无 `--report` 参数）：输出漂移清单但不 `process.exit(1)`；按结果分流 —— 真漂移修 playground 用法，误报加白名单，数量大则分期。
  4. 清单清零后转为阻断，并入 `pnpm guard` 的既有调用（命令不变）。
- **验证**：负向验证 —— 在 playground 某个 `.vue` 临时写一个组件不存在的静态 prop，`pnpm guard` 应报红，随后还原；再跑一次确认绿。
- **回滚**：`git checkout -- scripts/check-prop-drift.js` 与 playground 文件。
- **风险**：中高。446 处用法是既存存量，报告模式是必要的缓冲，不要跳过。

### T7 · 发版收口

- **前置**：P0 全部完成、T5/T6 完成。
- **步骤**：
  1. **有网环境**执行 `npm view yd-admin version`（本会话超时，见 E12）。据此决定：若 0.5.1 已发布 → 发 `0.5.2`；若未发布 → 先补 `v0.5.1` tag 再评估是否直接发 0.5.1。
  2. `CHANGELOG.md` 新增条目，收录 11-06 之后 30 个提交（spacing / radius / focus-ring token 收敛、flow-chart 独立 token 家族、`feat(upload)` 重构），以及本次基建变更（T1/T3/T4/T5/T6），T3 的基线归因必须写进去。
  3. `package.json` 版本号；`git diff` 确认 `exports` 含 `./tokens.css` 与 `./styles/*.css`。
  4. 完整验证链（见 §9）；`pnpm test` 全量约 17 分钟，是唯一全量门。
  5. `npm publish`（`prepublishOnly` 会自动 `vp pack --clean` + `build-styles.mjs`）→ `git tag v0.5.2` → 推送。
- **验收**：npm 远端版本与本地一致；tag 与 CHANGELOG 对应；`dist/` 清单含按需 CSS。
- **风险**：中。npm 发布不可逆；版本号与外部 registry 状态必须先确认。

---

## 5. 阶段三：P2（不阻塞发版）

### T8 · 覆盖率定位（推荐方案 B）

| 选项                     | 做法                                                                                                                                                                                         | 评价                                                                                                                              |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| A · 升格为门禁           | 重测覆盖率、写回 `AGENTS.md` 基线、把 `pnpm test:coverage` 纳入 pre-commit                                                                                                                   | 与 §6.3「不接 CI」并不冲突，但会把 pre-commit 从「全量测试 ~17 分钟」再叠一层 v8 插桩（约 1.7× 变慢），实操上会被跳过。**不推荐** |
| **B · 明确降级（推荐）** | 在 `README`「代码质量状态」与 `AGENTS.md` 明确写「覆盖率非门禁、仅为按需快照、最近复测日期」；`pnpm test:coverage` 重测一次刷新单源数字；陈旧的 `coverage/` 报告（2026-08-30）删除或标注日期 | 与仓库既有决策一致，成本低，消除「半承诺」误导                                                                                    |

- **验收**：文档表述与 `vite.config.ts` 配置一致；`AGENTS.md` 的基线数字为本次重测值且带日期。

### T9 · 固化本地链（不接 CI）

- 新增 `scripts/verify-all.mjs` 与 `package.json` 的 `verify` 脚本，把 §6.3 那条多段命令收口为 `pnpm verify`：`check → test → build → validate:exports → validate:entry-closure → validate:types → validate:types:docs → validate:size`，失败即停并打印阶段。
- 目的：消除「漏跑某一步」，而不是改变「不接 CI」的决策。
- 注意：`pnpm build` 会改写被跟踪文件（E5），`verify` 结束时应提示 `git status`。
- **验收**：`pnpm verify` 全绿；脚本不引入新依赖。

### T10 · 工作区卫生

- `.gitignore` 增加 `.workbuddy/`（现有 `.workbuddy-ai/` 保留），或把记忆目录移出仓库；`git status --short` 恢复干净（本次分析日志不纳入代码提交）。

---

## 6. 关键 trade-off 决策表

| 决策点                     | 选项 A                         | 选项 B                     | 推荐  | 理由                                                                                |
| -------------------------- | ------------------------------ | -------------------------- | ----- | ----------------------------------------------------------------------------------- |
| 基线红了怎么办             | 放宽判定 / 加容差              | 重建后归因更新             | **B** | 字节级严格判定是「基线只允许收缩」规则的实现，放宽等于取消守卫；E2 已给出可审计归因 |
| 基线更新几次               | 先按 14 项更新，修守卫后再更新 | 修守卫后**一次**更新 16 项 | **B** | 一次变更、一条归因，避免基线与 CHANGELOG 对不上                                     |
| `validate:types:demo` 缺失 | 补回脚本                       | 删除文档条目               | **B** | demo 已在 11-06 有意删除；playground 的类型检查由 `validate:types:docs` 接管（E8）  |
| playground 属性漂移        | 直接并入阻断                   | 先只读报告、清单清零后阻断 | **B** | 446 处存量用法从未被扫过，直接阻断大概率一次性报红且难分流                          |
| 覆盖率                     | 升格门禁                       | 明确降级 + 重测刷新        | **B** | 不接 CI 的前提下，把 v8 插桩塞进 pre-commit 不具备可执行性                          |
| CI                         | 接 Gitee Go                    | 固化本地链                 | **B** | 尊重 §6.3 既有决策，解决的是「漏跑」而非「没有服务器」                              |
| 历史归档里的 `apps/demo`   | 全量改写                       | 只改活文档 + 加一句说明    | **B** | 时点记录应保留原貌，改写会破坏审计链                                                |

---

## 7. 风险登记

| 风险                                                                     | 概率 | 影响                                    | 缓解                                                                                 |
| ------------------------------------------------------------------------ | ---- | --------------------------------------- | ------------------------------------------------------------------------------------ |
| `pnpm build` 改写 `package.json` / `style-map.generated.ts`，误被 revert | 中   | `pnpm guard` 报新鲜度漂移、CSS 导出丢失 | T2 步骤 2–3 强制审查 diff；仓库外备份                                                |
| T6 报告模式炸出大量存量漂移                                              | 高   | P1 工期膨胀，可能拖延发版               | 报告模式不阻断；按误报/真漂移分流，必要时分期；T7 不依赖 T6 全部清零，可先发版后收尾 |
| npm 远端版本未知                                                         | 中   | 重复发版或跳版                          | T7 步骤 1 硬性前置；本会话 registry 不可达，换有网环境                               |
| 全量 `pnpm test` 未跑就发版                                              | 中   | 回归漏出                                | §9 把 `pnpm test` 列为发布前唯一全量门，不因耗时跳过                                 |
| 基线更新被当作「修门禁」的常规手段                                       | 中   | 守卫逐渐失效                            | T3 明令禁止无归因更新；负向验证确认守卫未被削弱                                      |

---

## 8. 明确不做（边界）

- 不接 CI、不新建 `.workflow/` 或 GitHub Actions（§6.3 决策保持）。
- 不升级 mermaid 12（`docs/reviews/MERMA_12_EVALUATION.md` 已有结论：先补真机基线，不在本次范围）。
- 不改写历史评审文档、`CHANGELOG` 历史条目、`.omo/archive`、`.trae`。
- 不调整 `vp test` 的 `isolate` / `maxWorkers`（`vite.config.ts` 有实测结论，翻覆会崩）。
- 不在 P0 阶段顺手重构组件或清理 token —— 当前主线是规范化收敛，混改会放大归因难度。

---

## 9. 完成判据（DoD）

按顺序，全部满足才算整改闭环：

| #   | 判据                                         | 命令 / 检查                                                                             |
| --- | -------------------------------------------- | --------------------------------------------------------------------------------------- |
| 1   | 入口闭包守卫覆盖 16 个 JS 入口且有防复发断言 | `node scripts/check-entry-closure.js --report` 打印 16 行；负向验证报红                 |
| 2   | 产物与源码同步                               | `dist/` 最新时间 ≥ `src/` 最新时间；`dist/tokens.css` + `dist/styles/*.css` 存在        |
| 3   | 所有构建侧门禁绿                             | `pnpm validate:exports` · `validate:size` · `validate:entry-closure`                    |
| 4   | 发布文档指向正确命令                         | `README.md` / `CODING_STANDARDS.md` 发布步骤为 `pnpm build`，预览为 `pnpm docs:dev`     |
| 5   | 活文档无失效引用                             | `grep -rn 'vp dev\|validate:types:demo' agents.md README.md CODING_STANDARDS.md` 无命中 |
| 6   | playground 纳入属性漂移扫描且负向验证有效    | 临时错误 prop 报红 → 还原后 `pnpm guard` 绿                                             |
| 7   | 静态门禁与类型全绿                           | `pnpm check` · `pnpm validate:types` · `pnpm validate:types:docs`                       |
| 8   | 全量测试绿                                   | `pnpm test`（约 17 分钟，唯一全量门）                                                   |
| 9   | 版本 / tag / CHANGELOG 三者一致              | `npm view yd-admin version` · `git tag` · `CHANGELOG.md` 顶部条目                       |
| 10  | P2 收口                                      | 覆盖率表述与配置一致、`pnpm verify` 可用、`git status --short` 干净                     |

> 建议节奏：**先完成阶段一（P0）再动发版**；T5/T6 可与阶段一并行但不要先发版；阶段三放到发版之后。
