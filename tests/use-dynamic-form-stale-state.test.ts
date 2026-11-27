import { describe, test, expect } from "vite-plus/test";
import { useDynamicForm } from "../src/components/form/useDynamicForm";

describe("useDynamicForm 的陈旧状态与重置基线", () => {
  test("字段转为 hidden 后旧错误被清掉，hasErrors 不再为真", async () => {
    const fields = [
      { name: "keyword", defaultValue: "", rules: [{ required: true, message: "kw required" }] },
      { name: "status", defaultValue: 1 },
    ];
    const api = useDynamicForm(fields);

    expect(await api.validate()).toBe(false);
    expect(api.errors.keyword).toEqual(["kw required"]);
    expect(api.hasErrors.value).toBe(true);

    fields[0].hidden = true;
    expect(await api.validate()).toBe(true);
    // 校验通过却仍报错，是这个缺陷唯一的可观测面
    expect(api.errors.keyword).toBeUndefined();
    expect(api.hasErrors.value).toBe(false);
  });

  test("validateField 对隐藏字段返回通过且不留下错误", async () => {
    const fields = [
      {
        name: "secret",
        defaultValue: "",
        hidden: true,
        rules: [{ required: true, message: "secret required" }],
      },
    ];
    const api = useDynamicForm(fields);

    expect(await api.validateField("secret")).toBe(true);
    expect(api.errors.secret).toBeUndefined();
    expect(api.hasErrors.value).toBe(false);
  });

  test("reset() 回到构造时的 initialValues，而不是字段默认值", async () => {
    const api = useDynamicForm(
      [
        { name: "keyword", defaultValue: "默认词" },
        { name: "status", defaultValue: 1 },
      ],
      { keyword: "初始覆盖", status: 9 },
    );

    expect(api.model.keyword).toBe("初始覆盖");
    api.setValue("keyword", "用户输入");
    api.setValue("status", 42);

    api.reset();

    expect(api.model.keyword).toBe("初始覆盖");
    expect(api.model.status).toBe(9);
  });

  test("reset() 在无 initialValues 时仍回到字段默认值（正对照）", () => {
    const api = useDynamicForm([{ name: "status", defaultValue: 1 }]);
    api.setValue("status", 9);
    api.reset();
    expect(api.model.status).toBe(1);
  });

  test("reset() 同时清除校验错误", async () => {
    const api = useDynamicForm([{ name: "keyword", rules: [{ required: true }] }]);
    expect(await api.validate()).toBe(false);
    expect(api.hasErrors.value).toBe(true);
    api.reset();
    expect(api.hasErrors.value).toBe(false);
  });
});
