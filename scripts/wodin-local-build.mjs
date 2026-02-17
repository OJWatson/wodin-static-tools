import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import net from "node:net";
import path from "node:path";

function run(cmd, args, options = {}) {
  const result = spawnSync(cmd, args, {
    stdio: "inherit",
    ...options,
  });

  if (result.status !== 0) {
    const rendered = [cmd, ...args].join(" ");
    throw new Error(`Command failed (${result.status}): ${rendered}`);
  }
}

function ensureWodinRepo({ wodinDir, ref, repo }) {
  if (!existsSync(path.join(wodinDir, ".git"))) {
    run("git", ["clone", "--depth", "1", "--branch", ref, repo, wodinDir]);
    return;
  }

  run("git", ["fetch", "--all", "--prune"], { cwd: wodinDir });
  run("git", ["checkout", ref], { cwd: wodinDir });
  run("git", ["pull", "--ff-only"], { cwd: wodinDir });
}

function ensureNodeModules({ prefix }) {
  if (existsSync(path.join(prefix, "node_modules"))) {
    return;
  }

  run("npm", ["ci", "--prefix", prefix]);
}

function canConnectToPort({ host, port, timeoutMs }) {
  return new Promise((resolve) => {
    const socket = new net.Socket();

    const done = (ok) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(ok);
    };

    socket.setTimeout(timeoutMs);
    socket.once("error", () => done(false));
    socket.once("timeout", () => done(false));
    socket.connect(port, host, () => done(true));
  });
}

async function waitForPort({ host, port, timeoutMs }) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const ok = await canConnectToPort({ host, port, timeoutMs: 500 });
    if (ok) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Timed out waiting for ${host}:${port} to become available`);
}

async function ensureDependenciesRunning({ wodinDir, shouldRun }) {
  if (!shouldRun) {
    return;
  }

  const alreadyUp = await canConnectToPort({ host: "127.0.0.1", port: 8001, timeoutMs: 300 });
  if (alreadyUp) {
    return;
  }

  const dockerProbe = spawnSync("docker", ["--version"], { stdio: "ignore" });
  if (dockerProbe.status !== 0) {
    throw new Error(
      "Wodin dependencies are not running (needs localhost:8001) and Docker was not found. Install Docker or run with WODIN_RUN_DEPENDENCIES=0.",
    );
  }

  run("bash", ["./scripts/run-dependencies.sh"], { cwd: wodinDir });
  await waitForPort({ host: "127.0.0.1", port: 8001, timeoutMs: 60_000 });
}

const configRepoRoot = process.cwd();
const wodinDir = path.join(configRepoRoot, "wodin-builder");

const repo = process.env.WODIN_REPO ?? "https://github.com/mrc-ide/wodin.git";
const ref = process.env.WODIN_REF ?? "mrc-6875";
const runDependencies = process.env.WODIN_RUN_DEPENDENCIES !== "0";

ensureWodinRepo({ wodinDir, ref, repo });

await ensureDependenciesRunning({ wodinDir, shouldRun: runDependencies });

ensureNodeModules({ prefix: path.join(wodinDir, "app/static") });
ensureNodeModules({ prefix: path.join(wodinDir, "app/server") });

run("npm", ["run", "static-build", "--prefix", path.join(wodinDir, "app/static")]);

run(
  "npm",
  [
    "run",
    "build-static-site-for-action",
    "--prefix",
    path.join(wodinDir, "app/server"),
    "--",
    configRepoRoot,
    path.join(wodinDir, "app/server/public"),
  ],
  { cwd: configRepoRoot },
);

run("bash", ["./scripts/copy-static-files.sh", configRepoRoot], { cwd: wodinDir });
