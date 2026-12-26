import {
	FileSystemAdapter,
	Menu,
	Notice,
	Plugin,
	TAbstractFile,
	WorkspaceLeaf,
} from 'obsidian';

import {
	ACTIVE_PATH_SELECTOR,
	FILE_EXPLORER_SELECTOR,
	explorerPathFromTarget,
	formatNotice,
	pruneDescendantPaths,
	queryExplorerPaths,
	queryHoveredExplorerPath,
	resolveTargetVaultPaths,
	SELECTED_PATH_SELECTOR,
	toSystemPaths,
	vaultPathsFromSelectedItems,
	type ExplorerTreeLike,
} from './resolver';

export default class QuickCopyPathPlugin extends Plugin {
	private explorerActive = false;
	private lastClickedExplorerPath: string | null = null;

	onload(): void {
		this.addCommand({
			id: 'copy-absolute-path',
			name: 'Copy absolute path',
			icon: 'clipboard-copy',
			hotkeys: [{ modifiers: ['Mod', 'Alt'], key: 'C' }],
			callback: (): void => {
				void this.copyCurrentTarget();
			},
		});

		this.registerDomEvent(
			document,
			'pointerdown',
			(event: PointerEvent): void => {
				const target =
					event.target instanceof Element ? event.target : null;
				const inExplorer =
					target?.closest(FILE_EXPLORER_SELECTOR) !== null &&
					target !== null;
				this.explorerActive = inExplorer;
				this.lastClickedExplorerPath = inExplorer
					? explorerPathFromTarget(target)
					: null;
			},
			{ capture: true },
		);

		this.registerEvent(
			this.app.workspace.on(
				'active-leaf-change',
				(leaf: WorkspaceLeaf | null): void => {
					const isExplorer =
						leaf?.view.getViewType() === 'file-explorer';
					this.explorerActive = isExplorer;
					if (!isExplorer) {
						this.lastClickedExplorerPath = null;
					}
				},
			),
		);

		this.registerEvent(
			this.app.workspace.on(
				'file-menu',
				(menu: Menu, file: TAbstractFile): void => {
					this.addCopyMenuItem(menu, [file]);
				},
			),
		);

		this.registerEvent(
			this.app.workspace.on(
				'files-menu',
				(menu: Menu, files: TAbstractFile[]): void => {
					this.addCopyMenuItem(menu, files);
				},
			),
		);
	}

	private addCopyMenuItem(menu: Menu, files: readonly TAbstractFile[]): void {
		const vaultPaths = pruneDescendantPaths(
			files.map((file: TAbstractFile): string => file.path),
		);
		if (vaultPaths.length === 0) {
			return;
		}
		menu.addItem((item): void => {
			item.setTitle(
				vaultPaths.length > 1
					? 'Copy absolute paths'
					: 'Copy absolute path',
			);
			item.setIcon('clipboard-copy');
			item.onClick((): void => {
				void this.copyVaultPaths(vaultPaths);
			});
		});
	}

	private getSelectedExplorerPaths(): string[] {
		const leaves = this.app.workspace.getLeavesOfType('file-explorer');
		for (const leaf of leaves) {
			const view = leaf.view as { tree?: ExplorerTreeLike };
			const selectedDoms = view.tree?.selectedDoms;
			if (selectedDoms) {
				const fromTree = vaultPathsFromSelectedItems(selectedDoms);
				if (fromTree.length > 0) {
					return fromTree;
				}
			}
		}
		return queryExplorerPaths(document, SELECTED_PATH_SELECTOR);
	}

	private getValidLastClickedPath(): string | null {
		if (this.lastClickedExplorerPath === null) {
			return null;
		}
		const exists = this.app.vault.getAbstractFileByPath(
			this.lastClickedExplorerPath,
		);
		if (exists === null) {
			this.lastClickedExplorerPath = null;
			return null;
		}
		return this.lastClickedExplorerPath;
	}

	private async copyCurrentTarget(): Promise<void> {
		const vaultPaths = resolveTargetVaultPaths({
			explorerActive: this.explorerActive,
			selected: this.explorerActive ? this.getSelectedExplorerPaths() : [],
			hovered: queryHoveredExplorerPath(document),
			lastClicked: this.explorerActive
				? this.getValidLastClickedPath()
				: null,
			activeFile: this.app.workspace.getActiveFile()?.path ?? null,
			activeExplorer:
				queryExplorerPaths(document, ACTIVE_PATH_SELECTOR)[0] ?? null,
		});
		await this.copyVaultPaths(vaultPaths);
	}

	private async copyVaultPaths(vaultPaths: readonly string[]): Promise<void> {
		const adapter = this.app.vault.adapter;
		const getFullPath =
			adapter instanceof FileSystemAdapter
				? (path: string): string => adapter.getFullPath(path)
				: null;
		const systemPaths = toSystemPaths(vaultPaths, getFullPath);
		if (systemPaths.length === 0) {
			new Notice('No file or folder selected');
			return;
		}
		await navigator.clipboard.writeText(systemPaths.join('\n'));
		new Notice(formatNotice(vaultPaths));
	}
}
