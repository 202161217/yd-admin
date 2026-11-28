# Third-Party Notices

yd-admin 自身代码以 **MIT License** 发布，版权归 JYD 所有，完整文本见根目录 [LICENSE](./LICENSE)。

本文件列出随 npm 包分发或作为运行时依赖使用的第三方软件。各第三方软件仍归其原作者所有，并适用其各自的许可证；本项目不因打包、压缩或再分发而取得其版权。

## 随 `dist/` 打包的第三方代码

以下依赖会被构建产物打包、压缩并重命名后随 npm 包分发。构建过程不改变其原始功能，但会改变文件形态；原始版权声明与许可证如下。

### DOMPurify 3.5.0

- 项目主页：<https://github.com/cure53/DOMPurify>
- 许可证：**MPL-2.0 OR Apache-2.0**；本项目按 **Apache-2.0** 使用
- 版权：Copyright (c) Dr.-Ing. Mario Heiderich, Cure53
- 许可证全文：[LICENSES/Apache-2.0.txt](./LICENSES/Apache-2.0.txt)

### async-validator 4.2.5

- 项目主页：<https://github.com/yiminghe/async-validator>
- 许可证：**MIT**
- 版权：Copyright (c) 2014-present yiminghe
- 许可证全文：[LICENSES/async-validator-MIT.txt](./LICENSES/async-validator-MIT.txt)

## 作为 peerDependency 使用的第三方软件

以下依赖不随 `dist/` 打包，由使用方自行安装；请同时遵守各依赖自身的许可证。

| 依赖              | 版本范围（本项目声明） | 许可证                |
| ----------------- | ---------------------- | --------------------- |
| `vue`             | `^3.5.0`               | MIT                   |
| `vue-router`      | `^5.0.0`               | MIT                   |
| `vue-i18n`        | `^11.0.0`              | MIT                   |
| `pinia`           | `^4.0.0`               | MIT                   |
| `marked`          | `^18.0.0`              | MIT                   |
| `shiki`           | `^4.0.0`               | MIT                   |
| `katex`           | `>=0.16 <0.21`         | MIT                   |
| `mermaid`         | `^11.0.0`              | MIT                   |
| `dompurify`       | `^3.4.17`              | MPL-2.0 OR Apache-2.0 |
| `async-validator` | `^4.2.5`               | MIT                   |

> 表中许可证依据各依赖发布时的 `package.json` 与随包 LICENSE 文件整理。若上游变更许可证，以其实际发布文本为准。

## 再分发提示

如果你将 yd-admin 的构建产物再次分发（包括放入闭源应用、镜像或离线包），请：

1. 保留本文件、根目录 `LICENSE` 及 `LICENSES/` 下的许可证文本；
2. 保留第三方代码的版权声明与许可证声明；
3. 不要移除或伪造版权、许可证与归属信息；
4. 对第三方代码的任何修改，按对应许可证要求作出说明。

## 联系方式

- 仓库：<https://github.com/202161217/yd-admin>
- 问题反馈：<https://github.com/202161217/yd-admin/issues>
