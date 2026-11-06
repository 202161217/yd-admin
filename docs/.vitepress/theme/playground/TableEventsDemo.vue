<script setup lang="ts">
import { ref } from "vue";
import type { TableRow } from "../../../../src/types";
import type { Column } from "../../../../src/components/data-display/table/types";

interface LogEntry {
  type: string;
  payload: string;
  time: string;
}

const tableRef = ref<any>(null);
const data = ref<TableRow[]>([
  { id: 1, name: "张三", age: 28, dept: "技术部", role: "前端工程师", email: "zhangsan@yd.com" },
  { id: 2, name: "李四", age: 32, dept: "市场部", role: "产品经理", email: "lisi@yd.com" },
  { id: 3, name: "王五", age: 25, dept: "技术部", role: "后端工程师", email: "wangwu@yd.com" },
]);
const columns: Column[] = [
  { title: "ID", key: "id", width: "60px" },
  { title: "姓名", key: "name", width: "120px", editable: true },
  { title: "年龄", key: "age", width: "80px", editable: true },
  { title: "部门", key: "dept", width: "120px" },
  { title: "职位", key: "role", width: "140px" },
  { title: "邮箱", key: "email" },
];
const editRules = {
  name: [{ required: true, message: "姓名必填" }],
  age: [{ message: "年龄需为非负整数" }],
};
const proxyConfig = {
  ajax: {
    query: () => Promise.resolve({ data: data.value, total: data.value.length }),
    save: ({ row }: any) => Promise.resolve({ data: row }),
  },
};
const log = ref<LogEntry[]>([]);
function pushLog(type: string, payload: string) {
  log.value = [{ type, payload, time: new Date().toLocaleTimeString() }, ...log.value].slice(0, 8);
}
function onCellFocus({ row, column }: any) {
  pushLog("cell-focus", `${column?.key} @ row ${row?.id}`);
}
function onCellValidate({ row, column, valid, message }: any) {
  pushLog("cell-validate", `${column?.key} ${valid ? "✓" : `✗ ${message}`}`);
}
function onImport({ data: imported }: any) {
  pushLog("import", `${imported?.length ?? 0} rows`);
}
function onProxyLoad({ data: d }: any) {
  pushLog("proxy-load", `${d?.length ?? 0} rows`);
}
function triggerFocus() {
  tableRef.value?.focusCell?.(0, 1);
  pushLog("trigger", "focus row 0 cell 1");
}
function triggerValidate() {
  tableRef.value?.validateCell?.(0, 1);
  pushLog("trigger", "validate row 0 cell 1");
}
function triggerImport() {
  const fake = [
    { id: 99, name: "导入用户", age: 99, dept: "导入部", role: "测试", email: "imp@test.com" },
  ];
  tableRef.value?.importData?.(fake);
  pushLog("trigger", "import 1 row");
}
function triggerProxy() {
  tableRef.value?.refreshProxy?.();
  pushLog("trigger", "proxy refresh");
}
</script>

<template>
  <div class="yd-pg-events-demo">
    <div class="yd-pg-events-demo__toolbar">
      <YdButton size="small" @click="triggerFocus">聚焦第 1 行「姓名」</YdButton>
      <YdButton size="small" @click="triggerValidate">校验第 1 行「姓名」</YdButton>
      <YdButton size="small" @click="triggerImport">模拟导入 JSON</YdButton>
      <YdButton size="small" @click="triggerProxy">加载远程数据</YdButton>
    </div>
    <YdTable
      ref="tableRef"
      :data="data"
      :columns="columns"
      :edit-rules="editRules"
      :proxy-config="proxyConfig"
      :keyboard-config="{ enabled: true }"
      :bordered="true"
      :stripe="true"
      @cell-focus="onCellFocus"
      @cell-validate="onCellValidate"
      @import="onImport"
      @proxy-data-load="onProxyLoad"
    />
    <div class="yd-pg-events-demo__log">
      <div class="yd-pg-events-demo__log-header">事件日志（最新在上，最多保留 8 条）</div>
      <ul v-if="log.length">
        <li v-for="(e, i) in log" :key="i">
          <span class="yd-pg-events-demo__log-type">{{ e.type }}</span>
          <span class="yd-pg-events-demo__log-payload">{{ e.payload }}</span>
          <span class="yd-pg-events-demo__log-time">{{ e.time }}</span>
        </li>
      </ul>
      <p v-else class="yd-pg-events-demo__log-empty">尚无事件，点击上方按钮或操作表格试试。</p>
    </div>
  </div>
</template>

<style scoped>
.yd-pg-events-demo__toolbar {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}
.yd-pg-events-demo__log {
  margin-top: 16px;
  font-size: 12px;
}
.yd-pg-events-demo__log-header {
  font-weight: 600;
  margin-bottom: 6px;
}
.yd-pg-events-demo__log-type {
  font-weight: 600;
  margin-right: 8px;
}
.yd-pg-events-demo__log-payload {
  color: var(--vp-c-text-2);
  margin-right: 8px;
}
.yd-pg-events-demo__log-time {
  color: var(--vp-c-text-3);
}
.yd-pg-events-demo__log-empty {
  color: var(--vp-c-text-3);
  font-style: italic;
}
</style>
