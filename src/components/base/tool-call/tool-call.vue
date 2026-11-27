<template>
  <div :class="classes">
    <!-- Header -->
    <button
      type="button"
      :class="ns.e('header')"
      :aria-expanded="collapsible ? isExpanded : true"
      :aria-controls="contentRendered ? contentId : undefined"
      @click="toggleExpanded"
    >
      <!-- 状态此前只由图标表达 ⇒ 读屏用户完全拿不到；补 `role="img"` + 本地化文案 -->
      <span :class="ns.e('status-icon')" role="img" :aria-label="statusLabel">
        <YdIcon v-if="safeStatus === 'pending'" name="clock" :size="14" />
        <YdIcon
          v-else-if="safeStatus === 'running'"
          name="loader"
          :size="14"
          :class="ns.e('spinner')"
        />
        <YdIcon v-else-if="safeStatus === 'success'" name="success-circle" :size="14" />
        <YdIcon v-else-if="safeStatus === 'error'" name="error-circle" :size="14" />
        <YdIcon v-else-if="safeStatus === 'approval'" name="shield" :size="14" />
      </span>
      <span v-if="safeIndex !== undefined" :class="ns.e('index')">{{ safeIndex }}</span>
      <span :class="ns.e('tool-name')">{{ toolName }}</span>
      <span v-if="subtitle" :class="ns.e('subtitle')">{{ subtitle }}</span>
      <span v-if="collapsible" :class="ns.e('expand-icon')">
        <YdIcon :name="isExpanded ? 'chevronUp' : 'chevronDown'" :size="14" />
      </span>
    </button>

    <!-- Content -->
    <Transition name="yd-expand">
      <div v-if="contentRendered" :class="ns.e('content')" :id="contentId">
        <div class="yd-expand-inner">
          <!-- Input -->
          <div v-if="formattedInput" :class="ns.e('section')">
            <div :class="ns.e('section-header')">
              <span :class="ns.e('section-label')">{{ t("toolCall.input") }}</span>
              <!-- ⚠️ `title` 不是可靠的可访问名：图标按钮必须同时给 `aria-label` -->
              <button
                type="button"
                :class="ns.e('copy-btn')"
                :title="copiedInput ? t('toolCall.copied') : t('toolCall.copy')"
                :aria-label="formattedInputLabel"
                @click="copyToClipboard(formattedInput, 'input')"
              >
                <YdIcon :name="copiedInput ? 'check' : 'copy'" :size="12" />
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
                :title="copiedOutput ? t('toolCall.copied') : t('toolCall.copy')"
                :aria-label="formattedOutputLabel"
                @click="copyToClipboard(formattedOutput, 'output')"
              >
                <YdIcon :name="copiedOutput ? 'check' : 'copy'" :size="12" />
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
          <div v-if="error" :class="ns.e('error')" role="alert">
            <YdIcon name="alert-circle" :size="14" />
            <span>{{ error }}</span>
          </div>

          <!-- Approval Actions -->
          <div v-if="safeStatus === 'approval'" :class="ns.e('approval-actions')">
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
import { ref, computed, onUnmounted, useId } from "vue";
import { cn } from "../../../utils/core";
import { copyText } from "../../../utils/clipboard";
import { formatDuration as formatDurationShared } from "../../../utils/format-duration";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import YdIcon from "../icon/icon.vue";
import YdCodeBlock from "../code-block/code-block.vue";
import type { Props, ToolCallStatus } from "./types";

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
const contentId = `yd-tool-call-${useId()}`;
/** 当前处于「已复制」态的区域：input / output 互不影响 */
const copiedField = ref<"input" | "output" | null>(null);
// 复位定时器跨字段共享：连续复制两个字段时旧定时器必须先取消，
// 否则 2s 后旧回调会把新复制的字段提前复位（且卸载后仍写 ref）
let copiedResetTimer: ReturnType<typeof setTimeout> | null = null;

const resolvedSize = computed(() => props.size ?? configSize.value);

