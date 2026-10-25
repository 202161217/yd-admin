<template>
  <teleport to="body">
    <div class="yd-flow-chart__toast-container" role="status" aria-live="polite">
      <transition-group name="yd-toast">
        <div
          v-for="toast in toasts"
          :key="toast.id"
          :class="['yd-flow-chart__toast', `yd-flow-chart__toast--${toast.variant}`]"
        >
          <YdIcon
            :name="
              toast.variant === 'success'
                ? 'success-circle'
                : toast.variant === 'warning'
                  ? 'warning-circle'
                  : 'info-circle'
            "
            :size="14"
          />
          <span>{{ toast.message }}</span>
        </div>
      </transition-group>
    </div>
  </teleport>
</template>

<script setup lang="ts">
import "./flow-toast.css";
import YdIcon from "../../../base/icon/icon.vue";
import type { Toast } from "../use-toast";

defineOptions({ name: "YdFlowToast" });

defineProps<{
  toasts: Toast[];
}>();
</script>
