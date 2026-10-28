<template>
  <div :class="ns.e('node')">
    <div
      :class="[ns.e('row'), selected && ns.is('selected')]"
      :aria-current="selected ? 'true' : undefined"
      @click="$emit('select', node)"
    >
      <button
        v-if="hasChildren"
        type="button"
        :class="ns.e('caret')"
        :aria-label="open ? t('fileManager.collapse') : t('fileManager.expand')"
        @click.stop="open = !open"
      >
        <YdIcon :name="open ? 'chevron-down' : 'chevron-right'" :size="14" />
      </button>
      <span v-else :class="ns.e('spacer')" />
      <YdIcon :name="node.type === 'folder' ? 'folder' : 'file'" :size="16" :class="ns.e('icon')" />
      <span :class="ns.e('name')">{{ node.name }}</span>
    </div>
    <div v-if="hasChildren && open" :class="ns.e('children')">
      <Folder
        v-for="c in node.children"
        :key="c.id"
        :node="c"
        :selected-id="selectedId"
        @select="$emit('select', $event)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n";
import YdIcon from "../icon/icon.vue";
import type { FileItem } from "./types";

defineOptions({
  name: "YdFolder",
});

const props = defineProps<{ node: FileItem; selectedId?: string | null }>();

const selected = computed(() => props.selectedId != null && props.selectedId === props.node.id);
defineEmits<{ (e: "select", node: FileItem): void }>();

const ns = useNamespace("yd-folder");
const { t } = useI18nSafe();
const open = ref(true);
const hasChildren = computed(() => !!props.node.children?.length);
</script>
