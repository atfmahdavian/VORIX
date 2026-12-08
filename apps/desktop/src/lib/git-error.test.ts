import { describe, expect, it } from "vitest";
import { explainGitFailure } from "./git-error";

describe("explainGitFailure", () => {
  it("keeps plain git errors unchanged", () => {
    expect(explainGitFailure("fatal: not a git repository")).toBe(
      "fatal: not a git repository",
    );
  });

  it("explains a missing identity", () => {
    const message = explainGitFailure(
      "Author identity unknown\n\n*** Please tell me who you are.",
    );
    expect(message).toContain("Commit identity");
  });

  it("explains a missing upstream", () => {
    const message = explainGitFailure(
      "fatal: The current branch feature has no upstream branch.",
    );
    expect(message).toContain("Publish");
  });

  it("explains local changes blocking pull", () => {
    const message = explainGitFailure(
      "error: Your local changes to the following files would be overwritten by merge",
    );
    expect(message).toContain("Stash");
  });
});