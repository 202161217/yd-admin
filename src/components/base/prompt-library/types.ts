/** 提示词模板中的一个变量（`{name}` 占位符） */
export interface PromptVariable {
  /** 变量名（对应模板里的 `{name}`） */
  name: string;
  /** 变量说明（展示给用户） */
  description?: string;
  /** 默认值；提供后选中模板时会被直接代入 */
  default?: string;
}

/** 提示词模板 */
export interface PromptTemplate {
  /** 唯一 id */
  id: string;
  /** 标题 */
  title: string;
  /** 描述 */
  description?: string;
  /** 分类（用于筛选；缺省归入「全部」） */
  category?: string;
  /** 模板正文，可含 `{var}` 占位符 */
  content: string;
  /** 模板变量清单 */
  variables?: PromptVariable[];
}
