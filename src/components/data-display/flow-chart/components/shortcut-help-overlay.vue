<template>
  <teleport to="body">
    <div v-if="visible" class="yd-flow-chart__shortcut-help-overlay" @click="$emit('close')">
      <!--
        ⚠️ 声明了 `aria-modal="true"` 就必须真的圈闭焦点：否则屏幕阅读器会把
        浮层背后当成不可交互，而键盘 Tab 仍能走到背后元素（读到的东西和实际
        能到的地方不一致）。与 artifacts-panel 的全屏浮层同一模式：
        打开时聚焦首个可聚焦元素，Tab/Shift+Tab 在容器内循环，关闭后归还焦点。
      -->
      <div
        ref="dialogRef"
        class="yd-flow-chart__shortcut-help"
        role="dialog"
        aria-modal="true"
        :aria-label="t('flowChart.keyboardShortcuts')"
        tabindex="-1"
        @click.stop
        @keydown="onKeydown"
      >
        <div class="yd-flow-chart__shortcut-help-header">
          <h3>{{ t("flowChart.keyboardShortcuts") }}</h3>
          <button
            type="button"
            class="yd-flow-chart__shortcut-help-close"
            :aria-label="t('flowChart.shortcutCancel')"
            @click="$emit('close')"
          >
            ✕
          </button>
        </div>
        <div class="yd-flow-chart__shortcut-help-body">
          <div class="yd-flow-chart__shortcut-group">
            <h4>{{ t("flowChart.shortcutGroupGeneral") }}</h4>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>?</kbd><span>{{ t("flowChart.shortcutShowHelp") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Ctrl+Z</kbd><span>{{ t("flowChart.shortcutUndo") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Ctrl+Y</kbd><span>{{ t("flowChart.shortcutRedo") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Ctrl+S</kbd><span>{{ t("flowChart.shortcutSave") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Escape</kbd><span>{{ t("flowChart.shortcutCancel") }}</span>
            </div>
          </div>
          <div class="yd-flow-chart__shortcut-group">
            <h4>{{ t("flowChart.shortcutGroupSelection") }}</h4>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Ctrl+A</kbd><span>{{ t("flowChart.shortcutSelectAll") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Ctrl+D</kbd><span>{{ t("flowChart.shortcutDuplicate") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Click</kbd><span>{{ t("flowChart.shortcutSelectNode") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Ctrl+Click</kbd><span>{{ t("flowChart.shortcutToggleSelect") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Drag canvas</kbd><span>{{ t("flowChart.shortcutRubberBand") }}</span>
            </div>
          </div>
          <div class="yd-flow-chart__shortcut-group">
            <h4>{{ t("flowChart.shortcutGroupEditing") }}</h4>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Double-click</kbd><span>{{ t("flowChart.shortcutEditLabel") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Delete</kbd><span>{{ t("flowChart.shortcutDelete") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Backspace</kbd><span>{{ t("flowChart.shortcutDelete") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Ctrl+C</kbd><span>{{ t("flowChart.shortcutCopy") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Ctrl+X</kbd><span>{{ t("flowChart.shortcutCut") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Ctrl+V</kbd><span>{{ t("flowChart.shortcutPaste") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Ctrl+G</kbd><span>{{ t("flowChart.shortcutGroupItems") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Ctrl+Shift+G</kbd><span>{{ t("flowChart.shortcutUngroup") }}</span>
            </div>
          </div>
          <div class="yd-flow-chart__shortcut-group">
            <h4>{{ t("flowChart.shortcutGroupNavigation") }}</h4>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Arrow keys</kbd><span>{{ t("flowChart.shortcutNudge") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Shift+Drag</kbd><span>{{ t("flowChart.shortcutPan") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Middle-click</kbd><span>{{ t("flowChart.shortcutPan") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Scroll</kbd><span>{{ t("flowChart.shortcutZoom") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Double-click canvas</kbd><span>{{ t("flowChart.shortcutResetZoom") }}</span>
            </div>
          </div>
          <div class="yd-flow-chart__shortcut-group">
            <h4>{{ t("flowChart.shortcutGroupAlignment") }}</h4>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Ctrl+Shift+1</kbd><span>{{ t("flowChart.alignLeftShort") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Ctrl+Shift+2</kbd><span>{{ t("flowChart.alignCenterHShort") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Ctrl+Shift+3</kbd><span>{{ t("flowChart.alignRightShort") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Ctrl+Shift+4</kbd><span>{{ t("flowChart.alignTopShort") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Ctrl+Shift+5</kbd><span>{{ t("flowChart.alignCenterVShort") }}</span>
            </div>
            <div class="yd-flow-chart__shortcut-item">
              <kbd>Ctrl+Shift+6</kbd><span>{{ t("flowChart.alignBottomShort") }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </teleport>
</template>

<script setup lang="ts">
import "./shortcut-help-overlay.css";
import { nextTick, onBeforeUnmount, ref, watch } from "vue";
import { useI18nSafe } from "../../../../composables/use-i18n.js";
import { useFocusTrap } from "../../../../composables/use-focus-trap.js";
import { useEscapeLayer } from "../../../../composables/use-escape-layer.js";

const props = defineProps<{
  visible: boolean;
}>();

const emit = defineEmits<{
  close: [];
}>();

defineOptions({ name: "YdShortcutHelpOverlay" });

const { t } = useI18nSafe();

const dialogRef = ref<HTMLElement | null>(null);
const { handleTabKey, focusFirst } = useFocusTrap(dialogRef);
// 接入层级栈：flow-chart 嵌在 Modal / Drawer 里时，一次 Escape 只应关浮层
const escapeLayer = useEscapeLayer(() => props.visible);

// 打开前的焦点元素：关闭后还回去，否则焦点掉到 body，键盘用户要重新走一遍
let previousFocus: HTMLElement | null = null;

watch(
  () => props.visible,
  async (open) => {
    if (open) {
      previousFocus = document.activeElement as HTMLElement | null;
      await nextTick();
      focusFirst();
    } else {
      previousFocus?.focus();
      previousFocus = null;
    }
  },
  { immediate: true },
);

function onKeydown(e: KeyboardEvent) {
  if (e.key === "Escape" || e.key === "Esc") {
    // 只有栈顶层响应：与 Modal / Drawer / Select 共用同一层级栈，
    // 保证浮层叠在宿主弹窗上时一次 Escape 只关一层。
    if (!escapeLayer.claim(e)) return;
    emit("close");
    return;
  }
  handleTabKey(e);
}

onBeforeUnmount(() => {
  previousFocus?.focus();
  previousFocus = null;
});
</script>
