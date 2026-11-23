<template>
  <YdDrawer
    :model-value="visible"
    :title="t('layout.settings.title')"
    placement="right"
    :width="320"
    :closable="true"
    :mask-closable="true"
    @update:model-value="emit('update:visible', $event)"
  >
    <div :class="settingsNs.b()">
      <template v-for="item in settingsList" :key="item.key">
        <slot v-if="item.type === 'custom' && item.slot" name="custom" :slot-name="item.slot" />
        <div v-else-if="item.type === 'theme'" :class="settingsNs.e('block')">
          <span :class="settingsNs.e('title')">{{ resolveLabel(item) }}</span>
          <div :class="settingsNs.e('options')">
            <button
              type="button"
              v-for="opt in themeOptions"
              :key="opt.value"
              :class="[
                settingsNs.e('option'),
                theme === opt.value && settingsNs.e('option-active'),
              ]"
              @click="emit('update:theme', opt.value)"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>
        <div v-else-if="item.type === 'fontSize'" :class="settingsNs.e('block')">
          <span :class="settingsNs.e('title')">{{ resolveLabel(item) }}</span>
          <div :class="settingsNs.e('options')">
            <button
              type="button"
              v-for="opt in fontSizeOptions"
              :key="opt.value"
              :class="[
                settingsNs.e('option'),
                fontSize === opt.value && settingsNs.e('option-active'),
              ]"
              @click="emit('update:fontSize', opt.value)"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>
        <div v-else-if="item.type === 'siderWidth'" :class="settingsNs.e('block')">
          <span :class="settingsNs.e('title')">{{ resolveLabel(item) }}</span>
          <div :class="settingsNs.e('options')">
            <button
              type="button"
              v-for="opt in siderWidthOptions"
              :key="opt.value"
              :class="[
                settingsNs.e('option'),
                siderWidth === opt.value && settingsNs.e('option-active'),
              ]"
              @click="emit('update:siderWidth', opt.value)"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>
        <div v-else-if="item.type === 'collapsed'" :class="settingsNs.e('block')">
          <div :class="settingsNs.e('switch-row')">
            <span :class="settingsNs.e('title')">{{ resolveLabel(item) }}</span>
            <YdSwitch
              :model-value="collapsed"
              @update:model-value="emit('update:collapsed', $event)"
            />
          </div>
        </div>
        <div v-else-if="item.type === 'waterfall'" :class="settingsNs.e('block')">
          <span :class="settingsNs.e('title')">{{ resolveLabel(item) }}</span>
          <div :class="settingsNs.e('options')">
            <button
              type="button"
              :class="[settingsNs.e('option'), !waterfall && settingsNs.e('option-active')]"
              @click="
                emit('update:waterfall', false);
                emit('update:popupAlign', 'container');
              "
            >
              {{ t("layout.settings.waterfallTraditional") }}
            </button>
            <button
              type="button"
              :class="[
                settingsNs.e('option'),
                waterfall && popupAlign === 'container' && settingsNs.e('option-active'),
              ]"
              @click="
                emit('update:waterfall', true);
                emit('update:popupAlign', 'container');
              "
            >
              {{ t("layout.settings.waterfallContainer") }}
            </button>
            <button
              type="button"
              :class="[
                settingsNs.e('option'),
                waterfall && popupAlign === 'trigger' && settingsNs.e('option-active'),
              ]"
              @click="
                emit('update:waterfall', true);
                emit('update:popupAlign', 'trigger');
              "
            >
              {{ t("layout.settings.waterfallFloating") }}
            </button>
          </div>
        </div>
        <div v-else :class="settingsNs.e('block')" />
      </template>
    </div>
  </YdDrawer>
</template>

<script setup lang="ts">
import "./layout-settings.css";
import { computed } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales";
import YdDrawer from "../../feedback/drawer/drawer.vue";
import YdSwitch from "../../base/switch/switch.vue";
import type { LayoutTheme, SettingItem } from "./types";

defineOptions({ name: "YdLayoutSettings" });

const settingsNs = useNamespace("yd-layout-settings");

interface Props {
  visible: boolean;
  settingsList: SettingItem[];
  theme: LayoutTheme;
  collapsed: boolean;
  siderWidth: number;
  waterfall: boolean;
  popupAlign: "trigger" | "container";
  fontSize: string;
}

defineProps<Props>();

interface Emits {
  (e: "update:visible", value: boolean): void;
  (e: "update:theme", value: LayoutTheme): void;
  (e: "update:collapsed", value: boolean): void;
  (e: "update:siderWidth", value: number): void;
  (e: "update:waterfall", value: boolean): void;
  (e: "update:popupAlign", value: "trigger" | "container"): void;
  (e: "update:fontSize", value: string): void;
}

const emit = defineEmits<Emits>();

// ⚠️ 这些选项表必须是 computed 而非模块级常量：`t()` 只在渲染期读取
// localeVersion 才建立响应依赖，模块级调用会在首次求值后永久冻结，
// 切换语言时设置面板文字不更新（与 layout.vue 的 useI18nSafe 语义不一致）。
const themeOptions = computed(() => [
  { value: "light" as const, label: t("layout.settings.themeLight") },
  { value: "dark" as const, label: t("layout.settings.themeDark") },
  { value: "corporate" as const, label: t("layout.settings.themeCorporate") },
]);
const siderWidthOptions = computed(() => [
  { value: 160 as const, label: t("layout.settings.widthNarrow") },
  { value: 200 as const, label: t("layout.settings.widthMedium") },
  { value: 240 as const, label: t("layout.settings.widthWide") },
]);
const fontSizeOptions = computed(() => [
  { value: "mini" as const, label: t("layout.settings.fontSizeMini") },
  { value: "small" as const, label: t("layout.settings.fontSizeSmall") },
  { value: "medium" as const, label: t("layout.settings.fontSizeMedium") },
  { value: "large" as const, label: t("layout.settings.fontSizeLarge") },
]);

const settingLabelMap = computed<Record<string, string>>(() => ({
  theme: t("layout.settings.themeLabel"),
  fontSize: t("layout.settings.fontSizeLabel"),
  siderWidth: t("layout.settings.siderWidthLabel"),
  collapsed: t("layout.settings.collapsedLabel"),
  waterfall: t("layout.settings.waterfallLabel"),
}));

function resolveLabel(item: SettingItem): string {
  return settingLabelMap.value[item.key] || item.label;
}
</script>
