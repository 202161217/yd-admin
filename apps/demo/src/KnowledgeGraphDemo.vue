<template>
  <div class="kg-demo">
    <div class="kg-demo__bar">
      <strong class="kg-demo__title">知识图谱 Demo</strong>
      <label class="kg-demo__opt"><input type="checkbox" v-model="opts.search" /> 搜索</label>
      <label class="kg-demo__opt"><input type="checkbox" v-model="opts.detail" /> 详情面板</label>
      <label class="kg-demo__opt"><input type="checkbox" v-model="opts.minimap" /> 小地图</label>
      <label class="kg-demo__opt"><input type="checkbox" v-model="opts.expand" /> 可展开</label>
      <button class="kg-demo__btn" @click="doPath">高亮路径 u1→u3</button>
      <button class="kg-demo__btn" @click="doFitSelected">适应选中</button>
      <button class="kg-demo__btn" @click="doExpand('u1')">展开 u1</button>
      <button class="kg-demo__btn" @click="doExport">导出 PNG</button>
    </div>
    <YdKnowledgeGraph
      ref="kgRef"
      class="kg-demo__canvas"
      :data="data"
      :show-search="opts.search"
      :show-detail-panel="opts.detail"
      :show-minimap="opts.minimap"
      :expandable="opts.expand"
      :height="560"
      mode="multiple"
      :highlight-neighbors="true"
      @entity-expand="onExpand"
    />
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from "vue";
import { YdKnowledgeGraph } from "yd-admin";
import type { KnowledgeGraphData } from "yd-admin";

const opts = reactive({ search: true, detail: true, minimap: true, expand: true });
const kgRef = ref<InstanceType<typeof YdKnowledgeGraph> | null>(null);

const data = reactive<KnowledgeGraphData>({
  schema: {
    entityTypes: {
      person: { label: "人物", color: "#3b82f6", shape: "circle", size: 30 },
      org: { label: "组织", color: "#f59e0b", shape: "rounded-rect", size: 36 },
      project: { label: "项目", color: "#10b981", shape: "hexagon", size: 32 },
      concept: { label: "概念", color: "#8b5cf6", shape: "diamond", size: 26 },
    },
    relationTypes: {
      employed_by: { label: "就职于", color: "#64748b", dashed: false },
      participates: { label: "参与", color: "#10b981", dashed: false },
      located_in: { label: "位于", color: "#f59e0b", dashed: true },
      related: { label: "关联", color: "#94a3b8", dashed: true },
    },
  },
  entities: [
    {
      id: "u1",
      type: "person",
      label: "张三",
      expandable: true,
      properties: { 年龄: 32, 职位: "工程师", 城市: "北京" },
    },
    { id: "u2", type: "org", label: "A 科技公司", properties: { 行业: "云计算", 规模: "500 人" } },
    { id: "u3", type: "project", label: "星云平台", properties: { 状态: "进行中", 周期: "2025" } },
    { id: "u4", type: "person", label: "李四", properties: { 职位: "产品经理" } },
    { id: "u5", type: "concept", label: "微服务", properties: { 说明: "架构风格" } },
  ],
  relations: [
    { id: "r1", source: "u1", target: "u2", type: "employed_by", label: "就职于" },
    { id: "r2", source: "u1", target: "u3", type: "participates", label: "参与" },
    { id: "r3", source: "u3", target: "u2", type: "located_in", label: "位于" },
    { id: "r4", source: "u4", target: "u3", type: "participates", label: "参与" },
    { id: "r5", source: "u3", target: "u5", type: "related", label: "采用" },
  ],
});

let genSeq = 0;
function onExpand(entity: { id: string; label: string }): void {
  genSeq += 1;
  const id = `gen-${genSeq}`;
  data.entities.push({
    id,
    type: "concept",
    label: `派生·${entity.label}`,
    properties: { 来源: entity.label },
  });
  data.relations.push({
    id: `gen-r-${genSeq}`,
    source: entity.id,
    target: id,
    type: "related",
    label: "关联",
  });
}

function doPath(): void {
  kgRef.value?.highlightPath("u1", "u3");
}
function doFitSelected(): void {
  kgRef.value?.fitSelected();
}
function doExpand(id: string): void {
  kgRef.value?.expand(id);
}
async function doExport(): Promise<void> {
  const png = await kgRef.value?.exportPng();
  if (!png) return;
  const a = document.createElement("a");
  a.href = png;
  a.download = "knowledge-graph.png";
  a.click();
}
</script>

<style scoped>
.kg-demo {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--yd-color-border, rgba(15, 23, 42, 0.12));
  border-radius: 10px;
  overflow: hidden;
  background: var(--yd-color-bg, #fff);
}
.kg-demo__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  border-bottom: 1px solid rgba(15, 23, 42, 0.12);
  background: var(--yd-color-bg-secondary, #f8fafc);
}
.kg-demo__title {
  font-size: 14px;
  color: var(--yd-color-text, #0f172a);
}
.kg-demo__opt {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  cursor: pointer;
}
.kg-demo__btn {
  height: 28px;
  padding: 0 12px;
  border: 1px solid rgba(15, 23, 42, 0.15);
  border-radius: 6px;
  background: #fff;
  cursor: pointer;
  font-size: 13px;
}
.kg-demo__btn:hover {
  background: #f1f5f9;
}
.kg-demo__canvas {
  flex: 1;
  min-height: 0;
}
</style>
