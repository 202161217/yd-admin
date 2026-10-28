<template>
  <div :class="classes">
    <div v-if="title" :class="ns.e('header')">
      <span :class="ns.e('title')">{{ title }}</span>
    </div>

    <div :class="ns.e('tree')">
      <YdFolder v-for="n in data" :key="n.id" :node="n" @select="onSelect" />
    </div>

    <div :class="ns.e('grid')">
      <div
        v-for="item in currentChildren"
        :key="item.id"
        :class="ns.e('card')"
        role="button"
        tabindex="0"
        :aria-label="item.name"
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
import { cn } from "../../../utils";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n";
import YdIcon from "../icon/icon.vue";
import YdFolder from "./folder.vue";
import type { FileItem, FileManagerProps } from "./types";

defineOptions({
  name: "YdFileManager",
});

const props = withDefaults(defineProps<FileManagerProps>(), { data: () => [] });

const emit = defineEmits<{
  (e: "select", node: FileItem): void;
  (e: "download", node: FileItem): void;
  (e: "rename", node: FileItem): void;
  (e: "remove", node: FileItem): void;
}>();

const ns = useNamespace("yd-file-manager");
const { t } = useI18nSafe();

const selected = ref<FileItem | null>(null);

const classes = computed(() => cn("yd-file-manager"));

const currentChildren = computed<FileItem[]>(() => {
  if (selected.value?.type === "folder") return selected.value.children ?? [];
  return props.data;
});

function onSelect(node: FileItem) {
  selected.value = node;
  emit("select", node);
}
</script>
