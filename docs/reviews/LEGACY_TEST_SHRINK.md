# legacy 测试收缩手册

> 面向 `tests/` 下 17 个 `branch-push-*` / `ts-branch-push-*` / `branch-ts-push` /
> `ts-branch-exhaustive` 遗留文件（24,168 行 / 1,662 测试）的拆分迁移流程。
>
> 背景与规矩见 `AGENTS.md` 的「Tests」节：**只许收缩，且下降必须由真实拆分产生**。

## 为什么不能直接删

2026-11-02 实测（排除全部 17 个 legacy 文件跑覆盖率）：**只损失 11 条已覆盖语句**，
涉及 4 个 flow-chart 子组件，最大单文件降幅 7.4%，无文件降幅 >30%。
从覆盖率看「删了也不亏」，但规矩要求「由真实拆分产生」——目的是防止
「看着收缩了、实际丢了覆盖」而无人察觉（`check-test-inventory` 只数文件数与行数，
**不验证迁移完整性**，这是已知缺口）。

## 四步流程

### 1. 分类：这个 describe 块该删还是该迁

```bash
node scripts/_classify-legacy.mjs   # 一次性工具，需要时重建
```

它按 describe 块输出三类：

| 分类          | 含义                                    | 处理         |
| ------------- | --------------------------------------- | ------------ |
| **COVERED**   | 领域文件已有同类行为（关键词匹配 ≥70%） | 删           |
| **REVIEW**    | 有对应领域文件但匹配不足                | 人工比对     |
| **NO_DOMAIN** | 没有对应领域文件                        | **必须迁移** |

⚠️ 分类是**启发式**，不是裁决。2026-11-02 实测 `branch-push-10` 的 10 个块
全部判为可删，但每一块都经过人工核对（见下条判据）。

### 2. 人工判据：什么样的测试可以删

按优先级，满足任一即可删：

1. **行为已被更强的测试覆盖** —— 领域版本断言了实际效果（如
   `upload.test.ts` 断言 `--dragover` 类，legacy 只数 `input` 个数）
2. **名不副实** —— 标题声称测 X，代码里根本没传 X 相关属性
   （如 `"stacked=true horizontal grouping"` 没传 `horizontal`）
3. **空验证** —— `if (el.exists()) { ... }` 守卫后只断言元素数量，
   元素不存在时静默通过（`check-test-quality` 会警告这类）
4. **纯弱断言** —— 只断言 `wrapper.findAll("rect").length > 0` 这类存在性

**不能删的情况**：断言了领域文件没有的具体分支（如某个 `if` 的 else 路径）。

### 3. 执行与验证

```bash
# 删文件（用 git rm 保留删除记录）
git rm tests/branch-push-10.test.ts

# 守卫应报告收缩
node scripts/check-test-inventory.js

# 跑承接覆盖的领域文件
vp test tests/<承接文件1>.test.ts tests/<承接文件2>.test.ts
```

### 4. 覆盖率回归（关键）

删完后必须确认覆盖没掉。用 `--coverage.include` 限定到被删文件涉及的模块：

```bash
./node_modules/.bin/vp test --coverage \
  --coverage.reportsDirectory=coverage-check \
  --coverage.thresholds.lines=0 --coverage.thresholds.functions=0 \
  --coverage.thresholds.branches=0 --coverage.thresholds.statements=0 \
  --coverage.include="src/components/<module>/**"
```

对比删除前后的 statements 覆盖数。**判定标准**：单文件降幅 >10% 就要回头看
是不是删掉了独占覆盖。

## 已知的独占覆盖（迁移时重点关照）

删掉全部 legacy 会损失 11 条语句，集中在：

| 文件                                            | 丢失语句 | 来源 legacy 文件              |
| ----------------------------------------------- | -------- | ----------------------------- |
| `flow-chart/components/flow-property-panel.vue` | 5        | branch-push-6 / branch-push-7 |
| `flow-chart/components/flow-node.vue`           | 3        | branch-push-6 / branch-push-7 |
| `flow-chart/components/flow-connection.vue`     | 2        | branch-push-6 / branch-push-7 |
| `flow-chart/components/flow-minimap.vue`        | 1        | branch-push-7                 |

处理这四个时，**先把对应 describe 迁到 `flow-minimap-internals.test.ts` /
`flow-chart-approval.test.ts` 等既有领域文件**，再删 legacy。

## 已完成的收缩记录

**2026-11-02：17 个文件全部清空（24,168 → 0 行）。**

