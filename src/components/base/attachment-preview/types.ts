import type { ComponentSize } from "../../../types";

/**
 * YdAttachmentPreview 属性
 */
export interface Props {
  /** 文件名称 */
  name?: string;
  /** 文件 URL */
  url?: string;
  /** 文件大小（字节） */
  fileSize?: number;
  /** 文件类型 MIME */
  type?: string;
  /** 原生 File 对象；提供时自动派生 name/url/type/fileSize */
  file?: File;
  /** 是否可删除 */
  removable?: boolean;
  /** 尺寸 */
  size?: ComponentSize;
  /**
   * 布局变体（R10）：
   * - `card` 默认：图标/缩略图 + 文件名 + 大小信息卡（适合消息附件）
   * - `chip` 紧凑：单行小胶囊（28px 缩略图 + 文件名 + 移除），对齐 YdPromptInput
   *   输入框上方的附件条排版，供其复用同一套附件视觉
   */
  variant?: "card" | "chip";
}
