<template>
  <div :class="classes">
    <!-- Trigger -->
    <YdSelect
      v-model="localModel"
      :options="localOptions"
      :placeholder="placeholder || t('modelSelector.placeholder')"
      :size="size"
      :disabled="isDisabled"
      :clearable="clearable"
      @change="handleChange"
    >
      <template #prefix>
        <div :class="ns.e('prefix')" aria-hidden="true">
          <YdIcon v-if="showIcon" name="model" :size="16" />
          <span v-if="localModel" :class="ns.e('model-icon')">
            <svg
              viewBox="0 0 8 8"
              width="8"
              height="8"
              focusable="false"
              :style="{ color: getProviderColor(localModel) }"
            >
              <circle cx="4" cy="4" r="3.5" fill="currentColor" />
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

    <!--
      参数编辑区：完全由 paramSchema 驱动，组件不内置任何厂商参数表。
      不传 schema 就整块不渲染（不是渲染成空壳）。
    -->
    <div
      v-if="hasParams"
      :class="ns.e('params')"
      role="group"
      :aria-label="t('modelSelector.params')"
    >
      <div :class="ns.e('params-header')">
        <span :class="ns.e('params-title')">{{ t("modelSelector.params") }}</span>
        <button type="button" :class="ns.e('params-reset')" @click="handleResetParams">
          {{ t("modelSelector.paramsReset") }}
        </button>
      </div>

      <div v-for="item in paramSchema" :key="item.key" :class="ns.e('param')">
        <span :class="ns.e('param-label')">{{ paramLabel(item) }}</span>
        <span :class="ns.e('param-control')">
          <YdInputNumber
            v-if="item.type === 'number'"
            :model-value="numberParamValue(item)"
            :min="item.min"
            :max="item.max"
            :step="item.step ?? DEFAULT_PARAM_STEP"
            :precision="precisionFromStep(item.step)"
            :size="resolvedSize"
            @change="(value: number) => handleParamChange(item, value)"
          />
          <!-- switch 自带 aria-label，不能用 <label> 包裹：button 是 labelable 元素，
               包起来后点标签会合成一次 click，某些浏览器会连点两次 -->
          <YdSwitch
            v-else-if="item.type === 'boolean'"
            :model-value="booleanParamValue(item)"
            :size="resolvedSize"
            :aria-label="paramLabel(item)"
            @change="(value: boolean) => handleParamChange(item, value)"
          />
          <YdSelect
            v-else
            :model-value="enumParamValue(item)"
            :options="item.options ?? []"
            :size="resolvedSize"
            @change="(value) => handleParamChange(item, value)"
          />
        </span>
        <span v-if="item.description" :class="ns.e('param-desc')">{{ item.description }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./model-selector.css";
import { ref, computed, watch, inject } from "vue";
import { cn } from "../../../utils/core";
import { formatTokenCount, resolveContextWindow } from "../../../utils/context-window.js";
import {
  DEFAULT_PARAM_STEP,
  coerceParamValue,
  isSameParams,
  precisionFromStep,
  resetParams,
  resolveParams,
  type ModelParamSchema,
  type ModelParams,
} from "../../../utils/model-params.js";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import { YD_FORM_KEY } from "../../../constants/injection-keys";
import YdSelect from "../../base/select/select.vue";
import YdInputNumber from "../../base/input-number/input-number.vue";
import YdSwitch from "../../base/switch/switch.vue";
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
  /**
   * 提供商品牌色的覆盖值（任意 CSS 颜色）。
   * 缺省时按 `--yd-ai-provider-<provider>` token 取色（见 `styles/tokens/ai.css`），
   * 该 token 不存在则回落到 `--yd-ai-provider-default`。
   */
  providerColor?: string;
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
  /** v-model:params —— 当前参数值（如 `{ temperature: 0.7 }`） */
  params?: ModelParams;
  /**
   * 参数描述表。**不传（或空数组）则不渲染参数区** ——
   * 参数集合与取值范围因模型而异，组件不内置任何厂商的参数表。
   */
  paramSchema?: ModelParamSchema[];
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
  params: undefined,
  paramSchema: () => [],
  placeholder: "",
  disabled: false,
  clearable: true,
  showIcon: true,
  showInfo: false,
});
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const options = computed<ModelOption[]>(() => {
  const list = Array.isArray(props.options) ? props.options : [];
  return list.some((opt) => !opt) ? list.filter(Boolean) : list;
});
// 同一形态的第二处：模板 `v-for="item in paramSchema" :key="item.key"` 读 `item.key`，
// 数组项为 null 时抛 TypeError（与 options 崩溃形态一致）。
const paramSchema = computed<ModelParamSchema[]>(() => {
  const list = Array.isArray(props.paramSchema) ? props.paramSchema : [];
  return list.some((item) => !item) ? list.filter(Boolean) : list;
});

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
  /** 选中项变化：只回传 `value`（与 `YdSelect`/`YdCheckbox` 等保持一致）。
   *  需要完整 `ModelOption`（含 `provider` / `meta`）时请监听 `option-change`。 */
  (e: "change", value: string): void;
  /** 选中项变化：回传完整 `ModelOption`。 */
  (e: "option-change", option: ModelOption): void;
  (e: "update:params", value: ModelParams): void;
  (e: "params-change", value: ModelParams): void;
}>();

