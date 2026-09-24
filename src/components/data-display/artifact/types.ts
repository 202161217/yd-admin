import type { ComponentSize } from "../../../types";

export type ArtifactType = "code" | "markdown" | "chart" | "html";

export interface ArtifactSeriesItem {
  name?: string;
  data?: number[] | Array<{ value: number; label?: string }>;
}

export interface ArtifactChartOption {
  chartType?: "line" | "bar" | "pie" | "donut";
  categories?: string[];
  series?: ArtifactSeriesItem[];
  data?: Array<{ label: string; value: number }>;
  height?: number;
}

export interface ArtifactItem {
  id: string;
  title: string;
  type: ArtifactType;
  /** 内容（code/markdown/html 为文本；随 AI 流式更新） */
  content: string;
  language?: string;
  filename?: string;
  chartOption?: ArtifactChartOption;
  /** 版本历史（Claude Canvas 版本滑杆对标） */
  versions?: string[];
}

export interface ArtifactProps {
  artifact: ArtifactItem;
  /** 是否可编辑（左编辑区） */
  editable?: boolean;
  /** 编辑/预览分屏 */
  split?: boolean;
  size?: ComponentSize;
}
