<script setup lang="ts">
import {
  // Avatar/Badge/Tag
  visibleTags,
  removeTag,


  // Card/Collapse
  collapseItems,
  collapseActive,


  // Table
  tableColumns,
  tableData,
  largeTableData,
  headerAlignMode,
  contentAlignMode,
  headerAlignColumns,
  headerAlignData,
  tableEditData,
  tableEditColumns,
  handleTableEdit,
  tableActionData,
  tableActionColumns,
  tableFixedActionData,
  tableFixedActionColumns,
  handleTableAction,
  autoColumnsMode,
  autoColumnsTableColumns,
  tableColumnsEnhanced,
  virtualTableData,
  virtualTableColumns,


  // Tree
  treeBasicNodes,
  treeIconNodes,
  treeMenuNodes,
  treeNodes,
  largeTreeNodes,
  treeContextMenuItems,
  handleTreeContextmenu,
  lastContextMenuNode,
  treeSlotNodes,
  treeCheckboxNodes,
  treeLazyNodes,
  treeLoadFunction,


  // Timeline (used by tree card)
  timelineItems,


  // FlowChart
  flowChartNodes,
  flowChartConnections,
  flowChartStencilGroups,
  freeTransformNodes,
  freeTransformConnections,
  approvalNodes,
  approvalConnections,
  approvalStencilGroups,
  approvalRules,
  approvalAssigneeOptions,
  approvalRuntimeOn,
  approvalRuntimeNodes,
  approvalRuntimeConnections,


  // LoadingBar
  loadingBarPercent,
  loadingBarStatus,


  // ContextMenu
  contextMenuItems,
  contextMenuVisible,
  contextMenuX,
  contextMenuY,
  handleContextMenu,
} from "./playground-data";
import TableEventsDemo from "./TableEventsDemo.vue";
import TableResizeDemo from "./TableResizeDemo.vue";
import KnowledgeGraphDemo from "./KnowledgeGraphDemo.vue";
</script>

