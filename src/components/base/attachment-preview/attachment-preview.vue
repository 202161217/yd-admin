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
      <YdIcon v-else :name="fileIcon" :size="16" :class="ns.e('chip-icon')" />
      <span :class="ns.e('chip-name')">{{ resolvedName }}</span>
      <button v-if="removable" type="button" :class="ns.e('chip-remove')" @click="handleRemove">
        <YdIcon name="close" :size="14" />
      </button>
    </template>

    <!-- card 变体（默认） -->
    <template v-else>
      <div v-if="isImage && resolvedUrl" :class="ns.e('image-wrapper')">
        <img :src="resolvedUrl" :alt="resolvedName" :class="ns.e('image')" @click="handlePreview" />
        <button v-if="removable" :class="ns.e('remove-btn')" @click="handleRemove">
          <YdIcon name="x" :size="12" />
        </button>
      </div>
      <div v-else :class="ns.e('file')">
        <div :class="ns.e('file-icon')">
          <YdIcon :name="fileIcon" :size="20" />
        </div>
        <div :class="ns.e('file-info')">
          <span :class="ns.e('file-name')">{{ resolvedName }}</span>
          <span :class="ns.e('file-size')">{{ formattedSize }}</span>
        </div>
        <button v-if="removable" :class="ns.e('remove-btn')" @click="handleRemove">
          <YdIcon name="x" :size="12" />
        </button>
      </div>
    </template>

    <!-- Preview Modal：仅 card 变体支持点击预览 -->
    <Teleport v-if="!isChip" to="body">
      <div v-if="showPreview" :class="ns.e('modal')" @click.self="closePreview">
        <div :class="ns.e('modal-content')">
          <button :class="ns.e('modal-close')" @click="closePreview">
            <YdIcon name="x" :size="20" />
          </button>
          <img :src="resolvedUrl" :alt="resolvedName" :class="ns.e('modal-image')" />
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import "./attachment-preview.css";
import { ref, computed, onUnmounted } from "vue";
import { cn } from "../../../utils";
import { useConfig } from "../../../composables/use-config";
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
const showPreview = ref(false);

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

const resolvedSize = computed(() => props.size ?? configSize.value);

/** chip 紧凑变体：单行胶囊，不参与尺寸档位（自身即紧凑） */
const isChip = computed(() => props.variant === "chip");

const resolvedName = computed(() => props.name || props.file?.name || "");
const resolvedType = computed(() => props.type || props.file?.type || "");
const resolvedSizeBytes = computed(() => props.fileSize || props.file?.size || 0);
const resolvedUrl = computed(() => props.url || ensureFileUrl());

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
  if (!resolvedSizeBytes.value) return "";
  if (resolvedSizeBytes.value < 1024) return `${resolvedSizeBytes.value} B`;
  if (resolvedSizeBytes.value < 1024 * 1024) {
    return `${(resolvedSizeBytes.value / 1024).toFixed(1)} KB`;
  }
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

function handlePreview() {
  showPreview.value = true;
}

function closePreview() {
  showPreview.value = false;
}

function handleRemove() {
  emit("remove");
}
</script>
