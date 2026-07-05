import { describe, it, expect } from "vitest";
import { parseUTC, fmtDate, fmtDateTime } from "./date";

describe("parseUTC", () => {
  it("treats a naive timestamp as UTC", () => {
    // No timezone marker => should be read as UTC, not local.
    const d = parseUTC("2026-07-06T10:00:00");
    expect(d.getUTCHours()).toBe(10);
  });

  it("respects an explicit Z", () => {
    const d = parseUTC("2026-07-06T10:00:00Z");
    expect(d.getUTCHours()).toBe(10);
  });

  it("returns null for empty / invalid input", () => {
    expect(parseUTC("")).toBeNull();
    expect(parseUTC(null)).toBeNull();
    expect(parseUTC("not-a-date")).toBeNull();
  });
});

describe("fmtDate", () => {
  it("formats as dd/mm/yyyy", () => {
    expect(fmtDate("2026-07-06T10:00:00Z")).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
  });

  it("falls back for missing values", () => {
    expect(fmtDate(null)).toBe("—");
    expect(fmtDate("")).toBe("—");
  });
});

describe("fmtDateTime", () => {
  it("includes a HH:MM time", () => {
    expect(fmtDateTime("2026-07-06T10:00:00Z")).toMatch(
      /^\d{2}\/\d{2}\/\d{4}, \d{2}:\d{2}$/
    );
  });

  it("returns empty string for missing values", () => {
    expect(fmtDateTime(null)).toBe("");
  });
});
