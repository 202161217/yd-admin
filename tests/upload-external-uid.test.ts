/**
 * 外部传入的 `fileList` 缺 `uid` / `uid` 重复时，增删定位必须仍然精确（第一百六十五轮）。
 *
 * `UploadFile.uid` 在类型上是必填，但运行时挡不住 JS 消费者与后端回填的数据 ——
 * `{ name, url, size }` 是最常见的服务端形态。此时 `localList` 里所有条目的 `uid`
 * 都是 `undefined`，而删除一律走 `findIndex(f => f.uid === uid)`：
 * **点任何一行的删除按钮都命中索引 0**。实测三条无 uid 记录，点第 2 项 → `a.txt` 消失，
 * `b` / `c` 留在原地。`v-for :key="file.uid"` 同时退化为重复键。
 *
 * 同值的重复 uid 是同一族的第二种形态：`findIndex` 只能定位第一个，后者永远删不掉。
 *
 * 判据落在「点第 N 行后消失的是哪一个名字」上，与 `ensureUids` 的具体写法解耦 ——
 * 组件可以选在写入侧补、也可以在 `handleRemove` 内按索引定位。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount, type VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
import YdUpload from "../src/components/base/upload/upload.vue";

let wrapper: VueWrapper | null = null;

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.replaceChildren();
});

function emittedNames(w: VueWrapper): string[] {
  const emitted = w.emitted("update:fileList") as unknown[][] | undefined;
  const last = emitted?.[emitted.length - 1]?.[0] as { name: string }[] | undefined;
  return last?.map((f) => f.name) ?? [];
}

function mountWith(fileList: unknown[]): VueWrapper {
  return mount(YdUpload, {
    // 故意用 `as never`：这里要复现的是**没有类型约束的运行时数据**
    props: { fileList: fileList as never },
    attachTo: document.body,
  });
}

async function clickRemove(index: number): Promise<void> {
  const btns = document.body.querySelectorAll(".yd-upload__file-remove");
  (btns[index] as HTMLElement).dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await nextTick();
  await nextTick();
}

describe("upload 外部 fileList 的 uid 边界", () => {
  test("缺 uid 时点第 2 项删除，删掉的必须是 b.txt", async () => {
    wrapper = mountWith([
      { name: "a.txt", size: 10, status: "success" },
      { name: "b.txt", size: 20, status: "success" },
      { name: "c.txt", size: 30, status: "success" },
    ]);
    await nextTick();
    expect(
      document.body.querySelectorAll(".yd-upload__file-remove").length,
      "三个条目都应渲染删除按钮",
    ).toBe(3);
    await clickRemove(1);
    expect(emittedNames(wrapper), "点第 2 项应删掉 b.txt").toEqual(["a.txt", "c.txt"]);
  });

  test("缺 uid 时点第 3 项删除，删掉的必须是 c.txt", async () => {
    wrapper = mountWith([
      { name: "a.txt", size: 10, status: "success" },
      { name: "b.txt", size: 20, status: "success" },
      { name: "c.txt", size: 30, status: "success" },
    ]);
    await nextTick();
    await clickRemove(2);
    expect(emittedNames(wrapper)).toEqual(["a.txt", "b.txt"]);
  });

  test("重复 uid 时第二项也能独立删除", async () => {
    wrapper = mountWith([
      { uid: "same", name: "a.txt", size: 10, status: "success" },
      { uid: "same", name: "b.txt", size: 20, status: "success" },
    ]);
    await nextTick();
    await clickRemove(1);
    expect(emittedNames(wrapper), "重复 uid 下删第 2 项应只留 a.txt").toEqual(["a.txt"]);
  });

  test("正向对照：正常 uid 时删第 2 项行为不变", async () => {
    wrapper = mountWith([
      { uid: "a", name: "a.txt", size: 10, status: "success" },
      { uid: "b", name: "b.txt", size: 20, status: "success" },
      { uid: "c", name: "c.txt", size: 30, status: "success" },
    ]);
    await nextTick();
    await clickRemove(1);
    expect(emittedNames(wrapper)).toEqual(["a.txt", "c.txt"]);
  });
});
