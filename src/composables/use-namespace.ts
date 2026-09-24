/**
 * 创建命名空间，用于生成 BEM 风格的 class 名称
 * @param namespace - 命名空间前缀
 * @returns 命名空间工具对象
 */
export function useNamespace(namespace: string) {
  const b = (element = "") => {
    return element ? `${namespace}-${element}` : namespace;
  };

  const e = (element: string) => {
    return `${namespace}__${element}`;
  };

  const m = (modifier: string) => {
    return `${namespace}--${modifier}`;
  };

  const is = (state: string) => {
    return `is-${state}`;
  };

  const em = (element: string, modifier: string) => {
    return `${namespace}__${element}--${modifier}`;
  };

  const bem = (element?: string, modifier?: string) => {
    let className = b(element);
    if (modifier) {
      className += ` ${m(modifier)}`;
    }
    return className;
  };

  return {
    b,
    e,
    m,
    is,
    em,
    bem,
  };
}

export type NamespaceUtils = ReturnType<typeof useNamespace>;
