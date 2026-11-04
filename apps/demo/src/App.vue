<template>
  <YdConfigProvider :size="fontSize" :theme="theme" :text-direction="textDirection">
    <div class="demo-container">
      <!-- Header -->
      <header class="demo-header">
        <div class="header-content">
          <div class="brand">
            <span class="brand-icon">◆</span>
            <h1 class="brand-title">yd-admin</h1>
          </div>
          <p class="brand-subtitle">后台管理框架通用组件库</p>
        </div>
        <div class="header-actions">
          <YdButton size="small" @click="showChatDemo = !showChatDemo">
            {{ showChatDemo ? "返回组件展示" : "AI 对话 Demo" }}
          </YdButton>
          <button
            class="size-toggle"
            :title="`当前尺寸: ${sizeLabels[fontSize]}`"
            @click="cycleSize"
          >
            {{ sizeLabels[fontSize] }}
          </button>
          <button class="theme-toggle" :title="`当前主题: ${theme}`" @click="toggleTheme">
            <span v-if="theme === 'light'">🌙</span>
            <span v-else-if="theme === 'dark'">☀️</span>
            <span v-else>🏢</span>
          </button>
          <button
            class="theme-toggle"
            :title="`当前书写方向: ${textDirection}`"
            @click="toggleDirection"
          >
            {{ textDirection === "rtl" ? "RTL" : "LTR" }}
          </button>
        </div>
      </header>

      <!-- Main Content -->
      <main class="demo-main">
        <!-- Left Sidebar: Component Directory -->
        <aside class="component-sidebar">
          <nav class="component-nav">
            <div class="nav-section">
              <div class="nav-section-title">布局组件</div>
              <ul class="nav-list">
                <li><a href="#layout">Layout 布局</a></li>
                <li><a href="#layoutsidebar">LayoutSidebar 侧边栏</a></li>
                <li><a href="#layoutheader">LayoutHeader 头部</a></li>
                <li><a href="#layoutcontent">LayoutContent 内容区</a></li>
                <li><a href="#layoutfooter">LayoutFooter 底部</a></li>
                <li><a href="#sidebar">Sidebar 侧边栏</a></li>
                <li><a href="#crudpage">CrudPage 增删改查页面</a></li>
                <li><a href="#space">Space 间距</a></li>
                <li><a href="#divider">Divider 分割线</a></li>
                <li><a href="#split">Split 分割面板</a></li>
              </ul>
            </div>
            <div class="nav-section">
              <div class="nav-section-title">基础表单</div>
              <ul class="nav-list">
                <li><a href="#button">Button 按钮</a></li>
                <li><a href="#buttongroup">ButtonGroup 按钮组</a></li>
                <li><a href="#input">Input 输入框</a></li>
                <li><a href="#textarea">Textarea 多行文本</a></li>
                <li><a href="#inputnumber">InputNumber 数字输入</a></li>
                <li><a href="#select">Select 选择器</a></li>
                <li><a href="#autocomplete">AutoComplete 自动完成</a></li>
                <li><a href="#treeselect">TreeSelect 树选择</a></li>
                <li><a href="#cascader">Cascader 级联选择</a></li>
                <li><a href="#icon">Icon 图标</a></li>
              </ul>
            </div>
            <div class="nav-section">
              <div class="nav-section-title">表单控件</div>
              <ul class="nav-list">
                <li><a href="#switch">Switch 开关</a></li>
                <li><a href="#checkbox">Checkbox 复选框</a></li>
                <li><a href="#checkboxgroup">CheckboxGroup 复选框组</a></li>
                <li><a href="#radio">Radio 单选框</a></li>
                <li><a href="#radiogroup">RadioGroup 单选框组</a></li>
                <li><a href="#slider">Slider 滑块</a></li>
                <li><a href="#rate">Rate 评分</a></li>
                <li><a href="#colorpicker">ColorPicker 颜色选择</a></li>
                <li><a href="#pininput">PinInput PIN 输入</a></li>
              </ul>
            </div>
            <div class="nav-section">
              <div class="nav-section-title">日期时间</div>
              <ul class="nav-list">
                <li><a href="#datepicker">DatePicker 日期选择</a></li>
                <li><a href="#daterangepicker">DateRangePicker 日期范围</a></li>
                <li><a href="#timepicker">TimePicker 时间选择</a></li>
                <li><a href="#calendar">Calendar 日历</a></li>
              </ul>
            </div>
            <div class="nav-section">
              <div class="nav-section-title">数据上传</div>
              <ul class="nav-list">
                <li><a href="#upload">Upload 上传</a></li>
                <li><a href="#transfer">Transfer 穿梭框</a></li>
              </ul>
            </div>
            <div class="nav-section">
              <div class="nav-section-title">表单增强</div>
              <ul class="nav-list">
                <li><a href="#captcha">Captcha 验证码</a></li>
                <li><a href="#filtercriteria">FilterCriteria 筛选条件</a></li>
              </ul>
            </div>
            <div class="nav-section">
              <div class="nav-section-title">数据展示</div>
              <ul class="nav-list">
                <li><a href="#avatar">Avatar 头像</a></li>
                <li><a href="#badge">Badge 徽标</a></li>
                <li><a href="#tag">Tag 标签</a></li>
                <li><a href="#card">Card 卡片</a></li>
                <li><a href="#collapse">Collapse 折叠面板</a></li>
                <li><a href="#table">Table 表格</a></li>
                <li><a href="#tableedit">Table 单元格编辑</a></li>
                <li><a href="#tableaction">Table 操作列</a></li>
                <li><a href="#tablefixedaction">Table 固定操作列</a></li>
                <li><a href="#tableautocolumns">Table 自动列居中</a></li>
                <li><a href="#tableevents">Table 事件示例</a></li>
                <li><a href="#tree">Tree 树形控件</a></li>
                <li><a href="#list">List 列表</a></li>
                <li><a href="#empty">Empty 空状态</a></li>
                <li><a href="#progress">Progress 进度条</a></li>
                <li><a href="#statistic">Statistic 统计</a></li>
                <li><a href="#timeline">Timeline 时间线</a></li>
                <li><a href="#image">Image 图片</a></li>
                <li><a href="#imagepreviewgroup">ImagePreviewGroup 图片预览组</a></li>
                <li><a href="#watermark">Watermark 水印</a></li>
                <li><a href="#flowchart">FlowChart 流程图</a></li>
                <li><a href="#flowchart-free-transform">FlowChart 自由缩放画布</a></li>
                <li><a href="#approval-flow">FlowChart 审批流</a></li>
                <li><a href="#chart-line">ChartLine 折线图</a></li>
                <li><a href="#chart-bar">ChartBar 柱状图</a></li>
                <li><a href="#chart-pie">ChartPie 饼图</a></li>
                <li><a href="#chart-donut">ChartDonut 环形图</a></li>
                <li><a href="#chart-heatmap">ChartHeatmap 热力图</a></li>
                <li><a href="#chart-funnel">ChartFunnel 漏斗图</a></li>
                <li><a href="#chart-tree">ChartTree 树图</a></li>
                <li><a href="#knowledgegraph">KnowledgeGraph 知识图谱</a></li>
              </ul>
            </div>
            <div class="nav-section">
              <div class="nav-section-title">导航组件</div>
              <ul class="nav-list">
                <li><a href="#menu">Menu 菜单</a></li>
                <li><a href="#tabs">Tabs 标签页</a></li>
                <li><a href="#steps">Steps 步骤条</a></li>
                <li><a href="#stepper">Stepper 步骤器</a></li>
                <li><a href="#breadcrumb">Breadcrumb 面包屑</a></li>
                <li><a href="#pagination">Pagination 分页</a></li>
                <li><a href="#anchor">Anchor 锚点</a></li>
                <li><a href="#dropdown">Dropdown 下拉菜单</a></li>
                <li><a href="#backtop">BackTop 返回顶部</a></li>
              </ul>
            </div>
            <div class="nav-section">
              <div class="nav-section-title">反馈组件</div>
              <ul class="nav-list">
                <li><a href="#tooltip">Tooltip 提示</a></li>
                <li><a href="#popconfirm">Popconfirm 气泡确认</a></li>
                <li><a href="#popover">Popover 气泡卡片</a></li>
                <li><a href="#spin">Spin 加载</a></li>
                <li><a href="#skeleton">Skeleton 骨架屏</a></li>
                <li><a href="#modal">Modal 对话框</a></li>
                <li><a href="#drawer">Drawer 抽屉</a></li>
                <li><a href="#result">Result 结果</a></li>
                <li><a href="#message">Message 消息</a></li>
                <li><a href="#notification">Notification 通知</a></li>
                <li><a href="#loadingbar">LoadingBar 加载进度条</a></li>
                <li><a href="#contextmenu">ContextMenu 右键菜单</a></li>
              </ul>
            </div>
            <div class="nav-section">
              <div class="nav-section-title">AI 组件</div>
              <ul class="nav-list">
                <li><a href="#chatbubble">ChatBubble 聊天气泡</a></li>
                <li><a href="#conversation">Conversation 会话容器</a></li>
                <li><a href="#promptinput">PromptInput 提示词输入</a></li>
                <li><a href="#reasoning">Reasoning 推理过程</a></li>
                <li><a href="#codeblock">CodeBlock 代码块</a></li>
                <li><a href="#markdown">Markdown Markdown渲染</a></li>
                <li><a href="#streamingtext">StreamingText 流式文本</a></li>
                <li><a href="#ailoader">AiLoader AI加载动画</a></li>
                <li><a href="#suggestion">Suggestion AI建议</a></li>
                <li><a href="#sources">Sources 引用来源</a></li>
                <li><a href="#modelselector">ModelSelector 模型选择</a></li>
                <li><a href="#chatpage">ChatPage AI聊天页面</a></li>
                <li><a href="#toolcall">ToolCall 工具调用</a></li>
                <li><a href="#feedbackbuttons">FeedbackButtons 反馈按钮</a></li>
                <li><a href="#sourcepanel">SourcePanel 来源面板</a></li>
                <li><a href="#audiomessage">AudioMessage 语音消息</a></li>
                <li><a href="#tokencounter">TokenCounter Token计数</a></li>
                <li><a href="#attachmentpreview">AttachmentPreview 附件预览</a></li>
                <li><a href="#streamingmarkdown">StreamingMarkdown 流式Markdown</a></li>
                <li><a href="#agentworkflow">AgentWorkflow 工作流</a></li>
                <li><a href="#copilot">Copilot AI 助手浮层</a></li>
                <li><a href="#aicomponents">AI 组件合集</a></li>
              </ul>
            </div>
            <div class="nav-section">
              <div class="nav-section-title">业务组件</div>
              <ul class="nav-list">
                <li><a href="#login">Login 登录</a></li>
                <li><a href="#logincentered">LoginCentered 居中登录</a></li>
                <li><a href="#form">Form 表单容器</a></li>
                <li><a href="#formitem">FormItem 表单项</a></li>
                <li><a href="#schemaform">SchemaForm 表单生成器</a></li>
              </ul>
            </div>
            <div class="nav-section">
              <div class="nav-section-title">配置组件</div>
              <ul class="nav-list">
                <li><a href="#configprovider">ConfigProvider 全局配置</a></li>
              </ul>
            </div>
          </nav>
        </aside>

        <!-- Content Area -->
        <div class="demo-content">
          <!-- Chat Demo (FastGPT Style) -->
          <section id="chat" class="section">
            <ChatDemo />
          </section>

          <!-- Introduction -->
          <section id="intro" class="section">
            <div class="section-header">
              <h2 class="section-title">组件展示</h2>
              <p class="section-desc">探索 yd-admin 组件库的功能与变体</p>
            </div>
          </section>

          <!-- Layout Component -->
          <section id="layout" class="section">
            <div class="section-header">
              <h3 class="section-title">Layout 布局</h3>
              <p class="section-desc">完整的后台管理框架布局组件（侧边栏 + Header + Content）</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>基础布局</h4>
                <span class="tag">sidebar / header / tabs / user-center</span>
              </div>
              <div class="card-content">
                <div class="layout-demo-wrapper">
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
                    <div class="layout-demo-content">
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
                  <div class="notification-drawer">
                    <div class="notification-header">
                      <span class="notification-header-title">
                        共 {{ notificationItems.length }} 条消息
                      </span>
                      <YdButton size="mini" variant="text" @click="handleMarkAllRead">
                        全部标为已读
                      </YdButton>
                    </div>
                    <div class="notification-list">
                      <div
                        v-for="item in notificationItems"
                        :key="item.id"
                        class="notification-item"
                        :class="{ 'notification-item--unread': item.unread }"
                        @click="handleNotificationItemClick(item)"
                      >
                        <div class="notification-item-icon">{{ item.icon }}</div>
                        <div class="notification-item-content">
                          <div class="notification-item-title">
                            {{ item.title }}
                            <span v-if="item.unread" class="notification-dot" />
                          </div>
                          <div class="notification-item-desc">{{ item.content }}</div>
                          <div class="notification-item-time">{{ item.time }}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </YdDrawer>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>主题切换</h4>
                <span class="tag">light / dark · collapsible</span>
              </div>
              <div class="card-content">
                <div class="demo-row">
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
          <section id="layoutsidebar" class="section">
            <div class="section-header">
              <h3 class="section-title">LayoutSidebar 侧边栏</h3>
              <p class="section-desc">独立的侧边栏组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>侧边栏</h4>
              </div>
              <div class="card-content">
                <div class="layout-demo-wrapper layout-demo-wrapper--small">
                  <YdLayoutSidebar
                    :menu-items="layoutMenuItems"
                    :collapsed="layoutCollapsed"
                    :resizable="false"
                    :expanded-width="200"
                  >
                    <template #logo>
                      <div class="demo-logo">Admin</div>
                    </template>
                  </YdLayoutSidebar>
                </div>
              </div>
            </div>
          </section>

          <!-- LayoutHeader -->
          <section id="layoutheader" class="section">
            <div class="section-header">
              <h3 class="section-title">LayoutHeader 头部</h3>
              <p class="section-desc">独立的头部组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>头部</h4>
              </div>
              <div class="card-content">
                <div
                  style="
                    border: 1px solid var(--yd-color-border);
                    border-radius: var(--yd-radius-lg);
                    overflow: hidden;
                  "
                >
                  <YdLayoutHeader style="position: static; border-radius: 0">
                    <template #breadcrumb>
                      <span
                        style="padding: 0 16px; font-size: 14px; color: var(--yd-color-muted-fg)"
                        >首页 / 组件展示</span
                      >
                    </template>
                  </YdLayoutHeader>
                </div>
              </div>
            </div>
          </section>

          <!-- LayoutContent -->
          <section id="layoutcontent" class="section">
            <div class="section-header">
              <h3 class="section-title">LayoutContent 内容区</h3>
              <p class="section-desc">独立的内容区组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>内容区</h4>
              </div>
              <div class="card-content">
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
          <section id="layoutfooter" class="section">
            <div class="section-header">
              <h3 class="section-title">LayoutFooter 底部</h3>
              <p class="section-desc">独立的底部组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>底部</h4>
              </div>
              <div class="card-content">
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
          <section id="sidebar" class="section">
            <div class="section-header">
              <h3 class="section-title">Sidebar 侧边栏高级功能</h3>
              <p class="section-desc">菜单搜索、权限过滤、图标组件等高级功能</p>
            </div>

            <!-- Menu Search -->
            <div class="showcase-card">
              <div class="card-header">
                <h4>菜单搜索</h4>
                <span class="tag">searchable · 实时过滤</span>
              </div>
              <div class="card-content">
                <div class="demo-row">
                  <YdButton size="small" @click="searchableCollapsed = !searchableCollapsed">
                    {{ searchableCollapsed ? "展开" : "折叠" }}侧边栏
                  </YdButton>
                </div>
                <div class="layout-demo-wrapper layout-demo-wrapper--small">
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
                      <div class="demo-logo">Admin</div>
                    </template>
                  </YdLayoutSidebar>
                </div>
                <div class="demo-info">
                  <p>当前选中: {{ searchableActiveKey }}</p>
                </div>
              </div>
            </div>

            <!-- Permission Filter -->
            <div class="showcase-card">
              <div class="card-header">
                <h4>权限过滤</h4>
                <span class="tag">permission · roles · hidden</span>
              </div>
              <div class="card-content">
                <div class="demo-row">
                  <YdButton size="small" variant="primary" @click="toggleUserRole">
                    切换用户角色 ({{ currentRole }})
                  </YdButton>
                </div>
                <div class="layout-demo-wrapper layout-demo-wrapper--small">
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
                <div class="demo-info">
                  <p>当前角色: {{ currentRole }} - 根据角色自动过滤可见菜单</p>
                </div>
              </div>
            </div>
          </section>

          <!-- CrudPage Component -->
          <section id="crudpage" class="section">
            <div class="section-header">
              <h3 class="section-title">CrudPage 增删改查页面</h3>
              <p class="section-desc">完整的 CRUD 页面模板，支持列表、搜索、新增、编辑、删除</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>CRUD 页面</h4>
                <span class="tag">search / table / form / delete</span>
              </div>
              <div class="card-content">
                <YdCrudPage
                  :filters="crudFilters"
                  :columns="crudColumns"
                  :actions="crudActions"
                  :data="crudData"
                  :total="crudTotal"
                />
              </div>
            </div>
          </section>

          <!-- Split panel -->
          <section id="split" class="section">
            <div class="section-header">
              <h3 class="section-title">Split 分割面板</h3>
              <p class="section-desc">可拖拽调整大小的分割面板组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>水平分割</h4>
              </div>
              <div class="card-content" style="height: 200px">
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
          </section>

          <!-- Space & Divider -->
          <section id="space" class="section">
            <div class="section-header">
              <h3 class="section-title">Space 间距 & Divider 分割线</h3>
              <p class="section-desc">布局辅助组件</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>Space 间距</h4>
                <span class="tag">size / direction / wrap</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
                    <label class="demo-label">Small</label>
                    <YdSpace size="small">
                      <YdButton size="small">按钮 1</YdButton>
                      <YdButton size="small">按钮 2</YdButton>
                      <YdButton size="small">按钮 3</YdButton>
                    </YdSpace>
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">Large</label>
                    <YdSpace size="large">
                      <YdButton>按钮 1</YdButton>
                      <YdButton>按钮 2</YdButton>
                      <YdButton>按钮 3</YdButton>
                    </YdSpace>
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">Vertical</label>
                    <YdSpace direction="vertical" size="medium">
                      <YdButton>按钮 1</YdButton>
                      <YdButton>按钮 2</YdButton>
                      <YdButton>按钮 3</YdButton>
                    </YdSpace>
                  </div>
                </div>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>Divider 分割线</h4>
                <span class="tag">horizontal / vertical / orientation / variant</span>
              </div>
              <div class="card-content">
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
                  垂直分割线 <YdDivider direction="vertical" /> 内联内容
                  <YdDivider direction="vertical" variant="primary" /> 更多内容
                </p>
              </div>
            </div>
          </section>

          <!-- Divider -->
          <section id="divider" class="section">
            <div class="section-header">
              <h3 class="section-title">Divider 分割线</h3>
              <p class="section-desc">内容分割线组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>水平分割线</h4>
              </div>
              <div class="card-content">
                <p>上面的内容</p>
                <YdDivider />
                <p>下面的内容</p>
              </div>
            </div>
          </section>

          <!-- Button Component -->
          <section id="button" class="section">
            <div class="section-header">
              <h3 class="section-title">Button 按钮</h3>
              <p class="section-desc">支持多种变体、尺寸和状态的按钮组件</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>变体 (Variant)</h4>
                <span class="tag">default / primary / success / warning / error</span>
              </div>
              <div class="card-content">
                <div class="demo-row">
                  <YdButton variant="default">Default</YdButton>
                  <YdButton variant="primary">Primary</YdButton>
                  <YdButton variant="success">Success</YdButton>
                  <YdButton variant="warning">Warning</YdButton>
                  <YdButton variant="error">Error</YdButton>
                </div>
                <div class="demo-row">
                  <YdButton variant="default" plain>Default</YdButton>
                  <YdButton variant="primary" plain>Primary</YdButton>
                  <YdButton variant="success" plain>Success</YdButton>
                  <YdButton variant="warning" plain>Warning</YdButton>
                  <YdButton variant="error" plain>Error</YdButton>
                </div>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>尺寸与样式</h4>
                <span class="tag">xs / sm / md / lg / xl · plain / round / circle</span>
              </div>
              <div class="card-content">
                <div class="demo-row demo-row--align-center">
                  <YdButton size="mini">XS</YdButton>
                  <YdButton size="small">SM</YdButton>
                  <YdButton size="medium">MD</YdButton>
                  <YdButton size="large">LG</YdButton>
                  <YdButton size="large">XL</YdButton>
                </div>
                <div class="demo-row">
                  <YdButton round>Round</YdButton>
                  <YdButton circle>
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    >
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                  </YdButton>
                  <YdButton disabled>Disabled</YdButton>
                  <YdButton variant="primary" loading>Loading</YdButton>
                </div>
              </div>
            </div>
          </section>

          <!-- ButtonGroup -->
          <section id="buttongroup" class="section">
            <div class="section-header">
              <h3 class="section-title">ButtonGroup 按钮组</h3>
              <p class="section-desc">将多个按钮组合为一个统一的分组组件</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>水平分组</h4>
                <span class="tag">size · 合并边框</span>
              </div>
              <div class="card-content">
                <div class="demo-row demo-row--align-center">
                  <YdButtonGroup>
                    <YdButton>左</YdButton>
                    <YdButton>中</YdButton>
                    <YdButton>右</YdButton>
                  </YdButtonGroup>
                </div>
                <div class="demo-row demo-row--align-center">
                  <YdButtonGroup size="small">
                    <YdButton variant="primary">保存</YdButton>
                    <YdButton>取消</YdButton>
                  </YdButtonGroup>
                  <YdButtonGroup size="large">
                    <YdButton variant="success">确认</YdButton>
                    <YdButton variant="warning">跳过</YdButton>
                  </YdButtonGroup>
                </div>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>垂直分组</h4>
                <span class="tag">vertical</span>
              </div>
              <div class="card-content">
                <div class="demo-row demo-row--align-center">
                  <YdButtonGroup vertical>
                    <YdButton>上</YdButton>
                    <YdButton>中</YdButton>
                    <YdButton>下</YdButton>
                  </YdButtonGroup>
                </div>
              </div>
            </div>
          </section>

          <!-- Input Component -->
          <section id="input" class="section">
            <div class="section-header">
              <h3 class="section-title">Input 输入框</h3>
              <p class="section-desc">支持多种变体、尺寸和状态的输入框</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>变体 (Variant)</h4>
                <span class="tag">default / bordered / filled / underlined</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
                    <label class="demo-label">Default</label>
                    <YdInput v-model="inputDefault" placeholder="请输入内容" />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">Bordered</label>
                    <YdInput v-model="inputBordered" variant="bordered" placeholder="请输入内容" />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">Filled</label>
                    <YdInput v-model="inputFilled" variant="filled" placeholder="请输入内容" />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">Underlined</label>
                    <YdInput
                      v-model="inputUnderlined"
                      variant="underlined"
                      placeholder="请输入内容"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>功能特性</h4>
                <span class="tag">clearable / disabled / password / word-limit</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
                    <label class="demo-label">Clearable</label>
                    <YdInput v-model="inputClearable" clearable placeholder="输入后可清除" />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">Disabled</label>
                    <YdInput model-value="禁用状态" disabled />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">Password</label>
                    <YdInput
                      v-model="inputPassword"
                      type="password"
                      variant="bordered"
                      placeholder="密码输入"
                    />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">Word Limit</label>
                    <YdInput
                      v-model="inputWordLimit"
                      variant="bordered"
                      :maxlength="50"
                      show-word-limit
                      placeholder="限制50字"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>尺寸 (Size)</h4>
                <span class="tag">xs / sm / md / lg</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
                    <YdInput size="mini" variant="bordered" placeholder="Extra Small" />
                  </div>
                  <div class="demo-grid-item">
                    <YdInput size="small" variant="bordered" placeholder="Small" />
                  </div>
                  <div class="demo-grid-item">
                    <YdInput size="medium" variant="bordered" placeholder="Medium" />
                  </div>
                  <div class="demo-grid-item">
                    <YdInput size="large" variant="bordered" placeholder="Large" />
                  </div>
                </div>
              </div>
            </div>
          </section>
          <!-- Textarea & InputNumber -->
          <section id="textarea" class="section">
            <div class="section-header">
              <h3 class="section-title">Textarea 文本域 & InputNumber 数字输入</h3>
              <p class="section-desc">多行文本输入与数字输入组件</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>Textarea 文本域</h4>
                <span class="tag">autosize / word-limit / variant</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
                    <label class="demo-label">Bordered</label>
                    <YdTextarea
                      v-model="textareaValue"
                      variant="bordered"
                      placeholder="请输入内容"
                      :rows="3"
                    />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">Autosize</label>
                    <YdTextarea
                      v-model="textareaAutosize"
                      variant="bordered"
                      :autosize="{ minRows: 2, maxRows: 6 }"
                      placeholder="自动调整高度"
                    />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">Word Limit</label>
                    <YdTextarea
                      v-model="textareaLimit"
                      variant="bordered"
                      :maxlength="200"
                      show-word-limit
                      placeholder="限制200字"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>InputNumber 数字输入</h4>
                <span class="tag">min / max / step / precision</span>
              </div>
              <div class="card-content">
                <div class="demo-row demo-row--align-center">
                  <YdInputNumber v-model="inputNum1" :min="0" :max="100" :step="5" />
                  <YdInputNumber v-model="inputNum2" :step="0.1" :precision="1" />
                  <YdInputNumber v-model="inputNum3" size="large" :step="10" />
                </div>
              </div>
            </div>
          </section>

          <!-- InputNumber Component -->
          <section id="inputnumber" class="section">
            <div class="section-header">
              <h3 class="section-title">InputNumber 数字输入</h3>
              <p class="section-desc">数字输入框组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>数字输入</h4>
              </div>
              <div class="card-content">
                <YdInputNumber v-model="inputNumberValue" :min="0" :max="100" />
              </div>
            </div>
          </section>

          <!-- Select Component -->
          <section id="select" class="section">
            <div class="section-header">
              <h3 class="section-title">Select 选择器</h3>
              <p class="section-desc">下拉选择组件，支持多种变体和状态</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>变体与状态</h4>
                <span class="tag">default / bordered / filled · error / disabled</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
                    <label class="demo-label">Bordered</label>
                    <YdSelect v-model="selectDefault" variant="bordered" :options="selectOptions" />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">Filled</label>
                    <YdSelect v-model="selectFilled" variant="filled" :options="selectOptions" />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">With Label</label>
                    <YdSelect
                      v-model="selectLabeled"
                      variant="bordered"
                      label="选择城市"
                      :options="selectOptions"
                    />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">Error State</label>
                    <YdSelect variant="bordered" error="此项为必填" :options="selectOptions" />
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- Select Enhanced -->
          <section class="section">
            <div class="section-header">
              <h3 class="section-title">Select 选择器增强</h3>
              <p class="section-desc">支持搜索、分组、多选、远程搜索</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>增强选择器</h4>
                <span class="tag">filterable / multiple / group</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
                    <label class="demo-label">搜索过滤</label>
                    <YdSelect
                      v-model="selectSearch"
                      :options="selectOptions"
                      filterable
                      clearable
                    />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">多选</label>
                    <YdSelect
                      v-model="selectMulti"
                      :options="selectOptions"
                      multiple
                      filterable
                      clearable
                    />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">分组选项</label>
                    <YdSelect v-model="selectGroup" :options="selectGroupOptions" filterable />
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- AutoComplete Component -->
          <section id="autocomplete" class="section">
            <div class="section-header">
              <h3 class="section-title">AutoComplete 自动完成</h3>
              <p class="section-desc">输入自动完成组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>自动完成</h4>
              </div>
              <div class="card-content">
                <YdAutoComplete
                  v-model="autoCompleteValue"
                  :options="autoCompleteOptions"
                  placeholder="请输入关键词"
                />
              </div>
            </div>
          </section>

          <!-- TreeSelect Component -->
          <section id="treeselect" class="section">
            <div class="section-header">
              <h3 class="section-title">TreeSelect 树选择</h3>
              <p class="section-desc">树形结构选择器，支持单选、多选、搜索过滤</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>基础树选择</h4>
                <span class="tag">single / multiple / checkable</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
                    <label class="demo-label">单选</label>
                    <YdTreeSelect
                      v-model="treeSelectSingle"
                      :treeData="treeData"
                      placeholder="请选择部门"
                      clearable
                    />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">多选</label>
                    <YdTreeSelect
                      v-model="treeSelectMultiple"
                      :treeData="treeData"
                      multiple
                      placeholder="请选择部门"
                      clearable
                    />
                  </div>
                </div>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>可搜索</h4>
                <span class="tag">filterable / debounce</span>
              </div>
              <div class="card-content">
                <YdTreeSelect
                  v-model="treeSelectSearch"
                  :treeData="treeData"
                  multiple
                  filterable
                  placeholder="搜索部门..."
                />
              </div>
            </div>
          </section>

          <!-- Cascader & AutoComplete -->
          <section id="cascader" class="section">
            <div class="section-header">
              <h3 class="section-title">Cascader 级联 & AutoComplete 自动完成</h3>
              <p class="section-desc">高级选择组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>级联与自动完成</h4>
                <span class="tag">cascader / autocomplete</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
                    <label class="demo-label">级联选择</label>
                    <YdCascader v-model="cascaderValue" :options="cascaderOptions" />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">自动完成</label>
                    <YdAutoComplete v-model="autoCompleteValue" :options="autoCompleteOptions" />
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- Cascader Enhanced -->
          <section class="section">
            <div class="section-header">
              <h3 class="section-title">Cascader 级联选择增强</h3>
              <p class="section-desc">支持搜索过滤、多选</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>增强级联</h4>
                <span class="tag">filterable / multiple</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
                    <label class="demo-label">搜索过滤</label>
                    <YdCascader v-model="cascaderValue" :options="cascaderOptions" filterable />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">多选模式</label>
                    <YdCascader
                      v-model="cascaderMultiValue"
                      :options="cascaderOptions"
                      multiple
                      filterable
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- Icon Component -->
          <section id="icon" class="section">
            <div class="section-header">
              <h3 class="section-title">Icon 图标</h3>
              <p class="section-desc">支持多风格的图标组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>图标展示</h4>
                <span class="tag">svg / icon</span>
              </div>
              <div class="card-content">
                <div class="demo-row demo-row--align-center">
                  <YdIcon name="search" :size="20" color="var(--yd-color-primary-500)" />
                  <YdIcon name="setting" :size="20" />
                  <YdIcon name="user" :size="20" color="var(--yd-color-success)" />
                  <YdIcon name="home" :size="20" color="var(--yd-color-warning)" />
                  <YdIcon name="close" :size="20" color="var(--yd-color-error)" />
                  <YdIcon name="menu" :size="24" />
                  <YdIcon name="download" :size="20" color="var(--yd-color-info)" />
                </div>
                <p class="demo-hint" style="margin-top: 12px">
                  使用 name 属性指定图标，支持 size / color / spin 等属性
                </p>
              </div>
            </div>
          </section>

          <!-- Switch Component -->
          <section id="switch" class="section">
            <div class="section-header">
              <h3 class="section-title">Switch 开关</h3>
              <p class="section-desc">切换开关组件，支持多种尺寸</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>尺寸 (Size)</h4>
                <span class="tag">xs / sm / md / lg</span>
              </div>
              <div class="card-content">
                <div class="demo-row demo-row--align-center">
                  <YdSwitch v-model="switchXS" size="mini" />
                  <YdSwitch v-model="switchSM" size="small" />
                  <YdSwitch v-model="switchMD" size="medium" />
                  <YdSwitch v-model="switchLG" size="large" />
                </div>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>状态</h4>
                <span class="tag">active / inactive / disabled</span>
              </div>
              <div class="card-content">
                <div class="demo-row demo-row--align-center">
                  <YdSwitch v-model="switchActive" />
                  <YdSwitch v-model="switchInactive" />
                  <YdSwitch model-value disabled />
                  <YdSwitch disabled />
                </div>
              </div>
            </div>
          </section>

          <!-- Checkbox -->
          <section id="checkbox" class="section">
            <div class="section-header">
              <h3 class="section-title">Checkbox 复选框</h3>
              <p class="section-desc">复选组件，支持多选</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>Checkbox 复选框</h4>
                <span class="tag">multiple selection</span>
              </div>
              <div class="card-content">
                <div class="demo-row">
                  <YdCheckbox v-model="checkbox1">选项 A</YdCheckbox>
                  <YdCheckbox v-model="checkbox2">选项 B</YdCheckbox>
                  <YdCheckbox v-model="checkbox3">选项 C</YdCheckbox>
                  <YdCheckbox disabled>禁用选项</YdCheckbox>
                </div>
              </div>
            </div>
          </section>

          <!-- CheckboxGroup & RadioGroup -->
          <section id="checkboxgroup" class="section">
            <div class="section-header">
              <h3 class="section-title">CheckboxGroup & RadioGroup</h3>
              <p class="section-desc">复选框组与单选框组</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>CheckboxGroup 复选框组</h4>
                <span class="tag">multiple selection</span>
              </div>
              <div class="card-content">
                <YdCheckboxGroup v-model="checkboxGroupValue" :options="checkboxGroupOptions" />
                <div class="demo-row" style="margin-top: 12px">
                  <span class="selection-info">已选: {{ checkboxGroupValue.join(", ") }}</span>
                </div>
              </div>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>RadioGroup 单选框组</h4>
                <span class="tag">single selection</span>
              </div>
              <div class="card-content">
                <YdRadioGroup v-model="radioGroupValue" :options="radioGroupOptions" />
                <div class="demo-row" style="margin-top: 12px">
                  <span class="selection-info">已选: {{ radioGroupValue }}</span>
                </div>
              </div>
            </div>
          </section>

          <!-- Radio -->
          <section id="radio" class="section">
            <div class="section-header">
              <h3 class="section-title">Radio 单选框</h3>
              <p class="section-desc">单选组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>Radio 单选框</h4>
              </div>
              <div class="card-content">
                <div class="demo-row">
                  <YdRadio v-model="radioValue" value="a">选项 A</YdRadio>
                  <YdRadio v-model="radioValue" value="b">选项 B</YdRadio>
                  <YdRadio v-model="radioValue" value="c">选项 C</YdRadio>
                  <YdRadio disabled value="d">禁用选项</YdRadio>
                </div>
              </div>
            </div>
          </section>

          <!-- RadioGroup -->
          <section id="radiogroup" class="section">
            <div class="section-header">
              <h3 class="section-title">RadioGroup 单选框组</h3>
              <p class="section-desc">单选框组组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>单选框组</h4>
              </div>
              <div class="card-content">
                <YdRadioGroup v-model="radioGroupValue" :options="radioGroupOptions" />
              </div>
            </div>
          </section>

          <!-- Slider Component -->
          <section id="slider" class="section">
            <div class="section-header">
              <h3 class="section-title">Slider 滑块</h3>
              <p class="section-desc">滑动选择组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>滑块</h4>
              </div>
              <div class="card-content">
                <YdSlider v-model="sliderValue" :min="0" :max="100" />
              </div>
            </div>
          </section>

          <!-- Rate & Slider -->
          <section id="rate" class="section">
            <div class="section-header">
              <h3 class="section-title">Rate 评分 & Slider 滑块</h3>
              <p class="section-desc">评分与范围选择组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>Rate 评分</h4>
                <span class="tag">count / disabled / show-text</span>
              </div>
              <div class="card-content">
                <div class="demo-row demo-row--align-center">
                  <YdRate v-model="rateValue" />
                  <YdRate v-model="rateValue" disabled />
                  <YdRate v-model="rateValue" :count="10" />
                </div>
              </div>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>Slider 滑块</h4>
                <span class="tag">min / max / step / tooltip</span>
              </div>
              <div class="card-content">
                <YdSlider v-model="sliderValue" :min="0" :max="100" :step="5" />
              </div>
            </div>
          </section>

          <!-- ColorPicker Component -->
          <section id="colorpicker" class="section">
            <div class="section-header">
              <h3 class="section-title">ColorPicker 颜色选择器</h3>
              <p class="section-desc">颜色选择器，支持HSV调色、预设色板、透明度</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>基础颜色选择</h4>
                <span class="tag">default / alpha / show-hsv</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
                    <label class="demo-label">基础</label>
                    <YdColorPicker v-model="colorPickerValue" placeholder="选择颜色" />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">带透明度</label>
                    <YdColorPicker v-model="colorPickerAlpha" placeholder="选择颜色" show-alpha />
                  </div>
                </div>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>预设色板</h4>
                <span class="tag">predefined / size</span>
              </div>
              <div class="card-content">
                <YdColorPicker
                  v-model="colorPickerPreset"
                  placeholder="选择颜色"
                  :preset-colors="predefinedColors"
                  size="large"
                />
              </div>
            </div>
          </section>

          <!-- PinInput Component -->
          <section id="pininput" class="section">
            <div class="section-header">
              <h3 class="section-title">PinInput PIN 输入</h3>
              <p class="section-desc">验证码输入组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>PIN 输入</h4>
              </div>
              <div class="card-content">
                <YdPinInput v-model="pinInputValue" :length="4" />
              </div>
            </div>
          </section>

          <!-- DatePicker & TimePicker -->
          <section id="datepicker" class="section">
            <div class="section-header">
              <h3 class="section-title">DatePicker 日期 & TimePicker 时间</h3>
              <p class="section-desc">日期与时间选择组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>日期与时间</h4>
                <span class="tag">date / time</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
                    <label class="demo-label">日期选择</label>
                    <YdDatePicker v-model="datePickerValue" />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">时间选择</label>
                    <YdTimePicker v-model="timePickerValue" />
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- DatePicker Enhanced -->
          <section class="section">
            <div class="section-header">
              <h3 class="section-title">DatePicker 日期选择增强</h3>
              <p class="section-desc">支持月份/年份选择</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>日期类型</h4>
                <span class="tag">date / month / year</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
                    <label class="demo-label">日期选择</label>
                    <YdDatePicker v-model="datePickerValue" type="date" />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">月份选择</label>
                    <YdDatePicker v-model="monthPickerValue" type="month" />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">年份选择</label>
                    <YdDatePicker v-model="yearPickerValue" type="year" />
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- DateRangePicker -->
          <section id="daterangepicker" class="section">
            <div class="section-header">
              <h3 class="section-title">DateRangePicker 日期范围</h3>
              <p class="section-desc">日期范围筛选组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>基础日期范围</h4>
                <span class="tag">v-model / range</span>
              </div>
              <div class="card-content">
                <YdDateRangePicker v-model="dateRangeValue" />
                <div class="demo-row" style="margin-top: 12px">
                  <span class="selection-info"
                    >已选择: {{ dateRangeValue[0] || "未选择" }} ~
                    {{ dateRangeValue[1] || "未选择" }}</span
                  >
                </div>
              </div>
            </div>
          </section>

          <!-- TimePicker Component -->
          <section id="timepicker" class="section">
            <div class="section-header">
              <h3 class="section-title">TimePicker 时间选择</h3>
              <p class="section-desc">时间选择组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>时间选择</h4>
              </div>
              <div class="card-content">
                <YdTimePicker v-model="timePickerValue" />
              </div>
            </div>
          </section>

          <!-- Calendar Component -->
          <section id="calendar" class="section">
            <div class="section-header">
              <h3 class="section-title">Calendar 日历</h3>
              <p class="section-desc">日历组件，支持小日历和大日历两种模式</p>
            </div>

            <!-- 小日历: 基础用法 -->
            <div class="showcase-card">
              <div class="card-header">
                <h4>小日历 - 基础用法</h4>
              </div>
              <div class="card-content">
                <div style="width: 320px">
                  <YdCalendar v-model="calendarValue" />
                </div>
                <p class="demo-info">选中日期: {{ calendarValue || "未选择" }}</p>
              </div>
            </div>

            <!-- 小日历: 带事件标记 -->
            <div class="showcase-card">
              <div class="card-header">
                <h4>小日历 - 带事件标记</h4>
              </div>
              <div class="card-content">
                <div style="width: 320px">
                  <YdCalendar v-model="calendarValue" :events="calendarEvents" />
                </div>
                <p class="demo-hint">日期下方的小圆点表示该日有事件</p>
              </div>
            </div>

            <!-- 大日历: 基础用法 -->
            <div class="showcase-card">
              <div class="card-header">
                <h4>大日历 - 基础用法</h4>
              </div>
              <div class="card-content">
                <YdCalendar v-model="calendarValue" full-page />
              </div>
            </div>

            <!-- 大日历: 带待办事件 -->
            <div class="showcase-card">
              <div class="card-header">
                <h4>大日历 - 带待办事件</h4>
              </div>
              <div class="card-content">
                <YdCalendar
                  v-model="calendarValue"
                  full-page
                  :events="calendarEvents"
                  :max-events-per-day="3"
                  @event-click="handleCalendarEventClick"
                  @show-more="handleCalendarShowMore"
                />
              </div>
            </div>

            <!-- 大日历: 自定义插槽 -->
            <div class="showcase-card">
              <div class="card-header">
                <h4>大日历 - 自定义事件渲染</h4>
              </div>
              <div class="card-content">
                <YdCalendar
                  v-model="calendarValue"
                  full-page
                  :events="calendarEvents"
                  :max-events-per-day="2"
                >
                  <template #event="{ event }">
                    <div style="display: flex; align-items: center; gap: 4px; width: 100%">
                      <span v-if="event.completed" style="color: #10b981; font-size: 12px">✓</span>
                      <span
                        style="
                          flex: 1;
                          overflow: hidden;
                          text-overflow: ellipsis;
                          white-space: nowrap;
                        "
                      >
                        {{ event.title }}
                      </span>
                      <span v-if="event.startTime" style="font-size: 11px; opacity: 0.7">
                        {{ event.startTime }}
                      </span>
                    </div>
                  </template>
                </YdCalendar>
              </div>
            </div>
          </section>

          <!-- Upload Component -->
          <section id="upload" class="section">
            <div class="section-header">
              <h3 class="section-title">Upload 上传</h3>
              <p class="section-desc">文件上传组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>上传</h4>
              </div>
              <div class="card-content">
                <!-- ⚠️ 组件无 autoUpload prop：本组件恒走 beforeUpload → customRequest/mockUpload 路径 -->
                <YdUpload :mock-upload="true" @change="handleUploadChange" />
              </div>
            </div>
          </section>

          <!-- Upload -->
          <section class="section">
            <div class="section-header">
              <h3 class="section-title">Upload 上传增强</h3>
              <p class="section-desc">拖拽上传、多文件、大小限制</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>基础上传</h4>
                <span class="tag">multiple / max-size / drag</span>
              </div>
              <div class="card-content">
                <YdUpload
                  v-model:file-list="uploadFiles"
                  :mock-upload="true"
                  :multiple="true"
                  :max-size="5"
                  tip="支持拖拽上传，单个文件不超过 5MB"
                />
              </div>
            </div>
          </section>

          <!-- Transfer Component -->
          <section id="transfer" class="section">
            <div class="section-header">
              <h3 class="section-title">Transfer 穿梭框</h3>
              <p class="section-desc">双向选择组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>穿梭框</h4>
              </div>
              <div class="card-content">
                <YdTransfer v-model="transferValue" :data="transferData" />
              </div>
            </div>
          </section>

          <!-- Captcha Component -->
          <section id="captcha" class="section">
            <div class="section-header">
              <h3 class="section-title">Captcha 验证码</h3>
              <p class="section-desc">验证码组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>验证码</h4>
              </div>
              <div class="card-content">
                <YdCaptcha @change="handleCaptchaChange" />
              </div>
            </div>
          </section>

          <!-- FilterCriteria Component -->
          <section id="filtercriteria" class="section">
            <div class="section-header">
              <h3 class="section-title">FilterCriteria 筛选条件</h3>
              <p class="section-desc">筛选条件组件，支持输入框、下拉选择、日期范围等多种筛选类型</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>基础筛选</h4>
                <span class="tag">input / select / checkbox / radio / date / daterange</span>
              </div>
              <div class="card-content">
                <YdFilterCriteria
                  v-model="filterValues"
                  :filters="filterConfig"
                  @query="handleFilterQuery"
                  @reset="handleFilterReset"
                />
              </div>
            </div>
          </section>

          <!-- Avatar Component -->
          <section id="avatar" class="section">
            <div class="section-header">
              <h3 class="section-title">Avatar 头像</h3>
              <p class="section-desc">用户头像或标识展示</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>尺寸与形状</h4>
                <span class="tag">xs / sm / md / lg / xl · circle / square</span>
              </div>
              <div class="card-content">
                <div class="demo-row demo-row--align-center">
                  <YdAvatar size="mini" text="U" />
                  <YdAvatar size="small" text="Us" />
                  <YdAvatar size="medium" text="User" />
                  <YdAvatar size="large" text="User" />
                  <YdAvatar size="large" text="User" />
                </div>
                <div class="demo-row demo-row--align-center" style="margin-top: 16px">
                  <YdAvatar shape="square" text="Sq" color="primary" />
                  <YdAvatar color="primary" text="P" />
                  <YdAvatar
                    src="https://api.dicebear.com/7.x/avataaars/svg?seed=Felix"
                    alt="avatar"
                  />
                </div>
              </div>
            </div>
          </section>

          <!-- Badge Component -->
          <section id="badge" class="section">
            <div class="section-header">
              <h3 class="section-title">Badge 徽标</h3>
              <p class="section-desc">数字徽标和状态指示器</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>数字徽标</h4>
                <span class="tag">number / dot / max</span>
              </div>
              <div class="card-content">
                <div class="demo-row demo-row--align-center">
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
          </section>

          <!-- Tag Component -->
          <section id="tag" class="section">
            <div class="section-header">
              <h3 class="section-title">Tag 标签</h3>
              <p class="section-desc">标记和分类的标签组件</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>变体 (Variant)</h4>
                <span class="tag">default / primary / success / warning / error / info</span>
              </div>
              <div class="card-content">
                <div class="demo-row">
                  <YdTag>Default</YdTag>
                  <YdTag variant="primary">Primary</YdTag>
                  <YdTag variant="success">Success</YdTag>
                  <YdTag variant="warning">Warning</YdTag>
                  <YdTag variant="error">Error</YdTag>
                  <YdTag variant="info">Info</YdTag>
                </div>
                <div class="demo-row">
                  <YdTag plain>Default</YdTag>
                  <YdTag variant="primary" plain>Primary</YdTag>
                  <YdTag variant="success" plain>Success</YdTag>
                  <YdTag variant="warning" plain>Warning</YdTag>
                  <YdTag variant="error" plain>Error</YdTag>
                </div>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>可关闭标签</h4>
                <span class="tag">closable</span>
              </div>
              <div class="card-content">
                <div class="demo-row">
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
          </section>

          <!-- Card Component -->
          <section id="card" class="section">
            <div class="section-header">
              <h3 class="section-title">Card 卡片</h3>
              <p class="section-desc">内容容器组件</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>基础卡片</h4>
                <span class="tag">bordered / shadow / hover</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <YdCard title="基础卡片" bordered>
                    <p class="card-demo-text">这是一个带有标题和边框的基础卡片组件。</p>
                  </YdCard>

                  <YdCard shadow="hover">
                    <p class="card-demo-text">鼠标悬停时显示阴影的卡片效果。</p>
                  </YdCard>

                  <YdCard title="带操作的卡片" bordered shadow="always">
                    <p class="card-demo-text">这是一个带有阴影和边框的卡片，包含底部操作区域。</p>
                    <template #footer>
                      <div class="card-footer-actions">
                        <YdButton size="small" variant="primary">确认</YdButton>
                        <YdButton size="small" plain>取消</YdButton>
                      </div>
                    </template>
                  </YdCard>
                </div>
              </div>
            </div>
          </section>

          <!-- Collapse Component -->
          <section id="collapse" class="section">
            <div class="section-header">
              <h3 class="section-title">Collapse 折叠面板</h3>
              <p class="section-desc">可折叠的内容区域</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>折叠面板</h4>
              </div>
              <div class="card-content">
                <YdCollapse :items="collapseItems" />
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>基础折叠</h4>
                <span class="tag">accordion / arrow</span>
              </div>
              <div class="card-content">
                <YdCollapse v-model="collapseActive" :items="collapseItems" />
              </div>
            </div>
          </section>

          <!-- Table Component -->
          <section id="table" class="section">
            <div class="section-header">
              <h3 class="section-title">Table 表格</h3>
              <p class="section-desc">数据表格，支持排序、分页、加载状态、骨架屏</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>基础表格</h4>
                <span class="tag">sort / pagination / loading</span>
              </div>
              <div class="card-content">
                <YdTable
                  :data="tableData"
                  :columns="tableColumns"
                  :pagination="true"
                  :stripe="true"
                />
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>骨架屏加载</h4>
                <span class="tag">skeleton / skeletonRows</span>
              </div>
              <div class="card-content">
                <YdTable :columns="tableColumns" skeleton :skeleton-rows="5" :stripe="true" />
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>虚拟滚动</h4>
                <span class="tag">virtualScroll / height / rowHeight</span>
              </div>
              <div class="card-content">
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

            <div class="showcase-card">
              <div class="card-header">
                <h4>边框表格</h4>
                <span class="tag">bordered / stripe / sort / pagination</span>
              </div>
              <div class="card-content">
                <YdTable
                  :data="tableData"
                  :columns="tableColumns"
                  :pagination="true"
                  :stripe="true"
                  :bordered="true"
                />
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>列头对齐</h4>
                <span class="tag">headerAlign / align</span>
              </div>
              <div class="card-content">
                <div
                  style="
                    display: flex;
                    gap: 8px;
                    margin-bottom: 8px;
                    align-items: center;
                    flex-wrap: wrap;
                  "
                >
                  <span style="font-size: 12px; color: #666; margin-right: 4px">表头对齐:</span>
                  <YdButton
                    size="small"
                    :variant="headerAlignMode === 'left' ? 'primary' : 'default'"
                    @click="headerAlignMode = 'left'"
                  >
                    左对齐
                  </YdButton>
                  <YdButton
                    size="small"
                    :variant="headerAlignMode === 'center' ? 'primary' : 'default'"
                    @click="headerAlignMode = 'center'"
                  >
                    居中对齐
                  </YdButton>
                  <YdButton
                    size="small"
                    :variant="headerAlignMode === 'right' ? 'primary' : 'default'"
                    @click="headerAlignMode = 'right'"
                  >
                    右对齐
                  </YdButton>
                  <span id="debug-mode" style="margin-left: 8px; font-size: 12px; color: #999">
                    headerAlign: <strong>{{ headerAlignMode }}</strong>
                  </span>
                </div>
                <div
                  style="
                    display: flex;
                    gap: 8px;
                    margin-bottom: 12px;
                    align-items: center;
                    flex-wrap: wrap;
                  "
                >
                  <span style="font-size: 12px; color: #666; margin-right: 4px">内容对齐:</span>
                  <YdButton
                    size="small"
                    :variant="contentAlignMode === 'left' ? 'primary' : 'default'"
                    @click="contentAlignMode = 'left'"
                  >
                    左对齐
                  </YdButton>
                  <YdButton
                    size="small"
                    :variant="contentAlignMode === 'center' ? 'primary' : 'default'"
                    @click="contentAlignMode = 'center'"
                  >
                    居中对齐
                  </YdButton>
                  <YdButton
                    size="small"
                    :variant="contentAlignMode === 'right' ? 'primary' : 'default'"
                    @click="contentAlignMode = 'right'"
                  >
                    右对齐
                  </YdButton>
                  <YdButton
                    size="small"
                    :variant="contentAlignMode === '' ? 'primary' : 'default'"
                    @click="contentAlignMode = ''"
                  >
                    默认
                  </YdButton>
                  <span style="margin-left: 8px; font-size: 12px; color: #999">
                    align: <strong>{{ contentAlignMode || "默认(年龄列固定右对齐)" }}</strong>
                  </span>
                </div>
                <YdTable
                  :data="headerAlignData"
                  :columns="headerAlignColumns"
                  :bordered="true"
                  :stripe="true"
                  :pagination="false"
                />
                <pre
                  id="debug-columns"
                  style="
                    margin-top: 8px;
                    font-size: 11px;
                    color: #666;
                    background: #f5f5f5;
                    padding: 8px;
                    border-radius: 4px;
                    white-space: pre-wrap;
                  "
                  >{{
                    JSON.stringify(
                      headerAlignColumns.map((c) => ({
                        title: c.title,
                        headerAlign: c.headerAlign,
                        align: c.align,
                      })),
                      null,
                      2,
                    )
                  }}</pre>
              </div>
            </div>

            <div id="tableedit" class="showcase-card">
              <div class="card-header">
                <h4>单元格编辑</h4>
                <span class="tag">editable / editConfig / trigger</span>
              </div>
              <div class="card-content">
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

            <div id="tableaction" class="showcase-card">
              <div class="card-header">
                <h4>操作列渲染</h4>
                <span class="tag">slots / #default / buttons</span>
              </div>
              <div class="card-content">
                <YdTable
                  :data="tableActionData"
                  :columns="tableActionColumns"
                  :bordered="true"
                  :stripe="true"
                  :pagination="false"
                >
                  <template #action="{ row }">
                    <div style="display: flex; gap: 8px; justify-content: center">
                      <YdButton
                        size="small"
                        variant="primary"
                        @click="handleTableAction('查看', row)"
                      >
                        查看
                      </YdButton>
                      <YdButton
                        size="small"
                        variant="warning"
                        @click="handleTableAction('编辑', row)"
                      >
                        编辑
                      </YdButton>
                      <YdButton
                        size="small"
                        variant="error"
                        @click="handleTableAction('删除', row)"
                      >
                        删除
                      </YdButton>
                    </div>
                  </template>
                </YdTable>
              </div>
            </div>

            <div id="tablefixedaction" class="showcase-card">
              <div class="card-header">
                <h4>操作列固定</h4>
                <span class="tag">fixed: right / sticky</span>
              </div>
              <div class="card-content">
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
                      <YdButton
                        size="small"
                        variant="primary"
                        @click="handleTableAction('查看', row)"
                      >
                        查看
                      </YdButton>
                      <YdButton
                        size="small"
                        variant="warning"
                        @click="handleTableAction('编辑', row)"
                      >
                        编辑
                      </YdButton>
                      <YdButton
                        size="small"
                        variant="error"
                        @click="handleTableAction('删除', row)"
                      >
                        删除
                      </YdButton>
                    </div>
                  </template>
                </YdTable>
              </div>
            </div>

            <div id="tableautocolumns" class="showcase-card">
              <div class="card-header">
                <h4>自动列居中</h4>
                <span class="tag">seqColumn / checkboxColumn / radioColumn / expandable</span>
              </div>
              <div class="card-content">
                <div
                  style="
                    display: flex;
                    gap: 8px;
                    margin-bottom: 12px;
                    align-items: center;
                    flex-wrap: wrap;
                  "
                >
                  <span style="font-size: 12px; color: #666; margin-right: 4px">模式:</span>
                  <YdButton
                    size="small"
                    :variant="autoColumnsMode === 'normal' ? 'primary' : 'default'"
                    @click="autoColumnsMode = 'normal'"
                  >
                    普通模式
                  </YdButton>
                  <YdButton
                    size="small"
                    :variant="autoColumnsMode === 'virtual' ? 'primary' : 'default'"
                    @click="autoColumnsMode = 'virtual'"
                  >
                    虚拟滚动
                  </YdButton>
                  <YdButton
                    size="small"
                    :variant="autoColumnsMode === 'radio' ? 'primary' : 'default'"
                    @click="autoColumnsMode = 'radio'"
                  >
                    单选模式
                  </YdButton>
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

            <div id="tableevents" class="showcase-card">
              <div class="card-header">
                <h4>Table 事件示例</h4>
                <span class="tag">cell-focus / cell-validate / import / proxy-data-load</span>
              </div>
              <div class="card-content">
                <TableEventsDemo />
              </div>
            </div>

            <div id="tableresize" class="showcase-card">
              <div class="card-header">
                <h4>列宽拖拽调整</h4>
                <span class="tag">resizable / minWidth / maxWidth / column-resize</span>
              </div>
              <div class="card-content">
                <TableResizeDemo />
              </div>
            </div>
          </section>

          <!-- Table Enhanced -->
          <section class="section">
            <div class="section-header">
              <h3 class="section-title">Table 表格增强</h3>
              <p class="section-desc">支持固定列、行展开、固定表头</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>基础表格 + 固定列</h4>
                <span class="tag">fixed / expandable</span>
              </div>
              <div class="card-content">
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
                    <div style="padding: 12px">
                      <strong>详情:</strong> {{ JSON.stringify(row) }}
                    </div>
                  </template>
                </YdTable>
              </div>
            </div>
          </section>

          <!-- Table Virtual Scroll -->
          <section class="section">
            <div class="section-header">
              <h3 class="section-title">Table 虚拟滚动</h3>
              <p class="section-desc">大数据量性能优化</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>虚拟滚动表格</h4>
                <span class="tag">virtual-scroll / sticky-header</span>
              </div>
              <div class="card-content">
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
          </section>

          <!-- Tree Component -->
          <section id="tree" class="section">
            <div class="section-header">
              <h3 class="section-title">Tree 树形控件</h3>
              <p class="section-desc">支持层级缩进、前后图标/文字、右键菜单</p>
            </div>

            <!-- Basic Tree with Indent -->
            <div class="showcase-card">
              <div class="card-header">
                <h4>基础树形 + 层级缩进</h4>
                <span class="tag">indent / expand / collapse</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
                    <label class="demo-label">默认缩进 (16px)</label>
                    <YdTree :data="treeBasicNodes" :indent="16" />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">大缩进 (32px)</label>
                    <YdTree :data="treeBasicNodes" :indent="32" />
                  </div>
                </div>
              </div>
            </div>

            <!-- Tree with Prefix/Suffix Icons & Text -->
            <div class="showcase-card">
              <div class="card-header">
                <h4>节点前后图标/文字</h4>
                <span class="tag">prefixIcon / suffixIcon / prefixText / suffixText</span>
              </div>
              <div class="card-content">
                <YdTree :data="treeIconNodes" :indent="20" />
              </div>
            </div>

            <!-- Tree with Context Menu -->
            <div class="showcase-card">
              <div class="card-header">
                <h4>右键菜单</h4>
                <span class="tag">contextMenuItems / @node-contextmenu</span>
              </div>
              <div class="card-content">
                <YdTree
                  :data="treeMenuNodes"
                  :indent="20"
                  :context-menu-items="treeContextMenuItems"
                  @node-contextmenu="handleTreeContextmenu"
                />
                <div class="demo-info" v-if="lastContextMenuNode">
                  <p>
                    最近右键点击节点: {{ lastContextMenuNode.title }} (key:
                    {{ lastContextMenuNode.key }})
                  </p>
                </div>
              </div>
            </div>

            <!-- Tree with Custom Slots -->
            <div class="showcase-card">
              <div class="card-header">
                <h4>自定义插槽</h4>
                <span class="tag">#prefix / #suffix / #default</span>
              </div>
              <div class="card-content">
                <YdTree :data="treeSlotNodes" :indent="20">
                  <template #prefix="{ level }">
                    <span v-if="level === 0" style="color: var(--yd-color-primary-500)">📁</span>
                    <span v-else-if="level === 1" style="color: var(--yd-color-warning-500)"
                      >📂</span
                    >
                    <span v-else style="color: var(--yd-color-success-500)">📄</span>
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

            <!-- Tree with Checkbox -->
            <div class="showcase-card">
              <div class="card-header">
                <h4>带复选框的树</h4>
                <span class="tag">showCheckbox / prefixIcon / suffixText</span>
              </div>
              <div class="card-content">
                <YdTree
                  :data="treeCheckboxNodes"
                  :check-config="{ showCheckbox: true }"
                  :indent="20"
                />
              </div>
            </div>
          </section>

          <!-- Tree -->
          <section class="section">
            <div class="section-header">
              <h3 class="section-title">Tree 树形控件（虚拟滚动）</h3>
              <p class="section-desc">树形结构展示，支持虚拟滚动</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>基础树</h4>
                <span class="tag">checkbox / drag / load</span>
              </div>
              <div class="card-content">
                <YdTree :data="treeNodes" />
              </div>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>虚拟滚动</h4>
                <span class="tag">virtualScroll / height / rowHeight</span>
              </div>
              <div class="card-content">
                <YdTree
                  :data="largeTreeNodes"
                  :virtual-config="{ enabled: true, height: 300, rowHeight: 32 }"
                />
              </div>
            </div>
          </section>

          <!-- Tree Enhanced -->
          <section class="section">
            <div class="section-header">
              <h3 class="section-title">Tree 树形控件增强</h3>
              <p class="section-desc">支持复选框、懒加载</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>增强树形</h4>
                <span class="tag">checkbox / load</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
                    <label class="demo-label">复选框模式</label>
                    <YdTree :data="treeNodes" :check-config="{ showCheckbox: true }" />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">懒加载模式</label>
                    <YdTree :data="treeLazyNodes" :load-config="{ loadMethod: treeLoadFunction }" />
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- List & Empty -->
          <section id="list" class="section">
            <div class="section-header">
              <h3 class="section-title">List 列表 & Empty 空状态</h3>
              <p class="section-desc">列表与空状态展示</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>List 列表</h4>
                <span class="tag">bordered / split</span>
              </div>
              <div class="card-content">
                <YdList :data-source="listData" :bordered="true" header="列表标题" />
              </div>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>Empty 空状态</h4>
                <span class="tag">description / custom image</span>
              </div>
              <div class="card-content">
                <YdEmpty description="暂无数据" />
              </div>
            </div>
          </section>

          <!-- Empty Component -->
          <section id="empty" class="section">
            <div class="section-header">
              <h3 class="section-title">Empty 空状态</h3>
              <p class="section-desc">空数据占位图</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>空状态</h4>
              </div>
              <div class="card-content">
                <YdEmpty description="暂无数据" />
              </div>
            </div>
          </section>

          <!-- Image -->
          <section id="image" class="section">
            <div class="section-header">
              <h3 class="section-title">Image 图片</h3>
              <p class="section-desc">图片展示组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>基础图片</h4>
                <span class="tag">width / height / rounded</span>
              </div>
              <div class="card-content">
                <div class="demo-row">
                  <YdImage
                    src="https://api.dicebear.com/7.x/avataaars/svg?seed=Felix"
                    width="100"
                    height="100"
                    rounded
                  />
                  <YdImage
                    src="https://api.dicebear.com/7.x/avataaars/svg?seed=Aneka"
                    width="100"
                    height="100"
                    rounded
                  />
                </div>
              </div>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>懒加载</h4>
                <span class="tag">loading: 启用原生懒加载</span>
              </div>
              <div class="card-content">
                <div class="demo-row">
                  <YdImage
                    src="https://api.dicebear.com/7.x/avataaars/svg?seed=Lazy1"
                    width="80"
                    height="80"
                    rounded
                    :loading="true"
                  />
                  <YdImage
                    src="https://api.dicebear.com/7.x/avataaars/svg?seed=Lazy2"
                    width="80"
                    height="80"
                    rounded
                    :loading="true"
                  />
                  <YdImage
                    src="https://api.dicebear.com/7.x/avataaars/svg?seed=Lazy3"
                    width="80"
                    height="80"
                    rounded
                    :loading="false"
                  />
                </div>
                <p class="demo-hint">
                  使用 :loading="true" 启用原生浏览器懒加载（滚动到视口时加载）
                </p>
              </div>
            </div>
          </section>

          <!-- ImagePreviewGroup -->
          <section id="imagepreviewgroup" class="section">
            <div class="section-header">
              <h3 class="section-title">ImagePreviewGroup 图片预览组</h3>
              <p class="section-desc">图片预览组组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>图片预览组</h4>
              </div>
              <div class="card-content">
                <YdImagePreviewGroup :images="imagePreviewUrls"
                  ><YdImage
                    v-for="url in imagePreviewUrls"
                    :key="url"
                    :src="url"
                    width="80"
                    height="80"
                    rounded
                    preview
                /></YdImagePreviewGroup>
              </div>
            </div>
          </section>

          <!-- Watermark -->
          <section id="watermark" class="section">
            <div class="section-header">
              <h3 class="section-title">Watermark 水印</h3>
              <p class="section-desc">页面水印组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>水印</h4>
              </div>
              <div class="card-content">
                <YdWatermark content="演示水印" :fontSize="16" fontColor="rgba(0,0,0,0.06)"
                  ><div
                    style="
                      height: 60px;
                      display: flex;
                      align-items: center;
                      justify-content: center;
                      border: 1px dashed #d9d9d9;
                      border-radius: 4px;
                      color: #999;
                      font-size: 13px;
                    "
                  >
                    带水印的内容区域
                  </div></YdWatermark
                >
              </div>
            </div>
          </section>

          <!-- Progress Component -->
          <section id="progress" class="section">
            <div class="section-header">
              <h3 class="section-title">Progress 进度条</h3>
              <p class="section-desc">线性与环形进度条</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>线性进度条</h4>
                <span class="tag">line / status / size</span>
              </div>
              <div class="card-content">
                <div style="display: flex; flex-direction: column; gap: 16px">
                  <YdProgress :percent="30" />
                  <YdProgress :percent="60" status="success" />
                  <YdProgress :percent="80" status="exception" />
                  <YdProgress :percent="45" size="small" />
                  <YdProgress :percent="70" size="large" />
                </div>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>环形进度条</h4>
                <span class="tag">circle / dashboard</span>
              </div>
              <div class="card-content">
                <div class="demo-row demo-row--align-center">
                  <YdProgress :percent="30" type="circle" />
                  <YdProgress :percent="60" type="circle" status="success" />
                  <YdProgress :percent="80" type="circle" status="exception" />
                  <YdProgress :percent="75" type="dashboard" />
                </div>
              </div>
            </div>
          </section>

          <!-- Statistic Component -->
          <section id="statistic" class="section">
            <div class="section-header">
              <h3 class="section-title">Statistic 统计数值</h3>
              <p class="section-desc">统计数据展示</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>基础统计</h4>
                <span class="tag">prefix / suffix / precision</span>
              </div>
              <div class="card-content">
                <div class="demo-row">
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
          </section>

          <!-- Timeline -->
          <section id="timeline" class="section">
            <div class="section-header">
              <h3 class="section-title">Timeline 时间线</h3>
              <p class="section-desc">时间线展示</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>基础时间线</h4>
                <span class="tag">items / color</span>
              </div>
              <div class="card-content">
                <YdTimeline :items="timelineItems" />
              </div>
            </div>
          </section>

          <!-- FlowChart -->
          <section id="flowchart" class="section">
            <div class="section-header">
              <h3 class="section-title">FlowChart 流程图</h3>
              <p class="section-desc">流程图组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>流程图</h4>
              </div>
              <div class="card-content">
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
          </section>

          <!-- FlowChart 自由变换（非 autoFit）：R9 坐标空间一致性人工验收区 -->
          <section id="flowchart-free-transform" class="section">
            <div class="section-header">
              <h3 class="section-title">FlowChart 自由缩放画布</h3>
              <p class="section-desc">
                关闭
                <code>autoFit</code>后滚轮缩放、拖拽平移，节点拖拽 / 框选 / 内联编辑 /
                端点重连必须仍落在指针位置，交叉连线显示 <code>jumpover</code> 跳线弧
              </p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>自由缩放 + 跳线</h4>
              </div>
              <div class="card-content">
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
          </section>

          <!-- Approval Flow -->
          <section id="approval-flow" class="section">
            <div class="section-header">
              <h3 class="section-title">FlowChart 审批流预设</h3>
              <p class="section-desc">
                审批流语义节点 + 结构校验 + 审批人选项源下拉 + 运行态渲染（R5 预设层）
              </p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>审批流编辑器</h4>
              </div>
              <div class="card-content">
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
            <div class="showcase-card">
              <div class="card-header">
                <h4>运行态渲染</h4>
                <YdButton size="small" @click="approvalRuntimeOn = !approvalRuntimeOn">
                  {{ approvalRuntimeOn ? "切回编辑态" : "应用实例状态" }}
                </YdButton>
              </div>
              <div class="card-content">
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
          </section>

          <!-- ChartLine -->
          <section id="chart-line" class="section">
            <div class="section-header">
              <h3 class="section-title">ChartLine 折线图</h3>
              <p class="section-desc">纯 SVG 折线图组件，支持平滑曲线、多系列、面积填充</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>基础折线图</h4>
              </div>
              <div class="card-content" style="min-height: 300px; overflow: hidden">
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
          </section>

          <!-- ChartBar -->
          <section id="chart-bar" class="section">
            <div class="section-header">
              <h3 class="section-title">ChartBar 柱状图</h3>
              <p class="section-desc">纯 SVG 柱状图组件，支持多系列分组</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>基础柱状图</h4>
              </div>
              <div class="card-content" style="min-height: 300px; overflow: hidden">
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
          </section>

          <!-- ChartPie -->
          <section id="chart-pie" class="section">
            <div class="section-header">
              <h3 class="section-title">ChartPie 饼图</h3>
              <p class="section-desc">纯 SVG 饼图组件，支持标签显示</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>基础饼图</h4>
              </div>
              <div class="card-content" style="min-height: 300px; overflow: hidden">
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
          </section>

          <!-- ChartDonut -->
          <section id="chart-donut" class="section">
            <div class="section-header">
              <h3 class="section-title">ChartDonut 环形图</h3>
              <p class="section-desc">纯 SVG 环形图组件，支持中心文本插槽</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>基础环形图</h4>
              </div>
              <div class="card-content" style="min-height: 300px; overflow: hidden">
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
          </section>

          <!-- ChartHeatmap -->
          <section id="chart-heatmap" class="section">
            <div class="section-header">
              <h3 class="section-title">ChartHeatmap 热力图</h3>
              <p class="section-desc">纯 SVG 热力图组件，支持行列标签</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>基础热力图</h4>
              </div>
              <div class="card-content" style="min-height: 300px; overflow: hidden">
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
          </section>

          <!-- ChartFunnel -->
          <section id="chart-funnel" class="section">
            <div class="section-header">
              <h3 class="section-title">ChartFunnel 漏斗图</h3>
              <p class="section-desc">纯 SVG 漏斗图组件，用于转化率分析</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>基础漏斗图</h4>
              </div>
              <div class="card-content" style="min-height: 300px; overflow: hidden">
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
          </section>

          <!-- ChartTree -->
          <section id="chart-tree" class="section">
            <div class="section-header">
              <h3 class="section-title">ChartTree 树图</h3>
              <p class="section-desc">纯 SVG 矩形式树图组件，展示层级数据</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>基础树图</h4>
              </div>
              <div class="card-content" style="min-height: 300px; overflow: hidden">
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
          </section>

          <!-- KnowledgeGraph -->
          <section id="knowledgegraph" class="section">
            <div class="section-header">
              <h3 class="section-title">KnowledgeGraph 知识图谱</h3>
              <p class="section-desc">
                力导向布局 + 拖拽圈选多选 + 路径高亮，支持搜索、详情面板、小地图与节点展开
              </p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>基础知识图谱</h4>
                <span class="tag">force / minimap / detail / expand</span>
              </div>
              <div class="card-content">
                <KnowledgeGraphDemo />
              </div>
            </div>
          </section>

          <!-- Menu Component -->
          <section id="menu" class="section">
            <div class="section-header">
              <h3 class="section-title">Menu 导航菜单</h3>
              <p class="section-desc">垂直与水平导航、瀑布流弹窗、主题配置</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>基础菜单</h4>
                <span class="tag">vertical / horizontal</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
                    <label class="demo-label">垂直菜单（内联展开）</label>
                    <YdMenu v-model="menuActive" :items="menuItems" mode="vertical" />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">垂直菜单（瀑布流弹窗）</label>
                    <YdMenu
                      v-model="menuActive"
                      :items="menuItemsWithSub"
                      mode="vertical"
                      :waterfall="true"
                    />
                  </div>
                  <div class="demo-grid-item" style="grid-column: 1 / -1">
                    <label class="demo-label">水平菜单（含多级瀑布流）</label>
                    <YdMenu v-model="menuActive" :items="menuItemsWithSub" mode="horizontal" />
                  </div>
                </div>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>瀑布流弹窗对齐模式（垂直菜单）</h4>
                <span class="tag">popup-align: trigger / container</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
                    <label class="demo-label">Trigger 模式（对齐子菜单项，右侧弹出）</label>
                    <YdMenu
                      v-model="menuActive"
                      :items="menuItemsWithSub"
                      mode="vertical"
                      :waterfall="true"
                      popup-align="trigger"
                    />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">Container 模式（与整个菜单容器等高，右侧展开）</label>
                    <div style="display: flex; gap: 0">
                      <YdMenu
                        v-model="menuActive2"
                        :items="menuItemsWithSub"
                        mode="vertical"
                        :waterfall="true"
                        popup-align="container"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>瀑布流弹窗主题</h4>
                <span class="tag">dropdown-theme: default / glass / dark</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
                    <label class="demo-label">Default 主题</label>
                    <YdMenu
                      v-model="menuActive"
                      :items="menuItemsWithSub"
                      mode="vertical"
                      :waterfall="true"
                      popup-align="container"
                      dropdown-theme="default"
                    />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">Glass 主题（毛玻璃）</label>
                    <YdMenu
                      v-model="menuActive"
                      :items="menuItemsWithSub"
                      mode="vertical"
                      :waterfall="true"
                      popup-align="container"
                      dropdown-theme="glass"
                    />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">Dark 主题</label>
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
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>瀑布流网格布局风格</h4>
                <span class="tag">layout: auto (新) / classic (旧)</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
                    <label class="demo-label">Auto 风格（自动列数，自适应）</label>
                    <YdMenu
                      v-model="menuActive"
                      :items="menuItemsWithSub"
                      mode="vertical"
                      :waterfall="true"
                      popup-align="container"
                      layout="auto"
                    />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">Classic 风格（固定4列）</label>
                    <YdMenu
                      v-model="menuActive"
                      :items="menuItemsWithSub"
                      mode="vertical"
                      :waterfall="true"
                      popup-align="container"
                      layout="classic"
                    />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">Masonry 风格（最短列智能分配，列间等高）</label>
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
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>徽章提示效果</h4>
                <span class="tag">badge / badgeType</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
                    <label class="demo-label">带徽章的菜单项</label>
                    <YdMenu
                      v-model="menuActiveBadge"
                      :items="menuItemsWithBadge"
                      mode="vertical"
                      :waterfall="true"
                      popup-align="container"
                    />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">暗色主题 + 徽章</label>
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
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>经典样式瀑布流</h4>
                <span class="tag">imageStyle: category (紧凑卡片)</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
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
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>瀑布流内容自适应高度</h4>
                <span class="tag">card 高度随内容变化(多列瀑布流)</span>
              </div>
              <div class="card-content">
                <p
                  style="
                    margin-bottom: 12px;
                    color: var(--yd-color-text-secondary, #666);
                    font-size: 13px;
                  "
                >
                  每组卡片高度随子项数量自适应，内容少的卡片更短，下方自然上移填补空隙
                </p>
                <div style="display: flex; flex-direction: column; gap: 24px">
                  <div>
                    <label class="demo-label" style="margin-bottom: 8px; display: block"
                      >category 紧凑风格</label
                    >
                    <YdMenu
                      v-model="menuActiveImage"
                      :items="menuItemsWithVariedContent"
                      mode="vertical"
                      :waterfall="true"
                      popup-align="container"
                      image-style="category"
                    />
                  </div>
                  <div>
                    <label class="demo-label" style="margin-bottom: 8px; display: block"
                      >elegant 优雅风格</label
                    >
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
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>优雅样式瀑布流</h4>
                <span class="tag">imageStyle: elegant</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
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
            </div>
          </section>

          <!-- Tabs Component -->
          <section id="tabs" class="section">
            <div class="section-header">
              <h3 class="section-title">Tabs 标签页</h3>
              <p class="section-desc">
                标签页切换 - line / card / segment / border-card / chrome / rounded / minimal /
                envelope / glass
              </p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>line (默认)</h4>
                <span class="tag">underline indicator</span>
              </div>
              <div class="card-content">
                <YdTabs v-model="activeTab" :items="tabItems" type="line">
                  <div class="tab-content">
                    <p>当前标签页: {{ activeTab }}</p>
                  </div>
                </YdTabs>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>card</h4>
                <span class="tag">tabs with background</span>
              </div>
              <div class="card-content">
                <YdTabs v-model="activeTab2" :items="tabItems" type="card">
                  <div class="tab-content">
                    <p>当前标签页: {{ activeTab2 }}</p>
                  </div>
                </YdTabs>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>segment</h4>
                <span class="tag">pill buttons style</span>
              </div>
              <div class="card-content">
                <YdTabs v-model="activeTab3" :items="tabItems" type="segment">
                  <div class="tab-content">
                    <p>当前标签页: {{ activeTab3 }}</p>
                  </div>
                </YdTabs>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>border-card</h4>
                <span class="tag">bordered container</span>
              </div>
              <div class="card-content">
                <YdTabs v-model="activeTab4" :items="longTabItems" type="border-card">
                  <div class="tab-content">
                    <p>当前标签页: {{ activeTab4 }}</p>
                  </div>
                </YdTabs>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>chrome</h4>
                <span class="tag">browser tab style</span>
              </div>
              <div class="card-content">
                <YdTabs v-model="activeTab5" :items="tabItemsWithIcon" type="chrome">
                  <div class="tab-content">
                    <p>当前标签页: {{ activeTab5 }}</p>
                  </div>
                </YdTabs>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>rounded</h4>
                <span class="tag">fully rounded pills</span>
              </div>
              <div class="card-content">
                <YdTabs v-model="activeTab6" :items="tabItems" type="rounded">
                  <div class="tab-content">
                    <p>当前标签页: {{ activeTab6 }}</p>
                  </div>
                </YdTabs>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>minimal</h4>
                <span class="tag">text only with animated line</span>
              </div>
              <div class="card-content">
                <YdTabs v-model="activeTab7" :items="tabItems" type="minimal">
                  <div class="tab-content">
                    <p>当前标签页: {{ activeTab7 }}</p>
                  </div>
                </YdTabs>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>envelope</h4>
                <span class="tag">folder style</span>
              </div>
              <div class="card-content">
                <YdTabs v-model="activeTab8" :items="tabItems" type="envelope">
                  <div class="tab-content">
                    <p>当前标签页: {{ activeTab8 }}</p>
                  </div>
                </YdTabs>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>glass</h4>
                <span class="tag">backdrop blur</span>
              </div>
              <div class="card-content">
                <YdTabs v-model="activeTab9" :items="tabItems" type="glass">
                  <div class="tab-content">
                    <p>当前标签页: {{ activeTab9 }}</p>
                  </div>
                </YdTabs>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>editable（可关闭 · 折叠 ×）</h4>
                <span class="tag">hover 平滑展开关闭图标</span>
              </div>
              <div class="card-content">
                <YdTabs
                  v-model="editableActiveTab"
                  v-model:model-tabs="editableTabList"
                  type="line"
                >
                  <div class="tab-content">
                    <p>
                      当前标签页: {{ editableActiveTab }} · 鼠标悬停标签右侧，× 平滑展开；点击 ×
                      关闭该标签；「首页」固定不可关闭。
                    </p>
                  </div>
                </YdTabs>
              </div>
            </div>
          </section>

          <!-- Steps Component -->
          <section id="steps" class="section">
            <div class="section-header">
              <h3 class="section-title">Steps 步骤条</h3>
              <p class="section-desc">步骤进度指示器</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>基础步骤条</h4>
                <span class="tag">items / current</span>
              </div>
              <div class="card-content">
                <YdSteps :items="stepsItems" :current="stepsCurrent" />
                <div class="demo-row" style="margin-top: 12px">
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
            </div>
          </section>

          <!-- Stepper Component -->
          <section id="stepper" class="section">
            <div class="section-header">
              <h3 class="section-title">Stepper 步骤器</h3>
              <p class="section-desc">可交互的步骤组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>基础步骤器</h4>
                <span class="tag">items / current / clickable</span>
              </div>
              <div class="card-content">
                <YdStepper :items="stepperItems" :current="stepperCurrent" :clickable="true" />
                <div class="demo-row" style="margin-top: 12px">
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
          </section>

          <!-- Breadcrumb Component -->
          <section id="breadcrumb" class="section">
            <div class="section-header">
              <h3 class="section-title">Breadcrumb 面包屑</h3>
              <p class="section-desc">导航路径展示</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>基础面包屑</h4>
                <span class="tag">items / to</span>
              </div>
              <div class="card-content">
                <YdBreadcrumb :items="breadcrumbItems" />
              </div>
            </div>
          </section>

          <!-- Pagination -->
          <section id="pagination" class="section">
            <div class="section-header">
              <h3 class="section-title">Pagination 分页</h3>
              <p class="section-desc">分页导航组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>基础分页</h4>
                <span class="tag">size-changer / jumper / total</span>
              </div>
              <div class="card-content">
                <YdPagination
                  v-model:current-page="paginationCurrent"
                  v-model:page-size="paginationSize"
                  :total="100"
                  :show-size-changer="true"
                  :show-quick-jumper="true"
                  :show-total="true"
                />
              </div>
            </div>
          </section>

          <!-- Anchor -->
          <section id="anchor" class="section">
            <div class="section-header">
              <h3 class="section-title">Anchor 锚点</h3>
              <p class="section-desc">页面锚点导航</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>基础锚点</h4>
                <span class="tag">items / href / children</span>
              </div>
              <div class="card-content">
                <YdAnchor :items="anchorItems" />
              </div>
            </div>
          </section>

          <!-- Dropdown & Steps -->
          <section id="dropdown" class="section">
            <div class="section-header">
              <h3 class="section-title">Dropdown 下拉菜单 & Steps 步骤条</h3>
              <p class="section-desc">下拉导航与步骤指引</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>下拉菜单</h4>
                <span class="tag">items / select</span>
              </div>
              <div class="card-content">
                <div class="demo-row demo-row--align-center">
                  <YdDropdown :items="dropdownItems" @select="handleDropdownSelect">
                    <YdButton>下拉菜单 ▾</YdButton>
                  </YdDropdown>
                </div>
              </div>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>步骤条</h4>
                <span class="tag">current / status</span>
              </div>
              <div class="card-content">
                <YdSteps :items="stepsItems" :current="1" />
              </div>
            </div>
          </section>

          <!-- BackTop -->
          <section id="backtop" class="section">
            <div class="section-header">
              <h3 class="section-title">BackTop 返回顶部</h3>
              <p class="section-desc">页面滚动超过阈值后显示返回顶部按钮</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>返回顶部</h4>
                <span class="tag">height 400 / bottom 30 / right 30</span>
              </div>
              <div class="card-content">
                <p class="card-demo-text">
                  向下滚动页面，右下角将出现返回顶部按钮，点击后平滑回到顶部。
                </p>
              </div>
            </div>

            <YdBackTop />
          </section>

          <!-- Tooltip Component -->
          <section id="tooltip" class="section">
            <div class="section-header">
              <h3 class="section-title">Tooltip 文字提示</h3>
              <p class="section-desc">悬浮提示气泡</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>四个方向</h4>
                <span class="tag">top / bottom / left / right</span>
              </div>
              <div class="card-content">
                <div class="demo-row demo-row--align-center">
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
            </div>
          </section>

          <!-- Popconfirm & Result -->
          <section id="popconfirm" class="section">
            <div class="section-header">
              <h3 class="section-title">Popconfirm 气泡确认 & Result 结果页</h3>
              <p class="section-desc">确认与结果展示</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>气泡确认</h4>
                <span class="tag">title / confirm / cancel</span>
              </div>
              <div class="card-content">
                <div class="demo-row demo-row--align-center">
                  <YdPopconfirm title="确认删除吗？" @confirm="Notification.success('已删除')">
                    <YdButton variant="error" size="small">删除</YdButton>
                  </YdPopconfirm>
                  <YdPopconfirm title="确认提交吗？" @confirm="Notification.success('已提交')">
                    <YdButton variant="primary" size="small">提交</YdButton>
                  </YdPopconfirm>
                </div>
              </div>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>结果页</h4>
                <span class="tag">success / error / warning / info</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <YdResult status="success" title="操作成功" sub-title="请查看结果" />
                  <YdResult status="error" title="操作失败" sub-title="请检查后重试" />
                </div>
              </div>
            </div>
          </section>

          <!-- Popover Component -->
          <section id="popover" class="section">
            <div class="section-header">
              <h3 class="section-title">Popover 气泡卡片</h3>
              <p class="section-desc">点击后弹出气泡卡片</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>气泡卡片</h4>
                <span class="tag">hover / click / trigger</span>
              </div>
              <div class="card-content">
                <div style="display: flex; gap: 8px">
                  <YdPopover title="提示信息" placement="top" trigger="hover"
                    ><template #trigger><YdButton size="small">Hover 触发</YdButton></template>
                    <div>这是 Popover 内容</div></YdPopover
                  ><YdPopover title="操作确认" placement="bottom" trigger="click"
                    ><template #trigger><YdButton size="small">Click 触发</YdButton></template>
                    <div>确认执行此操作？</div></YdPopover
                  >
                </div>
              </div>
            </div>
          </section>

          <!-- Spin & Skeleton -->
          <section id="spin" class="section">
            <div class="section-header">
              <h3 class="section-title">Spin 加载中 & Skeleton 骨架屏</h3>
              <p class="section-desc">加载状态展示</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>Spin 加载动画</h4>
                <span class="tag">size / tip</span>
              </div>
              <div class="card-content">
                <div class="demo-row demo-row--align-center">
                  <YdSpin :size="20" />
                  <YdSpin :size="32" />
                  <YdSpin :size="48" tip="加载中..." />
                </div>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>Skeleton 骨架屏</h4>
                <span class="tag">avatar / title / rows / animated</span>
              </div>
              <div class="card-content">
                <div class="demo-grid">
                  <div class="demo-grid-item">
                    <label class="demo-label">基础骨架屏</label>
                    <YdSkeleton :loading="true" :rows="3" />
                  </div>
                  <div class="demo-grid-item">
                    <label class="demo-label">带头像的骨架屏</label>
                    <YdSkeleton :loading="true" :avatar="40" :rows="2" />
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- Skeleton Component -->
          <section id="skeleton" class="section">
            <div class="section-header">
              <h3 class="section-title">Skeleton 骨架屏</h3>
              <p class="section-desc">加载占位图</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>骨架屏</h4>
              </div>
              <div class="card-content">
                <YdSkeleton :rows="3" />
              </div>
            </div>
          </section>

          <!-- Modal & Drawer -->
          <section id="modal" class="section">
            <div class="section-header">
              <h3 class="section-title">Modal 对话框 & Drawer 抽屉</h3>
              <p class="section-desc">弹窗与侧边抽屉组件</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>Modal 对话框</h4>
                <span class="tag">open / close / confirm</span>
              </div>
              <div class="card-content">
                <div class="demo-row">
                  <YdButton variant="primary" @click="modalVisible = true">打开对话框</YdButton>
                  <YdButton @click="modalVisible2 = true">打开对话框（无 Footer）</YdButton>
                </div>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>Drawer 抽屉</h4>
                <span class="tag">left / right / top / bottom</span>
              </div>
              <div class="card-content">
                <div class="demo-row">
                  <YdButton @click="drawerLeft = true">左侧打开</YdButton>
                  <YdButton variant="primary" @click="drawerRight = true">右侧打开</YdButton>
                  <YdButton @click="drawerTop = true">顶部打开</YdButton>
                  <YdButton @click="drawerBottom = true">底部打开</YdButton>
                </div>
              </div>
            </div>
          </section>

          <!-- Drawer Component -->
          <section id="drawer" class="section">
            <div class="section-header">
              <h3 class="section-title">Drawer 抽屉</h3>
              <p class="section-desc">侧边抽屉组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>抽屉</h4>
              </div>
              <div class="card-content">
                <div style="display: flex; gap: 8px">
                  <YdButton @click="drawerRight = true">右侧抽屉</YdButton
                  ><YdButton @click="drawerLeft = true">左侧抽屉</YdButton>
                </div>
              </div>
            </div>
          </section>

          <!-- Result Component -->
          <section id="result" class="section">
            <div class="section-header">
              <h3 class="section-title">Result 结果</h3>
              <p class="section-desc">操作结果展示</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>结果页</h4>
              </div>
              <div class="card-content">
                <YdResult title="操作成功" sub-title="请检查您的信息" status="success" />
              </div>
            </div>
          </section>

          <!-- Message & Notification -->
          <section id="message" class="section">
            <div class="section-header">
              <h3 class="section-title">Message 消息 & Notification 通知</h3>
              <p class="section-desc">全局提示与通知提醒</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>Message 消息提示</h4>
                <span class="tag">info / success / warning / error</span>
              </div>
              <div class="card-content">
                <div class="demo-row">
                  <YdButton @click="showMessage('info')">Info</YdButton>
                  <YdButton variant="success" @click="showMessage('success')">Success</YdButton>
                  <YdButton variant="warning" @click="showMessage('warning')">Warning</YdButton>
                  <YdButton variant="error" @click="showMessage('error')">Error</YdButton>
                </div>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>Notification 通知提醒</h4>
                <span class="tag">title / message / duration</span>
              </div>
              <div class="card-content">
                <div class="demo-row">
                  <YdButton @click="showNotification('info')">Info</YdButton>
                  <YdButton variant="success" @click="showNotification('success')"
                    >Success</YdButton
                  >
                  <YdButton variant="warning" @click="showNotification('warning')"
                    >Warning</YdButton
                  >
                  <YdButton variant="error" @click="showNotification('error')">Error</YdButton>
                </div>
              </div>
            </div>
          </section>

          <!-- Notification Component -->
          <section id="notification" class="section">
            <div class="section-header">
              <h3 class="section-title">Notification 通知</h3>
              <p class="section-desc">通知提醒组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>通知</h4>
              </div>
              <div class="card-content">
                <div class="demo-row">
                  <YdButton variant="primary" @click="showNotification('info')">Info</YdButton>
                  <YdButton variant="success" @click="showNotification('success')"
                    >Success</YdButton
                  >
                  <YdButton variant="warning" @click="showNotification('warning')"
                    >Warning</YdButton
                  >
                  <YdButton variant="error" @click="showNotification('error')">Error</YdButton>
                </div>
              </div>
            </div>
          </section>

          <!-- LoadingBar Component -->
          <section id="loadingbar" class="section">
            <div class="section-header">
              <h3 class="section-title">LoadingBar 加载进度条</h3>
              <p class="section-desc">页面加载进度指示</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>加载进度条</h4>
              </div>
              <div class="card-content">
                <div>
                  <YdLoadingBar
                    :percent="loadingBarPercent"
                    :status="loadingBarStatus"
                    size="medium"
                  />
                  <div style="margin-top: 8px; display: flex; gap: 8px">
                    <YdButton
                      size="small"
                      @click="loadingBarPercent = Math.min(100, loadingBarPercent + 10)"
                      >增加</YdButton
                    ><YdButton
                      size="small"
                      @click="loadingBarPercent = Math.max(0, loadingBarPercent - 10)"
                      >减少</YdButton
                    ><YdButton
                      size="small"
                      @click="loadingBarStatus = loadingBarStatus === 'error' ? 'normal' : 'error'"
                      >切换状态</YdButton
                    >
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- ContextMenu Component -->
          <section id="contextmenu" class="section">
            <div class="section-header">
              <h3 class="section-title">ContextMenu 右键菜单</h3>
              <p class="section-desc">自定义右键菜单</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>右键菜单</h4>
              </div>
              <div class="card-content">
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
          </section>

          <!-- ChatBubble -->
          <section id="chatbubble" class="section">
            <div class="section-header">
              <h3 class="section-title">ChatBubble 聊天气泡</h3>
              <p class="section-desc">AI聊天气泡组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>聊天气泡</h4>
              </div>
              <div class="card-content">
                <!-- ⚠️ 正文走默认 slot；`avatar` 非 prop，头像由 `role` 决定（assistant → sparkles） -->
                <YdChatBubble name="AI助手" role="assistant">{{ chatBubbleMsg }}</YdChatBubble>
              </div>
            </div>
          </section>

          <!-- Conversation -->
          <section id="conversation" class="section">
            <div class="section-header">
              <h3 class="section-title">Conversation 会话容器</h3>
              <p class="section-desc">会话列表容器</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>会话容器</h4>
              </div>
              <div class="card-content">
                <!-- ⚠️ Conversation 是纯 slot 容器（无 items / v-model:active），消息由子节点提供 -->
                <YdConversation style="max-width: 300px; max-height: 200px">
                  <YdChatBubble name="用户" role="user">你好！</YdChatBubble>
                  <YdChatBubble name="AI 助手" role="assistant">今天天气怎么样？</YdChatBubble>
                </YdConversation>
              </div>
            </div>
          </section>

          <!-- PromptInput -->
          <section id="promptinput" class="section">
            <div class="section-header">
              <h3 class="section-title">PromptInput 提示词输入</h3>
              <p class="section-desc">AI输入框组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>输入框</h4>
              </div>
              <div class="card-content">
                <YdPromptInput
                  v-model="promptInputText"
                  placeholder="请输入提示词..."
                  style="max-width: 400px"
                />
              </div>
            </div>
          </section>

          <!-- Reasoning -->
          <section id="reasoning" class="section">
            <div class="section-header">
              <h3 class="section-title">Reasoning 推理过程</h3>
              <p class="section-desc">AI推理过程展示</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>推理过程</h4>
              </div>
              <div class="card-content">
                <YdReasoning :content="reasoningContent" :streaming="false" />
              </div>
            </div>
          </section>

          <!-- CodeBlock -->
          <section id="codeblock" class="section">
            <div class="section-header">
              <h3 class="section-title">CodeBlock 代码块</h3>
              <p class="section-desc">代码高亮显示</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>代码块</h4>
              </div>
              <div class="card-content">
                <YdCodeBlock :code="codeBlockCode" language="javascript" />
              </div>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>三态操作（折叠 / 应用 / 全屏）</h4>
              </div>
              <div class="card-content">
                <YdCodeBlock
                  :code="codeBlockDemoCode"
                  language="typescript"
                  filename="example.ts"
                  collapsible
                  applyable
                  fullscreenable
                />
              </div>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>default slot 代码源</h4>
                <span class="tag">slot · line numbers</span>
              </div>
              <div class="card-content">
                <YdCodeBlock language="javascript" show-line-numbers
                  ><template #default>{{ codeBlockSlotSource }}</template></YdCodeBlock
                >
              </div>
            </div>
          </section>

          <!-- Markdown -->
          <section id="markdown" class="section">
            <div class="section-header">
              <h3 class="section-title">Markdown Markdown渲染</h3>
              <p class="section-desc">Markdown内容渲染，支持代码高亮、表格、任务列表等GFM语法</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>只读预览</h4>
                <span class="tag">readonly · GFM · code highlight</span>
              </div>
              <div class="card-content">
                <YdMarkdown v-model="markdownContent" />
              </div>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>代码块接管（YdCodeBlock）</h4>
                <span class="tag">code-block · line numbers</span>
              </div>
              <div class="card-content">
                <YdMarkdown :model-value="codeBlockTakeoverMd" code-block />
              </div>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>数学公式（KaTeX）</h4>
                <span class="tag">math · katex lazy-load</span>
              </div>
              <div class="card-content">
                <YdMarkdown :model-value="mathDemoMd" math />
              </div>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>语法高亮（shiki）</h4>
                <span class="tag">highlight · dual theme</span>
              </div>
              <div class="card-content">
                <YdMarkdown :model-value="shikiDemoMd" />
              </div>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>可编辑模式</h4>
                <span class="tag">editable · toolbar · split view</span>
              </div>
              <div class="card-content">
                <YdMarkdown v-model="markdownEditableContent" editable />
              </div>
            </div>
          </section>

          <!-- StreamingText -->
          <section id="streamingtext" class="section">
            <div class="section-header">
              <h3 class="section-title">StreamingText 流式文本</h3>
              <p class="section-desc">流式文本展示</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>流式文本</h4>
              </div>
              <div class="card-content">
                <!-- ⚠️ 内容走默认 slot（组件无 text/speed prop），写 :text 会渲染成空壳 -->
                <YdStreamingText>{{ streamingTextContent }}</YdStreamingText>
              </div>
            </div>
          </section>

          <!-- AiLoader -->
          <section id="ailoader" class="section">
            <div class="section-header">
              <h3 class="section-title">AiLoader AI加载动画</h3>
              <p class="section-desc">AI加载动画</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>加载动画</h4>
              </div>
              <div class="card-content">
                <YdAiLoader />
              </div>
            </div>
          </section>

          <!-- Suggestion -->
          <section id="suggestion" class="section">
            <div class="section-header">
              <h3 class="section-title">Suggestion AI建议</h3>
              <p class="section-desc">AI建议输入</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>AI建议</h4>
              </div>
              <div class="card-content">
                <YdSuggestion :suggestions="suggestionItems" style="max-width: 400px" />
              </div>
            </div>
          </section>

          <!-- Sources -->
          <section id="sources" class="section">
            <div class="section-header">
              <h3 class="section-title">Sources 引用来源</h3>
              <p class="section-desc">引用来源展示</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>引用来源</h4>
              </div>
              <div class="card-content">
                <YdSources :sources="sourceItems" />
              </div>
            </div>
          </section>

          <!-- ModelSelector -->
          <section id="modelselector" class="section">
            <div class="section-header">
              <h3 class="section-title">ModelSelector 模型选择</h3>
              <p class="section-desc">AI模型选择器</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>模型选择</h4>
              </div>
              <div class="card-content">
                <YdModelSelector :options="modelItems" v-model="selectedModel" show-info />
              </div>
            </div>
          </section>

          <!-- ChatPage -->
          <section id="chatpage" class="section">
            <div class="section-header">
              <h3 class="section-title">ChatPage AI聊天页面</h3>
              <p class="section-desc">
                完整的AI聊天页面 · 选区工具条 · 内联编辑 · 多选导出 · 长对话虚拟滚动
              </p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>深度交互演示</h4>
                <span class="demo-tip">
                  选中消息文本试选区工具条 · 右上角图标进入多选 · ⌘K 聚焦 / ⌘↵ 发送
                </span>
              </div>
              <div class="card-content">
                <YdChatPage
                  :current-conversation-id="chatPageConversationId"
                  title="AI Assistant"
                  :messages="chatPageMessages"
                  :conversations="chatPageConversations"
                  :models="['GPT-4o', 'Claude 4.5', 'DeepSeek V4']"
                  model="DeepSeek V4"
                  :user-info="{ name: '张三', avatar: '' }"
                  style="height: 520px; overflow: hidden"
                  @send="handleChatSend"
                  @selection-action="handleChatSelectionAction"
                  @select-conversation="chatPageConversationId = $event"
                  @new-conversation="handleChatNewConversation"
                  @delete-conversation="handleChatDeleteConversation"
                  @export-messages="handleChatExport"
                  @delete-messages="handleChatDeleteMessages"
                />
              </div>
            </div>

            <!-- Artifacts 版本对比 -->
            <div class="showcase-card">
              <div class="card-header">
                <h4>Artifacts 版本滑杆与对比</h4>
                <span class="demo-tip">拖动滑杆切换版本 · 点击对比按钮查看 diff</span>
              </div>
              <div class="card-content" style="height: 420px">
                <YdArtifactsPanel v-model="artifactActiveId" :artifacts="demoArtifacts" />
              </div>
            </div>
          </section>

          <!-- ToolCall -->
          <section id="toolcall" class="section">
            <div class="section-header">
              <h3 class="section-title">ToolCall 工具调用</h3>
              <p class="section-desc">展示 AI 工具调用的输入、输出与状态</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>成功状态</h4>
                <span class="tag">success · duration · 可折叠</span>
              </div>
              <div class="card-content">
                <YdToolCall
                  tool-name="search_web"
                  subtitle="查询：yd-admin 组件库"
                  status="success"
                  :input="{ query: 'yd-admin', limit: 5 }"
                  :output="{ total: 3, results: ['文档', 'GitHub', 'NPM'] }"
                  :duration="1280"
                  default-expanded
                />
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>审批状态</h4>
                <span class="tag">approval · approve / reject</span>
              </div>
              <div class="card-content">
                <YdToolCall
                  tool-name="send_email"
                  subtitle="发送给 zhangsan@example.com"
                  status="approval"
                  :input="{ to: 'zhangsan@example.com', subject: '周报' }"
                  default-expanded
                />
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>失败状态</h4>
                <span class="tag">error</span>
              </div>
              <div class="card-content">
                <YdToolCall
                  tool-name="call_api"
                  status="error"
                  :input="{ endpoint: '/v1/chat', method: 'POST' }"
                  error="HTTP 500: 上游服务不可用"
                  :duration="320"
                />
              </div>
            </div>
          </section>

          <!-- FeedbackButtons -->
          <section id="feedbackbuttons" class="section">
            <div class="section-header">
              <h3 class="section-title">FeedbackButtons 反馈按钮组</h3>
              <p class="section-desc">点赞、点踩、复制、分享等 AI 消息反馈操作</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>完整模式</h4>
                <span class="tag">like / dislike / copy / share / bookmark / regenerate</span>
              </div>
              <div class="card-content">
                <div class="demo-row">
                  <YdFeedbackButtons
                    content="这是一条可以被复制的回答内容。"
                    :show-share="true"
                    :show-bookmark="true"
                    :show-regenerate="true"
                  />
                </div>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>精简模式</h4>
                <span class="tag">show-like + show-dislike</span>
              </div>
              <div class="card-content">
                <div class="demo-row">
                  <YdFeedbackButtons
                    :show-copy="false"
                    :show-share="false"
                    :show-bookmark="false"
                    :show-regenerate="false"
                  />
                </div>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>反馈弹层</h4>
                <span class="tag">show-feedback-form · 点踩后可弹反馈面板</span>
              </div>
              <div class="card-content">
                <div class="demo-row">
                  <YdFeedbackButtons
                    content="这是一条可以被反馈的回答内容。"
                    :show-feedback-form="true"
                  />
                </div>
              </div>
            </div>
          </section>

          <!-- SourcePanel -->
          <section id="sourcepanel" class="section">
            <div class="section-header">
              <h3 class="section-title">SourcePanel 来源面板</h3>
              <p class="section-desc">
                以弹窗形式查看引用来源；支持焦点移入、Tab 循环、Esc 关闭与焦点回退
              </p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>来源弹窗</h4>
                <span class="tag">visible · sources · select/close 事件</span>
              </div>
              <div class="card-content">
                <div class="demo-row demo-row--align-center">
                  <YdButton variant="primary" @click="sourcePanelVisible = true">
                    打开来源面板
                  </YdButton>
                  <YdSourcePanel
                    v-model:visible="sourcePanelVisible"
                    title="引用来源"
                    :sources="sourcePanelSources"
                  />
                </div>
              </div>
            </div>
          </section>

          <!-- AudioMessage -->
          <section id="audiomessage" class="section">
            <div class="section-header">
              <h3 class="section-title">AudioMessage 语音消息</h3>
              <p class="section-desc">音频消息条，圆形按钮作为唯一播放控制区</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>语音消息</h4>
                <span class="tag">src · title · duration · play/pause/ended 事件</span>
              </div>
              <div class="card-content">
                <div class="demo-row">
                  <YdAudioMessage src="/demo-audio.mp3" title="AI 语音回复" :duration="75" />
                </div>
              </div>
            </div>
          </section>

          <!-- TokenCounter -->
          <section id="tokencounter" class="section">
            <div class="section-header">
              <h3 class="section-title">TokenCounter Token 计数</h3>
              <p class="section-desc">展示 Token 消耗与预估费用</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>统计与费用估算</h4>
                <span class="tag">show-estimate · price-per-1k-tokens</span>
              </div>
              <div class="card-content">
                <div class="demo-row demo-row--align-center">
                  <YdTokenCounter
                    :count="2847"
                    :show-estimate="true"
                    :price-per-1k-tokens="0.002"
                  />
                  <YdTokenCounter
                    :count="12480"
                    :show-estimate="true"
                    :price-per-1k-tokens="0.006"
                    size="large"
                  />
                </div>
              </div>
            </div>
          </section>

          <!-- AttachmentPreview -->
          <section id="attachmentpreview" class="section">
            <div class="section-header">
              <h3 class="section-title">AttachmentPreview 附件预览</h3>
              <p class="section-desc">展示消息中的图片或文件附件</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>图片附件</h4>
                <span class="tag">url 自动识别图片</span>
              </div>
              <div class="card-content">
                <div class="demo-row">
                  <YdAttachmentPreview
                    name="avatar-felix.svg"
                    url="https://api.dicebear.com/7.x/avataaars/svg?seed=Felix"
                  />
                  <YdAttachmentPreview
                    name="avatar-aneka.svg"
                    url="https://api.dicebear.com/7.x/avataaars/svg?seed=Aneka"
                    :file-size="2048"
                  />
                </div>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>文件附件</h4>
                <span class="tag">非图片显示文件卡片</span>
              </div>
              <div class="card-content">
                <div class="demo-row">
                  <YdAttachmentPreview
                    name="report-2026-q3.pdf"
                    type="application/pdf"
                    :file-size="262144"
                  />
                  <YdAttachmentPreview name="data-export.csv" type="text/csv" :file-size="10240" />
                </div>
              </div>
            </div>
          </section>

          <!-- StreamingMarkdown -->
          <section id="streamingmarkdown" class="section">
            <div class="section-header">
              <h3 class="section-title">StreamingMarkdown 流式 Markdown</h3>
              <p class="section-desc">逐字渲染 Markdown 内容，支持光标与自动滚动</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>流式渲染</h4>
                <span class="tag">streaming · cursor · debounce</span>
              </div>
              <div class="card-content">
                <YdStreamingMarkdown
                  :streaming="true"
                  show-cursor
                  content="# 欢迎使用 yd-admin

这是一个 **流式 Markdown** 渲染示例。

- 支持标题、列表、代码块
- 支持打字光标与自动滚动
- 可配置防抖间隔

```mermaid
graph LR;
  A[开始] --> B{判断}
  B -->|是| C[完成]
  B -->|否| A
```

围栏闭合后 mermaid 代码块自动接管渲染为图表。

```ts
const demo = 'streaming markdown';
```"
                />
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>数学公式（KaTeX）</h4>
                <span class="tag">math · katex lazy-load</span>
              </div>
              <div class="card-content">
                <YdStreamingMarkdown :content="mathStreamMd" final :debounce-interval="0" math />
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>语法高亮（shiki）</h4>
                <span class="tag">highlight · 完成态二阶段高亮</span>
              </div>
              <div class="card-content">
                <YdStreamingMarkdown :content="shikiStreamMd" final :debounce-interval="0" />
              </div>
            </div>
          </section>

          <!-- AgentWorkflow -->
          <section id="agentworkflow" class="section">
            <div class="section-header">
              <h3 class="section-title">AgentWorkflow Agent 工作流</h3>
              <p class="section-desc">展示多步骤 Agent 执行流程与状态</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>多步骤流程</h4>
                <span class="tag">status · duration · tokens · 子步骤</span>
              </div>
              <div class="card-content">
                <YdAgentWorkflow
                  :steps="[
                    {
                      title: '理解用户意图',
                      description: '解析用户请求并规划任务',
                      status: 'success',
                      duration: 320,
                      tokens: 512,
                      output: '用户需要查询本月销售数据',
                    },
                    {
                      title: '检索数据',
                      description: '从数据库中查询销售记录',
                      status: 'success',
                      duration: 1560,
                      tokens: 1024,
                      input: 'SELECT * FROM sales WHERE month = 本月',
                      output: '共 128 条记录，合计 ¥2,304,500',
                      children: [
                        { title: '连接数据库', status: 'success', duration: 120 },
                        { title: '执行查询', status: 'success', duration: 840 },
                      ],
                    },
                    {
                      title: '生成分析报告',
                      description: '汇总数据并生成 Markdown 报告',
                      status: 'running',
                      duration: 1280,
                      tokens: 2048,
                    },
                  ]"
                />
              </div>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>状态操作：重试 / 审批 / 停止</h4>
                <span class="tag">retry · approve · stop</span>
              </div>
              <div class="card-content">
                <YdAgentWorkflow
                  :steps="[
                    {
                      title: '生成数据看板',
                      description: '汇总图表数据',
                      status: 'running',
                      duration: 640,
                      tokens: 768,
                    },
                    {
                      title: '发布上线',
                      description: '需要人工审批',
                      status: 'approval',
                      summary: '等待人工确认',
                      tokens: 128,
                    },
                    {
                      title: '写入日志',
                      description: '持久化执行记录',
                      status: 'error',
                      error: '写入超时，请重试',
                      tokens: 96,
                    },
                  ]"
                  @stop="showWorkflowAction('stop')"
                  @retry="showWorkflowAction('retry')"
                  @approve="showWorkflowAction('approve')"
                  @reject="showWorkflowAction('reject')"
                />
                <p
                  v-if="workflowFeedback"
                  style="
                    margin-top: var(--yd-spacing-base);
                    padding: var(--yd-spacing-sm) var(--yd-spacing-base);
                    border-radius: var(--yd-radius);
                    background: var(--yd-ai-accent-soft);
                    color: var(--yd-ai-accent-strong);
                    font-size: 13px;
                  "
                >
                  {{ workflowFeedback }}
                </p>
              </div>
            </div>
          </section>
          <!-- Copilot: YdCopilot (悬浮助手) -->
          <section id="copilot" class="section">
            <div class="section-header">
              <h3 class="section-title">Copilot AI 助手浮层</h3>
              <p class="section-desc">
                右下角悬浮球 + 展开面板。不传插槽即内置「ChatPage + PromptInput」组合，业务零拼装
              </p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>内置组合（默认 panel）</h4>
                <span class="tag">variant=panel · 零拼装 · Esc 关闭 · 焦点圈闭</span>
              </div>
              <div class="card-content">
                <YdSpace>
                  <YdButton variant="primary" @click="copilotOpen = true"
                    >打开内置 Copilot</YdButton
                  >
                  <YdButton @click="copilotPopover = true">打开 popover 变体</YdButton>
                  <YdButton @click="copilotSlot = true">打开插槽模式</YdButton>
                </YdSpace>
                <p class="demo-hint" style="margin-top: 12px">
                  键盘全流程：<code>Tab</code> 聚焦悬浮球 → <code>Enter</code> 展开（焦点移入面板）→
                  <code>Tab</code>/<code>Shift+Tab</code> 在面板内圈闭 → <code>Esc</code> 关闭 →
                  焦点归还悬浮球。点击遮罩同样关闭。
                </p>
                <p class="demo-hint">
                  三个示例只有第一个保留悬浮球（避免同位置重叠），后两个用
                  <code>:show-trigger="false"</code> 关闭触发球、由按钮开合。
                </p>
                <p
                  v-if="copilotFeedback"
                  class="demo-hint"
                  style="color: var(--yd-ai-accent-strong)"
                >
                  {{ copilotFeedback }}
                </p>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>插槽模式：完全接管面板内容</h4>
                <span class="tag">#default 插槽 · 自带标题栏</span>
              </div>
              <div class="card-content">
                <p class="demo-hint">
                  提供默认插槽后不再渲染内置 ChatPage，面板内容与滚动完全由业务决定；标题栏（标题 +
                  关闭按钮）此时由 Copilot 自己渲染。
                </p>
              </div>
            </div>

            <!-- 内置组合：仅这一个保留悬浮触发球 -->
            <YdCopilot
              v-model="copilotOpen"
              title="AI 助手"
              :messages="copilotMessages"
              @send="handleCopilotSend"
            />

            <!-- popover 变体：右下角悬浮卡片 -->
            <YdCopilot
              v-model="copilotPopover"
              variant="popover"
              title="快捷问答"
              :messages="copilotMessages"
              :show-trigger="false"
              @send="handleCopilotSend"
            />

            <!-- 插槽模式 -->
            <YdCopilot v-model="copilotSlot" title="插槽模式" :show-trigger="false">
              <div style="padding: var(--yd-spacing-base)">
                <p style="margin: 0 0 12px">面板内容由默认插槽完全接管。</p>
                <YdButton size="small" @click="copilotSlot = false">关闭</YdButton>
              </div>
            </YdCopilot>
          </section>

          <!-- AI 组件合集（AIComponentsDemo） -->
          <section id="aicomponents" class="section">
            <div class="section-header">
              <h3 class="section-title">AI 组件合集</h3>
              <p class="section-desc">
                ArtifactsPanel 生成式画布 · ThoughtChain 思维链 · Mermaid 图表 · FileManager
                文件管理器 · GenerativeUI 工具可交互 UI · InlineCitation 行内引用 · KnowledgeChip
                知识库占用 · AgentStatusBar 智能体状态 · ConversationSidebar 会话侧边栏 · Mention @
                提及 · VoiceInput 语音输入
              </p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>综合演示</h4>
                <span class="tag"
                  >artifacts · thought-chain · mermaid · file-manager · generative-ui</span
                >
              </div>
              <div class="card-content">
                <AIComponentsDemo />
              </div>
            </div>
          </section>

          <section id="login" class="section">
            <div class="section-header">
              <h3 class="section-title">Login 登录 — 双栏布局</h3>
              <p class="section-desc">左侧品牌展示 + 右侧登录表单</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>双栏登录</h4>
                <span class="tag">brand / form / tabs / captcha</span>
              </div>
              <div style="padding: 0; overflow: hidden">
                <YdLogin
                  :loading="loginLoading"
                  :error="loginError"
                  @submit="handleLogin"
                  @send-code="handleSendCode"
                />
              </div>
            </div>
          </section>

          <!-- Login Component: YdLoginCentered (居中卡片) -->
          <section id="logincentered" class="section">
            <div class="section-header">
              <h3 class="section-title">LoginCentered 登录 — 居中卡片</h3>
              <p class="section-desc">支持 Default / Gradient / Minimal 三种主题</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>Default 主题</h4>
                <span class="tag">default / social / tabs</span>
              </div>
              <div style="padding: 0; overflow: hidden">
                <div style="padding: var(--yd-spacing-lg)">
                  <YdLoginCentered
                    type="default"
                    :show-social="true"
                    :show-tabs="true"
                    :loading="loginLoading2"
                    :error="loginError2"
                    @submit="handleLoginCentered"
                  />
                </div>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>Gradient 主题</h4>
                <span class="tag">gradient / social / tabs</span>
              </div>
              <div style="padding: 0; overflow: hidden">
                <div style="padding: var(--yd-spacing-lg)">
                  <YdLoginCentered
                    type="gradient"
                    :show-social="true"
                    :show-tabs="true"
                    :loading="loginLoading3"
                    :error="loginError3"
                    @submit="handleLoginCentered2"
                  />
                </div>
              </div>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>Minimal 主题</h4>
                <span class="tag">minimal / clean</span>
              </div>
              <div style="padding: 0; overflow: hidden">
                <div style="padding: var(--yd-spacing-lg)">
                  <YdLoginCentered
                    type="minimal"
                    :show-social="false"
                    :show-tabs="false"
                    :loading="loginLoading4"
                    :error="loginError4"
                    @submit="handleLoginCentered3"
                  />
                </div>
              </div>
            </div>
          </section>

          <!-- Form Component -->
          <section id="form" class="section">
            <div class="section-header">
              <h3 class="section-title">Form 表单</h3>
              <p class="section-desc">表单容器与表单项，支持校验、布局控制</p>
            </div>

            <div class="showcase-card">
              <div class="card-header">
                <h4>基础表单</h4>
                <span class="tag">validation / layout</span>
              </div>
              <div class="card-content">
                <YdForm
                  :model-value="formData"
                  :rules="formRules"
                  layout="vertical"
                  label-position="top"
                  @submit="handleFormSubmit"
                >
                  <div class="demo-grid">
                    <YdFormItem label="用户名" prop="username" required>
                      <YdInput
                        v-model="formData.username"
                        variant="bordered"
                        placeholder="请输入用户名"
                      />
                    </YdFormItem>
                    <YdFormItem label="邮箱" prop="email">
                      <YdInput
                        v-model="formData.email"
                        variant="bordered"
                        type="email"
                        placeholder="请输入邮箱"
                      />
                    </YdFormItem>
                  </div>
                  <YdFormItem label="城市" prop="city">
                    <YdSelect
                      v-model="formData.city"
                      variant="bordered"
                      :options="selectOptions"
                      placeholder="请选择城市"
                    />
                  </YdFormItem>
                  <YdFormItem label="个人简介" prop="bio">
                    <YdInput
                      v-model="formData.bio"
                      variant="bordered"
                      placeholder="请输入个人简介"
                    />
                  </YdFormItem>
                  <div class="form-actions">
                    <YdButton variant="primary" @click="handleFormSubmit">提交</YdButton>
                    <YdButton plain>重置</YdButton>
                  </div>
                </YdForm>
              </div>
            </div>
          </section>

          <!-- FormItem Component -->
          <section id="formitem" class="section">
            <div class="section-header">
              <h3 class="section-title">FormItem 表单项</h3>
              <p class="section-desc">表单字段包装组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>表单项</h4>
              </div>
              <div class="card-content">
                <YdFormItem label="用户名" required>
                  <YdInput v-model="inputValue" placeholder="请输入用户名" />
                </YdFormItem>
              </div>
            </div>
          </section>

          <!-- SchemaForm Component -->
          <section id="schemaform" class="section">
            <div class="section-header">
              <h3 class="section-title">SchemaForm 表单生成器</h3>
              <p class="section-desc">基于 JSON Schema 动态生成表单</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>动态表单</h4>
                <span class="tag">schema / dynamic</span>
              </div>
              <div class="card-content">
                <YdSchemaForm :schema="schemaFormSchema" style="max-width: 400px" />
              </div>
            </div>
          </section>

          <!-- ConfigProvider -->
          <section id="configprovider" class="section">
            <div class="section-header">
              <h3 class="section-title">ConfigProvider 全局配置</h3>
              <p class="section-desc">全局配置组件</p>
            </div>
            <div class="showcase-card">
              <div class="card-header">
                <h4>全局配置</h4>
              </div>
              <div class="card-content">
                <div style="display: flex; flex-direction: column; gap: 12px">
                  <YdConfigProvider :themeTokens="{ colorPrimary: '#722ed1', borderRadius: '8px' }"
                    ><YdButton size="small">紫色主题</YdButton></YdConfigProvider
                  ><YdConfigProvider :themeTokens="{ colorPrimary: '#13c2c2', borderRadius: '2px' }"
                    ><YdButton size="small">青色主题</YdButton></YdConfigProvider
                  >
                </div>
              </div>
            </div>
          </section>
          <!-- Modals -->
          <YdModal
            v-model="modalVisible"
            title="基础对话框"
            @confirm="modalVisible = false"
            @cancel="modalVisible = false"
          >
            <p class="modal-demo-text">这是一个基础对话框，可以包含表单、确认信息等内容。</p>
          </YdModal>

          <YdModal v-model="modalVisible2" title="无 Footer 对话框" :show-footer="false">
            <p class="modal-demo-text">这个对话框没有底部操作区域，仅用于内容展示。</p>
          </YdModal>

          <!-- Drawers -->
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
        </div>
      </main>

      <!-- Footer -->
      <footer class="demo-footer">
        <p>Built with yd-admin component library</p>
      </footer>
    </div>
  </YdConfigProvider>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";

