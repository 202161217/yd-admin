# secureStorage 高级功能扩展计划

## TL;DR

> 实现 secureStorage 高级功能：IndexedDB支持 + 密钥轮换 + 签名验证 + 压缩选项

> ** deliverables **:
>
> - IndexedDB 存储适配器
> - 密钥轮换 API
> - 数据签名验证
> - 压缩选项支持

> **Effort**: Medium | **Parallel**: YES | **Critical Path**: 1→2→3

---

## Context

用户选择扩展 secureStorage 高级功能。

## Scope

### IN

- IndexedDB 存储支持（大容量数据）
- 密钥轮换（运行时无缝更换密钥）
- 数据签名验证（完整性校验）
- 加密前压缩（节省空间）

### OUT

- 无

---

## Work Objectives

1. 添加 IndexedDB 存储适配器
2. 实现密钥轮换机制
3. 添加签名验证功能
4. 添加压缩选项
5. 更新测试

---

## TODOs

- [ ] 1. IndexedDB 存储适配器

  **What to do**: 创建 IndexedDB 版本 SecureStorage

  ```typescript
  export class SecureIndexedDB {
    private db: IDBDatabase;
    async open(name: string): Promise<void>;
    async setItem<T>(key: string, value: T): Promise<void>;
    async getItem<T>(key: string): Promise<T | null>;
  }
  ```

  **QA Scenarios**:
  - 打开数据库
  - 读写操作
  - 大数据量

- [ ] 2. 密钥轮换

  **What to do**: 运行时更换密钥，自动迁移数据

  ```typescript
  export async function rotateStorageKey(type: StorageType, newKey: string): Promise<void>;
  ```

  **QA Scenarios**:
  - 轮换后数据可读
  - 无缝切换

- [ ] 3. 签名验证

  **What to do**: 添加 HMAC 签名，数据篡改检测

  ```typescript
  export interface SignedData<T> {
    data: T;
    signature: string;
    createdAt: number;
  }

  sign(data: string, key: string): string;
  verify(data: string, signature: string, key: string): boolean;
  ```

  **QA Scenarios**:
  - 签名正确
  - 篡改检测

- [ ] 4. 压缩选项

  **What to do**: 使用 pako 压缩后再加密

  ```typescript
  await storage.setItem("key", data, { compress: true });
  ```

  **QA Scenarios**:
  - 压缩后体积减小
  - 解压后数据正确

- [ ] 5. 测试更新

  **What to do**: 添加高级功能测试

---

## Execution Strategy

Wave 1 (parallel):

- Task 1: IndexedDB → medium
- Task 2: 密钥轮换 → medium
- Task 3: 签名验证 → medium
- Task 4: 压缩选项 → medium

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

- [ ] 29 tests pass → 40+ tests pass
- [ ] vp check passes
