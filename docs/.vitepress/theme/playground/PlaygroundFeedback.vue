<script setup lang="ts">
import {
  modalVisible,
  modalVisible2,
  drawerLeft,
  drawerRight,
  drawerTop,
  drawerBottom,
  showMessage,
  showNotification,
} from "./usePlaygroundData";
</script>

<template>
  <div class="yd-pg-feedback">
    <h3>Feedback 反馈组件</h3>
    <p class="yd-pg-feedback__desc">
      Modal / Drawer / Tooltip / Popover / Message / Notification / Loading。
    </p>

    <div class="yd-pg-feedback__grid">
      <!-- Modal -->
      <div class="yd-pg-feedback__card">
        <h4>Modal</h4>
        <div class="yd-pg-feedback__row">
          <YdButton variant="primary" @click="modalVisible = true">打开 Modal</YdButton>
          <YdButton @click="modalVisible2 = true">自定义 Modal</YdButton>
        </div>
      </div>

      <!-- Drawer -->
      <div class="yd-pg-feedback__card">
        <h4>Drawer</h4>
        <div class="yd-pg-feedback__row">
          <YdButton variant="primary" @click="drawerLeft = true">左</YdButton>
          <YdButton variant="success" @click="drawerRight = true">右</YdButton>
          <YdButton variant="warning" @click="drawerTop = true">上</YdButton>
          <YdButton variant="danger" @click="drawerBottom = true">下</YdButton>
        </div>
      </div>

      <!-- Message -->
      <div class="yd-pg-feedback__card">
        <h4>Message</h4>
        <div class="yd-pg-feedback__row">
          <YdButton variant="primary" @click="showMessage('info')">Info</YdButton>
          <YdButton variant="success" @click="showMessage('success')">Success</YdButton>
          <YdButton variant="warning" @click="showMessage('warning')">Warning</YdButton>
          <YdButton variant="danger" @click="showMessage('error')">Error</YdButton>
        </div>
      </div>

      <!-- Notification -->
      <div class="yd-pg-feedback__card">
        <h4>Notification</h4>
        <div class="yd-pg-feedback__row">
          <YdButton variant="primary" @click="showNotification('info')">Info</YdButton>
          <YdButton variant="success" @click="showNotification('success')">Success</YdButton>
          <YdButton variant="warning" @click="showNotification('warning')">Warning</YdButton>
          <YdButton variant="danger" @click="showNotification('error')">Error</YdButton>
        </div>
      </div>

      <!-- Tooltip / Popover -->
      <div class="yd-pg-feedback__card">
        <h4>Tooltip / Popover</h4>
        <YdTooltip content="这是 Tooltip 提示">
          <YdButton>悬停我</YdButton>
        </YdTooltip>
        <YdPopover title="Popover 标题">
          <template #content> 这是 Popover 内容 </template>
          <YdButton>点击我</YdButton>
        </YdPopover>
      </div>
    </div>

    <!-- Modals -->
    <YdModal v-model="modalVisible" title="基础弹窗">
      <p>这是基础 Modal 的内容区域，支持 v-model 控制显示与隐藏。</p>
      <template #footer>
        <YdButton @click="modalVisible = false">取消</YdButton>
        <YdButton variant="primary" @click="modalVisible = false">确认</YdButton>
      </template>
    </YdModal>

    <YdModal v-model="modalVisible2" title="自定义弹窗" width="720px">
      <p>这是更大尺寸的 Modal，支持 width 属性调整宽度。</p>
      <YdInput placeholder="在 Modal 中也可以使用组件" />
    </YdModal>

    <!-- Drawers -->
    <YdDrawer v-model="drawerLeft" title="左侧抽屉" placement="left">
      <p>从左侧滑出的抽屉，适合菜单导航等场景。</p>
    </YdDrawer>
    <YdDrawer v-model="drawerRight" title="右侧抽屉" placement="right">
      <p>从右侧滑出的抽屉，适合详情/编辑面板。</p>
    </YdDrawer>
    <YdDrawer v-model="drawerTop" title="顶部抽屉" placement="top" height="40%">
      <p>从顶部滑出。</p>
    </YdDrawer>
    <YdDrawer v-model="drawerBottom" title="底部抽屉" placement="bottom" height="40%">
      <p>从底部滑出。</p>
    </YdDrawer>
  </div>
</template>

<style scoped>
.yd-pg-feedback {
  padding: 12px 0;
}
.yd-pg-feedback h3 {
  margin: 0 0 4px;
  font-size: 16px;
}
.yd-pg-feedback__desc {
  margin: 0 0 16px;
  color: var(--vp-c-text-2);
  font-size: 13px;
}
.yd-pg-feedback__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}
.yd-pg-feedback__card {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.yd-pg-feedback__card h4 {
  margin: 0 0 4px;
  font-size: 14px;
  font-weight: 600;
}
.yd-pg-feedback__row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
