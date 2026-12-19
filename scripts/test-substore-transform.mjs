import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SUB_STORE_PATH, subStoreTransformPlugin } from '../vite.substore-transform.js';

function transform(path, source) {
    const plugin = subStoreTransformPlugin();
    const context = { error(message) { throw new Error(message); } };
    return plugin.transform.call(context, source, `${SUB_STORE_PATH}/src/${path}`)?.code ?? source;
}

const parserPath = 'core/proxy-utils/parsers/peggy/example.js';
const grammar = [
    "import peggy from 'peggy';",
    'const grammars = String.raw`start = "ok" { return options.label; }`;',
    'export const label = "wrapped";',
    'export default () => peggy.generate(grammars).parse("ok", { label });',
].join('\n');

test('Peggy 预编译保留导出和解析选项，不替换注释和字符串', async () => {
    const code = transform(parserPath, grammar + '\n// peggy.generate(grammars)');
    const parser = await import('data:text/javascript,' + encodeURIComponent(code));
    assert.equal(parser.label, 'wrapped');
    assert.equal(parser.default(), 'wrapped');
    assert.ok(code.endsWith('// peggy.generate(grammars)'));
});

test('手写解析器原样保留', () => {
    const source = 'export default function getParser() { return { parse: String }; }';
    assert.equal(transform(parserPath, source), source);
});

test('不静默忽略新的 Peggy 编译参数或动态语法', () => {
    assert.throws(() => transform(parserPath, grammar.replace('generate(grammars)', 'generate(grammars, {})')), /解析选项/);
    assert.throws(() => transform(parserPath, grammar.replace('"ok"', '${rule}')), /动态语法/);
});

test('环境适配只覆盖顶层标志，不依赖上游平台列表和换行方式', () => {
    const file = 'vendor/open-api.js';
    const source = readFileSync(`${SUB_STORE_PATH}/src/${file}`, 'utf8');
    const code = transform(file, source.replace(/const isSurge = [^;]+;/, 'const isSurge =\n !isNewPlatform;'));
    assert.match(code, /const isSurge\s*=\s*true;/);
    assert.match(code, /const isNode\s*=\s*false;/);
    assert.throws(() => transform(file, source.replace('const isSurge', 'const renamed')), /环境声明/);
});

test('仅移除非 Node 环境中不会执行的内置模块加载器', () => {
    const path = 'runtime/example.js';
    for (const name of ['fs', 'stream/promises', 'node:worker_threads']) {
        const code = transform(path, `export default () => tryNodeBuiltin(() => require('${name}'));`);
        assert.equal(code, 'export default () => undefined;');
    }
    assert.throws(() => transform(path, "require('fs')"), /未适配/);
    assert.throws(() => transform(path, "tryNodeBuiltin(() => require('third-party'))"), /未适配/);
});

test('PEM 清理正则保留反斜杠', () => {
    assert.ok(transform('utils/rs.js', '').includes(String.raw`.replace(/\s+/g, '')`));
});
