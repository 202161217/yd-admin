<template>
  <div
    :class="classes"
    @dragenter="handleDragEnter"
    @dragover.prevent
    @dragleave="handleDragLeave"
    @drop.prevent="handleDrop"
  >
    <!-- Drag & drop hint overlay -->
    <div v-if="isDragging && allowAttachments" :class="ns.e('drop-hint')">
      <YdIcon name="paperclip" :size="20" />
      <span>{{ t("promptInput.dropHint") }}</span>
    </div>

    <!-- Command menu -->
    <div
      v-if="showCommands"
      :class="ns.e('commands')"
      role="listbox"
      :aria-label="t('promptInput.commandMenu')"
    >
      <button
        v-for="(command, index) in commandList"
        :key="command.key"
        :class="[ns.e('command'), activeCommandIndex === index && ns.em('command', 'active')]"
        role="option"
        type="button"
        :aria-selected="activeCommandIndex === index"
        @mousedown.prevent
        @mouseenter="activeCommandIndex = index"
        @click="selectCommand(command)"
      >
        <YdIcon v-if="command.icon" :name="command.icon" :size="14" :class="ns.e('command-icon')" />
        <span :class="ns.e('command-info')">
          <span :class="ns.e('command-label')">{{ command.label }}</span>
          <span v-if="command.description" :class="ns.e('command-desc')">{{
            command.description
          }}</span>
        </span>
        <span :class="ns.e('command-key')">{{ commandTrigger }}{{ command.key }}</span>
      </button>
    </div>

    <!-- Input container：上行文本域（全宽）+ 下行操作栏（所有按钮统一排在最底一行） -->
    <div :class="ns.e('container')">
      <!-- Attachments preview：v0.6.5 移入容器内部 —— 附件是"输入器里的内容"，
           不是与输入器并列的一张卡；ChatGPT/Claude 的附件 chip 都渲染在作曲卡内部。
           渲染基准是 localFiles 而非 files prop：父组件未绑定 update:files 时
           （非受控用法）拖入的文件也能立即显示，否则"拖了附件却看不到"。
           受控用法不受影响 —— props.files 变化仍经 watch 同步进 localFiles。
           R10 改引 YdAttachmentPreview chip 变体，消灭手写胶囊重复 -->
      <div v-if="localFiles.length > 0" :class="ns.e('attachments')">
        <YdAttachmentPreview
          v-for="(file, index) in localFiles"
          :key="index"
          variant="chip"
          :file="file"
          :aria-label="t('promptInput.removeFile')"
          @remove="removeAttachment(index)"
        />
      </div>

      <!-- 文本域独占上方全宽 —— 附件等按钮不再侵入输入区 -->
      <div :class="ns.e('main')">
        <textarea
          ref="textareaRef"
          v-model="inputValue"
          :id="mergedId"
          :class="textareaClasses"
          :placeholder="placeholder || t('promptInput.placeholder')"
          :aria-label="t('promptInput.placeholder')"
          :disabled="isDisabled"
          :rows="1"
          @input="handleInput"
          @keydown="handleKeydown"
          @click="syncCaret"
          @keyup="syncCaret"
          @paste="handlePaste"
          @focus="handleFocus"
          @blur="handleBlur"
        />

        <!-- Streaming indicator -->
        <div v-if="streaming" :class="ns.e('streaming')">
          <span :class="ns.e('streaming-dot')"></span>
          <span :class="ns.e('streaming-dot')"></span>
          <span :class="ns.e('streaming-dot')"></span>
        </div>
      </div>

      <!-- 底部操作栏：左侧 = 工具行（附件 + 业务插槽） + 右侧发送/停止。
           v0.6.1：附件按钮从输入区移到这里，与工具栏同级、同尺寸 —— 原先它跨在大文本行上，
           导致"上半区一个大按钮 / 下半区一堆小按钮"的重心失衡。 -->
      <div :class="ns.e('actions')">
        <div :class="ns.e('toolbar')">
          <!-- Attachments button -->
          <button
            v-if="allowAttachments"
            type="button"
            :class="ns.e('action')"
            :disabled="isDisabled"
            :aria-label="t('promptInput.attachFile')"
            :title="t('promptInput.attachFile')"
            @click="triggerFileInput"
          >
            <YdIcon name="paperclip" :size="16" />
          </button>

          <slot name="toolbar" />
        </div>

        <div :class="ns.e('controls')">
          <!-- Stop button (streaming)：复用 YdStopButton 的 circle 形态，
               尺寸经 .yd-prompt-input__stop 注入 --yd-stop-button-size 对齐 submit 控制 -->
          <YdStopButton
            v-if="streaming && showStop"
            class="yd-prompt-input__stop"
            shape="circle"
            :disabled="isDisabled"
            :aria-label="stopLabel"
            :title="stopLabel"
            @stop="handleStop"
          />

          <!-- Submit button -->
          <button
            v-else-if="!streaming && showSubmit"
            type="button"
            :class="ns.e('submit')"
            :disabled="isDisabled || !canSubmit"
            :aria-label="t('promptInput.submit')"
            :title="t('promptInput.submit')"
            @click="handleSubmit"
          >
            <YdIcon name="arrowUp" :size="16" color="white" />
          </button>
        </div>
      </div>
    </div>

    <!-- Hidden file input -->
    <input
      ref="fileInputRef"
      :id="mergedId"
      type="file"
      :multiple="allowMultipleFiles"
      :accept="fileTypes"
      :class="ns.e('file-input')"
      @change="handleFileSelect"
    />
  </div>
