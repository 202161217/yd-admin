# Component Library Configuration Optimization Plan

> [!NOTE]
> This document may not reflect the current implementation.
> See the final report for up-to-date state:
> [Final Report](../reports/component-library-config-optimization.md)

> **For agentic workers:** Use compose:subagent or compose:execute to implement this plan task-by-task.

**Goal:** Optimize project configuration for better component library positioning, bundle size, and developer experience.

**Architecture:** Update package.json exports, add subpath exports, optimize build configuration, and enhance type generation.

**Tech Stack:** Vite+, TypeScript, Vue 3, pnpm

---

## Task 1: Enhance package.json exports and metadata

**Files:**

- Modify: `package.json`

Update package.json with proper module field, enhanced exports, and repository metadata for component library positioning.

- [ ] **Step 1: Add module field for ESM compatibility**

```json
{
  "main": "./dist/index.js",
  "module": "./dist/index.mjs"
}
```

- [ ] **Step 2: Add subpath exports for component groups**

```json
{
  "exports": {
    ".": {
      "import": "./dist/index.mjs",
      "require": "./dist/index.js",
      "types": "./dist/index.d.ts"
    },
    "./style.css": "./dist/style.css",
    "./components": {
      "import": "./dist/components/index.mjs",
      "require": "./dist/components/index.js",
      "types": "./dist/components/index.d.ts"
    },
    "./composables": {
      "import": "./dist/composables/index.mjs",
      "require": "./dist/composables/index.js",
      "types": "./dist/composables/index.d.ts"
    },
    "./utils": {
      "import": "./dist/utils/index.mjs",
      "require": "./dist/utils/index.js",
      "types": "./dist/utils/index.d.ts"
    },
    "./types": {
      "import": "./dist/types/index.mjs",
      "require": "./dist/types/index.js",
      "types": "./dist/types/index.d.ts"
    },
    "./resolver": {
      "import": "./dist/resolver/index.mjs",
      "require": "./dist/resolver/index.js",
      "types": "./dist/resolver/index.d.ts"
    },
    "./package.json": "./package.json"
  }
}
```

- [ ] **Step 3: Add repository.directory field**

```json
{
  "repository": {
    "type": "git",
    "url": "https://gitee.com/yuandingjyd/yd-admin.git",
    "directory": "."
  }
}
```


- [ ] **Step 5: Run `vp check` to verify no lint/type errors**

---

## Task 2: Optimize vite.config.ts build configuration

**Files:**

- Modify: `vite.config.ts`

Update build configuration to output ESM format and optimize chunk splitting for component library.

- [ ] **Step 1: Add ESM output format**

```typescript
pack: {
  entry: resolve(root, "src/index.ts"),
  platform: "neutral",
  format: ["esm", "cjs"],
  plugins: [Vue({ isProduction: true })],
  dts: {
    vue: true,
    entry: ["src/**/*.ts"],
  },
  exports: true,
  sourcemap: false,
  treeshake: {
    moduleSideEffects: false,
    propertyReadSideEffects: false,
  },
  // ... rest of config
}
```

- [ ] **Step 2: Optimize manual chunks for better code splitting**

```typescript
outputOptions: {
  manualChunks(id: string) {
    // Keep existing complex component chunks
    if (id.includes("src/components/base/tree")) return "chunks/tree";
    if (id.includes("src/components/base/table")) return "chunks/table";
    if (id.includes("src/components/base/date-picker")) return "chunks/date-picker";
    if (id.includes("src/components/navigation/tabs")) return "chunks/tabs";
    if (id.includes("src/components/layout/login")) return "chunks/login";
    if (id.includes("src/utils/secure-storage")) return "chunks/secure-storage";
    if (id.includes("src/components/data-display/flow-chart")) return "chunks/flow-chart";
    if (id.includes("src/components/base/markdown")) return "chunks/markdown";
    if (id.includes("src/components/base/chat-page")) return "chunks/chat";
    if (id.includes("src/components/base/ai-loader")) return "chunks/ai";

    // Add composables chunk
    if (id.includes("src/composables/")) return "chunks/composables";

    // Add utils chunk
    if (id.includes("src/utils/")) return "chunks/utils";
  },
}
```

