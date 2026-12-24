import { exists, mkdir, cp, rm } from "node:fs/promises";
import { join } from "node:path";
import pkg from "./package.json" with { type: "json" };

const DIST_DIR = "./dist";
const SRC_DIR = ".";

// Version embedding for OTA update check
const VERSION = pkg.version;
const BUILD_DATE = new Date().toISOString();
export const VERSION_DEFINES = [
  `--define=__BUILD_VERSION__="${VERSION}"`,
  `--define=__BUILD_DATE__="${BUILD_DATE}"`,
];

const ICON_PATH = "./EARSCOPE_Launcher_Icon.ico";

const TARGETS = [
  { name: "installer", entry: "./src/installer.ts" },
  { name: "launcher", entry: "./src/launcher.ts" },
  { name: "uninstaller", entry: "./src/uninstaller.ts" },
];

type Target = (typeof TARGETS)[number];

async function compile({ name, entry }: Target): Promise<void> {
  console.log(`Compiling ${name}.exe...`);
  const proc = Bun.spawn([
    "bun", "build", entry,
    "--compile", "--target=bun-windows-x64",
    ...VERSION_DEFINES,
    `--windows-icon=${ICON_PATH}`,
    "--outfile", join(DIST_DIR, `${name}.exe`),
  ], { stdout: "inherit", stderr: "inherit" });
  const exitCode = await proc.exited;
  if (exitCode !== 0) {
    throw new Error(`Compiling ${name}.exe failed with exit code ${exitCode}`);
  }
}

async function buildSingle(name: string): Promise<void> {
  const target = TARGETS.find((candidate) => candidate.name === name);
  if (!target) {
    throw new Error(`Unknown target "${name}". Available: ${TARGETS.map((t) => t.name).join(", ")}`);
  }
  await compile(target);
}

async function buildAll(): Promise<void> {
  console.log("Building EARSCOPE Installer...\n");

  await rm(DIST_DIR, { recursive: true, force: true });
  await mkdir(DIST_DIR, { recursive: true });

  for (const target of TARGETS) {
    await compile(target);
  }

  console.log("\nCopying assets...");

  const win32x64Dir = join(SRC_DIR, "win32-x64");
  if (await exists(win32x64Dir)) {
    await mkdir(join(DIST_DIR, "win32-x64"), { recursive: true });

    const binZip = join(win32x64Dir, "bin.zip");
    if (await exists(binZip)) {
      await cp(binZip, join(DIST_DIR, "win32-x64", "bin.zip"));
      console.log("  Copied bin.zip");
    }

    const electronZip = join(win32x64Dir, "ElectronViewer-win32-x64.zip");
    if (await exists(electronZip)) {
      await cp(electronZip, join(DIST_DIR, "win32-x64", "ElectronViewer-win32-x64.zip"));
      console.log("  Copied ElectronViewer-win32-x64.zip");
    }
  }

  const yncDir = join(SRC_DIR, "ync");
  if (await exists(yncDir)) {
    await cp(yncDir, join(DIST_DIR, "ync"), { recursive: true });
    console.log("  Copied ync/ (YNCneo installer)");
  } else {
    console.log("  ync/ not found, building without YNCneo");
  }

  const readmePath = join(SRC_DIR, "README.md");
  if (await exists(readmePath)) {
    await cp(readmePath, join(DIST_DIR, "README.md"));
    console.log("  Copied README.md");
  }

  console.log("\n===== Build completed =====");
  console.log(`Output directory: ${DIST_DIR}`);
  console.log("\nContents:");
  console.log("  - installer.exe");
  console.log("  - launcher.exe");
  console.log("  - uninstaller.exe");
  console.log("  - win32-x64/bin.zip");
  console.log("  - win32-x64/ElectronViewer-win32-x64.zip");
  if (await exists(join(DIST_DIR, "ync"))) {
    console.log("  - ync/ (YNCneo)");
  }
  if (await exists(join(DIST_DIR, "README.md"))) {
    console.log("  - README.md");
  }

  console.log("\nTo create distribution zip:");
  console.log("  cd dist && zip -r ../earscope-installer.zip .");
}

if (import.meta.main) {
  const targetName = process.argv[2];

  (targetName ? buildSingle(targetName) : buildAll()).catch((err) => {
    console.error("Build failed:", err);
    process.exit(1);
  });
}
