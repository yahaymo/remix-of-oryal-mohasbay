import { describe, expect, it } from "vitest";
import { isRecoveryRedirect } from "./recovery";

describe("password recovery permission", () => {
  it("accepts only a password recovery redirect, not an ordinary sign-in", () => {
    expect(isRecoveryRedirect("#type=recovery&access_token=example")).toBe(true);
    expect(isRecoveryRedirect("#type=signup")).toBe(false);
    expect(isRecoveryRedirect("")).toBe(false);
  });
});