<template>
  <section class="yd-pg-data-display">
    <h3>数据展示</h3>
    <p class="yd-pg-data-display__desc">
      Table / Tree / FlowChart / Chart / Card / Avatar 等展示类组件。
    </p>

    <!-- ======================================== -->
    <!-- 基础展示：Avatar / Badge / Tag            -->
    <!-- ======================================== -->
    <div class="yd-pg-data-display__group">
      <h4>基础展示</h4>

      <!-- Avatar -->
      <div class="yd-pg-data-display__card">
        <h5>Avatar 头像</h5>
        <div class="yd-pg-data-display__card-content">
          <div class="yd-pg-row yd-pg-row--center">
            <YdAvatar size="mini" text="U" />
            <YdAvatar size="small" text="Us" />
            <YdAvatar size="medium" text="User" />
            <YdAvatar size="large" text="User" />
            <YdAvatar size="large" text="User" />
          </div>
          <div class="yd-pg-row yd-pg-row--center" style="margin-top: 12px">
            <YdAvatar shape="square" text="Sq" color="primary" />
            <YdAvatar color="primary" text="P" />
            <YdAvatar src="https://api.dicebear.com/7.x/avataaars/svg?seed=Felix" alt="avatar" />
          </div>
        </div>
      </div>

      <!-- Badge -->
      <div class="yd-pg-data-display__card">
        <h5>Badge 徽标</h5>
        <div class="yd-pg-data-display__card-content">
          <div class="yd-pg-row yd-pg-row--center">
            <YdBadge :value="10">
              <YdButton variant="default" size="small">消息</YdButton>
            </YdBadge>
            <YdBadge :value="5" variant="primary">
              <YdButton variant="default" size="small">通知</YdButton>
            </YdBadge>
            <YdBadge :value="100" :max="99">
              <YdButton variant="default" size="small">提醒</YdButton>
            </YdBadge>
            <YdBadge dot>
              <YdButton variant="default" size="small">状态</YdButton>
            </YdBadge>
          </div>
        </div>
      </div>

      <!-- Tag -->
      <div class="yd-pg-data-display__card">
        <h5>Tag 标签</h5>
        <div class="yd-pg-data-display__card-content">
          <div class="yd-pg-row">
            <YdTag>Default</YdTag>
            <YdTag variant="primary">Primary</YdTag>
            <YdTag variant="success">Success</YdTag>
            <YdTag variant="warning">Warning</YdTag>
            <YdTag variant="error">Error</YdTag>
            <YdTag variant="info">Info</YdTag>
          </div>
          <div class="yd-pg-row">
            <YdTag plain>Default</YdTag>
            <YdTag variant="primary" plain>Primary</YdTag>
            <YdTag variant="success" plain>Success</YdTag>
            <YdTag variant="warning" plain>Warning</YdTag>
            <YdTag variant="error" plain>Error</YdTag>
          </div>
          <div class="yd-pg-row">
            <YdTag
              v-for="t in visibleTags"
              :key="t"
              closable
              variant="primary"
              plain
              @close="removeTag(t)"
            >
              {{ t }}
            </YdTag>
          </div>
        </div>
      </div>
    </div>

    <!-- ======================================== -->
    <!-- 卡片容器：Card / Collapse / Split / Space -->
    <!-- ======================================== -->
    <div class="yd-pg-data-display__group">
      <h4>卡片容器</h4>

      <!-- Card -->
      <div class="yd-pg-data-display__card">
        <h5>Card 卡片</h5>
        <div class="yd-pg-data-display__card-content">
          <div class="yd-pg-card-grid">
            <YdCard title="基础卡片" bordered>
              <p>这是一个带有标题和边框的基础卡片组件。</p>
            </YdCard>
            <YdCard shadow="hover">
              <p>鼠标悬停时显示阴影的卡片效果。</p>
            </YdCard>
            <YdCard title="带操作的卡片" bordered shadow="always">
              <p>这是一个带有阴影和边框的卡片。</p>
              <template #footer>
                <div style="display: flex; gap: 8px; justify-content: flex-end">
                  <YdButton size="small" variant="primary">确认</YdButton>
                  <YdButton size="small" plain>取消</YdButton>
                </div>
              </template>
            </YdCard>
          </div>
        </div>
      </div>

      <!-- Collapse -->
      <div class="yd-pg-data-display__card">
        <h5>Collapse 折叠面板</h5>
        <div class="yd-pg-data-display__card-content">
          <YdCollapse :items="collapseItems" />
        </div>
      </div>
      <div class="yd-pg-data-display__card">
        <h5>Collapse 折叠（受控）</h5>
        <div class="yd-pg-data-display__card-content">
          <YdCollapse v-model="collapseActive" :items="collapseItems" />
        </div>
      </div>

      <!-- Split -->
      <div class="yd-pg-data-display__card">
        <h5>Split 分割面板</h5>
        <div class="yd-pg-data-display__card-content" style="height: 200px">
          <YdSplit direction="horizontal" :defaultSplit="40" collapsible>
            <template #first>
              <div style="padding: 16px; background: #f5f5f5; height: 100%">左侧面板</div>
            </template>
            <template #second>
              <div style="padding: 16px; background: #fafafa; height: 100%">右侧面板</div>
            </template>
          </YdSplit>
        </div>
      </div>

      <!-- Space -->
      <div class="yd-pg-data-display__card">
        <h5>Space 间距</h5>
        <div class="yd-pg-data-display__card-content">
          <div class="yd-pg-row-block">
            <label>Small</label>
            <YdSpace size="small">
              <YdButton size="small">按钮 1</YdButton>
              <YdButton size="small">按钮 2</YdButton>
              <YdButton size="small">按钮 3</YdButton>
            </YdSpace>
          </div>
          <div class="yd-pg-row-block">
            <label>Large</label>
            <YdSpace size="large">
              <YdButton>按钮 1</YdButton>
              <YdButton>按钮 2</YdButton>
              <YdButton>按钮 3</YdButton>
            </YdSpace>
          </div>
          <div class="yd-pg-row-block">
            <label>Vertical</label>
            <YdSpace direction="vertical" size="medium">
              <YdButton>按钮 1</YdButton>
              <YdButton>按钮 2</YdButton>
              <YdButton>按钮 3</YdButton>
            </YdSpace>
          </div>
        </div>
      </div>

      <!-- Divider -->
      <div class="yd-pg-data-display__card">
        <h5>Divider 分割线</h5>
        <div class="yd-pg-data-display__card-content">
          <p>上方分割线</p>
          <YdDivider />
          <p>带文字分割线</p>
          <YdDivider align="left">左侧文字</YdDivider>
          <YdDivider>中间文字</YdDivider>
          <YdDivider align="right">右侧文字</YdDivider>
          <p>彩色分割线</p>
          <YdDivider variant="primary">Primary</YdDivider>
          <YdDivider variant="success">Success</YdDivider>
          <p>
            垂直分割： <YdDivider direction="vertical" /> 内联内容
            <YdDivider direction="vertical" variant="primary" /> 更多内容
          </p>
        </div>
      </div>
    </div>

    <!-- ======================================== -->
    <!-- 表格 Table                                -->
    <!-- ======================================== -->
    <div class="yd-pg-data-display__group">
      <h4>表格 Table</h4>

      <!-- 基础表格 -->
      <div class="yd-pg-data-display__card">
        <h5>基础表格</h5>
        <div class="yd-pg-data-display__card-content">
          <YdTable :data="tableData" :columns="tableColumns" :pagination="true" :stripe="true" />
        </div>
      </div>

      <!-- 骨架屏 -->
      <div class="yd-pg-data-display__card">
        <h5>骨架屏加载</h5>
        <div class="yd-pg-data-display__card-content">
          <YdTable :columns="tableColumns" skeleton :skeleton-rows="5" :stripe="true" />
        </div>
      </div>

      <!-- 虚拟滚动 -->
      <div class="yd-pg-data-display__card">
        <h5>虚拟滚动（1000 行）</h5>
        <div class="yd-pg-data-display__card-content">
          <YdTable
            :data="largeTableData"
            :columns="tableColumns"
            :virtual-scroll="true"
            :height="300"
            :row-height="48"
            :stripe="true"
          />
        </div>
      </div>

      <!-- 边框表格 -->
      <div class="yd-pg-data-display__card">
        <h5>边框表格</h5>
        <div class="yd-pg-data-display__card-content">
          <YdTable
            :data="tableData"
            :columns="tableColumns"
            :pagination="true"
            :stripe="true"
            :bordered="true"
          />
        </div>
      </div>

      <!-- 列头对齐 -->
      <div class="yd-pg-data-display__card">
        <h5>列头对齐</h5>
        <div class="yd-pg-data-display__card-content">
          <div class="yd-pg-btn-row">
            <span class="yd-pg-btn-row__label">表头对齐:</span>
            <YdButton
              size="small"
              :variant="headerAlignMode === 'left' ? 'primary' : 'default'"
              @click="headerAlignMode = 'left'"
              >左对齐</YdButton
            >
            <YdButton
              size="small"
              :variant="headerAlignMode === 'center' ? 'primary' : 'default'"
              @click="headerAlignMode = 'center'"
              >居中对齐</YdButton
            >
            <YdButton
              size="small"
              :variant="headerAlignMode === 'right' ? 'primary' : 'default'"
              @click="headerAlignMode = 'right'"
              >右对齐</YdButton
            >
          </div>
          <div class="yd-pg-btn-row">
            <span class="yd-pg-btn-row__label">内容对齐:</span>
            <YdButton
              size="small"
              :variant="contentAlignMode === 'left' ? 'primary' : 'default'"
              @click="contentAlignMode = 'left'"
              >左对齐</YdButton
            >
            <YdButton
              size="small"
              :variant="contentAlignMode === 'center' ? 'primary' : 'default'"
              @click="contentAlignMode = 'center'"
              >居中对齐</YdButton
            >
            <YdButton
              size="small"
              :variant="contentAlignMode === 'right' ? 'primary' : 'default'"
              @click="contentAlignMode = 'right'"
              >右对齐</YdButton
            >
            <YdButton
              size="small"
              :variant="contentAlignMode === '' ? 'primary' : 'default'"
              @click="contentAlignMode = ''"
              >默认</YdButton
            >
          </div>
          <YdTable
            :data="headerAlignData"
            :columns="headerAlignColumns"
            :bordered="true"
            :stripe="true"
            :pagination="false"
          />
        </div>
      </div>

      <!-- 单元格编辑 -->
      <div class="yd-pg-data-display__card">
        <h5>单元格编辑</h5>
        <div class="yd-pg-data-display__card-content">
          <YdTable
            :data="tableEditData"
            :columns="tableEditColumns"
            :bordered="true"
            :stripe="true"
            :pagination="false"
            row-key="id"
            :edit-config="{ trigger: 'dblclick', showUpdateStatus: true, autoClear: true }"
            @edit="handleTableEdit"
          />
        </div>
      </div>

      <!-- 操作列渲染 -->
      <div class="yd-pg-data-display__card">
        <h5>操作列渲染</h5>
        <div class="yd-pg-data-display__card-content">
          <YdTable
            :data="tableActionData"
            :columns="tableActionColumns"
            :bordered="true"
            :stripe="true"
            :pagination="false"
          >
            <template #action="{ row }">
              <div style="display: flex; gap: 8px; justify-content: center">
                <YdButton size="small" variant="primary" @click="handleTableAction('查看', row)"
                  >查看</YdButton
                >
                <YdButton size="small" variant="warning" @click="handleTableAction('编辑', row)"
                  >编辑</YdButton
                >
                <YdButton size="small" variant="error" @click="handleTableAction('删除', row)"
                  >删除</YdButton
                >
              </div>
            </template>
          </YdTable>
        </div>
      </div>

      <!-- 操作列固定 -->
      <div class="yd-pg-data-display__card">
        <h5>操作列固定（fixed）</h5>
        <div class="yd-pg-data-display__card-content">
          <YdTable
            :data="tableFixedActionData"
            :columns="tableFixedActionColumns"
            :bordered="true"
            :stripe="true"
            :pagination="false"
            :height="260"
            :sticky-header="true"
          >
            <template #action="{ row }">
              <div style="display: flex; gap: 8px; justify-content: center">
                <YdButton size="small" variant="primary" @click="handleTableAction('查看', row)"
                  >查看</YdButton
                >
                <YdButton size="small" variant="warning" @click="handleTableAction('编辑', row)"
                  >编辑</YdButton
                >
                <YdButton size="small" variant="error" @click="handleTableAction('删除', row)"
                  >删除</YdButton
                >
              </div>
            </template>
          </YdTable>
        </div>
      </div>

      <!-- 自动列居中 -->
      <div class="yd-pg-data-display__card">
        <h5>自动列居中（seqColumn / checkbox / radio / expandable）</h5>
        <div class="yd-pg-data-display__card-content">
          <div class="yd-pg-btn-row">
            <span class="yd-pg-btn-row__label">模式:</span>
            <YdButton
              size="small"
              :variant="autoColumnsMode === 'normal' ? 'primary' : 'default'"
              @click="autoColumnsMode = 'normal'"
              >普通模式</YdButton
            >
            <YdButton
              size="small"
              :variant="autoColumnsMode === 'virtual' ? 'primary' : 'default'"
              @click="autoColumnsMode = 'virtual'"
              >虚拟滚动</YdButton
            >
            <YdButton
              size="small"
              :variant="autoColumnsMode === 'radio' ? 'primary' : 'default'"
              @click="autoColumnsMode = 'radio'"
              >单选模式</YdButton
            >
          </div>
          <YdTable
            :data="autoColumnsMode === 'virtual' ? largeTableData : tableData"
            :columns="autoColumnsTableColumns"
            bordered
            stripe
            :seq-column="true"
            :checkbox-column="autoColumnsMode !== 'radio'"
            :radio-column="autoColumnsMode === 'radio'"
            :expandable="autoColumnsMode !== 'radio'"
            :virtual-scroll="autoColumnsMode === 'virtual'"
            :row-height="48"
            :height="300"
          >
            <template #expand="{ row }">
              <div style="padding: 12px">
                <strong>{{ row.name }}</strong> 的详细信息
              </div>
            </template>
          </YdTable>
        </div>
      </div>

      <!-- Table Events -->
      <div class="yd-pg-data-display__card">
        <h5>Table 事件（cell-focus / cell-validate / import / proxy-data-load）</h5>
        <div class="yd-pg-data-display__card-content">
          <TableEventsDemo />
        </div>
      </div>

      <!-- Table Resize -->
      <div class="yd-pg-data-display__card">
        <h5>列宽拖拽调整（resizable）</h5>
        <div class="yd-pg-data-display__card-content">
          <TableResizeDemo />
        </div>
      </div>

      <!-- Table Enhanced -->
      <div class="yd-pg-data-display__card">
        <h5>表格增强（固定列 + 行展开 + 固定表头）</h5>
        <div class="yd-pg-data-display__card-content">
          <YdTable
            :data="tableData"
            :columns="tableColumnsEnhanced"
            :bordered="true"
            :stripe="true"
            :expandable="true"
            :sticky-header="true"
            height="300"
          >
            <template #expand="{ row }">
              <div style="padding: 12px"><strong>详情:</strong> {{ JSON.stringify(row) }}</div>
            </template>
          </YdTable>
        </div>
      </div>

      <!-- Table Virtual Scroll (50k) -->
      <div class="yd-pg-data-display__card">
        <h5>虚拟滚动（50,000 行）</h5>
        <div class="yd-pg-data-display__card-content">
          <YdTable
            :data="virtualTableData"
            :columns="virtualTableColumns"
            :virtual-scroll="true"
            :sticky-header="true"
            :height="400"
            :row-height="48"
          />
        </div>
      </div>
    </div>

    <!-- ======================================== -->
    <!-- 树形 Tree                                 -->
    <!-- ======================================== -->
    <div class="yd-pg-data-display__group">
      <h4>树形 Tree</h4>

      <!-- 基础缩进 -->
      <div class="yd-pg-data-display__card">
        <h5>基础树形 + 层级缩进</h5>
        <div class="yd-pg-data-display__card-content">
          <div class="yd-pg-demo-grid">
            <div>
              <label class="yd-pg-label">默认缩进 (16px)</label>
              <YdTree :data="treeBasicNodes" :indent="16" />
            </div>
            <div>
              <label class="yd-pg-label">大缩进 (32px)</label>
              <YdTree :data="treeBasicNodes" :indent="32" />
            </div>
          </div>
        </div>
      </div>

      <!-- 节点前后图标 -->
      <div class="yd-pg-data-display__card">
        <h5>节点前后图标/文字</h5>
        <div class="yd-pg-data-display__card-content">
          <YdTree :data="treeIconNodes" :indent="20" />
        </div>
      </div>

      <!-- 右键菜单 -->
      <div class="yd-pg-data-display__card">
        <h5>右键菜单</h5>
        <div class="yd-pg-data-display__card-content">
          <YdTree
            :data="treeMenuNodes"
            :indent="20"
            :context-menu-items="treeContextMenuItems"
            @node-contextmenu="handleTreeContextmenu"
          />
          <div v-if="lastContextMenuNode" class="yd-pg-demo-info">
            最近右键点击节点: {{ lastContextMenuNode.title }} (key: {{ lastContextMenuNode.key }})
          </div>
        </div>
      </div>

      <!-- 自定义插槽 -->
      <div class="yd-pg-data-display__card">
        <h5>自定义插槽（#prefix / #suffix / #default）</h5>
        <div class="yd-pg-data-display__card-content">
          <YdTree :data="treeSlotNodes" :indent="20">
            <template #prefix="{ level }">
              <span v-if="level === 0" style="color: var(--yd-color-primary-500)">📁</span>
              <span v-else-if="level === 1" style="color: var(--yd-color-warning-500)">📂</span>
            </template>
            <template #suffix="{ node }">
              <YdTag v-if="node.isNew" size="mini" variant="primary">New</YdTag>
            </template>
            <template #default="{ node, level }">
              <strong v-if="level === 0">{{ node.title }}</strong>
              <span v-else>{{ node.title }}</span>
            </template>
          </YdTree>
        </div>
      </div>

      <!-- 带复选框 -->
      <div class="yd-pg-data-display__card">
        <h5>带复选框的树</h5>
        <div class="yd-pg-data-display__card-content">
          <YdTree :data="treeCheckboxNodes" :check-config="{ showCheckbox: true }" :indent="20" />
        </div>
      </div>

      <!-- 基础展开 -->
      <div class="yd-pg-data-display__card">
        <h5>基础展开</h5>
        <div class="yd-pg-data-display__card-content">
          <YdTree :data="treeNodes" />
        </div>
      </div>

      <!-- 虚拟滚动 -->
      <div class="yd-pg-data-display__card">
        <h5>虚拟滚动（500 节点）</h5>
        <div class="yd-pg-data-display__card-content">
          <YdTree
            :data="largeTreeNodes"
            :virtual-config="{ enabled: true, height: 300, rowHeight: 32 }"
          />
        </div>
      </div>

      <!-- 复选框 + 懒加载 -->
      <div class="yd-pg-data-display__card">
        <h5>增强树形（复选框 / 懒加载）</h5>
        <div class="yd-pg-data-display__card-content">
          <div class="yd-pg-demo-grid">
            <div>
              <label class="yd-pg-label">复选框模式</label>
              <YdTree :data="treeNodes" :check-config="{ showCheckbox: true }" />
            </div>
            <div>
              <label class="yd-pg-label">懒加载模式</label>
              <YdTree :data="treeLazyNodes" :load-config="{ loadMethod: treeLoadFunction }" />
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ======================================== -->
    <!-- 图表 Chart                                -->
    <!-- ======================================== -->
    <div class="yd-pg-data-display__group">
      <h4>图表 Chart</h4>

      <!-- ChartLine -->
      <div class="yd-pg-data-display__card">
        <h5>ChartLine 折线图</h5>
        <div class="yd-pg-data-display__card-content" style="min-height: 300px; overflow: hidden">
          <YdChartLine
            :data="[
              { label: '1月', value: 120 },
              { label: '2月', value: 200 },
              { label: '3月', value: 150 },
              { label: '4月', value: 80 },
              { label: '5月', value: 70 },
              { label: '6月', value: 110 },
            ]"
            smooth
          />
        </div>
      </div>

      <!-- ChartBar -->
      <div class="yd-pg-data-display__card">
        <h5>ChartBar 柱状图</h5>
        <div class="yd-pg-data-display__card-content" style="min-height: 300px; overflow: hidden">
          <YdChartBar
            :data="[
              { label: '北京', value: 120 },
              { label: '上海', value: 200 },
              { label: '广州', value: 150 },
              { label: '深圳', value: 80 },
              { label: '杭州', value: 70 },
            ]"
          />
        </div>
      </div>

      <!-- ChartPie -->
      <div class="yd-pg-data-display__card">
        <h5>ChartPie 饼图</h5>
        <div class="yd-pg-data-display__card-content" style="min-height: 300px; overflow: hidden">
          <YdChartPie
            :height="200"
            :data="[
              { label: '分类A', value: 30 },
              { label: '分类B', value: 25 },
              { label: '分类C', value: 20 },
              { label: '分类D', value: 15 },
              { label: '分类E', value: 10 },
            ]"
          />
        </div>
      </div>

      <!-- ChartDonut -->
      <div class="yd-pg-data-display__card">
        <h5>ChartDonut 环形图</h5>
        <div class="yd-pg-data-display__card-content" style="min-height: 300px; overflow: hidden">
          <YdChartDonut
            :height="200"
            :data="[
              { label: 'A类', value: 40 },
              { label: 'B类', value: 25 },
              { label: 'C类', value: 20 },
              { label: 'D类', value: 15 },
            ]"
            :innerRadius="0.6"
          />
        </div>
      </div>

      <!-- ChartHeatmap -->
      <div class="yd-pg-data-display__card">
        <h5>ChartHeatmap 热力图</h5>
        <div class="yd-pg-data-display__card-content" style="min-height: 300px; overflow: hidden">
          <YdChartHeatmap
            :data="[
              { x: '周一', y: '上午', value: 80 },
              { x: '周二', y: '上午', value: 60 },
              { x: '周三', y: '上午', value: 90 },
              { x: '周四', y: '上午', value: 70 },
              { x: '周五', y: '上午', value: 85 },
              { x: '周一', y: '下午', value: 65 },
              { x: '周二', y: '下午', value: 75 },
              { x: '周三', y: '下午', value: 55 },
              { x: '周四', y: '下午', value: 88 },
              { x: '周五', y: '下午', value: 72 },
              { x: '周一', y: '晚上', value: 45 },
              { x: '周二', y: '晚上', value: 50 },
              { x: '周三', y: '晚上', value: 65 },
              { x: '周四', y: '晚上', value: 40 },
              { x: '周五', y: '晚上', value: 55 },
            ]"
            :columns="['周一', '周二', '周三', '周四', '周五']"
          />
        </div>
      </div>

      <!-- ChartFunnel -->
      <div class="yd-pg-data-display__card">
        <h5>ChartFunnel 漏斗图</h5>
        <div class="yd-pg-data-display__card-content" style="min-height: 300px; overflow: hidden">
          <YdChartFunnel
            :data="[
              { label: '访问', value: 10000 },
              { label: '注册', value: 8000 },
              { label: '下单', value: 5000 },
              { label: '支付', value: 3000 },
              { label: '复购', value: 1000 },
            ]"
          />
        </div>
      </div>

      <!-- ChartTree -->
      <div class="yd-pg-data-display__card">
        <h5>ChartTree 树图</h5>
        <div class="yd-pg-data-display__card-content" style="min-height: 300px; overflow: hidden">
          <YdChartTree
            :data="{
              name: '数据',
              children: [
                {
                  name: '分类1',
                  children: [
                    { name: 'A', value: 40 },
                    { name: 'B', value: 25 },
                  ],
                },
                {
                  name: '分类2',
                  children: [
                    { name: 'C', value: 20 },
                    { name: 'D', value: 15 },
                    { name: 'E', value: 12 },
                  ],
                },
                {
                  name: '分类3',
                  children: [
                    { name: 'F', value: 10 },
                    { name: 'G', value: 8 },
                  ],
                },
              ],
            }"
          />
        </div>
      </div>
    </div>

    <!-- ======================================== -->
    <!-- 流程图 FlowChart                          -->
    <!-- ======================================== -->
    <div class="yd-pg-data-display__group">
      <h4>流程图 FlowChart</h4>

      <!-- 基础流程图 -->
      <div class="yd-pg-data-display__card">
        <h5>流程图（auto-fit + 自动布局）</h5>
        <div class="yd-pg-data-display__card-content">
          <YdFlowChart
            v-model:nodes="flowChartNodes"
            v-model:connections="flowChartConnections"
            :width="580"
            :height="520"
            auto-fit
            auto-layout
            layout-direction="TB"
            routing-style="bezier"
            minimap
            show-json-export
            editable
            :show-stencil="true"
            :stencil-groups="flowChartStencilGroups"
            :copyable="true"
            :show-snapline="true"
          />
        </div>
      </div>

      <!-- 自由变换 + 跳线 -->
      <div class="yd-pg-data-display__card">
        <h5>自由缩放画布 + 交叉跳线（关闭 autoFit）</h5>
        <div class="yd-pg-data-display__card-content">
          <YdFlowChart
            v-model:nodes="freeTransformNodes"
            v-model:connections="freeTransformConnections"
            :width="580"
            :height="440"
            :auto-fit="false"
            editable
            routing-style="bezier"
            :show-snapline="true"
            :copyable="true"
          />
        </div>
      </div>

      <!-- 审批流编辑器 -->
      <div class="yd-pg-data-display__card">
        <h5>审批流编辑器</h5>
        <div class="yd-pg-data-display__card-content">
          <YdFlowChart
            v-model:nodes="approvalNodes"
            v-model:connections="approvalConnections"
            :width="580"
            :height="460"
            auto-fit
            auto-layout
            layout-direction="TB"
            routing-style="orthogonal"
            editable
            :show-stencil="true"
            :stencil-groups="approvalStencilGroups"
            :validation-rules="approvalRules"
            :approval-assignee-options="approvalAssigneeOptions"
          />
        </div>
      </div>

      <!-- 审批流运行态 -->
      <div class="yd-pg-data-display__card">
        <h5>审批流运行态渲染</h5>
        <div class="yd-pg-data-display__card-content">
          <div class="yd-pg-btn-row">
            <YdButton size="small" @click="approvalRuntimeOn = !approvalRuntimeOn">
              {{ approvalRuntimeOn ? "切回编辑态" : "应用实例状态" }}
            </YdButton>
          </div>
          <YdFlowChart
            :nodes="approvalRuntimeNodes"
            :connections="approvalRuntimeConnections"
            :width="580"
            :height="460"
            auto-fit
            auto-layout
            layout-direction="TB"
            routing-style="orthogonal"
          />
        </div>
      </div>
    </div>

    <!-- ======================================== -->
    <!-- 进度与交互                                -->
    <!-- ======================================== -->
    <div class="yd-pg-data-display__group">
      <h4>进度与交互</h4>

      <!-- LoadingBar -->
      <div class="yd-pg-data-display__card">
        <h5>LoadingBar 加载进度条</h5>
        <div class="yd-pg-data-display__card-content">
          <div>
            <YdLoadingBar :percent="loadingBarPercent" :status="loadingBarStatus" size="medium" />
            <div style="margin-top: 8px; display: flex; gap: 8px">
              <YdButton
                size="small"
                @click="loadingBarPercent = Math.min(100, loadingBarPercent + 10)"
                >增加</YdButton
              >
              <YdButton
                size="small"
                @click="loadingBarPercent = Math.max(0, loadingBarPercent - 10)"
                >减少</YdButton
              >
              <YdButton
                size="small"
                @click="loadingBarStatus = loadingBarStatus === 'error' ? 'normal' : 'error'"
                >切换状态</YdButton
              >
            </div>
          </div>
        </div>
      </div>

      <!-- ContextMenu -->
      <div class="yd-pg-data-display__card">
        <h5>ContextMenu 右键菜单</h5>
        <div class="yd-pg-data-display__card-content">
          <div
            @contextmenu="handleContextMenu"
            style="
              height: 80px;
              border: 1px dashed #d9d9d9;
              border-radius: 4px;
              display: flex;
              align-items: center;
              justify-content: center;
              cursor: context-menu;
              color: #999;
              font-size: 13px;
            "
          >
            右键点击此区域测试右键菜单
          </div>
          <YdContextMenu
            :items="contextMenuItems"
            v-model:visible="contextMenuVisible"
            :x="contextMenuX"
            :y="contextMenuY"
          />
        </div>
      </div>

      <!-- Progress -->
      <div class="yd-pg-data-display__card">
        <h5>Progress 进度条</h5>
        <div class="yd-pg-data-display__card-content">
          <div style="display: flex; flex-direction: column; gap: 16px">
            <YdProgress :percent="30" />
            <YdProgress :percent="60" status="success" />
            <YdProgress :percent="80" status="exception" />
            <YdProgress :percent="45" size="small" />
            <YdProgress :percent="70" size="large" />
          </div>
          <div class="yd-pg-row yd-pg-row--center" style="margin-top: 16px; gap: 24px">
            <YdProgress :percent="30" type="circle" />
            <YdProgress :percent="60" type="circle" status="success" />
            <YdProgress :percent="80" type="circle" status="exception" />
            <YdProgress :percent="75" type="dashboard" />
          </div>
        </div>
      </div>

      <!-- Statistic -->
      <div class="yd-pg-data-display__card">
        <h5>Statistic 统计数值</h5>
        <div class="yd-pg-data-display__card-content">
          <div class="yd-pg-row">
            <YdStatistic :value="112893" title="总用户数" prefix="👥" suffix="人" />
            <YdStatistic :value="93.5" title="转化率" :precision="1" suffix="%" />
            <YdStatistic :value="12345" title="总订单" prefix="📦" />
            <YdStatistic
              :value="8888"
              title="销售额"
              prefix="¥"
              value-style="color: var(--yd-color-primary-500)"
            />
          </div>
        </div>
      </div>

      <!-- Timeline -->
      <div class="yd-pg-data-display__card">
        <h5>Timeline 时间线</h5>
        <div class="yd-pg-data-display__card-content">
          <YdTimeline :items="timelineItems" />
        </div>
      </div>
    </div>

    <!-- ======================================== -->
    <!-- 知识图谱 KnowledgeGraph                 -->
    <!-- ======================================== -->
    <div class="yd-pg-data-display__group">
      <h4 class="yd-pg-data-display__group-title">知识图谱 KnowledgeGraph</h4>
      <KnowledgeGraphDemo />
    </div>
  </section>
