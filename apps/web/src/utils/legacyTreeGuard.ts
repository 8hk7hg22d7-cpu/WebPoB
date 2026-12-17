export const POE2_LEGACY_TREE_MIGRATION_CODE = 'POE2_LEGACY_TREE_VERSION';

/** Normalizes PoB treeVersion spellings such as `0.5` / `0_5` to the data key form. */
export function normalizeTreeVersionKey(raw: string): string {
  return raw.trim().replace(/\./g, '_');
}

/** User-facing migration notice, localized for every UI locale. */
export function legacyTreeMigrationMessage(treeVersion: string, locale?: string): string {
  const display = normalizeTreeVersionKey(treeVersion).replace(/_/g, '.');
  if (locale === 'en') {
    return `This build uses PoE 2 tree ${display}. The 1.0 passive tree changed, so this build must be migrated manually before it can be imported.`;
  }
  if (locale === 'zh-TW') {
    return `這個 BD 是 ${display} 的，1.0 天賦樹已變，需手動遷移`;
  }
  return `这个 BD 是 ${display} 的，1.0 天赋树已变，需手动迁移`;
}

/**
 * Raised when a Path of Building 2 build targets a pre-1.0 passive tree.
 * The 1.0 tree renumbered/moved nodes, so legacy allocations must never be
 * silently interpreted against the 1.0 tree — the user has to migrate first.
 */
export class PoE2LegacyTreeVersionError extends Error {
  readonly code = POE2_LEGACY_TREE_MIGRATION_CODE;
  readonly treeVersion: string;

  constructor(treeVersion: string) {
    super(legacyTreeMigrationMessage(treeVersion, 'zh-CN'));
    this.name = 'PoE2LegacyTreeVersionError';
    this.treeVersion = treeVersion;
  }
}

export interface TreeVersionedBuild {
  game?: string;
  tree?: { treeVersion?: string };
}

/** True when a PoE 2 build declares a tree version other than 1.0. */
export function isLegacyPoe2Build(build: TreeVersionedBuild | null | undefined): boolean {
  if (!build || build.game !== 'poe2') return false;
  const raw = build.tree?.treeVersion;
  if (typeof raw !== 'string') return false;
  const requested = normalizeTreeVersionKey(raw);
  return requested.length > 0 && requested !== '1_0';
}

/**
 * Import-boundary guard. Decides strictly by the declared `treeVersion`, never
 * by whether allocated node ids happen to exist in the 1.0 tree.
 */
export function assertSupportedBuildTreeVersion(
  build: TreeVersionedBuild | null | undefined,
): void {
  if (!isLegacyPoe2Build(build)) return;
  const requested = normalizeTreeVersionKey(build!.tree!.treeVersion!);
  throw new PoE2LegacyTreeVersionError(requested);
}
