---
name: "form-component-polish"
description: "Polishes Vue 3 Form/FormItem/input component stacks for alignment, accessibility, responsive behavior, and API completeness. Invoke when optimizing form layouts, label alignment, required marks, label-input association, or adding missing form props."
---

# Form Component Polish

Polish a Vue 3 form component stack (Form + FormItem + input child components) across three axes: **alignment**, **accessibility**, and **API completeness**. Use when the user mentions form alignment issues, label/required-mark misalignment, missing label-input association (click label → focus input), responsive form breaks, or asks to "optimize / polish / audit form components".

---

## Trigger Conditions

Invoke this skill when ANY of these are present:

- User asks to "evaluate / assess / polish / optimize / audit" form components
- Form labels don't align with each other, or required asterisks drift with label text length
- `<label>` elements exist but have no `for` attribute, so clicking label doesn't focus the input
- Form has a fixed `label-width` but no `auto` mode; long labels get truncated with no wrap option
- `horizontal` / `inline` form breaks on narrow screens
- `resetFields` only restores initial values, no "empty all" mode
- No `scrollToFirstError` or it only accepts boolean
- User asks to compare form behavior against Element Plus / Ant Design Vue / TDesign / ViewUI Plus / Vxe PC UI

---

## Step-by-Step Workflow

### Phase 0: Audit — Understand the Stack

Before touching any file, read and catalog:

1. **Form root** (typically `form/form.vue`): props, `provide` context shape, any existing `labelWidth` / `labelPosition` / `labelAlign`
2. **FormItem** (typically `form-item/form-item.vue`): how label is rendered, whether `<label :for="...">` exists, what CSS classes are applied
3. **FormItem CSS** (typically `form-item.css`): how span grid is implemented (`width: calc()` or `flex-basis: calc()`?), label/required/optional rules
4. **Form CSS** (typically `form.css`): labelPosition rules, gap vars, inline vs horizontal
5. **Injection keys**: what `FormContext` interface looks like; whether a `YD_FORM_ITEM_KEY` exists
6. **Input children** (Input / Textarea / InputNumber / Radio / Checkbox): whether they inject Form context, use `$attrs`, have native `<input>`
7. **Form validation composable**: `resetFields` / `resetField` implementations, whether they capture initial value on mount

Output a one-line summary of each item's current state before proceeding.

### Phase 1: P0 — Must-Fix (Label Alignment & Required Mark)

#### 1a. Fix labelPosition CSS bug

**Bug**: `.yd-form--label-left .yd-form-item__label { justify-content: flex-end }` — `<label>` is NOT a flex container, so `justify-content` is silently ignored. The label never actually right-aligns.

**Fix**: Replace with `text-align: right` (label-left) or `text-align: left` (label-right).

```css
/* form.css */
.yd-form--label-left .yd-form-item__label {
  text-align: right;
}
.yd-form--label-right .yd-form-item__label {
  text-align: left;
}
```

#### 1b. Required mark position化

Add `requiredMarkPosition: "left" | "right"` prop to both Form and FormItem. Default **"left"** (Ant Design style — asterisk on the left edge, fixed alignment baseline regardless of label text length).

Template pattern for FormItem label:

```html
<label
  :for="inputId"
  :class="[titleClassName, `yd-form-item--required-${pos}`]"
  :style="labelStyle"
>
  <!-- left-positioned asterisk (before label text) -->
  <span v-if="required && showAsterisk && pos==='left'" class="yd-form-item__required">*</span>
  <span v-if="labelPrefix" class="yd-form-item__label-prefix">...</span>
  {{ label }}
  <span v-if="showColon" class="yd-form-item__label-colon">:</span>
  <!-- right-positioned asterisk (after colon) -->
  <span v-if="required && showAsterisk && pos==='right'" class="yd-form-item__required">*</span>
  <span v-if="showOptional" class="yd-form-item__optional">（可选）</span>
  <span v-if="labelSuffix" class="yd-form-item__label-suffix">...</span>
</label>
```

CSS class applies 2px margin to space the asterisk:

