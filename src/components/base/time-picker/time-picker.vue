<template>
  <div :class="cn('yd-time-picker', `yd-time-picker--${resolvedSize}`)" ref="triggerRef">
    <input
      :class="e('input')"
      :value="modelValue"
      :placeholder="placeholder || t('timePicker.placeholder')"
      :disabled="disabled"
      readonly
      tabindex="0"
      role="combobox"
      :aria-expanded="visible"
      aria-haspopup="listbox"
      :aria-label="t('timePicker.placeholder')"
      @click.stop="togglePanel"
      @keydown="handleKeydown"
    />
    <Teleport to="body">
      <div v-if="visible" :class="e('panel')" :style="panelStyle">
        <div :class="e('columns')">
          <div :class="e('column')">
            <div
              v-for="h in 24"
              :key="h - 1"
              :class="[e('item'), { [e('item--active')]: selectedHour === h - 1 }]"
              @click="selectHour(h - 1)"
            >
              {{ String(h - 1).padStart(2, "0") }}
            </div>
          </div>
          <div :class="e('column')">
            <div
              v-for="m in 60"
              :key="m - 1"
              :class="[e('item'), { [e('item--active')]: selectedMinute === m - 1 }]"
              @click="selectMinute(m - 1)"
            >
              {{ String(m - 1).padStart(2, "0") }}
            </div>
          </div>
          <div v-if="showSeconds" :class="e('column')">
            <div
              v-for="s in 60"
              :key="s - 1"
              :class="[e('item'), { [e('item--active')]: selectedSecond === s - 1 }]"
              @click="selectSecond(s - 1)"
            >
              {{ String(s - 1).padStart(2, "0") }}
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import "./time-picker.css";
import { onUnmounted, ref, nextTick, watch, computed } from "vue";
import { cn } from "../../../utils";
import { inject } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import { onEvent } from "../../../utils/event-registry";
import { Z_INDEX } from "../../../styles/tokens";
import { t } from "../../../locales";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import { YD_FORM_KEY } from "../../../constants/injection-keys";
const { e } = useNamespace("yd-time-picker");
defineOptions({ name: "YdTimePicker" });
interface Props {
  modelValue?: string;
  placeholder?: string;
  disabled?: boolean;
  showSeconds?: boolean;
  format?: string;
  size?: ComponentSize;
}
const props = withDefaults(defineProps<Props>(), {
  modelValue: "",
  placeholder: "",
  disabled: false,
  showSeconds: true,
  format: "HH:mm:ss",
  size: undefined,
});
interface Emits {
  (e: "update:modelValue", value: string): void;
  (e: "change", value: string): void;
}
const emit = defineEmits<Emits>();
const visible = ref(false);
const triggerRef = ref<HTMLElement>();
const selectedHour = ref(0);
const selectedMinute = ref(0);
const selectedSecond = ref(0);
const activeColumn = ref(0); // 0=hour, 1=minute, 2=second

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const { size: configSize } = useConfig();
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

const panelStyle = ref<Record<string, string | number>>({});

function updatePanelPosition() {
  if (!triggerRef.value) return;
  const rect = triggerRef.value.getBoundingClientRect();
  panelStyle.value = {
    position: "fixed",
    top: `${rect.bottom + 4}px`,
    left: `${rect.left}px`,
    zIndex: Z_INDEX.OVERLAY,
  };
}

// Update panel position on scroll/resize when visible
let unsubscribeScroll: (() => void) | null = null;
let unsubscribeResize: (() => void) | null = null;

function startPositionTracking() {
  unsubscribeScroll = onEvent(
    "scroll",
    () => {
      if (visible.value) updatePanelPosition();
    },
    true,
  );
  unsubscribeResize = onEvent("resize", () => {
    if (visible.value) updatePanelPosition();
  });
}

function stopPositionTracking() {
  unsubscribeScroll?.();
  unsubscribeScroll = null;
  unsubscribeResize?.();
  unsubscribeResize = null;
}

watch(visible, (v) => {
  if (v) {
    nextTick(updatePanelPosition);
    startPositionTracking();
  } else {
    stopPositionTracking();
  }
});

onUnmounted(() => {
  stopPositionTracking();
});

function togglePanel() {
  if (!props.disabled) visible.value = !visible.value;
}

// Keyboard navigation handler
function handleKeydown(e: KeyboardEvent) {
  if (props.disabled) return;

  if (!visible.value) {
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
      e.preventDefault();
      visible.value = true;
    }
    return;
  }

  switch (e.key) {
    case "ArrowLeft":
      e.preventDefault();
      if (activeColumn.value > 0) activeColumn.value--;
      break;
    case "ArrowRight":
      e.preventDefault();
      if (activeColumn.value < (props.showSeconds ? 2 : 1)) activeColumn.value++;
      break;
    case "ArrowUp":
      e.preventDefault();
      if (activeColumn.value === 0) {
        selectedHour.value = (selectedHour.value - 1 + 24) % 24;
      } else if (activeColumn.value === 1) {
        selectedMinute.value = (selectedMinute.value - 1 + 60) % 60;
      } else {
        selectedSecond.value = (selectedSecond.value - 1 + 60) % 60;
      }
      updateValue();
      break;
    case "ArrowDown":
      e.preventDefault();
      if (activeColumn.value === 0) {
        selectedHour.value = (selectedHour.value + 1) % 24;
      } else if (activeColumn.value === 1) {
        selectedMinute.value = (selectedMinute.value + 1) % 60;
      } else {
        selectedSecond.value = (selectedSecond.value + 1) % 60;
      }
      updateValue();
      break;
    case "Enter":
      e.preventDefault();
      visible.value = false;
      break;
    case "Escape":
      e.preventDefault();
      visible.value = false;
      break;
    case "Tab":
      visible.value = false;
      break;
  }
}
function selectHour(h: number) {
  selectedHour.value = h;
  updateValue();
}
function selectMinute(m: number) {
  selectedMinute.value = m;
  updateValue();
}
function selectSecond(s: number) {
  selectedSecond.value = s;
  updateValue();
}
function updateValue() {
  const val = props.showSeconds
    ? `${String(selectedHour.value).padStart(2, "0")}:${String(selectedMinute.value).padStart(2, "0")}:${String(selectedSecond.value).padStart(2, "0")}`
    : `${String(selectedHour.value).padStart(2, "0")}:${String(selectedMinute.value).padStart(2, "0")}`;
  emit("update:modelValue", val);
  emit("change", val);
}
function handleClickOutside(event: MouseEvent) {
  if (triggerRef.value && !triggerRef.value.contains(event.target as Node)) visible.value = false;
}
const unsubscribeClick = onEvent("click", handleClickOutside as (e: Event) => void);
onUnmounted(() => {
  unsubscribeClick();
});
</script>
