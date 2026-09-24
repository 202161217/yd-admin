<template>
  <div :class="ns.e('node')">
    <div :class="ns.e('row')" @click="$emit('select', node)">
      <button
        v-if="hasChildren"
        type="button"
        :class="ns.e('caret')"
        :aria-label="open ? 'collapse' : 'expand'"
        @click.stop="open = !open"
      >
        <YdIcon :name="open ? 'chevron-down' : 'chevron-right'" :size="14" />
      </button>
      <span v-else :class="ns.e('spacer')" />
      <YdIcon :name="node.type === 'folder' ? 'folder' : 'file'" :size="16" :class="ns.e('icon')" />
      <span :class="ns.e('name')">{{ node.name }}</span>
    </div>
    <div v-if="hasChildren && open" :class="ns.e('children')">
      <Folder v-for="c in node.children" :key="c.id" :node="c" @select="$emit('select', $event)" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import YdIcon from "../icon/icon.vue";
import type { FileItem } from "./types";

defineOptions({
  name: "YdFolder",
});

const props = defineProps<{ node: FileItem }>();
defineEmits<{ (e: "select", node: FileItem): void }>();

const ns = useNamespace("yd-folder");
const open = ref(true);
const hasChildren = computed(() => !!props.node.children?.length);
</script>