import ChatDemo from "./ChatDemo.vue";
import KnowledgeGraphDemo from "./KnowledgeGraphDemo.vue";
import AIComponentsDemo from "./AIComponentsDemo.vue";
import TableEventsDemo from "./TableEventsDemo.vue";
import TableResizeDemo from "./TableResizeDemo.vue";

const showChatDemo = ref(false);

import {
  YdButton,
  YdInput,
  YdSelect,
  YdSwitch,
  YdCheckbox,
  YdRadio,
  YdTag,
  YdAvatar,
  YdBadge,
  YdCard,
  YdForm,
  YdFormItem,
  YdTable,
  YdMenu,
  YdTabs,
  YdBreadcrumb,
  YdTooltip,
  YdTextarea,
  YdInputNumber,
  YdProgress,
  YdStatistic,
  YdSpin,
  YdSkeleton,
  YdSpace,
  YdDivider,
  YdRate,
  YdSlider,
  YdDatePicker,
  YdDateRangePicker,
  YdArtifactsPanel,
  YdTimePicker,
  YdCascader,
  YdAutoComplete,
  YdPagination,
  YdCollapse,
  YdTimeline,
  YdTree,
  YdList,
  YdEmpty,
  YdImage,
  YdImagePreviewGroup,
  YdUpload,
  YdPopconfirm,
  YdResult,
  YdModal,
  YdDrawer,
  YdDropdown,
  YdSteps,
  YdAnchor,
  YdCheckboxGroup,
  YdRadioGroup,
  YdTransfer,
  YdTreeSelect,
  YdColorPicker,
  YdLogin,
  YdLoginCentered,
  YdLayout,
  YdLayoutSidebar,
  YdLayoutHeader,
  YdLayoutContent,
  YdLayoutFooter,
  YdStepper,
  YdIcon,
  YdWatermark,
  YdFlowChart,
  YdChartLine,
  YdChartBar,
  YdChartPie,
  YdChartDonut,
  YdChartHeatmap,
  YdChartFunnel,
  YdChartTree,
  YdSplit,
  YdSchemaForm,
  YdLoadingBar,
  YdContextMenu,
  YdPopover,
  YdConfigProvider,
  YdCalendar,
  YdCaptcha,
  YdFilterCriteria,
  YdChatPage,
  YdMarkdown,
  YdCrudPage,
  YdPinInput,
  YdAiLoader,
  YdChatBubble,
  YdConversation,
  YdPromptInput,
  YdReasoning,
  YdCodeBlock,
  YdStreamingText,
  YdSuggestion,
  YdSources,
  YdModelSelector,
  YdButtonGroup,
  YdToolCall,
  YdFeedbackButtons,
  YdSourcePanel,
  YdAudioMessage,
  YdTokenCounter,
  YdAttachmentPreview,
  YdStreamingMarkdown,
  YdAgentWorkflow,
  YdCopilot,
  YdBackTop,
  Message,
  Notification,
  useFontSize,
  type FontSize,
  type CalendarEvent,
  type FlowNode,
  type FlowConnection,
  type StencilGroup,
  type ContextMenuItem,
  type MenuItem,
  type MenuRenderItem,
  type FormRules,
  type CrudPageFilter,
  type CrudPageAction,
  type SourceItem,
  type TabItem,
  type TableRow,
  type UploadFile,
  createApprovalStencilGroups,
  createApprovalFlowRules,
  registerApprovalNodeRenderers,
  applyApprovalInstanceState,
} from "yd-admin";
// 类型：barrel 未透出 Column / SuggestionItem，按 demo 既有约定走深路径
import type { Column } from "../../../src/components/data-display/table/types";
import type { SuggestionItem } from "../../../src/components/base/suggestion/suggestion.vue";
// CalendarDay 在根 barrel 会与 composables 的同名声明静默冲突（见 base/index.ts 注释），故走深路径
import type { CalendarDay } from "../../../src/components/base/calendar/types";

