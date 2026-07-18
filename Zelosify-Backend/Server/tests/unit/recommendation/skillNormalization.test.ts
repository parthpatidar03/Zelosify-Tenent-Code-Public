/**
 * Skill Normalization Tool Unit Tests
 *
 * Tests skill normalization including lowercasing, trimming, deduplication,
 * synonym collapse, and empty-string removal.
 */

import { describe, it, expect } from "vitest";
import { skillNormalizationTool } from "@/services/recommendation/tools/skillNormalizationTool.js";

describe("Skill Normalization Tool", () => {
  it("deduplicates and normalizes basic skill variations", () => {
    const result = skillNormalizationTool(["ReactJS", "react", " React "]);
    expect(result).toEqual(["react"]);
  });

  it("lowercases all skills", () => {
    const result = skillNormalizationTool(["PYTHON", "JavaScript", "TypeScript"]);
    expect(result.every((s) => s === s.toLowerCase())).toBe(true);
  });

  it("trims whitespace from skills", () => {
    const result = skillNormalizationTool([
      "  Python  ",
      "JavaScript  ",
      "  TypeScript",
    ]);
    expect(result).toContain("python");
    expect(result).toContain("javascript");
    expect(result).toContain("typescript");
  });

  it("removes empty strings and whitespace-only entries", () => {
    const result = skillNormalizationTool(["Python", "", "  ", "JavaScript"]);
    expect(result).toEqual(["javascript", "python"]);
    expect(result.length).toBe(2);
  });

  it("collapses react synonyms to 'react'", () => {
    const result = skillNormalizationTool([
      "ReactJS",
      "React.js",
      "React JS",
      "react",
    ]);
    expect(result).toEqual(["react"]);
  });

  it("collapses node.js synonyms", () => {
    const result = skillNormalizationTool([
      "NodeJS",
      "Node.js",
      "Node JS",
      "node",
    ]);
    expect(result).toEqual(["node.js"]);
  });

  it("collapses 'js' synonym to 'javascript'", () => {
    const result = skillNormalizationTool(["JS", "javascript", "js"]);
    expect(result).toEqual(["javascript"]);
  });

  it("collapses postgres synonyms", () => {
    const result = skillNormalizationTool(["postgres", "PostgreSQL", "psql"]);
    expect(result).toEqual(["postgresql"]);
  });

  it("collapses k8s synonyms to 'kubernetes'", () => {
    const result = skillNormalizationTool(["k8s", "K8S", "kubernetes"]);
    expect(result).toEqual(["kubernetes"]);
  });

  it("returns empty array for empty input", () => {
    const result = skillNormalizationTool([]);
    expect(result).toEqual([]);
  });

  it("returns empty array for null or undefined input", () => {
    const result1 = skillNormalizationTool(null as any);
    expect(result1).toEqual([]);

    const result2 = skillNormalizationTool(undefined as any);
    expect(result2).toEqual([]);
  });

  it("skips non-string entries gracefully", () => {
    const result = skillNormalizationTool([
      "Python",
      123 as any,
      "JavaScript",
      null as any,
    ]);
    expect(result).toEqual(["javascript", "python"]);
  });

  it("returns sorted results for consistency", () => {
    const result1 = skillNormalizationTool(["Python", "JavaScript", "Rust"]);
    const result2 = skillNormalizationTool(["Rust", "Python", "JavaScript"]);
    expect(result1).toEqual(result2);
    // Verify it's sorted
    expect(result1).toEqual([...result1].sort());
  });

  it("handles complex mixed case and whitespace", () => {
    const result = skillNormalizationTool([
      "  PYTHON  ",
      "python",
      "Python",
      "  PYTHON",
    ]);
    expect(result).toEqual(["python"]);
  });

  it("preserves non-synonym skills as-is (lowercased)", () => {
    const result = skillNormalizationTool([
      "Rust",
      "Go",
      "Docker",
      "Kubernetes",
    ]);
    expect(result).toContain("docker");
    expect(result).toContain("go");
    expect(result).toContain("rust");
    expect(result).toContain("kubernetes"); // lowercase, but not collapsed with other k8s
  });
});
