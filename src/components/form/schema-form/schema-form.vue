<template>
  <YdForm
    ref="formRef"
    :model-value="localModel"
    :rules="rules"
    :layout="layout"
    :label-width="labelWidth"
    :label-position="labelPosition"
    :disabled="disabled"
    @submit="handleSubmit"
  >
    <template
      v-for="(field, fieldIndex) in visibleFields"
      :key="`${isFieldSchema(field) ? field.name : (field as { type: string }).type}-${fieldIndex}`"
    >
      <!-- Group -->
      <template v-if="isGroupSchema(field)">
        <fieldset :class="e('group')">
          <legend v-if="field.title || field.collapsible" :class="e('group-title')">
            <button
              v-if="field.collapsible"
              type="button"
              :class="e('group-toggle')"
              :aria-expanded="!isGroupCollapsed(field, fieldIndex)"
              :aria-label="
                isGroupCollapsed(field, fieldIndex)
                  ? t('schemaForm.expandGroup')
                  : t('schemaForm.collapseGroup')
              "
              @click.stop="toggleGroup(field, fieldIndex)"
            >
              <YdIcon
                :name="isGroupCollapsed(field, fieldIndex) ? 'chevronDown' : 'chevronUp'"
                :size="14"
              />
            </button>
            <span v-if="field.title">{{ field.title }}</span>
          </legend>
          <p v-if="field.description" :class="e('group-desc')">
            {{ field.description }}
          </p>
          <slot :name="`group-${field.title}`" />
          <!--
            ⚠️ `children` 必须在这里渲染：GroupSchema 把 children 声明为**必填**，
            且 filterFields 会递归过滤它们；此前只渲染了 `group-${title}` 插槽，
            导致分组里的字段整块消失（声明了却没人渲染的静默缺陷）。
            嵌套深度与 Row 一致：容器内只渲染字段节点。

            折叠用 `v-show` 而非 `v-if`：字段保持挂载，收起再展开不会丢校验态与输入焦点。
          -->
          <div v-show="!isGroupCollapsed(field, fieldIndex)" :class="e('group-body')">
            <template
              v-for="child in field.children"
              :key="isFieldSchema(child) ? child.name : (child as { type: string }).type"
            >
              <template v-if="isFieldSchema(child)">
                <YdFormItem
                  :prop="child.name"
                  :label="child.label"
                  :required="hasRequiredRule(child)"
                  :label-width="child.labelWidth"
                  :label-align="child.labelAlign"
                  :label-colon="child.labelColon"
                  :label-background="child.labelBackground"
                  :label-bold="child.labelBold"
                  :label-overflow="child.labelOverflow"
                  :label-prefix="child.labelPrefix"
                  :label-suffix="child.labelSuffix"
                  :content-align="child.contentAlign"
                  :content-class-name="child.contentClassName"
                  :content-style="child.contentStyle"
                  :title-class-name="child.titleClassName"
                  :title-style="child.titleStyle"
                  :span="child.span"
                  :show-title="child.showTitle"
                  :vertical="child.vertical"
                  :padding="child.padding"
                  :data-field="child.name"
                >
                  <slot :name="child.name">
                    <component
                      :is="getComponent(child)"
                      v-model="localModel[child.name]"
                      v-bind="child.componentProps"
                      :placeholder="child.placeholder"
                      :disabled="child.disabled"
                      :options="child.options"
                      @update:model-value="(v: unknown) => handleChange(child.name, v)"
                    />
                  </slot>
                </YdFormItem>
              </template>
            </template>
          </div>
        </fieldset>
      </template>

      <!-- Row -->
      <template v-else-if="isRowSchema(field)">
        <div :class="e('row')" :style="{ gap: `${field.gutter || 16}px` }">
          <template
            v-for="child in field.children"
            :key="isFieldSchema(child) ? child.name : (child as { type: string }).type"
          >
            <template v-if="isFieldSchema(child)">
              <YdFormItem
                :prop="child.name"
                :label="child.label"
                :required="hasRequiredRule(child)"
                :label-width="child.labelWidth"
                :label-align="child.labelAlign"
                :label-colon="child.labelColon"
                :label-background="child.labelBackground"
                :label-bold="child.labelBold"
                :label-overflow="child.labelOverflow"
                :label-prefix="child.labelPrefix"
                :label-suffix="child.labelSuffix"
                :content-align="child.contentAlign"
                :content-class-name="child.contentClassName"
                :content-style="child.contentStyle"
                :title-class-name="child.titleClassName"
                :title-style="child.titleStyle"
                :span="child.span"
                :show-title="child.showTitle"
                :vertical="child.vertical"
                :padding="child.padding"
                :data-field="child.name"
              >
                <slot :name="child.name">
                  <component
                    :is="getComponent(child)"
                    v-model="localModel[child.name]"
                    v-bind="child.componentProps"
                    :placeholder="child.placeholder"
                    :disabled="child.disabled"
                    :options="child.options"
                    @update:model-value="(v: unknown) => handleChange(child.name, v)"
                  />
                </slot>
              </YdFormItem>
            </template>
          </template>
        </div>
      </template>

      <!-- Slot -->
      <template v-else-if="isSlotSchema(field)">
        <slot :name="field.name" />
      </template>

      <!-- Field -->
      <template v-else-if="isFieldSchema(field)">
        <YdFormItem
          :prop="field.name"
          :label="field.label"
          :required="hasRequiredRule(field)"
          :label-width="field.labelWidth"
          :label-align="field.labelAlign"
          :label-colon="field.labelColon"
          :label-background="field.labelBackground"
          :label-bold="field.labelBold"
          :label-overflow="field.labelOverflow"
          :label-prefix="field.labelPrefix"
          :label-suffix="field.labelSuffix"
          :content-align="field.contentAlign"
          :content-class-name="field.contentClassName"
          :content-style="field.contentStyle"
          :title-class-name="field.titleClassName"
          :title-style="field.titleStyle"
          :span="field.span"
          :show-title="field.showTitle"
          :vertical="field.vertical"
          :padding="field.padding"
          :data-field="field.name"
        >
          <slot :name="field.name">
            <component
              :is="getComponent(field)"
              v-model="localModel[field.name]"
              v-bind="field.componentProps"
              :placeholder="field.placeholder"
              :disabled="field.disabled"
              :options="field.options"
              @update:model-value="(v: unknown) => handleChange(field.name, v)"
            />
          </slot>
        </YdFormItem>
      </template>
    </template>

    <!-- Default slot for custom content -->
    <slot />
  </YdForm>
