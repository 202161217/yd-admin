export { default as YdMenu } from "./menu/menu.vue";
export { default as YdTabs } from "./tabs/tabs.vue";
export { default as YdBreadcrumb } from "./breadcrumb/breadcrumb.vue";
export type { BreadcrumbItem } from "./breadcrumb/breadcrumb.vue";
export { default as YdPagination } from "./pagination/pagination.vue";
export { default as YdDropdown } from "./dropdown/dropdown.vue";
// dropdown.md 的 props 表以 DropdownItem 为类型标注 —— 定义在 .vue script 块内，必须手工转发
export type { DropdownItem } from "./dropdown/dropdown.vue";
export { default as YdSteps } from "./steps/steps.vue";
export { default as YdStepper } from "./stepper/stepper.vue";
// stepper.md/steps.md、anchor.md、breadcrumb.md 的 items 行以这些接口作标注
export type { StepItem } from "./stepper/stepper.vue";
export { default as YdAnchor } from "./anchor/anchor.vue";
export type { AnchorItem } from "./anchor/anchor.vue";
export { default as YdBackTop } from "./back-top/back-top.vue";

export { default as YdAffix } from "./affix/affix.vue";
export type { AffixProps } from "./affix/types";

// YdMenu 渲染期菜单项（含 badge/badgeType/image）。layout 的 `MenuItem` 是另一个类型，
// 两者同名会污染 `export *`，故此处只透出 `MenuRenderItem`。
export type { MenuRenderItem } from "./menu/use-menu-renderer";
