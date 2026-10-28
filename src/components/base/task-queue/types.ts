/** Agent 任务队列中的一项 */
export interface TaskQueueItem {
  /** 唯一 id */
  id: string;
  /** 任务标题 */
  title: string;
  /** 任务描述 */
  description?: string;
  /** 队列状态：queued 排队中 / running 执行中 / done 已完成 / failed 失败 / cancelled 已取消 */
  status?: TaskQueueStatus;
  /** 进度 0~100（可选；running 时展示） */
  progress?: number;
  /** 失败原因 */
  error?: string;
}

export type TaskQueueStatus = "queued" | "running" | "done" | "failed" | "cancelled";
