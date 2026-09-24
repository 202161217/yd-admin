# secureStorage 密钥可配置化改进计划

## TL;DR

> **目标**：让用户项目能自定义 secureStorage 的加密密钥，支持配置文件、运行时传入、API 注入三种方式，优先级递减
> **交付物**：改进的 SecureStorage 类 + 单元测试
> **影响范围**：修改 `src/utils/secure-storage.ts`，影响所有使用安全存储的模块
> **兼容性**：完全向后兼容现有 VITE_STORAGE_KEY 方式

---

## Context

### 用户需求

- 密钥来源支持多优先级：配置文件 → 运行时传入 → API 注入 → 环境变量（最低）
- 加密方式：Web Crypto API（现有已支持）
- 保持向后兼容现有环境变量方式

### 现有实现

- `src/utils/secure-storage.ts` - SecureStorage 类，AES-GCM 加密
- `src/stores/plugins/secure-storage.ts` - Pinia 插件
- 密钥来源：仅支持 `VITE_STORAGE_KEY` 环境变量

### 风险

- 密钥管理变动可能有安全影响，需确保不降低现有安全级别

---

## Work Objectives

### 核心目标

增强 secureStorage 的密钥获取灵活性，允许用户项目通过多种方式自定义密钥

### 具体交付物

- [ ] 改进的 SecureStorage 类，支持多源密钥获取
- [ ] 单元测试覆盖密钥解析逻辑
- [ ] 文档说明（可选）

### Must Have

- 密钥优先级链：配置文件 > 运行时 > API 注入 > 环境变量
- 向后兼容现有 VITE_STORAGE_KEY 方式
- 保持现有加密强度（AES-GCM-256）

### Must NOT Have

- 不降低现有安全级别
- 不破坏现有 API 兼容性

---

## Verification Strategy

### 测试决策

- **自动化测试**：是
- **框架**：vitest（项目现有）

### QA 策略

- 密钥解析优先级验证
- 各来源密钥获取验证
- 回退到环境变量的验证

---

## Execution Strategy

### 任务分组

**Wave 1（核心改动）**：

1. 改进 SecureStorage 类 - 添加密钥解析器
2. 添加单元测试

**Wave 2（最终验证）**：3. 整体功能验证

---

## TODOs

- [ ] 1. 改进 SecureStorage 类 - 添加密钥解析器

  **What to do**：
  - 修改 `src/utils/secure-storage.ts`
  - 添加密钥来源枚举和优先级逻辑
  - 支持配置对象传入、运行时设置、环境变量三种方式
  - 保持向后兼容

  **References**：
  - `src/utils/secure-storage.ts` - 现有 SecureStorage 类实现
  - Web Crypto API 文档 - AES-GCM 加密

  **Acceptance Criteria**：
  - [ ] 单元测试通过

- [ ] 2. 添加单元测试

  **What to do**：
  - 在 `src/__tests__/secure-storage.test.ts` 添加测试
  - 覆盖：密钥优先级、各来源获取、回退逻辑

  **References**：
  - 项目现有测试结构

  **Acceptance Criteria**：
  - [ ] vitest 通过

- [ ] 3. 整体功能验证

  **What to do**：
  - 运行完整测试套件
  - 验证现有功能未受影响

  **Acceptance Criteria**：
  - [ ] vp test 通过

---

## Success Criteria

### Verification Commands

```bash
vp test
```

### Final Checklist

- [x] 密钥解析优先级正确
- [x] 各来源密钥获取正常
- [x] 回退到环境变量正常
- [x] 现有功能不受影响
- [x] 测试通过
