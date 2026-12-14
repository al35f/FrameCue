# Contributing · 参与贡献

You can report a problem, improve the interface, contribute original examples or propose a workflow. Chinese and English are welcome.

欢迎用中英文反馈问题、改进界面、贡献原创示例或分享创作流程。

1. [Check existing issues](https://github.com/al35f/FrameCue/issues) before opening one. Include your browser, operating system, app version and minimal steps. Use dummy data. Do not post private prompts, images, backups, database files, local paths or account information.
2. Keep changes focused. The runtime uses the Python standard library, local JS and CSS. Keep the default workflow usable offline. Update both languages for user-facing changes.
3. Run the tests below. For UI changes, check the card and list views, keyboard navigation and copy behavior in both languages. Include a screenshot with fictional data.
4. Describe the behavior before and after, how to reproduce it, and how you tested it. Contributions must be your own or licensed for inclusion under the project license.

提交前请先查找已有问题。请用虚构数据复现，注明系统、浏览器、软件版本和操作步骤。不要上传私人素材、密钥、备份、数据库、个人路径或账号信息。改动请保持离线可用，更新中英文文案并附上验证步骤。

## Developer commands · 开发命令

Run from the project root in a disposable test directory outside your regular library.

```sh
python3 -m unittest discover -s tests -v
python3 app.py --port 0 --data-dir ../framecue-sandbox
```

For a Windows build, use a clean x64 Python environment. PyInstaller is only needed for packaging. The command runs tests first and writes the ZIP and checksums to `dist/`. Extract the ZIP into a clean folder, launch, create an entry and verify it survives restart before distribution.

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install pyinstaller==6.22.3
.\.venv\Scripts\python.exe build_windows.py
```

Windows 打包使用独立 x64 Python 环境，运行测试后在 `dist/` 输出 ZIP 和校验文件。发布前请在空目录解压，验证保存、重启和数据恢复。
