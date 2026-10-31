<template>
  <div :class="classes" role="group">
    <slot />
  </div>
</template>

<script setup lang="ts">
import "./button-group.css";
/**
 * @component YdButtonGroup
 * @description 按钮组组件，用于组合多个按钮。
 *
 * @features
 * - 支持 4 种尺寸：mini / small / medium / large
 * - 支持垂直排列
 *
 * @usage
 * ```vue
 * <YdButtonGroup>
 *   <YdButton>按钮1</YdButton>
 *   <YdButton>按钮2</YdButton>
 *   <YdButton>按钮3</YdButton>
 * </YdButtonGroup>
 *
 * <YdButtonGroup vertical>
 *   <YdButton>按钮1</YdButton>
 *   <YdButton>按钮2</YdButton>
 * </YdButtonGroup>
 * ```
 */
import { computed, inject } from "vue";
import { cn } from "../../../utils/core";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";
import { YD_FORM_KEY } from "../../../constants/injection-keys";

defineOptions({
  name: "YdButtonGroup",
});

interface Props {
  /** 按钮组尺寸 */
  size?: ComponentSize;
  /** 是否垂直排列 */
  vertical?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  size: undefined,
  vertical: false,
});

const ns = useNamespace("yd-button-group");
const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const { size: configSize } = useConfig();

const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

const classes = computed(() =>
  cn(ns.b(), resolvedSize.value && ns.m(resolvedSize.value), props.vertical && ns.m("vertical")),
);
</script>