```css
.yd-form-item--required-left .yd-form-item__required {
  margin-inline-end: 2px;
}
.yd-form-item--required-right .yd-form-item__required {
  margin-inline-start: 2px;
}
.yd-form-item__optional {
  color: var(--yd-color-text-tertiary);
  font-size: var(--yd-font-size-xs);
  margin-inline-start: 4px;
}
```

#### 1c. Add --yd-form-label-gap CSS variable

Horizontal forms need larger label↔content spacing than vertical form-item gaps. Add a dedicated variable:

```css
.yd-form {
  --yd-form-label-gap: var(--yd-spacing-md); /* or tune per design system */
}
.yd-form--label-left .yd-form-item,
.yd-form--label-right .yd-form-item {
  gap: var(--yd-form-label-gap);
}
```

### Phase 2: P1 — Enhance (Form-Level Props & Label Behavior)

#### 2a. requiredMark API (replaces showRequiredMark with backward compat)

```ts
// Form + FormItem prop
requiredMark?: "asterisk" | "optional" | false;  // default "asterisk"
// + legacy compat: showRequiredMark?: boolean  (false → requiredMark=false)
```

Merge priority chain:

```
item.requiredMark  >  item.showRequiredMark  >  form.requiredMark  >  default "asterisk"
```

Effect mapping:

| requiredMark | required item | non-required item      |
| ------------ | ------------- | ---------------------- |
| `"asterisk"` | `*` label     | no mark                |
| `"optional"` | `*` label     | `（可选）` after label |
| `false`      | no mark       | no mark                |

#### 2b. labelWrap / labelOverflow

Add Form-level `labelWrap: boolean` (quick switch) and `labelOverflow: "ellipsis" | "clip" | "wrap"` (explicit override). FormItem-level props override Form-level.

Merge priority:

```
item.labelOverflow  >  item.labelWrap  >  form.labelOverflow  >  form.labelWrap  >  undefined
```

CSS uses the resolved class `yd-form-item--label-<value>` to apply `white-space` / `overflow` / `text-overflow`.

#### 2c. labelWidth="auto"

Form root collects label widths from all FormItems via context reporting.

In Form.vue:

```ts
const isAutoLabelWidth = computed(() => props.labelWidth === "auto");
const labelWidths = reactive(new Map<string, number>());
const autoLabelWidthPx = ref(0);
let counter = 0;
function reportLabelWidth(width: number) {
  const id = `item-${++counter}`;
  labelWidths.set(id, width);
  recompute();
  return () => {
    labelWidths.delete(id);
    recompute();
  };
}
function recompute() {
  autoLabelWidthPx.value = Math.max(0, ...labelWidths.values());
}
// Provide isAutoLabelWidth + reportLabelWidth in YD_FORM_KEY context
```

In formStyle computed: inject `--yd-form-label-auto-width: ${autoLabelWidthPx}px`.

In FormItem labelStyle: when `formContext.isAutoLabelWidth`, read `var(--yd-form-label-auto-width)`.

In FormItem onMounted: `nextTick(() => { const labelEl = document.querySelector(`[data-input-id="${inputId}"] .yd-form-item__label`); formContext.reportLabelWidth?.(labelEl.scrollWidth); })`.

#### 2d. Native label for association (accessibility)

Add a second injection key for FormItem-level context:

```ts
// injection-keys.ts
export interface FormItemContext {
  inputId: string;
  prop?: string;
}
export const YD_FORM_ITEM_KEY: InjectionKey<FormItemContext> = Symbol("ydFormItem");
```

In FormItem:

```ts
const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const parentItem = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
const isNested = computed(() => parentItem !== null);
const inputId = props.prop ? `yd-form-input-${props.prop}` : `yd-form-input-${generateId()}`;
provide(YD_FORM_ITEM_KEY, { inputId, prop: props.prop || undefined });
```

Template: `<label :for="inputId">` + root wrapper `<div data-input-id="${inputId}">`.

### Phase 3: P2 — Finish (Reset, Scroll, Nest, Grid, Child Bindings)

#### 3a. resetType for resetFields

