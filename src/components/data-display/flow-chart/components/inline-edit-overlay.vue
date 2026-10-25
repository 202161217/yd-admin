<template>
  <div
    v-if="props.editState.active"
    :class="ns.e('inline-edit')"
    :style="{
      position: 'fixed',
      left: props.editState.x + 'px',
      top: props.editState.y + 'px',
      width: props.editState.width + 'px',
    }"
  >
    <input
      :class="ns.e('inline-input')"
      :value="props.editState.value"
      @input="handleInput"
      @keydown="$emit('keydown', $event)"
      @blur="$emit('confirm')"
    />
  </div>
</template>

<script setup lang="ts">
import "./inline-edit-overlay.css";
import { useNamespace } from "../../../../composables/use-namespace";

defineOptions({ name: "YdInlineEditOverlay" });

const ns = useNamespace("yd-flow-chart");

interface EditState {
  active: boolean;
  x: number;
  y: number;
  width: number;
  value: string;
}

interface Props {
  editState: EditState;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  "update:value": [value: string];
  keydown: [event: KeyboardEvent];
  confirm: [];
}>();

function handleInput(e: Event) {
  emit("update:value", (e.target as HTMLInputElement).value);
}
</script>
