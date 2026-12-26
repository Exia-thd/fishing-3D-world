// Trên Windows, vitest bị nạp hai lần (và mọi bài đều hỏng) nếu thư mục hiện tại viết ổ đĩa chữ thường, ví dụ e:\.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..').replace(/^[a-z]:/, d => d.toUpperCase());
const r = spawnSync(process.execPath, [path.join(root, 'node_modules/vitest/vitest.mjs'), 'run', '--dir', 'tests', '--exclude', '**/e2e/**', ...process.argv.slice(2)], { cwd: root, stdio: 'inherit' });
process.exit(r.status ?? 1);