</template>

<script setup lang="ts">
import "./schema-form.css";
import { computed, ref, watch } from "vue";
import type { FormSchema, FieldSchema, GroupSchema, FormRules } from "../types";
import { useFormSchema, filterFields as filterFieldsForSchema } from "../useFormSchema";

// Components
import YdForm from "../../form/form/form.vue";
import YdFormItem from "../../form/form-item/form-item.vue";
import YdInput from "../../base/input/input.vue";
import YdTextarea from "../../base/textarea/textarea.vue";
import YdSelect from "../../base/select/select.vue";
import YdRadioGroup from "../../base/radio/radio-group.vue";
import YdCheckboxGroup from "../../base/checkbox/checkbox-group.vue";
import YdSwitch from "../../base/switch/switch.vue";
import YdDatePicker from "../../base/date-picker/date-picker.vue";
import YdDateRangePicker from "../../base/date-picker/date-range-picker.vue";
import YdInputNumber from "../../base/input-number/input-number.vue";
import YdTimePicker from "../../base/time-picker/time-picker.vue";
import YdCascader from "../../base/cascader/cascader.vue";
import YdAutoComplete from "../../base/auto-complete/auto-complete.vue";
import YdRate from "../../base/rate/rate.vue";
import YdSlider from "../../base/slider/slider.vue";
import YdIcon from "../../base/icon/icon.vue";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales";
const { e } = useNamespace("yd-schema-form");

defineOptions({
  name: "YdSchemaForm",
});

interface Props {
  schema: FormSchema[];
  modelValue?: Record<string, unknown>;
  labelWidth?: string;
  layout?: "horizontal" | "vertical" | "inline";
  labelPosition?: "left" | "right" | "top";
  disabled?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => ({}),
  labelWidth: "100px",
  layout: "vertical",
  labelPosition: "top",
  disabled: false,
});

interface Emits {
  (e: "update:modelValue", value: Record<string, unknown>): void;
  (e: "change", name: string, value: unknown): void;
  (e: "submit", values: Record<string, unknown>): void;
  (e: "reset"): void;
}

const emit = defineEmits<Emits>();

const formRef = ref();

// Local model —— 内部持有、与 props 双向同步（2026-11-02 修复 resetFields）。
//
// 原实现是 `get: () => props.modelValue`，直接引用 props。问题有三：
//   ① 模板用 `v-model="localModel[field.name]"` 直接改对象属性 —— 改的是
//      `props.modelValue` 引用的那个对象（违反单向数据流），且不触发 computed setter；
//   ② `modelValue` 的默认值是 `() => ({})`，每次访问都返回**新对象**，写入即丢失；
//   ③ `resetFields()` 只重置内部 model，模板仍渲染 props 里的旧值。
//
// 现在内部持有一份 ref：初始化时从 props 拷贝，props 变化时同步进来（外部控制），
// 内部修改后 emit 出去（既有同步语义不变）。
const localModel = ref<Record<string, unknown>>({ ...props.modelValue });

