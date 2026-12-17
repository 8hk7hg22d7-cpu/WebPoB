import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  assertSupportedBuildTreeVersion,
  isLegacyPoe2Build,
  legacyTreeMigrationMessage,
  POE2_LEGACY_TREE_MIGRATION_CODE,
  PoE2LegacyTreeVersionError,
} from './legacyTreeGuard';
import { formatRemoteImportError } from './importErrors';
import { importBuildInWorker } from '../workers/importPobWorkerClient';

const makePoe2Xml = (treeVersion: string, nodes = '54447,44871,30346'): string =>
  `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
  <Build level="90" className="Sorceress" ascendClassName="Stormweaver" mainSocketGroup="1" />
  <Tree activeSpec="1"><Spec title="Default" treeVersion="${treeVersion}" nodes="${nodes}" /></Tree>
</PathOfBuilding2>`;

describe('PoE 2 legacy treeVersion migration guard (app import boundary)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('rejects a treeVersion="0_5" build with the explicit migration notice', () => {
    let caught: unknown;
    try {
      assertSupportedBuildTreeVersion({ game: 'poe2', tree: { treeVersion: '0_5' } });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(PoE2LegacyTreeVersionError);
    expect((caught as Error).message).toBe('这个 BD 是 0.5 的，1.0 天赋树已变，需手动迁移');
    expect((caught as PoE2LegacyTreeVersionError).code).toBe(POE2_LEGACY_TREE_MIGRATION_CODE);
    expect((caught as PoE2LegacyTreeVersionError).treeVersion).toBe('0_5');
  });

  it('rejects normalized treeVersion="0.5" and older 0.x versions too', () => {
    expect(() =>
      assertSupportedBuildTreeVersion({ game: 'poe2', tree: { treeVersion: '0.5' } }),
    ).toThrowError('这个 BD 是 0.5 的，1.0 天赋树已变，需手动迁移');
    expect(() =>
      assertSupportedBuildTreeVersion({ game: 'poe2', tree: { treeVersion: '0_4' } }),
    ).toThrowError('这个 BD 是 0.4 的，1.0 天赋树已变，需手动迁移');
  });

  it('decides by treeVersion, not by node ids', () => {
    // 54447 / 44871 / 30346 all exist in the 1.0 tree, yet the build declares 0_5.
    const legacyXml = makePoe2Xml('0_5', '54447,44871,30346');
    expect(legacyXml).toContain('treeVersion="0_5"');
    expect(() =>
      assertSupportedBuildTreeVersion({
        game: 'poe2',
        tree: { treeVersion: '0_5' },
      }),
    ).toThrowError(PoE2LegacyTreeVersionError);
    expect(isLegacyPoe2Build({ game: 'poe2', tree: { treeVersion: '0_5' } })).toBe(true);
  });

  it('allows 1.0 PoE 2 builds, PoE 1 builds, and builds without a declared version', () => {
    expect(() =>
      assertSupportedBuildTreeVersion({ game: 'poe2', tree: { treeVersion: '1_0' } }),
    ).not.toThrow();
    expect(() =>
      assertSupportedBuildTreeVersion({ game: 'poe1', tree: { treeVersion: '3_25' } }),
    ).not.toThrow();
    expect(() => assertSupportedBuildTreeVersion({ game: 'poe2', tree: {} })).not.toThrow();
    expect(isLegacyPoe2Build({ game: 'poe2', tree: { treeVersion: '1_0' } })).toBe(false);
  });

  it('blocks a 0.5 PoB XML through the app import client (non-worker fallback) before it can reach the build store', async () => {
    vi.stubGlobal('Worker', undefined);
    await expect(importBuildInWorker(makePoe2Xml('0_5'))).rejects.toMatchObject({
      code: POE2_LEGACY_TREE_MIGRATION_CODE,
      message: '这个 BD 是 0.5 的，1.0 天赋树已变，需手动迁移',
    });
  });

  it('localizes the manual-migration notice for en and zh-TW UIs', () => {
    expect(legacyTreeMigrationMessage('0_5', 'en')).toContain('tree 0.5');
    expect(legacyTreeMigrationMessage('0_5', 'en')).toContain('migrated manually');
    expect(legacyTreeMigrationMessage('0_5', 'zh-TW')).toContain('需手動遷移');
    expect(legacyTreeMigrationMessage('0.5', 'zh-CN')).toBe(
      '这个 BD 是 0.5 的，1.0 天赋树已变，需手动迁移',
    );
  });

  it('formats worker-style legacy errors from their code and treeVersion, never raw Chinese in English UI', () => {
    const workerError = Object.assign(new Error('worker lost custom fields'), {
      code: POE2_LEGACY_TREE_MIGRATION_CODE,
      treeVersion: '0_4',
    });
    expect(formatRemoteImportError(workerError, 'en')).toContain('tree 0.4');
    expect(formatRemoteImportError(workerError, 'en')).toContain('migrated manually');
    expect(formatRemoteImportError(workerError, 'zh-TW')).toContain('0.4');
    expect(formatRemoteImportError(workerError, 'zh-TW')).toContain('需手動遷移');
  });
});
