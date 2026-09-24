<template>
  <div class="demo-section">
    <h3>普通模式 - 自动列居中</h3>
    <YdTable
      :data="data"
      :columns="columns"
      bordered
      stripe
      seqColumn
      checkboxColumn
      expandable
      :height="320"
    >
      <template #expand="{ row }">
        <div style="padding: 12px">
          <strong>{{ row.name }}</strong> 的详细信息：<br />
          部门：{{ row.department }}，入职时间：{{ row.createTime }}
        </div>
      </template>
    </YdTable>

    <h3 style="margin-top: 32px">虚拟滚动模式 - 自动列居中</h3>
    <YdTable
      :data="virtualData"
      :columns="columns"
      bordered
      stripe
      seqColumn
      checkboxColumn
      expandable
      virtualScroll
      :rowHeight="48"
      :height="320"
    >
      <template #expand="{ row }">
        <div style="padding: 12px">
          <strong>{{ row.name }}</strong> 的详细信息：<br />
          部门：{{ row.department }}，入职时间：{{ row.createTime }}
        </div>
      </template>
    </YdTable>

    <h3 style="margin-top: 32px">单选模式 - 自动列居中</h3>
    <YdTable :data="data" :columns="columns" bordered stripe seqColumn radioColumn :height="320" />
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import YdTable from "../../../src/components/data-display/table/table.vue";

const data = ref([
  { id: 1, name: "张三", age: 28, department: "技术部", createTime: "2024-01-15", score: 95 },
  { id: 2, name: "李四", age: 32, department: "市场部", createTime: "2024-02-20", score: 82 },
  { id: 3, name: "王五", age: 25, department: "技术部", createTime: "2024-03-10", score: 88 },
  { id: 4, name: "赵六", age: 30, department: "人事部", createTime: "2024-01-25", score: 91 },
  { id: 5, name: "钱七", age: 27, department: "财务部", createTime: "2024-04-05", score: 76 },
]);

const virtualData = ref(
  Array.from({ length: 100 }, (_, i) => ({
    id: i + 1,
    name: `用户${String(i + 1).padStart(3, "0")}`,
    age: 22 + (i % 15),
    department: ["技术部", "市场部", "人事部", "财务部"][i % 4],
    createTime: `2024-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 28) + 1).padStart(2, "0")}`,
    score: 60 + (i % 40),
  })),
);

const columns = ref([
  { title: "姓名", key: "name", width: "120px" },
  { title: "年龄", key: "age", width: "80px", align: "center" as const },
  { title: "部门", key: "department", width: "100px" },
  { title: "入职日期", key: "createTime", width: "120px" },
  { title: "评分", key: "score", width: "80px", align: "right" as const },
]);
</script>

<style scoped>
.demo-section h3 {
  font-size: 14px;
  font-weight: 600;
  color: var(--yd-color-fg);
  margin-bottom: 12px;
}
</style>
