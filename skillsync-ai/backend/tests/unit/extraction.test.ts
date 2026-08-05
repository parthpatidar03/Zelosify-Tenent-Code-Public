import { describe, expect, it } from "vitest";
import { extractFromResume } from "../../src/modules/scoring/extraction.js";

describe("extractFromResume", () => {
  it("extracts known skills by alias, deduped by canonical name", () => {
    const result = extractFromResume(
      "Built REST APIs with Node.js and React. Also comfortable with react.js hooks and JS.",
    );
    expect(result.skills).toContain("Node.js");
    expect(result.skills).toContain("React");
    expect(result.skills).toContain("JavaScript");
    expect(result.skills).toContain("REST APIs");
    expect(result.skills.filter((s) => s === "React")).toHaveLength(1);
  });

  it("ignores skills that never appear in the text", () => {
    const result = extractFromResume("5 years of experience with Python and SQL.");
    expect(result.skills).not.toContain("React");
    expect(result.skills).not.toContain("Kubernetes");
  });

  it("extracts years of experience from '<n> years of experience'", () => {
    expect(extractFromResume("8+ years of experience in backend development.").experienceYears).toBe(8);
    expect(extractFromResume("3 years experience with AWS.").experienceYears).toBe(3);
  });

  it("returns null experience when no pattern matches", () => {
    expect(extractFromResume("Senior engineer skilled in Python.").experienceYears).toBeNull();
  });

  it("extracts a known location when present in the text", () => {
    expect(extractFromResume("Based in Austin, TX and open to relocation.").location).toBe("Austin, TX");
    expect(extractFromResume("Currently remote, previously NYC.").location).toBe("Remote");
  });

  it("returns null location when nothing recognizable is present", () => {
    expect(extractFromResume("Somewhere on planet Earth.").location).toBeNull();
  });
});
