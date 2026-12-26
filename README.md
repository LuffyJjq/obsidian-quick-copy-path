# Quick Copy Path

Copy absolute filesystem paths of hovered, clicked, multi-selected, or active files and folders in Obsidian's File Explorer with a single shortcut (`Cmd+Opt+C` on macOS, `Ctrl+Alt+C` on Windows/Linux).

## Features

When you trigger **Copy absolute path** (`Cmd+Opt+C` / `Ctrl+Alt+C`), the target is resolved in the following priority order:

1. **File Explorer multi-select** (`Option+Click` / `Alt+Click` to toggle, `Shift+Click` for range): copies every selected file or folder on its own line. Child paths under an already-selected folder are automatically pruned so selecting a folder copies only the folder path itself.
2. **Hovered File Explorer item**: point your cursor at any file or folder in the sidebar and press `Cmd+Opt+C` without opening or expanding it.
3. **Last-clicked File Explorer item**: click a folder or file in the sidebar and press `Cmd+Opt+C` (automatically cleared once you focus the editor or switch leaves).
4. **Active open note** (fallback).

Also adds **Copy absolute path** / **Copy absolute paths** items to the File Explorer right-click context menu.

> Desktop only. Does not send any network requests or telemetry.

## Development

```bash
npm install
npm test
npm run build
OBSIDIAN_VAULT_DIR=/path/to/your/vault npm run deploy
OBSIDIAN_VAULT=your-vault npm run test:e2e
```

---

## 中文说明

快速复制 Obsidian 左侧文件树中文件或文件夹的系统绝对路径，默认快捷键 `Cmd+Opt+C`（Windows/Linux 为 `Ctrl+Alt+C`）：

1. **侧边栏多选**（`Option+点击` 逐个加选，`Shift+点击` 连续多选）：按行复制所有绝对路径，并自动剔除已选文件夹下的子文件路径。
2. **鼠标悬停**：指针悬停在侧边栏文件或文件夹上直接按快捷键复制，无需点开。
3. **侧边栏最近单击项**：单击文件夹或文件后直接复制（切回正文编辑区自动清空）。
4. **当前打开的笔记**（兜底）。

同时提供文件树右键菜单入口。
