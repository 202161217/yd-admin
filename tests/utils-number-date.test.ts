import { describe, expect, test } from "vite-plus/test";
import { clamp } from "../src/utils/number";
import { formatDate, parseDate, isSameDay } from "../src/utils/date";

describe("clamp", () => {
  test("returns the value when inside the range", () => {
    expect(clamp(5, 0, 10)).toBe(5);
  });

  test("clamps to min when below", () => {
    expect(clamp(-3, 0, 10)).toBe(0);
  });

  test("clamps to max when above", () => {
    expect(clamp(99, 0, 10)).toBe(10);
  });

  test("boundary values pass through", () => {
    expect(clamp(0, 0, 10)).toBe(0);
    expect(clamp(10, 0, 10)).toBe(10);
  });
});

describe("formatDate", () => {
  test("zero-pads month and day", () => {
    expect(formatDate(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  test("formats a normal date", () => {
    expect(formatDate(new Date(2026, 9, 24))).toBe("2026-10-24");
  });
});

describe("parseDate", () => {
  test("returns null for empty string", () => {
    expect(parseDate("")).toBeNull();
  });

  test("returns null for invalid input", () => {
    expect(parseDate("not-a-date")).toBeNull();
  });

  test("parses a valid date string", () => {
    const d = parseDate("2026-10-24");
    expect(d).not.toBeNull();
    expect(d!.getFullYear()).toBe(2026);
    expect(d!.getMonth()).toBe(9);
    expect(d!.getDate()).toBe(24);
  });
});

describe("isSameDay", () => {
  test("same calendar day with different times is true", () => {
    expect(isSameDay(new Date(2026, 9, 24, 8, 0), new Date(2026, 9, 24, 23, 59))).toBe(true);
  });

  test("different days is false", () => {
    expect(isSameDay(new Date(2026, 9, 24), new Date(2026, 9, 25))).toBe(false);
  });

  test("same day number in different months is false", () => {
    expect(isSameDay(new Date(2026, 8, 24), new Date(2026, 9, 24))).toBe(false);
  });
});