</template>

<script setup lang="ts">
import "./prompt-input.css";
import { ref, computed, watch, nextTick, inject, useAttrs } from "vue";
import { cn } from "../../../utils/core";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import YdIcon from "../icon/icon.vue";
import YdAttachmentPreview from "../attachment-preview/attachment-preview.vue";
import YdStopButton from "../stop-button/stop-button.vue";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import type { FormItemContext } from "../../../constants/injection-keys";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
import { matchPromptCommands } from "./prompt-command";
import type { PromptCommand } from "./prompt-command";

defineOptions({
  name: "YdPromptInput",
});

interface Props {
  /** v-model */
  modelValue?: string;
  /** 绑定文件（真实 File 对象，可上传） */
  files?: File[];
  /** 尺寸 */
  size?: ComponentSize;
  /** 占位符 */
  placeholder?: string;
  /** 是否禁用 */
  disabled?: boolean;
  /** 是否流式输出中 */
  streaming?: boolean;
  /** 是否允许附件 */
  allowAttachments?: boolean;
  /** 是否允许多选文件 */
  allowMultipleFiles?: boolean;
  /** 接受的文件类型 */
  fileTypes?: string;
  /** 是否按Enter提交 */
  submitOnEnter?: boolean;
  /** 是否自动增高 */
  autoResize?: boolean;
  /** 最大行数 */
  maxRows?: number;
  /** 流式输出时是否显示停止按钮 */
  showStop?: boolean;
  /** 停止按钮的 aria-label / title */
  stopLabel?: string;
  /** 斜杠命令（传入后启用 / 命令菜单） */
  commands?: PromptCommand[];
  /** 命令触发前缀 */
  commandTrigger?: string;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: "",
  files: () => [],
  size: undefined,
  placeholder: "",
  disabled: false,
  streaming: false,
  allowAttachments: true,
  allowMultipleFiles: true,
  fileTypes: "image/*,.pdf,.doc,.docx,.txt",
  submitOnEnter: true,
  autoResize: true,
  maxRows: 6,
  showStop: true,
  stopLabel: "",
  commands: () => [],
  commandTrigger: "/",
});

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
  (e: "update:files", files: File[]): void;
  (e: "submit", value: string, files: File[]): void;
  (e: "stop"): void;
  (e: "focus", event: FocusEvent): void;
  (e: "blur", event: FocusEvent): void;
  /** 选中斜杠命令时触发 */
  (e: "command", command: PromptCommand): void;
}>();

