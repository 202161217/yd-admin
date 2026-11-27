<template>
  <div
    :class="cn('yd-pin-input', `yd-pin-input--${resolvedSize}`)"
    :style="{ '--pin-length': slotCount }"
    v-bind="restAttrs"
  >
    <div :class="e('group')">
      <input
        v-for="i in slotCount"
        :key="i"
        ref="inputRefs"
        :id="cellId(i - 1)"
        v-bind="formItemContext?.errorAriaAttrs?.value"
        :class="[
          e('input'),
          { [e('input--focused')]: focusedIndex === i - 1 },
          { [e('input--filled')]: pins[i - 1] },
          { [e('input--error')]: error },
        ]"
        type="text"
        inputmode="numeric"
        maxlength="1"
        :value="mask && pins[i - 1] ? '•' : pins[i - 1] || ''"
        :disabled="isDisabled"
        @input="handleInput($event, i - 1)"
        @keydown="handleKeydown($event, i - 1)"
        @focus="focusedIndex = i - 1"
        @blur="focusedIndex = -1"
        @paste="handlePaste"
      />
    </div>
    <div v-if="error" :class="e('error')">{{ errorMessage }}</div>
  </div>
</template>

<script setup lang="ts">
import "./pin-input.css";
import { ref, watch, computed, inject, onMounted, useAttrs } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import type { FormItemContext } from "../../../constants/injection-keys";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
const { e } = useNamespace("yd-pin-input");

defineOptions({ name: "YdPinInput", inheritAttrs: false });

interface Props {
  modelValue?: string;
  length?: number;
  disabled?: boolean;
  error?: boolean;
  errorMessage?: string;
  mask?: boolean;
  /** 挂载后自动聚焦第一个输入格（验证码 / OTP 场景的标准行为） */
  autoFocus?: boolean;
  size?: ComponentSize;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: "",
  length: 6,
  disabled: false,
  error: false,
  errorMessage: "",
  mask: false,
  autoFocus: false,
  size: undefined,
});

/**
 * 归一后的格数。
 *
 * `length` 直接驱动 `v-for` 与 `Array.from({ length })`，三类脏值各有不同的坏结果：
 *  - `Infinity` → `Array.from` 抛 `RangeError: Invalid array length`，**整个组件渲染崩溃**；
 *  - `NaN` / 负数 / 小数 → 渲染 0 个输入格，组件静默变成空气（调用方看不出原因）；
 *  - 极大值 → 挂载数万个 input（实测 10 万格需 9.5s 并产出 6.5 万个节点），页面卡死。
 * 取整 + 落到 [1, 32]：验证码 / OTP 的现实上限远小于 32，多出来的格数没有使用场景。
 */
const slotCount = computed(() => {
  const n = Math.floor(props.length);
  if (!Number.isFinite(n)) return 6;
  return Math.min(32, Math.max(1, n));
});

interface Emits {
  (e: "update:modelValue", value: string): void;
  (e: "complete", value: string): void;
}

const emit = defineEmits<Emits>();

const { size: configSize } = useConfig();
const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
const attrs = useAttrs();
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);
const mergedId = computed<string | undefined>(() => {
  if (attrs.id !== undefined && attrs.id !== null) return String(attrs.id);
  return formItemContext?.inputId;
});
/** 根元素属性：剔除 `id`（已由 `cellId` 分发给各格子），否则首格与根会撞同一 id */
const restAttrs = computed(() => {
  const { id: _ignored, ...rest } = attrs;
  void _ignored;
  return rest;
});

/**
 * 每格的唯一 id：首格沿用 `mergedId`（FormItem 的 `<label :for>` 指向它），
 * 其余带后缀。把同一个 id 复制到 N 个 `<input>` 上违反 id 唯一性 ——
 * 实测修复前 6 格 id 全等、`label[for]` 命中 6 个。
 */
function cellId(index: number): string | undefined {
  if (index === 0) return mergedId.value;
  return mergedId.value ? `${mergedId.value}-${index + 1}` : undefined;
}
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

