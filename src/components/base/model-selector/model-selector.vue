<template>
  <div :class="classes">
    <!-- Trigger -->
    <YdSelect
      v-model="localModel"
      :options="localOptions"
      :placeholder="placeholder || t('modelSelector.placeholder')"
      :size="size"
      :disabled="disabled"
      :clearable="clearable"
      @change="handleChange"
    >
      <template #prefix>
        <div :class="ns.e('prefix')" aria-hidden="true">
          <YdIcon v-if="showIcon" name="model" :size="16" focusable="false" />
          <span v-if="localModel" :class="ns.e('model-icon')">
            <svg
              viewBox="0 0 8 8"
              width="8"
              height="8"
              :style="{ color: getProviderColor(localModel) }"
            >
              <circle cx="4" cy="4" r="4" fill="currentColor" />
            </svg>
          </span>
        </div>
      </template>
    </YdSelect>

    <!-- Model info -->
    <Transition name="yd-model-fade">
      <div v-if="localModel && showInfo" :class="ns.e('info')">
        <div :class="ns.e('info-header')">
          <span :class="ns.e('info-name')">{{ selectedModelName }}</span>
          <span v-if="selectedModelDescription" :class="ns.e('info-desc')">
            {{ selectedModelDescription }}
          </span>
        </div>
        <div v-if="selectedModelMeta" :class="ns.e('info-meta')">
          <span v-if="contextWindowLabel" :class="ns.e('info-tag')">
            {{ contextWindowLabel }}
            {{ t("modelSelector.context") }}
          </span>
          <span v-if="selectedModelMeta.json_mode" :class="ns.e('info-tag')">
            {{ t("modelSelector.jsonMode") }}
          </span>
          <span v-if="selectedModelMeta.function_calling" :class="ns.e('info-tag')">
            {{ t("modelSelector.functions") }}
          </span>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import "./model-selector.css";
import { ref, computed, watch, inject } from "vue";
import { cn } from "../../../utils";
import { formatTokenCount, resolveContextWindow } from "../../../utils/context-window.js";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import { YD_FORM_KEY } from "../../../constants/injection-keys";
import YdSelect from "../../base/select/select.vue";
import YdIcon from "../icon/icon.vue";

defineOptions({
  name: "YdModelSelector",
});

export interface ModelMeta {
  /**
   * 上下文窗口，单位**千 token**（128 表示 128k）。
   * 与 `YdTokenCounter.contextLength` / `YdKnowledgeChip.contextLength` 同单位，
   * 可直接透传；换算与分档见 `utils/context-window`。
   */
  context_length?: number;
  json_mode?: boolean;
  function_calling?: boolean;
  [key: string]: unknown;
}

export interface ModelOption {
  /** 选项标签 */
  label: string;
  /** 选项值 */
  value: string;
  /** 提供商 */
  provider?: string;
  /** 描述 */
  description?: string;
  /** 元数据 */
  meta?: ModelMeta;
}

interface Props {
  /** v-model */
  modelValue?: string;
  /** 选项列表 */
  options?: ModelOption[];
  /** 占位符 */
  placeholder?: string;
  /** 是否禁用 */
  disabled?: boolean;
  /** 是否可清除 */
  clearable?: boolean;
  /** 是否显示图标 */
  showIcon?: boolean;
  /** 是否显示模型信息 */
  showInfo?: boolean;
  /** 尺寸 */
  size?: ComponentSize;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: "",
  options: () => [],
  placeholder: "",
  disabled: false,
  clearable: true,
  showIcon: true,
  showInfo: false,
});

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
  (e: "change", option: ModelOption): void;
}>();

const ns = useNamespace("yd-model-selector");
const { t } = useI18nSafe();
const { size: configSize } = useConfig();
const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const localModel = ref(props.modelValue);

interface SelectGroupOption {
  label: string;
  value: string;
}
interface SelectGroup {
  label: string;
  options: SelectGroupOption[];
}

// 按 provider 分组；仅当存在 provider 时启用分组，否则扁平展示
const localOptions = computed<SelectGroup[] | SelectGroupOption[]>(() => {
  const hasProvider = props.options.some((opt) => opt.provider);
  if (!hasProvider) {
    return props.options.map((opt) => ({ label: opt.label, value: opt.value }));
  }
  const groups = new Map<string, ModelOption[]>();
  for (const opt of props.options) {
    const key = opt.provider || "";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(opt);
  }
  const result: SelectGroup[] = [];
  for (const [provider, opts] of groups) {
    const label = provider
      ? provider.charAt(0).toUpperCase() + provider.slice(1)
      : t("modelSelector.other");
    result.push({
      label,
      options: opts.map((o) => ({ label: o.label, value: o.value })),
    });
  }
  return result;
});

const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

const classes = computed(() => cn("yd-model-selector", `yd-model-selector--${resolvedSize.value}`));

const selectedModel = computed(() => props.options.find((opt) => opt.value === localModel.value));

const selectedModelName = computed(() => selectedModel.value?.label || "");
const selectedModelDescription = computed(() => selectedModel.value?.description || "");
const selectedModelMeta = computed(() => selectedModel.value?.meta || {});

/**
 * 上下文窗口标签。换算与格式化统一走 `utils/context-window`，
 * 保证这里显示的「128k」与 token-counter 占用条的分母是同一个数。
 */
const contextWindowLabel = computed(() => {
  const window = resolveContextWindow(selectedModelMeta.value.context_length);
  return window > 0 ? formatTokenCount(window) : "";
});

function getProviderColor(modelValue: string): string {
  const provider = props.options.find((o) => o.value === modelValue)?.provider;
  if (!provider) return "var(--yd-color-fg-muted)";
  const colors: Record<string, string> = {
    openai: "#10a37f",
    anthropic: "#d97757",
    google: "#4285f4",
    mistral: "#ff6d00",
    cohere: "#39594d",
  };
  return colors[provider.toLowerCase()] || "var(--yd-color-fg-muted)";
}

function handleChange(value: string | number | (string | number)[] | undefined) {
  const fullOption = props.options.find((o) => o.value === value);
  if (fullOption) {
    emit("change", fullOption);
  }
}

watch(
  () => props.modelValue,
  (val) => {
    localModel.value = val;
  },
);

watch(localModel, (val) => {
  emit("update:modelValue", val);
});
</script>
