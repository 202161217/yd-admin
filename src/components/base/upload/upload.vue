<template>
  <div :class="cn('yd-upload')">
    <div :class="e('list')">
      <div v-for="(file, index) in fileList" :key="file.uid || index" :class="e('file')">
        <span :class="e('file-name')">
          <span :class="e('file-icon')"><YdIcon :name="getFileIcon(file.name)" :size="16" /></span>
          {{ file.name }}
        </span>
        <span :class="e('file-size')">{{ formatSize(file.size) }}</span>
        <span v-if="file.status === 'uploading'" :class="e('file-status')">
          <YdSpin :size="16" />
        </span>
        <span
          v-else-if="file.status === 'success'"
          :class="[e('file-status'), e('file-status--success')]"
        >
          <YdIcon name="check" :size="16" />
        </span>
        <span
          v-else-if="file.status === 'error'"
          :class="[e('file-status'), e('file-status--error')]"
          :title="file.errorMessage"
        >
          <YdIcon name="close" :size="16" />
        </span>
        <button v-if="!disabled" :class="e('file-remove')" @click="handleRemove(index)">
          <YdIcon name="close" :size="14" />
        </button>
      </div>
    </div>

    <div
      :class="[
        e('trigger'),
        { [e('trigger--dragover')]: isDragOver, [e('trigger--disabled')]: disabled },
      ]"
      role="button"
      tabindex="0"
      :aria-label="t('upload.clickOrDrag')"
      @click="handleClick"
      @keydown.enter="handleClick"
      @keydown.space.prevent="handleClick"
      @dragover.prevent="isDragOver = true"
      @dragleave="isDragOver = false"
      @drop.prevent="handleDrop"
    >
      <input
        ref="inputRef"
        type="file"
        :multiple="multiple"
        :accept="accept"
        :disabled="disabled"
        hidden
        @change="handleFileChange"
      />
      <slot>
        <div :class="e('trigger-content')">
          <YdIcon name="upload" :size="32" />
          <span :class="e('trigger-text')">{{ t("upload.clickOrDrag") }}</span>
        </div>
      </slot>
    </div>

    <div v-if="tip" :class="e('tip')">{{ tip }}</div>
  </div>
</template>

<script setup lang="ts">
import "./upload.css";
import { onUnmounted, ref } from "vue";
import { cn, generateId } from "../../../utils/core";
import { t } from "../../../locales";
import YdIcon from "../icon/icon.vue";
import YdSpin from "../../feedback/spin/spin.vue";
import { useNamespace } from "../../../composables/use-namespace";
const { e } = useNamespace("yd-upload");

defineOptions({ name: "YdUpload" });

/**
 * 上传文件状态
 * ⚠️ 安全提示: 客户端校验仅用于用户体验，服务端必须再次校验
 *
 * 对外透出见 `base/index.ts` 的 `export type { UploadFile }` ——
 * 消费方用 `ref<UploadFile[]>` 标注 `v-model:file-list` 的目标时不必自建同形类型
 * （自建副本会漏掉 `uid` / `size` 这类必填字段，接类型检查后即报 TS2322）。
 */
export interface UploadFile {
  uid: string;
  name: string;
  size: number;
  status: "uploading" | "success" | "error";
  raw?: File;
  url?: string;
  /** 服务端返回的错误信息 */
  errorMessage?: string;
}

