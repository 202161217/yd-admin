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
    : groups;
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

  /**
   * 导出 JSON 文件并广播同一份数据。
   *
   * ⚠️ 落盘内容必须与 `json-export` 载荷来自**同一次**序列化。原实现先
   * `serializeCurrent()`（含 viewport / groups）交给 emit，再调无参 `downloadJSON()`
   * 自行重序列化一遍 —— 文件名侧拿到的是 `groups: []` 且**整键缺失 viewport**，
   * 与消费者在事件里看到的数据不是同一份：保存下来的文件恢复不了视图，看起来像
   * 「导出丢数据」，而控制台零报错。
   */
  function handleJsonExport() {
    const data = serializeCurrent();
    jsonSerializer.downloadJSON(undefined, undefined, data);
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
