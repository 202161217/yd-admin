<template>
  <div class="table-resize-demo">
    <p class="demo-hint">
      把鼠标移到<strong>表头单元格的右边缘</strong>，光标变成左右箭头后即可<strong>拖拽调整列宽</strong>。
      下方面板实时显示 <code>column-resize</code> 事件回调的列 key 与新宽度。
    </p>

    <YdTable
      ref="tableRef"
      :data="data"
      :columns="columns"
      :bordered="true"
      :stripe="true"
      @column-resize="onColumnResize"
    />

    <div class="resize-log">
      <div class="log-header">拖拽日志（最新在上，最多保留 8 条）</div>
      <ul v-if="log.length">
        <li v-for="(e, i) in log" :key="i">
          <span class="log-type">{{ e.key }}</span>
          <span class="log-payload">{{ e.width }}</span>
          <span class="log-time">{{ e.time }}</span>
        </li>
      </ul>
      <p v-else class="log-empty">尚未拖拽，试着拖动任意可拖拽列的右边框。</p>
    </div>

    <div class="demo-notes">
      <h5>要点</h5>
      <ul>
        <li>列需声明 <code>resizable: true</code> 才能拖拽；未声明的列右边缘无手柄。</li>
        <li><code>minWidth</code> / <code>maxWidth</code> 会钳制拖拽范围（可解析为像素时）。</li>
        <li>最后一列「备注」设为 <code>width: 'auto'</code>，由内容自适应并撑满剩余空间。</li>
        <li>
          拖拽为<strong>非受控</strong>，结果通过
          <code>column-resize</code> 事件回传，可据此持久化列宽。
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import YdTable from "../../../src/components/data-display/table/table.vue";
import type { TableRow } from "../../../src/types";

interface LogEntry {
  key: string;
  width: string;
  time: string;
}

const tableRef = ref<InstanceType<typeof YdTable> | null>(null);

const data = ref<TableRow[]>([
  { id: 1, name: "张三", age: 28, dept: "技术部", remark: "负责前端架构设计" },
  { id: 2, name: "李四", age: 32, dept: "市场部", remark: "渠道拓展" },
  { id: 3, name: "王五", age: 25, dept: "技术部", remark: "后端开发，关注性能优化与稳定性" },
  { id: 4, name: "赵六", age: 41, dept: "人事部", remark: "招聘与培训" },
]);

const columns = ref([
  { title: "ID", key: "id", width: "64px", resizable: true },
  { title: "姓名", key: "name", width: "120px", resizable: true, minWidth: 80, maxWidth: 240 },
  { title: "年龄", key: "age", width: "90px", resizable: true, minWidth: 60, maxWidth: 160 },
  { title: "部门", key: "dept", width: "120px", resizable: true },
  { title: "备注", key: "remark", width: "auto", resizable: true, minWidth: 120 },
]);

const log = ref<LogEntry[]>([]);

function onColumnResize(key: string, width: string) {
  const time = new Date().toLocaleTimeString();
  log.value = [{ key, width, time }, ...log.value].slice(0, 8);
}
</script>

<style scoped>
.table-resize-demo {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.demo-hint {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--yd-text-color, #374151);
}
.demo-hint strong {
  color: var(--yd-color-primary-600, #4f46e5);
}
.demo-hint code,
.demo-notes code {
  font-family: var(--yd-font-mono, monospace);
  font-size: 12px;
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--yd-color-primary-50, #eef2ff);
  color: var(--yd-color-primary-700, #4338ca);
}
.resize-log {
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
.resize-log ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.resize-log li {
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
.demo-notes {
  border: 1px dashed var(--yd-border-color, #e5e7eb);
  border-radius: 8px;
  padding: 12px 16px;
  background: var(--yd-bg-elevated, #fff);
}
.demo-notes h5 {
  margin: 0 0 8px;
  font-size: 13px;
}
.demo-notes ul {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--yd-text-color, #374151);
}
</style>