// Demo data refs
const inputNumberValue = ref(50);
const pinInputValue = ref("");
const calendarValue = ref("");
const inputValue = ref("");

// AgentWorkflow 状态操作反馈
const workflowFeedback = ref("");
function showWorkflowAction(action: string) {
  workflowFeedback.value = `触发事件：${action}`;
  window.setTimeout(() => {
    if (workflowFeedback.value.startsWith("触发事件：")) workflowFeedback.value = "";
  }, 2600);
}

// Copilot 悬浮助手：内置组合 / popover / 插槽模式
const copilotOpen = ref(false);
const copilotPopover = ref(false);
const copilotSlot = ref(false);
const copilotFeedback = ref("");
const copilotMessages = [
  { id: "cp-1", role: "user" as const, content: "帮我把这段 SQL 优化一下" },
  {
    id: "cp-2",
    role: "assistant" as const,
    content:
      "可以。建议把 `month = 本月` 改成范围条件，让索引可用：\n\n```sql\nWHERE created_at >= :start AND created_at < :end\n```",
  },
];
function handleCopilotSend(content: string) {
  copilotFeedback.value = `Copilot 收到：${content}`;
  window.setTimeout(() => {
    if (copilotFeedback.value.startsWith("Copilot 收到：")) copilotFeedback.value = "";
  }, 2600);
}