const pins = ref<string[]>([]);
const focusedIndex = ref(-1);
const inputRefs = ref<HTMLInputElement[]>([]);

// ⚠️ `autoFocus` 是**文档已承诺但此前从未实现**的 prop（`docs/components/pin-input.md`
// 的示例与属性表都写了它，组件 Props 里却没有 → 静态属性静默 fallthrough 到根 div）。
// 聚焦必须在 `onMounted` 里做：挂载前 `inputRefs` 还没有元素。
// ⚠️ 只聚焦第一个格子（`inputRefs.value[0]`）—— 「自动聚焦」的语义是让用户马上能输入，
//    聚焦到「第一个空格」会跳过已填内容，反而打断回填场景。
onMounted(() => {
  if (props.autoFocus && !isDisabled.value) {
    inputRefs.value[0]?.focus();
  }
});

// 受控输入：modelValue 变化时整体重建
watch(
  () => props.modelValue,
  (val) => {
    pins.value = Array.from({ length: slotCount.value }, (_, i) => val?.[i] || "");
  },
  { immediate: true },
);

// 长度变化：保留已输入的字符，只补齐 / 截断。
// ⚠️ 不能在这里读 `props.modelValue` 重建：非受控用法下父组件不回写，
// modelValue 仍是旧值，会把用户刚输入的字符整体抹掉（4 位改 6 位实测清空）。
watch(
  () => slotCount.value,
  (len) => {
    const cur = pins.value;
    if (cur.length === len) return;
    pins.value = Array.from({ length: len }, (_, i) => cur[i] ?? "");
  },
);

function handleInput(event: Event, index: number) {
  const input = event.target as HTMLInputElement;
  const value = input.value;

  // Only allow single character
  if (value.length > 1) {
    input.value = value.slice(-1);
  }

  pins.value[index] = input.value;
  emitUpdate();

  // Move to next input
  if (input.value && index < slotCount.value - 1) {
    inputRefs.value[index + 1]?.focus();
  }
}

function handleKeydown(event: KeyboardEvent, index: number) {
  if (event.key === "Backspace") {
    if (!pins.value[index] && index > 0) {
      // Move to previous input and clear
      inputRefs.value[index - 1]?.focus();
      pins.value[index - 1] = "";
      emitUpdate();
    } else {
      pins.value[index] = "";
      emitUpdate();
    }
  } else if (event.key === "ArrowLeft" && index > 0) {
    inputRefs.value[index - 1]?.focus();
  } else if (event.key === "ArrowRight" && index < slotCount.value - 1) {
    inputRefs.value[index + 1]?.focus();
  }
}

function handlePaste(event: ClipboardEvent) {
  event.preventDefault();
  const paste = event.clipboardData?.getData("text") || "";
  const digits = paste.replace(/\D/g, "").slice(0, slotCount.value);
  if (digits.length === 0) return;

  // ⚠️ 先清空全部槽位再写入：粘贴语义是「替换」，不是「从头部覆盖」。
  // 旧写法只写 `digits.length` 个槽位，剩余槽位保留原值 —— 已填 `123456` 时
  // 粘贴 `99` 得到 `993456`，并把这个拼接值 emit 给父组件（验证码直接错）。
  // 用户全选后粘贴一段更短的码，意图显然是替换掉整串。
  pins.value = Array.from({ length: slotCount.value }, (_, i) => digits[i] ?? "");

  emitUpdate();

  // Focus the next empty input or the last one
  const nextIndex = Math.min(digits.length, slotCount.value - 1);
  inputRefs.value[nextIndex]?.focus();
}

function emitUpdate() {
  const value = pins.value.join("");
  emit("update:modelValue", value);
  if (value.length === slotCount.value) {
    emit("complete", value);
  }
}

// Expose focus method
defineExpose({
  focus: (index = 0) => {
    inputRefs.value[index]?.focus();
  },
  clear: () => {
    pins.value = Array.from({ length: slotCount.value }, () => "");
    emitUpdate();
    inputRefs.value[0]?.focus();
  },
});
</script>
