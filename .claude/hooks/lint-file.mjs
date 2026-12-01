// PostToolUse hook: lint the file Claude just wrote or edited.
// Exit 2 hands eslint's report back to Claude so it fixes the file.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const linted = /\.(?:[cm]?[jt]sx?)$/;

let input = "";
for await (const chunk of process.stdin) input += chunk;

const payload = JSON.parse(input || "{}");
const file = payload.tool_response?.filePath ?? payload.tool_input?.file_path;
const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();

if (!file || !linted.test(file)) process.exit(0);

const relative = path.relative(root, path.resolve(root, file));
if (relative.startsWith("..") || path.isAbsolute(relative)) process.exit(0);

const require = createRequire(path.join(root, "package.json"));
const eslint = path.join(path.dirname(require.resolve("eslint/package.json")), "bin", "eslint.js");

// --max-warnings 0: the project treats a warning as a failure.
const result = spawnSync(process.execPath, [eslint, "--max-warnings", "0", relative], {
  cwd: root,
  encoding: "utf8",
});

if (result.status === 0) process.exit(0);

process.stderr.write(`eslint failed on ${relative}:\n${result.stdout}${result.stderr}`);
process.exit(2);