Add `FormItem.clearField()` (empty all fields in-place; handles Array → [], Number → undefined, other → ""). Add `resetType: "initial" | "empty"` prop to Form. Form `resetFields(resetType?)` resolves priority `call-arg  ??  props.resetType  ??  "initial"`.

#### 3b. scrollToFirstError type upgrade

Change prop type from `boolean` to `boolean | "smooth" | "auto"`. In handleSubmit, after getting first error field, `el.scrollIntoView({ behavior, block: "center" })`. When prop is `boolean`, default to `"smooth"`.

#### 3c. Nested FormItem auto labelWidth=0

FormItem detects parent `YD_FORM_ITEM_KEY` injection. When `isNested`, labelStyle forces `width: 0; minWidth: 0;` and adds `.yd-form-item--nested` class. Inner label is naturally hidden because width collapses.

#### 3d. span grid: width → flex-basis

If span grid uses `width: calc(X * 100% / 24)` on a flex container, change to `flex-basis: calc(...)` + `max-width: 100%`. `width` on flex items is overridden by flex-grow/shrink behavior in edge cases; `flex-basis` is the authoritative sizing property.

#### 3e. Child input auto inputId binding

For each input component (Input / Textarea / InputNumber / Radio / Checkbox / DatePicker), inject `YD_FORM_ITEM_KEY` and merge FormItem's `inputId` into the native `<input>` element's `id`.

Template-safe pattern:

```ts
const formItemContext = inject<FormItemContext | null>(YD_FORM_ITEM_KEY, null);
const attrs = useAttrs();
// For components using v-bind="$attrs":
const mergedAttrs = computed(() => {
  if (!formItemContext || attrs.id !== undefined) return attrs;
  return { ...attrs, id: formItemContext.inputId };
});
// Replace v-bind="$attrs" with v-bind="mergedAttrs" in template
```

For Radio/Checkbox (each component has a wrapper `<label>` around its own `<input>`):

```ts
const mergedId = computed(() => formItemContext?.inputId);
// Template: <input :id="mergedId" type="radio">
```

#### 3f. Responsive breakpoint with CSS container query

Add to form root:

```css
.yd-form {
  container-type: inline-size;
  container-name: form;
}

@container form (max-width: 575px) {
  .yd-form--label-left .yd-form-item,
  .yd-form--label-right .yd-form-item {
    flex-direction: column;
    gap: var(--yd-spacing-xs);
  }
  .yd-form--label-left .yd-form-item__label,
  .yd-form--label-right .yd-form-item__label {
    text-align: left;
    width: auto !important;
    min-width: 0 !important;
  }
  .yd-form--inline {
    flex-direction: column;
    gap: var(--yd-spacing-sm);
  }
}
```

Pure CSS, zero JS, inherits parent container's actual rendered width (not viewport width).

---

## API Reference After Polish

### Form props

| Prop                   | Type                                     | Default      | Note                                             |
| ---------------------- | ---------------------------------------- | ------------ | ------------------------------------------------ |
| `layout`               | `"horizontal" \| "vertical" \| "inline"` | `"vertical"` |                                                  |
| `labelPosition`        | `"left" \| "right" \| "top"`             | `"top"`      |                                                  |
| `labelWidth`           | `string \| "auto"`                       | `"100px"`    | `"auto"` = max label scrollWidth                 |
| `labelAlign`           | `"left" \| "center" \| "right"`          | `"right"`    | Only when `labelPosition` is left/right          |
| `labelColon`           | `boolean`                                | `false`      |                                                  |
| `labelWrap`            | `boolean`                                | `false`      | Shortcut for `labelOverflow="wrap"`              |
| `labelOverflow`        | `"ellipsis" \| "clip" \| "wrap"`         | —            |                                                  |
| `requiredMarkPosition` | `"left" \| "right"`                      | `"left"`     |                                                  |
| `requiredMark`         | `"asterisk" \| "optional" \| false`      | `"asterisk"` |                                                  |
| `showRequiredMark`     | `boolean`                                | —            | ⚠️ Legacy compat: `false` → `requiredMark=false` |
| `resetType`            | `"initial" \| "empty"`                   | `"initial"`  |                                                  |
| `scrollToFirstError`   | `boolean \| "smooth" \| "auto"`          | `false`      |                                                  |
| `gap`                  | `string \| number`                       | —            | Overrides default form-item gap                  |

