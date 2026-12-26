import { describe, expect, it } from 'vitest';

import {
	DATA_PATH_SELECTOR,
	FILE_EXPLORER_SELECTOR,
	explorerPathFromTarget,
	formatNotice,
	pruneDescendantPaths,
	resolveTargetVaultPaths,
	toSystemPaths,
	uniqueOrdered,
	vaultPathsFromNodes,
	vaultPathsFromSelectedItems,
	type ClosestElement,
	type PathAttrNode,
} from './resolver';

function attrNode(path: string | null): PathAttrNode {
	return {
		getAttribute: (name: string): string | null =>
			name === 'data-path' ? path : null,
	};
}

function clickTarget(options: {
	inExplorer: boolean;
	itemPath: string | null;
}): ClosestElement {
	const itemNode: ClosestElement | null =
		options.itemPath !== null
			? {
					getAttribute: (name: string): string | null =>
						name === 'data-path' ? options.itemPath : null,
					closest: () => null,
				}
			: null;
	const explorerNode: ClosestElement | null = options.inExplorer
		? { getAttribute: () => null, closest: () => null }
		: null;
	return {
		getAttribute: () => null,
		closest: (selector: string): ClosestElement | null => {
			if (selector === FILE_EXPLORER_SELECTOR) {
				return explorerNode;
			}
			if (selector === DATA_PATH_SELECTOR) {
				return itemNode;
			}
			return null;
		},
	};
}

describe('uniqueOrdered', () => {
	it('removes empty strings and duplicates while preserving order', () => {
		expect(uniqueOrdered(['a', '', 'b', 'a', 'c'])).toEqual(['a', 'b', 'c']);
	});
});

describe('pruneDescendantPaths', () => {
	it('drops children when their parent folder is also selected', () => {
		expect(
			pruneDescendantPaths([
				'projects/alpha',
				'projects/alpha/a.md',
				'projects/alpha/sub/b.md',
				'roadmap.md',
			]),
		).toEqual(['projects/alpha', 'roadmap.md']);
	});

	it('handles reverse order and keeps sibling folders sharing a name prefix', () => {
		expect(
			pruneDescendantPaths([
				'roadmap.md',
				'projects/alpha/sub/b.md',
				'projects/alpha-2/doc.md',
				'projects/alpha',
			]),
		).toEqual(['roadmap.md', 'projects/alpha-2/doc.md', 'projects/alpha']);
	});
});

describe('vaultPathsFromNodes & vaultPathsFromSelectedItems', () => {
	it('extracts deduplicated data-path values from DOM nodes', () => {
		expect(
			vaultPathsFromNodes([
				attrNode('a.md'),
				attrNode(''),
				attrNode(null),
				attrNode('a.md'),
				attrNode('b'),
			]),
		).toEqual(['a.md', 'b']);
	});

	it('reads file.path first and falls back to selfEl data-path', () => {
		expect(
			vaultPathsFromSelectedItems([
				{ file: { path: 'dir-a' } },
				{ file: null, selfEl: attrNode('dir-b/note.md') },
				{ file: { path: 'dir-a' } },
				{ file: { path: '' }, selfEl: attrNode(null) },
			]),
		).toEqual(['dir-a', 'dir-b/note.md']);
	});
});

describe('explorerPathFromTarget', () => {
	it('returns data-path only when clicking an item inside File Explorer', () => {
		expect(
			explorerPathFromTarget(
				clickTarget({ inExplorer: true, itemPath: 'notes/daily' }),
			),
		).toBe('notes/daily');
		expect(
			explorerPathFromTarget(
				clickTarget({ inExplorer: false, itemPath: 'note.md' }),
			),
		).toBeNull();
		expect(
			explorerPathFromTarget(
				clickTarget({ inExplorer: true, itemPath: null }),
			),
		).toBeNull();
		expect(explorerPathFromTarget(null)).toBeNull();
	});
});

describe('resolveTargetVaultPaths', () => {
	it('follows priority: multi-select (pruned) > hovered > lastClicked > activeFile > activeExplorer', () => {
		expect(
			resolveTargetVaultPaths({
				explorerActive: true,
				selected: ['dir', 'dir/child.md', 'note.md'],
				hovered: 'hover-dir',
				lastClicked: 'click-dir',
				activeFile: 'open.md',
				activeExplorer: 'active.md',
			}),
		).toEqual(['dir', 'note.md']);

		expect(
			resolveTargetVaultPaths({
				explorerActive: true,
				selected: [],
				hovered: 'hover-dir',
				lastClicked: 'click-dir',
				activeFile: 'open.md',
				activeExplorer: 'active.md',
			}),
		).toEqual(['hover-dir']);

		expect(
			resolveTargetVaultPaths({
				explorerActive: true,
				selected: [],
				hovered: null,
				lastClicked: 'click-dir',
				activeFile: 'open.md',
				activeExplorer: 'active.md',
			}),
		).toEqual(['click-dir']);

		expect(
			resolveTargetVaultPaths({
				explorerActive: false,
				selected: [],
				hovered: null,
				lastClicked: null,
				activeFile: 'open.md',
				activeExplorer: 'active.md',
			}),
		).toEqual(['open.md']);

		expect(
			resolveTargetVaultPaths({
				explorerActive: false,
				selected: [],
				hovered: null,
				lastClicked: null,
				activeFile: null,
				activeExplorer: 'active.md',
			}),
		).toEqual(['active.md']);

		expect(
			resolveTargetVaultPaths({
				explorerActive: false,
				selected: [],
				hovered: null,
				lastClicked: null,
				activeFile: null,
				activeExplorer: null,
			}),
		).toEqual([]);
	});

	it('ignores stale explorer multi-select and lastClicked after clicking outside File Explorer', () => {
		expect(
			resolveTargetVaultPaths({
				explorerActive: false,
				selected: ['dir', 'note.md'],
				hovered: null,
				lastClicked: 'click-dir',
				activeFile: 'open.md',
				activeExplorer: 'active.md',
			}),
		).toEqual(['open.md']);

		expect(
			resolveTargetVaultPaths({
				explorerActive: false,
				selected: ['dir', 'note.md'],
				hovered: 'hover-dir',
				lastClicked: 'click-dir',
				activeFile: 'open.md',
				activeExplorer: 'active.md',
			}),
		).toEqual(['hover-dir']);
	});
});

describe('toSystemPaths & formatNotice', () => {
	it('maps vault paths through getFullPath', () => {
		expect(
			toSystemPaths(['dir', 'a.md'], (p) => `/vault/${p}`),
		).toEqual(['/vault/dir', '/vault/a.md']);
		expect(toSystemPaths(['a.md'], null)).toEqual([]);
	});

	it('formats concise notices for single and multiple paths', () => {
		expect(formatNotice(['projects/alpha'])).toBe(
			'Copied path: projects/alpha',
		);
		expect(formatNotice(['projects/alpha', 'roadmap.md'])).toBe(
			'Copied 2 paths',
		);
	});
});
