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
}
