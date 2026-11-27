<template>
  <div :class="classes">
    <!-- chip 变体：单行小胶囊（R10，供输入框附件条复用） -->
    <template v-if="isChip">
      <img
        v-if="isImage && resolvedUrl"
        :src="resolvedUrl"
        :alt="resolvedName"
        :class="ns.e('chip-thumb')"
      />
      <YdIcon v-else :name="fileIcon" :size="16" :class="ns.e('chip-icon')" aria-hidden="true" />
      <span :class="ns.e('chip-name')">{{ resolvedName }}</span>
      <button
        v-if="removable"
        type="button"
        :class="ns.e('chip-remove')"
        :aria-label="removeLabel"
        @click="handleRemove"
      >
        <YdIcon name="close" :size="14" aria-hidden="true" />
      </button>
    </template>

    <!-- card 变体（默认） -->
    <template v-else>
      <div v-if="isImage && resolvedUrl" :class="ns.e('image-wrapper')">
        <!--
          缩略图本身就是「预览」入口：它带 @click，但对键盘完全不可达。
          补 role/tabindex/键盘处理（`<img>` 不能直接当按钮用，只能显式声明语义）。
        -->
        <img
          :src="resolvedUrl"
          :alt="resolvedName"
          :class="ns.e('image')"
          ref="imageRef"
          role="button"
          tabindex="0"
          :aria-label="previewLabel"
          @click="handlePreview"
          @keydown.enter.prevent="handlePreview"
          @keydown.space.prevent="handlePreview"
        />
        <button
          v-if="removable"
          type="button"
          :class="ns.e('remove-btn')"
          :aria-label="removeLabel"
          @click="handleRemove"
        >
          <YdIcon name="close" :size="12" aria-hidden="true" />
        </button>
      </div>
      <div v-else :class="ns.e('file')">
        <div :class="ns.e('file-icon')">
          <YdIcon :name="fileIcon" :size="20" aria-hidden="true" />
        </div>
        <div :class="ns.e('file-info')">
          <span :class="ns.e('file-name')">{{ resolvedName }}</span>
          <span :class="ns.e('file-size')">{{ formattedSize }}</span>
        </div>
        <button
          v-if="removable"
          type="button"
          :class="ns.e('remove-btn')"
          :aria-label="removeLabel"
          @click="handleRemove"
        >
          <YdIcon name="close" :size="12" aria-hidden="true" />
        </button>
      </div>
    </template>

    <!-- Preview Modal：仅 card 变体支持点击预览 -->
    <Teleport v-if="!isChip" to="body">
      <div
        v-if="showPreview"
        ref="modalRef"
        :class="ns.e('modal')"
        role="dialog"
        aria-modal="true"
        :aria-label="previewLabel"
        @click.self="closePreview"
        @keydown="onModalKeydown"
      >
        <div :class="ns.e('modal-content')">
          <button
            type="button"
            :class="ns.e('modal-close')"
            :aria-label="t('attachmentPreview.closePreview')"
            @click="closePreview"
          >
            <YdIcon name="close" :size="20" aria-hidden="true" />
          </button>
          <img :src="resolvedUrl" :alt="resolvedName" :class="ns.e('modal-image')" />
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import "./attachment-preview.css";
import { ref, computed, onUnmounted, nextTick, watch } from "vue";
import { cn } from "../../../utils/core";
import { safeHref } from "../../../utils/safe-href";
import { useConfig } from "../../../composables/use-config";
import { useFocusTrap } from "../../../composables/use-focus-trap";
import { useBodyScrollLock } from "../../../composables/use-body-scroll-lock";
import { useEscapeLayer } from "../../../composables/use-escape-layer";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { useNamespace } from "../../../composables/use-namespace";
import YdIcon from "../icon/icon.vue";
import type { Props } from "./types";

defineOptions({
  name: "YdAttachmentPreview",
});

const props = withDefaults(defineProps<Props>(), {
  name: "",
  url: "",
  fileSize: 0,
  type: "",
  file: undefined,
  removable: true,
  size: undefined,
  variant: "card",
});

const emit = defineEmits<{
  /** 删除 */
  remove: [];
}>();

const ns = useNamespace("yd-attachment-preview");
const { size: configSize } = useConfig();
const { t } = useI18nSafe();
const showPreview = ref(false);

// a11y：预览浮层声明了 aria-modal="true"，就**必须**真的圈闭焦点 ——
// 只声明不圈闭会让键盘用户 Tab 到浮层背后的内容上，比不声明更糟。
const modalRef = ref<HTMLElement | null>(null);
const { handleTabKey, focusFirst } = useFocusTrap(modalRef);
// 图片预览浮层打开期间锁 body 滚动
useBodyScrollLock(computed(() => showPreview.value));

// 关闭后把焦点还给触发它的缩略图（WAI-ARIA dialog pattern 的收尾要求）
const imageRef = ref<HTMLElement | null>(null);

// File 对象 → object URL 缓存，卸载时统一回收
const fileObjectUrl = ref<string>("");

function ensureFileUrl(): string {
  if (!props.file || typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
    return "";
  }
  if (!fileObjectUrl.value) {
    fileObjectUrl.value = URL.createObjectURL(props.file);
  }
  return fileObjectUrl.value;
}

