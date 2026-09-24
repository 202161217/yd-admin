/**
 * logger 测试 — 级别门控、启用开关、自定义模块前缀与重置。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { configureLogger, logger, resetLogger } from "../src/utils/logger";

afterEach(() => {
  vi.restoreAllMocks();
  resetLogger();
});

describe("logger — level gating", () => {
  test("logs at or above the configured level only", () => {
    const debugSpy = vi.spyOn(console, "debug").mockImplementation(() => {});
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    configureLogger({ level: "info" });

    const log = logger.create("test");
    log.debug("skip me");
    log.info("show info");
    log.warn("show warn");

    expect(debugSpy).not.toHaveBeenCalled();
    expect(infoSpy).toHaveBeenCalledWith("[yd-admin:test]", "show info");
    expect(warnSpy).toHaveBeenCalled();
  });

  test("suppresses everything when disabled", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    configureLogger({ enabled: false });

    logger.router.warn("nope");
    logger.create("x").error("nope");

    expect(warnSpy).not.toHaveBeenCalled();
  });

  test("error always logs when level is error", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    configureLogger({ level: "error" });

    logger.storage.error("boom");
    logger.create("x").warn("quiet");

    expect(errorSpy).toHaveBeenCalledWith("[yd-admin:storage]", "boom");
  });

  test("prefixed loggers carry module name", () => {
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    configureLogger({ level: "debug" });

    logger.create("custom-module").info("hi");

    expect(infoSpy).toHaveBeenCalledWith("[yd-admin:custom-module]", "hi");
  });
});

describe("logger — reset", () => {
  test("resetLogger restores defaults", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    configureLogger({ level: "warn", prefix: "other", enabled: true });
    resetLogger();

    logger.locale.warn("after reset");

    expect(warnSpy).toHaveBeenCalledWith("[yd-admin:locale]", "after reset");
  });
});
