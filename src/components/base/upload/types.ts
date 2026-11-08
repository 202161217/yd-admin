/**
 * Upload 组件对外类型定义
 */

/**
 * 上传文件条目
 *
 * ⚠️ 安全提示: 客户端校验仅用于用户体验，服务端必须再次校验
 */
export interface UploadFile {
  /** 唯一标识，由 generateId("upload") 生成 */
  uid: string;
  /** 原始文件名 */
  name: string;
  /** 文件大小（字节） */
  size: number;
  /** 当前状态 */
  status: "uploading" | "success" | "error";
  /** 原始 File 对象（仅上传中可用于生成 Blob URL 等） */
  raw?: File;
  /** 上传成功后服务端返回的文件访问 URL */
  url?: string;
  /** 上传进度百分比（0–100）；undefined 表示未上报或不需要显示 */
  progress?: number;
  /** 服务端返回的错误信息 */
  errorMessage?: string;
}

/** customRequest 第二个参数：上传上下文 */
export interface CustomRequestContext {
  /**
   * 进度上报回调。
   * 上传实现（如 axios 的 onUploadProgress）应在拿到 loaded/total 时调用。
   *
   * @param percent 0–100 之间的百分比；当 total 缺失时可传 null/undefined 表示"活动态"
   */
  onProgress: (percent: number) => void;
}