- [ ] **Step 3: Run `vp check` to verify configuration is valid**

---

## Task 3: Create subpath entry points

**Files:**

- Create: `src/components/index.ts` (already exists, verify exports)
- Create: `src/composables/index.ts` (already exists, verify exports)
- Create: `src/utils/index.ts` (already exists, verify exports)
- Create: `src/types/index.ts` (already exists, verify exports)
- Create: `src/resolver/index.ts` (already exists, verify exports)

Verify that existing index.ts files export all necessary items for subpath imports.

- [ ] **Step 1: Check src/components/index.ts exports**

```typescript
// Verify this file exports all component groups
export * from "./base/index.ts";
export * from "./form/index.ts";
export * from "./layout/index.ts";
export * from "./data-display/index.ts";
export * from "./navigation/index.ts";
export * from "./feedback/index.ts";
export * from "./config-provider/index.ts";
```

- [ ] **Step 2: Check src/composables/index.ts exports**

```typescript
// Verify this file exports all composables
export * from "./use-table-virtual.ts";
export * from "./use-tree-data.ts";
// ... other composables
```

- [ ] **Step 3: Check src/utils/index.ts exports**

```typescript
// Verify this file exports all utilities
export * from "./click-outside.ts";
export * from "./compress.ts";
export * from "./crypto-adapter.ts";
// ... other utils
```

- [ ] **Step 4: Check src/types/index.ts exports**

```typescript
// Verify this file exports all types
export * from "./components.ts";
export * from "./composables.ts";
// ... other types
```

- [ ] **Step 5: Check src/resolver/index.ts exports**

```typescript
// Verify this file exports the resolver
export { YdAdminResolver } from "./resolver.ts";
```

- [ ] **Step 6: Run `vp check` to verify all exports are valid**

---

## Task 4: Optimize sideEffects configuration

**Files:**

- Modify: `package.json`

Enhance sideEffects configuration to be more granular for better tree-shaking.

- [ ] **Step 1: Update sideEffects field**

```json
{
  "sideEffects": ["*.css", "./src/components/base/icon/*", "./src/directives/*", "./src/styles/*"]
}
```

- [ ] **Step 2: Verify icon components have side effects**

Check if icon registry has side effects that need to be marked.

- [ ] **Step 3: Verify directives have side effects**

Check if directives register themselves globally.

- [ ] **Step 4: Run `vp check` to verify no lint/type errors**

---

## Task 5: Add TypeScript project references for better DX

**Files:**

- Modify: `tsconfig.json`

Add project references for better IDE support and incremental builds.

- [ ] **Step 1: Update tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "esnext",
    "lib": ["es2023", "DOM"],
    "moduleDetection": "force",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "types": [],
    "strict": true,
    "noUnusedLocals": true,
    "declaration": true,
    "noEmit": true,
    "allowImportingTsExtensions": true,
    "esModuleInterop": true,
    "isolatedModules": true,
    "verbatimModuleSyntax": true,
    "skipLibCheck": true,
    "composite": true,
    "incremental": true
  },
  "include": ["src", "docs/.vitepress/theme"],
  "exclude": ["docs/.vitepress/cache"],
  "references": [{ "path": "./src" }]
}
```

- [ ] **Step 2: Create src/tsconfig.json for component library**

```json
{
  "extends": "../tsconfig.json",
  "compilerOptions": {
    "outDir": "../dist",
    "rootDir": ".",
    "composite": true,
    "incremental": true,
    "declaration": true,
    "declarationMap": true
  },
  "include": ["./**/*.ts", "./**/*.vue"],
  "exclude": ["node_modules", "dist"]
}
```

- [ ] **Step 3: Run `vp check` to verify TypeScript configuration**

---

## Task 6: Update documentation for new imports

**Files:**

- Modify: `README.md`

Update documentation to show new subpath import options.

- [ ] **Step 1: Add subpath import examples to README**

````markdown
### 按模块引入

```typescript
// 只引入组件
import { YdButton, YdTable } from "yd-admin/components";

