<script setup lang="ts">
import {
  // Steps / Stepper / Pagination
  stepsItems,
  stepsCurrent,
  stepperItems,
  stepperCurrent,
  paginationCurrent,
  paginationSize,
  // Tabs
  tabItems,
  tabItemsWithIcon,
  longTabItems,
  activeTab,
  activeTab2,
  activeTab3,
  activeTab4,
  activeTab5,
  activeTab6,
  activeTab7,
  activeTab8,
  activeTab9,
  editableActiveTab,
  editableTabList,
  // Menu
  menuActive,
  menuActive2,
  menuActiveImage,
  menuActiveBadge,
  menuItems,
  menuItemsWithSub,
  menuItemsWithImage,
  menuItemsWithVariedContent,
  menuItemsWithBadge,
  // Dropdown
  dropdownItems,
  handleDropdownSelect,
  // Anchor
  anchorItems,
  // Breadcrumb
  breadcrumbItems,
  // Modal / Drawer
  modalVisible,
  modalVisible2,
  drawerLeft,
  drawerRight,
  drawerTop,
  drawerBottom,
  // Image
  imagePreviewUrls,
  // Message / Notification
  showMessage,
  showNotification,
} from "./playground-data";
</script>

<template>
  <section class="yd-pg-nav-feedback">
    <!-- ==================== 导航 Navigation ==================== -->
    <h3 class="yd-pg-nav-feedback__title">导航 Navigation</h3>
    <p class="yd-pg-nav-feedback__desc">
      Menu / Tabs / Steps / Stepper / Pagination / Anchor / Breadcrumb / BackTop / Dropdown。
    </p>

    <div class="yd-pg-nav-feedback__grid">
      <!-- Breadcrumb -->
      <div class="yd-pg-nav-feedback__card">
        <h4>Breadcrumb 面包屑</h4>
        <YdBreadcrumb :items="breadcrumbItems" />
      </div>

      <!-- Pagination -->
      <div class="yd-pg-nav-feedback__card">
        <h4>Pagination 分页</h4>
        <YdPagination
          v-model:current-page="paginationCurrent"
          v-model:page-size="paginationSize"
          :total="100"
          :show-size-changer="true"
          :show-quick-jumper="true"
          :show-total="true"
        />
      </div>

      <!-- Anchor -->
      <div class="yd-pg-nav-feedback__card">
        <h4>Anchor 锚点</h4>
        <YdAnchor :items="anchorItems" />
      </div>

      <!-- Dropdown -->
      <div class="yd-pg-nav-feedback__card">
        <h4>Dropdown 下拉菜单</h4>
        <YdDropdown :items="dropdownItems" @select="handleDropdownSelect">
          <YdButton>下拉菜单 ▾</YdButton>
        </YdDropdown>
      </div>

      <!-- Steps -->
      <div class="yd-pg-nav-feedback__card">
        <h4>Steps 步骤条</h4>
        <YdSteps :items="stepsItems" :current="stepsCurrent" />
        <div class="yd-pg-nav-feedback__row">
          <YdButton
            size="small"
            @click="stepsCurrent = Math.max(0, stepsCurrent - 1)"
            :disabled="stepsCurrent === 0"
            >上一步</YdButton
          >
          <YdButton
            size="small"
            variant="primary"
            @click="stepsCurrent = Math.min(stepsItems.length - 1, stepsCurrent + 1)"
            :disabled="stepsCurrent >= stepsItems.length - 1"
            >下一步</YdButton
          >
        </div>
      </div>

      <!-- Stepper -->
      <div class="yd-pg-nav-feedback__card">
        <h4>Stepper 步骤器</h4>
        <YdStepper :items="stepperItems" :current="stepperCurrent" :clickable="true" />
        <div class="yd-pg-nav-feedback__row">
          <YdButton
            size="small"
            @click="stepperCurrent = Math.max(0, stepperCurrent - 1)"
            :disabled="stepperCurrent === 0"
            >上一步</YdButton
          >
          <YdButton
            size="small"
            variant="primary"
            @click="stepperCurrent = Math.min(stepperItems.length - 1, stepperCurrent + 1)"
            :disabled="stepperCurrent >= stepperItems.length - 1"
            >下一步</YdButton
          >
        </div>
      </div>
    </div>

    <!-- Menu Section (large, full-width) -->
    <div class="yd-pg-nav-feedback__section">
      <h4>Menu 导航菜单</h4>
      <p class="yd-pg-nav-feedback__hint">
        垂直/水平菜单、瀑布流弹窗（popup-align / dropdown-theme /
        layout）、徽章、图片风格、内容自适应高度。
      </p>

      <div class="yd-pg-nav-feedback__menu-grid">
        <!-- 基础菜单 -->
        <div class="yd-pg-nav-feedback__menu-item">
          <label class="yd-pg-nav-feedback__label">垂直菜单（内联展开）</label>
          <YdMenu v-model="menuActive" :items="menuItems" mode="vertical" />
        </div>

        <div class="yd-pg-nav-feedback__menu-item">
          <label class="yd-pg-nav-feedback__label">垂直菜单（瀑布流弹窗）</label>
          <YdMenu
            v-model="menuActive"
            :items="menuItemsWithSub"
            mode="vertical"
            :waterfall="true"
          />
        </div>

        <div class="yd-pg-nav-feedback__menu-item yd-pg-nav-feedback__menu-full">
          <label class="yd-pg-nav-feedback__label">水平菜单（含多级瀑布流）</label>
          <YdMenu v-model="menuActive" :items="menuItemsWithSub" mode="horizontal" />
        </div>
      </div>

      <!-- 瀑布流弹窗对齐模式 -->
      <h5 class="yd-pg-nav-feedback__subtitle">瀑布流弹窗对齐模式（垂直菜单）</h5>
      <div class="yd-pg-nav-feedback__menu-grid">
        <div class="yd-pg-nav-feedback__menu-item">
          <label class="yd-pg-nav-feedback__label">Trigger 模式（对齐子菜单项）</label>
          <YdMenu
            v-model="menuActive"
            :items="menuItemsWithSub"
            mode="vertical"
            :waterfall="true"
            popup-align="trigger"
          />
        </div>
        <div class="yd-pg-nav-feedback__menu-item">
          <label class="yd-pg-nav-feedback__label">Container 模式（与菜单容器等高）</label>
          <YdMenu
            v-model="menuActive2"
            :items="menuItemsWithSub"
            mode="vertical"
            :waterfall="true"
            popup-align="container"
          />
        </div>
      </div>

      <!-- 瀑布流弹窗主题 -->
      <h5 class="yd-pg-nav-feedback__subtitle">瀑布流弹窗主题</h5>
      <div class="yd-pg-nav-feedback__menu-grid">
        <div class="yd-pg-nav-feedback__menu-item">
          <label class="yd-pg-nav-feedback__label">Default 主题</label>
          <YdMenu
            v-model="menuActive"
            :items="menuItemsWithSub"
            mode="vertical"
            :waterfall="true"
            popup-align="container"
            dropdown-theme="default"
          />
        </div>
        <div class="yd-pg-nav-feedback__menu-item">
          <label class="yd-pg-nav-feedback__label">Glass 主题（毛玻璃）</label>
          <YdMenu
            v-model="menuActive"
            :items="menuItemsWithSub"
            mode="vertical"
            :waterfall="true"
            popup-align="container"
            dropdown-theme="glass"
          />
        </div>
        <div class="yd-pg-nav-feedback__menu-item">
          <label class="yd-pg-nav-feedback__label">Dark 主题</label>
          <YdMenu
            v-model="menuActive"
            :items="menuItemsWithSub"
            mode="vertical"
            :waterfall="true"
            popup-align="container"
            dropdown-theme="dark"
          />
        </div>
      </div>

      <!-- 瀑布流网格布局风格 -->
      <h5 class="yd-pg-nav-feedback__subtitle">瀑布流网格布局风格</h5>
      <div class="yd-pg-nav-feedback__menu-grid">
        <div class="yd-pg-nav-feedback__menu-item">
          <label class="yd-pg-nav-feedback__label">Auto 风格（自适应列数）</label>
          <YdMenu
            v-model="menuActive"
            :items="menuItemsWithSub"
            mode="vertical"
            :waterfall="true"
            popup-align="container"
            layout="auto"
          />
        </div>
        <div class="yd-pg-nav-feedback__menu-item">
          <label class="yd-pg-nav-feedback__label">Classic 风格（固定4列）</label>
          <YdMenu
            v-model="menuActive"
            :items="menuItemsWithSub"
            mode="vertical"
            :waterfall="true"
            popup-align="container"
            layout="classic"
          />
        </div>
        <div class="yd-pg-nav-feedback__menu-item">
          <label class="yd-pg-nav-feedback__label">Masonry 风格（智能分配最短列）</label>
          <YdMenu
            v-model="menuActive"
            :items="menuItemsWithSub"
            mode="vertical"
            :waterfall="true"
            popup-align="container"
            layout="masonry"
          />
        </div>
      </div>

      <!-- 徽章提示效果 -->
      <h5 class="yd-pg-nav-feedback__subtitle">徽章提示效果</h5>
      <div class="yd-pg-nav-feedback__menu-grid">
        <div class="yd-pg-nav-feedback__menu-item">
          <label class="yd-pg-nav-feedback__label">带徽章的菜单项</label>
          <YdMenu
            v-model="menuActiveBadge"
            :items="menuItemsWithBadge"
            mode="vertical"
            :waterfall="true"
            popup-align="container"
          />
        </div>
        <div class="yd-pg-nav-feedback__menu-item">
          <label class="yd-pg-nav-feedback__label">暗色主题 + 徽章</label>
          <YdMenu
            v-model="menuActiveBadge"
            :items="menuItemsWithBadge"
            mode="vertical"
            :waterfall="true"
            popup-align="container"
            dropdown-theme="dark"
          />
        </div>
      </div>

      <!-- 经典样式瀑布流（image-style） -->
      <h5 class="yd-pg-nav-feedback__subtitle">经典样式瀑布流（image-style: category）</h5>
      <div class="yd-pg-nav-feedback__menu-grid">
        <div class="yd-pg-nav-feedback__menu-item">
          <YdMenu
            v-model="menuActiveImage"
            :items="menuItemsWithImage"
            mode="vertical"
            :waterfall="true"
            popup-align="container"
            image-style="category"
          />
        </div>
      </div>

      <!-- 瀑布流内容自适应高度（varied content） -->
      <h5 class="yd-pg-nav-feedback__subtitle">瀑布流内容自适应高度</h5>
      <p class="yd-pg-nav-feedback__hint">
        每组卡片高度随子项数量自适应，内容少的卡片更短，下方自然上移填补空隙。
      </p>
      <div class="yd-pg-nav-feedback__menu-vstack">
        <div class="yd-pg-nav-feedback__menu-item">
          <label class="yd-pg-nav-feedback__label">category 紧凑风格</label>
          <YdMenu
            v-model="menuActiveImage"
            :items="menuItemsWithVariedContent"
            mode="vertical"
            :waterfall="true"
            popup-align="container"
            image-style="category"
          />
        </div>
        <div class="yd-pg-nav-feedback__menu-item">
          <label class="yd-pg-nav-feedback__label">elegant 优雅风格</label>
          <YdMenu
            v-model="menuActiveImage"
            :items="menuItemsWithVariedContent"
            mode="vertical"
            :waterfall="true"
            popup-align="container"
            image-style="elegant"
          />
        </div>
      </div>

      <!-- 优雅样式瀑布流 -->
      <h5 class="yd-pg-nav-feedback__subtitle">优雅样式瀑布流（image-style: elegant）</h5>
      <div class="yd-pg-nav-feedback__menu-grid">
        <div class="yd-pg-nav-feedback__menu-item">
          <YdMenu
            v-model="menuActiveImage"
            :items="menuItemsWithImage"
            mode="vertical"
            :waterfall="true"
            popup-align="container"
            image-style="elegant"
          />
        </div>
      </div>
    </div>

    <!-- Tabs Section (large, full-width) -->
    <div class="yd-pg-nav-feedback__section">
      <h4>Tabs 标签页</h4>
      <p class="yd-pg-nav-feedback__hint">
        line / card / segment / border-card / chrome / rounded / minimal / envelope / glass +
        editable（可关闭）。
      </p>

      <div class="yd-pg-nav-feedback__tabs-grid">
        <div class="yd-pg-nav-feedback__tabs-item">
          <label class="yd-pg-nav-feedback__label">line (默认)</label>
          <YdTabs v-model="activeTab" :items="tabItems" type="line">
            <div>
              <p>当前标签页: {{ activeTab }}</p>
            </div>
          </YdTabs>
        </div>

        <div class="yd-pg-nav-feedback__tabs-item">
          <label class="yd-pg-nav-feedback__label">card</label>
          <YdTabs v-model="activeTab2" :items="tabItems" type="card">
            <div>
              <p>当前标签页: {{ activeTab2 }}</p>
            </div>
          </YdTabs>
        </div>

        <div class="yd-pg-nav-feedback__tabs-item">
          <label class="yd-pg-nav-feedback__label">segment</label>
          <YdTabs v-model="activeTab3" :items="tabItems" type="segment">
            <div>
              <p>当前标签页: {{ activeTab3 }}</p>
            </div>
          </YdTabs>
        </div>

        <div class="yd-pg-nav-feedback__tabs-item">
          <label class="yd-pg-nav-feedback__label">border-card</label>
          <YdTabs v-model="activeTab4" :items="longTabItems" type="border-card">
            <div>
              <p>当前标签页: {{ activeTab4 }}</p>
            </div>
          </YdTabs>
        </div>

        <div class="yd-pg-nav-feedback__tabs-item">
          <label class="yd-pg-nav-feedback__label">chrome</label>
          <YdTabs v-model="activeTab5" :items="tabItemsWithIcon" type="chrome">
            <div>
              <p>当前标签页: {{ activeTab5 }}</p>
            </div>
          </YdTabs>
        </div>

        <div class="yd-pg-nav-feedback__tabs-item">
          <label class="yd-pg-nav-feedback__label">rounded</label>
          <YdTabs v-model="activeTab6" :items="tabItems" type="rounded">
            <div>
              <p>当前标签页: {{ activeTab6 }}</p>
            </div>
          </YdTabs>
        </div>

        <div class="yd-pg-nav-feedback__tabs-item">
          <label class="yd-pg-nav-feedback__label">minimal</label>
          <YdTabs v-model="activeTab7" :items="tabItems" type="minimal">
            <div>
              <p>当前标签页: {{ activeTab7 }}</p>
            </div>
          </YdTabs>
        </div>

        <div class="yd-pg-nav-feedback__tabs-item">
          <label class="yd-pg-nav-feedback__label">envelope</label>
          <YdTabs v-model="activeTab8" :items="tabItems" type="envelope">
            <div>
              <p>当前标签页: {{ activeTab8 }}</p>
            </div>
          </YdTabs>
        </div>

        <div class="yd-pg-nav-feedback__tabs-item">
          <label class="yd-pg-nav-feedback__label">glass</label>
          <YdTabs v-model="activeTab9" :items="tabItems" type="glass">
            <div>
              <p>当前标签页: {{ activeTab9 }}</p>
            </div>
          </YdTabs>
        </div>

        <div class="yd-pg-nav-feedback__tabs-item yd-pg-nav-feedback__tabs-full">
          <label class="yd-pg-nav-feedback__label">editable（可关闭 · 固定标签不可关闭）</label>
          <YdTabs v-model="editableActiveTab" v-model:model-tabs="editableTabList" type="line">
            <div>
              <p>
                当前标签页: {{ editableActiveTab }} · 鼠标悬停标签右侧，× 平滑展开；点击 ×
                关闭该标签；「首页」固定不可关闭。
              </p>
            </div>
          </YdTabs>
        </div>
      </div>
    </div>

    <!-- BackTop -->
    <div class="yd-pg-nav-feedback__card">
      <h4>BackTop 返回顶部</h4>
      <p class="yd-pg-nav-feedback__hint">
        滚动页面超过阈值（默认 400px）后，右下角会出现返回顶部按钮。
      </p>
    </div>

    <YdBackTop />

    <!-- ==================== 反馈 Feedback ==================== -->
    <h3 class="yd-pg-nav-feedback__title">反馈 Feedback</h3>
    <p class="yd-pg-nav-feedback__desc">
      Modal / Drawer / Tooltip / Popover / Popconfirm / Progress / Statistic / Spin / Skeleton /
      Empty / Result / Image / ImagePreviewGroup / Message / Notification。
    </p>

    <!-- Modal + Drawer -->
    <div class="yd-pg-nav-feedback__grid">
      <!-- Modal -->
      <div class="yd-pg-nav-feedback__card">
        <h4>Modal 对话框</h4>
        <div class="yd-pg-nav-feedback__row">
          <YdButton variant="primary" @click="modalVisible = true">打开对话框</YdButton>
          <YdButton @click="modalVisible2 = true">无 Footer</YdButton>
        </div>
      </div>

      <!-- Drawer -->
      <div class="yd-pg-nav-feedback__card">
        <h4>Drawer 抽屉</h4>
        <div class="yd-pg-nav-feedback__row">
          <YdButton @click="drawerLeft = true">左</YdButton>
          <YdButton variant="primary" @click="drawerRight = true">右</YdButton>
          <YdButton variant="warning" @click="drawerTop = true">上</YdButton>
          <YdButton variant="danger" @click="drawerBottom = true">下</YdButton>
        </div>
      </div>

      <!-- Tooltip -->
      <div class="yd-pg-nav-feedback__card">
        <h4>Tooltip 文字提示</h4>
        <div class="yd-pg-nav-feedback__row">
          <YdTooltip content="Top 提示" placement="top">
            <YdButton size="small">Top</YdButton>
          </YdTooltip>
          <YdTooltip content="Bottom 提示" placement="bottom">
            <YdButton size="small">Bottom</YdButton>
          </YdTooltip>
          <YdTooltip content="Left 提示" placement="left">
            <YdButton size="small">Left</YdButton>
          </YdTooltip>
          <YdTooltip content="Right 提示" placement="right">
            <YdButton size="small">Right</YdButton>
          </YdTooltip>
        </div>
      </div>

      <!-- Popover -->
      <div class="yd-pg-nav-feedback__card">
        <h4>Popover 气泡卡片</h4>
        <div class="yd-pg-nav-feedback__row">
          <YdPopover title="提示信息" placement="top" trigger="hover">
            <template #trigger>
              <YdButton size="small">Hover 触发</YdButton>
            </template>
            <div>这是 Popover 内容</div>
          </YdPopover>
          <YdPopover title="操作确认" placement="bottom" trigger="click">
            <template #trigger>
              <YdButton size="small">Click 触发</YdButton>
            </template>
            <div>确认执行此操作？</div>
          </YdPopover>
        </div>
      </div>

      <!-- Popconfirm -->
      <div class="yd-pg-nav-feedback__card">
        <h4>Popconfirm 气泡确认</h4>
        <div class="yd-pg-nav-feedback__row">
          <YdPopconfirm title="确认删除吗？" @confirm="showMessage('success')">
            <YdButton variant="error" size="small">删除</YdButton>
          </YdPopconfirm>
          <YdPopconfirm title="确认提交吗？" @confirm="showMessage('success')">
            <YdButton variant="primary" size="small">提交</YdButton>
          </YdPopconfirm>
        </div>
      </div>

      <!-- Progress 线性 -->
      <div class="yd-pg-nav-feedback__card">
        <h4>Progress 进度条（线性）</h4>
        <div class="yd-pg-nav-feedback__progress">
          <YdProgress :percent="30" />
          <YdProgress :percent="60" status="success" />
          <YdProgress :percent="80" status="exception" />
          <YdProgress :percent="45" size="small" />
          <YdProgress :percent="70" size="large" />
        </div>
      </div>

      <!-- Progress 环形 -->
      <div class="yd-pg-nav-feedback__card">
        <h4>Progress 进度条（环形 / Dashboard）</h4>
        <div class="yd-pg-nav-feedback__row yd-pg-nav-feedback__row--center">
          <YdProgress :percent="30" type="circle" />
          <YdProgress :percent="60" type="circle" status="success" />
          <YdProgress :percent="80" type="circle" status="exception" />
          <YdProgress :percent="75" type="dashboard" />
        </div>
      </div>

      <!-- Statistic -->
      <div class="yd-pg-nav-feedback__card">
        <h4>Statistic 统计数值</h4>
        <div class="yd-pg-nav-feedback__row">
          <YdStatistic :value="112893" title="总用户数" prefix="👥" suffix="人" />
          <YdStatistic :value="93.5" title="转化率" :precision="1" suffix="%" />
          <YdStatistic :value="12345" title="总订单" prefix="📦" />
          <YdStatistic
            :value="8888"
            title="销售额"
            prefix="¥"
            value-style="color: var(--vp-c-brand-1)"
          />
        </div>
      </div>

      <!-- Spin -->
      <div class="yd-pg-nav-feedback__card">
        <h4>Spin 加载中</h4>
        <div class="yd-pg-nav-feedback__row yd-pg-nav-feedback__row--center">
          <YdSpin :size="20" />
          <YdSpin :size="32" />
          <YdSpin :size="48" tip="加载中..." />
        </div>
      </div>

      <!-- Skeleton -->
      <div class="yd-pg-nav-feedback__card">
        <h4>Skeleton 骨架屏</h4>
        <div class="yd-pg-nav-feedback__skeleton-grid">
          <div>
            <label class="yd-pg-nav-feedback__label">基础骨架屏</label>
            <YdSkeleton :loading="true" :rows="3" />
          </div>
          <div>
            <label class="yd-pg-nav-feedback__label">带头像骨架屏</label>
            <YdSkeleton :loading="true" :avatar="40" :rows="2" />
          </div>
        </div>
      </div>

      <!-- Empty -->
      <div class="yd-pg-nav-feedback__card">
        <h4>Empty 空状态</h4>
        <YdEmpty description="暂无数据" />
      </div>

      <!-- Result -->
      <div class="yd-pg-nav-feedback__card">
        <h4>Result 结果页</h4>
        <div class="yd-pg-nav-feedback__result-grid">
          <YdResult status="success" title="操作成功" sub-title="请查看结果" />
          <YdResult status="error" title="操作失败" sub-title="请检查后重试" />
        </div>
      </div>

      <!-- Image -->
      <div class="yd-pg-nav-feedback__card">
        <h4>Image 图片</h4>
        <div class="yd-pg-nav-feedback__row">
          <YdImage
            src="https://api.dicebear.com/7.x/avataaars/svg?seed=Felix"
            width="80"
            height="80"
            rounded
          />
          <YdImage
            src="https://api.dicebear.com/7.x/avataaars/svg?seed=Aneka"
            width="80"
            height="80"
            rounded
          />
          <YdImage
            src="https://api.dicebear.com/7.x/avataaars/svg?seed=Lazy1"
            width="80"
            height="80"
            rounded
            :loading="true"
          />
        </div>
      </div>

      <!-- ImagePreviewGroup -->
      <div class="yd-pg-nav-feedback__card">
        <h4>ImagePreviewGroup 图片预览组</h4>
        <YdImagePreviewGroup :images="imagePreviewUrls">
          <YdImage
            v-for="url in imagePreviewUrls"
            :key="url"
            :src="url"
            width="70"
            height="70"
            rounded
            preview
          />
        </YdImagePreviewGroup>
      </div>

      <!-- Message -->
      <div class="yd-pg-nav-feedback__card">
        <h4>Message 消息提示</h4>
        <div class="yd-pg-nav-feedback__row">
          <YdButton @click="showMessage('info')">Info</YdButton>
          <YdButton variant="success" @click="showMessage('success')">Success</YdButton>
          <YdButton variant="warning" @click="showMessage('warning')">Warning</YdButton>
          <YdButton variant="error" @click="showMessage('error')">Error</YdButton>
        </div>
      </div>

      <!-- Notification -->
      <div class="yd-pg-nav-feedback__card">
        <h4>Notification 通知提醒</h4>
        <div class="yd-pg-nav-feedback__row">
          <YdButton @click="showNotification('info')">Info</YdButton>
          <YdButton variant="success" @click="showNotification('success')">Success</YdButton>
          <YdButton variant="warning" @click="showNotification('warning')">Warning</YdButton>
          <YdButton variant="error" @click="showNotification('error')">Error</YdButton>
        </div>
      </div>
    </div>

    <!-- ==================== Modal & Drawer 实例 ==================== -->
    <YdModal
      v-model="modalVisible"
      title="基础对话框"
      @confirm="modalVisible = false"
      @cancel="modalVisible = false"
    >
      <p>这是一个基础对话框，可以包含表单、确认信息等内容。</p>
    </YdModal>

    <YdModal v-model="modalVisible2" title="无 Footer 对话框" :show-footer="false">
      <p>这个对话框没有底部操作区域，仅用于内容展示。</p>
    </YdModal>

    <YdDrawer v-model="drawerLeft" title="左侧抽屉" placement="left">
      <p>这是左侧抽屉的内容。</p>
    </YdDrawer>

    <YdDrawer v-model="drawerRight" title="右侧抽屉" placement="right">
      <p>这是右侧抽屉的内容，通常用于表单或详情展示。</p>
    </YdDrawer>

    <YdDrawer v-model="drawerTop" title="顶部抽屉" placement="top">
      <p>这是顶部抽屉的内容。</p>
    </YdDrawer>

    <YdDrawer v-model="drawerBottom" title="底部抽屉" placement="bottom">
      <p>这是底部抽屉的内容。</p>
    </YdDrawer>
  </section>