interface Props {
  fileList?: UploadFile[];
  multiple?: boolean;
  accept?: string;
  disabled?: boolean;
  /** 文件大小限制（单位：MB） - 客户端校验，服务端应再次校验 */
  maxSize?: number;
  /** 文件数量限制 - 客户端校验，服务端应再次校验 */
  maxCount?: number;
  tip?: string;
  /** 自定义上传函数；未配置时条目置 error（或由 mockUpload 走演示路径） */
  customRequest?: (file: File) => Promise<{ url?: string }>;
  /** 上传前校验钩子，返回 false 或 Promise<false> 可取消上传 */
  beforeUpload?: (file: File, fileList: File[]) => boolean | Promise<boolean>;
  /**
   * 上传后校验钩子 (服务端校验)
   * 用于处理服务端返回的校验结果，如文件类型、大小、内容安全等
   *
   * @example
   * ```vue
   * <YdUpload
   *   :after-upload="handleAfterUpload"
   * />
   *
   * // 在父组件中
   * async function handleAfterUpload(response: any, file: File) {
   *   if (response.code !== 200) {
   *     // 服务端校验失败
   *     return { success: false, message: response.message };
   *   }
   *   return { success: true, url: response.data.url };
   * }
   * ```
   */
  afterUpload?: (
    response: unknown,
    file: File,
  ) => Promise<{ success: boolean; url?: string; message?: string }>;
  /**
   * 演示用假上传：仅在未配置 customRequest 时生效，延时后直接置 success。
   * 默认 false——无上传处理器时条目置 error 并输出警告，避免误导接入方。
   */
  mockUpload?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  fileList: () => [],
  multiple: false,
  accept: "",
  disabled: false,
  maxSize: 10,
  maxCount: 9,
  tip: "",
  beforeUpload: undefined,
  afterUpload: undefined,
  mockUpload: false,
});

interface Emits {
  (e: "update:fileList", value: UploadFile[]): void;
  (e: "change", file: UploadFile, fileList: UploadFile[]): void;
  (e: "remove", file: UploadFile, fileList: UploadFile[]): void;
  (e: "exceed", file: File): void;
  /**
   * 服务端校验失败事件
   * 当 afterUpload 钩子返回 success: false 时触发
   */
  (e: "validate-error", file: UploadFile, message: string): void;
}

const emit = defineEmits<Emits>();
const inputRef = ref<HTMLInputElement>();
const isDragOver = ref(false);
const pendingTimers = new Set<ReturnType<typeof setTimeout>>();
let isUnmounted = false;

onUnmounted(() => {
  isUnmounted = true;
  for (const timer of pendingTimers) {
    clearTimeout(timer);
  }
  pendingTimers.clear();
});

