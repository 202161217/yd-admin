<template>
  <YdTable
    :data="data"
    :columns="columns"
    bordered
    stripe
    :height="400"
    stickyHeader
    :pagination="true"
    :pageSize="10"
  />
</template>

<script setup lang="ts">
import { ref } from "vue";
import YdTable from "../../../src/components/data-display/table/table.vue";

const data = ref([
  {
    id: 1,
    name: "张三",
    age: 28,
    status: "active",
    department: "技术部",
    createTime: "2024-01-15",
    score: 95,
  },
  {
    id: 2,
    name: "李四",
    age: 32,
    status: "inactive",
    department: "市场部",
    createTime: "2024-02-20",
    score: 82,
  },
  {
    id: 3,
    name: "王五",
    age: 25,
    status: "active",
    department: "技术部",
    createTime: "2024-03-10",
    score: 88,
  },
  {
    id: 4,
    name: "赵六",
    age: 30,
    status: "active",
    department: "人事部",
    createTime: "2024-01-25",
    score: 91,
  },
  {
    id: 5,
    name: "钱七",
    age: 27,
    status: "inactive",
    department: "财务部",
    createTime: "2024-04-05",
    score: 76,
  },
  {
    id: 6,
    name: "孙八",
    age: 35,
    status: "active",
    department: "技术部",
    createTime: "2024-02-14",
    score: 93,
  },
  {
    id: 7,
    name: "周九",
    age: 29,
    status: "active",
    department: "市场部",
    createTime: "2024-03-22",
    score: 85,
  },
  {
    id: 8,
    name: "吴十",
    age: 31,
    status: "inactive",
    department: "人事部",
    createTime: "2024-05-01",
    score: 79,
  },
  {
    id: 9,
    name: "郑十一",
    age: 26,
    status: "active",
    department: "技术部",
    createTime: "2024-01-30",
    score: 90,
  },
  {
    id: 10,
    name: "冯十二",
    age: 33,
    status: "active",
    department: "财务部",
    createTime: "2024-04-18",
    score: 87,
  },
  {
    id: 11,
    name: "陈十三",
    age: 28,
    status: "inactive",
    department: "技术部",
    createTime: "2024-02-28",
    score: 84,
  },
  {
    id: 12,
    name: "褚十四",
    age: 30,
    status: "active",
    department: "市场部",
    createTime: "2024-03-15",
    score: 92,
  },
]);

const columns = ref([
  { title: "ID", key: "id", width: "60px", fixed: "left" as const, sortable: true },
  {
    title: "姓名",
    key: "name",
    width: "100px",
    filterable: true,
    sortable: true,
    multipleSortable: true,
  },
  {
    title: "年龄",
    key: "age",
    width: "80px",
    filterable: true,
    filterType: "number" as const,
    sortable: true,
  },
  {
    title: "状态",
    key: "status",
    width: "100px",
    filterable: true,
    filterType: "select" as const,
    filterOptions: [
      { label: "启用", value: "active" },
      { label: "禁用", value: "inactive" },
    ],
  },
  {
    title: "部门",
    key: "department",
    width: "100px",
    filterable: true,
    filterType: "select" as const,
  },
  {
    title: "入职日期",
    key: "createTime",
    width: "120px",
    filterable: true,
    filterType: "date" as const,
    sortable: true,
  },
  {
    title: "评分",
    key: "score",
    width: "80px",
    filterable: true,
    filterType: "number" as const,
    sortable: true,
  },
  { title: "操作", key: "action", width: "100px", fixed: "right" as const },
]);
</script>
