import { readFileSync, writeFileSync } from 'node:fs';

// 上游 2.44.53 的直链依赖缺少 SRI，新版 pnpm 会拒绝安装。
// 仅为该发布包补全已核对的摘要。上游提供校验值后直接沿用。
// https://github.com/Delusions6515/shoutrrr-ts/releases/tag/v0.2.0
const tarball = 'https://github.com/Delusions6515/shoutrrr-ts/releases/download/v0.2.0/shoutrrr-ts-0.2.0.tgz';
const integrity = 'sha512-K/Cj26Dbg1epa163VfprhsP50aFmGTi71ocI9ch0uSZFdUr+P11bgLGdk88bX2w/w/nlwm8jZJ5dCugfYhqDUw==';
const lockfile = new URL('../sub-store/backend/pnpm-lock.yaml', import.meta.url);
const lock = readFileSync(lockfile, 'utf8');
const missing = `resolution: {tarball: ${tarball}}`;
if (lock.includes(missing)) {
    writeFileSync(lockfile, lock.replace(missing, `resolution: {integrity: ${integrity}, tarball: ${tarball}}`));
}
