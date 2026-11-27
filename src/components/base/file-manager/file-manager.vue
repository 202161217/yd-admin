<template>
  <div :class="classes">
    <div v-if="title" :class="ns.e('header')">
      <span :class="ns.e('title')">{{ title }}</span>
    </div>

    <!-- 面包屑 + 返回上级（I6/C1）：此前进入文件夹后无法回到根目录 -->
    <nav v-if="pathStack.length" :class="ns.e('breadcrumb')" :aria-label="t('fileManager.root')">
      <button
        type="button"
        :class="ns.e('crumb-back')"
        :aria-label="t('fileManager.back')"
        :title="t('fileManager.back')"
        @click="goUp"
      >
        <YdIcon name="chevron-left" :size="14" aria-hidden="true" />
        <span>{{ t("fileManager.back") }}</span>
      </button>
      <button type="button" :class="ns.e('crumb')" @click="goToRoot">
        {{ t("fileManager.root") }}
      </button>
      <template v-for="(node, i) in pathStack" :key="node.id">
        <span :class="ns.e('crumb-sep')" aria-hidden="true">/</span>
        <button
          type="button"
          :class="[ns.e('crumb'), i === pathStack.length - 1 && ns.is('current')]"
          :aria-current="i === pathStack.length - 1 ? 'location' : undefined"
          @click="goToDepth(i)"
        >
          {{ node.name }}
        </button>
      </template>
    </nav>

    <div :class="ns.e('tree')">
      <YdFolder
        v-for="n in data"
        :key="n.id"
        :node="n"
        :selected-id="selected?.id ?? null"
        @select="onSelect"
      />
    </div>

    <!-- 上传入口（I8/C4）：可选，默认关闭；上传目标为当前所在文件夹 -->
    <div v-if="uploadable" :class="ns.e('toolbar')">
      <button
        type="button"
        :class="ns.e('upload')"
        :aria-label="t('fileManager.uploadTo')"
        :title="t('fileManager.uploadTo')"
        @click="openFilePicker"
      >
        <YdIcon name="upload" :size="14" aria-hidden="true" />
        <span>{{ t("fileManager.upload") }}</span>
      </button>
      <input
        ref="fileInputRef"
        type="file"
        multiple
        :accept="accept"
        :class="ns.e('file-input')"
        tabindex="-1"
        aria-hidden="true"
        @change="onFileChange"
      />
    </div>

    <div :class="ns.e('grid')">
      <!-- 操作钮与卡片是兄弟节点：role="button" 会把后代全部从无障碍树中移除
           （ARIA 1.2 presentational children），且卡片的 keydown 会吞掉焦点在
           按钮上时的回车/空格。与 folder.vue 的「行可点 + 按钮同级」同形。 -->
      <div v-for="item in currentChildren" :key="item.id" :class="ns.e('card-wrap')">
        <div
          :class="[ns.e('card'), item.id === selected?.id && ns.is('selected')]"
          role="button"
          tabindex="0"
          :aria-label="item.name"
          :aria-pressed="item.id === selected?.id"
          @click="onSelect(item)"
          @keydown.enter.prevent="onSelect(item)"
          @keydown.space.prevent="onSelect(item)"
        >
          <YdIcon
            :name="item.type === 'folder' ? 'folder' : 'file'"
            :size="28"
            :class="ns.e('card-icon')"
          />
          <span :class="ns.e('card-name')">{{ item.name }}</span>
        </div>
        <div :class="ns.e('card-actions')">
          <button
            type="button"
            :class="ns.e('act')"
            :aria-label="t('fileManager.download')"
            @click.stop="$emit('download', item)"
          >
            <YdIcon name="download" :size="14" />
          </button>
          <button
            type="button"
            :class="ns.e('act')"
            :aria-label="t('fileManager.rename')"
            @click.stop="$emit('rename', item)"
          >
            <YdIcon name="edit" :size="14" />
          </button>
          <button
            type="button"
            :class="ns.e('act')"
            :aria-label="t('fileManager.remove')"
            @click.stop="$emit('remove', item)"
          >
            <YdIcon name="trash" :size="14" />
          </button>
        </div>
      </div>
      <div v-if="!currentChildren.length" :class="ns.e('empty')">{{ t("fileManager.empty") }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./file-manager.css";
import { computed, ref } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n";
import YdIcon from "../icon/icon.vue";
import YdFolder from "./folder.vue";
import type { FileItem, FileManagerProps } from "./types";

defineOptions({
  name: "YdFileManager",
});

const props = withDefaults(defineProps<FileManagerProps>(), {
  data: () => [],
  uploadable: false,
  accept: undefined,
});
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const data = computed<FileItem[]>(() => {
  const list = Array.isArray(props.data) ? props.data : [];
  return list.some((node) => !node) ? list.filter(Boolean) : list;
});

const emit = defineEmits<{
  (e: "select", node: FileItem): void;
  (e: "download", node: FileItem): void;
  (e: "rename", node: FileItem): void;
  (e: "remove", node: FileItem): void;
  /** 用户选择了待上传文件（I8/C4）；target 为当前所在文件夹（根为 null） */
  (e: "upload", files: File[], target: FileItem | null): void;
}>();

const ns = useNamespace("yd-file-manager");
const { t } = useI18nSafe();

const selected = ref<FileItem | null>(null);
/** 进入文件夹的路径栈（根 = 空数组）；面包屑与「返回上级」据此渲染（I6/C1） */
const pathStack = ref<FileItem[]>([]);

const classes = computed(() => cn("yd-file-manager"));

const currentChildren = computed<FileItem[]>(() => {
  const current = pathStack.value[pathStack.value.length - 1];
  if (current) return current.children ?? [];
  return data.value;
});

function onSelect(node: FileItem) {
  selected.value = node;
  // 进入文件夹时压栈（此前只换 selected，无法回到上级）
  if (node.type === "folder") {
    pathStack.value = [...pathStack.value, node];
  }
  emit("select", node);
}

const fileInputRef = ref<HTMLInputElement | null>(null);

/** 当前所在文件夹（根为 null），上传目标 */
const currentFolder = computed<FileItem | null>(
  () => pathStack.value[pathStack.value.length - 1] ?? null,
);

function openFilePicker(): void {
  fileInputRef.value?.click();
}

function onFileChange(e: Event): void {
  const input = e.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  // 清空 input 值，允许连续两次选同一个文件（否则 change 不触发）
  input.value = "";
  if (files.length === 0) return;
  emit("upload", files, currentFolder.value);
}

function goUp() {
  if (pathStack.value.length === 0) return;
  // 返回上级时把「刚离开的文件夹」保持为选中项（与文件管理器惯例一致：
  // 用户回到父目录时能看到自己刚从哪里出来），而非清空选中
  const leaving = pathStack.value[pathStack.value.length - 1] ?? null;
  pathStack.value = pathStack.value.slice(0, -1);
  selected.value = leaving;
}

function goToRoot() {
  const leaving = pathStack.value[pathStack.value.length - 1] ?? null;
  pathStack.value = [];
  selected.value = leaving;
}

function goToDepth(index: number) {
  const leaving = pathStack.value[pathStack.value.length - 1] ?? null;
  pathStack.value = pathStack.value.slice(0, index + 1);
  // 点面包屑回到某一级：选中该级本身；点根（index 不可达，根走 goToRoot）
  selected.value = pathStack.value[index] ?? leaving;
}
</script>
