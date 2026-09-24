import { computed, ref, type Ref, watch } from "vue";
import {
  DEFAULT_SETTINGS,
  SETTINGS_PRESETS,
  type SettingItem,
  type SettingsPreset,
} from "../components/layout/layout/types";

export interface UseLayoutSettingsOptions {
  settings: SettingItem[] | undefined;
  settingsPreset: string | undefined;
  preset: string | undefined;
}

export function useLayoutSettings(options: UseLayoutSettingsOptions) {
  const settingsVisible = ref(false);

  const resolvedSettings = computed(() => {
    if (options.settings && options.settings.length > 0) {
      return options.settings;
    }
    const settingsPresetValue = options.settingsPreset || options.preset;
    if (settingsPresetValue) {
      return SETTINGS_PRESETS[settingsPresetValue as SettingsPreset] || DEFAULT_SETTINGS;
    }
    return DEFAULT_SETTINGS;
  });

  function handleSettingsClick() {
    settingsVisible.value = true;
  }

  return {
    settingsVisible,
    resolvedSettings,
    handleSettingsClick,
  };
}

export function watchAndEmit<T>(
  source: Ref<T>,
  event: string,
  emit: (event: string, ...args: unknown[]) => void,
) {
  watch(source, (val) => {
    emit(`update:${event}`, val);
  });
}
