<template>
  <div class="yd-flow-chart__property-field">
    <div class="yd-flow-chart__property-label-row">
      <label class="yd-flow-chart__property-label">{{ title }}</label>
      <button type="button" class="yd-flow-chart__property-add-btn" :title="addTitle" @click="add">
        +
      </button>
    </div>
    <div
      v-for="(a, idx) in modelValue"
      :key="rowKeys[idx] ?? `__${idx}`"
      class="yd-flow-chart__property-color-row"
    >
      <select
        :value="a.type"
        class="yd-flow-chart__property-select yd-flow-chart__property-select--small"
        @change="onTypeChange(idx, $event)"
      >
        <option value="user">{{ t("approvalFlow.assigneeTypeUser") }}</option>
        <option value="role">{{ t("approvalFlow.assigneeTypeRole") }}</option>
        <option value="leader">{{ t("approvalFlow.assigneeTypeLeader") }}</option>
        <option value="formField">{{ t("approvalFlow.assigneeTypeFormField") }}</option>
      </select>

      <!-- 值：应用侧传入该类型选项清单时升级为下拉，否则维持自由输入（开放选项协议） -->
      <select
        v-if="optionsFor(a.type)"
        :value="a.value"
        class="yd-flow-chart__property-select yd-flow-chart__property-select--small"
        @change="chooseOption(idx, a, $event)"
      >
        <option value="">{{ t("approvalFlow.selectAssigneeOption") }}</option>
        <option
          v-for="opt in selectOptions(a, optionsFor(a.type) ?? [])"
          :key="opt.value"
          :value="opt.value"
        >
          {{ opt.label }}
        </option>
      </select>
      <input
        v-else
        :value="a.value"
        class="yd-flow-chart__property-input yd-flow-chart__property-input--small"
        :placeholder="t('approvalFlow.assigneeValue')"
        @input="patch(idx, { value: inputValue($event) })"
      />

      <button
        type="button"
        class="yd-flow-chart__property-remove-btn"
        :title="t('approvalFlow.removeAssignee')"
        @click="remove(idx)"
      >
        ×
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import type { ApprovalAssigneeOption, ApprovalAssigneeOptions, ApproverAssignee } from "../types";
import { useI18nSafe } from "../../../../composables/use-i18n.js";

defineOptions({ name: "YdApprovalAssigneeRules" });

const { t } = useI18nSafe();

interface Props {
  modelValue: ApproverAssignee[];
  /** 分组标题（审批人 / 抄送人） */
  title: string;
  /** 新增按钮提示文案 */
  addTitle: string;
  /** 可选选项源：缺省类型的规则值维持自由输入 */
  options?: ApprovalAssigneeOptions;
}

const props = withDefaults(defineProps<Props>(), {
  options: undefined,
});

const emit = defineEmits<{ "update:modelValue": [assignees: ApproverAssignee[]] }>();

/** 规则对象每次编辑都被整体替换，故 v-for key 必须按行位置发号，否则输入时会重建 DOM 丢焦点 */
let rowSeq = 0;
const rowKeys = ref<string[]>([]);

watch(
  () => props.modelValue.length,
  (len) => {
    while (rowKeys.value.length < len) rowKeys.value.push(`row-${++rowSeq}`);
    if (rowKeys.value.length > len) rowKeys.value.length = len;
  },
  { immediate: true },
);

/** 该规则类型是否已有选项源（leader/formField 无选项源，恒为自由输入） */
function optionsFor(type: ApproverAssignee["type"]): ApprovalAssigneeOption[] | undefined {
  if (type === "user") return props.options?.users?.length ? props.options.users : undefined;
  if (type === "role") return props.options?.roles?.length ? props.options.roles : undefined;
  return undefined;
}

/** 下拉选项：列表外的历史值置顶保留，避免切换即静默丢数据 */
function selectOptions(assignee: ApproverAssignee, list: ApprovalAssigneeOption[]) {
  const known = list.some((opt) => opt.value === assignee.value);
  return known || !assignee.value
    ? list
    : [{ value: assignee.value, label: assignee.value }, ...list];
}

/** 选中项同时写回 value 与 label；清空值时一并清除展示名，避免残留旧人名 */
function chooseOption(index: number, assignee: ApproverAssignee, event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  const list = optionsFor(assignee.type) ?? [];
  const matched = list.find((opt) => opt.value === value);
  patch(
    index,
    value
      ? { value, label: matched?.label ?? assignee.label ?? value }
      : { value, label: undefined },
  );
}

function patch(index: number, changes: Partial<ApproverAssignee>) {
  emit(
    "update:modelValue",
    props.modelValue.map((a, i) => (i === index ? { ...a, ...changes } : a)),
  );
}

function add() {
  emit("update:modelValue", [...props.modelValue, { type: "user", value: "" }]);
}

function remove(index: number) {
  rowKeys.value.splice(index, 1);
  emit(
    "update:modelValue",
    props.modelValue.filter((_, i) => i !== index),
  );
}

function typeOf(event: Event) {
  return (event.target as HTMLSelectElement).value as ApproverAssignee["type"];
}

/** S-1 fix: 类型切换时清空旧值与展示名，避免残留数据污染新类型配置 */
function onTypeChange(index: number, event: Event) {
  const newType = typeOf(event);
  patch(index, { type: newType, value: "", label: undefined });
}

function inputValue(event: Event) {
  return (event.target as HTMLInputElement).value;
}
</script>
