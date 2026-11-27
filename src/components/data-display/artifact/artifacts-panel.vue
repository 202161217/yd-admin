<template>
  <div :class="classes">
    <!-- Tabs -->
    <div :class="ns.e('tabs')">
      <button
        v-for="item in artifacts"
        :key="item.id"
        type="button"
        :class="cn(ns.e('tab'), { [ns.is('active')]: item.id === activeId })"
        @click="activeId = item.id"
      >
        <YdIcon :name="iconFor(item.type)" :size="14" aria-hidden="true" />
        <span :class="ns.e('tab-title')">{{ item.title }}</span>
      </button>
    </div>

    <!-- Toolbar -->
    <!--
      ⚠️ 这些按钮是纯图标，读屏只能念出「按钮」。
      `title` 虽然能被当作可访问名的兜底，但它在触屏 / 部分读屏下不呈现，
      所以显式给 `aria-label`；`title` 保留是为了鼠标悬停提示。
    -->
    <div :class="ns.e('toolbar')">
      <button
        type="button"
        :class="ns.e('btn')"
        :title="t('artifact.split')"
        :aria-label="t('artifact.split')"
        :aria-pressed="split"
        @click="split = !split"
      >
        <YdIcon :name="split ? 'columns' : 'code'" :size="16" aria-hidden="true" />
      </button>
      <button
        type="button"
        :class="ns.e('btn')"
        :title="copied ? t('artifact.copied') : t('artifact.copy')"
        :aria-label="copied ? t('artifact.copied') : t('artifact.copy')"
        @click="copyActive"
      >
        <YdIcon :name="copied ? 'check' : 'copy'" :size="16" aria-hidden="true" />
      </button>
      <button
        type="button"
        :class="ns.e('btn')"
        :title="t('artifact.download')"
        :aria-label="t('artifact.download')"
        @click="downloadActive"
      >
        <YdIcon name="download" :size="16" aria-hidden="true" />
      </button>
      <button
        type="button"
        v-if="versions.length > 1"
        :class="cn(ns.e('btn'), { [ns.is('active')]: showDiff })"
        :title="t('artifact.diff')"
        :aria-label="t('artifact.diff')"
        :aria-pressed="showDiff"
        @click="showDiff = !showDiff"
      >
        <YdIcon name="git-compare" :size="16" aria-hidden="true" />
      </button>
      <button
        ref="fullscreenTriggerRef"
        type="button"
        :class="ns.e('btn')"
        :title="t('artifact.fullscreen')"
        :aria-label="t('artifact.fullscreen')"
        @click="openFullscreen"
      >
        <YdIcon name="maximize" :size="16" aria-hidden="true" />
      </button>
    </div>

    <!-- Body -->
    <div :class="ns.e('body')">
      <!-- 版本对比视图（diff） -->
      <div v-if="showDiff" :class="ns.e('diff')">
        <div :class="ns.e('diff-summary')">
          <span :class="ns.e('diff-added')">+{{ diffStat.added }}</span>
          <span :class="ns.e('diff-removed')">-{{ diffStat.removed }}</span>
        </div>
        <!--
          ⚠️ 这里**不是表格**：`DiffLine` 是逐行文本（add / remove / equal），
          没有列、没有行头。用 `role="table"` 会向读屏承诺一个行列结构，
          实际却没有任何 `row` / `cell` —— 读屏只能播报「表格 0 行 0 列」，
          整段 diff 内容反而被排除在外。正确语义是有序的行列表。
        -->
        <div :class="ns.e('diff-body')" role="list" :aria-label="t('artifact.diff')">
          <div
            v-for="(line, i) in diffResult"
            :key="i"
            :class="[ns.e('diff-line'), ns.em('diff-line', line.type)]"
            role="listitem"
          >
            <span
              :class="ns.e('diff-sign')"
              :aria-label="
                line.type === 'add'
                  ? t('artifact.diffLineAdded')
                  : line.type === 'remove'
                    ? t('artifact.diffLineRemoved')
                    : undefined
              "
              >{{ line.type === "add" ? "+" : line.type === "remove" ? "-" : " " }}</span
            >
            <code :class="ns.e('diff-code')">{{ line.value }}</code>
          </div>
        </div>
      </div>

      <YdArtifact
        v-else-if="activeArtifact"
        :artifact="activeArtifact"
        :editable="true"
        :split="split"
        @update:content="onContentUpdate"
      />
      <div v-else :class="ns.e('empty')">{{ t("artifact.empty") }}</div>
    </div>

    <!-- 版本滑杆（I6） -->
    <div v-if="versions.length > 1" :class="ns.e('versions')">
      <span :class="ns.e('version-label')">
        {{ t("chatPage.versionLabel") }} {{ versionIndex + 1 }}/{{ versions.length }}
      </span>
      <input
        type="range"
        :min="0"
        :max="versions.length - 1"
        :value="versionIndex"
        :class="ns.e('version-slider')"
        :aria-label="t('chatPage.versionLabel')"
        @input="selectVersion(Number(($event.target as HTMLInputElement).value))"
      />
    </div>

    <!-- Fullscreen overlay -->
    <Teleport to="body">
      <div
        v-if="fullscreen"
        ref="fullscreenRef"
        :class="ns.e('fullscreen')"
        role="dialog"
        aria-modal="true"
        :aria-label="fullscreenLabel"
        @keydown="onFullscreenKeydown"
      >
        <div :class="ns.e('fullscreen-bar')">
          <span>{{ activeArtifact?.title }}</span>
          <button
            type="button"
            :class="ns.e('btn')"
            :title="t('artifact.close')"
            :aria-label="t('artifact.close')"
            @click="closeFullscreen"
          >
            <YdIcon name="close" :size="16" aria-hidden="true" />
          </button>
        </div>
        <div :class="ns.e('fullscreen-body')">
          <YdArtifact
            v-if="activeArtifact"
            :artifact="activeArtifact"
            :editable="true"
            :split="true"
            @update:content="onContentUpdate"
          />
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import "./artifacts-panel.css";
import { computed, nextTick, ref, watch } from "vue";
import { cn } from "../../../utils/core";
import { diffLines, diffSummary } from "../../../utils/text-diff";
import { sanitizeFilename } from "../../../utils/chat-export";
import { logger } from "../../../utils/logger";
import { useCopyAction } from "../../../composables/use-copy-action";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n";
import { useFocusTrap } from "../../../composables/use-focus-trap";
import { useBodyScrollLock } from "../../../composables/use-body-scroll-lock";
import { useEscapeLayer } from "../../../composables/use-escape-layer";
import YdIcon from "../../base/icon/icon.vue";
import YdArtifact from "./artifact.vue";
import type { ArtifactItem, ArtifactType } from "./types";