| 批次 | 文件                   | 行数 | 删除依据                                                                      |
| ---- | ---------------------- | ---- | ----------------------------------------------------------------------------- |
| 1    | `branch-push-10`       | 992  | 10 个块逐块核对，全部重复                                                     |
| 2    | `branch-push-3`        | 1213 | 4 个块（table-body/markdown/tree/table-header）全部重复                       |
| 2    | `branch-push-8`        | 1222 | **49/65 个测试唯一断言是「容器存在」**                                        |
| 2    | `branch-push-9`        | 1708 | **63/80 同类弱断言**；bringToFront/Ctrl+C 用例实际只断言容器                  |
| 2    | `branch-push-2`        | 1649 | 67 个 chart prop 组合，仅 `step + area` 有实质断言 → 迁入领域文件             |
| 3    | `branch-push-5`        | 1206 | 18 个 composable 块，领域文件测试数普遍更多（use-menu 39 vs 5）               |
| 3    | `branch-push-6`        | 1058 | 10/12 块领域文件测试更多；断言以 toBeTruthy 为主                              |
| 3    | `branch-push-7`        | 1024 | 7 块重复；`validation issues display` 无覆盖 → 迁入 flow-chart-property-panel |
| 3    | `branch-push-1`        | 1372 | 8 块全部有对应领域文件（含 router-guards）                                    |
| 3    | `branch-push-4`        | 1241 | 45 块 prop 组合；minimap/layoutSwitcher 接线 → 迁入 flow-chart-component      |
| 3    | `branch-push-11`       | 1029 | 8 块全部有覆盖（layout-sidebar 有 3 个领域文件）                              |
| 4    | `ts-branch-push-5`     | 1027 | 17/20 有同名领域文件，其余 3 块确认覆盖                                       |
| 4    | `branch-ts-push`       | 1517 | 20 块全部有对应领域文件                                                       |
| 4    | `ts-branch-exhaustive` | 1680 | 38 块全部有覆盖（含 flow-chart-composables / router-route-helpers）           |
| 4    | `ts-branch-push-2/3/4` | 6220 | 91 块；19 个无同名文件的经逐一确认均有实际覆盖                                |

**基线已更新为空**（`scripts/test-inventory-baseline.json` → `{"files": []}`）。
守卫仍然生效：新增任何 `branch-push-*` 命名文件会立即失败（已负向验证）。

### 迁移的 4 个用例（唯一有实质断言且无领域覆盖的）

| 源  | 测试                                               | 去向                                |
| --- | -------------------------------------------------- | ----------------------------------- |
| bp2 | `step + area` 面积路径闭合（检查 `d` 以 `Z` 结尾） | `chart-interactions.test.ts`        |
| bp7 | `validationIssues` 渲染校验区域与条目数            | `flow-chart-property-panel.test.ts` |
| bp4 | `minimap` 渲染 + nodes prop 接线                   | `flow-chart-component.test.ts`      |
| bp4 | `layoutSwitcher` 的 `modelValue` 值                | `flow-chart-component.test.ts`      |

其余 1,600+ 个测试全部确认为重复或弱断言后删除。

### 识别「可整体删除」的信号

统计断言模式是最快的判别方法：

```bash
grep -cE 'expect\(wrapper\.find\("[^"]+"\)\.exists\(\)\)\.toBe\(true\)' tests/<file>.test.ts
```

若该计数占测试总数比例很高（bp8 是 49/65、bp9 是 63/80），说明这些测试
**只要组件能挂载就通过**，与标题声称的行为无关，可整体删除。

比例低（≤9%）的文件是真实的 composable 单元测试，必须逐块比对。但实践下来，
**逐块比对的通过率也很高**——这 17 个文件里只有 4 个用例需要迁移。

### 迁移时的注意点

- **迁有实质断言的用例**：如 bp2 的 `step + area` 检查路径 `d` 以 `Z` 结尾。
- **删名不副实的用例**：bp9 的 `"8. editable=true, bringToFront and sendToBack (L656/L664 true)"`
  实际只 `expect(wrapper.find(".yd-flow-chart").exists()).toBe(true)`；bp3 的
  `"column with headerTooltip"` 只断言 `text()` 含 "Name"。

## 一次性工具的处置

`_classify-legacy.mjs` / `_analyze-legacy.mjs` / `_compare-coverage.mjs` 是分析用的
一次性脚本，按仓库惯例**用完即删**。需要时按本手册重新生成（逻辑不复杂：
提取 describe 块 → 提取组件名与测试标题 → 与领域文件标题做关键词匹配）。
