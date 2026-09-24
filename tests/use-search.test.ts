/**
 * use-search 测试 — 节点搜索匹配、上下循环与自动滚动。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { ref, nextTick } from "vue";
import { useSearch } from "../src/components/data-display/flow-chart/use-search";
import type { FlowNode } from "../src/components/data-display/flow-chart/types";

function makeHarness() {
  const nodes = ref<FlowNode[]>([
    { id: "a", label: "Alpha Node", type: "rect", x: 0, y: 0 },
    { id: "b", label: "Beta", type: "rect", x: 100, y: 0 },
    { id: "c", label: "alpha-2", type: "rect", x: 200, y: 0 },
  ]);
  const onScrollToNode = vi.fn();
  const onSelectNode = vi.fn();
  const api = useSearch(nodes, { onScrollToNode, onSelectNode });
  return { nodes, onScrollToNode, onSelectNode, api };
}

describe("useSearch", () => {
  test("clearing query resets matches", () => {
    const h = makeHarness();
    h.api.handleSearchQueryUpdate("alpha");
    expect(h.api.searchMatchIds.value).toHaveLength(2);
    h.api.handleSearchQueryUpdate("");
    expect(h.api.searchMatchIds.value).toEqual([]);
    expect(h.api.searchMatchIndex.value).toBe(-1);
  });

  test("matches labels case-insensitively and resets index", async () => {
    const h = makeHarness();
    h.api.handleSearchQueryUpdate("ALPHA");
    expect(h.api.searchMatchIds.value).toEqual(["a", "c"]);
    expect(h.api.searchMatchIndex.value).toBe(0);

    await nextTick();
    expect(h.onScrollToNode).toHaveBeenCalledWith(h.nodes.value[0]);
    expect(h.onSelectNode).toHaveBeenCalledWith("a");
  });

  test("no matches keeps index at -1 and does not scroll", async () => {
    const h = makeHarness();
    h.api.handleSearchQueryUpdate("zzz");
    expect(h.api.searchMatchIds.value).toEqual([]);
    expect(h.api.searchMatchIndex.value).toBe(-1);

    await nextTick();
    expect(h.onScrollToNode).not.toHaveBeenCalled();
  });

  test("next/prev cycle through matches and trigger callbacks", async () => {
    const h = makeHarness();
    h.api.handleSearchQueryUpdate("alpha");
    await nextTick();

    h.api.handleSearchNext();
    await nextTick();
    expect(h.api.searchMatchIndex.value).toBe(1);
    expect(h.onScrollToNode).toHaveBeenCalledWith(h.nodes.value[2]);

    h.api.handleSearchNext();
    await nextTick();
    expect(h.api.searchMatchIndex.value).toBe(0);

    h.api.handleSearchPrev();
    await nextTick();
    expect(h.api.searchMatchIndex.value).toBe(1);

    h.api.handleSearchPrev();
    await nextTick();
    expect(h.api.searchMatchIndex.value).toBe(0);
  });

  test("next/prev are no-ops without matches", async () => {
    const h = makeHarness();
    h.api.handleSearchQueryUpdate("zzz");
    h.api.handleSearchNext();
    h.api.handleSearchPrev();
    await nextTick();
    expect(h.onScrollToNode).not.toHaveBeenCalled();
    expect(h.api.searchMatchIndex.value).toBe(-1);
  });
});