// 外部 modelValue 变化 → 同步进内部（仅在确有差异时，避免无谓重建）
watch(
  () => props.modelValue,
  (val) => {
    if (!val) return;
    const cur = localModel.value;
    const keys = new Set([...Object.keys(cur), ...Object.keys(val)]);
    let changed = false;
    for (const k of keys) {
      if (cur[k] !== val[k]) {
        changed = true;
        break;
      }
    }
    if (changed) localModel.value = { ...val };
  },
  { deep: true },
);

// useFormSchema hook（schema 传 getter：动态替换后 validate/resetFields 仍读最新数组）
const {
  modelValue: internalModel,
  schema: filteredSchemaRef,
  actions,
} = useFormSchema(() => props.schema, props.modelValue);

const computedSchema = filteredSchemaRef;

// 收集 schema 中所有被 if/dependencies 条件引用的"依赖字段名"。
// 仅当这些字段的值发生变化时，过滤结果才可能改变，据此避免无谓的全量重建。
const BOOLEAN_TOKENS = new Set(["true", "false", "null", "undefined"]);
function collectDependentNames(schema: FormSchema[]): {
  names: string[];
  hasFunctionCondition: boolean;
} {
  const names = new Set<string>();
  let hasFunctionCondition = false;
  const walk = (items: FormSchema[]) => {
    for (const item of items) {
      if (isGroupSchema(item) || isRowSchema(item)) {
        if (item.children) walk(item.children);
        continue;
      }
      if (isSlotSchema(item)) continue;
      const field = item as FieldSchema;
      field.dependencies?.forEach((dep) => names.add(dep));
      if (typeof field.if === "function") {
        // 函数条件无法静态分析其依赖字段，退化为"任意字段变化都可能影响过滤"
        hasFunctionCondition = true;
      } else if (typeof field.if === "string") {
        const re = /[a-zA-Z_]\w*/g;
        let m: RegExpExecArray | null;
        while ((m = re.exec(field.if)) !== null) {
          if (!BOOLEAN_TOKENS.has(m[0])) names.add(m[0]);
        }
      }
    }
  };
  walk(schema);
  return { names: [...names], hasFunctionCondition };
}

// 当前 schema 的依赖字段集（schema 变化时在下方 watch 中重建）
let dependent = collectDependentNames(props.schema);

// internalModel 上一次的浅快照，用于在 deep watch 中定位"本次实际变化的字段"。
// 由于只对顶层字段做引用比较，与现有 emit 逻辑的语义保持一致，且足够触发 if/dependencies 判定。
let lastModel: Record<string, unknown> = { ...internalModel };

// Sync localModel changes to useFormSchema's internal model
watch(
  localModel,
  (val) => {
    Object.keys(val).forEach((key) => {
      if (internalModel[key] !== val[key]) {
        internalModel[key] = val[key];
      }
    });
  },
  { deep: true },
);

// Sync internalModel changes back to localModel (e.g. from actions.setFieldValue / resetFields)
// and re-filter schema — but only when a dependency field actually changed, avoiding a full rebuild
// on every keystroke of unrelated fields.
watch(
  internalModel,
  (val) => {
    // 通过上一次快照对比，找出本次真正发生变化的字段
    const changedNames: string[] = [];
    for (const key of Object.keys(lastModel)) {
      if (!(key in val) || lastModel[key] !== val[key]) changedNames.push(key);
    }
    for (const key of Object.keys(val)) {
      if (!(key in lastModel)) changedNames.push(key);
    }
    lastModel = { ...val };

    // 将 internalModel 的变更回写到外部 modelValue（存在差异时才 emit，保持同步语义）
    const current = localModel.value;
    let changed = false;
    for (const key of changedNames) {
      if (current[key] !== val[key]) {
        changed = true;
        break;
      }
    }
    if (changed) {
      emit("update:modelValue", { ...val });
    }

    // 增量过滤：仅当本次变更涉及被 if/dependencies 引用的字段时才重建过滤 schema，
    // 否则可见字段结构不受影响，直接复用上一次结果，避免全量遍历重建。
    const needRefilter =
      changedNames.length > 0 &&
      (dependent.hasFunctionCondition ||
        changedNames.some((name) => dependent.names.includes(name)));
    if (needRefilter) {
      computedSchema.value = filterFieldsForSchema(props.schema, val);
    }
  },
  { deep: true },
);

// Watch for external schema changes
watch(
  () => props.schema,
  (newSchema) => {
    dependent = collectDependentNames(newSchema);
    lastModel = { ...internalModel };
    const newFiltered = filterFieldsForSchema(newSchema, internalModel);
    computedSchema.value = newFiltered;
  },
);

// Visible fields
const visibleFields = computed(() => computedSchema.value);

