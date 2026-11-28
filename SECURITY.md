# 安全策略

## 支持的版本

| 版本                | 是否接受安全修复 |
| ------------------- | ---------------- |
| 0.5.x（当前 0.5.2） | ✅               |
| < 0.5.0             | ❌               |

## 报告漏洞

**请勿在公开 Issue、Discussion 或 Pull Request 中披露未修复的安全问题。**

请通过仓库的 **Security → Report a vulnerability**（GitHub Security Advisories）私下提交，地址为：

<https://github.com/202161217/yd-admin/security/advisories/new>

请在报告中包含：

- 受影响的版本与复现环境
- 最小复现步骤或 PoC
- 影响范围（例如 XSS、数据泄露、权限绕过）与你的评估
- 建议的修复方向（可选）

维护者会尽力在 7 天内确认收到；修复与公开披露的时间视问题复杂度与影响面协商确定。若 7 天内未收到回应，可在不披露细节的前提下通过 Issue 询问处理进度。

## 安全设计边界（避免误报）

以下几项是**明确的设计取舍**，不属于漏洞，报告前请先对照：

- `VITE_STORAGE_KEY` / `VITE_CRYPTO_SALT` / `VITE_SESSION_STORAGE_KEY` 会被打包进前端产物，仅用于 `localStorage` / `sessionStorage` 的**防篡改**，**不用于保护敏感数据**。任何能读取前端代码的人都能得到默认值；不要把敏感信息交给该机制保管。生产环境必须覆盖 `.env.example` 中的 `yd-admin-dev-*` 默认值。
- Markdown / HTML 渲染依赖 DOMPurify 消毒与白名单校验，白名单由 `pnpm audit:sanitize-allowlist` 检查；若发现绕过消毒或白名单失效的构造，属于有效漏洞。
- 本库是纯前端组件库，不含服务端接口、鉴权与网络请求实现；调用方应用自身的数据校验与权限控制不在本仓库范围内。

## 依赖安全

新增或升级依赖受 `pnpm-workspace.yaml` 的 `minimumReleaseAge`（供应链冷静期）约束。安全敏感依赖 `dompurify` / `marked` 在排除列表中，以便及时跟进上游修复。
