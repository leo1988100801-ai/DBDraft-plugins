// Regenerates skills.json and plugins.json from skills/<name>/ and plugins/<name>/.
// DBDraft verifies every downloaded file against the size and SHA-256 recorded
// here, so rerun this after any change and commit the result.
// Usage: node scripts/build-index.mjs [--check]
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { checkPackage, MANIFEST } = require('./plugin-rules.cjs');

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const checkOnly = process.argv.includes('--check');

const listDirs = (dir) =>
    fs.existsSync(dir)
        ? fs
              .readdirSync(dir, { withFileTypes: true })
              .filter((e) => e.isDirectory())
              .map((e) => e.name)
              .sort()
        : [];

const listFiles = (dir, skip = []) =>
    fs
        .readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((e) => e.isFile() && !skip.includes(e.name))
        .map((e) =>
            path
                .relative(dir, path.join(e.parentPath ?? e.path, e.name))
                .replaceAll('\\', '/')
        )
        .sort()
        .map((rel) => ({ path: rel, data: fs.readFileSync(path.join(dir, rel)) }));

const pinned = (files) =>
    files.map((f) => ({
        path: f.path,
        size: f.data.length,
        sha256: createHash('sha256').update(f.data).digest('hex'),
    }));

const frontmatter = (text) => {
    const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
    if (!match) throw new Error('missing frontmatter');
    const meta = {};
    for (const line of match[1].split(/\r?\n/)) {
        const m = /^([\w-]+)\s*:\s*(.*)$/.exec(line);
        if (!m) continue;
        const value = m[2].trim();
        meta[m[1]] = /^\[.*\]$/.test(value)
            ? value
                  .slice(1, -1)
                  .split(',')
                  .map((v) => v.trim())
                  .filter(Boolean)
            : value;
    }
    return meta;
};

const skills = listDirs(path.join(root, 'skills')).map((name) => {
    const dir = path.join(root, 'skills', name);
    const meta = frontmatter(fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8'));
    if (meta.name !== name) {
        throw new Error(`skills/${name}: frontmatter name is ${meta.name}`);
    }
    const extra = JSON.parse(fs.readFileSync(path.join(dir, 'market.json'), 'utf8'));
    return {
        name,
        title: extra.title ?? name,
        description: meta.description,
        databases: Array.isArray(meta.databases) ? meta.databases : null,
        version: extra.version ?? '1.0.0',
        author: extra.author ?? '',
        tags: extra.tags ?? [],
        files: pinned(listFiles(dir, ['market.json'])),
    };
});

let failed = false;
const plugins = listDirs(path.join(root, 'plugins')).flatMap((name) => {
    const files = listFiles(path.join(root, 'plugins', name));
    const { manifest, problems } = checkPackage(files);
    if (manifest && manifest.name !== name) {
        problems.push(`目录名 ${name} 与 ${MANIFEST} 里的 name ${manifest.name} 不一致`);
    }
    if (problems.length) {
        failed = true;
        console.error(`plugins/${name} 未通过检查：\n${problems.map((p) => `  - ${p}`).join('\n')}`);
        return [];
    }
    return [
        {
            name,
            title: manifest.title,
            description: manifest.description,
            databases: manifest.databases,
            version: manifest.version,
            author: manifest.author,
            homepage: manifest.homepage || undefined,
            tags: manifest.tags,
            tools: manifest.tools,
            files: pinned(files),
        },
    ];
});
if (failed) process.exit(1);

const write = (file, value) => {
    const next = `${JSON.stringify(value, null, 2)}\n`;
    const target = path.join(root, file);
    if (checkOnly) {
        const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
        if (current !== next) {
            console.error(`${file} 不是最新的，请运行 node scripts/build-index.mjs`);
            process.exitCode = 1;
        }
        return;
    }
    fs.writeFileSync(target, next);
};

write('skills.json', {
    format: 1,
    title: 'DBDraft 官方源',
    description: 'DBDraft 整理的数据库设计规范，只包含文本，安装前可以预览。',
    skills,
});
write('plugins.json', {
    format: 1,
    title: 'DBDraft 官方插件',
    description: 'DBDraft 审核过的数据库设计插件。插件只提供工具，不能联网、读写文件或执行命令。',
    plugins,
});
console.log(`skills.json：${skills.length} 个 Skill；plugins.json：${plugins.length} 个插件`);