/**
 * 分组折叠状态（`GroupSchema.collapsible`）。
 *
 * ⚠️ 键不能用 schema 对象本身：`filterFields` 会为 group/row 生成 `{ ...item, children }`
 * **新对象**，每次重算身份都变，按对象存状态会全部丢失。这里按 `title` 作键
 * （无 title 时退化为该 group 在可见列表里的下标），与「同名字段本就无法区分」的现状一致。
 */
const collapsedGroups = ref<Record<string, boolean>>({});

function groupStateKey(field: GroupSchema, index: number) {
  return field.title ? `title:${field.title}` : `index:${index}`;
}

function isGroupCollapsed(field: GroupSchema, index: number) {
  return collapsedGroups.value[groupStateKey(field, index)] === true;
}

function toggleGroup(field: GroupSchema, index: number) {
  const key = groupStateKey(field, index);
  collapsedGroups.value = { ...collapsedGroups.value, [key]: !isGroupCollapsed(field, index) };
}

// Rules
const rules = computed<FormRules>(() => {
  const r: FormRules = {};
  for (const field of computedSchema.value) {
    if (isFieldSchema(field) && field.rules?.length) {
      r[field.name] = field.rules;
    }
  }
  return r;
});

// Component mapping
const componentMap: Record<string, object> = {
  Input: YdInput,
  InputNumber: YdInputNumber,
  Textarea: YdTextarea,
  Select: YdSelect,
  RadioGroup: YdRadioGroup,
  CheckboxGroup: YdCheckboxGroup,
  Switch: YdSwitch,
  DatePicker: YdDatePicker,
  DateRangePicker: YdDateRangePicker,
  TimePicker: YdTimePicker,
  Cascader: YdCascader,
  AutoComplete: YdAutoComplete,
  Rate: YdRate,
  Slider: YdSlider,
};

// Type guards
function isGroupSchema(item: FormSchema): item is GroupSchema {
  return "type" in item && item.type === "group";
}

function isRowSchema(
  item: FormSchema,
): item is { type: "row"; gutter?: number; children: FormSchema[] } {
  return "type" in item && item.type === "row";
}

function isSlotSchema(item: FormSchema): item is { type: "slot"; name: string } {
  return "type" in item && item.type === "slot";
}

function isFieldSchema(item: FormSchema): item is FieldSchema {
  return !("type" in item);
}

function getComponent(field: FieldSchema) {
  const name = field.component || "Input";
  const component = componentMap[name];
  if (!component) {
    if (import.meta.env?.DEV) {
      console.warn(`[YdSchemaForm] Unknown component "${name}", falling back to Input.`);
    }
    return componentMap.Input;
  }
  return component;
}

function hasRequiredRule(field: FieldSchema) {
  return field.rules?.some((r) => r.required);
}

// 注意：这里直接修改 localModel.value 的字段（就地写），而非 spread 创建新对象，
// 是有意的性能取舍。SchemaForm 可能有 10+ 字段，每次 change 都 spread 会触发所有子组件重渲染。
// localModel 自 2026-11-02 起是组件内部持有的 ref（不再是 props.modelValue 的引用），
// 因此就地修改是安全的 —— 不会越权改父组件数据。
// ⚠️ `YdForm` **只接收 `model-value`、不发射 `update:modelValue`**
//   （它是「单向 prop + 语义事件」组件，见 docs/components/form.md），
//   因此上面写的是 `:model-value` 而非 `v-model` —— 后者会挂一个永不触发的监听器。
function handleChange(name: string, value: unknown) {
  if (typeof localModel.value === "object" && localModel.value !== null) {
    (localModel.value as Record<string, unknown>)[name] = value;
  }
  emit("change", name, value);
}

async function handleSubmit() {
  const result = await actions.submit();
  if (result && "valid" in result && !result.valid) return;
  emit("submit", result as Record<string, unknown>);
}

defineExpose({
  validate: actions.validate,
  // ⚠️ `reset` 事件此前只声明、从未 emit（Emits 里有、运行时永远收不到）。
  //    这里把它接到公开的 resetFields 上，保证「声明了的事件确实会触发」。
  //
  // resetFields 的三步（2026-11-02 修复后语义）：
  //   ① `actions.resetFields()` 把 useFormSchema 内部 model 恢复到创建时的 baseline
  //   ② 把重置结果写回 localModel（模板绑定的那一份），否则界面仍显示旧值
  //   ③ emit 出去，让受控用法下的父组件同步
  resetFields: () => {
    actions.resetFields();
    localModel.value = { ...internalModel };
    emit("update:modelValue", { ...internalModel });
    emit("reset");
  },
  scrollToField: (name: string) => {
    actions.scrollToField(name, formRef.value?.$el);
  },
});
</script>
