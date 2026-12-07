import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runCli } from '../../src/cli.js';

const STORY = {
  id: 'DEMO-101',
  type: 'Story',
  epicId: 'DEMO-EPIC-001',
  title: 'Import and Analyze User Stories',
  description: 'A short description.',
  acceptanceCriteria: ['First criterion.', 'Second criterion.'],
  priority: 'High',
  dependencies: [],
  status: 'Proposed',
  metadata: { source: 'demo', labels: ['ingestion'] },
};

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'docsync-cli-'));
  await mkdir(path.join(dir, 'demo', 'jira'), { recursive: true });
  await writeFile(
    path.join(dir, 'demo', 'jira', 'stories.json'),
    JSON.stringify({ schemaVersion: 1, stories: [STORY] }),
    'utf8',
  );
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

async function run(args: string[], env: NodeJS.ProcessEnv = { STORY_SOURCE: 'demo' }) {
  const out: string[] = [];
  const err: string[] = [];
  const code = await runCli(args, {
    env,
    cwd: dir,
    confirm: async () => false,
    out: (line) => out.push(line),
    err: (line) => err.push(line),
  });
  return { code, out, err };
}

describe('stories show: default human-readable output (REQ-F-012 baseline)', () => {
  it('prints the story exactly as before the --json flag existed', async () => {
    const { code, out, err } = await run(['stories', 'show', 'DEMO-101']);
    expect(code).toBe(0);
    expect(err).toEqual([]);
    expect(out).toEqual([
      'DEMO-101 [Story] Import and Analyze User Stories',
      'Source: demo | Priority: High | Epic: DEMO-EPIC-001 | Status: Proposed',
      'Dependencies: none',
      '',
      'Description:',
      '  A short description.',
      '',
      'Acceptance criteria:',
      '  1. First criterion.',
      '  2. Second criterion.',
      '',
      'Metadata: {"source":"demo","labels":["ingestion"]}',
    ]);
  });
});

describe('stories show: --json argument validation (DR-S12-001)', () => {
  const USAGE_MESSAGE = '--json takes no value; put it after the story ID';

  it.each([
    [['stories', 'show', '--json', 'DEMO-101']],
    [['stories', 'show', 'DEMO-101', '--json', 'x']],
  ])('rejects a value after --json: %j', async (args) => {
    const { code, out, err } = await run(args);
    expect(code).toBe(2);
    expect(out).toEqual([]);
    expect(err.join('\n')).toContain(USAGE_MESSAGE);
  });

  it('still reports a missing ID for a bare --json with no value', async () => {
    const { code, out, err } = await run(['stories', 'show', '--json']);
    expect(code).toBe(2);
    expect(out).toEqual([]);
    expect(err.join('\n')).toContain('stories show requires a story ID.');
  });

  it('keeps the existing missing-ID message without the flag', async () => {
    const { code, err } = await run(['stories', 'show']);
    expect(code).toBe(2);
    expect(err.join('\n')).toContain('stories show requires a story ID.');
  });

  it('fails on a bad argv before touching the story source', async () => {
    const { code, err } = await run(['stories', 'show', '--json', 'DEMO-101'], {
      STORY_SOURCE: 'jira',
    });
    expect(code).toBe(2);
    expect(err.join('\n')).toContain(USAGE_MESSAGE);
    expect(err.join('\n')).not.toContain('Jira mode requires');
  });

  it('documents the flag in the usage text', async () => {
    const { err } = await run(['stories', 'show']);
    expect(err.join('\n')).toContain('stories list | show <ID> [--json]');
  });
});

describe('stories show --json output (REQ-F-010, 011, 014)', () => {
  it('prints the normalized story as exactly one valid JSON document', async () => {
    const { code, out, err } = await run(['stories', 'show', 'DEMO-101', '--json']);
    expect(code).toBe(0);
    expect(err).toEqual([]);
    expect(out).toHaveLength(1);
    const story = JSON.parse(out[0] as string);
    expect(story).toMatchObject({
      id: 'DEMO-101',
      title: 'Import and Analyze User Stories',
      description: 'A short description.',
      acceptanceCriteria: ['First criterion.', 'Second criterion.'],
      source: 'demo',
      metadata: { source: 'demo', labels: ['ingestion'] },
    });
  });

  it('pretty-prints with a 2-space indent', async () => {
    const { out } = await run(['stories', 'show', 'DEMO-101', '--json']);
    expect(out[0]).toContain('\n  "id": "DEMO-101"');
  });

  it('leaves the default output unchanged when the flag is absent', async () => {
    const { out } = await run(['stories', 'show', 'DEMO-101']);
    expect(out[0]).toBe('DEMO-101 [Story] Import and Analyze User Stories');
    expect(out.length).toBeGreaterThan(1);
  });
});

