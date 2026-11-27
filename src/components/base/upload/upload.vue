<template>
  <div :class="[cn('yd-upload'), `yd-upload--${listType}`, { 'yd-upload--disabled': isDisabled }]">
    <!-- 文件列表 -->
    <div v-if="displayList.length > 0" :class="e('list')">
      <template v-if="listType === 'picture'">
        <!-- 图片卡片模式 -->
        <div
          v-for="file in displayList"
          :key="file.uid"
          :class="[e('card'), e(`card--${file.status}`)]"
        >
          <div :class="e('card-thumb')">
            <template v-if="isImageFile(file)">
              <img :src="getThumbnail(file)" :alt="file.name" :class="e('card-img')" />
            </template>
            <template v-else>
              <YdIcon :name="getFileIcon(file.name)" :size="28" />
            </template>

            <!-- 遮罩层：上传中 / 成功 / 失败 -->
            <div v-if="file.status !== 'success'" :class="e('card-mask')">
              <template v-if="file.status === 'uploading'">
                <YdSpin :size="20" />
                <span :class="e('card-progress-text')">
                  {{
                    file.progress != null ? `${Math.round(file.progress)}%` : t("upload.uploading")
                  }}
                </span>
              </template>
              <template v-else-if="file.status === 'error'">
                <YdIcon name="close" :size="24" />
                <span :class="e('card-error-text')">{{ t("upload.uploadError") }}</span>
              </template>
            </div>
          </div>
          <div :class="e('card-info')">
            <span :class="e('card-name')" :title="file.name">{{ file.name }}</span>
            <span :class="e('card-size')">{{ formatSize(file.size) }}</span>
          </div>
          <!-- 进度条 -->
          <div v-if="file.status === 'uploading'" :class="e('card-progress-bar')">
            <div
              :class="[
                e('card-progress-inner'),
                { [e('card-progress-inner--indeterminate')]: file.progress == null },
              ]"
              :style="{ width: file.progress != null ? `${file.progress}%` : undefined }"
            />
          </div>
          <!-- 删除按钮 -->
          <button
            type="button"
            v-if="!isDisabled"
            :class="e('card-remove')"
            :aria-label="t('upload.removeFile')"
            @click="handleRemove(file.uid)"
          >
            <YdIcon name="close" :size="12" />
          </button>
        </div>
      </template>

      <template v-else>
        <!-- 文本列表模式（默认） -->
        <div
          v-for="file in displayList"
          :key="file.uid"
          :class="[e('file'), e(`file--${file.status}`)]"
        >
          <span :class="e('file-main')">
            <span :class="e('file-icon')"
              ><YdIcon :name="getFileIcon(file.name)" :size="16"
            /></span>
            <span :class="e('file-name')" :title="file.name">{{ file.name }}</span>
            <span :class="e('file-size')">{{ formatSize(file.size) }}</span>
          </span>

          <!-- 上传中：进度条 + 百分比 -->
          <template v-if="file.status === 'uploading'">
            <div :class="e('file-progress-wrap')">
              <div
                :class="[
                  e('file-progress-bar'),
                  { [e('file-progress-bar--indeterminate')]: file.progress == null },
                ]"
                :style="{ width: file.progress != null ? `${file.progress}%` : undefined }"
              />
            </div>
            <span :class="e('file-percent')">
              {{ file.progress != null ? `${Math.round(file.progress)}%` : "" }}
            </span>
          </template>

          <!-- 成功 / 失败 状态图标 -->
          <span
            v-else-if="file.status === 'success'"
            :class="[e('file-status'), e('file-status--success')]"
          >
            <YdIcon name="check" :size="14" />
          </span>
          <span
            v-else-if="file.status === 'error'"
            :class="[e('file-status'), e('file-status--error')]"
            :title="file.errorMessage"
          >
            <YdIcon name="close" :size="14" />
          </span>

          <button
            type="button"
            v-if="!isDisabled"
            :class="e('file-remove')"
            :aria-label="t('upload.removeFile')"
            @click="handleRemove(file.uid)"
          >
            <YdIcon name="close" :size="14" />
          </button>
        </div>
      </template>
    </div>

    <!-- 触发区域 -->
    <div
      :class="[
        e('trigger'),
        { [e('trigger--dragover')]: isDragOver, [e('trigger--disabled')]: isDisabled },
      ]"
      role="button"
      tabindex="0"
      :aria-label="formItemContext?.labelId ? undefined : t('upload.clickOrDrag')"
      :aria-labelledby="formItemContext?.labelId"
      v-bind="formItemContext?.errorAriaAttrs?.value"
      :aria-disabled="isDisabled || undefined"
      @click="handleClick"
      @keydown.enter="handleClick"
      @keydown.space.prevent="handleClick"
      @dragover.prevent="isDragOver = true"
      @dragleave.prevent="isDragOver = false"
      @drop.prevent="handleDrop"
    >
      <input
        ref="inputRef"
        type="file"
        :multiple="multiple"
        :accept="accept"
        :disabled="isDisabled"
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
import { computed, inject, onBeforeUnmount, onUnmounted, ref, watch } from "vue";
import { cn, generateId } from "../../../utils/core";
import { t } from "../../../locales";
import YdIcon from "../icon/icon.vue";
import YdSpin from "../../feedback/spin/spin.vue";
import { useNamespace } from "../../../composables/use-namespace";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
import type { FormContext } from "../../form/types";
import type { FormItemContext } from "../../../constants/injection-keys";
import type { UploadFile, CustomRequestContext } from "./types";
const { e } = useNamespace("yd-upload");