const VALID_STATUS: readonly ToolCallStatus[] = [
  "pending",
  "running",
  "success",
  "error",
  "approval",
];
/**
 * 越界 status 回落 `"success"`。
 *
 * `ToolCallStatus` 只是编译期约束：`use-chat.ts` 把流式 `chunk.status` 原样写进
 * `AiToolCall.status`，`ai-session.ts` 的 `normalizeSession` 只校验 `id` / `role`，
 * 因此后端回填或导入的会话可带任意字符串。原样透传会让四处同时静默失效：
 * 5 个 `v-if` 分支全不命中 ⇒ **一个状态图标都不渲染**；
 * `t()` 缺键返回 key 本身 ⇒ `aria-label` 被读屏念成 `toolCall.weird`；
 * 生成 CSS 里不存在的 `--weird` 修饰类；`approval` 操作区不可达。
 * 回落值取 `default` 同值（`"success"`），使「未传」与「传了坏值」表现一致。
 */
const safeStatus = computed<ToolCallStatus>(() => {
  const raw = props.status;
  return raw && VALID_STATUS.includes(raw) ? raw : "success";
});

/**
 * 链式序号（第二百一十九轮）。原判据是 `v-if="index"` —— `Infinity` / `-Infinity`
 * 都是 truthy，实测渲染出 `"Infinity"`；而 `0` 是 falsy，正常的「第 0 项」反而不显示。
 * 语义是「1 起的正整数序号」：非有限数与 `<= 0` 一律视为未提供。
 */
const safeIndex = computed(() => {
  if (typeof props.index !== "number" || !Number.isFinite(props.index)) return undefined;
  return props.index > 0 ? Math.floor(props.index) : undefined;
});

const classes = computed(() =>
  cn(
    "yd-tool-call",
    `yd-tool-call--${resolvedSize.value}`,
    `yd-tool-call--${safeStatus.value}`,
    isExpanded.value && "yd-tool-call--expanded",
  ),
);

/**
 * 内容区与 `v-if` 同源渲染；目标不存在时挂 `aria-controls` 是悬空引用。
 * `collapsible: false` 的语义是「始终展开、不可折叠」（与 `aria-expanded` 恒 `true` 一致），
 * 因此内容区必须常驻 —— 只判 `isExpanded` 会让该模式下整块内容永不渲染。
 */
const contentRendered = computed(() => !props.collapsible || isExpanded.value);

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

/**
 * 状态文案：图标之外唯一能被读屏拿到的状态载体。
 *
 * ⚠️ 不要写成 `t(...) || String(props.status)` —— `t()` 缺键时返回 **key 本身**
 * （`use-i18n.ts` 的 `fallbackT` 末行与 vue-i18n 同口径），`||` 永远不会触发，
 * 那是死兜底。防越界只能靠上面的 `safeStatus` 白名单。
 */
const statusLabel = computed(() => t(`toolCall.${safeStatus.value}` as never));

const copiedInput = computed(() => copiedField.value === "input");
const copiedOutput = computed(() => copiedField.value === "output");

/** 两个复制按钮必须可区分，否则读屏只听到两个「复制」 */
const formattedInputLabel = computed(() =>
  copiedInput.value ? t("toolCall.copied") : t("toolCall.copyInput"),
);
const formattedOutputLabel = computed(() =>
  copiedOutput.value ? t("toolCall.copied") : t("toolCall.copyOutput"),
);

function toggleExpanded() {
  if (props.collapsible) {
    isExpanded.value = !isExpanded.value;
  }
}

function copyToClipboard(text: string, field: "input" | "output") {
  const succeed = () => {
    if (copiedResetTimer) clearTimeout(copiedResetTimer);
    copiedField.value = field;
    copiedResetTimer = setTimeout(() => {
      if (copiedField.value === field) copiedField.value = null;
    }, 2000);
  };
  void copyText(text).then((ok) => {
    if (ok) succeed();
  });
}

onUnmounted(() => {
  if (copiedResetTimer) {
    clearTimeout(copiedResetTimer);
    copiedResetTimer = null;
  }
});

function handleApprove() {
  emit("approve");
}

function handleReject() {
  emit("reject");
}

function formatDuration(ms: number): string {
  // 工具调用耗时保持两档（ms/s），与共享三档实现的秒档无上限分支逐字符一致
  return formatDurationShared(ms, { minutes: false });
}
</script>
