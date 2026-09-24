# Draft: secureStorage 扩展实现

## 扩展需求

- 多实例支持：createSecureStorage() 工厂函数
- 数据过期机制：TTL / 过期自动清除

## 决策

- 选择：多实例 + 过期 (推荐)

## 实现内容

1. createSecureStorage() 工厂函数
2. SecureStorage 支持实例级密钥
3. StoredItem 接口（data, expiresAt, createdAt）
4. setItem() 支持过期时间参数
5. getItem() 自动检查过期并清除

## 扩展API

```typescript
createSecureStorage(type: StorageType, key?: string): SecureStorage
secureLocal.setItem("key", value, { expiresIn: 3600 }) // 1小时后过期
```
