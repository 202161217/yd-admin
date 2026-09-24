import { computed, type MaybeRefOrGetter, toValue } from "vue";
import type { ComputedRef } from "vue";
import { cn } from "../utils";
import type { NamespaceUtils } from "../composables/use-namespace";
import type { ComponentSize } from "../types";

export interface UseFormFieldOptions {
  ns: NamespaceUtils;
  size: MaybeRefOrGetter<ComponentSize | undefined>;
  variant: MaybeRefOrGetter<"outlined" | "default" | "bordered" | "filled" | "underlined">;
  disabled: MaybeRefOrGetter<boolean>;
  formDisabled?: MaybeRefOrGetter<boolean>;
}

export interface UseFormFieldReturn {
  wrapperClasses: ComputedRef<string>;
  elementClasses: ComputedRef<string>;
  isDisabled: ComputedRef<boolean>;
}

/**
 * 共享的 form field 逻辑
 * 为 input/textarea 等表单控件提供一致的 variant/size/disabled CSS 类生成
 */
/** Normalize variant: treat deprecated "default" as "outlined" */
function normalizeVariant(
  variant: "outlined" | "default" | "bordered" | "filled" | "underlined",
): "outlined" | "bordered" | "filled" | "underlined" {
  return variant === "default" ? "outlined" : variant;
}

export function useFormField(options: UseFormFieldOptions): UseFormFieldReturn {
  const { ns } = options;

  const isDisabled = computed(
    () => toValue(options.disabled) || toValue(options.formDisabled) || false,
  );

  const resolvedVariant = computed(() => normalizeVariant(toValue(options.variant)));

  const wrapperClasses = computed(() =>
    cn(
      ns.b("wrapper"),
      ns.b(`wrapper--${toValue(options.size)}`),
      ns.b(`wrapper--${resolvedVariant.value}`),
      isDisabled.value && ns.b("wrapper--disabled"),
    ),
  );

  const elementClasses = computed(() =>
    cn(
      ns.b(),
      ns.m(toValue(options.size) ?? ""),
      ns.m(resolvedVariant.value),
      isDisabled.value && ns.m("disabled"),
    ),
  );

  return { wrapperClasses, elementClasses, isDisabled };
}
