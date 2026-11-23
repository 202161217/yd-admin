/**
 * 统一日志工具
 * 提供可配置的日志输出，支持生产环境自动禁用
 */

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LoggerConfig {
  /** 日志前缀 */
  prefix: string;
  /** 最低日志级别 */
  level: LogLevel;
  /** 是否启用 */
  enabled: boolean;
}

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const defaultConfig: LoggerConfig = {
  prefix: "yd-admin",
  level: import.meta.env?.DEV ? "debug" : "warn",
  enabled: true,
};

let config = { ...defaultConfig };

/**
 * 配置日志工具
 */
export function configureLogger(overrides: Partial<LoggerConfig>): void {
  config = { ...config, ...overrides };
}

/**
 * 通用的日志输出函数（消除重复的级别检查）
 */
function logIfEnabled(level: LogLevel, prefix: string, ...args: unknown[]) {
  if (config.enabled && LEVEL_PRIORITY[level] >= LEVEL_PRIORITY[config.level]) {
    console[level](prefix, ...args);
  }
}

/**
 * 创建带模块前缀的日志函数
 */
function createLogger(module: string) {
  const fullPrefix = `[${config.prefix}:${module}]`;
  return {
    debug: (...args: unknown[]) => logIfEnabled("debug", fullPrefix, ...args),
    info: (...args: unknown[]) => logIfEnabled("info", fullPrefix, ...args),
    warn: (...args: unknown[]) => logIfEnabled("warn", fullPrefix, ...args),
    error: (...args: unknown[]) => logIfEnabled("error", fullPrefix, ...args),
  };
}

/** 预定义的模块日志器 */
export const logger = {
  router: createLogger("router"),
  storage: createLogger("storage"),
  locale: createLogger("locale"),
  watermark: createLogger("watermark"),
  /** 创建自定义模块日志器 */
  create: (module: string) => createLogger(module),
};

/** 重置为默认配置 */
export function resetLogger(): void {
  config = { ...defaultConfig };
}