// SourcePanel 来源面板 demo 数据
const sourcePanelVisible = ref(false);
const sourcePanelSources = [
  {
    title: "AI 大模型发展白皮书",
    url: "https://example.com/whitepaper",
    snippet: "本白皮书系统梳理了大语言模型在知识问答、推理与多模态方向的技术演进路径。",
  },
  {
    title: "检索增强生成（RAG）实践指南",
    url: "https://example.com/rag-guide",
    snippet: "介绍如何将外部知识库与生成式模型结合，以提升回答的事实准确性。",
  },
  {
    title: "企业级智能助手落地案例",
    url: "https://example.com/case-study",
    snippet: "围绕企业知识库问答场景，分享部署、评估与迭代的经验总结。",
  },
];

// Calendar demo events
/** 取 YYYY-MM-DD（noUncheckedIndexedAccess 下 split 结果可能 undefined，需兜底） */
function toDateStr(offsetDays = 0): string {
  return new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);
}
const calendarEvents = ref<CalendarEvent[]>([
  {
    id: 1,
    date: toDateStr(),
    title: "团队周会",
    startTime: "10:00",
    endTime: "11:30",
    type: "event",
    color: "#3b82f6",
  },
  {
    id: 2,
    date: toDateStr(),
    title: "完成需求文档",
    startTime: "14:00",
    endTime: "16:00",
    type: "todo",
    color: "#f59e0b",
    completed: false,
  },
  {
    id: 3,
    date: toDateStr(),
    title: "提交代码审查",
    type: "deadline",
    color: "#ef4444",
  },
  {
    id: 8,
    date: toDateStr(),
    title: "午餐",
    startTime: "12:00",
    endTime: "13:00",
    type: "event",
    color: "#8b5cf6",
  },
  {
    id: 4,
    date: toDateStr(1),
    title: "产品评审会",
    startTime: "09:30",
    endTime: "10:30",
    type: "event",
    color: "#3b82f6",
  },
  {
    id: 5,
    date: toDateStr(1),
    title: "更新设计稿",
    type: "todo",
    color: "#f59e0b",
    completed: true,
  },
  {
    id: 6,
    date: toDateStr(2),
    title: "发布 v2.0 版本",
    startTime: "16:00",
    type: "deadline",
    color: "#ef4444",
  },
  {
    id: 7,
    date: toDateStr(3),
    title: "用户反馈跟进",
    type: "reminder",
    color: "#10b981",
  },
]);

function handleCalendarEventClick(event: CalendarEvent, day: CalendarDay) {
  Notification.info({
    title: "事件点击",
    message: `点击了: ${event.title} (${day.key})`,
  });
}

function handleCalendarShowMore(day: CalendarDay, events: CalendarEvent[]) {
  Notification.info({
    title: "查看更多",
    message: `${day.key} 还有 ${events.length} 个事件`,
  });
}

function handleUploadChange(file: { name: string; status?: string }) {
  console.info("[Upload] Changed:", file.name, file.status);
}

function handleCaptchaChange(code: string) {
  Notification.success({ title: "验证码已更新", message: `验证码: ${code}` });
}

// CrudPage data
const crudFilters: CrudPageFilter[] = [
  { type: "input", field: "keyword", label: "关键词", showCheckbox: true },
  {
    type: "select",
    field: "status",
    label: "状态",
    showCheckbox: true,
    options: [
      { label: "启用", value: "enabled" },
      { label: "禁用", value: "disabled" },
    ],
  },
];
const crudColumns: Column[] = [
  { title: "姓名", key: "name", sortable: true },
  { title: "邮箱", key: "email" },
  { title: "状态", key: "status" },
];
const crudActions: CrudPageAction[] = [
  {
    text: "新增",
    variant: "primary",
    onClick: () => Notification.success({ title: "新增", message: "新增操作" }),
  },
  {
    text: "编辑",
    variant: "warning",
    onClick: () => Notification.success({ title: "编辑", message: "编辑操作" }),
  },
];
const crudData = [
  { name: "张三", email: "zhangsan@example.com", status: "启用" },
  { name: "李四", email: "lisi@example.com", status: "禁用" },
];
const crudTotal = 2;

// FlowChart data
const flowChartNodes = ref<FlowNode[]>([
  { id: "1", type: "start", label: "开始", x: 50, y: 20, width: 80, height: 40, color: "#e6f7ff" },
  {
    id: "2",
    type: "process",
    label: "数据采集",
    x: 50,
    y: 90,
    width: 100,
    height: 40,
    color: "#f6ffed",
  },
  {
    id: "3",
    type: "decision",
    label: "是否有效?",
    x: 50,
    y: 160,
    width: 100,
    height: 40,
    color: "#fff7e6",
  },
  {
    id: "4",
    type: "process",
    label: "数据处理",
    x: 30,
    y: 240,
    width: 100,
    height: 40,
    color: "#f6ffed",
  },
  {
    id: "5",
    type: "process",
    label: "错误记录",
    x: 180,
    y: 240,
    width: 100,
    height: 40,
    color: "#fff1f0",
  },
  {
    id: "6",
    type: "gateway",
    label: "路由分发",
    x: 50,
    y: 320,
    width: 100,
    height: 40,
    color: "#f9f0ff",
  },
  {
    id: "7",
    type: "process",
    label: "存入数据库",
    x: 20,
    y: 400,
    width: 100,
    height: 40,
    color: "#e6f7ff",
  },
  {
    id: "8",
    type: "process",
    label: "发送通知",
    x: 150,
    y: 400,
    width: 100,
    height: 40,
    color: "#e6fffb",
  },
  { id: "9", type: "end", label: "结束", x: 80, y: 480, width: 80, height: 40, color: "#f0f0f0" },
]);
const flowChartConnections = ref<FlowConnection[]>([
  { id: "c1", from: "1", to: "2", label: "启动" },
  { id: "c2", from: "2", to: "3", label: "校验" },
  { id: "c3", from: "3", to: "4", label: "有效" },
  { id: "c4", from: "3", to: "5", label: "无效" },
  { id: "c5", from: "4", to: "6", label: "处理完成" },
  { id: "c6", from: "5", to: "6", label: "记录完成" },
  { id: "c7", from: "6", to: "7", label: "存储" },
  { id: "c8", from: "6", to: "8", label: "通知" },
  { id: "c9", from: "7", to: "9", label: "完成" },
  { id: "c10", from: "8", to: "9", label: "完成" },
]);

// 非 autoFit 验收区：节点铺在 1:1 视口之外，必须缩放/平移才看得全；对角连线互相交叉
const freeTransformNodes = ref([
  { id: "f1", type: "start", label: "开始", x: 40, y: 40, width: 110, height: 44 },
  { id: "f2", type: "rect", label: "风控", x: 420, y: 40, width: 130, height: 56 },
  { id: "f3", type: "rect", label: "结算", x: 40, y: 340, width: 130, height: 56 },
  { id: "f4", type: "end", label: "结束", x: 420, y: 340, width: 110, height: 44 },
]);
const freeTransformConnections = ref([
  { id: "fc1", from: "f1", to: "f4", label: "对角 A", jumpover: true },
  { id: "fc2", from: "f2", to: "f3", label: "对角 B", jumpover: "arc" as const },
  { id: "fc3", from: "f1", to: "f2", label: "不开跳线" },
]);

// ── Approval flow preset demo（R5）──
registerApprovalNodeRenderers();

const approvalStencilGroups = computed(() => createApprovalStencilGroups());
const approvalRules = computed(() => createApprovalFlowRules());

// 审批人选项源（开放协议）：应用侧从组织架构/角色接口取数后传入，面板把规则值升级为下拉；
// 不传则该类型维持自由输入——组件库不绑定任何后端协议
const approvalAssigneeOptions = {
  users: [
    { value: "u-1001", label: "张伟（工程）" },
    { value: "u-1002", label: "李娜（财务）" },
    { value: "u-1003", label: "王强（采购）" },
  ],
  roles: [
    { value: "dept-manager", label: "部门经理" },
    { value: "director", label: "总监" },
    { value: "finance", label: "财务" },
    { value: "hr", label: "人力资源" },
  ],
};

// 属性面板会就地写回节点/连线，需传入响应式数组编辑效果才可见
const approvalNodes = ref<FlowNode[]>([
  { id: "s", type: "start", label: "发起申请", x: 60, y: 10, width: 120, height: 40 },
  {
    id: "a1",
    type: "approver",
    label: "主管审批",
    x: 40,
    y: 90,
    width: 160,
    height: 48,
    approval: {
      approver: {
        assignees: [
          { type: "leader", value: "supervisor", label: "直属上级" },
          { type: "role", value: "dept-manager", label: "部门经理" },
        ],
        mode: "all",
        rejectAction: "toStart",
        timeoutHours: 24,
      },
    },
  },
  { id: "c1", type: "condition", label: "金额判断", x: 60, y: 180, width: 120, height: 80 },
  {
    id: "a2",
    type: "approver",
    label: "总监审批",
    x: 0,
    y: 300,
    width: 160,
    height: 48,
    approval: {
      approver: { assignees: [{ type: "role", value: "director", label: "总监" }], mode: "any" },
    },
  },
  {
    id: "cc1",
    type: "cc",
    label: "抄送财务",
    x: 200,
    y: 300,
    width: 160,
    height: 40,
    approval: { cc: [{ type: "role", value: "finance", label: "财务" }] },
  },
  { id: "p1", type: "parallel", label: "并行归档", x: 90, y: 400, width: 60, height: 60 },
  { id: "e", type: "end", label: "流程结束", x: 65, y: 500, width: 120, height: 40 },
]);

const approvalConnections = ref<FlowConnection[]>([
  { id: "ac1", from: "s", to: "a1" },
  { id: "ac2", from: "a1", to: "c1" },
  {
    id: "ac3",
    from: "c1",
    to: "a2",
    condition: "amount > 5000",
    priority: 1,
    branchType: "true",
    label: "大额",
  },
  { id: "ac4", from: "c1", to: "cc1", branchType: "default", label: "默认" },
  { id: "ac5", from: "a2", to: "p1" },
  { id: "ac6", from: "cc1", to: "p1" },
  { id: "ac7", from: "p1", to: "e" },
]);

// 运行态：经装饰器回填实例状态后传入（切回编辑态即原始数据）
const APPROVAL_INSTANCE = {
  nodes: { s: "approved", a1: "approved", c1: "running", a2: "pending", cc1: "pending" },
  edges: { ac1: "passed", ac2: "passed" },
} as const;

const approvalRuntimeOn = ref(false);
const approvalRuntimeState = computed(() =>
  approvalRuntimeOn.value
    ? applyApprovalInstanceState(approvalNodes.value, approvalConnections.value, APPROVAL_INSTANCE)
    : { nodes: approvalNodes.value, connections: approvalConnections.value },
);
const approvalRuntimeNodes = computed(() => approvalRuntimeState.value.nodes);
const approvalRuntimeConnections = computed(() => approvalRuntimeState.value.connections);

const flowChartStencilGroups: StencilGroup[] = [
  {
    id: "basic",
    label: "基础节点",
    nodes: [
      { id: "process", label: "处理", type: "process", width: 120, height: 60, color: "#f6ffed" },
      { id: "decision", label: "判断", type: "decision", width: 120, height: 60, color: "#fff7e6" },
      { id: "start", label: "开始", type: "start", width: 80, height: 40, color: "#e6f7ff" },
      { id: "end", label: "结束", type: "end", width: 80, height: 40, color: "#f0f0f0" },
    ],
  },
  {
    id: "gateway",
    label: "网关节点",
    nodes: [
      {
        id: "gateway-xor",
        label: "异或网关",
        type: "gateway",
        width: 100,
        height: 60,
        color: "#f9f0ff",
        gatewayType: "xor",
      },
      {
        id: "gateway-and",
        label: "并行网关",
        type: "gateway",
        width: 100,
        height: 60,
        color: "#f9f0ff",
        gatewayType: "and",
      },
    ],
  },
  {
    id: "io",
    label: "IO 节点",
    nodes: [
      { id: "input", label: "输入", type: "terminal", width: 100, height: 50, color: "#e6fffb" },
      { id: "output", label: "输出", type: "terminal", width: 100, height: 50, color: "#fff1f0" },
    ],
  },
];

// SchemaForm data
const schemaFormSchema = [
  { type: "input", name: "username", label: "用户名", placeholder: "请输入用户名", required: true },
  { type: "input", name: "email", label: "邮箱", placeholder: "请输入邮箱" },
  {
    type: "select",
    name: "city",
    label: "城市",
    options: [
      { label: "北京", value: "beijing" },
      { label: "上海", value: "shanghai" },
    ],
  },
];

// LoadingBar state
const loadingBarPercent = ref(60);
const loadingBarStatus = ref<"normal" | "success" | "error">("normal");

// ContextMenu state
const contextMenuItems: ContextMenuItem[] = [
  { key: "copy", label: "复制", icon: "📋" },
  { key: "paste", label: "粘贴", icon: "📌" },
  { key: "separator1", separator: true },
  { key: "delete", label: "删除", icon: "🗑️", disabled: true },
];
const contextMenuVisible = ref(false);
const contextMenuX = ref(0);
const contextMenuY = ref(0);
function handleContextMenu(e: MouseEvent) {
  e.preventDefault();
  contextMenuX.value = e.clientX;
  contextMenuY.value = e.clientY;
  contextMenuVisible.value = true;
}

// AI ChatBubble data
const chatBubbleMsg = ref("这是一条 AI 回复消息，包含一些演示内容。");

