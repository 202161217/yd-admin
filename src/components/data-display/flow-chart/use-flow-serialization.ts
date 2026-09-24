/**
 * useFlowSerialization — YdFlowChart JSON 导入导出装配（自 flow-chart.vue 拆分，P3.6）
 *
 * 职责：把 useJsonSerializer 的序列化能力与画布 viewport / 分组状态组装成
 * 用户可触发的导出 / 导入动作。迁移逻辑由 jsonSerializer.deserialize 内部处理。
 */
import type { Ref, ComputedRef } from "vue";
import type { FlowData, FlowGroup } from "./types";
import type { useJsonSerializer } from "./use-json-serializer";

interface FlowSerializationDeps {
  jsonSerializer: ReturnType<typeof useJsonSerializer>;
  /** 当前视口状态（导出时随数据写入，导入时恢复） */
  viewport: { zoom: Ref<number>; panX: Ref<number>; panY: Ref<number> };
  groups: Ref<FlowGroup[]> | ComputedRef<FlowGroup[]> | FlowGroup[];
  setGroups: (groups: FlowGroup[]) => void;
  emit: {
    (e: "json-export", data: FlowData): void;
    (e: "json-import", data: FlowData): void;
  };
}

function resolveGroups(groups: FlowSerializationDeps["groups"]): FlowGroup[] {
  return typeof groups === "object" && groups !== null && "value" in groups
    ? (groups as Ref<FlowGroup[]>).value
    : (groups as FlowGroup[]);
}

export function useFlowSerialization(deps: FlowSerializationDeps) {
  const { jsonSerializer, viewport } = deps;

  /** 序列化当前画布（含视口与分组），供导出与 expose 的 serializeFlow 使用 */
  function serializeCurrent(): FlowData {
    return jsonSerializer.serialize({
      includeViewport: true,
      viewport: { zoom: viewport.zoom.value, panX: viewport.panX.value, panY: viewport.panY.value },
      groups: resolveGroups(deps.groups),
    });
  }

  function handleJsonExport() {
    const data = serializeCurrent();
    jsonSerializer.downloadJSON();
    deps.emit("json-export", data);
  }

  function handleJsonImport() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const result = await jsonSerializer.importFromFile(file);
      if (result.success && result.data) {
        deps.emit("json-import", result.data);
        if (result.data.groups) {
          deps.setGroups(result.data.groups);
        }
        if (result.data.viewport) {
          viewport.zoom.value = result.data.viewport.zoom;
          viewport.panX.value = result.data.viewport.panX;
          viewport.panY.value = result.data.viewport.panY;
        }
      }
    };
    input.click();
  }

  return { handleJsonExport, handleJsonImport, serializeCurrent };
}
