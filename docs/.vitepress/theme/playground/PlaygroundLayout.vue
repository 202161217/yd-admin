<script setup lang="ts">
import {
  layoutCollapsed,
  layoutActiveKey,
  layoutActiveTab,
  layoutMenuItems,
  layoutTabs,
  layoutUserInfo,
  notificationCount,
  showNotificationDrawer,
  notificationItems,
  handleLayoutMenuClick,
  handleLayoutTabChange,
  handleLayoutTabReorder,
  handleLayoutUserCommand,
  handleNotificationClick,
  handleNotificationItemClick,
  handleMarkAllRead,
  searchableCollapsed,
  searchableActiveKey,
  searchableMenuItems,
  handleSearchableMenuClick,
  permCollapsed,
  permActiveKey,
  permissionMenuItems,
  currentRole,
  toggleUserRole,
  handlePermMenuClick,
  theme,
} from "./playground-data";
</script>

<template>
  <section class="yd-pg-layout">
    <!-- Layout Component -->
    <section id="layout" class="yd-pg-layout__section">
      <div class="yd-pg-layout__section-header">
        <h3 class="yd-pg-layout__section-title">Layout 布局</h3>
        <p class="yd-pg-layout__section-desc">
          完整的后台管理框架布局组件（侧边栏 + Header + Content）
        </p>
      </div>

      <div class="yd-pg-layout__showcase-card">
        <div class="yd-pg-layout__card-header">
          <h4>基础布局</h4>
          <span class="yd-pg-layout__tag">sidebar / header / tabs / user-center</span>
        </div>
        <div class="yd-pg-layout__card-content">
          <div class="yd-pg-layout__layout-demo-wrapper">
            <YdLayout
              v-model:collapsed="layoutCollapsed"
              :active-key="layoutActiveKey"
              :active-tab="layoutActiveTab"
              :menu-items="layoutMenuItems"
              :tabs="layoutTabs"
              :user-info="layoutUserInfo"
              :theme="theme"
              :notification-count="notificationCount"
              @menu-click="handleLayoutMenuClick"
              @tab-change="handleLayoutTabChange"
              @tab-reorder="handleLayoutTabReorder"
              @user-command="handleLayoutUserCommand"
              @notification-click="handleNotificationClick"
            >
              <div class="yd-pg-layout__layout-demo-content">
                <YdCard title="欢迎使用" bordered>
                  <p>这是 Layout Content 区域的内容。</p>
                  <p>当前选中的菜单: {{ layoutActiveKey }}</p>
                  <p>当前标签页: {{ layoutActiveTab }}</p>
                </YdCard>
              </div>
            </YdLayout>
          </div>

          <!-- 消息通知抽屉 -->
          <YdDrawer
            v-model="showNotificationDrawer"
            title="消息通知"
            placement="right"
            :width="360"
            :closable="true"
            :mask-closable="true"
          >
            <div class="yd-pg-layout__notification-drawer">
              <div class="yd-pg-layout__notification-header">
                <span class="yd-pg-layout__notification-header-title">
                  共 {{ notificationItems.length }} 条消息
                </span>
                <YdButton size="mini" variant="text" @click="handleMarkAllRead">
                  全部标为已读
                </YdButton>
              </div>
              <div class="yd-pg-layout__notification-list">
                <div
                  v-for="item in notificationItems"
                  :key="item.id"
                  class="yd-pg-layout__notification-item"
                  :class="{ 'yd-pg-layout__notification-item--unread': item.unread }"
                  @click="handleNotificationItemClick(item)"
                >
                  <div class="yd-pg-layout__notification-item-icon">{{ item.icon }}</div>
                  <div class="yd-pg-layout__notification-item-content">
                    <div class="yd-pg-layout__notification-item-title">
                      {{ item.title }}
                      <span v-if="item.unread" class="yd-pg-layout__notification-dot" />
                    </div>
                    <div class="yd-pg-layout__notification-item-desc">{{ item.content }}</div>
                    <div class="yd-pg-layout__notification-item-time">{{ item.time }}</div>
                  </div>
                </div>
              </div>
            </div>
          </YdDrawer>
        </div>
      </div>

      <div class="yd-pg-layout__showcase-card">
        <div class="yd-pg-layout__card-header">
          <h4>主题切换</h4>
          <span class="yd-pg-layout__tag">light / dark · collapsible</span>
        </div>
        <div class="yd-pg-layout__card-content">
          <div class="yd-pg-layout__demo-row">
            <YdButton
              :variant="theme === 'light' ? 'primary' : 'default'"
              size="small"
              @click="theme = 'light'"
            >
              亮色主题
            </YdButton>
            <YdButton
              :variant="theme === 'dark' ? 'primary' : 'default'"
              size="small"
              @click="theme = 'dark'"
            >
              暗色主题
            </YdButton>
            <YdButton
              :variant="theme === 'corporate' ? 'primary' : 'default'"
              size="small"
              @click="theme = 'corporate'"
            >
              公司经典
            </YdButton>
            <YdButton size="small" @click="layoutCollapsed = !layoutCollapsed">
              {{ layoutCollapsed ? "展开" : "折叠" }}侧边栏
            </YdButton>
          </div>
        </div>
      </div>
    </section>

    <!-- LayoutSidebar -->
    <section id="layoutsidebar" class="yd-pg-layout__section">
      <div class="yd-pg-layout__section-header">
        <h3 class="yd-pg-layout__section-title">LayoutSidebar 侧边栏</h3>
        <p class="yd-pg-layout__section-desc">独立的侧边栏组件</p>
      </div>
      <div class="yd-pg-layout__showcase-card">
        <div class="yd-pg-layout__card-header">
          <h4>侧边栏</h4>
        </div>
        <div class="yd-pg-layout__card-content">
          <div class="yd-pg-layout__layout-demo-wrapper yd-pg-layout__layout-demo-wrapper--small">
            <YdLayoutSidebar
              :menu-items="layoutMenuItems"
              :collapsed="layoutCollapsed"
              :resizable="false"
              :expanded-width="200"
            >
              <template #logo>
                <div class="yd-pg-layout__demo-logo">Admin</div>
              </template>
            </YdLayoutSidebar>
          </div>
        </div>
      </div>
    </section>

    <!-- LayoutHeader -->
    <section id="layoutheader" class="yd-pg-layout__section">
      <div class="yd-pg-layout__section-header">
        <h3 class="yd-pg-layout__section-title">LayoutHeader 头部</h3>
        <p class="yd-pg-layout__section-desc">独立的头部组件</p>
      </div>
      <div class="yd-pg-layout__showcase-card">
        <div class="yd-pg-layout__card-header">
          <h4>头部</h4>
        </div>
        <div class="yd-pg-layout__card-content">
          <div
            style="
              border: 1px solid var(--yd-color-border);
              border-radius: var(--yd-radius-lg);
              overflow: hidden;
            "
          >
            <YdLayoutHeader style="position: static; border-radius: 0">
              <template #breadcrumb>
                <span style="padding: 0 16px; font-size: 14px; color: var(--yd-color-muted-fg)"
                  >首页 / 组件展示</span
                >
              </template>
            </YdLayoutHeader>
          </div>
        </div>
      </div>
    </section>

    <!-- LayoutContent -->
    <section id="layoutcontent" class="yd-pg-layout__section">
      <div class="yd-pg-layout__section-header">
        <h3 class="yd-pg-layout__section-title">LayoutContent 内容区</h3>
        <p class="yd-pg-layout__section-desc">独立的内容区组件</p>
      </div>
      <div class="yd-pg-layout__showcase-card">
        <div class="yd-pg-layout__card-header">
          <h4>内容区</h4>
        </div>
        <div class="yd-pg-layout__card-content">
          <div
            style="
              border: 1px solid var(--yd-color-border);
              border-radius: var(--yd-radius-lg);
              overflow: hidden;
            "
          >
            <YdLayoutContent style="min-height: 120px">
              <YdCard title="内容区域" bordered>
                <p>这是 LayoutContent 的内容区域，可放置页面主要内容。</p>
              </YdCard>
            </YdLayoutContent>
          </div>
        </div>
      </div>
    </section>

    <!-- LayoutFooter -->
    <section id="layoutfooter" class="yd-pg-layout__section">
      <div class="yd-pg-layout__section-header">
        <h3 class="yd-pg-layout__section-title">LayoutFooter 底部</h3>
        <p class="yd-pg-layout__section-desc">独立的底部组件</p>
      </div>
      <div class="yd-pg-layout__showcase-card">
        <div class="yd-pg-layout__card-header">
          <h4>底部</h4>
        </div>
        <div class="yd-pg-layout__card-content">
          <div
            style="
              border: 1px solid var(--yd-color-border);
              border-radius: var(--yd-radius-lg);
              overflow: hidden;
            "
          >
            <YdLayoutFooter>
              <p
                style="
                  text-align: center;
                  color: var(--yd-color-muted-fg);
                  font-size: var(--yd-font-size-sm);
                "
              >
                © 2024 yd-admin. All rights reserved.
              </p>
            </YdLayoutFooter>
          </div>
        </div>
      </div>
    </section>

    <!-- Sidebar Advanced Features -->
    <section id="sidebar" class="yd-pg-layout__section">
      <div class="yd-pg-layout__section-header">
        <h3 class="yd-pg-layout__section-title">Sidebar 侧边栏高级功能</h3>
        <p class="yd-pg-layout__section-desc">菜单搜索、权限过滤、图标组件等高级功能</p>
      </div>

      <!-- Menu Search -->
      <div class="yd-pg-layout__showcase-card">
        <div class="yd-pg-layout__card-header">
          <h4>菜单搜索</h4>
          <span class="yd-pg-layout__tag">searchable · 实时过滤</span>
        </div>
        <div class="yd-pg-layout__card-content">
          <div class="yd-pg-layout__demo-row">
            <YdButton size="small" @click="searchableCollapsed = !searchableCollapsed">
              {{ searchableCollapsed ? "展开" : "折叠" }}侧边栏
            </YdButton>
          </div>
          <div class="yd-pg-layout__layout-demo-wrapper yd-pg-layout__layout-demo-wrapper--small">
            <YdLayoutSidebar
              :active-key="searchableActiveKey"
              :menu-items="searchableMenuItems"
              :collapsed="searchableCollapsed"
              :searchable="true"
              :expanded-width="220"
              :resizable="false"
              @menu-click="handleSearchableMenuClick"
            >
              <template #logo>
                <div class="yd-pg-layout__demo-logo">Admin</div>
              </template>
            </YdLayoutSidebar>
          </div>
          <div class="yd-pg-layout__demo-info">
            <p>当前选中: {{ searchableActiveKey }}</p>
          </div>
        </div>
      </div>

      <!-- Permission Filter -->
      <div class="yd-pg-layout__showcase-card">
        <div class="yd-pg-layout__card-header">
          <h4>权限过滤</h4>
          <span class="yd-pg-layout__tag">permission · roles · hidden</span>
        </div>
        <div class="yd-pg-layout__card-content">
          <div class="yd-pg-layout__demo-row">
            <YdButton size="small" variant="primary" @click="toggleUserRole">
              切换用户角色 ({{ currentRole }})
            </YdButton>
          </div>
          <div class="yd-pg-layout__layout-demo-wrapper yd-pg-layout__layout-demo-wrapper--small">
            <YdLayoutSidebar
              :active-key="permActiveKey"
              :menu-items="permissionMenuItems"
              :collapsed="permCollapsed"
              :roles="currentRole"
              :expanded-width="220"
              :resizable="false"
              @menu-click="handlePermMenuClick"
            />
          </div>
          <div class="yd-pg-layout__demo-info">
            <p>当前角色: {{ currentRole }} - 根据角色自动过滤可见菜单</p>
          </div>
        </div>
      </div>
    </section>
  </section>
