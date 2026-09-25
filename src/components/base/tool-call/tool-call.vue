<template>
  <div :class="classes">
    <!-- Header -->
    <button
      type="button"
      :class="ns.e('header')"
      :aria-expanded="collapsible ? isExpanded : true"
      :aria-controls="contentId"
      @click="toggleExpanded"
    >
      <span :class="ns.e('status-icon')">
        <YdIcon v-if="status === 'pending'" name="clock" :size="14" />
        <YdIcon
          v-else-if="status === 'running'"
          name="loader"
          :size="14"
          :class="ns.e('spinner')"
        />
        <YdIcon v-else-if="status === 'success'" name="success-circle" :size="14" />
        <YdIcon v-else-if="status === 'error'" name="error-circle" :size="14" />
        <YdIcon v-else-if="status === 'approval'" name="shield" :size="14" />
      </span>
      <span v-if="index" :class="ns.e('index')">{{ index }}</span>
      <span :class="ns.e('tool-name')">{{ toolName }}</span>
      <span v-if="subtitle" :class="ns.e('subtitle')">{{ subtitle }}</span>
      <span :class="ns.e('expand-icon')">
        <YdIcon :name="isExpanded ? 'chevronUp' : 'chevronDown'" :size="14" />
      </span>
    </button>

    <!-- Content -->
    <Transition name="yd-expand">
      <div v-if="isExpanded" :class="ns.e('content')" :id="contentId">
        <div class="yd-expand-inner">
          <!-- Input -->
          <div v-if="formattedInput" :class="ns.e('section')">
            <div :class="ns.e('section-header')">
              <span :class="ns.e('section-label')">{{ t("toolCall.input") }}</span>
              <button
                type="button"
                :class="ns.e('copy-btn')"
                :title="copied ? t('toolCall.copied') : t('toolCall.copy')"
                @click="copyToClipboard(formattedInput)"
              >
                <YdIcon :name="copied ? 'check' : 'copy'" :size="12" />
              </button>
            </div>
            <YdCodeBlock
              :code="formattedInput"
              language="json"
              :show-header="false"
              :show-line-numbers="false"
              :copyable="false"
            />
          </div>

          <!-- Output -->
          <div v-if="formattedOutput" :class="ns.e('section')">
            <div :class="ns.e('section-header')">
              <span :class="ns.e('section-label')">{{ t("toolCall.output") }}</span>
              <button
                type="button"
                :class="ns.e('copy-btn')"
                :title="copied ? t('toolCall.copied') : t('toolCall.copy')"
                @click="copyToClipboard(formattedOutput)"
              >
                <YdIcon name="copy" :size="12" />
              </button>
            </div>
            <YdCodeBlock
              :code="formattedOutput"
              language="json"
              :show-header="false"
              :show-line-numbers="false"
              :copyable="false"
            />
          </div>

          <!-- Error -->
          <div v-if="error" :class="ns.e('error')">
            <YdIcon name="alert-circle" :size="14" />
            <span>{{ error }}</span>
          </div>

          <!-- Approval Actions -->
          <div v-if="status === 'approval'" :class="ns.e('approval-actions')">
            <button
              type="button"
              :class="[ns.e('approval-btn'), ns.em('approval-btn', 'approve')]"
              @click="handleApprove"
            >
              <YdIcon name="check" :size="14" />
              {{ t("toolCall.approve") }}
            </button>
            <button
              type="button"
              :class="[ns.e('approval-btn'), ns.em('approval-btn', 'reject')]"
              @click="handleReject"
            >
              <YdIcon name="close" :size="14" />
              {{ t("toolCall.reject") }}
            </button>
          </div>

          <!-- Duration -->
          <div v-if="duration" :class="ns.e('duration')">
            {{ formatDuration(duration) }}
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import "./tool-call.css";
import { ref, computed } from "vue";
import { cn, generateId, copyText } from "../../../utils";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import YdIcon from "../icon/icon.vue";
import YdCodeBlock from "../code-block/code-block.vue";
import type { Props } from "./types";

defineOptions({
  name: "YdToolCall",
});

const props = withDefaults(defineProps<Props>(), {
  subtitle: "",
  status: "success",
  index: undefined,
  input: undefined,
  output: undefined,
  error: "",
  duration: 0,
  defaultExpanded: false,
  collapsible: true,
});

const emit = defineEmits<{
  /** 审批通过 */
  approve: [];
  /** 审批拒绝 */
  reject: [];
}>();

const { t } = useI18nSafe();
const ns = useNamespace("yd-tool-call");
const { size: configSize } = useConfig();
const isExpanded = ref(props.defaultExpanded);
const contentId = generateId("yd-tool-call");
const copied = ref(false);

const resolvedSize = computed(() => props.size ?? configSize.value);

const classes = computed(() =>
  cn(
    "yd-tool-call",
    `yd-tool-call--${resolvedSize.value}`,
    `yd-tool-call--${props.status}`,
    isExpanded.value && "yd-tool-call--expanded",
  ),
);

const formattedInput = computed(() => {
  if (!props.input) return "";
  if (typeof props.input === "string") return props.input;
  try {
    return JSON.stringify(props.input, null, 2);
  } catch {
    return String(props.input);
  }
});

const formattedOutput = computed(() => {
  if (!props.output) return "";
  if (typeof props.output === "string") return props.output;
  try {
    return JSON.stringify(props.output, null, 2);
  } catch {
    return String(props.output);
  }
});

function toggleExpanded() {
  if (props.collapsible) {
    isExpanded.value = !isExpanded.value;
  }
}

function copyToClipboard(text: string) {
  const succeed = () => {
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 2000);
  };
  void copyText(text).then((ok) => {
    if (ok) succeed();
  });
}

function handleApprove() {
  emit("approve");
}

function handleReject() {
  emit("reject");
}

function formatDuration(ms: number): string {
  if (ms < 1000) {
    return `${ms}ms`;
  }
  return `${(ms / 1000).toFixed(1)}s`;
}
</script>
