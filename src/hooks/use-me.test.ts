import { describe, expect, it } from "vitest";
import { isBlocked } from "./use-me";

describe("per-user hidden pages", () => {
  it("hides a page the admin removed", () => expect(isBlocked(["/customers"], "/customers/")).toBe(true));
  it("never hides the home page", () => expect(isBlocked(["/dashboard"], "/dashboard")).toBe(false));
  it("keeps other pages", () => expect(isBlocked(["/customers"], "/sales/quick")).toBe(false));
});