const ns = useNamespace("yd-model-selector");
const { t } = useI18nSafe();
const { size: configSize } = useConfig();
const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);

/**
 * 不再把 id 透传给内层 `YdSelect`：它自己会从 `YD_FORM_ITEM_KEY` 取 `inputId`。
 * 旧实现同时下发 id，导致同一个 id 出现在根 div（`$attrs` 透传）与控件上，
 * 表单内还与 FormItem 的 `inputId` 分叉 —— `label[for]` 只认其中一个。
 */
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
  const hasProvider = options.value.some((opt) => opt.provider);
  if (!hasProvider) {
    return options.value.map((opt) => ({ label: opt.label, value: opt.value }));
  }
  const groups = new Map<string, ModelOption[]>();
  for (const opt of options.value) {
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

const selectedModel = computed(() => options.value.find((opt) => opt.value === localModel.value));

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

/**
 * 提供商品牌色。
 *
 * 组件**不认识任何具体厂商**：只把 provider 归一成 slug，去取
 * `--yd-ai-provider-<slug>` token；该 token 不存在时回落到
 * `--yd-ai-provider-default`。颜色定义（含暗色覆盖）统一在
 * `styles/tokens/ai.css`，新增厂商只需加一条 token，不必改组件。
 *
 * ⚠️ 不要退回「组件内置 hex 表」：暗色主题下那 5 个 hex 不会跟着变，
 * 表现为深色底上一颗几乎看不见的暗色圆点，而且不会报任何错。
 */
function providerSlug(provider: string): string {
  return provider
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getProviderColor(modelValue: string): string {
  const option = options.value.find((o) => o.value === modelValue);
  if (option?.providerColor) return option.providerColor;
  const slug = option?.provider ? providerSlug(option.provider) : "";
  if (!slug) return "var(--yd-ai-provider-default)";
  return `var(--yd-ai-provider-${slug}, var(--yd-ai-provider-default))`;
}

// ── 参数编辑（schema 驱动） ───────────────────────────────────────────
const hasParams = computed(() => paramSchema.value.length > 0);

// 本地状态持有「有效值」：schema 里有、props.params 里没有的键，填 schema 默认值，
// 否则控件会显示成 0 / false 这种与真实默认值不符的样子。
const localParams = ref<ModelParams>(resolveParams(props.params, paramSchema.value));

function paramLabel(item: ModelParamSchema): string {
  return item.label || item.key;
}

function numberParamValue(item: ModelParamSchema): number {
  const value = localParams.value[item.key];
  return typeof value === "number" ? value : 0;
}

function booleanParamValue(item: ModelParamSchema): boolean {
  return localParams.value[item.key] === true;
}

function enumParamValue(item: ModelParamSchema): string | number {
  const value = localParams.value[item.key];
  return typeof value === "string" || typeof value === "number" ? value : "";
}

/** 统一出口：去重 → 更新本地 → 双向 + 变更事件 */
function applyParams(next: ModelParams): void {
  if (isSameParams(next, localParams.value)) return;
  localParams.value = next;
  emit("update:params", next);
  emit("params-change", next);
}

function handleParamChange(item: ModelParamSchema, value: unknown): void {
  const coerced = coerceParamValue(item, value);
  // 非法输入（输入框被清空、外部控件回传了别的东西）不改状态，
  // 否则 NaN / undefined 会被写进调用方的请求参数里
  if (coerced === undefined) return;
  applyParams({ ...localParams.value, [item.key]: coerced });
}

function handleResetParams(): void {
  applyParams(resetParams(localParams.value, paramSchema.value));
}

function handleChange(value: string | number | (string | number)[] | undefined) {
  // 与库内其余组件（YdSelect / YdCheckbox）统一：change 只回传 value。
  if (typeof value === "string") emit("change", value);

  // 需要完整选项（含 provider / meta）的调用方走 option-change。
  const fullOption = options.value.find((o) => o.value === value);
  if (fullOption) {
    emit("option-change", fullOption);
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

// 外部 params / paramSchema 变化时同步本地状态。
// ⚠️ 必须带 isSameParams 去重：v-model 往返时两者本就相等，无条件覆盖会把
// 用户正在输入但尚未提交的值打回去；而调用方传内联对象字面量时（`:params="{...}"`）
// 每次渲染身份都变，没有这层去重就会「边输边被重置」。
watch([() => props.params, () => paramSchema.value], () => {
  const next = resolveParams(props.params, paramSchema.value);
  if (!isSameParams(next, localParams.value)) localParams.value = next;
});
</script>
