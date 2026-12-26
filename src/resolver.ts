export const FILE_EXPLORER_SELECTOR = '[data-type="file-explorer"]';
export const DATA_PATH_SELECTOR = '[data-path]';
export const SELECTED_PATH_SELECTOR = '[data-path].is-selected';
export const HOVERED_PATH_SELECTOR = '[data-path]:hover';
export const ACTIVE_PATH_SELECTOR = '[data-path].is-active';

export type FullPathFn = (vaultPath: string) => string;

export interface PathAttrNode {
	getAttribute(name: string): string | null;
}

export interface ClosestElement extends PathAttrNode {
	closest(selector: string): ClosestElement | null;
}

export interface ExplorerSelectedItem {
	file?: { path?: string } | null;
	selfEl?: PathAttrNode | null;
}

export interface ExplorerTreeLike {
	selectedDoms?: Iterable<ExplorerSelectedItem> | null;
}

export interface TargetCandidates {
	explorerActive: boolean;
	selected: readonly string[];
	hovered: string | null;
	lastClicked: string | null;
	activeFile: string | null;
	activeExplorer: string | null;
}

export function uniqueOrdered(paths: readonly string[]): string[] {
	const seen = new Set<string>();
	const result: string[] = [];
	for (const path of paths) {
		if (path.length === 0 || seen.has(path)) {
			continue;
		}
		seen.add(path);
		result.push(path);
	}
	return result;
}

/**
 * Drops any path whose ancestor folder is also present in the list.
 * Obsidian's Shift-click range selection includes children of collapsed folders;
 * pruning keeps only the selected folder itself.
 */
export function pruneDescendantPaths(paths: readonly string[]): string[] {
	const unique = uniqueOrdered(paths);
	if (unique.length <= 1) {
		return unique;
	}
	const pathSet = new Set(unique);
	return unique.filter((path: string): boolean => {
		let slashIndex = path.lastIndexOf('/');
		while (slashIndex > 0) {
			if (pathSet.has(path.slice(0, slashIndex))) {
				return false;
			}
			slashIndex = path.lastIndexOf('/', slashIndex - 1);
		}
		return true;
	});
}

export function vaultPathsFromNodes(nodes: Iterable<PathAttrNode>): string[] {
	const paths: string[] = [];
	for (const node of nodes) {
		const path = node.getAttribute('data-path');
		if (path !== null && path.length > 0) {
			paths.push(path);
		}
	}
	return uniqueOrdered(paths);
}

export function vaultPathsFromSelectedItems(
	items: Iterable<ExplorerSelectedItem>,
): string[] {
	const paths: string[] = [];
	for (const item of items) {
		const path =
			item.file?.path ?? item.selfEl?.getAttribute('data-path') ?? null;
		if (path !== null && path.length > 0) {
			paths.push(path);
		}
	}
	return uniqueOrdered(paths);
}

export function queryExplorerPaths(
	root: ParentNode,
	selector: string,
): string[] {
	const scope = root.querySelector(FILE_EXPLORER_SELECTOR);
	if (scope === null) {
		return [];
	}
	return vaultPathsFromNodes(Array.from(scope.querySelectorAll(selector)));
}

export function queryHoveredExplorerPath(root: ParentNode): string | null {
	const hovered = queryExplorerPaths(root, HOVERED_PATH_SELECTOR);
	return hovered[hovered.length - 1] ?? null;
}

export function explorerPathFromTarget(
	target: ClosestElement | null,
): string | null {
	if (target === null || target.closest(FILE_EXPLORER_SELECTOR) === null) {
		return null;
	}
	const path = target.closest(DATA_PATH_SELECTOR)?.getAttribute('data-path') ?? null;
	return path !== null && path.length > 0 ? path : null;
}

/**
 * Target priority:
 * 1. File Explorer multi-select (only while File Explorer is the active interaction target;
 *    pruned so selected folders do not expand children)
 * 2. Hovered File Explorer item
 * 3. Most recently clicked File Explorer item (cleared on leaving File Explorer)
 * 4. Active open note
 * 5. Active File Explorer row fallback
 */
export function resolveTargetVaultPaths(
	candidates: TargetCandidates,
): string[] {
	if (candidates.explorerActive) {
		const selected = pruneDescendantPaths(candidates.selected);
		if (selected.length > 0) {
			return selected;
		}
	}
	for (const single of [
		candidates.hovered,
		candidates.explorerActive ? candidates.lastClicked : null,
		candidates.activeFile,
		candidates.activeExplorer,
	]) {
		if (single !== null && single.length > 0) {
			return [single];
		}
	}
	return [];
}

export function toSystemPaths(
	vaultPaths: readonly string[],
	getFullPath: FullPathFn | null,
): string[] {
	if (getFullPath === null) {
		return [];
	}
	const result: string[] = [];
	for (const vaultPath of vaultPaths) {
		const fullPath = getFullPath(vaultPath);
		if (fullPath.length > 0) {
			result.push(fullPath);
		}
	}
	return result;
}

export function formatNotice(vaultPaths: readonly string[]): string {
	if (vaultPaths.length === 1) {
		return `Copied path: ${vaultPaths[0]}`;
	}
	return `Copied ${vaultPaths.length} paths`;
}
