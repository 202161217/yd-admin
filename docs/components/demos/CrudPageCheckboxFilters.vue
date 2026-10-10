<template>
  <YdCrudPage :columns="columns" :data="data" :total="data.length" :filters="filters" />
</template>

<script setup lang="ts">
import { ref } from "vue";
import YdCrudPage from "../../../src/components/layout/crud-page/crud-page.vue";
import type { Column } from "../../../src/components/data-display/table/types";
import type { CrudPageFilter } from "../../../src/components/layout/crud-page/types";

const columns: Column[] = [
  { key: "id", title: "ID", width: 80 },
  { key: "name", title: "名称", minWidth: 120 },
  { key: "status", title: "状态", width: 100 },
  { key: "createTime", title: "创建时间", width: 180 },
];

const filters: CrudPageFilter[] = [
  { field: "name", label: "名称", type: "input", showCheckbox: true },
  {
    field: "status",
    label: "状态",
    type: "select",
    showCheckbox: true,
    options: [
      { label: "启用", value: "active" },
      { label: "禁用", value: "inactive" },
    ],
  },
  {
    field: "createTime",
    label: "创建时间",
    type: "daterange",
    showCheckbox: true,
    enabled: false,
  },
];

const data = ref([
  { id: 1, name: "用户管理", status: "active", createTime: "2024-01-15 10:30:00" },
  { id: 2, name: "角色管理", status: "inactive", createTime: "2024-02-20 14:20:00" },
  { id: 3, name: "权限管理", status: "active", createTime: "2024-03-10 09:15:00" },
  { id: 4, name: "菜单管理", status: "active", createTime: "2024-04-05 16:45:00" },
  { id: 5, name: "字典管理", status: "inactive", createTime: "2024-05-12 11:00:00" },
  { id: 6, name: "日志管理", status: "active", createTime: "2024-06-18 08:30:00" },
  { id: 7, name: "通知管理", status: "active", createTime: "2024-07-22 13:10:00" },
  { id: 8, name: "文件管理", status: "inactive", createTime: "2024-08-30 17:20:00" },
  { id: 9, name: "数据字典", status: "active", createTime: "2024-09-14 09:00:00" },
  { id: 10, name: "系统配置", status: "active", createTime: "2024-10-08 15:30:00" },
  { id: 11, name: "操作日志", status: "inactive", createTime: "2024-11-05 10:45:00" },
  { id: 12, name: "登录日志", status: "active", createTime: "2024-12-01 08:15:00" },
]);
</script>