// ===== ChatPage 深度交互演示 =====
interface DemoChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const chatPageConversationId = ref("c1");
const chatPageConversations = ref([
  { id: "c1", title: "Vue 3 组合式 API 讨论" },
  { id: "c2", title: "性能优化笔记" },
]);
const chatPageMessages = ref<DemoChatMessage[]>([
  { id: "m1", role: "user", content: "帮我把这段循环改成组合式 API 的写法。" },
  {
    id: "m2",
    role: "assistant",
    content:
      "好的，使用 `setup()` 与 `ref`/`computed` 改写后：\n\n```ts\nconst count = ref(0);\nconst double = computed(() => count.value * 2);\n```\n\n这样逻辑按关注点组织，复用时直接抽取为 composable 即可。",
  },
  { id: "m3", role: "user", content: "如果要在多个组件复用呢？" },
  {
    id: "m4",
    role: "assistant",
    content: "把逻辑抽到 `useCounter.ts` 并导出即可，组件内 `import { useCounter }` 后调用。",
  },
]);
let demoMessageSeq = 100;

function handleChatSend(content: string) {
  const text = content.trim();
  if (!text) return;
  chatPageMessages.value.push({ id: `m${demoMessageSeq++}`, role: "user", content: text });
  chatPageMessages.value.push({
    id: `m${demoMessageSeq++}`,
    role: "assistant",
    content: `收到：「${text}」。这是演示环境下的模拟回复。`,
  });
}

/** 选区工具条动作：ask 直接提问，explain 追加解释指令，edit 已由组件回填输入框 */
function handleChatSelectionAction(action: "ask" | "edit" | "explain", text: string) {
  if (action === "edit") return;
  const payload =
    action === "explain" ? `请解释以下内容：\n\n> ${text}\n` : `> ${text}\n\n请针对以上内容回答。`;
  handleChatSend(payload);
}

function handleChatNewConversation() {
  const id = `c${Date.now()}`;
  chatPageConversations.value.unshift({ id, title: "新对话" });
  chatPageConversationId.value = id;
  chatPageMessages.value = [];
}

function handleChatDeleteConversation(id: string) {
  chatPageConversations.value = chatPageConversations.value.filter((c) => c.id !== id);
}

function handleChatDeleteMessages(ids: string[]) {
  const set = new Set(ids);
  chatPageMessages.value = chatPageMessages.value.filter((m) => !set.has(m.id));
}