onUnmounted(() => {
  if (fileObjectUrl.value) {
    try {
      URL.revokeObjectURL(fileObjectUrl.value);
    } catch {
      // ignore
    }
  }
});

// file prop 更换时回收旧 URL 并清空缓存；resolvedUrl 随后按新 file 重建，
// 否则预览会一直停留在第一个 File 的 blob 地址上
watch(
  () => props.file,
  () => {
    if (fileObjectUrl.value) {
      try {
        URL.revokeObjectURL(fileObjectUrl.value);
      } catch {
        // ignore
      }
      fileObjectUrl.value = "";
    }
  },
);

const resolvedSize = computed(() => props.size ?? configSize.value);

/** chip 紧凑变体：单行胶囊，不参与尺寸档位（自身即紧凑） */
const isChip = computed(() => props.variant === "chip");

const resolvedName = computed(() => props.name || props.file?.name || "");
const resolvedType = computed(() => props.type || props.file?.type || "");
const resolvedSizeBytes = computed(() => props.fileSize || props.file?.size || 0);
// url 可能来自外部输入（聊天附件、用户上传回显）—— 接 safeHref 拦截
// javascript: / vbscript: 等；图片场景放行 base64 位图 data URI
const resolvedUrl = computed(() => safeHref(props.url || ensureFileUrl(), true));

const classes = computed(() =>
  cn(
    "yd-attachment-preview",
    isChip.value ? "yd-attachment-preview--chip" : `yd-attachment-preview--${resolvedSize.value}`,
  ),
);

const isImage = computed(() => {
  return (
    resolvedType.value.startsWith("image/") ||
    /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(resolvedName.value)
  );
});

const formattedSize = computed(() => {
  // 非有限数（±Infinity）会绕过 `!size` 守卫（它们 truthy），
  // 直接拼成 "Infinity MB" / "-Infinity B" 上屏。NaN 因 falsy 已落入空串分支。
  // 负值同理：`size` 多由后端回填（`{ name, url, size }`，不保证非负），
  // `-5` 会原样渲染成 "-5 B"。0 仍是「未提供大小」，不渲染 "0 B"。
  // 与 `upload.vue` 的 `formatSize` 同口径。
  if (!Number.isFinite(resolvedSizeBytes.value) || resolvedSizeBytes.value <= 0) return "";
  if (resolvedSizeBytes.value < 1024) return `${resolvedSizeBytes.value} B`;
  // ⚠️ 分档依据必须是舍入后的值：1048575 字节舍成 "1024.0" 却留在 KB 档
  // 会渲染刻度上不存在的 "1024.0 KB"（下一字节就是 "1.0 MB"）。
  const kb = Number((resolvedSizeBytes.value / 1024).toFixed(1));
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(resolvedSizeBytes.value / (1024 * 1024)).toFixed(1)} MB`;
});

const fileIcon = computed(() => {
  const ext = resolvedName.value.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "pdf":
      return "fileText";
    case "doc":
    case "docx":
      return "fileText";
    case "xls":
    case "xlsx":
      return "fileSpreadsheet";
    case "ppt":
    case "pptx":
      return "filePresentation";
    case "zip":
    case "rar":
    case "7z":
      return "fileArchive";
    case "mp3":
    case "wav":
    case "ogg":
      return "fileAudio";
    case "mp4":
    case "avi":
    case "mov":
      return "fileVideo";
    default:
      return "file";
  }
});

/**
 * 可访问名：图标按钮 / 缩略图本身都没有文字内容，读屏只能念出「按钮」。
 * 名字要带上文件名才有意义，所以必须把 `resolvedName` 插进模板串里。
 *
 * ⚠️ 不要「用通用词填进 {name} 占位符」来兜底 —— 那会念出「移除附件 附件」。
 * 没有文件名时改用不带占位符的通用文案（removeGeneric / previewGeneric）。
 */
const hasName = computed(() => resolvedName.value !== "");

const removeLabel = computed(() =>
  hasName.value
    ? t("attachmentPreview.remove", { name: resolvedName.value })
    : t("attachmentPreview.removeGeneric"),
);

const previewLabel = computed(() =>
  hasName.value
    ? t("attachmentPreview.preview", { name: resolvedName.value })
    : t("attachmentPreview.previewGeneric"),
);

async function handlePreview() {
  showPreview.value = true;
  // 浮层是 Teleport 出去的，必须等它真正进 DOM 之后才找得到可聚焦元素
  await nextTick();
  focusFirst();
}

function closePreview() {
  showPreview.value = false;
  // WAI-ARIA dialog pattern：关闭后焦点归还给打开它的元素，否则焦点会掉回 body
  imageRef.value?.focus();
}

const escapeLayer = useEscapeLayer(showPreview);

/**
 * 浮层内的键盘处理：Escape 关闭 + Tab 圈闭（与 modal.vue 同一模式）。
 *
 * ⚠️ Escape 分支必须先经 `claim()`：监听挂在浮层元素上，宿主 Modal / Drawer
 * 的焦点陷阱在 `document` 上 —— 互不知情时一次按键会同时关掉两层。
 * Tab 圈闭与层级无关，必须在认领失败时照常执行。
 */
function onModalKeydown(e: KeyboardEvent) {
  if (e.key === "Escape" || e.key === "Esc") {
    if (escapeLayer.claim(e)) closePreview();
  }
  handleTabKey(e);
}

function handleRemove() {
  emit("remove");
}
</script>