</template>

<style scoped>
.yd-pg-layout {
  --yd-pg-section-gap: 24px;
}

.yd-pg-layout__section {
  margin-bottom: var(--yd-pg-section-gap);
}

.yd-pg-layout__section-header {
  margin-bottom: 12px;
}

.yd-pg-layout__section-title {
  margin: 0 0 4px;
  font-size: 16px;
  font-weight: 600;
}

.yd-pg-layout__section-desc {
  margin: 0;
  color: var(--vp-c-text-2);
  font-size: 13px;
}

.yd-pg-layout__showcase-card {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  margin-bottom: 16px;
  overflow: hidden;
}

.yd-pg-layout__card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
  border-bottom: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
}

.yd-pg-layout__card-header h4 {
  margin: 0;
  font-size: 14px;
  font-weight: 500;
}

.yd-pg-layout__tag {
  font-size: 12px;
  color: var(--vp-c-text-3);
  background: var(--vp-c-bg-mute);
  padding: 2px 8px;
  border-radius: 4px;
}

.yd-pg-layout__card-content {
  padding: 16px;
}

.yd-pg-layout__demo-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.yd-pg-layout__demo-info {
  margin-top: 12px;
  padding: 8px 12px;
  background: var(--vp-c-bg-soft);
  border-radius: 6px;
  font-size: 13px;
  color: var(--vp-c-text-2);
}

