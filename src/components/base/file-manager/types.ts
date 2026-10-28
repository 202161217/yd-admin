export interface FileItem {
  id: string;
  name: string;
  type: "file" | "folder";
  /** 字节数（文件） */
  size?: number;
  /** 扩展名（文件），如 ts / png */
  ext?: string;
  children?: FileItem[];
}

export interface FileManagerProps {
  data: FileItem[];
  title?: string;
  /** 是否显示上传入口（默认关闭；开启后 emit "upload"） */
  uploadable?: boolean;
  /** 文件选择器的 accept（如 "image/*,.pdf"） */
  accept?: string;
}
