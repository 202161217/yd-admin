<template>
  <YdCrudPage
    :columns="columns"
    :data="data"
    :total="data.length"
    :actions="actions"
    @query="handleQuery"
  />
</template>

<script setup lang="ts">
import { ref } from "vue";
import YdCrudPage from "../../../src/components/layout/crud-page/crud-page.vue";
import type { Column } from "../../../src/components/data-display/table/types";
import type { CrudPageAction } from "../../../src/components/layout/crud-page/types";

const columns: Column[] = [
  { key: "id", title: "ID", width: 80 },
  { key: "name", title: "名称", minWidth: 120 },
  { key: "desc", title: "描述", minWidth: 200 },
  { key: "createTime", title: "创建时间", width: 180 },
];

const actions: CrudPageAction[] = [
  { text: "新增", variant: "primary", onClick: () => alert("点击了新增") },
  { text: "导出", onClick: () => alert("点击了导出") },
  { text: "批量删除", variant: "error", disabled: true },
];

const data = ref([
  {
    id: 1,
    name: "用户管理",
    desc: "管理系统用户账号，包括创建、编辑、删除用户",
    createTime: "2024-01-15 10:30:00",
  },
  {
    id: 2,
    name: "角色管理",
    desc: "管理系统角色权限，支持角色分配和权限配置",
    createTime: "2024-02-20 14:20:00",
  },
  {
    id: 3,
    name: "权限管理",
    desc: "管理菜单和按钮权限，支持细粒度权限控制",
    createTime: "2024-03-10 09:15:00",
  },
  {
    id: 4,
    name: "菜单管理",
    desc: "管理系统菜单结构，支持多级菜单配置",
    createTime: "2024-04-05 16:45:00",
  },
  {
    id: 5,
    name: "字典管理",
    desc: "管理系统字典数据，支持字典项的增删改查",
    createTime: "2024-05-12 11:00:00",
  },
  {
    id: 6,
    name: "日志管理",
    desc: "记录系统操作日志，支持日志查询和导出",
    createTime: "2024-06-18 08:30:00",
  },
  {
    id: 7,
    name: "通知管理",
    desc: "管理系统通知公告，支持消息推送和订阅",
    createTime: "2024-07-22 13:10:00",
  },
  {
    id: 8,
    name: "文件管理",
    desc: "管理文件上传下载，支持文件预览和分享",
    createTime: "2024-08-30 17:20:00",
  },
  {
    id: 9,
    name: "数据字典",
    desc: "管理系统数据字典，支持字典分类管理",
    createTime: "2024-09-14 09:00:00",
  },
  {
    id: 10,
    name: "系统配置",
    desc: "管理系统参数配置，支持动态调整系统设置",
    createTime: "2024-10-08 15:30:00",
  },
]);

function handleQuery(params: Record<string, any>) {
  console.log("查询参数:", params);
}
</script>