defineOptions({ name: "YdUpload" });

/** 文件扩展名 → 图标名 映射（模块级常量，避免每次渲染重建） */
const FILE_ICON_MAP: Record<string, string> = {
  jpg: "image-file",
  jpeg: "image-file",
  png: "image-file",
  gif: "image-file",
  svg: "image-file",
  webp: "image-file",
  bmp: "image-file",
  pdf: "pdf-file",
  doc: "doc-file",
  docx: "doc-file",
  xls: "spreadsheet-file",
  xlsx: "spreadsheet-file",
  csv: "spreadsheet-file",
  ppt: "presentation-file",
  pptx: "presentation-file",
  zip: "archive-file",
  rar: "archive-file",
  "7z": "archive-file",
  tar: "archive-file",
  gz: "archive-file",
  mp4: "video-file",
  avi: "video-file",
  mov: "video-file",
  mkv: "video-file",
  mp3: "audio-file",
  wav: "audio-file",
  flac: "audio-file",
};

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
  /** 列表展示模式：文本列表 / 图片卡片 */
  listType?: "text" | "picture";
  /**
   * 自定义上传函数；未配置时条目置 error（或由 mockUpload 走演示路径）。
   * 第二个参数提供 onProgress 回调，用于上报上传进度百分比（0–100）。
   *
   * @example
   * ```ts
   * customRequest: (file, { onProgress }) => {
   *   return axios.post('/api/upload', file, {
   *     onUploadProgress: (e) => {
   *       if (e.total) onProgress((e.loaded / e.total) * 100);
   *     },
   *   });
   * }
   * ```
   */
  customRequest?: (file: File, ctx: CustomRequestContext) => Promise<{ url?: string }>;
  /** 上传前校验钩子，返回 false 或 Promise<false> 可取消上传 */
  beforeUpload?: (file: File, fileList: File[]) => boolean | Promise<boolean>;
  /**
   * 上传后校验钩子 (服务端校验)
   * 用于处理服务端返回的校验结果，如文件类型、大小、内容安全等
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
  listType: "text",
  beforeUpload: undefined,
  afterUpload: undefined,
  mockUpload: false,
});

// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const fileList = computed<UploadFile[]>(() => props.fileList ?? []);

/**
 * ⚠️ `maxSize` / `maxCount` 是消费者的 `number`，`NaN` / `Infinity` / 负数都合法，
 * 而 `processFiles` 里的判据写成 `if (props.maxCount && …)` / `if (props.maxSize && …)`：
 * **`NaN` 是 falsy** ⇒ 判据整条短路 ⇒ **体积/数量限制静默失效**（实测 `maxSize: NaN`
 * 时 50 MB 文件被直接收下、不 emit `exceed`；`maxCount: NaN` 一次收下 5 个）。
 * 归一为「有限正数」；非法值回落到声明默认值 —— 限额类 prop 的失效方向必须是
 * 「仍然限制」，绝不能是「放开」。
 */