const ns = useNamespace("yd-prompt-input");
const { t } = useI18nSafe();
const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
const attrs = useAttrs();
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);
const mergedId = computed<string | undefined>(() => {
  if (attrs.id !== undefined && attrs.id !== null) return String(attrs.id);
  return formItemContext?.inputId;
});
const { size: configSize } = useConfig();
const textareaRef = ref<HTMLTextAreaElement>();
const fileInputRef = ref<HTMLInputElement>();
const inputValue = ref(props.modelValue);
const localFiles = ref<File[]>([...props.files]);
const isFocused = ref(false);
const isDragging = ref(false);
const caret = ref(0);
const activeCommandIndex = ref(0);
const commandsDismissed = ref(false);

let dragDepth = 0;

const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

const classes = computed(() =>
  cn(
    "yd-prompt-input",
    `yd-prompt-input--${resolvedSize.value}`,
    isDisabled.value && "yd-prompt-input--disabled",
    props.streaming && "yd-prompt-input--streaming",
  ),
);

const textareaClasses = computed(() =>
  cn("yd-prompt-input__textarea", `yd-prompt-input__textarea--${resolvedSize.value}`),
);

const showSubmit = computed(() => !isDisabled.value);
const canSubmit = computed(() => inputValue.value.trim().length > 0 || localFiles.value.length > 0);
const stopLabel = computed(() => props.stopLabel || t("promptInput.stop"));

const commandMatches = computed(() =>
  matchPromptCommands(inputValue.value, caret.value, props.commands, props.commandTrigger),
);
const commandList = computed(() => commandMatches.value?.commands ?? []);
const showCommands = computed(
  () =>
    isFocused.value &&
    !isDisabled.value &&
    !props.streaming &&
    !commandsDismissed.value &&
    commandList.value.length > 0,
);

watch(
  () => props.modelValue,
  (val) => {
    inputValue.value = val;
  },
);

watch(
  () => props.files,
  (val) => {
    localFiles.value = [...val];
  },
);

function handleInput(event: Event) {
  const target = event.target as HTMLTextAreaElement;
  const value = target.value;
  inputValue.value = value;
  emit("update:modelValue", value);
  caret.value = target.selectionStart ?? value.length;
  commandsDismissed.value = false;
  activeCommandIndex.value = 0;

  if (props.autoResize) {
    adjustHeight();
  }
}

function handleKeydown(event: KeyboardEvent) {
  // IME 组合输入（中文/日文输入法选词）期间不触发命令/提交逻辑
  if (event.isComposing) return;
  if (showCommands.value) {
    const list = commandList.value;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      activeCommandIndex.value = (activeCommandIndex.value + 1) % list.length;
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      activeCommandIndex.value = (activeCommandIndex.value - 1 + list.length) % list.length;
      return;
    }
    if (event.key === "Enter" && !event.shiftKey && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      const command = list[activeCommandIndex.value];
      if (command) selectCommand(command);
      return;
    }
    if (event.key === "Tab") {
      event.preventDefault();
      const command = list[activeCommandIndex.value];
      if (command) selectCommand(command);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      commandsDismissed.value = true;
      return;
    }
  }

  // Enter 提交；Cmd/Ctrl+Enter 无条件提交，Shift+Enter 换行
  const isCmdEnter = event.metaKey || event.ctrlKey;
  if (event.key === "Enter" && (isCmdEnter || (props.submitOnEnter && !event.shiftKey))) {
    event.preventDefault();
    handleSubmit();
  }
}

function handleFocus(event: FocusEvent) {
  isFocused.value = true;
  commandsDismissed.value = false;
  activeCommandIndex.value = 0;
  const ta = textareaRef.value;
  caret.value = ta?.selectionStart ?? inputValue.value.length;
  emit("focus", event);
}

