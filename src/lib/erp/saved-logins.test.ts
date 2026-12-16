import { describe, it, expect } from "vitest";
import { mergeLogin } from "./saved-logins";
describe("mergeLogin", () => {
  it("moves a returning user to the front without duplicates", () => {
    const r = mergeLogin([{ login: "a", name: "A" }, { login: "b", name: "B" }], { login: "b", name: "B" });
    expect(r.map((x) => x.login)).toEqual(["b", "a"]);
  });
  it("keeps at most 8 accounts", () => {
    const list = Array.from({ length: 8 }, (_, i) => ({ login: `u${i}`, name: "x" }));
    expect(mergeLogin(list, { login: "new", name: "n" })).toHaveLength(8);
  });
});
