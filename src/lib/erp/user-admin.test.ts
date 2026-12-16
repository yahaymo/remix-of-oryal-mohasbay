import { describe, expect, it } from "vitest";
import { roleRemovalBlock, userRemovalBlock } from "./user-admin";

describe("user administration rules", () => {
  it("admin cannot delete their own account", () => {
    expect(userRemovalBlock("a", "a", true, 3)).not.toBeNull();
  });
  it("the last administrator cannot be deleted", () => {
    expect(userRemovalBlock("a", "b", true, 1)).not.toBeNull();
    expect(userRemovalBlock("a", "b", true, 2)).toBeNull();
  });
  it("admin can delete any other employee", () => {
    expect(userRemovalBlock("a", "b", false, 1)).toBeNull();
  });
  it("admin cannot remove their own admin role", () => {
    expect(roleRemovalBlock("a", "a", "admin")).not.toBeNull();
    expect(roleRemovalBlock("a", "a", "sales")).toBeNull();
    expect(roleRemovalBlock("a", "b", "admin")).toBeNull();
  });
});
