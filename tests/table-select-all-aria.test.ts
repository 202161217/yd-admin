import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

const baseData = [
  { name: "Alice", age: 25 },
  { name: "Bob", age: 30 },
  { name: "Charlie", age: 35 },
];

describe("YdTable select-all accessible name", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("single-level non-virtual header names the select-all checkbox", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        checkboxColumn: true,
      },
    });
    await nextTick();
    const selectAll = wrapper.find(".yd-table__select-all-checkbox");
    expect(selectAll.exists()).toBe(true);
    expect(selectAll.attributes("aria-label")).toBeTruthy();
  });

  test("multi-level header names the select-all checkbox", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "group1",
            title: "Personal",
            children: [{ key: "name", title: "Name" }],
          },
        ],
        data: baseData,
        checkboxColumn: true,
      },
    });
    await nextTick();
    const selectAll = wrapper.find(".yd-table__select-all-checkbox");
    expect(selectAll.exists()).toBe(true);
    expect(selectAll.attributes("aria-label")).toBeTruthy();
  });

  test("virtual header keeps its existing accessible name", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        checkboxColumn: true,
        virtualScroll: true,
      },
    });
    await nextTick();
    const selectAll = wrapper.find(".yd-table__select-all-checkbox");
    expect(selectAll.exists()).toBe(true);
    expect(selectAll.attributes("aria-label")).toBeTruthy();
  });
});
