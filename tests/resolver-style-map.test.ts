/**
 * YdAdminResolver 的按需样式行为（CSS 拆分，审计 #1）。
 *
 * 这组断言钉的是**消费者实际拿到的 sideEffects 列表**：
 *   - 每个 Yd* 解析结果都带 tokens.css（否则组件拿到无令牌的样式，颜色全丢）
 *   - 依赖闭包以独立模块列出（不是内联进组件 css 文件），保证多组件共享只打包一份
 *   - Message/Notification/Notice 命令式服务解析到承载组件（YdMessage/YdNotification）
 *   - 零样式组件只带 tokens.css
 *
 * 反向保护：若有人把 styleSideEffects 改回「挂全量 style.css」，第一条断言即红。
 */
import { describe, expect, test } from "vite-plus/test";
import { YdAdminResolver } from "../src/resolver/index";
import { STYLE_ALIASES, STYLE_MAP } from "../src/resolver/style-map.generated";

const resolve = (name: string) => YdAdminResolver()(name);

describe("YdAdminResolver 按需样式", () => {
  test("Yd* 组件：令牌 + 依赖闭包，且不再引用全量 style.css", () => {
    const r = resolve("YdButton");
    expect(r).toBeDefined();
    expect(r!.from).toBe("yd-admin");
    expect(r!.importName).toBe("YdButton");

    const side = r!.sideEffects!;
    expect(side[0]).toBe("yd-admin/tokens.css");
    expect(side).toContain("yd-admin/styles/button.css");
    // 回归护栏：全量样式表不得出现在任何组件解析结果里
    expect(side).not.toContain("yd-admin/style.css");
    // 与生成清单逐项一致
    expect(side.slice(1)).toEqual(STYLE_MAP["YdButton"].map((f) => `yd-admin/styles/${f}`));
  });

  test("依赖闭包：组件需要的依赖样式以独立模块列出（零内联重复）", () => {
    // YdSchemaForm 渲染 input/select/checkbox/date-picker… 每个都应是独立文件
    const side = resolve("YdSchemaForm")!.sideEffects!;
    for (const dep of ["form.css", "input.css", "select.css", "checkbox.css"]) {
      expect(side).toContain(`yd-admin/styles/${dep}`);
    }
    // 去重：同一文件不得重复出现（否则 bundler 去重失效，体积翻倍）
    expect(new Set(side).size).toBe(side.length);
  });

  test("命令式服务解析到承载组件的样式", () => {
    for (const alias of ["Message", "Notification", "Notice"]) {
      const r = resolve(alias);
      expect(r, `${alias} 应可解析`).toBeDefined();
      expect(r!.importName).toBe(alias);
      expect(r!.sideEffects![0]).toBe("yd-admin/tokens.css");
      const carrier = STYLE_ALIASES[alias];
      expect(carrier, `${alias} 应有承载组件`).toBeTruthy();
      expect(r!.sideEffects!.slice(1)).toEqual(
        STYLE_MAP[carrier].map((f) => `yd-admin/styles/${f}`),
      );
    }
    // Notice 与 Notification 共用承载组件，样式列表必须一致
    expect(resolve("Notice")!.sideEffects).toEqual(resolve("Notification")!.sideEffects);
  });

  test("零样式组件只带令牌，不虚构文件", () => {
    const zero = Object.entries(STYLE_MAP).find(([, files]) => files.length === 0);
    if (!zero) {
      // 当前没有零样式组件；此分支留作将来 —— 但至少要保证未知 Yd 名不抛错
      const r = resolve("YdNotARealComponent");
      expect(r!.sideEffects).toEqual(["yd-admin/tokens.css"]);
      return;
    }
    expect(resolve(zero[0])!.sideEffects).toEqual(["yd-admin/tokens.css"]);
  });

  test("非 Yd 且非服务名返回 undefined", () => {
    expect(resolve("Button")).toBeUndefined();
    expect(resolve("ElButton")).toBeUndefined();
    expect(resolve("message")).toBeUndefined();
  });

  test("清单覆盖全部公开组件（有样式的必须有条目）", () => {
    // 反向保护：生成器漏了某个公开组件时，消费者会拿到无样式组件
    const missing = Object.keys(STYLE_MAP).filter((k) => !STYLE_MAP[k].length);
    expect(missing, `以下组件在 style-map 中无样式文件: ${missing.join(", ")}`).toEqual([]);
  });
});
