<template>
  <div :class="classes" role="toolbar" :aria-label="t('markdown.toolbar')">
    <div :class="ns.e('group')">
      <!-- History buttons -->
      <button
        v-if="isVisible('undo')"
        type="button"
        :class="[ns.e('btn'), { [ns.em('btn', 'disabled')]: !canUndo }]"
        :aria-label="t('markdown.undo')"
        :title="t('markdown.undo')"
        :disabled="!canUndo"
        @click="emit('undo')"
      >
        <YdIcon name="undo" :size="16" />
      </button>
      <button
        v-if="isVisible('redo')"
        type="button"
        :class="[ns.e('btn'), { [ns.em('btn', 'disabled')]: !canRedo }]"
        :aria-label="t('markdown.redo')"
        :title="t('markdown.redo')"
        :disabled="!canRedo"
        @click="emit('redo')"
      >
        <YdIcon name="redo" :size="16" />
      </button>
    </div>

    <div :class="ns.e('divider')" role="separator" />

    <!-- Heading buttons -->
    <div :class="ns.e('group')">
      <button
        v-if="isVisible('h1')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.h1')"
        :title="t('markdown.h1')"
        @click="emit('insert', '# ')"
      >
        <YdIcon name="heading-1" :size="16" />
      </button>
      <button
        v-if="isVisible('h2')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.h2')"
        :title="t('markdown.h2')"
        @click="emit('insert', '## ')"
      >
        <YdIcon name="heading-2" :size="16" />
      </button>
      <button
        v-if="isVisible('h3')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.h3')"
        :title="t('markdown.h3')"
        @click="emit('insert', '### ')"
      >
        <YdIcon name="heading-3" :size="16" />
      </button>
      <button
        v-if="isVisible('h4')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.h4')"
        :title="t('markdown.h4')"
        @click="emit('insert', '#### ')"
      >
        <YdIcon name="heading-4" :size="16" />
      </button>
    </div>

    <div :class="ns.e('divider')" role="separator" />

    <!-- Formatting buttons -->
    <div :class="ns.e('group')">
      <button
        v-if="isVisible('bold')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.bold')"
        :title="t('markdown.bold')"
        @click="emit('wrap', '**', '**')"
      >
        <YdIcon name="bold" :size="16" />
      </button>
      <button
        v-if="isVisible('italic')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.italic')"
        :title="t('markdown.italic')"
        @click="emit('wrap', '*', '*')"
      >
        <YdIcon name="italic" :size="16" />
      </button>
      <button
        v-if="isVisible('strikethrough')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.strikethrough')"
        :title="t('markdown.strikethrough')"
        @click="emit('wrap', '~~', '~~')"
      >
        <YdIcon name="strikethrough" :size="16" />
      </button>
      <button
        v-if="isVisible('code')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.code')"
        :title="t('markdown.code')"
        @click="emit('wrap', '`', '`')"
      >
        <YdIcon name="code" :size="16" />
      </button>
    </div>

    <div :class="ns.e('divider')" role="separator" />

    <!-- Block buttons -->
    <div :class="ns.e('group')">
      <button
        v-if="isVisible('quote')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.quote')"
        :title="t('markdown.quote')"
        @click="emit('insert', '> ')"
      >
        <YdIcon name="quote" :size="16" />
      </button>
      <button
        v-if="isVisible('ul')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.ul')"
        :title="t('markdown.ul')"
        @click="emit('insert', '- ')"
      >
        <YdIcon name="list" :size="16" />
      </button>
      <button
        v-if="isVisible('ol')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.ol')"
        :title="t('markdown.ol')"
        @click="emit('insert', '1. ')"
      >
        <YdIcon name="list-ordered" :size="16" />
      </button>
      <button
        v-if="isVisible('task')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.task')"
        :title="t('markdown.task')"
        @click="emit('insert', '- [ ] ')"
      >
        <YdIcon name="check-square" :size="16" />
      </button>
    </div>

    <div :class="ns.e('divider')" role="separator" />

    <!-- Insert buttons -->
    <div :class="ns.e('group')">
      <button
        v-if="isVisible('link')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.link')"
        :title="t('markdown.link')"
        @click="emit('wrap', '[', '](url)')"
      >
        <YdIcon name="link" :size="16" />
      </button>
      <button
        v-if="isVisible('image')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.image')"
        :title="t('markdown.image')"
        @click="emit('wrap', '![alt](', ')')"
      >
        <YdIcon name="image-file" :size="16" />
      </button>
      <button
        v-if="isVisible('table')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.table')"
        :title="t('markdown.table')"
        @click="emit('insert', '| Header | Header |\n| ------ | ------ |\n| Cell   | Cell   |')"
      >
        <YdIcon name="table" :size="16" />
      </button>
      <button
        v-if="isVisible('codeblock')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.codeblock')"
        :title="t('markdown.codeblock')"
        @click="emit('insert', '```\n\n```')"
      >
        <YdIcon name="codeblock" :size="16" />
      </button>
      <button
        v-if="isVisible('hr')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.hr')"
        :title="t('markdown.hr')"
        @click="emit('insert', '\n---\n')"
      >
        <YdIcon name="minus" :size="16" />
      </button>
    </div>

    <div :class="ns.e('divider')" role="separator" />

    <!-- Feature buttons -->
    <div :class="ns.e('group')">
      <button
        v-if="isVisible('findReplace')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.findReplace')"
        :title="t('markdown.findReplace')"
        @click="emit('find-replace')"
      >
        <YdIcon name="search" :size="16" />
      </button>
      <button
        v-if="isVisible('emoji')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.emoji')"
        :title="t('markdown.emoji')"
        @click="emit('emoji')"
      >
        <YdIcon name="emoji" :size="16" />
      </button>
      <button
        v-if="isVisible('toc')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.toc')"
        :title="t('markdown.toc')"
        @click="emit('toc')"
      >
        <YdIcon name="list" :size="16" />
      </button>
      <button
        v-if="isVisible('export')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.exportMd')"
        :title="t('markdown.exportMd')"
        @click="emit('export')"
      >
        <YdIcon name="upload" :size="16" />
      </button>
      <button
        v-if="isVisible('print')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.printPreview')"
        :title="t('markdown.printPreview')"
        @click="emit('print')"
      >
        <YdIcon name="print" :size="16" />
      </button>
      <button
        v-if="isVisible('theme')"
        type="button"
        :class="ns.e('btn')"
        :aria-label="t('markdown.theme')"
        :title="t('markdown.theme')"
        @click="cycleTheme"
      >
        <YdIcon v-if="theme === 'dark'" name="sun" :size="16" /><YdIcon
          v-else
          name="moon"
          :size="16"
        />
      </button>
    </div>

    <!-- Right side: spacer + mode switcher + fullscreen + stats -->
    <div :class="ns.e('right')">
      <!-- Segmented mode switcher -->
      <div :class="ns.e('mode-group')">
        <button
          type="button"
          :class="[ns.e('mode-btn'), { [ns.em('mode-btn', 'active')]: mode === 'edit' }]"
          @click="emit('update:mode', 'edit')"
        >
          <YdIcon name="edit" :size="13" />
          {{ t("markdown.edit") }}
        </button>
        <button
          type="button"
          :class="[ns.e('mode-btn'), { [ns.em('mode-btn', 'active')]: mode === 'preview' }]"
          @click="emit('update:mode', 'preview')"
        >
          <YdIcon name="eye" :size="13" />
          {{ t("markdown.preview") }}
        </button>
        <button
          type="button"
          :class="[ns.e('mode-btn'), { [ns.em('mode-btn', 'active')]: mode === 'split' }]"
          @click="emit('update:mode', 'split')"
        >
          <YdIcon name="columns" :size="13" />
          {{ t("markdown.splitView") }}
        </button>
      </div>

      <div :class="ns.e('divider')" />

      <!-- Fullscreen toggle -->
      <button
        type="button"
        :class="ns.e('btn')"
        :title="isFullscreen ? t('markdown.exitFullscreen') : t('markdown.fullscreen')"
        @click="emit('fullscreen')"
      >
        <YdIcon v-if="!isFullscreen" name="maximize" :size="14" /><YdIcon
          v-else
          name="minimize"
          :size="14"
        />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales";