const safeMaxSize = computed(() => {
  const v = props.maxSize;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 10;
});
const safeMaxCount = computed(() => {
  const v = props.maxCount;
  return typeof v === "number" && Number.isFinite(v) && v >= 1 ? Math.floor(v) : 9;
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
  /**
   * 上传进度事件
   * 当文件进度变化时触发（customRequest 通过 onProgress 上报，或 mockUpload 模拟）
   */
  (e: "progress", file: UploadFile, percent: number): void;
}

const emit = defineEmits<Emits>();
const inputRef = ref<HTMLInputElement>();
const isDragOver = ref(false);
const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
/** `<YdForm disabled>` 的全局禁用；同族控件都走这条链，本组件原先漏了 */
const isDisabled = computed(() => props.disabled || formContext?.disabled?.value || false);
const pendingTimers = new Set<ReturnType<typeof setTimeout>>();
const objectUrls = new Set<string>();
/** uid → Blob URL 缓存：模板重渲染不会重复 createObjectURL（每次调用都泄漏一个 URL） */
const thumbnailCache = new Map<string, string>();
let isUnmounted = false;

// ─────────────────────────────────────────────────────────────────────────────
// 本地文件列表：作为受控组件的内部 source of truth
//
// 为什么需要本地列表？
//   在测试或纯展示场景中，父组件可能不响应 update:fileList emit，
//   导致 fileList.value 始终不变。如果只靠 fileList.value 做变更定位，
//   上传中 / mockUpload / 无 customRequest 路径下 patchFile 会找不到文件。
//
// 同步策略：
//   - watch fileList.value → 同步到 localList（外部显式 reset / 替换时）
//   - 内部变更 → localList 直接改 + emit("update:fileList")
//   - 当父组件正确响应 emit 时，双写保证 fileList.value 和 localList 一致
// ─────────────────────────────────────────────────────────────────────────────
/**
 * 为**外部传入**的文件条目补齐 `uid`。
 *
 * `UploadFile.uid` 在类型上是必填，但运行时挡不住 JS 消费者与后端回填的数据
 * （`{ name, url, size }` 是最常见的服务端形态）。缺失时全表 `uid` 都是
 * `undefined`，而增删定位一律走 `findIndex(f => f.uid === uid)`——
 * **删任何一项都命中索引 0**：实测外部三条无 uid 记录，点第 2 项的删除按钮，
 * `a.txt` 消失、`b` 与 `c` 留在原地。`v-for :key="file.uid"` 同时退化为重复键。
 *
 * 同值的重复 uid 一并重建：`findIndex` 只能定位第一个，后者永远删不掉。
 */
function ensureUids(list: UploadFile[]): UploadFile[] {
  const seen = new Set<string>();
  return list.map((file) => {
    let uid = typeof file.uid === "string" && file.uid ? file.uid : generateId("upload");
    if (seen.has(uid)) uid = generateId("upload");
    seen.add(uid);
    return uid === file.uid ? file : { ...file, uid };
  });
}

const localList = ref<UploadFile[]>(ensureUids([...fileList.value]));

watch(
  () => fileList.value,
  (newList) => {
    localList.value = ensureUids([...newList]);
  },
);

/** 模板绑定的列表：始终指向 localList，保证内部状态立即可见 */
/**
 * 归一后的上传进度（0~100 的有限数），`undefined` 表示「进度未知」。
 *
 * `fileList` 是**消费者传入的 prop**，`progress` 由外部写入，组件无法假设其合法：
 *  - `NaN` 能通过 `!= null` 判定 → 文字直接渲染成字面量 `"NaN%"`；
 *  - 超出 0~100（如 `180`）→ `width: 180%` 溢出轨道。
 * 两条都静默发生、无任何报错。`undefined` 保留「未知」语义（由 CSS 的
 * `--indeterminate` 动画表达），与 `0`（真实的「刚开始」）区分开。
 */
function normalizeProgress(value: number | undefined): number | undefined {
  if (value === null || value === undefined || !Number.isFinite(value)) return undefined;
  return Math.min(100, Math.max(0, value));
}

/**
 * 实际渲染的列表 —— 在**唯一出口**归一 `progress`，模板保持直接读取。
 *
 * 放在这里而不是模板里：进度被 6 处读取（两种列表形态 × 宽度/文字/未知态判定），
 * 逐处调用归一函数既啰嗦又容易漏掉一处；而在 `localList` 写入侧归一只能挡住
 * 内部路径，**挡不住消费者直接传入的 `fileList`**（受控用法下那是常态）。
 */
const displayList = computed<UploadFile[]>(() =>
  localList.value.map((f) => ({ ...f, progress: normalizeProgress(f.progress) })),
);

/** 在本地列表中找到目标文件并应用 updater；返回 null 表示未找到 */
function updateLocalFile(
  uid: string,
  updater: (f: UploadFile) => UploadFile,
): { updatedFile: UploadFile; updatedList: UploadFile[] } | null {
  const list = localList.value;
  const idx = list.findIndex((f) => f.uid === uid);
  if (idx === -1) return null;
  const updatedFile = updater(list[idx]!);
  const updatedList = [...list.slice(0, idx), updatedFile, ...list.slice(idx + 1)];
  localList.value = updatedList;
  emit("update:fileList", updatedList);
  return { updatedFile, updatedList };
}

/** 清理 Blob URL（图片缩略图） */
function revokeAllObjectUrls() {
  for (const url of objectUrls) {
    URL.revokeObjectURL(url);
  }
  objectUrls.clear();
  thumbnailCache.clear();
}

onBeforeUnmount(() => {
  isUnmounted = true;
  revokeAllObjectUrls();
});

onUnmounted(() => {
  for (const timer of pendingTimers) {
    clearTimeout(timer);
  }
  pendingTimers.clear();
});

function getFileIcon(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase();
  return FILE_ICON_MAP[ext || ""] || "file";
}

function isImageFile(file: UploadFile): boolean {
  if (!file.raw) return false;
  return file.raw.type.startsWith("image/");
}

function getThumbnail(file: UploadFile): string {
  // 优先使用服务端返回的 url
  if (file.url) return file.url;
  // 否则从 raw File 生成 Blob URL（按 uid 缓存，模板重渲染不重复创建）
  if (file.raw) {
    const cached = thumbnailCache.get(file.uid);
    if (cached) return cached;
    const url = URL.createObjectURL(file.raw);
    objectUrls.add(url);
    thumbnailCache.set(file.uid, url);
    return url;
  }
  return "";
}

/**
 * `file.size` 来自消费者传入的 `fileList`，`NaN` / `±Infinity` 都是合法 `number`：
 * 前两者让两个 `<` 判据恒 false、落到 MB 分支渲染 `"NaN MB"` / `"Infinity MB"`；
 * 负值与 `-Infinity` 则渲染 `"-5 B"`。全部静默上屏。
 *
 * ⚠️ KB→MB 的分档依据必须是**舍入之后**的值：`1048575` 字节在 KB 档
 * `toFixed(1)` 后是 `"1024.0"`，若仍按原始值 < 1MB 留在 KB 档就渲染出
 * 刻度上不存在的 `"1024.0 KB"`，而下一字节又跳成 `"1.0 MB"`。
 */
function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  const kb = Number((bytes / 1024).toFixed(1));
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function handleClick() {
  if (!isDisabled.value) inputRef.value?.click();
}

function handleFileChange(event: Event) {
  const files = (event.target as HTMLInputElement).files;
  if (!files || isDisabled.value) return;
  processFiles(Array.from(files));
  if (inputRef.value) inputRef.value.value = "";
}

function handleDrop(event: DragEvent) {
  isDragOver.value = false;
  if (isDisabled.value) return;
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
    if (localList.value.length + acceptedFiles.length >= safeMaxCount.value) {
      emit("exceed", file);
      continue;
    }
    if (!isFileAccepted(file)) {
      emit("exceed", file);
      continue;
    }
    if (file.size > safeMaxSize.value * 1024 * 1024) {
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
    const newFileList = [...localList.value, ...newFiles];
    localList.value = newFileList;
    emit("update:fileList", newFileList);
    for (const uploadFile of newFiles) {
      emit("change", uploadFile, newFileList);
      processUpload(uploadFile);
    }
  }
}

/** 核心上传执行器（原 simulateUpload 改名） */
function processUpload(file: UploadFile) {
  // 构造 onProgress 回调：由 customRequest 或内部 mock 调用
  const onProgress = (percent: number) => {
    if (isUnmounted) return;
    // ⚠️ `Math.min/max` 对 `NaN` 原样返回 —— 夹紧不等于归一。
    // 非法上报（NaN/Infinity）直接忽略：既不能伪造一个 0，也不该把 NaN
    // 存进状态（渲染层会显示成字面量 "NaN%"）。
    const clamped = normalizeProgress(percent);
    if (clamped === undefined) return;
    const result = updateLocalFile(file.uid, (f) => ({ ...f, progress: clamped }));
    if (result) {
      emit("progress", result.updatedFile, clamped);
      emit("change", result.updatedFile, result.updatedList);
    }
  };

  /** 统一终态：更新状态 + 可选 errorMessage */
  const finalize = (
    status: "success" | "error",
    extras: Partial<UploadFile> = {},
  ): { updatedFile: UploadFile; updatedList: UploadFile[] } | null => {
    const result = updateLocalFile(file.uid, (f) => ({
      ...f,
      status,
      progress: status === "success" ? 100 : undefined,
      ...extras,
    }));
    if (result) {
      emit("change", result.updatedFile, result.updatedList);
    }
    return result;
  };

  if (props.customRequest && file.raw) {
    props
      .customRequest(file.raw, { onProgress })
      .then(async (result) => {
        if (isUnmounted) return;

        // 如果提供了 afterUpload 钩子，进行服务端校验
        if (props.afterUpload && file.raw) {
          try {
            const validation = await props.afterUpload(result, file.raw);
            if (!validation.success) {
              const patched = finalize("error", {
                progress: undefined,
                errorMessage: validation.message || t("upload.uploadError"),
              });
              if (patched)
                emit(
                  "validate-error",
                  patched.updatedFile,
                  validation.message || t("upload.uploadError"),
                );
              return;
            }
            finalize("success", { url: validation.url || result.url });
          } catch {
            const patched = finalize("error", {
              progress: undefined,
              errorMessage: t("upload.uploadFailed"),
            });
            if (patched) emit("validate-error", patched.updatedFile, t("upload.uploadFailed"));
          }
          return;
        }

        // 没有 afterUpload 钩子，直接成功
        finalize("success", { url: result.url });
      })
      .catch(() => {
        if (isUnmounted) return;
        finalize("error", { progress: undefined });
      });
    return;
  }

  // 无 customRequest：默认置 error 并明确告警
  if (!props.mockUpload) {
    console.warn(
      "[YdUpload] 未配置 customRequest，无法执行上传；条目已置 error。演示环境可设置 mockUpload 开启延时假成功。",
    );
    finalize("error", {
      progress: undefined,
      errorMessage: t("upload.noUploadHandler"),
    });
    return;
  }

  // mockUpload：模拟进度 + 延时成功（总时长 1000–3000ms，兼容 3.5s 的 fake timer 推进）
  const totalDuration = 1000 + Math.random() * 2000;
  const startTs = Date.now();

  function tick() {
    if (isUnmounted) return;
    const elapsed = Date.now() - startTs;
    const percent = Math.min(95, (elapsed / totalDuration) * 100);
    onProgress(percent);
    if (elapsed < totalDuration) {
      const t = setTimeout(tick, 120);
      pendingTimers.add(t);
    } else {
      // 最后一跳：100% → success
      onProgress(100);
      const t = setTimeout(() => {
        pendingTimers.delete(t);
        if (isUnmounted) return;
        finalize("success");
      }, 200);
      pendingTimers.add(t);
    }
  }

  tick();
}

function handleRemove(uid: string) {
  const list = localList.value;
  const idx = list.findIndex((f) => f.uid === uid);
  if (idx === -1) return;
  const file = list[idx]!;
  // 清理缩略图 Blob URL
  if (file.url?.startsWith("blob:")) {
    URL.revokeObjectURL(file.url);
    objectUrls.delete(file.url);
  }
  const cached = thumbnailCache.get(uid);
  if (cached) {
    URL.revokeObjectURL(cached);
    objectUrls.delete(cached);
    thumbnailCache.delete(uid);
  }
  const newList = [...list.slice(0, idx), ...list.slice(idx + 1)];
  localList.value = newList;
  emit("update:fileList", newList);
  emit("remove", file, newList);
}

defineExpose({
  triggerBrowse: () => {
    inputRef.value?.click();
  },
  clearFiles: () => {
    revokeAllObjectUrls();
    localList.value = [];
    emit("update:fileList", []);
  },
});
</script>
