import { execFileSync } from 'node:child_process';
import process from 'node:process';

const PLUGIN_ID = 'quick-copy-path';
const vaultName = process.env.OBSIDIAN_VAULT?.trim() || '';
const skipReload = process.argv.includes('--no-reload');

function runObsidianEval(code) {
	const args = [];
	if (vaultName) {
		args.push(`vault=${vaultName}`);
	}
	args.push('eval', `code=${code}`);

	const raw = execFileSync('obsidian', args, {
		encoding: 'utf8',
		timeout: 15000,
		stdio: ['ignore', 'pipe', 'pipe'],
	}).trim();

	const jsonText = raw.startsWith('=>') ? raw.slice(2).trim() : raw;
	return JSON.parse(jsonText);
}

if (!skipReload) {
	const reloadResult = runObsidianEval(`(async () => {
		await app.plugins.loadManifests();
		await app.plugins.disablePlugin(${JSON.stringify(PLUGIN_ID)});
		await app.plugins.enablePlugin(${JSON.stringify(PLUGIN_ID)});
		return JSON.stringify({
			loaded: Boolean(app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}]),
			version: app.plugins.manifests[${JSON.stringify(PLUGIN_ID)}]?.version ?? null,
		});
	})()`);

	if (!reloadResult.loaded) {
		throw new Error(`Plugin ${PLUGIN_ID} failed to load in Obsidian.`);
	}
	console.log(`Reloaded ${PLUGIN_ID} v${reloadResult.version}`);
}

const report = runObsidianEval(`(async () => {
	const feLeaf = app.workspace.getLeavesOfType('file-explorer')[0];
	if (!feLeaf) {
		throw new Error('File Explorer leaf not found');
	}
	const feView = feLeaf.view;
	const tree = feView.tree;
	const feEl = feView.containerEl;
	const editorEl =
		document.querySelector('.workspace-leaf.mod-active .view-content') ||
		document.body;
	const plugin = app.plugins.plugins[${JSON.stringify(PLUGIN_ID)}];
	if (!plugin) {
		throw new Error('Plugin instance not found');
	}
	const basePath = app.vault.adapter.getBasePath();
	const activeFile = app.workspace.getActiveFile();
	const allItems = Object.values(feView.fileItems || {});

	// Dynamically pick a folder that has at least one child file, plus an unrelated file.
	let folderItem = null;
	let childItem = null;
	for (const item of allItems) {
		if (!item?.file || !Array.isArray(item.file.children) || !item.selfEl) {
			continue;
		}
		const prefix = item.file.path + '/';
		const foundChild = allItems.find(
			(candidate) =>
				candidate?.file &&
				!Array.isArray(candidate.file.children) &&
				candidate.file.path.startsWith(prefix),
		);
		if (foundChild) {
			folderItem = item;
			childItem = foundChild;
			break;
		}
	}
	if (!folderItem || !childItem) {
		throw new Error('Need at least one non-empty folder in the target vault for E2E');
	}

	const folderPrefix = folderItem.file.path + '/';
	const otherFileItem = allItems.find(
		(item) =>
			item?.file &&
			!Array.isArray(item.file.children) &&
			item.selfEl &&
			!item.file.path.startsWith(folderPrefix),
	);
	if (!otherFileItem) {
		throw new Error('Need at least one file outside the test folder for E2E');
	}

	const origWrite = navigator.clipboard.writeText.bind(navigator.clipboard);
	let lastCopied = null;
	navigator.clipboard.writeText = async (text) => {
		lastCopied = text;
	};

	const prevSelected = Array.from(tree.selectedDoms);
	const cases = [];

	const runCase = async (name, fn) => {
		lastCopied = null;
		const detail = await fn();
		cases.push({ name, ...detail });
	};

	try {
		const expectedMulti = [
			basePath + '/' + folderItem.file.path,
			basePath + '/' + otherFileItem.file.path,
		].join('\\n');

		await runCase('multi-select prunes descendants of selected folder', async () => {
			tree.clearSelectedDoms();
			tree.selectItem(folderItem);
			tree.selectItem(childItem);
			tree.selectItem(otherFileItem);
			folderItem.selfEl.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
			await plugin.copyCurrentTarget();
			return { pass: lastCopied === expectedMulti };
		});

		await runCase('clicking outside File Explorer ignores stale multi-select', async () => {
			editorEl.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
			await plugin.copyCurrentTarget();
			const expected = activeFile ? basePath + '/' + activeFile.path : null;
			return {
				pass: expected ? lastCopied === expected : lastCopied !== expectedMulti,
				staleSelectedCount: tree.selectedDoms.size,
			};
		});

		await runCase('clicking back inside File Explorer restores multi-select', async () => {
			feEl.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
			await plugin.copyCurrentTarget();
			return { pass: lastCopied === expectedMulti };
		});

		await runCase('single-clicking folder copies folder path', async () => {
			tree.clearSelectedDoms();
			folderItem.selfEl.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
			await plugin.copyCurrentTarget();
			return { pass: lastCopied === basePath + '/' + folderItem.file.path };
		});
	} finally {
		navigator.clipboard.writeText = origWrite;
		tree.clearSelectedDoms();
		for (const item of prevSelected) {
			tree.selectItem(item);
		}
		editorEl.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
	}

	return JSON.stringify({ cases });
})()`);

let failed = 0;
for (const c of report.cases) {
	const mark = c.pass ? 'PASS' : 'FAIL';
	console.log(`[${mark}] ${c.name}`);
	if (!c.pass) {
		failed += 1;
	}
}

if (failed > 0) {
	process.exit(1);
}
console.log(`All ${report.cases.length} live Obsidian E2E tests passed.`);
