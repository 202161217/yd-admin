import { expect, test } from "vite-plus/test";
import { cn, generateId } from "../src/utils";

test("cn merges class names", () => {
  expect(cn("foo", "bar", undefined, null, false)).toBe("foo bar");
  const condition = false;
  expect(cn("foo", condition && "bar")).toBe("foo");
});

test("generateId creates unique ids", () => {
  const id1 = generateId();
  const id2 = generateId();
  expect(id1).not.toBe(id2);
  expect(id1).toMatch(/^yd-/);
});

test("generateId with custom prefix", () => {
  const id = generateId("custom");
  expect(id).toMatch(/^custom-/);
});
