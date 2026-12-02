import { describe, expect, it } from "vitest";
import {
  buildNormalizedCategoryVariants,
  normalizeCategoryDisplayName,
  normalizeCategoryKey,
  resolveCanonicalCategorySpec,
  resolveQueryCategorySlug,
} from "@/lib/category-normalization";

describe("Category Normalization & Deduplication Rules", () => {
  it("merges legacy display, audio, biometric, and misc aliases to canonical categories", () => {
    expect(resolveCanonicalCategorySpec("LCD")?.name).toBe("Monitors (LCD/LED)");
    expect(resolveCanonicalCategorySpec("led")?.name).toBe("Monitors (LCD/LED)");
    expect(resolveCanonicalCategorySpec("  Laptop ")?.name).toBe("Laptops");
    expect(resolveCanonicalCategorySpec("laptops")?.name).toBe("Laptops");
    expect(resolveCanonicalCategorySpec("keyboard")?.name).toBe("Keyboards");
    expect(resolveCanonicalCategorySpec("Headphone")?.name).toBe("Headsets");
    expect(resolveCanonicalCategorySpec("headset")?.name).toBe("Headsets");
    expect(resolveCanonicalCategorySpec("Face Biometric Machine")?.name).toBe("Biometric Machines");
    expect(resolveCanonicalCategorySpec("biometric machine")?.name).toBe("Biometric Machines");
    expect(resolveCanonicalCategorySpec("Other")?.name).toBe("Others");
  });

  it("standardizes singular category names to plural names", () => {
    expect(normalizeCategoryDisplayName("mouse")).toBe("Mice");
    expect(normalizeCategoryDisplayName("Display Cable")).toBe("Display Cables");
    expect(normalizeCategoryDisplayName("vga cable")).toBe("VGA Cables");
    expect(normalizeCategoryDisplayName("projector")).toBe("Projectors");
    expect(normalizeCategoryDisplayName("Access Point")).toBe("Access Points");
    expect(normalizeCategoryDisplayName("server")).toBe("Servers");
  });

  it("normalizes whitespace and casing consistently", () => {
    expect(normalizeCategoryKey("  Monitors   (LCD/LED) ")).toBe("monitors (lcd/led)");
  });

  it("generates singular/plural comparison variants for custom categories", () => {
    const webcamVariants = buildNormalizedCategoryVariants("Webcam");
    expect(webcamVariants).toContain("webcam");
    expect(webcamVariants).toContain("webcams");

    const batteryVariants = buildNormalizedCategoryVariants("Batteries");
    expect(batteryVariants).toContain("batteries");
    expect(batteryVariants).toContain("battery");
  });

  it("maps legacy query slugs to canonical slugs for deep-link compatibility", () => {
    expect(resolveQueryCategorySlug("lcd")).toBe("monitors");
    expect(resolveQueryCategorySlug("led")).toBe("monitors");
    expect(resolveQueryCategorySlug("laptop")).toBe("laptops");
    expect(resolveQueryCategorySlug("mouse")).toBe("mice");
  });
});
