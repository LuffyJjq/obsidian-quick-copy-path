import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import process from 'node:process';

const PLUGIN_ID = 'quick-copy-path';
const vaultDirArg = process.env.OBSIDIAN_VAULT_DIR || process.argv[2];

if (!vaultDirArg) {
	throw new Error(
		'Missing target vault path. Usage: OBSIDIAN_VAULT_DIR=/path/to/vault npm run deploy',
	);
}

const vaultDir = resolve(vaultDirArg);
if (!existsSync(join(vaultDir, '.obsidian'))) {
	throw new Error(`Obsidian vault not found: ${vaultDir}`);
}

const targetDir = join(vaultDir, '.obsidian/plugins', PLUGIN_ID);
mkdirSync(targetDir, { recursive: true });

for (const file of ['main.js', 'manifest.json']) {
	const src = resolve(file);
	if (!existsSync(src)) {
		throw new Error(`Build artifact missing: ${src}`);
	}
	copyFileSync(src, join(targetDir, file));
}

console.log(`Deployed ${PLUGIN_ID} -> ${targetDir}`);