function handleBlur(event: FocusEvent) {
  isFocused.value = false;
  commandsDismissed.value = true;
  emit("blur", event);
}

function handleSubmit() {
  if (props.streaming || !canSubmit.value || isDisabled.value) return;
  emit("submit", inputValue.value, [...localFiles.value]);
  // 缩略图 object URL 由 YdAttachmentPreview 自行在卸载时回收
  inputValue.value = "";
  localFiles.value = [];
  emit("update:modelValue", "");
  emit("update:files", []);
  nextTick(() => adjustHeight());
}

function handleStop() {
  emit("stop");
}

function selectCommand(command: PromptCommand) {
  const match = commandMatches.value;
  if (!match) return;
  const start = match.start;
  const end = match.end;
  // 保留前缀，替换查询词为所选命令
  const replacement = `${props.commandTrigger}${command.key} `;
  const nextValue = `${inputValue.value.slice(0, start)}${replacement}${inputValue.value.slice(end)}`;
  inputValue.value = nextValue;
  emit("update:modelValue", nextValue);
  emit("command", command);
  commandsDismissed.value = true;
  activeCommandIndex.value = 0;
  caret.value = start + replacement.length;
  nextTick(() => {
    const ta = textareaRef.value;
    if (ta) {
      ta.setSelectionRange(caret.value, caret.value);
      ta.focus();
      adjustHeight();
    }
  });
}

function triggerFileInput() {
  if (!isDisabled.value) {
    fileInputRef.value?.click();
  }
}

function handleFileSelect(event: Event) {
  const target = event.target as HTMLInputElement;
  const files = target.files;
  if (files) {
    addFiles(Array.from(files));
  }
  target.value = "";
}

function addFiles(files: File[]) {
  // 保留真实 File 对象，使下游可以通过 FormData / file.slice() 等真正上传附件，
  // 避免退化成 {name,size,type} 纯对象后丢失文件数据。
  localFiles.value = [...localFiles.value, ...files];
  emit("update:files", [...localFiles.value]);
}

function handleDragEnter() {
  if (isDisabled.value || !props.allowAttachments) return;
  dragDepth += 1;
  isDragging.value = true;
}

function handleDragLeave() {
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) isDragging.value = false;
}

function handleDrop(event: DragEvent) {
  dragDepth = 0;
  isDragging.value = false;
  if (isDisabled.value || !props.allowAttachments) return;
  const items = event.dataTransfer?.files;
  if (items && items.length > 0) {
    addFiles(Array.from(items));
  }
}

function syncCaret(event: Event) {
  caret.value = (event.target as HTMLTextAreaElement).selectionStart ?? inputValue.value.length;
}

function handlePaste(event: ClipboardEvent) {
  const items = event.clipboardData?.files;
  if (!items || items.length === 0) return;
  // 剪贴板含有图片（如截图）且无文本时，作为附件追加
  const hasText = (event.clipboardData?.getData("text") ?? "").trim().length > 0;
  if (hasText) return;
  addFiles(Array.from(items));
  event.preventDefault();
}

function removeAttachment(index: number) {
  localFiles.value.splice(index, 1);
  emit("update:files", [...localFiles.value]);
}

function adjustHeight() {
  // SSR 兼容：浏览器环境之外不执行 DOM 测量
  if (typeof window === "undefined") return;
  const textarea = textareaRef.value;
  if (textarea && props.autoResize) {
    const computedStyle = window.getComputedStyle(textarea);
    const lineHeight = parseFloat(computedStyle.lineHeight) || 24;
    const maxHeight = lineHeight * props.maxRows + 8;

    textarea.style.height = "auto";
    const newHeight = Math.min(textarea.scrollHeight, maxHeight);
    textarea.style.height = `${newHeight}px`;
  }
}
</script>
