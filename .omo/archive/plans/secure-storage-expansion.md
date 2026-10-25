# secureStorage 多实例 + 过期机制实现计划

## TL;DR

> 实现 secureStorage 扩展功能：多实例工厂函数 + 数据过期机制

> ** deliverables **:
>
> - createSecureStorage() 工厂函数
> - setItem() 支持 expiresIn 参数
> - StoredItem 接口
> - getItem() 自动过期检查

> **Effort**: Short | **Parallel**: YES | **Critical Path**: 1→2→3

---

## Context

用户选择了多实例 + 过期机制扩展，功能需求已确认。

## Scope

### IN

- createSecureStorage() 工厂函数
- storedItem 接口 (data, expiresAt, createdAt)
- setItem() expiresIn 参数支持
- getItem() 自动过期检查

### OUT

- IndexedDB 支持
- 密钥轮换
- 签名验证

---

## Work Objectives

1. 添加 StoredItem 接口
2. 修改 SecureStorage 支持实例密钥
3. createSecureStorage 工厂函数
4. setItem() 支持过期参数
5. getItem() 自动过期清除

---

## TODOs

- [ ] 1. 添加 StoredItem 接口

  **What to do**: 在类型定义区域添加 StoredItem<T> 接口

  ```typescript
  export interface StoredItem<T> {
    data: T;
    expiresAt?: number;
    createdAt: number;
  }
  ```

  **QA Scenarios**:
  - 接口正确导出
  - 泛型支持

- [ ] 2. 修改 SecureStorage 类 setItem 方法

  **What to do**: 添加 expiresIn 可选参数，将数据包装为 StoredItem

  ```typescript
  async setItem<T = unknown>(
    key: string,
    value: T,
    options?: { expiresIn?: number }
  ): Promise<void>
  ```

  **QA Scenarios**:
  - 不传 expiresIn 时正常存储
  - 传入 expiresIn 时正确包装

- [ ] 3. 修改 SecureStorage 类 getItem 方法

  **What to do**: 解析 StoredItem，检查 expiresAt，自动清除过期数据

  ```typescript
  async getItem<T>(key: string): Promise<T | null>
  ```

  **QA Scenarios**:
  - 未过期数据正常返回
  - 过期数据返回 null 并清除

- [ ] 4. 创建 createSecureStorage 工厂函数

  **What to do**: 创建支持独立密钥的实例

  ```typescript
  export function createSecureStorage(type: StorageType, key?: string): SecureStorage;
  ```

  **QA Scenarios**:
  - 传入密钥创建独立实例
  - 同一类型可创建多个实例

- [ ] 5. 更新测试文件

  **What to do**: 添加过期机制相关测试

  **QA Scenarios**:
  - 过期数据测试
  - 多实例测试

---

## Execution Strategy

Wave 1 (3 tasks parallel):

- Task 1: StoredItem 接口 → quick
- Task 2: setItem 修改 → quick
- Task 3: getItem 修改 → quick
- Task 4: createSecureStorage → quick

Wave 2 (1 task):

- Task 5: 测试更新 → quick

---

## Verification Commands

```bash
vp test --run tests/secure-storage.test.ts
vp check src/utils/secure-storage.ts
```

---

## Success Criteria

- [ ] 24 tests pass → 30+ tests pass
- [ ] vp check passes
