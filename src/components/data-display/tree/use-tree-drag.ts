/**
 * useTreeDrag — Drag-and-drop logic with auto-scroll for YdTree.
 */
import { ref, type Ref } from "vue";
import type { DropPosition, TreeNodeType } from "./tree-node";

export interface TreeDragOptions {
  virtualEnabled: () => boolean;
  onDragStart: (node: TreeNodeType) => void;
  onDragOver: (node: TreeNodeType) => void;
  onDragEnd: (node: TreeNodeType) => void;
  onDrop: (dragNode: TreeNodeType, dropNode: TreeNodeType, type: DropPosition) => void;
  scrollContainer: Ref<HTMLElement | undefined>;
}

const DRAG_SCROLL_ZONE = 50;
const DRAG_SCROLL_SPEED = 8;

export function useTreeDrag(options: TreeDragOptions) {
  const { virtualEnabled, onDragStart, onDragOver, onDragEnd, onDrop, scrollContainer } = options;

  const dragNode = ref<TreeNodeType | null>(null);
  const dragOverNode = ref<TreeNodeType | null>(null);

  let _dragAutoScrollRaf: number | null = null;

  function _startDragAutoScroll(clientY: number) {
    if (!scrollContainer.value || !virtualEnabled()) return;
    const container = scrollContainer.value;
    const rect = container.getBoundingClientRect();

    if (clientY < rect.top + DRAG_SCROLL_ZONE && container.scrollTop > 0) {
      container.scrollTop -= DRAG_SCROLL_SPEED;
      if (_dragAutoScrollRaf !== null) cancelAnimationFrame(_dragAutoScrollRaf);
      _dragAutoScrollRaf = requestAnimationFrame(() => _startDragAutoScroll(clientY));
    } else if (clientY > rect.bottom - DRAG_SCROLL_ZONE) {
      container.scrollTop += DRAG_SCROLL_SPEED;
      if (_dragAutoScrollRaf !== null) cancelAnimationFrame(_dragAutoScrollRaf);
      _dragAutoScrollRaf = requestAnimationFrame(() => _startDragAutoScroll(clientY));
    } else {
      _stopDragAutoScroll();
    }
  }

  function _stopDragAutoScroll() {
    if (_dragAutoScrollRaf !== null) {
      cancelAnimationFrame(_dragAutoScrollRaf);
      _dragAutoScrollRaf = null;
    }
  }

  function handleContainerDragOver(e: DragEvent) {
    if (dragNode.value) _startDragAutoScroll(e.clientY);
  }

  function handleDragStart(node: TreeNodeType) {
    dragNode.value = node;
    onDragStart(node);
  }

  function handleDragOver(node: TreeNodeType) {
    dragOverNode.value = node;
    onDragOver(node);
  }

  function handleDragEnd() {
    if (dragNode.value) onDragEnd(dragNode.value);
    dragNode.value = null;
    dragOverNode.value = null;
    _stopDragAutoScroll();
  }

  function handleDrop(targetNode: TreeNodeType, position: DropPosition = "inner") {
    if (dragNode.value && dragNode.value.key !== targetNode.key) {
      onDrop(dragNode.value, targetNode, position);
    }
    dragNode.value = null;
    dragOverNode.value = null;
  }

  function cleanup() {
    _stopDragAutoScroll();
  }

  return {
    dragNode,
    dragOverNode,
    handleContainerDragOver,
    handleDragStart,
    handleDragOver,
    handleDragEnd,
    handleDrop,
    cleanup,
  };
}
