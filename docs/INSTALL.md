# FrameCue 安装与迁移 · Installation & migration

[Releases](https://github.com/al35f/FrameCue/releases/latest) · [项目主页 / Project](https://github.com/al35f/FrameCue)

[视频、分镜、批量导入与可选 AI 模型设置 / Video, imports and AI setup](https://github.com/al35f/FrameCue/blob/v1.1.0/docs/VIDEO.md)

## Windows 中文指南

1. 下载版本页中名称以 `windows-x64.zip` 结尾的文件。Windows x64 免安装包已包含 Python 运行环境，可选 AI 需单独启动本地模型或配置云端密钥。GitHub 自动生成的 Source code 是源码。
2. 在资源管理器中右键 ZIP，选择“全部解压”。打开解压后的文件夹，双击 **FrameCue.exe**。打开默认浏览器后，会显示六条示例。提示词库默认在本机运行，默认端口为 18764，端口占用时会自动更换。
3. 点击“新建提示词”，填入标题和提示词。分类、模型可直接输入新名字。可拖入、选择或粘贴 JPG、PNG、WebP 参考图，单张输入上限 15 MB。图片会另存为长边不超过 1440 像素的 WebP 预览，原图自行保留。建议使用当前版 Chrome 或 Edge。
4. 试试输入 `镜头缓慢靠近{{主体|一杯热茶}}`。保存后点卡片，把主体换成“一只白瓷壶”，右侧正文立即更新。点击“复制提示词”，再粘贴到自己的视频工具。卡片上的复制使用默认值，复制包括反向提示词，不自动拼入模型、秒数和画幅。
5. 点击左下角电源图标退出，或关闭所有 FrameCue 页面，约三分钟后本地服务会停止。再次使用时双击程序。启动后若未打开网页，可在下方命令中用 `--no-browser` 从源码运行并复制终端显示的网址。

Windows 版本没有代码签名。若系统提示未知发布者，请核对发布来源和哈希，也可以从源码运行。无需管理员权限，无需关闭安全软件。在 ZIP 所在文件夹打开 PowerShell，执行下面的命令，与同一发布页的 SHA256SUMS.txt 对照。

```powershell
Get-FileHash -Algorithm SHA256 .\FrameCue-v1.1.0-windows-x64.zip
```

### 数据与更新

- “数据与备份”显示实际数据库路径。Windows 默认保存到 `%LOCALAPPDATA%\FrameCue\framecue.sqlite3`。升级前先退出软件，复制整个 FrameCue 数据目录到自己的备份位置，再用新版本启动。卸载时删除程序文件即可，数据目录会保留。
- ZIP 备份包含当前提示词、视频原文件、分镜、图片、收藏及归档，不含历史。仅接受本软件导出的原始 ZIP，最大 256 MB。导入按 ID 合并，已存在的记录会跳过，包括改过的内置示例。如需在新目录精确导入，使用下方空库命令，再导入 ZIP。需要迁移历史或超出限制时，退出后复制完整数据目录，先保留目标机原库副本。
- 数据和导出包均未加密。请勿将个人库、客户图片或备份提交到公开仓库。不要将本地服务端口转发到网络。此版本适用于个人电脑，不适合在不受信任的共享主机上存储敏感内容。

## English quick start

1. Get the `windows-x64.zip` asset from Releases, extract it and double-click **FrameCue.exe**. No installation or administrator rights required. Optional AI needs a separate local model or a cloud API key. The Windows build is unsigned. Compare the ZIP hash with SHA256SUMS.txt using the command above, or run from source.
2. A tab opens in the default browser. Chrome and Edge are recommended. The app listens only on 127.0.0.1, normally on port 18764. If busy, a free port is selected. Do not expose this port to a network.
3. Choose **New prompt**, add a title and prompt, then type a collection and model. Drop, paste or select one JPEG, PNG or WebP up to 15 MB. The app stores a WebP preview up to 1440 pixels on its longest edge. Keep your original file.
4. Try `Track toward {{subject|a teacup}}`. Save, open the card and replace the subject. Copy includes any negative prompt. Model, duration and aspect ratio are metadata. Copying on the card uses defaults.
5. Quit via the power button, or close all tabs and wait about three minutes. To update, quit, copy the data folder to a safe place, then run the new version. Removing the executable leaves data in place.

**Backups.** Data & backup shows the database path. A ZIP includes original attached videos, shots, current entries, references, favorites and archives. History stays in SQLite. Import accepts original FrameCue ZIPs up to 256 MB and skips existing IDs, including samples. Use a fresh empty library for an exact import. For larger collections or history, quit and copy the entire data folder. Preserve a separate copy before replacing anything. Local files are unencrypted. Use a trusted personal machine and keep backups out of public repos.

## 源码启动 / Run from source

Python 3.10+ with SQLite and a modern browser. No third-party runtime packages. Run in the extracted source directory. Windows uses `py -3`, macOS and Linux use `python3`.

```powershell
py -3 app.py
```

```sh
python3 app.py
```

在全新空目录启动空库 / New empty library, using a fresh folder

```powershell
.\FrameCue.exe --data-dir ".\new-library" --empty
```

排查启动问题 / Run in foreground with a free port and stop with Ctrl+C

```sh
python3 app.py --no-browser --port 0
```

| OS | Default directory |
| --- | --- |
| Windows | `%LOCALAPPDATA%\FrameCue` |
| macOS | `~/Library/Application Support/FrameCue` |
| Linux | `$XDG_DATA_HOME/FrameCue` or `~/.local/share/FrameCue` |

`--empty` affects first initialization only. It never clears an existing library. Use an absolute path outside the source tree for long-term storage. A browser tab that was suspended may need a restart of the app.
