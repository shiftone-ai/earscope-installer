import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { VERSION_DEFINES } from "../build.js";
import pkg from "../package.json" with { type: "json" };

const PROJECT_DIR = join(import.meta.dir, "..");

describe("build", () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), "earscope-build-"));
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  test("exits nonzero without reporting completion when the compiler fails", () => {
    const dirWithoutSources = tempDir;
    const result = Bun.spawnSync([process.execPath, "run", join(PROJECT_DIR, "build.ts")], { cwd: dirWithoutSources });

    expect(result.exitCode).not.toBe(0);
    expect(result.stdout.toString()).not.toContain("Build completed");
  });

  test("embeds the package version", async () => {
    const outfile = join(tempDir, "version.js");
    Bun.spawnSync([
      process.execPath, "build", join(PROJECT_DIR, "src/lib/version.ts"),
      ...VERSION_DEFINES,
      "--outfile", outfile,
    ]);

    const { VERSION } = await import(outfile);
    expect(VERSION).toBe(pkg.version);
  });
});