/* Layout demo wrapper */
.yd-pg-layout__layout-demo-wrapper {
  position: relative;
  height: 400px;
  border: 1px solid var(--yd-color-border);
  border-radius: var(--yd-radius-lg);
  overflow: hidden;
}

.yd-pg-layout__layout-demo-wrapper--small {
  height: 280px;
}

.yd-pg-layout__layout-demo-wrapper .yd-layout,
.yd-pg-layout__layout-demo-wrapper :deep(.yd-layout) {
  height: 100%;
  border-radius: 0;
  border: none;
}

.yd-pg-layout__layout-demo-content {
  padding: var(--yd-spacing-md);
}

.yd-pg-layout__demo-logo {
  font-weight: 600;
  font-size: var(--yd-font-size-base);
  color: var(--yd-color-primary);
}

/* Notification drawer */
.yd-pg-layout__notification-drawer {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.yd-pg-layout__notification-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--yd-spacing-sm) 0;
  border-bottom: 1px solid var(--yd-color-border);
  margin-bottom: var(--yd-spacing-md);
}

.yd-pg-layout__notification-header-title {
  font-size: var(--yd-font-size-sm);
  color: var(--yd-color-muted-fg);
}

.yd-pg-layout__notification-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.yd-pg-layout__notification-item {
  display: flex;
  gap: var(--yd-spacing-sm);
  padding: var(--yd-spacing-sm);
  border-radius: var(--yd-radius-base);
  cursor: pointer;
  transition: background 0.2s;
}