</template>

<style scoped>
.yd-pg-nav-feedback {
  padding: 12px 0;
}

.yd-pg-nav-feedback__title {
  margin: 24px 0 4px;
  font-size: 16px;
}

.yd-pg-nav-feedback__desc {
  margin: 0 0 16px;
  color: var(--vp-c-text-2);
  font-size: 13px;
}

.yd-pg-nav-feedback__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.yd-pg-nav-feedback__card {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.yd-pg-nav-feedback__card h4 {
  margin: 0 0 4px;
  font-size: 14px;
  font-weight: 600;
}

.yd-pg-nav-feedback__row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.yd-pg-nav-feedback__row--center {
  align-items: center;
}

.yd-pg-nav-feedback__section {
  margin-top: 20px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  padding: 16px;
}

.yd-pg-nav-feedback__section h4 {
  margin: 0 0 4px;
  font-size: 14px;
  font-weight: 600;
}

.yd-pg-nav-feedback__section h5 {
  margin: 16px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--vp-c-text-1);
}

.yd-pg-nav-feedback__hint {
  margin: 0 0 12px;
  color: var(--vp-c-text-2);
  font-size: 12px;
  line-height: 1.5;
}

.yd-pg-nav-feedback__label {
  display: block;
  font-size: 12px;
  color: var(--vp-c-text-2);
  margin-bottom: 6px;
}

/* Menu layout */
.yd-pg-nav-feedback__menu-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 16px;
}

.yd-pg-nav-feedback__menu-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.yd-pg-nav-feedback__menu-full {
  grid-column: 1 / -1;
}

.yd-pg-nav-feedback__menu-vstack {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

/* Tabs layout */
.yd-pg-nav-feedback__tabs-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
}

.yd-pg-nav-feedback__tabs-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.yd-pg-nav-feedback__tabs-full {
  grid-column: 1 / -1;
}

/* Progress layout */
.yd-pg-nav-feedback__progress {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* Skeleton layout */
.yd-pg-nav-feedback__skeleton-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 16px;
}

/* Result layout */
.yd-pg-nav-feedback__result-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px;
}
</style>
