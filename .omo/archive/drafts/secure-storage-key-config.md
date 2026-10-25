# Draft: secureStorage 密钥可配置化

## 需求（来自用户）

1. 密钥来源支持优先级排序：
   - 配置文件（config/ 或 .env）
   - 运行时传入
   - 用户项目 API 注入
2. 加密方式：Web Crypto API（现有已支持）

## 现有实现

- `src/utils/secure-storage.ts` - SecureStorage 类
- `src/stores/plugins/secure-storage.ts` - Pinia 插件
- 密钥来源：VITE_STORAGE_KEY 环境变量
- 加密算法：AES-GCM

## 技术方案

1. 创建密钥解析器，支持多源获取 + 优先级
2. 暴露初始化函数供用户项目调用
3. 保持向后兼容（环境变量优先级最低）

## 待确认

- [ ] 配置文件的路径偏好？（如 `config/storage.json` 或 `.env` 中的 `VITE_STORAGE_KEY`）
- [ ] 运行时传入 API 的函数签名偏好？
- [ ] 是否需要兼容现有 VITE_STORAGE_KEY 环境变量方式？
