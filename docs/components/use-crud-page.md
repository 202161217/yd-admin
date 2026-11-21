# useCrudPage 增删改查

`useCrudPage` 是 CRUD 页面的核心组合式函数，封装了列表查询、分页、排序、新增、编辑、删除等标准操作。

## 类型定义

```typescript
function useCrudPage<T extends Record<string, any>>(
  options: UseCrudPageOptions<T>,
): UseCrudPageReturn<T>;

interface UseCrudPageOptions<T> {
  api: CrudApi<T>;
  defaultQuery?: Partial<T>;
  immediate?: boolean;
  pagination?: boolean | UseCrudPagePaginationProps;
}

interface CrudApi<T> {
  list: (params: any) => Promise<{ data: T[]; total: number }>;
  create?: (data: Partial<T>) => Promise<any>;
  update?: (id: string | number, data: Partial<T>) => Promise<any>;
  delete?: (id: string | number) => Promise<any>;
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

const { data, loading, pagination, query, refresh, create, update, remove } = useCrudPage<User>({
  api: {
    list: (params) => fetch("/api/users", { params }).then((r) => r.json()),
    create: (data) => fetch("/api/users", { method: "POST", body: data }),
    update: (id, data) => fetch(`/api/users/${id}`, { method: "PUT", body: data }),
    delete: (id) => fetch(`/api/users/${id}`, { method: "DELETE" }),
  },
  pagination: { pageSize: 20 },
});

// 高级搜索
const search = () => {
  query.value = { name: "张三", role: "admin" };
  refresh();
};
</script>
```

## 返回值

| 返回         | 类型                                                        | 说明       |
| ------------ | ----------------------------------------------------------- | ---------- |
| `data`       | `Ref<T[]>`                                                  | 当前页数据 |
| `loading`    | `Ref<boolean>`                                              | 加载状态   |
| `pagination` | `Ref<UseCrudPagePaginationReturn>`                          | 分页状态   |
| `query`      | `Ref<Partial<T>>`                                           | 查询参数   |
| `refresh`    | `() => Promise<void>`                                       | 刷新列表   |
| `create`     | `(data: Partial<T>) => Promise<void>`                       | 新增       |
| `update`     | `(id: string \| number, data: Partial<T>) => Promise<void>` | 编辑       |
| `remove`     | `(id: string \| number) => Promise<void>`                   | 删除       |

## useCrudPagePagination

独立的分页组合式函数，适用于自定义 CRUD 实现：

```typescript
function useCrudPagePagination(props?: UseCrudPagePaginationProps): UseCrudPagePaginationReturn;
```

## 相关组件

- [CrudPage 增删改查页面](./crud-page)
