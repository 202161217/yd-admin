<template>
  <div class="table-events-demo">
    <div class="demo-toolbar">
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

    <div class="event-log">
      <div class="log-header">事件日志（最新在上，最多保留 8 条）</div>
      <ul v-if="log.length">
        <li v-for="(e, i) in log" :key="i">
          <span class="log-type">{{ e.type }}</span>
          <span class="log-payload">{{ e.payload }}</span>
          <span class="log-time">{{ e.time }}</span>
        </li>
      </ul>
      <p v-else class="log-empty">尚无事件，点击上方按钮或操作表格试试。</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import YdButton from "../../../src/components/base/button/button.vue";
import YdTable from "../../../src/components/data-display/table/table.vue";
import type { ProxyConfig, EditRules } from "../../../src/components/data-display/table/types";
import type { TableRow } from "../../../src/types";

interface LogEntry {
  type: string;
  payload: string;
  time: string;
}

const tableRef = ref<InstanceType<typeof YdTable> | null>(null);

const data = ref<TableRow[]>([
  { id: 1, name: "张三", age: 28, dept: "技术部" },
  { id: 2, name: "", age: 32, dept: "市场部" },
  { id: 3, name: "王五", age: 25, dept: "技术部" },
]);

const columns = ref([
  { title: "ID", key: "id", width: "60px" },
  { title: "姓名", key: "name", width: "120px", editable: true },
  { title: "年龄", key: "age", width: "80px" },
  { title: "部门", key: "dept", width: "120px" },
]);

const editRules: EditRules = {
  name: [{ required: true, message: "姓名必填" }],
};

const proxyConfig = ref<ProxyConfig>({
  ajax: {
    query: async () => {
      await new Promise((r) => setTimeout(r, 300));
      return {
        data: [
          { id: 101, name: "远程-A", age: 40, dept: "远程部" },
          { id: 102, name: "远程-B", age: 41, dept: "远程部" },
        ],
        total: 2,
      };
    },
  },
});

const log = ref<LogEntry[]>([]);

function push(type: string, payload: string) {
  const time = new Date().toLocaleTimeString();
  log.value = [{ type, payload, time }, ...log.value].slice(0, 8);
}

function onCellFocus(rowIndex: number, columnKey: string) {
  push("cell-focus", `(${rowIndex}, ${columnKey})`);
}
function onCellValidate(rowIndex: number, columnKey: string, valid: boolean) {
  push("cell-validate", `(${rowIndex}, ${columnKey}) => ${valid}`);
}
function onImport(rows: TableRow[]) {
  push("import", `${rows.length} 行：${JSON.stringify(rows[0] ?? {})}`);
}
function onProxyLoad(rows: TableRow[], total: number) {
  push("proxy-data-load", `${rows.length} 行 / total=${total}`);
}

function triggerFocus() {
  tableRef.value?.focusCell(0, "name");
}
function triggerValidate() {
  const row = data.value[0];
  if (row) tableRef.value?.validateCell(0, "name", row.name, row);
}
function triggerImport() {
  tableRef.value?.importFromString('[{"name":"导入-A"},{"name":"导入-B"}]', "json");
}
function triggerProxy() {
  tableRef.value?.loadData();
}
</script>

<style scoped>
.table-events-demo {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.demo-toolbar {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.event-log {
  border: 1px solid var(--yd-border-color, #e5e7eb);
  border-radius: 8px;
  padding: 12px;
  background: var(--yd-bg-color, #fafafa);
}
.log-header {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 8px;
}
.event-log ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.event-log li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-family: var(--yd-font-mono, monospace);
}
.log-type {
  flex: 0 0 auto;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--yd-color-primary-50, #eef2ff);
  color: var(--yd-color-primary-600, #4f46e5);
  font-weight: 600;
}
.log-payload {
  flex: 1 1 auto;
  color: var(--yd-text-color, #374151);
}
.log-time {
  flex: 0 0 auto;
  opacity: 0.6;
}
.log-empty {
  margin: 0;
  font-size: 12px;
  opacity: 0.6;
}
</style>