// 只引入组合式函数
import { useTableVirtual } from "yd-admin/composables";

// 只引入工具函数
import { cn, debounce } from "yd-admin/utils";

// 只引入类型
import type { YdTableProps } from "yd-admin/types";
```
````

- [ ] **Step 2: Update bundle size information**

```markdown
## 📊 Bundle 信息

| 文件           | 大小        | Gzip        |
| -------------- | ----------- | ----------- |
| dist/index.js  | ~800 KB     | ~180 KB     |
| dist/index.mjs | ~780 KB     | ~175 KB     |
| dist/style.css | ~278 KB     | ~35 KB      |
| **总计**       | **~1.9 MB** | **~390 KB** |
```

- [ ] **Step 3: Run `vp check` to verify no lint/type errors**

---

## Task 7: Add package.json scripts for validation

**Files:**

- Modify: `package.json`

Add scripts to validate package exports and types.

- [ ] **Step 1: Add validation scripts**

```json
{
  "scripts": {
    "build": "vp pack",
    "dev": "vp pack --watch",
    "test": "vp test",
    "check": "vp check",
    "prepublishOnly": "vp run build",
    "prepare": "vp config",
    "docs:dev": "vitepress dev docs",
    "docs:build": "vitepress build docs",
    "docs:preview": "vitepress preview docs",
    "validate:exports": "node scripts/validate-exports.js",
    "validate:types": "vue-tsc --noEmit"
  }
}
```

- [ ] **Step 2: Create scripts/validate-exports.js**

```javascript
import { readFileSync } from "fs";
import { resolve } from "path";

const pkg = JSON.parse(readFileSync(resolve("package.json"), "utf-8"));

console.log("Validating package exports...");

// Check main field
if (!pkg.main) {
  console.error("❌ Missing 'main' field");
  process.exit(1);
}

// Check module field
if (!pkg.module) {
  console.error("❌ Missing 'module' field");
  process.exit(1);
}

// Check exports field
if (!pkg.exports) {
  console.error("❌ Missing 'exports' field");
  process.exit(1);
}

// Check types field
if (!pkg.types) {
  console.error("❌ Missing 'types' field");
  process.exit(1);
}

console.log("✅ Package exports validation passed");
```

- [ ] **Step 3: Run `vp check` to verify no lint/type errors**

---

## Task 8: Verify build output structure

**Files:**

- None (verification task)

Verify that the build output matches the expected structure for component library.

- [ ] **Step 1: Run build**

```bash
vp build
```

- [ ] **Step 2: Check dist directory structure**

```bash
ls -la dist/
ls -la dist/components/
ls -la dist/composables/
ls -la dist/utils/
```

- [ ] **Step 3: Verify ESM and CJS outputs exist**

```bash
ls dist/index.mjs
ls dist/index.js
```

- [ ] **Step 4: Verify type declarations exist**

```bash
ls dist/index.d.ts
ls dist/components/index.d.ts
ls dist/composables/index.d.ts
```

- [ ] **Step 5: Test package in a consuming project**

```bash
# Create test project
mkdir test-consumer && cd test-consumer
npm init -y
npm install yd-admin

# Test imports
echo 'import { YdButton } from "yd-admin";' > test.ts
echo 'import { YdButton } from "yd-admin/components";' > test2.ts
echo 'import { useTableVirtual } from "yd-admin/composables";' > test3.ts
```

- [ ] **Step 6: Run `vp check` to verify no lint/type errors**

---

## Out of Scope (documented for future)

- **Per-component type declarations**: Requires significant build configuration changes
- **Individual component exports**: Would require updating all component files
- **Bundle analyzer integration**: Can be added later for monitoring
- **Automated versioning**: Separate initiative for release management
