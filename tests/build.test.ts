import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import pkg from "../package.json" with { type: "json" };

const BUILD_SCRIPT = join(import.meta.dir, "..", "build.ts");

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
    const result = Bun.spawnSync([process.execPath, "run", BUILD_SCRIPT], { cwd: dirWithoutSources });

    expect(result.exitCode).not.toBe(0);
    expect(result.stdout.toString()).not.toContain("Build completed");
  });

  test("passes the package version, icon and target to the compiler", async () => {
    await writeFile(join(tempDir, "bun"), `#!/bin/sh\nprintf '%s\\n' "$@"\n`, { mode: 0o755 });

    const result = Bun.spawnSync([process.execPath, "run", BUILD_SCRIPT, "launcher"], {
      cwd: tempDir,
      env: { ...process.env, PATH: [tempDir, process.env.PATH].join(delimiter) },
    });

    expect(result.stdout.toString().split("\n")).toEqual(expect.arrayContaining([
      `--define=__BUILD_VERSION__="${pkg.version}"`,
      "--windows-icon=./EARSCOPE_Launcher_Icon.ico",
      "--target=bun-windows-x64",
    ]));
  });
});
