import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const cli = path.resolve(__dirname, '../dist/index.js');
const fixtures = path.resolve(__dirname, '../test-fixtures');
const roots: string[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

function makeRoot(prefix: string): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  roots.push(root);
  return root;
}

function runCli(args: string[], cwd: string) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd,
    env: {
      ...process.env,
      PANDOC_PATH: '',
    },
    encoding: 'utf-8',
  });
  return {
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
    body: result.stdout.trim() ? JSON.parse(result.stdout) : null,
  };
}

describe('molan convert standalone (without pandoc)', () => {
  it('converts pdf, xlsx, csv, json, and md fixtures to Markdown directly', () => {
    const outDir = makeRoot('molan-convert-builtin-');
    const samples = [
      { file: 'sample.pdf', expectedText: 'Molan PDF Sample' },
      { file: 'sample.xlsx', expectedText: '| documents | 12 | ready |' },
      { file: 'sample.csv', expectedText: '| 名称 | 类型 | 价格 |' },
      { file: 'sample.json', expectedText: '- **title**：测试JSON' },
      { file: 'sample.md', expectedText: '# 测试 Markdown' },
    ];

    for (const sample of samples) {
      const subOut = path.join(outDir, sample.file.replace('.', '_'));
      const res = runCli(['convert', path.join(fixtures, sample.file), '--to', 'md', '--out', subOut, '--json'], outDir);
      expect(res.status).toBe(0);
      expect(res.body.ok).toBe(true);
      expect(res.body.success).toBe(1);
      const outputPath = res.body.results[0].outputPath as string;
      expect(fs.existsSync(outputPath)).toBe(true);
      expect(fs.readFileSync(outputPath, 'utf-8')).toContain(sample.expectedText);
    }
  });

  it('normalizes --to markdown to md and rejects unsupported --to values with structured JSON', () => {
    const outDir = makeRoot('molan-convert-to-');
    const normalized = runCli(['convert', path.join(fixtures, 'sample.csv'), '--to', 'markdown', '--out', outDir, '--json'], outDir);
    expect(normalized.status).toBe(0);
    expect(normalized.body.ok).toBe(true);

    const invalid = runCli(['convert', path.join(fixtures, 'sample.csv'), '--to', 'html', '--out', outDir, '--json'], outDir);
    expect(invalid.status).toBe(1);
    expect(invalid.body).toEqual(expect.objectContaining({
      ok: false,
      errorCode: 'E_UNSUPPORTED_FORMAT',
    }));
  });

  it('excludes --out directory from recursive directory scan to avoid re-converting prior outputs', () => {
    const root = makeRoot('molan-convert-dir-');
    fs.copyFileSync(path.join(fixtures, 'sample.csv'), path.join(root, 'a.csv'));
    fs.copyFileSync(path.join(fixtures, 'sample.json'), path.join(root, 'b.json'));
    const outDir = path.join(root, 'out');

    const first = runCli(['convert', root, '--to', 'md', '--out', outDir, '--json'], root);
    expect(first.status).toBe(0);
    expect(first.body.total).toBe(2);
    expect(first.body.success).toBe(2);

    const second = runCli(['convert', root, '--to', 'md', '--out', outDir, '--json'], root);
    expect(second.status).toBe(0);
    expect(second.body.total).toBe(2);
    expect(second.body.success).toBe(2);
  });

  it('supports subdirectory and glob inputs when --out defaults to cwd (.)', () => {
    const root = makeRoot('molan-convert-default-out-');
    const docsDir = path.join(root, 'docs');
    fs.mkdirSync(docsDir, { recursive: true });
    fs.copyFileSync(path.join(fixtures, 'sample.csv'), path.join(docsDir, 'a.csv'));
    fs.copyFileSync(path.join(fixtures, 'sample.csv'), path.join(root, 'b.csv'));

    const fromSubdir = runCli(['convert', './docs', '--to', 'md', '--json'], root);
    expect(fromSubdir.status).toBe(0);
    expect(fromSubdir.body.total).toBe(1);
    expect(fromSubdir.body.success).toBe(1);
    expect(fs.existsSync(path.join(root, 'a.md'))).toBe(true);

    const fromGlob = runCli(['convert', '*.csv', '--to', 'md', '--json'], root);
    expect(fromGlob.status).toBe(0);
    expect(fromGlob.body.total).toBe(1);
    expect(fromGlob.body.success).toBe(1);
    expect(fs.existsSync(path.join(root, 'b.md'))).toBe(true);

    const nestedOut = path.join(docsDir, 'out');
    const fromRecursiveGlob1 = runCli(['convert', 'docs/**/*', '--to', 'md', '--out', nestedOut, '--json'], root);
    expect(fromRecursiveGlob1.status).toBe(0);
    expect(fromRecursiveGlob1.body.total).toBe(1);
    const fromRecursiveGlob2 = runCli(['convert', 'docs/**/*', '--to', 'md', '--out', nestedOut, '--json'], root);
    expect(fromRecursiveGlob2.status).toBe(0);
    expect(fromRecursiveGlob2.body.total).toBe(1);
  });
});
