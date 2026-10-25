<template>
  <teleport to="body">
    <div v-if="visible" class="yd-flow-chart__shortcut-help-overlay" @click="$emit('close')">
      <div
        class="yd-flow-chart__shortcut-help"
        role="dialog"
        aria-modal="true"
        :aria-label="t('flowChart.keyboardShortcuts')"
        @click.stop
      >
        <div class="yd-flow-chart__shortcut-help-header">
          <h3>{{ t("flowChart.keyboardShortcuts") }}</h3>
          <button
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
import { useI18nSafe } from "../../../../composables/use-i18n.js";

defineProps<{
  visible: boolean;
}>();

defineEmits<{
  close: [];
}>();

defineOptions({ name: "YdShortcutHelpOverlay" });

const { t } = useI18nSafe();
</script>