### Form methods

```ts
formRef.value.resetFields("initial" | "empty"); // call arg overrides prop default
formRef.value.validate();
formRef.value.validateField(prop);
formRef.value.clearValidate();
```

### FormItem props

Every Form-level prop above can be set on a single FormItem to override Form-level defaults. All props are optional — fallback chain is `item > form > default`.

Automatic behaviors (no props needed):

- **Nested FormItem**: inject parent `YD_FORM_ITEM_KEY` → `labelWidth=0`, `.yd-form-item--nested` class
- **inputId**: auto-generated from prop name or counter → `provide(YD_FORM_ITEM_KEY, { inputId })`

---

## Verification Checklist

After each Phase, run:

1. `pnpm validate:types` — no new TS errors
2. `vp test tests/form-item.test.ts tests/form.test.ts tests/form-deep.test.ts` — all existing tests pass
3. `vp fmt src/components/form/` — formatting clean
4. Manually spot-check: form with `labelPosition="left"` actually shows right-aligned labels (the old `justify-content` bug makes labels look left-aligned before fix)

After ALL phases pass, confirm:

- [ ] Clicking label focuses its input (label has `for="yd-form-input-<prop>"`)
- [ ] Required asterisks align vertically regardless of label text length
- [ ] `labelWidth="auto"` grows/shrinks with longest label
- [ ] `requiredMark="optional"` shows `*` on required and `（可选）` on non-required
- [ ] `resetFields("empty")` clears all fields; `resetFields("initial")` restores mount-time values
- [ ] Horizontal form in a narrow container (< 575px) stacks vertically
- [ ] Child inputs (Input/Textarea/Radio/Checkbox/InputNumber) get auto `id`

---

## Cross-Reference: How Major Component Libraries Compare

| Library        | label-width auto    | required mark position | optional hint        | responsive              |
| -------------- | ------------------- | ---------------------- | -------------------- | ----------------------- |
| Element Plus   | ✅ JS compute       | ✅ left/right          | ❌                   | ❌ viewport only        |
| Ant Design Vue | ❌ (use span)       | ✅ left                | ✅ (span "optional") | ✅ <575px auto          |
| Vxe PC UI      | ✅ flex max-content | ✅ CSS ::before        | ❌                   | ✅ auto flex            |
| TDesign        | ❌                  | ✅ left/right          | ❌                   | ✅ viewport breakpoints |
| **This skill** | ✅ JS + CSS var     | ✅ left/right          | ✅ `（可选）`        | ✅ container query      |

---

## Lessons From This Workspace

- Use `useAttrs()` + computed merged object instead of patching `$attrs` directly — avoids Vue 3 reactive proxy issues
- `justify-content` does NOT work on plain `<label>` elements — it requires `display: flex` on the element
- CSS container queries beat media queries for form responsiveness because forms are usually inside cards/modals, not at viewport width
- Radio/Checkbox groups need thought: each child Radio gets the same `inputId` from FormItem, which is fine for clicking-focus behavior but consider if you need unique IDs per radio for ARIA
- When merging Form + FormItem props, ALWAYS check `item !== undefined` first — this lets `undefined` mean "use parent's value"

---

## File Locations (this workspace)

```
src/components/form/
├── form/form.vue            # Form root
├── form/form.css            # Form layout + responsive
├── form-item/form-item.vue  # FormItem
├── form-item/form-item.css  # label / required / span grid
└── types.ts                 # FormContext, FormItemContext, FormInstance

src/constants/injection-keys.ts    # YD_FORM_KEY, YD_FORM_ITEM_KEY
src/composables/use-form-validate.ts  # validate / resetFields / clearValidate

src/components/base/
├── input/input.vue
├── textarea/textarea.vue
├── input-number/input-number.vue
├── radio/radio.vue
└── checkbox/checkbox.vue

tests/
├── form.test.ts
├── form-item.test.ts
├── form-deep.test.ts
└── form-rule-passthrough.test.ts
```
