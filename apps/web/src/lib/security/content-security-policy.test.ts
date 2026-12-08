import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy } from "@/lib/security/content-security-policy";

describe("buildContentSecurityPolicy", () => {
  it("allows production scripts only with a nonce", () => {
    const policy = buildContentSecurityPolicy({
      nonce: "abc",
      isDev: false,
      apiImgOrigin: "https://talentgrowthos.com",
    });

    expect(policy).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(policy).not.toContain("script-src 'self' 'unsafe-inline'");
    expect(policy).not.toMatch(/script-src[^;]*unsafe-inline/);
    expect(policy).not.toMatch(/script-src[^;]*unsafe-eval/);
    expect(policy).toContain("img-src 'self' data: blob: https://talentgrowthos.com");
    expect(policy).toContain("upgrade-insecure-requests");
  });

  it("keeps unsafe-eval only while developing", () => {
    const policy = buildContentSecurityPolicy({
      nonce: "dev",
      isDev: true,
    });

    expect(policy).toContain("'unsafe-eval'");
    expect(policy).not.toContain("upgrade-insecure-requests");
  });
});
