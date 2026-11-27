# useCrudPage 增删改查

`useCrudPage` 是 CRUD 页面的核心组合式函数，封装列表查询、筛选、分页与删除后的状态流转。与 `YdCrudPage` 组件配合使用，也可独立用于自定义 CRUD 页面。

## 类型定义

```typescript
function useCrudPage<T = unknown>(options: UseCrudPageOptions<T>): UseCrudPageReturn<T>;

interface CrudApi<T = unknown> {
  list: (params: Record<string, unknown>) => Promise<{ data: T[]; total: number }>;
  save?: (data: Partial<T>) => Promise<unknown>;
  delete?: (id: string | number) => Promise<unknown>;
}

interface UseCrudPageOptions<T = unknown> {
  api: CrudApi<T>;
  pageSize?: number;
  immediate?: boolean;
  beforeSearch?: (params: Record<string, unknown>) => Record<string, unknown>;
  initialFilters?: Record<string, unknown>;
  onSuccess?: (result: { data: T[]; total: number }) => void;
  onError?: (error: unknown) => void;
  onDeleted?: () => void;
}

interface UseCrudPageReturn<T> {
  data: Ref<T[]>;
  loading: Ref<boolean>;
  total: Ref<number>;
  page: Ref<number>;
  pageSize: Ref<number>;
  filterValues: Record<string, unknown>;
  query: (extraParams?: Record<string, unknown>) => Promise<void>;
  reset: () => Promise<void>;
  handlePageChange: (page: number) => void;
  handlePageSizeChange: (pageSize: number) => void;
  refresh: () => Promise<void>;
  handleDelete: (id: string | number) => Promise<void>;
  setFilters: (filters: Record<string, unknown>) => void;
}
```

## 基本用法

```vue
<script setup lang="ts">
import { useCrudPage } from "yd-admin";

interface User {
  id: number;
  name: string;
  email: string;
  role: string;
}

const {
  data,
  loading,
  total,
  page,
  pageSize,
  filterValues,
  query,
  reset,
  handlePageChange,
  handlePageSizeChange,
  refresh,
  handleDelete,
  setFilters,
} = useCrudPage<User>({
  api: {
    list: async (params) => {
      const res = await api.getUserList(params);
      return { data: res.records, total: res.total };
    },
    delete: (id) => api.deleteUser(id),
  },
  pageSize: 20,
  initialFilters: { status: "active" },
});

// 高级搜索
const search = () => setFilters({ name: "张三", role: "admin" });
</script>
```

## 选项

| 选项             | 类型                                                           | 默认值 | 说明                                        |
| ---------------- | -------------------------------------------------------------- | ------ | ------------------------------------------- |
| `api`            | `CrudApi<T>`                                                   | —      | 必填。`list` 必需，`save` / `delete` 可选   |
| `pageSize`       | `number`                                                       | `15`   | 每页条数                                    |
| `immediate`      | `boolean`                                                      | `true` | 是否在创建时立即查询一次                    |
| `beforeSearch`   | `(params: Record<string, unknown>) => Record<string, unknown>` | —      | 查询前对参数的最后加工                      |
| `initialFilters` | `Record<string, unknown>`                                      | `{}`   | 初始筛选条件；`reset()` 会恢复为这份        |
| `onSuccess`      | `(result: { data: T[]; total: number }) => void`               | —      | 查询成功后回调                              |
| `onError`        | `(error: unknown) => void`                                     | —      | 查询失败后回调（同时清空 `data` / `total`） |
| `onDeleted`      | `() => void`                                                   | —      | 删除成功后回调（在重新查询之前）            |

## 返回值

| 返回                   | 类型                                                       | 说明                                               |
| ---------------------- | ---------------------------------------------------------- | -------------------------------------------------- |
| `data`                 | `Ref<T[]>`                                                 | 当前页数据                                         |
| `loading`              | `Ref<boolean>`                                             | 加载状态                                           |
| `total`                | `Ref<number>`                                              | 总数据量                                           |
| `page`                 | `Ref<number>`                                              | 当前页码                                           |
| `pageSize`             | `Ref<number>`                                              | 每页条数                                           |
| `filterValues`         | `Record<string, unknown>`                                  | 筛选条件值（`reactive`，可直接改字段）             |
| `query`                | `(extraParams?: Record<string, unknown>) => Promise<void>` | 执行查询；`extraParams` 会覆盖同名的筛选/分页键    |
| `reset`                | `() => Promise<void>`                                      | 清空筛选并恢复 `initialFilters`，回到第 1 页后查询 |
| `handlePageChange`     | `(page: number) => void`                                   | 切换页码并查询                                     |
| `handlePageSizeChange` | `(pageSize: number) => void`                               | 改每页条数、回到第 1 页并查询                      |
| `refresh`              | `() => Promise<void>`                                      | 按当前条件重新查询                                 |
| `handleDelete`         | `(id: string \| number) => Promise<void>`                  | 删除后回调并按需回退一页                           |
| `setFilters`           | `(filters: Record<string, unknown>) => void`               | 合并筛选条件、回到第 1 页并查询                    |

## 删除后的页码回退

`handleDelete` 在删除成功且**当前页只剩 1 条、且不在第 1 页**时先 `page--` 再查询，避免停在空页上。

## useCrudPagePagination

`YdCrudPage` 内部使用的分页桥接（受控）：把 `page` / `pageSize` props 与 `update:page` / `update:pageSize` / `change` 事件双向接起来。

```typescript
function useCrudPagePagination(
  props: UseCrudPagePaginationProps,
  emit: (event: string, ...args: unknown[]) => void,
): UseCrudPagePaginationReturn;

interface UseCrudPagePaginationProps {
  page: number;
  pageSize: number;
}

interface UseCrudPagePaginationReturn {
  internalPage: WritableComputedRef<number>;
  internalPageSize: WritableComputedRef<number>;
  handlePageChange: (page: number, pageSize: number) => void;
  handlePageSizeChange: (pageSize: number) => void;
}
```

## 相关组件

- [CrudPage 增删改查页面](./crud-page)
