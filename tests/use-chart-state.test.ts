/**
 * use-chart-state 测试 — emphasis/select/blur 状态机。
 */
import { describe, test, expect } from "vite-plus/test";
import { ref } from "vue";
import { useChartState } from "../src/components/data-display/chart/composables/use-chart-state";

describe("useChartState", () => {
  test("defaults to normal state", () => {
    const api = useChartState();
    expect(api.getItemState(0)).toBe("normal");
    expect(api.isBlurred(0)).toBe(false);
    expect(api.getOpacity(0)).toBe(1);
    expect(api.getScale(0)).toBe(1);
  });

  test("hover emphasises the hovered item and blurs others", () => {
    const api = useChartState();
    api.handleHover(1);
    expect(api.getItemState(1)).toBe("emphasis");
    expect(api.getItemState(0)).toBe("blur");
    expect(api.getOpacity(0)).toBe(0.3);
    expect(api.getScale(1)).toBe(1.05);
  });

  test("click selects an item and blurs the rest", () => {
    const api = useChartState();
    api.handleClick(2);
    expect(api.getItemState(2)).toBe("selected");
    expect(api.getItemState(0)).toBe("blur");
    expect(api.getScale(2)).toBe(1.05);

    api.handleHover(0);
    expect(api.getItemState(0)).toBe("emphasis");
  });

  test("clicking the selected item deselects it", () => {
    const api = useChartState();
    api.handleClick(2);
    api.handleClick(2);
    expect(api.selectedIndex.value).toBeNull();
    expect(api.getItemState(2)).toBe("normal");
  });

  test("handleLeave clears hover but keeps selection", () => {
    const api = useChartState();
    api.handleHover(1);
    api.handleClick(0);
    api.handleLeave();
    expect(api.hoveredIndex.value).toBeNull();
    expect(api.getItemState(0)).toBe("selected");
  });

  test("reset clears hover and selection", () => {
    const api = useChartState();
    api.handleHover(1);
    api.handleClick(0);
    api.reset();
    expect(api.hoveredIndex.value).toBeNull();
    expect(api.selectedIndex.value).toBeNull();
    expect(api.getItemState(0)).toBe("normal");
  });

  test("highlightedIndex prop overrides hover and selection", () => {
    const highlighted = ref<number | undefined>(undefined);
    const api = useChartState({ highlightedIndex: highlighted });
    api.handleClick(0);

    highlighted.value = 3;
    expect(api.getItemState(3)).toBe("emphasis");
    expect(api.getItemState(0)).toBe("blur");

    highlighted.value = undefined;
    expect(api.getItemState(0)).toBe("selected");
  });
});