</template>

<style scoped>
.yd-pg-data-display {
  padding: 12px 0;
}
.yd-pg-data-display h3 {
  margin: 0 0 4px;
  font-size: 16px;
}
.yd-pg-data-display__desc {
  margin: 0 0 16px;
  color: var(--vp-c-text-2);
  font-size: 13px;
}
.yd-pg-data-display__group {
  margin-bottom: 20px;
}
.yd-pg-data-display__group h4 {
  margin: 0 0 10px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--vp-c-divider);
  font-size: 14px;
  font-weight: 600;
}
.yd-pg-data-display__card {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  padding: 14px 16px;
  margin-bottom: 12px;
  background: var(--vp-c-bg-soft, transparent);
}
.yd-pg-data-display__card h5 {
  margin: 0 0 10px;
  font-size: 13px;
  font-weight: 600;
  color: var(--vp-c-text-1);
}
.yd-pg-data-display__card-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.yd-pg-row {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}
.yd-pg-row--center {
  align-items: center;
}
.yd-pg-row-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.yd-pg-row-block label {
  font-size: 12px;
  color: var(--vp-c-text-2);
}
.yd-pg-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
}
.yd-pg-demo-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 16px;
}
.yd-pg-label {
  display: block;
  margin-bottom: 6px;
  font-size: 12px;
  color: var(--vp-c-text-2);
}
.yd-pg-btn-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}
.yd-pg-btn-row__label {
  font-size: 12px;
  color: var(--vp-c-text-2);
  margin-right: 4px;
}
.yd-pg-demo-info {
  margin-top: 8px;
  padding: 6px 10px;
  font-size: 12px;
  background: var(--vp-c-bg-soft);
  border-radius: 4px;
  color: var(--vp-c-text-2);
}

