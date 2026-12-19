import { describe, expect, it } from "vitest";
import { signSessionToken, verifySessionToken } from "./auth";

describe("session token signing and verification", () => {
  const demoUser = {
    id: "user-alice",
    email: "alice@demo.com",
    name: "Alice Chen",
  };

  it("signs and verifies a valid session token", () => {
    const token = signSessionToken(demoUser, 3600);
    const verified = verifySessionToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.userId).toBe(demoUser.id);
    expect(verified?.email).toBe(demoUser.email);
    expect(verified?.name).toBe(demoUser.name);
  });

  it("rejects tampered tokens", () => {
    const token = signSessionToken(demoUser, 3600);
    const [payload, sig] = token.split(".");
    const tamperedSig =
      (sig[0] === "a" ? "b" : "a") + sig.slice(1);
    expect(verifySessionToken(`${payload}.${tamperedSig}`)).toBeNull();
    expect(verifySessionToken("invalid-token")).toBeNull();
  });

  it("rejects expired tokens", () => {
    const token = signSessionToken(demoUser, -10);
    expect(verifySessionToken(token)).toBeNull();
  });
});