defineOptions({
  name: "YdArtifactsPanel",
});

const props = withDefaults(
  defineProps<{
    /**
     * 产物列表。缺省 `[]`：消费方的数据多为异步加载，首帧拿不到时传 `undefined`
     * 或干脆不传都属正常，不能让 setup 阶段直接崩掉。
     */
    artifacts?: ArtifactItem[];
    /** 当前激活 artifact id */
    modelValue?: string;
    /** 默认分屏 */
    split?: boolean;
  }>(),
  { artifacts: () => [], split: true },
);

const emit = defineEmits<{
  (e: "update:modelValue", id: string): void;
  (e: "update:artifacts", items: ArtifactItem[]): void;
}>();

const ns = useNamespace("yd-artifacts-panel");

// 仅在复制成功时进入「已复制」反馈态（失败保持原状，避免误导）
const { copied, copy: copyAction } = useCopyAction();
const { t } = useI18nSafe();

// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const artifacts = computed<ArtifactItem[]>(() => {
  const list = Array.isArray(props.artifacts) ? props.artifacts : [];
  return list.some((item) => !item) ? list.filter(Boolean) : list;
});

const innerActiveId = ref(artifacts.value[0]?.id ?? "");
const activeId = computed<string>({
  get: () => {
    if (props.modelValue !== undefined) return props.modelValue;
    return artifacts.value.some((a) => a.id === innerActiveId.value)
      ? innerActiveId.value
      : (artifacts.value[0]?.id ?? "");
  },
  set: (v) => {
    innerActiveId.value = v;
    emit("update:modelValue", v);
  },
});
const activeArtifact = computed(() => artifacts.value.find((a) => a.id === activeId.value));
const split = ref(props.split);
const fullscreen = ref(false);

// ── 全屏浮层的 a11y（R20-4）─────────────────────────────────────────
// 声明了 aria-modal="true" 就必须真的圈闭焦点，否则键盘用户会 Tab 到浮层背后。
const fullscreenRef = ref<HTMLElement | null>(null);
const { handleTabKey, focusFirst } = useFocusTrap(fullscreenRef);
// 关闭后把焦点还给「全屏」按钮，否则焦点掉回 body，键盘用户要重新走一遍
const fullscreenTriggerRef = ref<HTMLElement | null>(null);
// 浮层铺满整屏，背后不能还能滚（共用全局引用计数锁，见 use-body-scroll-lock）
useBodyScrollLock(fullscreen);

/** 对话框可访问名：优先用当前 artifact 标题，没有标题时退回「全屏」 */
const fullscreenLabel = computed(() => activeArtifact.value?.title || t("artifact.fullscreen"));

