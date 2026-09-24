/**
 * useNoticeFactory — 消除 Notice / Message API 包装重复
 *
 * 工厂函数生成统一的 { info, success, warning, error, config, destroy } API 对象，
 * 将 creator 函数的具体实现与 API 展示层分离。
 *
 * @example
 *   const Message = createNoticeFactory(createMessage, normalizeMessage, globalConfig, destroyAll);
 *   const Notice  = createNoticeFactory(createNotification, normalizeNotice, globalConfig, destroyAll);
 */

export interface NoticeFactoryConfig extends Record<string, unknown> {
  top?: number;
  duration?: number;
}

/**
 * 创建统一的 Notice/Message 风格 API
 * @param createFn    (type, options) => { id }  — 实际创建实例的函数
 * @param normalize   string | TOptions → TOptions  — 统一字符串/对象入参
 * @param config      全局配置引用（会被 Object.assign 修改）
 * @param destroyAll  销毁所有实例的回调
 */
export function createNoticeFactory<
  TOptions extends Record<string, unknown>,
  TConfig extends Record<string, unknown> = NoticeFactoryConfig,
>(
  createFn: (type: string, options: TOptions) => { id: string },
  normalize: (raw: string | TOptions) => TOptions,
  config: TConfig,
  destroyAll: () => void,
) {
  return {
    info: (options: string | TOptions) => createFn("info", normalize(options)),
    success: (options: string | TOptions) => createFn("success", normalize(options)),
    warning: (options: string | TOptions) => createFn("warning", normalize(options)),
    error: (options: string | TOptions) => createFn("error", normalize(options)),
    config: (cfg: Partial<TConfig>) => {
      Object.assign(config, cfg);
    },
    destroy: destroyAll,
  };
}
