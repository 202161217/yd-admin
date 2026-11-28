---
title: 开源许可
description: yd-admin 的 MIT 许可范围、第三方组件声明与再分发注意事项
---

# 开源许可

yd-admin 以 **MIT License** 开源，版权归 **JYD** 所有。完整的法律文本以仓库根目录的 [LICENSE](https://github.com/202161217/yd-admin/blob/main/LICENSE) 为准。

> 本页是对项目许可与再分发要求的说明，便于使用者理解；它不构成法律意见。涉及具体商业或合规决策时，请咨询专业律师。

## 你可以做什么

MIT 是宽松型许可证，允许你将 yd-admin 用于个人、企业内部或商业项目，也允许修改、复制、分发、再许可和销售。

| 权利     | 说明                                         |
| -------- | -------------------------------------------- |
| 商业使用 | 可以用于收费产品、SaaS、内部系统与客户端项目 |
| 修改     | 可以修改源码并分发修改后的版本               |
| 分发     | 可以随应用、镜像、离线包或其他产品一起分发   |
| 再许可   | 可以将本项目并入采用其他许可证的项目         |
| 私人使用 | 可以闭源使用，无需公开你的业务代码           |

## 你必须遵守什么

MIT 的唯一实质性条件是**保留版权声明与许可声明**：

1. 分发源码时，保留根目录的 LICENSE 文件；
2. 分发构建产物时，保留随包提供的 LICENSE、THIRD-PARTY-NOTICES.md 与 LICENSES/ 目录；
3. 不要移除、伪造或误导性修改原作者、版权与许可证信息。

> 满足上述条件后，你可以闭源分发基于 yd-admin 的产品，但没有义务向原作者公开你的修改。

## 不提供担保

yd-admin 按 **“现状”** 提供，不附带任何明示或默示担保，包括但不限于适销性、特定用途适用性和不侵权担保。作者与版权持有人不对因使用本软件产生的任何直接、间接、附带或后果性损失承担责任。完整免责条款以 [LICENSE](https://github.com/202161217/yd-admin/blob/main/LICENSE) 为准。

## 名称、Logo 与官方背书

MIT 只授权代码相关的版权，不授权：

- 以 yd-admin 的名义发布你的分支或衍生作品；
- 使用项目 Logo、作者署名或相似标识暗示官方关系；
- 声称你的修改版由原作者维护、担保或背书。

你可以如实说明“基于 yd-admin”，但应避免让用户误以为你的版本就是官方版本。

## 第三方组件

`dist/` 中打包了以下第三方代码，它们仍归原作者所有，适用其各自许可证：

| 组件            | 许可证                | 说明                     |
| --------------- | --------------------- | ------------------------ |
| DOMPurify 3.5.0 | MPL-2.0 OR Apache-2.0 | 本项目按 Apache-2.0 使用 |
| async-validator | MIT                   | 表单校验运行时           |

其余 `vue`、`vue-router`、`vue-i18n`、`pinia`、`marked`、`shiki`、`katex`、`mermaid` 等作为 peerDependency 由使用方安装，不随 `dist/` 打包。

完整的版权归属、许可证全文与再分发提示见：

- [THIRD-PARTY-NOTICES.md](https://github.com/202161217/yd-admin/blob/main/THIRD-PARTY-NOTICES.md)
- [LICENSES/](https://github.com/202161217/yd-admin/tree/main/LICENSES)

## 商业使用与合规建议

- 在产品的关于页、开源声明页或安装包中保留 yd-admin 的 MIT 声明；
- 若你的产品需要对外提供开源软件清单，将 LICENSE、THIRD-PARTY-NOTICES.md 与 LICENSES/ 一并纳入；
- 若你修改了 DOMPurify 等第三方代码，请按对应许可证要求标注修改；
- 若你需要防止衍生作品闭源商用，MIT 并不适合；这种情况应改用 AGPL-3.0 或采用商业双许可，而不是在 MIT 文本上附加限制。

## 相关问题

- 许可与再分发：请在 [GitHub Issues](https://github.com/202161217/yd-admin/issues) 提问；
- 安全漏洞：请按 [安全策略](https://github.com/202161217/yd-admin/blob/main/SECURITY.md) 私下报告，不要公开提交。