describe('stories show --json redaction (REQ-N-006, DR-S12-002)', () => {
  async function runWithSecretInStory(secret: string) {
    await writeFile(
      path.join(dir, 'demo', 'jira', 'stories.json'),
      JSON.stringify({ schemaVersion: 1, stories: [{ ...STORY, description: `leaked ${secret} end` }] }),
      'utf8',
    );
    return run(['stories', 'show', 'DEMO-101', '--json'], { STORY_SOURCE: 'demo', GITHUB_TOKEN: secret });
  }

  it.each([
    ['a quote', 'abc"def-secret'],
    ['a backslash', String.raw`abc\def-secret`],
    ['a newline', 'abc\ndef-secret'],
    ['a leading n', 'nabcd-secret'],
  ])('masks a secret containing %s and keeps the JSON valid', async (_label, secret) => {
    expect(secret.length).toBeGreaterThan(8);
    const { code, out } = await runWithSecretInStory(secret);
    expect(code).toBe(0);
    expect(out).toHaveLength(1);
    const story = JSON.parse(out[0] as string);
    expect(story.description).toBe('leaked [REDACTED] end');
    expect(out[0]).not.toContain(secret);
  });

  it('masks a secret in array items and in nested metadata, not only in description', async () => {
    const secret = 'sekret"value\\x-123';
    await writeFile(
      path.join(dir, 'demo', 'jira', 'stories.json'),
      JSON.stringify({
        schemaVersion: 1,
        stories: [
          {
            ...STORY,
            acceptanceCriteria: ['clean', `has ${secret} inside`],
            dependencies: [`dep-${secret}`],
            metadata: { labels: [`l-${secret}`], nested: { deep: secret, count: 3, flag: true, none: null } },
          },
        ],
      }),
      'utf8',
    );
    const { code, out } = await run(['stories', 'show', 'DEMO-101', '--json'], {
      STORY_SOURCE: 'demo',
      GITHUB_TOKEN: secret,
    });
    expect(code).toBe(0);
    const story = JSON.parse(out[0] as string);
    expect(story.acceptanceCriteria).toEqual(['clean', 'has [REDACTED] inside']);
    expect(story.dependencies).toEqual(['dep-[REDACTED]']);
    expect(story.metadata).toEqual({
      labels: ['l-[REDACTED]'],
      nested: { deep: '[REDACTED]', count: 3, flag: true, none: null },
    });
    expect(out[0]).not.toContain('sekret');
  });
});

describe('stories show --json errors (REQ-F-013)', () => {
  it('reports Not Found on stderr with exit 1 and empty stdout', async () => {
    const { code, out, err } = await run(['stories', 'show', 'DEMO-999', '--json']);
    expect(code).toBe(1);
    expect(out).toEqual([]);
    expect(err.join('\n')).toContain('Error [NOT_FOUND]');
  });

  it('reports an invalid ID with exit 1 and empty stdout', async () => {
    const { code, out, err } = await run(['stories', 'show', 'not an id', '--json']);
    expect(code).toBe(1);
    expect(out).toEqual([]);
    expect(err.join('\n')).toContain('Error [INVALID_ID]');
  });

  it('reports a configuration failure with exit 3 and empty stdout', async () => {
    const { code, out, err } = await run(['stories', 'show', 'DEMO-101', '--json'], { STORY_SOURCE: 'jira' });
    expect(code).toBe(3);
    expect(out).toEqual([]);
    expect(err.join('\n')).toContain('Error [CONFIG]');
  });

  it('gives the same exit codes as the default output', async () => {
    for (const [args, env] of [
      [['DEMO-999'], { STORY_SOURCE: 'demo' }],
      [['not an id'], { STORY_SOURCE: 'demo' }],
      [['DEMO-101'], { STORY_SOURCE: 'jira' }],
    ] as const) {
      const plain = await run(['stories', 'show', ...args], env);
      const json = await run(['stories', 'show', ...args, '--json'], env);
      expect(json.code).toBe(plain.code);
      expect(json.err).toEqual(plain.err);
    }
  });
});
