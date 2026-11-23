import { createApp, ref, type App, type ComponentPublicInstance } from "vue";
import YdLoadingBar from "../components/feedback/loading-bar/loading-bar.vue";
import type { ComponentSize } from "../types";

/** Component's exposed methods via defineExpose */
interface LoadingBarExposed {
  start: () => void;
  finish: () => void;
  setPercent: (value: number) => void;
  error: () => void;
  /** Override the bar size at runtime */
  setSize: (value: ComponentSize | undefined) => void;
  /** Override the bar color at runtime */
  setColor: (value: string | undefined) => void;
  getSize: () => ComponentSize;
  getColor: () => string;
}

/** What app.mount() actually returns (Vue 3.2.20+ returns exposeProxy) */
type MountedLoadingBar = LoadingBarExposed & ComponentPublicInstance;

let loadingBarApp: App<Element> | null = null;
let loadingBarInstance: MountedLoadingBar | null = null;
const mountingContainer = ref<HTMLElement | null>(null);

/**
 * 创建 LoadingBar 实例
 */
function createLoadingBarInstance(): MountedLoadingBar | null {
  if (loadingBarApp) return loadingBarInstance;

  // 创建挂载容器
  const container = document.createElement("div");
  container.id = "yd-loading-bar-container";
  document.body.appendChild(container);
  mountingContainer.value = container;

  // 创建应用实例
  loadingBarApp = createApp(YdLoadingBar);

  // Vue 3.2.20+ 返回 exposeProxy，包含 defineExpose 暴露的方法和公共实例属性
  loadingBarInstance = loadingBarApp.mount(container) as MountedLoadingBar;
  return loadingBarInstance;
}

/**
 * 销毁 LoadingBar 单例，移除 DOM 容器并卸载 Vue 应用
 * 用于应用卸载或不再需要 LoadingBar 时清理资源
 */
function dispose() {
  if (loadingBarApp) {
    loadingBarApp.unmount();
    loadingBarApp = null;
  }
  if (mountingContainer.value) {
    mountingContainer.value.remove();
    mountingContainer.value = null;
  }
  loadingBarInstance = null;
}

/**
 * LoadingBar 组合式函数
 * 提供全局加载进度条控制方法
 * @returns LoadingBar 控制函数
 */
export function useLoadingBar() {
  /**
   * 开始加载
   * @param options - 配置选项
   */
  const start = (options?: { size?: ComponentSize; color?: string }) => {
    const instance = createLoadingBarInstance();
    if (instance) {
      instance.start();
      if (options?.size) {
        instance.setSize(options.size);
      }
      if (options?.color) {
        instance.setColor(options.color);
      }
    }
  };

  /**
   * 完成加载
   */
  const finish = () => {
    if (loadingBarInstance) {
      loadingBarInstance.finish();
    }
  };

  /**
   * 设置进度百分比
   * @param percent - 进度百分比 (0-100)
   */
  const setPercent = (percent: number) => {
    if (loadingBarInstance) {
      loadingBarInstance.setPercent(percent);
    }
  };

  /**
   * 显示错误状态
   */
  const error = () => {
    if (loadingBarInstance) {
      loadingBarInstance.error();
    }
  };

  return {
    start,
    finish,
    setPercent,
    error,
    dispose,
  };
}

/**
 * LoadingBar 单例对象，方便不使用组合式函数的场景直接调用
 * 内部复用 useLoadingBar() 的逻辑，避免重复实现
 */
const { start, finish, setPercent, error } = useLoadingBar();
export const loadingBar = {
  start,
  finish,
  setPercent,
  error,
  dispose,
  /** 设置 loading bar 尺寸（立即生效） */
  set size(value: ComponentSize | undefined) {
    const instance = createLoadingBarInstance();
    if (instance) instance.setSize(value);
  },
  get size(): ComponentSize | undefined {
    return loadingBarInstance?.getSize();
  },
  /** 设置 loading bar 颜色（立即生效） */
  set color(value: string | undefined) {
    const instance = createLoadingBarInstance();
    if (instance) instance.setColor(value);
  },
  get color(): string | undefined {
    return loadingBarInstance?.getColor();
  },
};
