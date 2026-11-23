/**
 * 表单内控件不得隐式提交（第 38 轮）。
 *
 * HTML 规范：`<button>` 的 `type` 缺省值是 `submit`。本库的 `YdForm` 渲染真实
 * `<form>` 且带 `@submit.prevent`，因此任何放进 `YdForm` 的原生 `<button>`
 * 只要没写 `type`，点击就会**触发表单提交**（跑校验、调 submit 处理）。
 *
 * 实测（修复前）：`YdSwitch` 点击一次 → `submit` 计数 1；`YdTag` 的可关闭按钮
 * 同理。用户只是打开一个开关 / 关掉一个标签，表单就被提交了。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, ref } from "vue";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import YdForm from "../src/components/form/form/form.vue";
import YdFormItem from "../src/components/form/form-item/form-item.vue";
import YdSwitch from "../src/components/base/switch/switch.vue";
import YdTag from "../src/components/base/tag/tag.vue";
import YdRate from "../src/components/base/rate/rate.vue";
import YdPagination from "../src/components/navigation/pagination/pagination.vue";

const SRC = join(process.cwd(), "src");

/** 在 YdForm 的 form-item 里挂一个控件，返回 submit 计数与 wrapper */
async function mountInForm(child: () => ReturnType<typeof h>) {
  const submits = ref(0);
  const wrapper = mount(
    defineComponent({
      setup() {
        return () =>
          h(
            YdForm,
            { modelValue: {}, onSubmit: () => submits.value++ },
            {
              default: () => h(YdFormItem, { label: "field", prop: "a" }, { default: child }),
            },
          );
      },
    }),
    { attachTo: document.body },
  );
  await nextTick();
  return { wrapper, submits };
}

describe("表单内控件不得隐式提交（缺省 type=submit 陷阱）", () => {
  test("YdSwitch 点击只切换，不提交表单", async () => {
    const val = ref(false);
    const { wrapper, submits } = await mountInForm(() =>
      h(YdSwitch, {
        modelValue: val.value,
        "onUpdate:modelValue": (v: boolean) => (val.value = v),
      }),
    );

    const btn = wrapper.find('button[role="switch"]');
    expect(btn.exists(), "switch 应渲染原生 button").toBe(true);
    expect(btn.attributes("type"), "switch 必须显式写 type=button").toBe("button");

    await btn.trigger("click");
    await nextTick();

    expect(val.value, "开关应正常切换（防止修成不可用）").toBe(true);
    expect(submits.value, "点击 switch 不得提交表单").toBe(0);
    wrapper.unmount();
  });

  test("YdTag 关闭按钮不提交表单", async () => {
    const { wrapper, submits } = await mountInForm(() =>
      h(YdTag, { closable: true }, { default: () => "tag" }),
    );

    const btn = wrapper.find("button");
    expect(btn.exists(), "可关闭标签应渲染关闭按钮").toBe(true);
    expect(btn.attributes("type"), "关闭按钮必须显式写 type=button").toBe("button");

    await btn.trigger("click");
    await nextTick();

    expect(submits.value, "关闭标签不得提交表单").toBe(0);
    wrapper.unmount();
  });

  test("YdPagination 翻页按钮不提交表单", async () => {
    const page = ref(1);
    const { wrapper, submits } = await mountInForm(() =>
      h(YdPagination, {
        currentPage: page.value,
        pageSize: 10,
        total: 100,
        "onUpdate:currentPage": (v: number) => (page.value = v),
      }),
    );

    const buttons = wrapper.findAll("button");
    expect(buttons.length, "分页器应有按钮").toBeGreaterThan(0);
    for (const b of buttons) {
      expect(b.attributes("type"), `分页按钮「${b.text()}」必须显式 type=button`).toBe("button");
    }
    await buttons[buttons.length - 1]!.trigger("click");
    await nextTick();

    expect(submits.value, "翻页不得提交表单").toBe(0);
    wrapper.unmount();
  });

  test("YdRate 不依赖原生 button 的默认提交语义", async () => {
    const r = ref(0);
    const { wrapper, submits } = await mountInForm(() =>
      h(YdRate, { modelValue: r.value, "onUpdate:modelValue": (v: number) => (r.value = v) }),
    );
    const item = wrapper.find("[role='radio']");
    if (item.exists()) {
      await item.trigger("click");
      await nextTick();
    }
    expect(submits.value, "评分不得提交表单").toBe(0);
    wrapper.unmount();
  });
});

describe("源码守卫：库内不得有无 type 的原生 button", () => {
  test("src/**/*.vue 中每个 <button> 都显式声明 type", async () => {
    const { readdirSync } = await import("node:fs");
    const { relative } = await import("node:path");

    const walk = (dir: string, out: string[] = []): string[] => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, e.name);
        if (e.isDirectory()) walk(p, out);
        else if (e.name.endsWith(".vue")) out.push(p);
      }
      return out;
    };

    /**
     * ⚠️ 不能用 `/<button([^>]*)>/` 取属性：属性值里常有 `>`（`v-if="list.length > 0"`），
     * 正则会在那里截断，于是「本来有 type 的按钮」被判成「没有 type」——
     * 本轮修复脚本第一版就因此重复插入 type，制造了 4 个 Duplicate attribute 编译错误。
     * 必须跳过引号内的内容。
     */
    const tags = (text: string): { attrs: string; at: number }[] => {
      const out: { attrs: string; at: number }[] = [];
      for (const m of text.matchAll(/<button(?=[\s>])/g)) {
        let i = m.index! + 7;
        let quote: string | null = null;
        while (i < text.length) {
          const c = text[i]!;
          if (quote) {
            if (c === quote) quote = null;
          } else if (c === '"' || c === "'") quote = c;
          else if (c === ">") break;
          i++;
        }
        out.push({ attrs: text.slice(m.index! + 7, i), at: m.index! });
      }
      return out;
    };

    const offenders: string[] = [];
    const duplicated: string[] = [];
    for (const file of walk(SRC)) {
      const text = readFileSync(file, "utf8");
      const a = text.indexOf("<template>");
      const b = text.lastIndexOf("</template>");
      if (a < 0 || b <= a) continue;
      const body = text.slice(a, b);
      for (const t of tags(body)) {
        const line = body.slice(0, t.at).split("\n").length;
        const where = `${relative(process.cwd(), file)}:${line}`;
        const types = [...t.attrs.matchAll(/(^|\s)(:?)type\s*=/g)];
        if (types.length === 0) offenders.push(where);
        else if (types.length > 1) duplicated.push(`${where}（${types.length} 个 type）`);
      }
    }

    expect(
      offenders,
      '缺省 type 的 <button> 在 YdForm 内会触发表单提交；请显式写 type="button"',
    ).toEqual([]);
    expect(duplicated, "同一标签不得有多个 type 属性（Vue 编译报 Duplicate attribute）").toEqual(
      [],
    );
  });
});