function handleChatExport(format: "json" | "markdown", payload: string) {
  const ext = format === "json" ? "json" : "md";
  const blob = new Blob([payload], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `chat-export.${ext}`;
  link.click();
  URL.revokeObjectURL(url);
}

// Artifacts 版本对比演示
const artifactActiveId = ref("a1");
const demoArtifacts = ref([
  {
    id: "a1",
    title: "useCounter.ts",
    type: "code" as const,
    language: "ts",
    content: "export function useCounter() {\n  const count = ref(0);\n  return { count };\n}",
    versions: [
      "export function useCounter() {\n  const count = ref(0);\n  return { count };\n}",
      "export function useCounter(initial = 0) {\n  const count = ref(initial);\n  const inc = () => count.value++;\n  return { count, inc };\n}",
      "export function useCounter(initial = 0) {\n  const count = ref(initial);\n  const double = computed(() => count.value * 2);\n  const inc = () => count.value++;\n  const reset = () => (count.value = initial);\n  return { count, double, inc, reset };\n}",
    ],
  },
  {
    id: "a2",
    title: "说明文档",
    type: "markdown" as const,
    content: "# useCounter\n\n一个可复用的计数器 composable。",
  },
]);

// PromptInput
const promptInputText = ref("");

// Conversation 为纯 slot 容器，消息由子节点提供（见 #conversation 段）

// Reasoning data
const reasoningContent = ref("我正在分析用户的问题，考虑可能的解决方案...");

// CodeBlock data
const codeBlockCode = `function hello() {\n  console.log("Hello World");\n}`;
const codeBlockDemoCode = [
  "interface User {",
  "  id: number;",
  "  name: string;",
  "  email: string;",
  "}",
  "",
  "async function fetchUsers(): Promise<User[]> {",
  '  const res = await fetch("/api/users");',
  "  if (!res.ok) throw new Error(`HTTP ${res.status}`);",
  "  return res.json();",
  "}",
].join("\n");

// R7b：default slot 代码源（mustache 表达式保留换行）
const codeBlockSlotSource = ["function greet(name) {", "  return `Hello, ${name}!`;", "}"].join(
  "\n",
);

// R7c：Markdown 代码块接管示例
const codeBlockTakeoverMd = [
  "下面两个代码块由 YdCodeBlock 渲染（行号 + 统一复制）：",
  "",
  "```typescript",
  "const items = [1, 2, 3];",
  "const doubled = items.map((n) => n * 2);",
  "console.log(doubled);",
  "```",
  "",
  "```",
  "plain fence without language",
  "second line",
  "```",
].join("\n");

const mathDemoMd = [
  "信息熵 $H(X) = -\\sum p_i \\log p_i$ 可行内书写；货币文本 $5 和 $6 不会被误判为公式。",
  "",
  "块级公式（display 模式）：",
  "",
  "$$",
  "\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}",
  "$$",
].join("\n");

const mathStreamMd = ["质能方程 $E=mc^2$ 与欧拉恒等式：", "", "$$", "e^{i\\pi} + 1 = 0", "$$"].join(
  "\n",
);

// R7d：shiki 高亮引擎示例（懒加载 optional peer，双主题 CSS 变量产物）
const shikiDemoMd = [
  "下面代码块由 shiki 渲染（懒加载，双主题变量产物，切换主题即时变色）：",
  "",
  "```typescript",
  "export function fib(n: number): number {",
  "  return n < 2 ? n : fib(n - 1) + fib(n - 2);",
  "}",
  "```",
  "",
  "```python",
  "def mean(xs):",
  "    return sum(xs) / len(xs) if xs else 0.0",
  "```",
  "",
  "```",
  "unknown-language fence keeps escaped fallback",
  "```",
].join("\n");

const shikiStreamMd = [
  "```bash",
  "curl -s https://api.example.com/items | jq '.data[] | .name'",
  "```",
].join("\n");

// Markdown data
const markdownContent = ref(`# Markdown 预览示例

这是一个 **Markdown** 组件的预览演示。

## 功能特性

- 支持 GFM 语法
- 代码高亮显示
- 表格渲染
- 任务列表

## 代码示例

\`\`\`typescript
interface User {
  id: number;
  name: string;
  role: 'admin' | 'user';
}

const user: User = { id: 1, name: 'Admin', role: 'admin' };
console.log(\`Hello, \${user.name}!\`);
\`\`\`

## 表格

| 组件 | 类型 | 说明 |
| ---- | ---- | ---- |
| Button | 基础 | 按钮组件 |
| Input | 基础 | 输入框组件 |
| Table | 展示 | 表格组件 |

## 任务列表

- [x] 已完成任务
- [ ] 待办任务
- [ ] 另一个任务

## Mermaid 图表

\`\`\`mermaid
graph LR;
  A[开始] --> B{判断}
  B -->|是| C[完成]
  B -->|否| A
\`\`\`

> 这是一段引用文字，用于展示 Markdown 的引用语法效果。
`);

const markdownEditableContent = ref(`# 可编辑 Markdown

在左侧编辑内容，右侧实时预览效果。

## 支持的功能

1. **粗体** 和 *斜体*
2. \`行内代码\`
3. [链接](https://example.com)

### 代码块

\`\`\`javascript
function greet(name) {
  return \`Hello, \${name}!\`;
}
\`\`\`

试试编辑这段内容吧！
`);

// StreamingText data
const streamingTextContent = ref("这是流式输出的文本演示内容。");

// Suggestion data（SuggestionItem 必填 text，value 为选项值）
const suggestionItems: SuggestionItem[] = [
  { text: "如何配置路由？", value: "route" },
  { text: "如何使用组件？", value: "component" },
];

// Sources data
const sourceItems: SourceItem[] = [
  { title: "Vue 官网", url: "https://vuejs.org" },
  { title: "Vite 文档", url: "https://vitejs.dev" },
];

// ModelSelector data
const modelItems = [
  {
    label: "GPT-4o",
    value: "gpt-4o",
    provider: "openai",
    description: "多模态旗舰模型，均衡的速度与推理能力",
    meta: { context_length: 128, json_mode: true, function_calling: true },
  },
  {
    label: "Claude Sonnet 4",
    value: "claude-sonnet-4",
    provider: "anthropic",
    description: "长上下文与代码任务表现突出",
    meta: { context_length: 200, function_calling: true },
  },
  {
    label: "Gemini 2.0 Flash",
    value: "gemini-2.0-flash",
    provider: "google",
    description: "低延迟轻量模型，适合高频调用",
    meta: { context_length: 128, json_mode: true },
  },
  {
    label: "Mistral Large",
    value: "mistral-large",
    provider: "mistral",
    description: "开源生态中的高性能通用模型",
    meta: { context_length: 128 },
  },
];
const selectedModel = ref("gpt-4o");

// Theme（明暗 + 企业主题），统一由 ConfigProvider 注入
const theme = ref<"light" | "dark" | "corporate">("light");
function toggleTheme() {
  const themes: ("light" | "dark" | "corporate")[] = ["light", "dark", "corporate"];
  const idx = themes.indexOf(theme.value);
  // noUncheckedIndexedAccess：取模索引仍视为可能 undefined，回落到首个主题
  theme.value = themes[(idx + 1) % themes.length] ?? "light";
}

// 同步 data-theme 到 <html>，使 body 背景色随主题切换
watch(theme, (val) => {
  document.documentElement.setAttribute("data-theme", val);
});

// 书写方向（RTL 演示）：ConfigProvider 会同步到 <html dir>，
// 这样 Teleport 到 body 的浮层也能拿到方向。
const textDirection = ref<"ltr" | "rtl">("ltr");
function toggleDirection() {
  textDirection.value = textDirection.value === "rtl" ? "ltr" : "rtl";
}

const { fontSize, setFontSize } = useFontSize();
const sizeOptions: FontSize[] = ["mini", "small", "medium", "large"];
const sizeLabels: Record<FontSize, string> = {
  mini: "迷你",
  small: "小号",
  medium: "默认",
  large: "大号",
};
function cycleSize() {
  const idx = sizeOptions.indexOf(fontSize.value);
  // noUncheckedIndexedAccess：取模索引仍视为可能 undefined，回落到首个尺寸
  setFontSize(sizeOptions[(idx + 1) % sizeOptions.length] ?? "medium");
}

// Input state
const inputDefault = ref("");
const inputBordered = ref("");
const inputFilled = ref("");
const inputUnderlined = ref("");
const inputClearable = ref("");
const inputPassword = ref("");
const inputWordLimit = ref("");

// Select state
const selectDefault = ref("");
const selectFilled = ref("");
const selectLabeled = ref("");
const selectOptions = [
  { label: "北京", value: "beijing" },
  { label: "上海", value: "shanghai" },
  { label: "广州", value: "guangzhou" },
  { label: "深圳", value: "shenzhen" },
  { label: "杭州", value: "hangzhou", disabled: true },
];

// TreeSelect state
const treeSelectSingle = ref("");
const treeSelectMultiple = ref<string[]>([]);
const treeSelectSearch = ref<string[]>([]);
const treeData = [
  {
    key: "company",
    title: "总公司",
    children: [
      { key: "Beijing", title: "北京分公司" },
      { key: "Shanghai", title: "上海分公司" },
      { key: "Guangzhou", title: "广州分公司" },
    ],
  },
  {
    key: "branch",
    title: "分公司",
    children: [
      { key: "Shenzhen", title: "深圳分公司" },
      { key: "Hangzhou", title: "杭州分公司" },
      { key: "Chengdu", title: "成都分公司" },
    ],
  },
];

// ColorPicker state
const colorPickerValue = ref("#1890ff");
const colorPickerAlpha = ref("rgba(24, 144, 255, 0.5)");
const colorPickerPreset = ref("#52c41a");
const predefinedColors = [
  "#f5222d",
  "#fa541c",
  "#fadb14",
  "#52c41a",
  "#13c2c2",
  "#1890ff",
  "#722ed1",
  "#eb2f96",
];

// Switch state
const switchXS = ref(false);
const switchSM = ref(true);
const switchMD = ref(false);
const switchLG = ref(true);
const switchActive = ref(true);
const switchInactive = ref(false);

// Checkbox state
const checkbox1 = ref(false);
const checkbox2 = ref(true);
const checkbox3 = ref(false);

// Radio state
const radioValue = ref("a");

// Tag state
const visibleTags = ref(["Vue", "TypeScript", "Vite", "Tailwind"]);
function removeTag(tag: string) {
  visibleTags.value = visibleTags.value.filter((t) => t !== tag);
}

// Form state
const formData = ref({ username: "", email: "", city: "", bio: "" });
const formRules: FormRules = {
  username: [{ required: true, message: "请输入用户名", trigger: "blur" }],
  email: [{ type: "email", message: "请输入有效的邮箱地址", trigger: "blur" }],
};
function handleFormSubmit() {
  Notification.success({ title: "提交成功", message: "表单已成功提交" });
}

// Login state
const loginLoading = ref(false);
const loginError = ref("");
const loginLoading2 = ref(false);
const loginError2 = ref("");
const loginLoading3 = ref(false);
const loginError3 = ref("");
const loginLoading4 = ref(false);
const loginError4 = ref("");

/** YdLogin / YdLoginCentered 提交回调载荷（账号密码或手机验证码登录） */
interface LoginSubmitData {
  username?: string;
  phone?: string;
  password?: string;
  code?: string;
}

function handleLogin(data: LoginSubmitData) {
  loginLoading.value = true;
  loginError.value = "";
  setTimeout(() => {
    loginLoading.value = false;
    Notification.success({
      title: "登录成功",
      message: `欢迎回来，${data.username || data.phone}`,
    });
  }, 1500);
}

function handleSendCode(phone: string) {
  Notification.info({ title: "验证码已发送", message: `验证码已发送至 ${phone}` });
}

function handleLoginCentered(data: LoginSubmitData) {
  loginLoading2.value = true;
  loginError2.value = "";
  setTimeout(() => {
    loginLoading2.value = false;
    Notification.success({
      title: "登录成功 (Default)",
      message: `欢迎回来，${data.username || data.phone}`,
    });
  }, 1500);
}

function handleLoginCentered2(data: LoginSubmitData) {
  loginLoading3.value = true;
  loginError3.value = "";
  setTimeout(() => {
    loginLoading3.value = false;
    Notification.success({
      title: "登录成功 (Gradient)",
      message: `欢迎回来，${data.username || data.phone}`,
    });
  }, 1500);
}

function handleLoginCentered3(data: LoginSubmitData) {
  loginLoading4.value = true;
  loginError4.value = "";
  setTimeout(() => {
    loginLoading4.value = false;
    Notification.success({
      title: "登录成功 (Minimal)",
      message: `欢迎回来，${data.username || data.phone}`,
    });
  }, 1500);
}

// Modal state
const modalVisible = ref(false);
const modalVisible2 = ref(false);

// Drawer state
const drawerLeft = ref(false);
const drawerRight = ref(false);
const drawerTop = ref(false);
const drawerBottom = ref(false);

// Tree state
const treeBasicNodes = [
  {
    key: "1",
    title: "前端技术",
    children: [
      {
        key: "1-1",
        title: "Vue 生态",
        children: [
          { key: "1-1-1", title: "Vue 3" },
          { key: "1-1-2", title: "Vite" },
          { key: "1-1-3", title: "Pinia" },
        ],
      },
      {
        key: "1-2",
        title: "React 生态",
        children: [
          { key: "1-2-1", title: "React 18" },
          { key: "1-2-2", title: "Next.js" },
        ],
      },
    ],
  },
  {
    key: "2",
    title: "后端技术",
    children: [
      { key: "2-1", title: "Node.js" },
      { key: "2-2", title: "Python" },
      { key: "2-3", title: "Go" },
    ],
  },
];

const treeIconNodes = [
  {
    key: "a",
    title: "项目根目录",
    prefixIcon: "🏠",
    suffixText: "root",
    children: [
      {
        key: "a-1",
        title: "src",
        prefixIcon: "📁",
        suffixText: "dir",
        children: [
          { key: "a-1-1", title: "main.ts", prefixIcon: "📄", suffixText: "ts" },
          { key: "a-1-2", title: "App.vue", prefixIcon: "📄", suffixText: "vue" },
        ],
      },
      {
        key: "a-2",
        title: "package.json",
        prefixIcon: "⚙️",
        suffixText: "config",
      },
    ],
  },
];

const treeMenuNodes = [
  {
    key: "m-1",
    title: "用户管理",
    prefixIcon: "👥",
    children: [
      { key: "m-1-1", title: "用户列表", prefixIcon: "📋" },
      { key: "m-1-2", title: "角色管理", prefixIcon: "🔑" },
    ],
  },
  {
    key: "m-2",
    title: "系统设置",
    prefixIcon: "⚙️",
    children: [
      { key: "m-2-1", title: "基础设置", prefixIcon: "🔧" },
      { key: "m-2-2", title: "安全设置", prefixIcon: "🔒" },
    ],
  },
];

const treeContextMenuItems: ContextMenuItem[] = [
  { key: "add", label: "新增子节点", icon: "➕" },
  { key: "edit", label: "编辑节点", icon: "✏️" },
  { key: "delete", label: "删除节点", icon: "🗑️" },
  { key: "sep1", separator: true },
  { key: "copy", label: "复制节点", icon: "📋" },
  { key: "paste", label: "粘贴为子节点", icon: "📌" },
];

const lastContextMenuNode = ref<{ title: string; key: string } | null>(null);

function handleTreeContextmenu(_event: MouseEvent, node: { title: string; key: string }) {
  lastContextMenuNode.value = { title: node.title, key: node.key };
}

const treeSlotNodes = [
  {
    key: "s-1",
    title: "设计资源",
    isNew: true,
    children: [
      { key: "s-1-1", title: "图标库", isNew: true },
      { key: "s-1-2", title: "配色方案" },
      { key: "s-1-3", title: "字体资源" },
    ],
  },
  {
    key: "s-2",
    title: "开发工具",
    children: [
      { key: "s-2-1", title: "代码生成器", isNew: true },
      { key: "s-2-2", title: "API 调试" },
    ],
  },
];

const treeCheckboxNodes = [
  {
    key: "c-1",
    title: "部门 A",
    prefixIcon: "🏢",
    suffixText: "3 人",
    children: [
      { key: "c-1-1", title: "张三", prefixIcon: "👤", suffixText: "前端" },
      { key: "c-1-2", title: "李四", prefixIcon: "👤", suffixText: "后端" },
      { key: "c-1-3", title: "王五", prefixIcon: "👤", suffixText: "测试" },
    ],
  },
  {
    key: "c-2",
    title: "部门 B",
    prefixIcon: "🏢",
    suffixText: "2 人",
    children: [
      { key: "c-2-1", title: "赵六", prefixIcon: "👤", suffixText: "设计" },
      { key: "c-2-2", title: "孙七", prefixIcon: "👤", suffixText: "产品" },
    ],
  },
];

// Menu state for image demo
const menuActiveImage = ref("");

// Table state
const tableColumns: Column[] = [
  { title: "姓名", key: "name", sortable: true, width: "120px" },
  { title: "年龄", key: "age", sortable: true, align: "center", width: "80px" },
  { title: "城市", key: "city", sortable: true },
  { title: "职位", key: "role" },
];
const tableData = [
  { name: "张三", age: 28, city: "北京", role: "前端工程师" },
  { name: "李四", age: 32, city: "上海", role: "后端工程师" },
  { name: "王五", age: 25, city: "深圳", role: "UI 设计师" },
  { name: "赵六", age: 30, city: "广州", role: "产品经理" },
  { name: "孙七", age: 27, city: "杭州", role: "测试工程师" },
];

// Large table data for virtual scroll demo
function generateLargeTableData(
  count: number,
): { name: string; age: number; city: string; role: string }[] {
  const cities = ["北京", "上海", "深圳", "广州", "杭州", "成都", "武汉", "南京"];
  const roles = [
    "前端工程师",
    "后端工程师",
    "UI 设计师",
    "产品经理",
    "测试工程师",
    "运维工程师",
    "数据分析师",
  ];
  const data: { name: string; age: number; city: string; role: string }[] = [];
  for (let i = 1; i <= count; i++) {
    data.push({
      name: `用户 ${i}`,
      age: 20 + (i % 50),
      city: cities[i % cities.length] ?? "",
      role: roles[i % roles.length] ?? "",
    });
  }
  return data;
}
const largeTableData = generateLargeTableData(1000);

// Table header & content alignment demo
const headerAlignMode = ref<"left" | "center" | "right">("center");
const contentAlignMode = ref<"left" | "center" | "right" | "">("");
const headerAlignColumns = computed(() => [
  {
    title: "姓名",
    key: "name",
    headerAlign: headerAlignMode.value,
    align: contentAlignMode.value || undefined,
    width: "120px",
  },
  {
    title: "年龄",
    key: "age",
    headerAlign: headerAlignMode.value,
    align: (contentAlignMode.value || "right") as "left" | "center" | "right",
    width: "80px",
  },
  {
    title: "城市",
    key: "city",
    headerAlign: headerAlignMode.value,
    align: contentAlignMode.value || undefined,
  },
  {
    title: "职位",
    key: "role",
    headerAlign: headerAlignMode.value,
    align: contentAlignMode.value || undefined,
  },
]);
const headerAlignData = [
  { name: "张三", age: 28, city: "北京", role: "前端工程师" },
  { name: "李四", age: 32, city: "上海", role: "后端工程师" },
  { name: "王五", age: 25, city: "深圳", role: "UI 设计师" },
  { name: "赵六", age: 30, city: "广州", role: "产品经理" },
  { name: "孙七", age: 27, city: "杭州", role: "测试工程师" },
];

// Auto-generated columns centering demo
const autoColumnsMode = ref<"normal" | "virtual" | "radio">("normal");
const autoColumnsTableColumns = ref([
  { title: "姓名", key: "name", width: "120px" },
  { title: "年龄", key: "age", width: "80px", align: "center" as const },
  { title: "城市", key: "city", width: "100px" },
  { title: "职位", key: "role", width: "120px", align: "right" as const },
]);

watch(headerAlignMode, (val) => {
  console.debug("[headerAlign] header mode changed to:", val);
  console.debug(
    "[headerAlign] columns:",
    headerAlignColumns.value.map((c) => ({
      key: c.key,
      headerAlign: c.headerAlign,
      align: c.align,
    })),
  );
});
watch(contentAlignMode, (val) => {
  console.debug("[headerAlign] content mode changed to:", val);
});

// Table edit demo data
const tableEditData = ref([
  { id: 1, name: "张三", age: 28, city: "北京", role: "前端工程师" },
  { id: 2, name: "李四", age: 32, city: "上海", role: "后端工程师" },
  { id: 3, name: "王五", age: 25, city: "深圳", role: "UI 设计师" },
  { id: 4, name: "赵六", age: 30, city: "广州", role: "产品经理" },
  { id: 5, name: "孙七", age: 27, city: "杭州", role: "测试工程师" },
]);
const tableEditColumns = [
  { title: "姓名", key: "name", editable: true, editor: "input" as const, width: "120px" },
  {
    title: "年龄",
    key: "age",
    editable: true,
    editor: "number" as const,
    width: "100px",
    align: "center" as const,
  },
  {
    title: "城市",
    key: "city",
    editable: true,
    editor: "select" as const,
    editorOptions: {
      options: [
        { label: "北京", value: "北京" },
        { label: "上海", value: "上海" },
        { label: "深圳", value: "深圳" },
        { label: "广州", value: "广州" },
        { label: "杭州", value: "杭州" },
      ],
    },
    width: "120px",
  },
  { title: "职位", key: "role", editable: true, editor: "input" as const },
];
function handleTableEdit(row: TableRow, column: Column, value: unknown, oldValue: unknown) {
  const rowId = row.id;
  tableEditData.value = tableEditData.value.map((r) =>
    r.id === rowId ? { ...r, [column.key]: value } : r,
  );
  Notification.success({
    title: "编辑成功",
    message: `${column.title} 已从 "${String(oldValue)}" 修改为 "${String(value)}"`,
  });
}

// Table action column demo data
const tableActionData = [
  { id: 1, name: "张三", age: 28, city: "北京", role: "前端工程师" },
  { id: 2, name: "李四", age: 32, city: "上海", role: "后端工程师" },
  { id: 3, name: "王五", age: 25, city: "深圳", role: "UI 设计师" },
  { id: 4, name: "赵六", age: 30, city: "广州", role: "产品经理" },
  { id: 5, name: "孙七", age: 27, city: "杭州", role: "测试工程师" },
];
const tableActionColumns = [
  { title: "姓名", key: "name", width: "120px" },
  { title: "年龄", key: "age", width: "80px", align: "center" as const },
  { title: "城市", key: "city" },
  { title: "职位", key: "role" },
  {
    title: "操作",
    key: "action",
    width: "220px",
    align: "center" as const,
    slots: { default: "action" },
  },
];

// Table fixed action column demo data
const tableFixedActionData = Array.from({ length: 15 }, (_, i) => ({
  id: i + 1,
  name: `用户 ${i + 1}`,
  age: 20 + (i % 30),
  city: ["北京", "上海", "广州", "深圳", "杭州"][i % 5],
  role: ["前端工程师", "后端工程师", "UI 设计师", "产品经理", "测试工程师"][i % 5],
  email: `user${i + 1}@example.com`,
}));
const tableFixedActionColumns = [
  { title: "姓名", key: "name", width: "100px", fixed: "left" as const },
  { title: "年龄", key: "age", width: "80px", align: "center" as const },
  { title: "城市", key: "city", width: "100px" },
  { title: "职位", key: "role", width: "120px" },
  { title: "邮箱", key: "email", width: "180px" },
  { title: "电话", key: "phone", width: "140px" },
  { title: "部门", key: "department", width: "120px" },
  {
    title: "操作",
    key: "action",
    width: "200px",
    fixed: "right" as const,
    align: "center" as const,
    slots: { default: "action" },
  },
];
function handleTableAction(action: string, row: TableRow) {
  Notification.info({ title: action, message: `对用户 "${String(row.name)}" 执行${action}操作` });
}

// Menu state
const menuActive = ref("dashboard");
const menuActive2 = ref("dashboard");
const menuItems = [
  { label: "仪表盘", key: "dashboard", icon: "📊" },
  { label: "用户管理", key: "users", icon: "👥" },
  {
    label: "系统设置",
    key: "settings",
    icon: "⚙️",
    children: [
      { label: "基础设置", key: "settings-basic" },
      { label: "安全设置", key: "settings-security" },
      { label: "通知设置", key: "settings-notification" },
    ],
  },
  { label: "数据分析", key: "analytics", icon: "📈" },
];

// Breadcrumb state
const breadcrumbItems = [
  { label: "首页", to: "/" },
  { label: "组件库", to: "/components" },
  { label: "演示页面" },
];

// Message
/** Message / Notification 共用的四种语义类型，用于按 key 分派到对应静态方法 */
type MessageType = "info" | "success" | "warning" | "error";

const messageTexts: Record<MessageType, string> = {
  info: "这是一条信息提示",
  success: "操作成功完成",
  warning: "请注意，这是一个警告",
  error: "操作失败，请重试",
};

function showMessage(type: MessageType) {
  Message[type](messageTexts[type]);
}

// Notification
const notificationPayloads: Record<MessageType, { title: string; message: string }> = {
  info: { title: "通知", message: "这是一条普通通知" },
  success: { title: "成功", message: "操作已成功完成" },
  warning: { title: "警告", message: "请注意，这是一个警告通知" },
  error: { title: "错误", message: "操作失败，请检查后重试" },
};

function showNotification(type: MessageType) {
  Notification[type](notificationPayloads[type]);
}

// Textarea state
const textareaValue = ref("");
const textareaAutosize = ref("");
const textareaLimit = ref("");

// InputNumber state
const inputNum1 = ref(50);
const inputNum2 = ref(3.5);
const inputNum3 = ref(100);

// New P1/P2 component state
const rateValue = ref(3);
const sliderValue = ref(40);
const datePickerValue = ref("");
const timePickerValue = ref("");
const autoCompleteValue = ref("");
const autoCompleteOptions = [
  { label: "Vue", value: "vue" },
  { label: "Vite", value: "vite" },
  { label: "React", value: "react" },
  { label: "Angular", value: "angular" },
  { label: "Svelte", value: "svelte" },
  { label: "Solid", value: "solid" },
];
const cascaderValue = ref<string[]>([]);
const cascaderOptions = [
  {
    label: "浙江",
    value: "zj",
    children: [
      {
        label: "杭州",
        value: "hz",
        children: [
          { label: "西湖区", value: "xh" },
          { label: "余杭区", value: "yh" },
        ],
      },
      {
        label: "宁波",
        value: "nb",
        children: [
          { label: "海曙区", value: "hs" },
          { label: "江北区", value: "jb" },
        ],
      },
    ],
  },
  {
    label: "江苏",
    value: "js",
    children: [
      {
        label: "南京",
        value: "nj",
        children: [
          { label: "玄武区", value: "xw" },
          { label: "秦淮区", value: "qh" },
        ],
      },
    ],
  },
];
const paginationCurrent = ref(1);
const paginationSize = ref(10);
const collapseActive = ref(["item1"]);
const collapseItems = [
  { key: "item1", title: "折叠面板 1", content: "这是折叠面板 1 的内容" },
  { key: "item2", title: "折叠面板 2", content: "这是折叠面板 2 的内容" },
  { key: "item3", title: "折叠面板 3", content: "这是折叠面板 3 的内容" },
];
const timelineItems = [
  { label: "2024-01-01", description: "项目启动", color: "primary" },
  { label: "2024-02-01", description: "需求评审完成", color: "success" },
  { label: "2024-03-01", description: "开发阶段", color: "" },
  { label: "2024-04-01", description: "测试阶段", color: "warning" },
];
const treeNodes = [
  {
    key: "1",
    title: "根节点 1",
    children: [
      { key: "1-1", title: "子节点 1-1" },
      { key: "1-2", title: "子节点 1-2", children: [{ key: "1-2-1", title: "子节点 1-2-1" }] },
    ],
  },
  { key: "2", title: "根节点 2" },
];

// Large tree data for virtual scroll demo
function generateLargeTreeData(
  count: number,
): { key: string; title: string; children?: { key: string; title: string }[] }[] {
  const nodes = [];
  for (let i = 1; i <= count; i++) {
    nodes.push({
      key: String(i),
      title: `节点 ${i}`,
      children:
        i <= count / 2
          ? [
              { key: `${i}-1`, title: `子节点 ${i}-1` },
              { key: `${i}-2`, title: `子节点 ${i}-2` },
            ]
          : undefined,
    });
  }
  return nodes;
}
const largeTreeNodes = generateLargeTreeData(500);
const listData = [
  { title: "列表项 1", description: "这是列表项 1 的描述" },
  { title: "列表项 2", description: "这是列表项 2 的描述" },
  { title: "列表项 3", description: "这是列表项 3 的描述" },
];
const dropdownItems = [
  { label: "操作 1", key: "op1" },
  { label: "操作 2", key: "op2" },
  { label: "操作 3", key: "op3", disabled: true },
];
/**
 * YdDropdown 的 `select` 载荷（只用到了 `label`）。
 *
 * ⚠️ 两处约束，改这里之前先读：
 *   1. `DropdownItem` 目前**未从包根导出**，所以这里按实际用到的字段结构化声明；
 *      字段名若在组件侧漂移，这里的赋值会立刻报类型错（不是静默漂移）。
 *   2. **不要把这个处理器改回模板内联箭头** `@select="(item) => Notification.info(...)"`。
 *      `vue-tsc` 3.3.13 的 `@vue/language-core` 对「**导入的绑定** + 显式内联箭头」
 *      会生成 `Notification.value`（把 `setup-maybe-ref` 一律当 ref 解包），
 *      而 `Notification` 是普通对象 → 报 TS2339。运行时用 `_unref()`，是正确的，
 *      纯属该版本的类型侧假阳性。判据见 memory/2026-10-13.md 的 A/B/C/D/E 探针。
 */
function handleDropdownSelect(item: { label: string }) {
  Notification.info(`选择了: ${item.label}`);
}
const stepsItems = [
  { title: "步骤 1", description: "描述信息" },
  { title: "步骤 2", description: "描述信息" },
  { title: "步骤 3", description: "描述信息" },
];
const stepsCurrent = ref(0);

const stepperItems = [
  { title: "填写信息", description: "请填写基本信息" },
  { title: "确认订单", description: "请确认订单内容" },
  { title: "支付完成", description: "支付并完成交易" },
];
const stepperCurrent = ref(0);

// Tabs state - multiple tabs for different styles
const tabItems = [
  {
    label: "用户管理",
    key: "users",
    closable: true,
    description: "管理系统用户账号、权限分配和用户数据统计",
  },
  {
    label: "配置管理",
    key: "config",
    closable: true,
    description: "配置系统全局参数、主题、通知规则等",
  },
  {
    label: "角色管理",
    key: "role",
    closable: true,
    description: "管理系统角色、角色权限和菜单访问控制",
  },
  {
    label: "任务管理",
    key: "task",
    closable: true,
    description: "管理系统定时任务、执行日志和任务调度",
  },
];
const tabItemsWithIcon = [
  {
    label: "用户",
    key: "users",
    icon: "👤",
    description: "管理系统用户账号、权限分配和用户数据统计",
  },
  { label: "配置", key: "config", icon: "⚙️", description: "配置系统全局参数、主题、通知规则等" },
  { label: "角色", key: "role", icon: "🎭", description: "管理系统角色、角色权限和菜单访问控制" },
  { label: "任务", key: "task", icon: "📋", description: "管理系统定时任务、执行日志和任务调度" },
];
const longTabItems = [
  ...tabItems,
  { label: "订单管理", key: "order", closable: true },
  { label: "商品管理", key: "product", closable: true },
  { label: "报表管理", key: "report", closable: true },
  { label: "库存管理", key: "stock", closable: true },
  { label: "物流管理", key: "logistics", closable: true },
];
const activeTab = ref("users");
const activeTab2 = ref("users");
const activeTab3 = ref("users");
const activeTab4 = ref("users");
const activeTab5 = ref("users");
const activeTab6 = ref("users");
const activeTab7 = ref("users");
const activeTab8 = ref("users");
const activeTab9 = ref("users");

// Editable tabs demo - interactive closable list with a pinned (non-closable) tab
const editableActiveTab = ref("dashboard");
const editableTabList = ref([
  { key: "home", label: "首页", closable: false, description: "固定标签，不可关闭" },
  { key: "dashboard", label: "仪表盘", closable: true },
  { key: "users", label: "用户管理", closable: true },
  { key: "config", label: "配置管理", closable: true },
  { key: "role", label: "角色管理", closable: true },
]);

// Menu with sub-menus for waterfall demo
const menuItemsWithSub = [
  { label: "仪表盘", key: "dashboard", icon: "📊" },
  {
    label: "用户管理",
    key: "users",
    icon: "👥",
    children: [
      { label: "用户列表", key: "users-list" },
      { label: "用户角色", key: "users-role" },
      { label: "权限设置", key: "users-perm" },
      { label: "用户分组", key: "users-group" },
      { label: "操作日志", key: "users-log" },
      { label: "导入导出", key: "users-import" },
    ],
  },
  {
    label: "内容管理",
    key: "content",
    icon: "📝",
    children: [
      {
        label: "文章管理",
        key: "content-article",
        children: [
          { label: "文章列表", key: "content-article-list" },
          { label: "分类管理", key: "content-article-cat" },
          { label: "标签管理", key: "content-article-tag" },
          { label: "评论管理", key: "content-article-comment" },
          { label: "草稿管理", key: "content-article-draft" },
          { label: "回收站", key: "content-article-trash" },
        ],
      },
      {
        label: "媒体管理",
        key: "content-media",
        children: [
          { label: "图片库", key: "content-media-img" },
          { label: "视频库", key: "content-media-video" },
          { label: "文件库", key: "content-media-file" },
        ],
      },
      {
        label: "专题管理",
        key: "content-topic",
        children: [
          { label: "专题列表", key: "content-topic-list" },
          { label: "专题模板", key: "content-topic-tpl" },
        ],
      },
      {
        label: "互动管理",
        key: "content-interactive",
        children: [
          { label: "评论管理", key: "content-comment" },
          { label: "问卷调查", key: "content-survey" },
          { label: "投票管理", key: "content-vote" },
          { label: "留言管理", key: "content-message" },
        ],
      },
      {
        label: "运营管理",
        key: "content-operation",
        children: [
          { label: "广告管理", key: "content-ad" },
          { label: "公告管理", key: "content-notice" },
          { label: "友情链接", key: "content-link" },
        ],
      },
      {
        label: "安全管理",
        key: "content-security",
        children: [
          { label: "敏感词库", key: "content-sensitive" },
          { label: "内容审核", key: "content-audit" },
        ],
      },
      {
        label: "发布管理",
        key: "content-publish",
        children: [
          { label: "定时发布", key: "content-schedule" },
          { label: "发布记录", key: "content-publish-log" },
          { label: "版本管理", key: "content-version" },
        ],
      },
      {
        label: "栏目管理",
        key: "content-column",
        children: [
          { label: "栏目列表", key: "content-column-list" },
          { label: "栏目排序", key: "content-column-sort" },
        ],
      },
      {
        label: "模板管理",
        key: "content-template",
        children: [
          { label: "页面模板", key: "content-tpl-page" },
          { label: "组件模板", key: "content-tpl-component" },
          { label: "样式管理", key: "content-tpl-style" },
        ],
      },
      {
        label: "标签管理",
        key: "content-tag",
        children: [
          { label: "标签列表", key: "content-tag-list" },
          { label: "标签合并", key: "content-tag-merge" },
        ],
      },
      {
        label: "分类管理",
        key: "content-category",
        children: [
          { label: "分类列表", key: "content-cat-list" },
          { label: "分类排序", key: "content-cat-sort" },
        ],
      },
      {
        label: "搜索管理",
        key: "content-search",
        children: [
          { label: "搜索配置", key: "content-search-config" },
          { label: "搜索词统计", key: "content-search-stats" },
          { label: "搜索结果优化", key: "content-search-optimize" },
        ],
      },
      {
        label: "推荐管理",
        key: "content-recommend",
        children: [
          { label: "热门推荐", key: "content-rec-hot" },
          { label: "编辑推荐", key: "content-rec-editor" },
        ],
      },
      {
        label: "置顶管理",
        key: "content-top",
        children: [
          { label: "置顶列表", key: "content-top-list" },
          { label: "置顶规则", key: "content-top-rule" },
        ],
      },
      {
        label: "推送管理",
        key: "content-push",
        children: [
          { label: "消息推送", key: "content-push-msg" },
          { label: "邮件推送", key: "content-push-email" },
          { label: "短信推送", key: "content-push-sms" },
        ],
      },
      {
        label: "统计管理",
        key: "content-stats",
        children: [
          { label: "访问统计", key: "content-stats-visit" },
          { label: "阅读统计", key: "content-stats-read" },
        ],
      },
      {
        label: "备份管理",
        key: "content-backup",
        children: [
          { label: "数据备份", key: "content-backup-data" },
          { label: "数据恢复", key: "content-backup-restore" },
        ],
      },
      {
        label: "导入管理",
        key: "content-import",
        children: [
          { label: "Excel 导入", key: "content-import-excel" },
          { label: "CSV 导入", key: "content-import-csv" },
        ],
      },
      {
        label: "导出管理",
        key: "content-export",
        children: [
          { label: "PDF 导出", key: "content-export-pdf" },
          { label: "Word 导出", key: "content-export-word" },
        ],
      },
      {
        label: "缓存管理",
        key: "content-cache",
        children: [
          { label: "缓存清理", key: "content-cache-clear" },
          { label: "缓存配置", key: "content-cache-config" },
        ],
      },
      {
        label: "队列管理",
        key: "content-queue",
        children: [
          { label: "任务队列", key: "content-queue-task" },
          { label: "失败重试", key: "content-queue-retry" },
        ],
      },
      {
        label: "日志管理",
        key: "content-log",
        children: [
          { label: "操作日志", key: "content-log-action" },
          { label: "系统日志", key: "content-log-system" },
        ],
      },
      {
        label: "权限管理",
        key: "content-perm",
        children: [
          { label: "角色管理", key: "content-perm-role" },
          { label: "权限分配", key: "content-perm-assign" },
        ],
      },
      {
        label: "通知管理",
        key: "content-notify",
        children: [
          { label: "系统通知", key: "content-notify-system" },
          { label: "用户通知", key: "content-notify-user" },
        ],
      },
      {
        label: "举报管理",
        key: "content-report",
        children: [
          { label: "举报列表", key: "content-report-list" },
          { label: "举报处理", key: "content-report-handle" },
        ],
      },
      {
        label: "反馈管理",
        key: "content-feedback",
        children: [
          { label: "用户反馈", key: "content-feedback-user" },
          { label: "反馈回复", key: "content-feedback-reply" },
        ],
      },
      {
        label: "客服管理",
        key: "content-service",
        children: [
          { label: "在线客服", key: "content-service-online" },
          { label: "工单管理", key: "content-service-ticket" },
        ],
      },
      {
        label: "会员管理",
        key: "content-member",
        children: [
          { label: "会员等级", key: "content-member-level" },
          { label: "会员权益", key: "content-member-benefit" },
        ],
      },
      {
        label: "积分管理",
        key: "content-point",
        children: [
          { label: "积分规则", key: "content-point-rule" },
          { label: "积分记录", key: "content-point-record" },
        ],
      },
      {
        label: "活动管理",
        key: "content-activity",
        children: [
          { label: "活动列表", key: "content-activity-list" },
          { label: "活动报名", key: "content-activity-signup" },
        ],
      },
      {
        label: "优惠券管理",
        key: "content-coupon",
        children: [
          { label: "优惠券列表", key: "content-coupon-list" },
          { label: "发放记录", key: "content-coupon-send" },
        ],
      },
      {
        label: "红包管理",
        key: "content-redpacket",
        children: [
          { label: "红包列表", key: "content-redpacket-list" },
          { label: "领取记录", key: "content-redpacket-take" },
        ],
      },
      {
        label: "邀请管理",
        key: "content-invite",
        children: [
          { label: "邀请码管理", key: "content-invite-code" },
          { label: "邀请记录", key: "content-invite-record" },
        ],
      },
      {
        label: "分享管理",
        key: "content-share",
        children: [
          { label: "分享统计", key: "content-share-stats" },
          { label: "分享配置", key: "content-share-config" },
        ],
      },
      {
        label: "收藏管理",
        key: "content-favorite",
        children: [
          { label: "收藏列表", key: "content-favorite-list" },
          { label: "收藏统计", key: "content-favorite-stats" },
        ],
      },
      {
        label: "浏览管理",
        key: "content-browse",
        children: [
          { label: "浏览记录", key: "content-browse-record" },
          { label: "浏览统计", key: "content-browse-stats" },
        ],
      },
      {
        label: "下载管理",
        key: "content-download",
        children: [
          { label: "下载列表", key: "content-download-list" },
          { label: "下载统计", key: "content-download-stats" },
        ],
      },
      {
        label: "上传管理",
        key: "content-upload",
        children: [
          { label: "上传记录", key: "content-upload-record" },
          { label: "上传配置", key: "content-upload-config" },
        ],
      },
      {
        label: "存储管理",
        key: "content-storage",
        children: [
          { label: "存储空间", key: "content-storage-space" },
          { label: "存储配置", key: "content-storage-config" },
        ],
      },
      {
        label: "CDN管理",
        key: "content-cdn",
        children: [
          { label: "CDN配置", key: "content-cdn-config" },
          { label: "CDN统计", key: "content-cdn-stats" },
        ],
      },
      {
        label: "域名管理",
        key: "content-domain",
        children: [
          { label: "域名列表", key: "content-domain-list" },
          { label: "域名解析", key: "content-domain-dns" },
        ],
      },
      {
        label: "SSL管理",
        key: "content-ssl",
        children: [
          { label: "证书管理", key: "content-ssl-cert" },
          { label: "证书续签", key: "content-ssl-renew" },
        ],
      },
      {
        label: "防火墙管理",
        key: "content-firewall",
        children: [
          { label: "规则配置", key: "content-firewall-rule" },
          { label: "拦截记录", key: "content-firewall-log" },
        ],
      },
      {
        label: "监控管理",
        key: "content-monitor",
        children: [
          { label: "服务监控", key: "content-monitor-service" },
          { label: "告警配置", key: "content-monitor-alert" },
        ],
      },
      {
        label: "性能管理",
        key: "content-performance",
        children: [
          { label: "性能分析", key: "content-perf-analysis" },
          { label: "优化建议", key: "content-perf-suggest" },
        ],
      },
      {
        label: "版本管理",
        key: "content-version-mgr",
        children: [
          { label: "版本列表", key: "content-version-list" },
          { label: "版本对比", key: "content-version-compare" },
        ],
      },
      {
        label: "灰度管理",
        key: "content-gray",
        children: [
          { label: "灰度发布", key: "content-gray-release" },
          { label: "灰度策略", key: "content-gray-strategy" },
        ],
      },
      {
        label: "回滚管理",
        key: "content-rollback",
        children: [
          { label: "回滚记录", key: "content-rollback-record" },
          { label: "回滚配置", key: "content-rollback-config" },
        ],
      },
      {
        label: "审计管理",
        key: "content-audit-mgr",
        children: [
          { label: "审计日志", key: "content-audit-log" },
          { label: "审计报告", key: "content-audit-report" },
        ],
      },
    ],
  },
  {
    label: "商品管理",
    key: "product",
    icon: "🛒",
    children: [
      {
        label: "商品列表",
        key: "product-list",
        children: [
          { label: "全部商品", key: "product-all" },
          { label: "上架商品", key: "product-online" },
          { label: "下架商品", key: "product-offline" },
        ],
      },
      {
        label: "分类管理",
        key: "product-cat",
        children: [
          { label: "一级分类", key: "product-cat-1" },
          { label: "二级分类", key: "product-cat-2" },
        ],
      },
      { label: "品牌管理", key: "product-brand" },
      { label: "规格管理", key: "product-spec" },
      { label: "库存管理", key: "product-stock" },
    ],
  },
  {
    label: "订单管理",
    key: "order",
    icon: "📦",
    children: [
      { label: "订单列表", key: "order-list" },
      { label: "退款管理", key: "order-refund" },
      { label: "发货管理", key: "order-ship" },
      { label: "发票管理", key: "order-invoice" },
    ],
  },
  {
    label: "系统设置",
    key: "settings",
    icon: "⚙️",
    children: [
      {
        label: "基础设置",
        key: "settings-basic",
        children: [
          { label: "站点信息", key: "settings-site" },
          { label: "SEO 设置", key: "settings-seo" },
          { label: "备案信息", key: "settings-icp" },
        ],
      },
      {
        label: "安全设置",
        key: "settings-security",
        children: [
          { label: "登录安全", key: "settings-login" },
          { label: "数据加密", key: "settings-encrypt" },
          { label: "IP 白名单", key: "settings-ip" },
        ],
      },
      { label: "通知设置", key: "settings-notification" },
      { label: "备份恢复", key: "settings-backup" },
      { label: "操作日志", key: "settings-log" },
    ],
  },
  {
    label: "数据分析",
    key: "analytics",
    icon: "📈",
    children: [
      { label: "访问统计", key: "analytics-visit" },
      { label: "用户画像", key: "analytics-user" },
      { label: "转化分析", key: "analytics-convert" },
      { label: "报表导出", key: "analytics-report" },
      { label: "实时监控", key: "analytics-monitor" },
    ],
  },
  {
    label: "外观设置",
    key: "appearance",
    icon: "🎨",
    children: [
      {
        label: "主题设置",
        key: "appearance-theme",
        children: [
          { label: "主题色", key: "appearance-theme-color" },
          { label: "圆角风格", key: "appearance-theme-radius" },
        ],
      },
      {
        label: "快捷键设置",
        key: "appearance-shortcut",
        children: [{ label: "全局快捷键", key: "appearance-shortcut-global" }],
      },
    ],
  },
  { label: "消息中心", key: "message", icon: "💬" },
  { label: "帮助中心", key: "help", icon: "❓" },
];

// Menu state
const menuActiveBadge = ref("");

// Menu with images for image style demo (3-level structure)
const menuItemsWithImage = [
  {
    label: "采购管理",
    key: "procurement",
    icon: "🛒",
    children: [
      {
        label: "供应商管理",
        key: "suppliers",
        children: [
          { label: "供应商列表", key: "supplier-list" },
          { label: "新增供应商", key: "supplier-add" },
          { label: "供应商评价", key: "supplier-rating" },
          { label: "合同管理", key: "supplier-contract" },
        ],
      },
      {
        label: "采购订单",
        key: "purchase-orders",
        children: [
          { label: "订单列表", key: "order-list" },
          { label: "新建订单", key: "order-create" },
          { label: "订单审批", key: "order-approve" },
          { label: "入库记录", key: "order-warehouse" },
        ],
      },
      {
        label: "库存管理",
        key: "inventory",
        children: [
          { label: "库存查询", key: "inventory-query" },
          { label: "库存预警", key: "inventory-alert" },
          { label: "出入库记录", key: "inventory-log" },
          { label: "盘点管理", key: "inventory-check" },
        ],
      },
    ],
  },
  {
    label: "销售管理",
    key: "sales",
    icon: "💰",
    children: [
      {
        label: "客户管理",
        key: "customers",
        children: [
          { label: "客户列表", key: "customer-list" },
          { label: "新增客户", key: "customer-add" },
          { label: "客户分类", key: "customer-type" },
          { label: "客户跟进", key: "customer-follow" },
        ],
      },
      {
        label: "销售订单",
        key: "sales-orders",
        children: [
          { label: "订单列表", key: "sales-order-list" },
          { label: "新建订单", key: "sales-order-create" },
          { label: "订单跟踪", key: "sales-order-track" },
          { label: "发票管理", key: "sales-invoice" },
        ],
      },
      {
        label: "售后服务",
        key: "after-sales",
        children: [
          { label: "售后工单", key: "ticket-list" },
          { label: "退换货处理", key: "returns" },
          { label: "投诉处理", key: "complaints" },
          { label: "客户回访", key: "visits" },
        ],
      },
    ],
  },
  {
    label: "项目管理",
    key: "projects",
    icon: "📋",
    children: [
      {
        label: "项目列表",
        key: "project-list",
        children: [
          { label: "我负责的", key: "my-projects" },
          { label: "我参与的", key: "joined-projects" },
          { label: "全部项目", key: "all-projects" },
          { label: "已归档", key: "archived-projects" },
        ],
      },
      {
        label: "任务管理",
        key: "tasks",
        children: [
          { label: "我的任务", key: "my-tasks" },
          { label: "指派任务", key: "assigned-tasks" },
          { label: "��务看板", key: "task-board" },
          { label: "任务统计", key: "task-stats" },
        ],
      },
      {
        label: "团队管理",
        key: "team",
        children: [
          { label: "成员管理", key: "team-members" },
          { label: "角色权限", key: "team-roles" },
          { label: "部门管理", key: "team-dept" },
          { label: "考勤记录", key: "team-attendance" },
        ],
      },
    ],
  },
  {
    label: "系统设置",
    key: "settings",
    icon: "⚙️",
    children: [
      {
        label: "基本设置",
        key: "basic-settings",
        children: [
          { label: "企业信息", key: "company-info" },
          { label: "Logo设置", key: "logo-settings" },
          { label: "主题配置", key: "theme-settings" },
          { label: "语言设置", key: "language-settings" },
        ],
      },
      {
        label: "用户管理",
        key: "user-management",
        children: [
          { label: "用户列表", key: "user-list" },
          { label: "角色管理", key: "role-list" },
          { label: "权限配置", key: "permission-config" },
          { label: "操作日志", key: "operation-log" },
        ],
      },
      {
        label: "系统维护",
        key: "system-maintenance",
        children: [
          { label: "数据备份", key: "data-backup" },
          { label: "日志清理", key: "log-cleanup" },
          { label: "性能监控", key: "performance" },
          { label: "安全设置", key: "security-settings" },
        ],
      },
    ],
  },
];

// Menu with varied content lengths for waterfall demo
const menuItemsWithVariedContent = [
  {
    label: "内容管理",
    key: "content",
    icon: "📝",
    children: [
      {
        label: "文章管理",
        key: "articles",
        children: [
          { label: "全部文章", key: "all-articles" },
          { label: "写文章", key: "write-article" },
          { label: "草稿箱", key: "drafts" },
          { label: "分类管理", key: "categories" },
          { label: "标签管理", key: "tags" },
          { label: "回收站", key: "trash" },
        ],
      },
      {
        label: "多媒体",
        key: "media",
        children: [
          { label: "图片库", key: "images" },
          { label: "视频库", key: "videos" },
        ],
      },
      {
        label: "评论管理",
        key: "comments",
        children: [{ label: "全部评论", key: "all-comments" }],
      },
      {
        label: "页面管理",
        key: "pages",
        children: [
          { label: "静态页面", key: "static-pages" },
          { label: "模板管理", key: "page-templates" },
          { label: "页面发布", key: "page-publish" },
        ],
      },
      {
        label: "内容审核",
        key: "review",
        children: [
          { label: "待审核", key: "pending-review" },
          { label: "审核历史", key: "review-history" },
        ],
      },
      {
        label: "栏目管理",
        key: "columns",
        children: [
          { label: "栏目列表", key: "column-list" },
          { label: "栏目排序", key: "column-sort" },
          { label: "栏目模板", key: "column-templates" },
        ],
      },
      {
        label: "专题管理",
        key: "topics",
        children: [
          { label: "专题列表", key: "topic-list" },
          { label: "创建专题", key: "create-topic" },
          { label: "专题模板", key: "topic-templates" },
        ],
      },
      {
        label: "广告管理",
        key: "advertisements",
        children: [
          { label: "广告位管理", key: "ad-slots" },
          { label: "广告内容", key: "ad-content" },
          { label: "投放计划", key: "ad-schedule" },
        ],
      },
      {
        label: "友情链接",
        key: "friend-links",
        children: [
          { label: "链接列表", key: "link-list" },
          { label: "链接分类", key: "link-categories" },
          { label: "申请审核", key: "link-approval" },
        ],
      },
      {
        label: "公告管理",
        key: "announcements",
        children: [
          { label: "公告列表", key: "announcement-list" },
          { label: "发布公告", key: "publish-announcement" },
          { label: "公告历史", key: "announcement-history" },
        ],
      },
      {
        label: "问卷管理",
        key: "surveys",
        children: [
          { label: "问卷列表", key: "survey-list" },
          { label: "创建问卷", key: "create-survey" },
          { label: "数据统计", key: "survey-stats" },
        ],
      },
      {
        label: "表单管理",
        key: "forms",
        children: [
          { label: "表单列表", key: "form-list" },
          { label: "创建表单", key: "create-form" },
          { label: "提交记录", key: "form-submissions" },
          { label: "字段管理", key: "form-fields" },
        ],
      },
      {
        label: "知识库",
        key: "knowledge-base",
        children: [
          { label: "知识分类", key: "kb-categories" },
          { label: "知识条目", key: "kb-entries" },
          { label: "热门搜索", key: "kb-hot-search" },
        ],
      },
      {
        label: "下载中心",
        key: "downloads",
        children: [
          { label: "文件列表", key: "download-files" },
          { label: "分类管理", key: "download-categories" },
          { label: "下载统计", key: "download-stats" },
        ],
      },
      {
        label: "话题广场",
        key: "forum-topics",
        children: [
          { label: "话题列表", key: "forum-topic-list" },
          { label: "热门话题", key: "forum-hot-topics" },
          { label: "话题审核", key: "forum-topic-review" },
        ],
      },
      {
        label: "举报管理",
        key: "reports",
        children: [
          { label: "待处理举报", key: "pending-reports" },
          { label: "举报历史", key: "report-history" },
          { label: "举报规则", key: "report-rules" },
        ],
      },
      {
        label: "敏感词库",
        key: "sensitive-words",
        children: [
          { label: "词库列表", key: "word-list" },
          { label: "词库分类", key: "word-categories" },
          { label: "导入导出", key: "word-import-export" },
        ],
      },
      {
        label: "版本管理",
        key: "content-versions",
        children: [
          { label: "版本列表", key: "version-list" },
          { label: "版本对比", key: "version-diff" },
          { label: "版本回滚", key: "version-rollback" },
        ],
      },
      {
        label: "转载管理",
        key: "reposts",
        children: [
          { label: "转载来源", key: "repost-sources" },
          { label: "转载记录", key: "repost-records" },
          { label: "授权管理", key: "repost-licenses" },
        ],
      },
      {
        label: "投票管理",
        key: "polls",
        children: [
          { label: "投票列表", key: "poll-list" },
          { label: "创建投票", key: "create-poll" },
          { label: "投票结果", key: "poll-results" },
        ],
      },
      {
        label: "内容推荐",
        key: "recommendations",
        children: [
          { label: "推荐位管理", key: "rec-slots" },
          { label: "推荐规则", key: "rec-rules" },
          { label: "推荐效果", key: "rec-analytics" },
        ],
      },
      {
        label: "版权管理",
        key: "copyright",
        children: [
          { label: "版权声明", key: "copyright-claims" },
          { label: "侵权记录", key: "copyright-violations" },
          { label: "授权协议", key: "copyright-licenses" },
        ],
      },
    ],
  },
  {
    label: "数据分析",
    key: "analytics",
    icon: "📊",
    children: [
      {
        label: "实时数据",
        key: "realtime",
        children: [
          { label: "实时访客", key: "visitors" },
          { label: "实时流量", key: "traffic" },
          { label: "在线用户", key: "online" },
          { label: "热门页面", key: "hot-pages" },
          { label: "来源分析", key: "sources" },
        ],
      },
      {
        label: "报表中心",
        key: "reports",
        children: [
          { label: "日报", key: "daily-report" },
          { label: "周报", key: "weekly-report" },
          { label: "月报", key: "monthly-report" },
        ],
      },
      {
        label: "用户画像",
        key: "profiles",
        children: [
          { label: "用户属性", key: "user-attributes" },
          { label: "行为分析", key: "behavior" },
          { label: "留存分析", key: "retention" },
          { label: "漏斗分析", key: "funnel" },
          { label: "路径分析", key: "path-analysis" },
          { label: "用户分群", key: "segments" },
          { label: "人群洞察", key: "insights" },
          { label: "预测模型", key: "prediction" },
        ],
      },
      {
        label: "A/B实验",
        key: "ab-test",
        children: [
          { label: "实验管理", key: "experiments" },
          { label: "实验结果", key: "experiment-results" },
        ],
      },
      {
        label: "数据概览",
        key: "overview",
        children: [
          { label: "核心指标", key: "core-metrics" },
          { label: "趋势看板", key: "trend-dashboard" },
          { label: "数据地图", key: "data-map" },
        ],
      },
      {
        label: "事件分析",
        key: "events",
        children: [
          { label: "事件看板", key: "event-dashboard" },
          { label: "自定义事件", key: "custom-events" },
          { label: "事件流", key: "event-flow" },
        ],
      },
      {
        label: "转化分析",
        key: "conversion",
        children: [
          { label: "转化漏斗", key: "conv-funnel" },
          { label: "转化归因", key: "attribution" },
          { label: "转化路径", key: "conv-path" },
        ],
      },
      {
        label: "留存分析",
        key: "retention-analytics",
        children: [
          { label: "新增留存", key: "new-retention" },
          { label: "活跃留存", key: "active-retention" },
          { label: "功能留存", key: "feature-retention" },
        ],
      },
      {
        label: "分布分析",
        key: "distribution",
        children: [
          { label: "属性分布", key: "attr-distribution" },
          { label: "事件分布", key: "event-distribution" },
          { label: "频次分布", key: "freq-distribution" },
        ],
      },
      {
        label: "归因分析",
        key: "attribution-analysis",
        children: [
          { label: "渠道归因", key: "channel-attribution" },
          { label: "触点归因", key: "touchpoint-attribution" },
          { label: "营销归因", key: "marketing-attribution" },
        ],
      },
      {
        label: "页面分析",
        key: "page-analytics",
        children: [
          { label: "页面热力图", key: "heatmap" },
          { label: "页面流转", key: "page-flow" },
          { label: "页面性能", key: "page-performance" },
          { label: "落地页分析", key: "landing-pages" },
        ],
      },
      {
        label: "渠道分析",
        key: "channel-analysis",
        children: [
          { label: "渠道对比", key: "channel-compare" },
          { label: "渠道质量", key: "channel-quality" },
          { label: "渠道ROI", key: "channel-roi" },
        ],
      },
      {
        label: "广告分析",
        key: "ad-analytics",
        children: [
          { label: "投放效果", key: "ad-performance" },
          { label: "创意分析", key: "creative-analysis" },
          { label: "受众分析", key: "audience-analysis" },
        ],
      },
      {
        label: "推送分析",
        key: "push-analytics",
        children: [
          { label: "推送效果", key: "push-performance" },
          { label: "推送触达", key: "push-delivery" },
          { label: "推送转化", key: "push-conversion" },
        ],
      },
      {
        label: "错误监控",
        key: "error-monitor",
        children: [
          { label: "JS异常", key: "js-errors" },
          { label: "接口异常", key: "api-errors" },
          { label: "资源加载", key: "resource-errors" },
          { label: "崩溃分析", key: "crash-analysis" },
        ],
      },
      {
        label: "性能监控",
        key: "performance",
        children: [
          { label: "加载性能", key: "load-performance" },
          { label: "接口性能", key: "api-performance" },
          { label: "渲染性能", key: "render-performance" },
        ],
      },
      {
        label: "智能预警",
        key: "alerts",
        children: [
          { label: "预警规则", key: "alert-rules" },
          { label: "预警记录", key: "alert-history" },
          { label: "预警通知", key: "alert-notifications" },
        ],
      },
      {
        label: "数据看板",
        key: "dashboards",
        children: [
          { label: "我的看板", key: "my-dashboards" },
          { label: "共享看板", key: "shared-dashboards" },
          { label: "模板市场", key: "dashboard-templates" },
        ],
      },
      {
        label: "数据管理",
        key: "data-management",
        children: [
          { label: "数据接入", key: "data-integration" },
          { label: "数据质量", key: "data-quality" },
          { label: "元数据管理", key: "metadata" },
          { label: "数据字典", key: "data-dictionary" },
        ],
      },
      {
        label: "API服务",
        key: "api-service",
        children: [
          { label: "数据查询", key: "data-query" },
          { label: "数据导出", key: "data-export" },
          { label: "Webhook", key: "webhook" },
        ],
      },
      {
        label: "对比分析",
        key: "comparison",
        children: [
          { label: "版本对比", key: "version-compare" },
          { label: "时段对比", key: "period-compare" },
          { label: "群组对比", key: "group-compare" },
        ],
      },
    ],
  },
  {
    label: "系统监控",
    key: "monitor",
    icon: "🖥️",
    children: [
      {
        label: "服务器监控",
        key: "servers",
        children: [{ label: "CPU", key: "cpu" }],
      },
      {
        label: "服务状态",
        key: "services",
        children: [
          { label: "API 服务", key: "api" },
          { label: "数据库", key: "database" },
          { label: "缓存", key: "cache" },
          { label: "消息队列", key: "queue" },
        ],
      },
      {
        label: "告警管理",
        key: "alerts",
        children: [
          { label: "告警规则", key: "alert-rules" },
          { label: "告警记录", key: "alert-records" },
          { label: "告警联系人", key: "alert-contacts" },
        ],
      },
      {
        label: "日志管理",
        key: "logs",
        children: [
          { label: "操作日志", key: "operation-logs" },
          { label: "登录日志", key: "login-logs" },
        ],
      },
      {
        label: "性能分析",
        key: "performance",
        children: [
          { label: "响应时间", key: "response-time" },
          { label: "吞吐量", key: "throughput" },
          { label: "错误率", key: "error-rate" },
        ],
      },
      {
        label: "网络监控",
        key: "network",
        children: [
          { label: "带宽使用", key: "bandwidth" },
          { label: "连接数", key: "connections" },
          { label: "流量统计", key: "traffic-stats" },
        ],
      },
      {
        label: "磁盘监控",
        key: "disk",
        children: [
          { label: "磁盘空间", key: "disk-space" },
          { label: "IO 读写", key: "disk-io" },
          { label: "挂载点", key: "mount-points" },
        ],
      },
      {
        label: "内存监控",
        key: "memory",
        children: [
          { label: "内存使用率", key: "memory-usage" },
          { label: "交换分区", key: "swap" },
          { label: "内存泄漏", key: "memory-leak" },
        ],
      },
      {
        label: "进程管理",
        key: "processes",
        children: [
          { label: "进程列表", key: "process-list" },
          { label: "僵尸进程", key: "zombie-processes" },
          { label: "资源占用排行", key: "resource-ranking" },
        ],
      },
      {
        label: "定时任务",
        key: "cron",
        children: [
          { label: "任务列表", key: "cron-list" },
          { label: "执行记录", key: "cron-logs" },
          { label: "失败重试", key: "cron-retry" },
        ],
      },
      {
        label: "数据备份",
        key: "backup",
        children: [
          { label: "备份任务", key: "backup-tasks" },
          { label: "备份记录", key: "backup-records" },
          { label: "恢复管理", key: "backup-restore" },
        ],
      },
      {
        label: "安全审计",
        key: "security-audit",
        children: [
          { label: "漏洞扫描", key: "vuln-scan" },
          { label: "安全事件", key: "security-events" },
          { label: "合规检查", key: "compliance" },
        ],
      },
      {
        label: "容器监控",
        key: "containers",
        children: [
          { label: "容器列表", key: "container-list" },
          { label: "镜像管理", key: "images" },
          { label: "编排状态", key: "orchestration" },
        ],
      },
      {
        label: "证书管理",
        key: "certificates",
        children: [
          { label: "SSL 证书", key: "ssl-certs" },
          { label: "到期提醒", key: "cert-expiry" },
          { label: "证书签发", key: "cert-issuance" },
        ],
      },
      {
        label: "配置管理",
        key: "config-mgmt",
        children: [
          { label: "配置版本", key: "config-versions" },
          { label: "变更历史", key: "config-changes" },
          { label: "配置回滚", key: "config-rollback" },
          { label: "灰度发布", key: "config-canary" },
        ],
      },
      {
        label: "接口监控",
        key: "api-monitor",
        children: [
          { label: "接口健康", key: "api-health" },
          { label: "限流统计", key: "rate-limit" },
          { label: "熔断状态", key: "circuit-breaker" },
        ],
      },
      {
        label: "依赖服务",
        key: "dependencies",
        children: [
          { label: "第三方服务", key: "third-party" },
          { label: "服务拓扑", key: "topology" },
          { label: "依赖检测", key: "dep-check" },
        ],
      },
      {
        label: "部署管理",
        key: "deployment",
        children: [
          { label: "发布记录", key: "deploy-records" },
          { label: "回滚操作", key: "deploy-rollback" },
          { label: "环境管理", key: "environments" },
        ],
      },
      {
        label: "资源配额",
        key: "quotas",
        children: [
          { label: "配额分配", key: "quota-allocation" },
          { label: "使用统计", key: "quota-usage" },
          { label: "超限告警", key: "quota-alerts" },
        ],
      },
      {
        label: "链路追踪",
        key: "tracing",
        children: [
          { label: "调用链", key: "call-chain" },
          { label: "慢查询", key: "slow-queries" },
          { label: "跨服务追踪", key: "cross-service" },
        ],
      },
      {
        label: "数据大盘",
        key: "dashboards",
        children: [
          { label: "实时大屏", key: "realtime-screen" },
          { label: "历史趋势", key: "trends" },
          { label: "自定义看板", key: "custom-board" },
        ],
      },
    ],
  },
  {
    label: "配置中心",
    key: "config",
    icon: "⚙️",
    children: [
      {
        label: "基础配置",
        key: "base",
        children: [{ label: "站点设置", key: "site" }],
      },
      {
        label: "高级配置",
        key: "advanced",
        children: [
          { label: "权限设置", key: "permissions" },
          { label: "集成配置", key: "integrations" },
        ],
      },
      {
        label: "邮件配置",
        key: "email",
        children: [
          { label: "SMTP设置", key: "smtp" },
          { label: "邮件模板", key: "email-templates" },
          { label: "发送记录", key: "email-records" },
        ],
      },
      {
        label: "安全配置",
        key: "security",
        children: [
          { label: "IP白名单", key: "ip-whitelist" },
          { label: "密码策略", key: "password-policy" },
        ],
      },
      {
        label: "支付配置",
        key: "payment",
        children: [
          { label: "支付通道", key: "payment-channels" },
          { label: "退款规则", key: "refund-rules" },
          { label: "对账设置", key: "reconciliation" },
        ],
      },
      {
        label: "存储配置",
        key: "storage",
        children: [
          { label: "OSS设置", key: "oss" },
          { label: "CDN配置", key: "cdn" },
          { label: "文件限制", key: "file-limits" },
        ],
      },
      {
        label: "短信配置",
        key: "sms",
        children: [
          { label: "短信通道", key: "sms-channels" },
          { label: "签名管理", key: "sms-signatures" },
          { label: "模板管理", key: "sms-templates" },
        ],
      },
      {
        label: "日志配置",
        key: "logging",
        children: [
          { label: "日志级别", key: "log-levels" },
          { label: "日志保留", key: "log-retention" },
          { label: "审计日志", key: "audit-logs" },
        ],
      },
      {
        label: "缓存配置",
        key: "cache",
        children: [
          { label: "Redis设置", key: "redis" },
          { label: "缓存策略", key: "cache-policy" },
          { label: "缓存清理", key: "cache-purge" },
        ],
      },
      {
        label: "通知配置",
        key: "notification",
        children: [
          { label: "推送通道", key: "push-channels" },
          { label: "通知模板", key: "notification-templates" },
          { label: "免打扰设置", key: "dnd-rules" },
        ],
      },
      {
        label: "任务调度",
        key: "scheduler",
        children: [
          { label: "定时任务", key: "cron-jobs" },
          { label: "任务日志", key: "task-logs" },
          { label: "失败重试", key: "retry-policy" },
        ],
      },
      {
        label: "数据字典",
        key: "data-dict",
        children: [
          { label: "字典类型", key: "dict-types" },
          { label: "字典数据", key: "dict-data" },
          { label: "字典缓存", key: "dict-cache" },
        ],
      },
      {
        label: "国际化配置",
        key: "i18n",
        children: [
          { label: "语言管理", key: "languages" },
          { label: "翻译词条", key: "translations" },
          { label: "区域设置", key: "locale-settings" },
        ],
      },
      {
        label: "接口配置",
        key: "api",
        children: [
          { label: "接口限流", key: "api-rate-limit" },
          { label: "接口文档", key: "api-docs" },
          { label: "接口鉴权", key: "api-auth" },
        ],
      },
      {
        label: "水印配置",
        key: "watermark",
        children: [
          { label: "页面水印", key: "page-watermark" },
          { label: "文档水印", key: "doc-watermark" },
        ],
      },
      {
        label: "功能开关",
        key: "feature-flags",
        children: [
          { label: "开关列表", key: "flags-list" },
          { label: "灰度策略", key: "gray-rules" },
          { label: "开关日志", key: "flags-logs" },
        ],
      },
      {
        label: "地区配置",
        key: "region",
        children: [
          { label: "省市区管理", key: "area-tree" },
          { label: "邮编规则", key: "zip-rules" },
        ],
      },
      {
        label: "打印配置",
        key: "print",
        children: [
          { label: "打印模板", key: "print-templates" },
          { label: "打印机管理", key: "printers" },
          { label: "打印记录", key: "print-records" },
        ],
      },
      {
        label: "SEO配置",
        key: "seo",
        children: [
          { label: "元信息设置", key: "meta-settings" },
          { label: "站点地图", key: "sitemap" },
          { label: "robots配置", key: "robots" },
        ],
      },
      {
        label: "消息队列",
        key: "mq",
        children: [
          { label: "队列管理", key: "queue-manage" },
          { label: "死信队列", key: "dlq" },
          { label: "消费组", key: "consumer-groups" },
        ],
      },
      {
        label: "监控配置",
        key: "monitor",
        children: [
          { label: "告警规则", key: "alert-rules" },
          { label: "健康检查", key: "health-check" },
          { label: "指标采集", key: "metrics" },
        ],
      },
    ],
  },
  {
    label: "财务管理",
    key: "finance",
    icon: "💰",
    children: [
      {
        label: "资金管理",
        key: "funds",
        children: [
          { label: "账户总览", key: "account-overview" },
          { label: "资金流水", key: "cash-flow" },
          { label: "银行对账", key: "bank-reconciliation" },
          { label: "资金预测", key: "fund-forecast" },
          { label: "资金调拨", key: "fund-transfer" },
          { label: "资金归集", key: "fund-pooling" },
          { label: "对外付款", key: "outbound-payment" },
        ],
      },
      {
        label: "预算管理",
        key: "budget",
        children: [
          { label: "预算编制", key: "budget-plan" },
          { label: "预算执行", key: "budget-exec" },
        ],
      },
      {
        label: "税务管理",
        key: "tax",
        children: [{ label: "纳税申报", key: "tax-filing" }],
      },
      {
        label: "应收管理",
        key: "receivable",
        children: [
          { label: "应收账款", key: "accounts-receivable" },
          { label: "收款计划", key: "collection-plan" },
          { label: "收款核销", key: "collection-writeoff" },
          { label: "账龄分析", key: "aging-analysis" },
        ],
      },
      {
        label: "应付管理",
        key: "payable",
        children: [
          { label: "应付账款", key: "accounts-payable" },
          { label: "付款计划", key: "payment-plan" },
          { label: "付款审批", key: "payment-approval" },
          { label: "付款核销", key: "payment-writeoff" },
        ],
      },
      {
        label: "费用管理",
        key: "expense",
        children: [
          { label: "费用报销", key: "expense-reimbursement" },
          { label: "费用标准", key: "expense-standard" },
          { label: "费用分析", key: "expense-analysis" },
        ],
      },
      {
        label: "发票管理",
        key: "invoice",
        children: [
          { label: "销项发票", key: "output-invoice" },
          { label: "进项发票", key: "input-invoice" },
          { label: "发票验真", key: "invoice-verify" },
          { label: "发票勾选", key: "invoice-select" },
        ],
      },
      {
        label: "固定资产",
        key: "fixed-asset",
        children: [
          { label: "资产登记", key: "asset-register" },
          { label: "资产折旧", key: "asset-depreciation" },
          { label: "资产盘点", key: "asset-inventory" },
          { label: "资产处置", key: "asset-disposal" },
        ],
      },
      {
        label: "成本管理",
        key: "cost",
        children: [
          { label: "成本归集", key: "cost-collection" },
          { label: "成本分摊", key: "cost-allocation" },
          { label: "成本分析", key: "cost-analysis" },
        ],
      },
      {
        label: "总账管理",
        key: "general-ledger",
        children: [
          { label: "凭证管理", key: "voucher-manage" },
          { label: "凭证审核", key: "voucher-audit" },
          { label: "期末结账", key: "period-close" },
          { label: "科目余额", key: "account-balance" },
        ],
      },
      {
        label: "报表中心",
        key: "report",
        children: [
          { label: "资产负债表", key: "balance-sheet" },
          { label: "利润表", key: "income-statement" },
          { label: "现金流量表", key: "cashflow-statement" },
        ],
      },
      {
        label: "合同财务",
        key: "contract-finance",
        children: [
          { label: "合同收款", key: "contract-receipt" },
          { label: "合同付款", key: "contract-payment" },
          { label: "合同结算", key: "contract-settlement" },
        ],
      },
      {
        label: "薪酬管理",
        key: "payroll",
        children: [
          { label: "工资核算", key: "salary-calc" },
          { label: "社保公积金", key: "social-insurance" },
          { label: "个税计算", key: "individual-tax" },
          { label: "工资发放", key: "salary-payment" },
        ],
      },
      {
        label: "往来对账",
        key: "intercompany",
        children: [
          { label: "客户对账", key: "customer-reconciliation" },
          { label: "供应商对账", key: "vendor-reconciliation" },
          { label: "内部对账", key: "internal-reconciliation" },
        ],
      },
      {
        label: "票据管理",
        key: "bill",
        children: [
          { label: "应收票据", key: "receivable-bill" },
          { label: "应付票据", key: "payable-bill" },
          { label: "票据贴现", key: "bill-discount" },
        ],
      },
      {
        label: "财务审批",
        key: "finance-approval",
        children: [
          { label: "报销审批", key: "reimburse-approval" },
          { label: "付款审批", key: "finance-payment-approval" },
          { label: "借款审批", key: "loan-approval" },
        ],
      },
      {
        label: "项目核算",
        key: "project-accounting",
        children: [
          { label: "项目收入", key: "project-revenue" },
          { label: "项目成本", key: "project-cost" },
          { label: "项目利润", key: "project-profit" },
        ],
      },
      {
        label: "经营分析",
        key: "business-analysis",
        children: [
          { label: "收入分析", key: "revenue-analysis" },
          { label: "利润分析", key: "profit-analysis" },
          { label: "指标监控", key: "kpi-monitor" },
          { label: "预警管理", key: "early-warning" },
        ],
      },
      {
        label: "融资管理",
        key: "financing",
        children: [
          { label: "贷款管理", key: "loan-manage" },
          { label: "授信管理", key: "credit-manage" },
          { label: "利息计算", key: "interest-calc" },
        ],
      },
      {
        label: "保证金管理",
        key: "deposit",
        children: [
          { label: "保证金收付", key: "deposit-payment" },
          { label: "保证金台账", key: "deposit-ledger" },
          { label: "保证金到期", key: "deposit-maturity" },
        ],
      },
      {
        label: "财务设置",
        key: "finance-setting",
        children: [
          { label: "会计科目", key: "accounting-subject" },
          { label: "核算规则", key: "accounting-rule" },
          { label: "币种汇率", key: "currency-rate" },
          { label: "财务期间", key: "fiscal-period" },
        ],
      },
    ],
  },
  {
    label: "人力资源",
    key: "hr",
    icon: "👥",
    children: [
      {
        label: "组织架构",
        key: "org",
        children: [
          { label: "部门管理", key: "departments" },
          { label: "岗位管理", key: "positions" },
          { label: "编制管理", key: "headcount" },
        ],
      },
      {
        label: "员工管理",
        key: "employees",
        children: [
          { label: "员工档案", key: "profiles" },
          { label: "入职管理", key: "onboarding" },
          { label: "离职管理", key: "offboarding" },
          { label: "员工变动", key: "transfers" },
        ],
      },
      {
        label: "考勤管理",
        key: "attendance",
        children: [
          { label: "打卡记录", key: "punch-records" },
          { label: "请假审批", key: "leave" },
          { label: "加班管理", key: "overtime" },
          { label: "出差管理", key: "travel" },
          { label: "排班管理", key: "scheduling" },
          { label: "考勤统计", key: "attendance-stats" },
        ],
      },
      {
        label: "薪酬福利",
        key: "payroll",
        children: [{ label: "工资管理", key: "salary" }],
      },
      {
        label: "招聘管理",
        key: "recruitment",
        children: [
          { label: "招聘需求", key: "recruit-requests" },
          { label: "职位发布", key: "job-postings" },
          { label: "简历管理", key: "resumes" },
          { label: "面试安排", key: "interviews" },
        ],
      },
      {
        label: "培训管理",
        key: "training",
        children: [
          { label: "培训计划", key: "training-plans" },
          { label: "课程管理", key: "courses" },
          { label: "培训记录", key: "training-records" },
        ],
      },
      {
        label: "绩效管理",
        key: "performance",
        children: [
          { label: "考核模板", key: "perf-templates" },
          { label: "绩效考核", key: "perf-reviews" },
          { label: "绩效结果", key: "perf-results" },
        ],
      },
      {
        label: "社保公积金",
        key: "social-insurance",
        children: [
          { label: "社保缴纳", key: "social-payments" },
          { label: "公积金管理", key: "housing-fund" },
          { label: "参保变更", key: "insurance-changes" },
        ],
      },
      {
        label: "福利管理",
        key: "benefits",
        children: [
          { label: "福利方案", key: "benefit-plans" },
          { label: "福利发放", key: "benefit-distributions" },
          { label: "节日福利", key: "holiday-benefits" },
        ],
      },
      {
        label: "合同管理",
        key: "contracts",
        children: [
          { label: "劳动合同", key: "labor-contracts" },
          { label: "续签管理", key: "contract-renewals" },
          { label: "到期提醒", key: "contract-expiry" },
        ],
      },
      {
        label: "档案管理",
        key: "archives",
        children: [
          { label: "人事档案", key: "hr-archives" },
          { label: "证书管理", key: "certificates" },
          { label: "文档借阅", key: "doc-borrow" },
        ],
      },
      {
        label: "奖惩管理",
        key: "rewards-penalties",
        children: [
          { label: "奖励记录", key: "reward-records" },
          { label: "处罚记录", key: "penalty-records" },
          { label: "申诉管理", key: "appeals" },
        ],
      },
      {
        label: "人才盘点",
        key: "talent-review",
        children: [
          { label: "人才画像", key: "talent-profiles" },
          { label: "九宫格评估", key: "nine-box" },
          { label: "继任计划", key: "succession" },
        ],
      },
      {
        label: "员工关怀",
        key: "employee-care",
        children: [
          { label: "满意度调查", key: "satisfaction-survey" },
          { label: "心理辅导", key: "counseling" },
          { label: "关怀活动", key: "care-activities" },
        ],
      },
      {
        label: "人事审批",
        key: "hr-approvals",
        children: [
          { label: "转正审批", key: "probation-approval" },
          { label: "调岗审批", key: "transfer-approval" },
          { label: "离职审批", key: "resign-approval" },
        ],
      },
      {
        label: "报表统计",
        key: "hr-reports",
        children: [
          { label: "人员统计", key: "headcount-stats" },
          { label: "流动分析", key: "turnover-analysis" },
          { label: "薪酬报表", key: "payroll-reports" },
        ],
      },
      {
        label: "制度管理",
        key: "policies",
        children: [
          { label: "规章制度", key: "regulations" },
          { label: "员工手册", key: "handbook" },
          { label: "制度发布", key: "policy-publish" },
        ],
      },
      {
        label: "外籍管理",
        key: "foreign-staff",
        children: [
          { label: "签证管理", key: "visa-management" },
          { label: "工作许可", key: "work-permits" },
          { label: "居留管理", key: "residence" },
        ],
      },
      {
        label: "劳动合规",
        key: "labor-compliance",
        children: [
          { label: "合规检查", key: "compliance-checks" },
          { label: "风险预警", key: "risk-alerts" },
          { label: "劳动争议", key: "labor-disputes" },
        ],
      },
      {
        label: "预算管理",
        key: "hr-budget",
        children: [
          { label: "人力预算", key: "headcount-budget" },
          { label: "薪酬预算", key: "salary-budget" },
          { label: "预算执行", key: "budget-execution" },
        ],
      },
      {
        label: "自助服务",
        key: "self-service",
        children: [
          { label: "证明开具", key: "cert-issuance" },
          { label: "信息变更", key: "info-changes" },
          { label: "工资条", key: "pay-slips" },
          { label: "年假查询", key: "annual-leave" },
        ],
      },
    ],
  },
];

// Menu with badges for badge demo
const menuItemsWithBadge: MenuRenderItem[] = [
  {
    label: "消息通知",
    key: "notification",
    icon: "🔔",
    badge: 12,
    badgeType: "danger",
    children: [
      { label: "系统消息", key: "noti-system", badge: 5, badgeType: "primary" },
      { label: "用户消息", key: "noti-user", badge: 3, badgeType: "warning" },
      { label: "订单提醒", key: "noti-order", badge: "99+", badgeType: "danger" },
      { label: "评论通知", key: "noti-comment", badge: 0 },
    ],
  },
  {
    label: "待办事项",
    key: "todo",
    icon: "📋",
    badge: 7,
    badgeType: "warning",
    children: [
      { label: "审批等待", key: "todo-approve", badge: 2, badgeType: "danger" },
      { label: "任务提醒", key: "todo-task", badge: 4, badgeType: "warning" },
      { label: "日程提醒", key: "todo-schedule", badge: 1, badgeType: "info" },
      { label: "已过期", key: "todo-expired", badge: 0 },
    ],
  },
  {
    label: "订单管理",
    key: "order",
    icon: "📦",
    badge: 28,
    badgeType: "success",
    children: [
      { label: "待付款", key: "order-pending", badge: 5, badgeType: "warning" },
      { label: "待发货", key: "order-ship", badge: 8, badgeType: "danger" },
      { label: "待收货", key: "order-receive", badge: 10, badgeType: "info" },
      { label: "已完成", key: "order-done", badge: 5, badgeType: "success" },
    ],
  },
  {
    label: "库存预警",
    key: "stock",
    icon: "⚠️",
    badge: 3,
    badgeType: "danger",
    children: [
      { label: "缺货商品", key: "stock-out", badge: 1, badgeType: "danger" },
      { label: "库存不足", key: "stock-low", badge: 2, badgeType: "warning" },
      { label: "库存充足", key: "stock-enough", badge: 0 },
    ],
  },
  {
    label: "报表统计",
    key: "report",
    icon: "📊",
    children: [
      { label: "销售报表", key: "report-sales" },
      { label: "流量分析", key: "report-traffic" },
      { label: "用户统计", key: "report-user" },
    ],
  },
  {
    label: "系统设置",
    key: "settings",
    icon: "⚙️",
    children: [
      { label: "基础设置", key: "settings-basic" },
      { label: "高级设置", key: "settings-advanced" },
    ],
  },
];

// Enhanced component state
const selectSearch = ref("");
const selectMulti = ref<string[]>([]);
const selectGroup = ref("");
const selectGroupOptions = [
  {
    label: "热门城市",
    options: [
      { label: "北京", value: "bj" },
      { label: "上海", value: "sh" },
      { label: "广州", value: "gz" },
    ],
  },
  {
    label: "其他城市",
    options: [
      { label: "深圳", value: "sz" },
      { label: "杭州", value: "hz" },
    ],
  },
];

const tableColumnsEnhanced = [
  { title: "姓名", key: "name", width: "100px", fixed: "left" as const },
  { title: "年龄", key: "age", width: "80px", align: "center" as const },
  { title: "城市", key: "city" },
  { title: "职位", key: "role" },
  { title: "邮箱", key: "email" },
];

const treeLazyNodes = [
  { key: "lazy-1", title: "懒加载节点 1", isLeaf: false },
  { key: "lazy-2", title: "懒加载节点 2", isLeaf: false },
];

async function treeLoadFunction(node: { key: string; title: string }) {
  return new Promise<{ key: string; title: string }[]>((resolve) => {
    setTimeout(() => {
      resolve([
        { key: `${node.key}-child-1`, title: `${node.title} - 子节点 1` },
        { key: `${node.key}-child-2`, title: `${node.title} - 子节点 2` },
      ]);
    }, 500);
  });
}

// Upload state — 用组件官方类型（自建同形字面量会漏 uid/size，TS2322）
const uploadFiles = ref<UploadFile[]>([]);

// Cascader multi state
const cascaderMultiValue = ref<string[][]>([]);

// DatePicker states
const monthPickerValue = ref("");
const yearPickerValue = ref("");

// Image preview state
const imagePreviewUrls = [
  "https://api.dicebear.com/7.x/avataaars/svg?seed=Felix",
  "https://api.dicebear.com/7.x/avataaars/svg?seed=Aneka",
  "https://api.dicebear.com/7.x/avataaars/svg?seed=Zoe",
  "https://api.dicebear.com/7.x/avataaars/svg?seed=Jack",
];

// Virtual scroll table state
const virtualTableColumns = [
  { title: "ID", key: "id", width: "60px" },
  { title: "姓名", key: "name", width: "100px" },
  { title: "年龄", key: "age", width: "80px", align: "center" as const },
  { title: "城市", key: "city" },
  { title: "职位", key: "role" },
  { title: "邮箱", key: "email" },
];
const virtualTableData = Array.from({ length: 50000 }, (_, i) => ({
  id: i + 1,
  name: `用户${i + 1}`,
  age: 20 + (i % 40),
  city: ["北京", "上海", "广州", "深圳", "杭州", "成都", "武汉", "南京", "重庆", "西安"][i % 10],
  role: ["前端工程师", "后端工程师", "设计师", "产品经理", "测试工程师", "运维工程师"][i % 6],
  email: `user${i + 1}@example.com`,
}));

const anchorItems = [
  { title: "基本介绍", href: "#basic" },
  {
    title: "组件列表",
    href: "#components",
    children: [
      { title: "基础组件", href: "#base" },
      { title: "表单组件", href: "#form" },
    ],
  },
  { title: "使用指南", href: "#guide" },
];

// New component state
const dateRangeValue = ref<[string, string]>(["", ""]);
const checkboxGroupValue = ref<string[]>(["a"]);
const checkboxGroupOptions = [
  { label: "选项 A", value: "a" },
  { label: "选项 B", value: "b" },
  { label: "选项 C", value: "c" },
];
const radioGroupValue = ref("a");
const radioGroupOptions = [
  { label: "选项 A", value: "a" },
  { label: "选项 B", value: "b" },
  { label: "选项 C", value: "c" },
];
const transferValue = ref<string[]>(["1", "3"]);
const transferData = [
  { label: "选项 1", value: "1" },
  { label: "选项 2", value: "2" },
  { label: "选项 3", value: "3" },
  { label: "选项 4", value: "4" },
  { label: "选项 5", value: "5" },
];

// Layout state
const layoutCollapsed = ref(false);
const layoutActiveKey = ref("dashboard");
const layoutActiveTab = ref("home");
const layoutMenuItems: MenuItem[] = [
  // — 仪表盘：有前缀图标 + 6字长标签 —
  {
    key: "dashboard",
    label: "仪表盘",
    icon: "📊",
    children: [
      {
        key: "dash-overview",
        label: "数据概览",
        children: [
          { key: "dash-overview-realtime", label: "实时数据监控" },
          { key: "dash-overview-trend", label: "趋势分析图" },
          { key: "dash-overview-compare", label: "同比环比对比" },
          { key: "dash-overview-ranking", label: "排行榜数据" },
          { key: "dash-overview-alert", label: "异常预警列表" },
          { key: "dash-overview-export", label: "数据导出报表" },
          { key: "dash-overview-custom", label: "自定义看板" },
          { key: "dash-overview-share", label: "看板分享设置" },
          { key: "dash-overview-history", label: "历史数据查询" },
          { key: "dash-overview-refresh", label: "自动刷新配置" },
        ],
      },
      {
        key: "dash-charts",
        label: "图表配置",
        children: [
          { key: "dash-charts-line", label: "折线图配置" },
          { key: "dash-charts-bar", label: "柱状图配置" },
          { key: "dash-charts-pie", label: "饼图配置" },
          { key: "dash-charts-scatter", label: "散点图配置" },
          { key: "dash-charts-radar", label: "雷达图配置" },
          { key: "dash-charts-funnel", label: "漏斗图配置" },
          { key: "dash-charts-gauge", label: "仪表盘配置" },
          { key: "dash-charts-map", label: "地图配置" },
          { key: "dash-charts-treemap", label: "矩形树图配置" },
          { key: "dash-charts-sankey", label: "桑基图配置" },
        ],
      },
      {
        key: "dash-reports",
        label: "报表管理",
        children: [
          { key: "dash-reports-daily", label: "日报生成" },
          { key: "dash-reports-weekly", label: "周报生成" },
          { key: "dash-reports-monthly", label: "月报生成" },
          { key: "dash-reports-quarterly", label: "季报生成" },
          { key: "dash-reports-yearly", label: "年报生成" },
          { key: "dash-reports-custom", label: "自定义报表" },
          { key: "dash-reports-schedule", label: "定时报表推送" },
          { key: "dash-reports-template", label: "报表模板管理" },
          { key: "dash-reports-history", label: "历史报表查询" },
          { key: "dash-reports-download", label: "报表下载中心" },
        ],
      },
    ],
  },
  // — 内容管理：有前缀图标 + 内容管理 —
  {
    key: "content",
    label: "内容管理",
    icon: "📝",
    children: [
      {
        key: "content-articles",
        label: "文章管理",
        children: [
          { key: "content-articles-list", label: "文章列表" },
          { key: "content-articles-publish", label: "发布文章" },
          { key: "content-articles-draft", label: "草稿箱" },
          { key: "content-articles-review", label: "审核中" },
          { key: "content-articles-recycle", label: "回收站" },
          { key: "content-articles-category", label: "分类管理" },
          { key: "content-articles-tag", label: "标签管理" },
          { key: "content-articles-batch", label: "批量操作" },
          { key: "content-articles-import", label: "文章导入" },
          { key: "content-articles-export", label: "文章导出" },
        ],
      },
      {
        key: "content-media",
        label: "媒体库",
        children: [
          { key: "content-media-images", label: "图片管理" },
          { key: "content-media-videos", label: "视频管理" },
          { key: "content-media-audio", label: "音频管理" },
          { key: "content-media-docs", label: "文档管理" },
          { key: "content-media-upload", label: "批量上传" },
          { key: "content-media-compress", label: "图片压缩" },
          { key: "content-media-watermark", label: "水印设置" },
          { key: "content-media-cdn", label: "CDN配置" },
          { key: "content-media-space", label: "存储空间" },
          { key: "content-media-recycle", label: "媒体回收站" },
        ],
      },
      {
        key: "content-comments",
        label: "评论管理",
        children: [
          { key: "content-comments-pending", label: "待审核" },
          { key: "content-comments-approved", label: "已通过" },
          { key: "content-comments-rejected", label: "已拒绝" },
          { key: "content-comments-spam", label: "垃圾评论" },
          { key: "content-comments-keywords", label: "关键词过滤" },
          { key: "content-comments-blacklist", label: "黑名单管理" },
          { key: "content-comments-reply", label: "自动回复" },
          { key: "content-comments-notify", label: "通知设置" },
          { key: "content-comments-stats", label: "评论统计" },
          { key: "content-comments-export", label: "评论导出" },
        ],
      },
    ],
  },
  // — 订单管理：有前缀图标 + 订单管理 —
  {
    key: "orders",
    label: "订单管理",
    icon: "📦",
    children: [
      {
        key: "orders-list",
        label: "订单列表",
        children: [
          { key: "orders-list-all", label: "全部订单" },
          { key: "orders-list-pending", label: "待付款" },
          { key: "orders-list-paid", label: "已付款" },
          { key: "orders-list-shipped", label: "已发货" },
          { key: "orders-list-completed", label: "已完成" },
          { key: "orders-list-cancelled", label: "已取消" },
          { key: "orders-list-refunding", label: "退款中" },
          { key: "orders-list-refunded", label: "已退款" },
          { key: "orders-list-closed", label: "已关闭" },
          { key: "orders-list-export", label: "订单导出" },
        ],
      },
      {
        key: "orders-refund",
        label: "退款管理",
        children: [
          { key: "orders-refund-pending", label: "待审核退款" },
          { key: "orders-refund-approved", label: "已审核退款" },
          { key: "orders-refund-processing", label: "退款处理中" },
          { key: "orders-refund-completed", label: "退款完成" },
          { key: "orders-refund-rejected", label: "退款拒绝" },
          { key: "orders-refund-rules", label: "退款规则" },
          { key: "orders-refund-auto", label: "自动退款" },
          { key: "orders-refund-appeal", label: "退款申诉" },
          { key: "orders-refund-stats", label: "退款统计" },
          { key: "orders-refund-export", label: "退款导出" },
        ],
      },
      {
        key: "orders-logistics",
        label: "物流管理",
        children: [
          { key: "orders-logistics-tracking", label: "物流跟踪" },
          { key: "orders-logistics-companies", label: "物流公司" },
          { key: "orders-logistics-templates", label: "运费模板" },
          { key: "orders-logistics-areas", label: "配送区域" },
          { key: "orders-logistics-rules", label: "配送规则" },
          { key: "orders-logistics-auto", label: "自动发货" },
          { key: "orders-logistics-print", label: "电子面单" },
          { key: "orders-logistics-batch", label: "批量发货" },
          { key: "orders-logistics-stats", label: "物流统计" },
          { key: "orders-logistics-complaints", label: "物流投诉" },
        ],
      },
    ],
  },
  // — 用户管理：有前缀图标 + 3字短标签 —
  {
    key: "users",
    label: "用户管理",
    icon: "👥",
    children: [
      {
        key: "users-list",
        label: "用户列表",
        children: [
          { key: "users-list-all", label: "全部用户" },
          { key: "users-list-active", label: "活跃用户" },
          { key: "users-list-inactive", label: "不活跃用户" },
          { key: "users-list-banned", label: "封禁用户" },
          { key: "users-list-vip", label: "VIP用户" },
          { key: "users-list-new", label: "新注册用户" },
          { key: "users-list-export", label: "用户导出" },
          { key: "users-list-import", label: "用户导入" },
          { key: "users-list-search", label: "高级搜索" },
          { key: "users-list-stats", label: "用户统计" },
        ],
      },
      {
        key: "users-roles",
        label: "角色管理",
        children: [
          { key: "users-roles-list", label: "角色列表" },
          { key: "users-roles-create", label: "创建角色" },
          { key: "users-roles-permissions", label: "权限配置" },
          { key: "users-roles-assign", label: "分配用户" },
          { key: "users-roles-template", label: "角色模板" },
          { key: "users-roles-import", label: "导入角色" },
          { key: "users-roles-export", label: "导出角色" },
          { key: "users-roles-history", label: "变更历史" },
          { key: "users-roles-audit", label: "权限审计" },
          { key: "users-roles-stats", label: "角色统计" },
        ],
      },
      {
        key: "users-profile",
        label: "用户详情",
        children: [
          { key: "users-profile-basic", label: "基本信息" },
          { key: "users-profile-security", label: "安全设置" },
          { key: "users-profile-activity", label: "活动记录" },
          { key: "users-profile-orders", label: "订单记录" },
          { key: "users-profile-points", label: "积分记录" },
          { key: "users-profile-coupons", label: "优惠券" },
          { key: "users-profile-address", label: "收货地址" },
          { key: "users-profile-preferences", label: "偏好设置" },
          { key: "users-profile-feedback", label: "反馈记录" },
          { key: "users-profile-ban", label: "封禁操作" },
        ],
      },
    ],
  },
  // — 数据分析：有前缀图标 + 数据分析 —
  {
    key: "analytics",
    label: "数据分析",
    icon: "📈",
    children: [
      {
        key: "analytics-overview",
        label: "数据概览",
        children: [
          { key: "analytics-overview-realtime", label: "实时数据" },
          { key: "analytics-overview-daily", label: "日报数据" },
          { key: "analytics-overview-weekly", label: "周报数据" },
          { key: "analytics-overview-monthly", label: "月报数据" },
          { key: "analytics-overview-yearly", label: "年报数据" },
          { key: "analytics-overview-compare", label: "对比分析" },
          { key: "analytics-overview-trend", label: "趋势分析" },
          { key: "analytics-overview-forecast", label: "预测分析" },
          { key: "analytics-overview-export", label: "数据导出" },
          { key: "analytics-overview-custom", label: "自定义报表" },
        ],
      },
      {
        key: "analytics-users",
        label: "用户分析",
        children: [
          { key: "analytics-users-uv", label: "UV分析" },
          { key: "analytics-users-pv", label: "PV分析" },
          { key: "analytics-users-retention", label: "留存分析" },
          { key: "analytics-users-flow", label: "流量来源" },
          { key: "analytics-users-behavior", label: "行为路径" },
          { key: "analytics-users-portrait", label: "用户画像" },
          { key: "analytics-users-lifecycle", label: "生命周期" },
          { key: "analytics-users-churn", label: "流失分析" },
          { key: "analytics-users-value", label: "价值分析" },
          { key: "analytics-users-segment", label: "用户分群" },
        ],
      },
      {
        key: "analytics-business",
        label: "业务分析",
        children: [
          { key: "analytics-business-sales", label: "销售分析" },
          { key: "analytics-business-product", label: "商品分析" },
          { key: "analytics-business-order", label: "订单分析" },
          { key: "analytics-business-revenue", label: "营收分析" },
          { key: "analytics-business-profit", label: "利润分析" },
          { key: "analytics-business-conversion", label: "转化分析" },
          { key: "analytics-business-funnel", label: "漏斗分析" },
          { key: "analytics-business-cohort", label: "队列分析" },
          { key: "analytics-business-abtest", label: "A/B测试" },
          { key: "analytics-business-custom", label: "自定义分析" },
        ],
      },
    ],
  },
  // — 站内消息：有后缀 extra 标签 —
  {
    key: "messages",
    label: "站内消息",
    icon: "💬",
    extra: "new",
    badge: 12,
    children: [
      {
        key: "messages-inbox",
        label: "收件箱",
        children: [
          { key: "messages-inbox-all", label: "全部消息" },
          { key: "messages-inbox-unread", label: "未读消息" },
          { key: "messages-inbox-important", label: "重要消息" },
          { key: "messages-inbox-system", label: "系统通知" },
          { key: "messages-inbox-order", label: "订单消息" },
          { key: "messages-inbox-promotion", label: "促销消息" },
          { key: "messages-inbox-follow", label: "关注消息" },
          { key: "messages-inbox-comment", label: "评论消息" },
          { key: "messages-inbox-like", label: "点赞消息" },
          { key: "messages-inbox-share", label: "分享消息" },
        ],
      },
      {
        key: "messages-sent",
        label: "已发送",
        children: [
          { key: "messages-sent-all", label: "全部已发送" },
          { key: "messages-sent-success", label: "发送成功" },
          { key: "messages-sent-failed", label: "发送失败" },
          { key: "messages-sent-pending", label: "发送中" },
          { key: "messages-sent-scheduled", label: "定时发送" },
          { key: "messages-sent-draft", label: "草稿箱" },
          { key: "messages-sent-template", label: "消息模板" },
          { key: "messages-sent-batch", label: "批量发送" },
          { key: "messages-sent-history", label: "发送历史" },
          { key: "messages-sent-stats", label: "发送统计" },
        ],
      },
      {
        key: "messages-settings",
        label: "消息设置",
        children: [
          { key: "messages-settings-notify", label: "通知设置" },
          { key: "messages-settings-email", label: "邮件设置" },
          { key: "messages-settings-sms", label: "短信设置" },
          { key: "messages-settings-push", label: "推送设置" },
          { key: "messages-settings-wechat", label: "微信设置" },
          { key: "messages-settings-webhook", label: "Webhook设置" },
          { key: "messages-settings-frequency", label: "频率限制" },
          { key: "messages-settings-keywords", label: "关键词过滤" },
          { key: "messages-settings-blacklist", label: "黑名单" },
          { key: "messages-settings-whitelist", label: "白名单" },
        ],
      },
    ],
  },
  // — 任务中心：有后缀 extra 标签 —
  {
    key: "tasks",
    label: "任务中心",
    icon: "✅",
    extra: "进行中",
    children: [
      {
        key: "tasks-list",
        label: "任务列表",
        children: [
          { key: "tasks-list-all", label: "全部任务" },
          { key: "tasks-list-pending", label: "待处理" },
          { key: "tasks-list-processing", label: "处理中" },
          { key: "tasks-list-completed", label: "已完成" },
          { key: "tasks-list-cancelled", label: "已取消" },
          { key: "tasks-list-overdue", label: "已逾期" },
          { key: "tasks-list-my", label: "我的任务" },
          { key: "tasks-list-assigned", label: "指派给我" },
          { key: "tasks-list-created", label: "我创建的" },
          { key: "tasks-list-followed", label: "我关注的" },
        ],
      },
      {
        key: "tasks-create",
        label: "创建任务",
        children: [
          { key: "tasks-create-simple", label: "简单任务" },
          { key: "tasks-create-detailed", label: "详细任务" },
          { key: "tasks-create-recurring", label: "周期任务" },
          { key: "tasks-create-template", label: "从模板创建" },
          { key: "tasks-create-import", label: "批量导入" },
          { key: "tasks-create-assign", label: "指派成员" },
          { key: "tasks-create-deadline", label: "设置截止时间" },
          { key: "tasks-create-priority", label: "设置优先级" },
          { key: "tasks-create-tags", label: "添加标签" },
          { key: "tasks-create-attachments", label: "添加附件" },
        ],
      },
      {
        key: "tasks-stats",
        label: "任务统计",
        children: [
          { key: "tasks-stats-overview", label: "统计概览" },
          { key: "tasks-stats-member", label: "成员统计" },
          { key: "tasks-stats-project", label: "项目统计" },
          { key: "tasks-stats-type", label: "类型统计" },
          { key: "tasks-stats-priority", label: "优先级统计" },
          { key: "tasks-stats-time", label: "工时统计" },
          { key: "tasks-stats-trend", label: "趋势分析" },
          { key: "tasks-stats-export", label: "报表导出" },
          { key: "tasks-stats-compare", label: "对比分析" },
          { key: "tasks-stats-custom", label: "自定义报表" },
        ],
      },
    ],
  },
  // — 权限管理配置：无图标（显示首字符占位）+ 长标签 —
  {
    key: "permissions",
    label: "权限管理配置",
    children: [
      {
        key: "permissions-roles",
        label: "角色管理",
        children: [
          { key: "permissions-roles-list", label: "角色列表" },
          { key: "permissions-roles-create", label: "创建角色" },
          { key: "permissions-roles-edit", label: "编辑角色" },
          { key: "permissions-roles-delete", label: "删除角色" },
          { key: "permissions-roles-assign", label: "分配权限" },
          { key: "permissions-roles-users", label: "关联用户" },
          { key: "permissions-roles-template", label: "角色模板" },
          { key: "permissions-roles-copy", label: "复制角色" },
          { key: "permissions-roles-import", label: "导入角色" },
          { key: "permissions-roles-export", label: "导出角色" },
        ],
      },
      {
        key: "permissions-modules",
        label: "模块权限",
        children: [
          { key: "permissions-modules-dashboard", label: "仪表盘权限" },
          { key: "permissions-modules-content", label: "内容权限" },
          { key: "permissions-modules-orders", label: "订单权限" },
          { key: "permissions-modules-users", label: "用户权限" },
          { key: "permissions-modules-analytics", label: "分析权限" },
          { key: "permissions-modules-settings", label: "设置权限" },
          { key: "permissions-modules-system", label: "系统权限" },
          { key: "permissions-modules-api", label: "API权限" },
          { key: "permissions-modules-data", label: "数据权限" },
          { key: "permissions-modules-report", label: "报表权限" },
        ],
      },
      {
        key: "permissions-audit",
        label: "权限审计",
        children: [
          { key: "permissions-audit-logs", label: "审计日志" },
          { key: "permissions-audit-changes", label: "权限变更" },
          { key: "permissions-audit-access", label: "访问记录" },
          { key: "permissions-audit-login", label: "登录日志" },
          { key: "permissions-audit-operation", label: "操作日志" },
          { key: "permissions-audit-security", label: "安全审计" },
          { key: "permissions-audit-compliance", label: "合规检查" },
          { key: "permissions-audit-report", label: "审计报告" },
          { key: "permissions-audit-alert", label: "异常告警" },
          { key: "permissions-audit-export", label: "日志导出" },
        ],
      },
    ],
  },
  // — 系统操作日志审计：无图标（显示首字符占位）+ 长标签 —
  {
    key: "operation-logs",
    label: "系统操作日志审计",
    children: [
      {
        key: "operation-logs-list",
        label: "日志列表",
        children: [
          { key: "operation-logs-list-all", label: "全部日志" },
          { key: "operation-logs-list-login", label: "登录日志" },
          { key: "operation-logs-list-operation", label: "操作日志" },
          { key: "operation-logs-list-error", label: "错误日志" },
          { key: "operation-logs-list-system", label: "系统日志" },
          { key: "operation-logs-list-api", label: "API日志" },
          { key: "operation-logs-list-database", label: "数据库日志" },
          { key: "operation-logs-list-security", label: "安全日志" },
          { key: "operation-logs-list-performance", label: "性能日志" },
          { key: "operation-logs-list-export", label: "日志导出" },
        ],
      },
      {
        key: "operation-logs-search",
        label: "日志查询",
        children: [
          { key: "operation-logs-search-keyword", label: "关键词搜索" },
          { key: "operation-logs-search-time", label: "时间范围" },
          { key: "operation-logs-search-user", label: "用户筛选" },
          { key: "operation-logs-search-module", label: "模块筛选" },
          { key: "operation-logs-search-level", label: "级别筛选" },
          { key: "operation-logs-search-type", label: "类型筛选" },
          { key: "operation-logs-search-ip", label: "IP筛选" },
          { key: "operation-logs-search-advanced", label: "高级搜索" },
          { key: "operation-logs-search-save", label: "保存搜索" },
          { key: "operation-logs-search-history", label: "搜索历史" },
        ],
      },
      {
        key: "operation-logs-analysis",
        label: "日志分析",
        children: [
          { key: "operation-logs-analysis-trend", label: "趋势分析" },
          { key: "operation-logs-analysis-distribution", label: "分布分析" },
          { key: "operation-logs-analysis-anomaly", label: "异常检测" },
          { key: "operation-logs-analysis-correlation", label: "关联分析" },
          { key: "operation-logs-analysis-performance", label: "性能分析" },
          { key: "operation-logs-analysis-security", label: "安全分析" },
          { key: "operation-logs-analysis-user", label: "用户行为" },
          { key: "operation-logs-analysis-system", label: "系统健康" },
          { key: "operation-logs-analysis-report", label: "分析报告" },
          { key: "operation-logs-analysis-export", label: "报告导出" },
        ],
      },
    ],
  },
  // — 备份：无图标（显示首字符占位）+ 短标签 —
  {
    key: "backup",
    label: "备份",
    children: [
      {
        key: "backup-list",
        label: "备份列表",
        children: [
          { key: "backup-list-all", label: "全部备份" },
          { key: "backup-list-database", label: "数据库备份" },
          { key: "backup-list-files", label: "文件备份" },
          { key: "backup-list-config", label: "配置备份" },
          { key: "backup-list-auto", label: "自动备份" },
          { key: "backup-list-manual", label: "手动备份" },
          { key: "backup-list-incremental", label: "增量备份" },
          { key: "backup-list-full", label: "全量备份" },
          { key: "backup-list-differential", label: "差异备份" },
          { key: "backup-list-compressed", label: "压缩备份" },
        ],
      },
      {
        key: "backup-restore",
        label: "恢复管理",
        children: [
          { key: "backup-restore-list", label: "可恢复列表" },
          { key: "backup-restore-preview", label: "恢复预览" },
          { key: "backup-restore-database", label: "数据库恢复" },
          { key: "backup-restore-files", label: "文件恢复" },
          { key: "backup-restore-config", label: "配置恢复" },
          { key: "backup-restore-selective", label: "选择性恢复" },
          { key: "backup-restore-history", label: "恢复历史" },
          { key: "backup-restore-verify", label: "恢复验证" },
          { key: "backup-restore-rollback", label: "回滚操作" },
          { key: "backup-restore-log", label: "恢复日志" },
        ],
      },
      {
        key: "backup-schedule",
        label: "定时任务",
        children: [
          { key: "backup-schedule-list", label: "任务列表" },
          { key: "backup-schedule-create", label: "创建任务" },
          { key: "backup-schedule-edit", label: "编辑任务" },
          { key: "backup-schedule-delete", label: "删除任务" },
          { key: "backup-schedule-enable", label: "启用任务" },
          { key: "backup-schedule-disable", label: "禁用任务" },
          { key: "backup-schedule-history", label: "执行历史" },
          { key: "backup-schedule-logs", label: "执行日志" },
          { key: "backup-schedule-alerts", label: "告警设置" },
          { key: "backup-schedule-notify", label: "通知设置" },
        ],
      },
    ],
  },
  // — 草稿箱：无图标（显示首字符占位）+ 短标签 —
  {
    key: "drafts",
    label: "草稿箱",
    children: [
      {
        key: "drafts-articles",
        label: "文章草稿",
        children: [
          { key: "drafts-articles-all", label: "全部草稿" },
          { key: "drafts-articles-autosave", label: "自动保存" },
          { key: "drafts-articles-manual", label: "手动保存" },
          { key: "drafts-articles-template", label: "从模板创建" },
          { key: "drafts-articles-import", label: "导入草稿" },
          { key: "drafts-articles-export", label: "导出草稿" },
          { key: "drafts-articles-delete", label: "删除草稿" },
          { key: "drafts-articles-recover", label: "恢复草稿" },
          { key: "drafts-articles-version", label: "版本管理" },
          { key: "drafts-articles-collaborate", label: "协作编辑" },
        ],
      },
      {
        key: "drafts-comments",
        label: "评论草稿",
        children: [
          { key: "drafts-comments-all", label: "全部评论草稿" },
          { key: "drafts-comments-pending", label: "待发布" },
          { key: "drafts-comments-scheduled", label: "定时发布" },
          { key: "drafts-comments-draft", label: "草稿中" },
          { key: "drafts-comments-edit", label: "编辑草稿" },
          { key: "drafts-comments-delete", label: "删除草稿" },
          { key: "drafts-comments-recover", label: "恢复草稿" },
          { key: "drafts-comments-template", label: "评论模板" },
          { key: "drafts-comments-batch", label: "批量操作" },
          { key: "drafts-comments-export", label: "导出草稿" },
        ],
      },
      {
        key: "drafts-messages",
        label: "消息草稿",
        children: [
          { key: "drafts-messages-all", label: "全部消息草稿" },
          { key: "drafts-messages-email", label: "邮件草稿" },
          { key: "drafts-messages-sms", label: "短信草稿" },
          { key: "drafts-messages-push", label: "推送草稿" },
          { key: "drafts-messages-wechat", label: "微信草稿" },
          { key: "drafts-messages-template", label: "消息模板" },
          { key: "drafts-messages-schedule", label: "定时发送" },
          { key: "drafts-messages-batch", label: "批量发送" },
          { key: "drafts-messages-history", label: "发送历史" },
          { key: "drafts-messages-stats", label: "发送统计" },
        ],
      },
    ],
  },
  // — 系统设置：父级有图标，子级有图标 —
  {
    key: "settings",
    label: "系统设置",
    icon: "⚙️",
    extra: "10",
    children: [
      {
        key: "settings-basic",
        label: "基础设置",
        badge: 3,
        children: [
          { key: "settings-basic-site", label: "站点设置" },
          { key: "settings-basic-logo", label: "Logo设置" },
          { key: "settings-basic-favicon", label: "Favicon设置" },
          { key: "settings-basic-colors", label: "主题颜色" },
          { key: "settings-basic-fonts", label: "字体设置" },
          { key: "settings-basic-layout", label: "布局设置" },
          { key: "settings-basic-language", label: "语言设置" },
          { key: "settings-basic-timezone", label: "时区设置" },
          { key: "settings-basic-currency", label: "货币设置" },
          { key: "settings-basic-seo", label: "SEO设置" },
        ],
      },
      {
        key: "settings-security",
        label: "安全设置与权限",
        children: [
          { key: "settings-security-password", label: "密码策略" },
          { key: "settings-security-2fa", label: "双因素认证" },
          { key: "settings-security-captcha", label: "验证码设置" },
          { key: "settings-security-ip", label: "IP白名单" },
          { key: "settings-security-rate", label: "频率限制" },
          { key: "settings-security-session", label: "会话管理" },
          { key: "settings-security-ssl", label: "SSL证书" },
          { key: "settings-security-firewall", label: "防火墙" },
          { key: "settings-security-audit", label: "安全审计" },
          { key: "settings-security-alerts", label: "安全告警" },
        ],
      },
      {
        key: "settings-notification",
        label: "通知设置",
        children: [
          { key: "settings-notification-email", label: "邮件通知" },
          { key: "settings-notification-sms", label: "短信通知" },
          { key: "settings-notification-push", label: "推送通知" },
          { key: "settings-notification-wechat", label: "微信通知" },
          { key: "settings-notification-webhook", label: "Webhook通知" },
          { key: "settings-notification-frequency", label: "频率控制" },
          { key: "settings-notification-templates", label: "通知模板" },
          { key: "settings-notification-queue", label: "队列管理" },
          { key: "settings-notification-logs", label: "通知日志" },
          { key: "settings-notification-stats", label: "通知统计" },
        ],
      },
    ],
  },
  // — 开发工具：父级无图标，子级有图标 —
  {
    key: "development",
    label: "开发工具",
    children: [
      {
        key: "development-api",
        label: "API接口文档",
        badge: 2,
        children: [
          { key: "development-api-list", label: "接口列表" },
          { key: "development-api-test", label: "接口测试" },
          { key: "development-api-mock", label: "Mock数据" },
          { key: "development-api-swagger", label: "Swagger文档" },
          { key: "development-api-postman", label: "Postman集合" },
          { key: "development-api-version", label: "版本管理" },
          { key: "development-api-auth", label: "认证配置" },
          { key: "development-api-rate", label: "限流设置" },
          { key: "development-api-monitor", label: "API监控" },
          { key: "development-api-logs", label: "调用日志" },
        ],
      },
      {
        key: "development-components",
        label: "组件库文档",
        children: [
          { key: "development-components-list", label: "组件列表" },
          { key: "development-components-button", label: "Button按钮" },
          { key: "development-components-input", label: "Input输入框" },
          { key: "development-components-select", label: "Select选择器" },
          { key: "development-components-table", label: "Table表格" },
          { key: "development-components-form", label: "Form表单" },
          { key: "development-components-modal", label: "Modal弹窗" },
          { key: "development-components-toast", label: "Toast提示" },
          { key: "development-components-loading", label: "Loading加载" },
          { key: "development-components-icon", label: "Icon图标" },
        ],
      },
      {
        key: "development-changelog",
        label: "更新日志",
        children: [
          { key: "development-changelog-latest", label: "最新版本" },
          { key: "development-changelog-history", label: "历史版本" },
          { key: "development-changelog-breaking", label: "破坏性变更" },
          { key: "development-changelog-deprecated", label: "已弃用" },
          { key: "development-changelog-migration", label: "迁移指南" },
          { key: "development-changelog-roadmap", label: "路线图" },
          { key: "development-changelog-contributors", label: "贡献者" },
          { key: "development-changelog-acknowledgments", label: "致谢" },
          { key: "development-changelog-license", label: "开源协议" },
          { key: "development-changelog-support", label: "支持渠道" },
        ],
      },
    ],
  },
];
const layoutTabs = ref<TabItem[]>([
  { key: "home", label: "首页", closable: false, description: "返回系统首页" },
  { key: "dashboard", label: "仪表盘", closable: true, description: "查看系统数据统计" },
  { key: "users", label: "用户管理", closable: true, description: "管理系统用户账号" },
  { key: "content", label: "内容管理", closable: true, description: "管理发布的内容" },
  { key: "orders", label: "订单管理", closable: true, description: "处理客户订单" },
  { key: "products", label: "商品管理", closable: true, description: "管理商品库存" },
  { key: "analytics", label: "数据分析", closable: true, description: "查看数据报告" },
  { key: "settings", label: "系统设置", closable: true, description: "配置系统参数" },
  { key: "logs", label: "操作日志", closable: true, description: "审计操作记录" },
  { key: "backup", label: "备份恢复", closable: true, description: "数据备份与恢复" },
]);
const layoutUserInfo = {
  name: "Admin",
  avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Admin",
  role: "管理员",
};

// Notification state
const notificationCount = ref(12);
const showNotificationDrawer = ref(false);
const notificationItems = [
  {
    id: 1,
    type: "system",
    icon: "🛡️",
    title: "系统维护通知",
    content: "系统将于今晚 23:00-02:00 进行维护升级，届时将暂停服务。",
    time: "5 分钟前",
    unread: true,
  },
  {
    id: 2,
    type: "order",
    icon: "📦",
    title: "订单提醒",
    content: "您有 3 笔订单待处理，请及时查看并确认。",
    time: "30 分钟前",
    unread: true,
  },
  {
    id: 3,
    type: "user",
    icon: "💬",
    title: "用户消息",
    content: "用户「张三」提交了新的工单。#TKT-2024-0891",
    time: "1 小时前",
    unread: true,
  },
  {
    id: 4,
    type: "approval",
    icon: "✅",
    title: "审批待办",
    content: "您有一个审批申请待处理，请尽快完成审批。",
    time: "2 小时前",
    unread: true,
  },
  {
    id: 5,
    type: "system",
    icon: "🔔",
    title: "版本更新",
    content: "yd-admin v0.1.17 已发布，新增 ChatPage 等 AI 组件。",
    time: "昨天",
    unread: false,
  },
  {
    id: 6,
    type: "order",
    icon: "📊",
    title: "周报提醒",
    content: "本周数据报告已生成，请查看团队业绩概览。",
    time: "昨天",
    unread: false,
  },
  {
    id: 7,
    type: "user",
    icon: "⭐",
    title: "新功能上线",
    content: "AI 对话组件已集成，可在 ChatPage 中体验智能对话。",
    time: "3 天前",
    unread: false,
  },
];

// Sidebar Advanced Features - Searchable
const searchableCollapsed = ref(false);
const searchableActiveKey = ref("dashboard");
const searchableMenuItems = [
  { key: "dashboard", label: "仪表盘", icon: "📊" },
  { key: "users", label: "用户管理", icon: "👥" },
  { key: "products", label: "商品管理", icon: "🛍️" },
  { key: "orders", label: "订单管理", icon: "📦" },
  {
    key: "settings",
    label: "系统设置",
    icon: "⚙️",
    children: [
      { key: "basic", label: "基础设置" },
      { key: "security", label: "安全设置" },
      { key: "notification", label: "通知设置" },
      { key: "backup", label: "备份恢复" },
    ],
  },
  {
    key: "analytics",
    label: "数据分析",
    icon: "📈",
    children: [
      { key: "traffic", label: "流量分析" },
      { key: "sales", label: "销售数据" },
      { key: "reports", label: "报表导出" },
    ],
  },
];
function handleSearchableMenuClick(key: string) {
  // YdLayoutSidebar 是「单向 prop + 语义事件」组件（无 update:activeKey 通道），
  // 想实现双向效果必须像这里一样在事件里回写 ref。
  searchableActiveKey.value = key;
  console.debug("Searchable menu click:", key);
}

// Sidebar Advanced Features - Permission
const permCollapsed = ref(false);
const permActiveKey = ref("dashboard");
const currentRole = ref("admin" as "admin" | "editor" | "viewer");
// Static permission menu items - demo shows different roles
const permissionMenuItems = [
  { key: "dashboard", label: "仪表盘", icon: "📊", roles: ["admin", "editor", "viewer"] },
  {
    key: "products",
    label: "商品管理",
    icon: "🛍️",
    roles: ["admin", "editor"],
  },
  {
    key: "orders",
    label: "订单管理",
    icon: "📦",
    roles: ["admin", "editor"],
  },
  {
    key: "analytics",
    label: "数据分析",
    icon: "📈",
    roles: ["admin", "editor"],
  },
  { key: "settings", label: "系统设置", icon: "⚙️", roles: ["admin"] },
];
function handlePermMenuClick(key: string) {
  console.debug("Permission menu click:", key);
}
function toggleUserRole() {
  const roles: Array<"admin" | "editor" | "viewer"> = ["admin", "editor", "viewer"];
  const idx = roles.indexOf(currentRole.value);
  // noUncheckedIndexedAccess：取模索引仍视为可能 undefined，回落到首个角色
  currentRole.value = roles[(idx + 1) % roles.length] ?? "admin";
}

function handleLayoutMenuClick(key: string) {
  layoutActiveKey.value = key;
  Notification.info({ title: "菜单点击", message: `点击了菜单: ${key}` });
}

function handleLayoutTabChange(key: string) {
  layoutActiveTab.value = key;
  Notification.info({ title: "标签切换", message: `切换到: ${key}` });
}

function handleLayoutTabReorder(payload: { from: number; to: number }) {
  const { from, to } = payload;
  const tabs = [...layoutTabs.value];
  const [movedTab] = tabs.splice(from, 1);
  if (!movedTab) return; // noUncheckedIndexedAccess：越界时不处理
  tabs.splice(to, 0, movedTab);
  layoutTabs.value = tabs;
  Notification.info({ title: "标签排序", message: `标签已重新排序` });
}

function handleLayoutUserCommand(command: string) {
  if (command === "logout") {
    Notification.success({ title: "退出登录", message: "正在退出登录..." });
  } else {
    Notification.info({ title: "用户操作", message: `执行: ${command}` });
  }
}

function handleNotificationClick() {
  showNotificationDrawer.value = true;
}

function handleNotificationItemClick(item: (typeof notificationItems)[0]) {
  if (item.unread) {
    item.unread = false;
    notificationCount.value = Math.max(0, notificationCount.value - 1);
  }
  Notification.info({ title: item.title, message: item.content });
}

function handleMarkAllRead() {
  notificationItems.forEach((item) => {
    item.unread = false;
  });
  notificationCount.value = 0;
  Notification.success({ title: "已全部标记为已读", message: "" });
}

// Smooth scroll to section when clicking nav links
onMounted(() => {
  // 初始化：同步当前 theme 到 <html>
  document.documentElement.setAttribute("data-theme", theme.value);
  document.querySelector(".component-nav")?.addEventListener("click", (e) => {
    const link = (e.target as HTMLElement).closest("a");
    if (link) {
      const targetId = link.getAttribute("href")?.replace("#", "");
      if (targetId) {
        e.preventDefault();
        const target = document.getElementById(targetId);
        if (target) {
          const headerOffset = 80;
          const elementPosition = target.getBoundingClientRect().top;
          const offsetPosition = elementPosition + window.pageYOffset - headerOffset;
          window.scrollTo({
            top: offsetPosition,
            behavior: "smooth",
          });
        }
      }
    }
  });
});

// FilterCriteria data
const filterConfig: CrudPageFilter[] = [
  { type: "input", field: "keyword", label: "关键词", placeholder: "请输入关键词" },
  {
    type: "select",
    field: "status",
    label: "状态",
    options: [
      { label: "启用", value: "enabled" },
      { label: "禁用", value: "disabled" },
    ],
  },
  { type: "date", field: "date", label: "日期" },
  { type: "daterange", field: "dateRange", label: "日期范围" },
  {
    type: "checkbox",
    field: "tags",
    label: "标签",
    options: [
      { label: "重要", value: "important" },
      { label: "紧急", value: "urgent" },
      { label: "普通", value: "normal" },
    ],
  },
  {
    type: "radio",
    field: "priority",
    label: "优先级",
    options: [
      { label: "高", value: "high" },
      { label: "中", value: "medium" },
      { label: "低", value: "low" },
    ],
  },
];
const filterValues = ref<Record<string, unknown>>({});
function handleFilterQuery(params: Record<string, unknown>) {
  Notification.success({ title: "查询", message: `筛选参数: ${JSON.stringify(params)}` });
}
function handleFilterReset() {
  Notification.info({ title: "已重置", message: "筛选条件已重置" });
}
</script>

<style>
/* Demo sidebar - constrain vertical menu preview to standard width */
#menu .yd-menu--vertical {
  width: 220px;
}

