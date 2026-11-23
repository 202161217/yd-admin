export interface MarkLineConfig {
  value: number;
  label?: string;
  color?: string;
  position?: "start" | "end";
}

export interface MarkPointConfig {
  dataIndex: number;
  label?: string;
  color?: string;
}