function getFileIcon(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase();
  const icons: Record<string, string> = {
    jpg: "image-file",
    jpeg: "image-file",
    png: "image-file",
    gif: "image-file",
    svg: "image-file",
    webp: "image-file",
    pdf: "pdf-file",
    doc: "doc-file",
    docx: "doc-file",
    xls: "spreadsheet-file",
    xlsx: "spreadsheet-file",
    ppt: "presentation-file",
    pptx: "presentation-file",
    zip: "archive-file",
    rar: "archive-file",
    "7z": "archive-file",
    mp4: "video-file",
    avi: "video-file",
    mov: "video-file",
    mp3: "audio-file",
    wav: "audio-file",
  };
  return icons[ext || ""] || "file";
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function handleClick() {
  if (!props.disabled) inputRef.value?.click();
}

function handleFileChange(event: Event) {
  const files = (event.target as HTMLInputElement).files;
  if (!files || props.disabled) return;
  processFiles(Array.from(files));
  if (inputRef.value) inputRef.value.value = "";
}

function handleDrop(event: DragEvent) {
  isDragOver.value = false;
  if (props.disabled) return;
  if (event.dataTransfer?.files) {
    processFiles(Array.from(event.dataTransfer.files));
  }
}

function isFileAccepted(file: File): boolean {
  if (!props.accept) return true;
  const acceptList = props.accept.split(",").map((s) => s.trim());
  return acceptList.some((item) => {
    if (item.startsWith(".")) return file.name.toLowerCase().endsWith(item.toLowerCase());
    if (item.endsWith("/*")) return file.type.startsWith(item.replace("/*", "/"));
    return file.type === item;
  });
}

async function processFiles(files: File[]) {
  const acceptedFiles: File[] = [];
  for (const file of files) {
    if (props.maxCount && props.fileList.length + acceptedFiles.length >= props.maxCount) {
      emit("exceed", file);
      continue;
    }
    if (!isFileAccepted(file)) {
      emit("exceed", file);
      continue;
    }
    if (props.maxSize && file.size > props.maxSize * 1024 * 1024) {
      emit("exceed", file);
      continue;
    }
    if (props.beforeUpload) {
      try {
        const result = await props.beforeUpload(file, files);
        if (result === false) continue;
      } catch {
        continue;
      }
    }
    acceptedFiles.push(file);
  }
  if (acceptedFiles.length > 0) {
    const newFiles: UploadFile[] = acceptedFiles.map((file) => ({
      uid: generateId("upload"),
      name: file.name,
      size: file.size,
      status: "uploading" as const,
      raw: file,
    }));
    const newFileList = [...props.fileList, ...newFiles];
    emit("update:fileList", newFileList);
    for (const uploadFile of newFiles) {
      emit("change", uploadFile, newFileList);
      simulateUpload(uploadFile);
    }
  }
}

function simulateUpload(file: UploadFile) {
  const getLatestFileList = () => props.fileList;

  if (props.customRequest && file.raw) {
    props
      .customRequest(file.raw)
      .then(async (result) => {
        if (isUnmounted) return;

        // 如果提供了 afterUpload 钩子，进行服务端校验
        if (props.afterUpload && file.raw) {
          try {
            const validation = await props.afterUpload(result, file.raw);
            if (!validation.success) {
              // 服务端校验失败
              const updatedFile = {
                ...file,
                status: "error" as const,
                errorMessage: validation.message || t("upload.uploadError"),
              };
              const updatedList = getLatestFileList().map((f) =>
                f.uid === file.uid ? updatedFile : f,
              );
              emit("update:fileList", updatedList);
              emit("change", updatedFile, updatedList);
              emit("validate-error", updatedFile, validation.message || t("upload.uploadError"));
              return;
            }
            // 使用服务端返回的 URL
            const updatedFile = {
              ...file,
              status: "success" as const,
              url: validation.url || result.url,
            };
            const updatedList = getLatestFileList().map((f) =>
              f.uid === file.uid ? updatedFile : f,
            );
            emit("update:fileList", updatedList);
            emit("change", updatedFile, updatedList);
          } catch {
            // afterUpload 执行出错
            const updatedFile = {
              ...file,
              status: "error" as const,
              errorMessage: t("upload.uploadFailed"),
            };
            const updatedList = getLatestFileList().map((f) =>
              f.uid === file.uid ? updatedFile : f,
            );
            emit("update:fileList", updatedList);
            emit("change", updatedFile, updatedList);
            emit("validate-error", updatedFile, t("upload.uploadFailed"));
          }
          return;
        }

        // 没有 afterUpload 钩子，直接成功
        const updatedFile = { ...file, status: "success" as const, url: result.url };
        const updatedList = getLatestFileList().map((f) => (f.uid === file.uid ? updatedFile : f));
        emit("update:fileList", updatedList);
        emit("change", updatedFile, updatedList);
      })
      .catch(() => {
        if (isUnmounted) return;
        const updatedFile = { ...file, status: "error" as const };
        const updatedList = getLatestFileList().map((f) => (f.uid === file.uid ? updatedFile : f));
        emit("update:fileList", updatedList);
        emit("change", updatedFile, updatedList);
      });
    return;
  }

  // 无 customRequest：默认不再假成功，置 error 并明确告警（R5.1，演示行为需 mockUpload 显式开启）
  if (!props.mockUpload) {
    console.warn(
      "[YdUpload] 未配置 customRequest，无法执行上传；条目已置 error。演示环境可设置 mockUpload 开启延时假成功。",
    );
    const updatedFile = {
      ...file,
      status: "error" as const,
      errorMessage: t("upload.noUploadHandler"),
    };
    const updatedList = getLatestFileList().map((f) => (f.uid === file.uid ? updatedFile : f));
    emit("update:fileList", updatedList);
    emit("change", updatedFile, updatedList);
    return;
  }

  const timer = setTimeout(
    () => {
      pendingTimers.delete(timer);
      const updatedFile = { ...file, status: "success" as const };
      const updatedList = getLatestFileList().map((f) => (f.uid === file.uid ? updatedFile : f));
      emit("update:fileList", updatedList);
      emit("change", updatedFile, updatedList);
    },
    1000 + Math.random() * 2000,
  );
  pendingTimers.add(timer);
}

function handleRemove(index: number) {
  const file = props.fileList[index];
  if (!file) return;
  const newFileList = [...props.fileList.slice(0, index), ...props.fileList.slice(index + 1)];
  emit("update:fileList", newFileList);
  emit("remove", file, newFileList);
}

defineExpose({
  triggerBrowse: () => {
    inputRef.value?.click();
  },
  clearFiles: () => {
    emit("update:fileList", []);
  },
});
</script>