/* Reset & Base */
*,
*::before,
*::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html {
  font-size: 16px;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

body {
  font-family: var(--yd-font-sans);
  font-size: var(--yd-font-size-base);
  line-height: 1.6;
  color: var(--yd-color-fg);
  background-color: var(--yd-color-bg);
  transition:
    background-color var(--yd-transition-base),
    color var(--yd-transition-base);
}

#app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

/* Demo Container */
.demo-container {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

/* Header */
.demo-header {
  position: sticky;
  top: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--yd-spacing-lg) var(--yd-spacing-2xl);
  background: linear-gradient(135deg, var(--yd-color-bg) 0%, var(--yd-color-muted) 100%);
  border-bottom: 1px solid var(--yd-color-border);
  backdrop-filter: blur(12px);
}

.header-content {
  display: flex;
  flex-direction: column;
  gap: var(--yd-spacing-xs);
}

.brand {
  display: flex;
  align-items: center;
  gap: var(--yd-spacing-sm);
}

.brand-icon {
  font-size: var(--yd-font-size-2xl);
  color: var(--yd-color-primary-500);
  animation: pulse 2s ease-in-out infinite;
}

@keyframes pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
}

.brand-title {
  font-family: var(--yd-font-display);
  font-size: var(--yd-font-size-2xl);
  font-weight: 700;
  color: var(--yd-color-fg);
  letter-spacing: -0.02em;
}

