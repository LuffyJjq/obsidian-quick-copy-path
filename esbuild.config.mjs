import esbuild from 'esbuild';
import process from 'node:process';

const prod = process.argv[2] === 'production';

const context = await esbuild.context({
	entryPoints: ['src/main.ts'],
	bundle: true,
	external: ['obsidian', 'electron'],
	format: 'cjs',
	target: 'es2022',
	logLevel: 'info',
	sourcemap: prod ? false : 'inline',
	treeShaking: true,
	minify: prod,
	outfile: 'main.js',
});

if (prod) {
	await context.rebuild();
	await context.dispose();
} else {
	await context.watch();
}