.yd-pg-layout__notification-item:hover {
  background: var(--yd-color-muted);
}

.yd-pg-layout__notification-item--unread {
  background: color-mix(in srgb, var(--yd-color-primary) 4%, transparent);
}

.yd-pg-layout__notification-item-icon {
  font-size: 18px;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: var(--yd-color-muted);
  border-radius: var(--yd-radius-round);
}

.yd-pg-layout__notification-item-content {
  flex: 1;
  min-width: 0;
}

.yd-pg-layout__notification-item-title {
  font-size: var(--yd-font-size-sm);
  font-weight: 500;
  color: var(--yd-color-fg);
  display: flex;
  align-items: center;
  gap: 6px;
}

.yd-pg-layout__notification-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--yd-color-primary);
  flex-shrink: 0;
}

.yd-pg-layout__notification-item-desc {
  font-size: var(--yd-font-size-xs);
  color: var(--yd-color-muted-fg);
  margin-top: 2px;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.yd-pg-layout__notification-item-time {
  font-size: 11px;
  color: var(--yd-color-muted-fg);
  margin-top: 4px;
  opacity: 0.7;
}

/* Responsive */
@media (max-width: 768px) {
  .yd-pg-layout__card-header {
    flex-direction: column;
    gap: var(--yd-spacing-sm);
    align-items: flex-start;
  }

  .yd-pg-layout__demo-row {
    justify-content: center;
  }
}
</style>
