import type { ComponentSize } from "../../../types";

export { default as YdRadio } from "./radio.vue";
export { default as YdRadioGroup } from "./radio-group.vue";

export type { RadioOption } from "./types";

/** 与 ComponentSize 同形；历史公开名，保留别名避免破坏消费者导入 */
export type RadioSize = ComponentSize;
export type RadioGroupType = "default" | "button";
export type RadioGroupButtonStyle = "default" | "solid";