async function openFullscreen() {
  fullscreen.value = true;
  // 浮层是 Teleport 到 body 的，等它进 DOM 之后才找得到可聚焦元素
  await nextTick();
  focusFirst();
}

function closeFullscreen() {
  fullscreen.value = false;
  fullscreenTriggerRef.value?.focus();
}

const escapeLayer = useEscapeLayer(fullscreen);

/**
 * 浮层内键盘：Escape 关闭 + Tab 圈闭（与 modal.vue 同一模式）。
 *
 * ⚠️ Escape 分支必须先经 `claim()`：监听挂在浮层元素上，宿主 Modal / Drawer
 * 的焦点陷阱在 `document` 上 —— 互不知情时一次按键会同时关掉两层。
 * Tab 圈闭与层级无关，必须在认领失败时照常执行。
 */
function onFullscreenKeydown(e: KeyboardEvent) {
  if (e.key === "Escape" || e.key === "Esc") {
    if (escapeLayer.claim(e)) closeFullscreen();
  }
  handleTabKey(e);
}

// I6 版本滑杆：在 versions 快照间切换，写入当前内容
const versionIndex = ref(0);
const versions = computed(() => activeArtifact.value?.versions ?? []);
watch(activeId, () => {
  versionIndex.value = 0;
});
function selectVersion(i: number) {
  const art = activeArtifact.value;
  const snapshot = art?.versions?.[i];
  if (!art || snapshot === undefined) return;
  versionIndex.value = i;
  const next: ArtifactItem[] = artifacts.value.map((a) =>
    a.id === art.id ? { ...a, content: snapshot } : a,
  );
  emit("update:artifacts", next);
}

// 版本对比：固定对比最新两版（滑杆切换的是预览内容，不影响 diff 基准）
const showDiff = ref(false);
const diffResult = computed(() => {
  const list = versions.value;
  if (list.length < 2) return [];
  const to = list[list.length - 1] ?? "";
  const from = list[list.length - 2] ?? "";
  return diffLines(from, to);
});
const diffStat = computed(() => diffSummary(diffResult.value));
watch(activeId, () => {
  showDiff.value = false;
});

const classes = computed(() => cn("yd-artifacts-panel"));

function onContentUpdate(value: string) {
  if (!activeArtifact.value) return;
  const next = artifacts.value.map((a) =>
    a.id === activeArtifact.value!.id ? { ...a, content: value } : a,
  );
  emit("update:artifacts", next);
}

function iconFor(type: ArtifactType): string {
  return type === "code"
    ? "code"
    : type === "markdown"
      ? "file-text"
      : type === "html"
        ? "globe"
        : "bar-chart";
}

function copyActive() {
  const current = activeArtifact.value;
  if (!current) return;
  // 走 copyText 而非裸调 writeText：非安全上下文没有 navigator.clipboard，
  // 权限被拒时 writeText 会返回 rejected promise（裸调用即未处理拒绝）。
  // 两者都靠 execCommand 降级兜住，并按同族给出「已复制」反馈。
  void copyAction(current.content).then((ok) => {
    if (!ok) logger.create("artifacts-panel").error("复制失败：剪贴板不可用或权限被拒");
  });
}

function downloadActive() {
  const a = activeArtifact.value;
  if (!a) return;
  const ext =
    a.type === "code"
      ? a.language || "txt"
      : a.type === "markdown"
        ? "md"
        : a.type === "html"
          ? "html"
          : "json";
  // 文件名来自消费者数据（常取自标题）：与 chat-export / use-table-export 同口径清洗，
  // 否则 `/`、`:` 等在 Windows 上会让下载失败或落成别的路径。
  // `sanitizeFilename` 对纯空白 / 纯点号返回**空串**（契约如此），必须 `||` 回退 ——
  // 否则 `a.download = ""` 让浏览器自行起名，保存出来的文件没有扩展名。
  const filename = sanitizeFilename(a.filename || "") || `${a.id}.${ext}`;
  const blob = new Blob([a.content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  try {
    link.href = url;
    link.download = filename;
    link.rel = "noopener";
    link.style.display = "none";
    // 必须挂进文档再 click：Firefox 对游离节点不触发下载
    document.body.appendChild(link);
    link.click();
  } catch {
    // 无用户手势等场景下程序化点击会被拦截：回收 URL，锚点由 finally 清理
    URL.revokeObjectURL(url);
    return;
  } finally {
    link.remove();
  }
  // revoke 放在宏任务里而不是 click() 之后立即调用：部分浏览器在下载真正开始前就 revoke
  // （与 chat-export.ts / use-table-export.ts 同一规范）
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
</script>
