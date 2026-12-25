import { describe, expect, it } from "vitest";
import {
  MAINTENANCE_PATH,
  isMaintenancePath,
  shouldRedirectToMaintenance,
} from "@/lib/maintenance";

describe("maintenance routing", () => {
  it("keeps the maintenance screen reachable", () => {
    expect(isMaintenancePath(MAINTENANCE_PATH)).toBe(true);
    expect(shouldRedirectToMaintenance(MAINTENANCE_PATH)).toBe(false);
  });

  it("sends every other page to maintenance as soon as it opens", () => {
    expect(shouldRedirectToMaintenance("/")).toBe(true);
    expect(shouldRedirectToMaintenance("/login")).toBe(true);
    expect(shouldRedirectToMaintenance("/dashboard")).toBe(true);
  });
});