/* ===== TableEventsDemo & TableResizeDemo scoped styles ===== */
.yd-pg-events-demo,
.yd-pg-resize-demo {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.yd-pg-events-demo__toolbar {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.yd-pg-events-demo__log,
.yd-pg-resize-demo__log {
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  padding: 10px 12px;
  background: var(--vp-c-bg-soft);
}
.yd-pg-events-demo__log-header,
.yd-pg-resize-demo__log-header {
  font-size: 12px;
  font-weight: 600;
  margin-bottom: 6px;
}
.yd-pg-events-demo__log ul,
.yd-pg-resize-demo__log ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.yd-pg-events-demo__log li,
.yd-pg-resize-demo__log li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-family: var(--vp-font-family-mono, monospace);
}
.yd-pg-events-demo__log-type,
.yd-pg-resize-demo__log-type {
  flex: 0 0 auto;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand);
  font-weight: 600;
}
.yd-pg-events-demo__log-payload,
.yd-pg-resize-demo__log-payload {
  flex: 1 1 auto;
  color: var(--vp-c-text-1);
}
.yd-pg-events-demo__log-time,
.yd-pg-resize-demo__log-time {
  flex: 0 0 auto;
  opacity: 0.6;
}
.yd-pg-events-demo__log-empty,
.yd-pg-resize-demo__log-empty {
  margin: 0;
  font-size: 12px;
  opacity: 0.6;
}
.yd-pg-resize-demo__hint {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
}
.yd-pg-resize-demo__hint strong {
  color: var(--vp-c-brand);
}
.yd-pg-resize-demo__hint code,
.yd-pg-resize-demo__notes code {
  font-family: var(--vp-font-family-mono, monospace);
  font-size: 12px;
  padding: 1px 5px;
  border-radius: 3px;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand);
}
.yd-pg-resize-demo__notes {
  border: 1px dashed var(--vp-c-divider);
  border-radius: 6px;
  padding: 10px 14px;
}
.yd-pg-resize-demo__notes h5 {
  margin: 0 0 6px;
  font-size: 13px;
}
.yd-pg-resize-demo__notes ul {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 12px;
  line-height: 1.6;
}
</style>
