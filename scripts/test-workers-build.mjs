import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { unstable_dev } from 'wrangler';

const readJson = file => JSON.parse(readFileSync(file, 'utf8'));
// 读取 Vite 写给 Wrangler 的部署配置，支持自定义 Worker 名称。
const redirect = '.wrangler/deploy/config.json';
const config = resolve(dirname(redirect), readJson(redirect).configPath);
const entry = resolve(dirname(config), readJson(config).main);
// Wrangler 就绪前还没有可调用 stop() 的实例，超时必须终止测试进程。
const startupTimer = setTimeout(() => {
    console.error('[FAIL] Wrangler 在 120 秒内未启动，终止 Worker 测试');
    process.exit(1);
}, 120_000);
const worker = await unstable_dev(entry, {
    config,
    bundle: false,
    local: true,
    logLevel: 'error',
    ip: '127.0.0.1',
    port: 0,
    persist: false,
    vars: { JWT_SECRET: crypto.randomUUID() },
    experimental: { disableExperimentalWarning: true, watch: false },
}).finally(() => clearTimeout(startupTimer));

try {
    const child = spawn(process.execPath, ['scripts/test-dashboard.js', `http://127.0.0.1:${worker.port}`], {
        stdio: 'inherit',
        timeout: 90_000,
        env: { ...process.env, EXPECTED_BACKEND_VERSION: readFileSync('sub-store/.substore-version', 'utf8').trim() },
    });
    const [code, signal] = await once(child, 'exit');
    if (code !== 0) throw new Error(`Worker API 测试失败：${signal ?? code}`);
} finally {
    await worker.stop();
}