import YdIcon from "../icon/icon.vue";

import type { MarkdownToolbarProps } from "./types";
export type { MarkdownToolbarProps } from "./types";

defineOptions({ name: "YdMarkdownToolbar" });

const props = withDefaults(defineProps<MarkdownToolbarProps>(), {
  toolbars: () => [
    "undo",
    "redo",
    "h1",
    "h2",
    "h3",
    "h4",
    "bold",
    "italic",
    "strikethrough",
    "code",
    "quote",
    "ul",
    "ol",
    "task",
    "link",
    "image",
    "table",
    "codeblock",
    "hr",
    "findReplace",
    "emoji",
    "toc",
    "export",
    "print",
    "theme",
  ],
  canUndo: false,
  canRedo: false,
  theme: "auto",
  mode: "edit",
  isFullscreen: false,
});

const emit = defineEmits<{
  (e: "undo"): void;
  (e: "redo"): void;
  (e: "insert", text: string): void;
  (e: "wrap", before: string, after: string): void;
  (e: "find-replace"): void;
  (e: "emoji"): void;
  (e: "toc"): void;
  (e: "export"): void;
  (e: "print"): void;
  (e: "update:theme", value: "light" | "dark" | "auto"): void;
  (e: "update:mode", value: "edit" | "preview" | "split"): void;
  (e: "fullscreen"): void;
}>();

const ns = useNamespace("yd-md-toolbar");

const classes = computed(() => [ns.b(), "yd-scrollbar--none"]);

function isVisible(name: string): boolean {
  return props.toolbars.includes(name);
}

// Cycle light -> dark -> auto, notify parent (which drives the global ConfigProvider)
function cycleTheme() {
  const themes: Array<"light" | "dark" | "auto"> = ["light", "dark", "auto"];
  const current = (props.theme as "light" | "dark" | "auto") ?? "auto";
  const idx = themes.indexOf(current);
  const next = themes[(idx + 1) % themes.length] ?? "auto";
  emit("update:theme", next);
}
</script>