.brand-subtitle {
  font-size: var(--yd-font-size-sm);
  color: var(--yd-color-muted-fg);
}

.header-actions {
  display: flex;
  gap: var(--yd-spacing-md);
}

.theme-toggle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: 1px solid var(--yd-color-border);
  border-radius: var(--yd-radius-md);
  background: var(--yd-color-bg);
  cursor: pointer;
  font-size: var(--yd-font-size-lg);
  transition: all var(--yd-transition-fast);
}

.theme-toggle:hover {
  background: var(--yd-color-muted);
  transform: rotate(15deg);
}

.size-toggle {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 40px;
  padding: 0 12px;
  border: 1px solid var(--yd-color-border);
  border-radius: var(--yd-radius-md);
  background: var(--yd-color-bg);
  cursor: pointer;
  font-size: var(--yd-font-size-sm);
  color: var(--yd-color-fg);
  transition: all var(--yd-transition-fast);
  white-space: nowrap;
}

.size-toggle:hover {
  background: var(--yd-color-muted);
}

/* Main */
.demo-main {
  flex: 1;
  padding: var(--yd-spacing-2xl);
  max-width: 1200px;
  width: 100%;
  margin: 0 auto;
}

/* Section */
.section {
  margin-bottom: var(--yd-spacing-3xl);
}

.section-header {
  margin-bottom: var(--yd-spacing-xl);
}

.section-title {
  font-family: var(--yd-font-display);
  font-size: var(--yd-font-size-xl);
  font-weight: 600;
  color: var(--yd-color-fg);
  margin-bottom: var(--yd-spacing-xs);
}

.section-desc {
  font-size: var(--yd-font-size-sm);
  color: var(--yd-color-muted-fg);
}

/* Showcase Card */
.showcase-card {
  background: var(--yd-color-bg);
  border: 1px solid var(--yd-color-border);
  border-radius: var(--yd-radius-lg);
  margin-bottom: var(--yd-spacing-lg);
  overflow: hidden;
  transition: all var(--yd-transition-base);
}

.showcase-card:hover {
  border-color: var(--yd-color-primary-300);
  box-shadow: var(--yd-shadow-md);
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--yd-spacing-md) var(--yd-spacing-lg);
  background: var(--yd-color-muted);
  border-bottom: 1px solid var(--yd-color-border);
}

.card-header h4 {
  font-size: var(--yd-font-size-sm);
  font-weight: 600;
  color: var(--yd-color-fg);
}

.tag {
  font-size: var(--yd-font-size-xs);
  font-family: var(--yd-font-mono);
  padding: var(--yd-spacing-xs) var(--yd-spacing-sm);
  background: var(--yd-color-primary-50);
  color: var(--yd-color-primary-600);
  border-radius: var(--yd-radius-sm);
}

[data-theme="dark"] .tag {
  background: var(--yd-color-primary-900);
  color: var(--yd-color-primary-300);
}

.card-content {
  padding: var(--yd-spacing-lg);
}

/* Demo Row */
.demo-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--yd-spacing-md);
  margin-bottom: var(--yd-spacing-md);
}

.demo-row:last-child {
  margin-bottom: 0;
}

.demo-row--align-center {
  align-items: center;
}

/* Demo Grid */
.demo-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--yd-spacing-lg);
}

.demo-grid-item {
  display: flex;
  flex-direction: column;
  gap: var(--yd-spacing-sm);
}

.demo-label {
  font-size: var(--yd-font-size-xs);
  font-weight: var(--yd-font-weight-medium);
  color: var(--yd-color-muted-fg);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

/* Selection Info */
.selection-info {
  font-size: var(--yd-font-size-sm);
  color: var(--yd-color-primary-600);
  font-weight: 500;
  padding: var(--yd-spacing-sm) var(--yd-spacing-md);
  background: var(--yd-color-primary-50);
  border-radius: var(--yd-radius-base);
}

[data-theme="dark"] .selection-info {
  background: var(--yd-color-primary-900);
  color: var(--yd-color-primary-300);
}

/* Card Demo */
.card-demo-text {
  font-size: var(--yd-font-size-sm);
  color: var(--yd-color-muted-fg);
  line-height: 1.7;
}

.card-footer-actions {
  display: flex;
  gap: var(--yd-spacing-sm);
  justify-content: flex-end;
}

/* Footer */
.demo-footer {
  padding: var(--yd-spacing-xl) var(--yd-spacing-2xl);
  text-align: center;
  border-top: 1px solid var(--yd-color-border);
  background: var(--yd-color-muted);
}

.demo-footer p {
  font-size: var(--yd-font-size-sm);
  color: var(--yd-color-muted-fg);
}

.card-footer-actions {
  display: flex;
  gap: var(--yd-spacing-sm);
  justify-content: flex-end;
}

/* Modal Demo */
.modal-demo-text {
  font-size: var(--yd-font-size-sm);
  color: var(--yd-color-muted-fg);
  line-height: 1.7;
}

/* Form Actions */
.form-actions {
  display: flex;
  gap: var(--yd-spacing-sm);
  justify-content: flex-end;
  margin-top: var(--yd-spacing-base);
}

/* Tab Content */
.tab-content {
  padding: var(--yd-spacing-base);
  font-size: var(--yd-font-size-sm);
  color: var(--yd-color-muted-fg);
}

/* Layout Demo */
.layout-demo-wrapper {
  position: relative;
  height: 400px;
  border: 1px solid var(--yd-color-border);
  border-radius: var(--yd-radius-lg);
  overflow: hidden;
}

.layout-demo-wrapper--small {
  height: 280px;
}

.demo-logo {
  font-weight: 600;
  font-size: var(--yd-font-size-base);
  color: var(--yd-color-primary);
}

.demo-info {
  margin-top: var(--yd-spacing-md);
  padding: var(--yd-spacing-sm) var(--yd-spacing-md);
  background: var(--yd-color-muted);
  border-radius: var(--yd-radius-base);
  font-size: var(--yd-font-size-sm);
  color: var(--yd-color-muted-fg);
}

.layout-demo-wrapper .yd-layout {
  height: 100%;
  border-radius: 0;
  border: none;
}

.layout-demo-content {
  padding: var(--yd-spacing-md);
}

/* Responsive */
@media (max-width: 768px) {
  .demo-header {
    flex-direction: column;
    gap: var(--yd-spacing-md);
    text-align: center;
  }

  .header-content {
    align-items: center;
  }

  .demo-main {
    padding: var(--yd-spacing-lg);
  }

  .card-header {
    flex-direction: column;
    gap: var(--yd-spacing-sm);
    align-items: flex-start;
  }

  .demo-row {
    justify-content: center;
  }

  .demo-grid {
    grid-template-columns: 1fr;
  }
}

/* Demo Hint */
.demo-hint {
  font-size: var(--yd-font-size-xs);
  color: var(--yd-color-muted-fg);
  margin-top: var(--yd-spacing-sm);
}

/* Component Sidebar */
.demo-main {
  display: flex;
  gap: var(--yd-spacing-lg);
  padding-top: var(--yd-spacing-lg);
}

.component-sidebar {
  width: 240px;
  flex-shrink: 0;
  position: sticky;
  top: 90px;
  height: fit-content;
  max-height: calc(100vh - 180px);
  overflow-y: auto;
  background: var(--yd-color-muted);
  border-radius: var(--yd-radius-lg);
  padding: var(--yd-spacing-md);
  z-index: 90;
}

.component-nav {
  display: flex;
  flex-direction: column;
  gap: var(--yd-spacing-md);
}

.nav-section {
  display: flex;
  flex-direction: column;
  gap: var(--yd-spacing-xs);
}

.nav-section-title {
  font-size: var(--yd-font-size-xs);
  font-weight: 600;
  color: var(--yd-color-muted-fg);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: var(--yd-spacing-xs) var(--yd-spacing-sm);
}

.nav-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nav-list li a {
  display: block;
  padding: var(--yd-spacing-xs) var(--yd-spacing-sm);
  font-size: var(--yd-font-size-sm);
  color: var(--yd-color-fg);
  text-decoration: none;
  border-radius: var(--yd-radius-base);
  transition: all 0.2s;
}

.nav-list li a:hover {
  background: var(--yd-color-primary-50);
  color: var(--yd-color-primary);
}

[data-theme="dark"] .nav-list li a:hover {
  background: var(--yd-color-primary-900);
}

.nav-item-sub {
  font-size: 10px;
  color: var(--yd-color-muted-fg);
  margin-left: 4px;
}

/* Demo Content Area */
.demo-content {
  flex: 1;
  min-width: 0;
}

/* Responsive */
@media (max-width: 1024px) {
  .component-sidebar {
    display: none;
  }

  .demo-main {
    flex-direction: column;
  }
}

/* 通知抽屉 */
.notification-drawer {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.notification-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--yd-spacing-sm) 0;
  border-bottom: 1px solid var(--yd-color-border);
  margin-bottom: var(--yd-spacing-md);
}

.notification-header-title {
  font-size: var(--yd-font-size-sm);
  color: var(--yd-color-muted-fg);
}

.notification-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.notification-item {
  display: flex;
  gap: var(--yd-spacing-sm);
  padding: var(--yd-spacing-sm);
  border-radius: var(--yd-radius-base);
  cursor: pointer;
  transition: background 0.2s;
}

.notification-item:hover {
  background: var(--yd-color-muted);
}

.notification-item--unread {
  background: color-mix(in srgb, var(--yd-color-primary) 4%, transparent);
}

.notification-item-icon {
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

.notification-item-content {
  flex: 1;
  min-width: 0;
}

.notification-item-title {
  font-size: var(--yd-font-size-sm);
  font-weight: 500;
  color: var(--yd-color-fg);
  display: flex;
  align-items: center;
  gap: 6px;
}

.notification-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--yd-color-primary);
  flex-shrink: 0;
}

.notification-item-desc {
  font-size: var(--yd-font-size-xs);
  color: var(--yd-color-muted-fg);
  margin-top: 2px;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.notification-item-time {
  font-size: 11px;
  color: var(--yd-color-muted-fg);
  margin-top: 4px;
  opacity: 0.7;
}
</style>
