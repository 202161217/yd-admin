<script setup lang="ts">
import { ref } from "vue";
import type { TableRow } from "../../../../src/types";
import type { Column } from "../../../../src/components/data-display/table/types";

interface LogEntry {
  key: string;
  width: string;
  time: string;
}

const data = ref<TableRow[]>([
  { id: 1, name: "张三", age: 28, dept: "技术部", remark: "负责前端架构设计" },
  { id: 2, name: "李四", age: 32, dept: "市场部", remark: "渠道拓展" },
  { id: 3, name: "王五", age: 25, dept: "技术部", remark: "后端开发，关注性能优化与稳定性" },
  { id: 4, name: "赵六", age: 41, dept: "人事部", remark: "招聘与培训" },
]);
const columns = ref<Column[]>([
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

<template>
  <div class="yd-pg-resize-demo">
    <p class="yd-pg-resize-demo__hint">
      把鼠标移到<strong>表头单元格的右边缘</strong>，光标变成左右箭头后即可<strong>拖拽调整列宽</strong>。
      下方面板实时显示 <code>column-resize</code> 事件回调的列 key 与新宽度。
    </p>
    <YdTable
      :data="data"
      :columns="columns"
      :bordered="true"
      :stripe="true"
      @column-resize="onColumnResize"
    />
    <div class="yd-pg-resize-demo__log">
      <div class="yd-pg-resize-demo__log-header">拖拽日志（最新在上，最多保留 8 条）</div>
      <ul v-if="log.length">
        <li v-for="(e, i) in log" :key="i">
          <span class="yd-pg-resize-demo__log-type">{{ e.key }}</span>
          <span class="yd-pg-resize-demo__log-payload">{{ e.width }}</span>
          <span class="yd-pg-resize-demo__log-time">{{ e.time }}</span>
        </li>
      </ul>
      <p v-else class="yd-pg-resize-demo__log-empty">尚未拖拽，试着拖动任意可拖拽列的右边框。</p>
    </div>
    <div class="yd-pg-resize-demo__notes">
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

<style scoped>
.yd-pg-resize-demo__hint {
  margin-bottom: 12px;
  font-size: 13px;
  color: var(--vp-c-text-2);
}
.yd-pg-resize-demo__log {
  margin-top: 16px;
  font-size: 12px;
}
.yd-pg-resize-demo__log-header {
  font-weight: 600;
  margin-bottom: 6px;
}
.yd-pg-resize-demo__log-type {
  font-weight: 600;
  margin-right: 8px;
}
.yd-pg-resize-demo__log-payload {
  color: var(--vp-c-text-2);
  margin-right: 8px;
}
.yd-pg-resize-demo__log-time {
  color: var(--vp-c-text-3);
}
.yd-pg-resize-demo__log-empty {
  color: var(--vp-c-text-3);
  font-style: italic;
}
.yd-pg-resize-demo__notes {
  margin-top: 12px;
  font-size: 12px;
  color: var(--vp-c-text-2);
}
.yd-pg-resize-demo__notes h5 {
  margin: 0 0 6px 0;
  font-size: 13px;
  color: var(--vp-c-text-1);
}
.yd-pg-resize-demo__notes ul {
  margin: 0;
  padding-left: 18px;
}
</style>
