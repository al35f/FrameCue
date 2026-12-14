# FrameCue · AI 视频提示词库

**把分镜提示词、参考画面和常用参数保存在电脑上。需要换主体时，改一个变量就能复制新版本。**

[English](README.md) · [下载 Windows 免安装版](https://github.com/al35f/FrameCue/releases/latest) · [安装与迁移教程](docs/INSTALL.md) · [反馈问题](https://github.com/al35f/FrameCue/issues/new/choose) · [MIT 许可证](LICENSE)

![提示词库的网格视图，包含六张示例画面及模型和分类筛选](docs/images/library-zh.webp)

FrameCue 在本机浏览器里打开，用 SQLite 保存提示词与参考图。无需账号、联网或 API 密钥。你可以给不同模型的提示词加标签，按镜头语言检索，再把修改好的正文粘贴到常用的视频工具里。

## 一分钟试用

1. 在 [最新版本](https://github.com/al35f/FrameCue/releases/latest) 下载文件名以 `windows-x64.zip` 结尾的压缩包，全部解压后双击 **FrameCue.exe**。程序尚未做代码签名，[安装教程](docs/INSTALL.md) 提供了文件校验方法。
2. 点击「一盏山间茶」，把「茶汤色泽」从「琥珀色」改为「金黄色」。看右侧第 3 到 7 秒的画面描述如何变化。
3. 点击「复制提示词」，粘贴到视频生成工具。原模板依然保留。想长期保存另一版，可以点详情底部的加号另存，编辑正文后保存。

![茶饮广告示例的时间轴、反向提示词和可替换的模板变量](docs/images/template-zh.webp)

## 日常用法

| 你想做什么 | 操作 |
| --- | --- |
| 找到之前的镜头 | 按 Ctrl K，输入「茶 微距」等多个关键词，或按分类、收藏和模型筛选。支持网格和列表视图。 |
| 记录一套参数 | 新建时填写标题、正文、反向提示词、模型、画幅、秒数及标签。分类和模型可自定义。拖入或粘贴图片，按 Ctrl Enter 保存。 |
| 复用提示词 | 输入「镜头缓慢靠近{{主体\|一杯热茶}}」，点进详情替换变量。卡片上的复制按钮使用默认值，详情页复制当前填写值。 |
| 改回旧版 | 详情中点历史图标，可恢复最近 20 个旧版本。不常用的提示词可以归档，永久删除前必须先归档。 |
| 换电脑 | 在「数据与备份」导出 ZIP，导入时跳过同 ID 记录。要保留历史版本，请退出程序后复制整个数据目录。 |

中英文界面和六条内置示例可切换，自己的提示词保持原文。[示例图片](docs/artwork.md) 由 AI 生成，用来说明构图。模型名称只作整理标签。FrameCue 不调用模型，也不生成视频。

## 从源码启动

需要带 SQLite 的 Python 3.10 或更高版本，以及现代浏览器。日常运行无需安装第三方 Python 依赖。

```powershell
git clone https://github.com/al35f/FrameCue.git
cd FrameCue
py -3 app.py
```

macOS 或 Linux 可使用 `python3 app.py`。在新目录首次启动时添加 `--empty` 可跳过示例。使用 `--data-dir` 指定独立目录。只监听本机 127.0.0.1。默认启动模式下关闭所有页面约三分钟后服务会退出，添加 `--no-browser` 可保持前台运行。

## 隐私和限制

- 「数据与备份」可查看数据库实际路径。数据库与 ZIP 均未加密，请妥善保管，不要提交到公开仓库。
- 图片保存为长边不超过 1440 像素的 WebP 预览，请另外保管原图。ZIP 上限为 256 MB。更大的库请退出后复制数据目录。
- 各系统存储位置、更新和故障排查见[安装与迁移教程](docs/INSTALL.md)。

## 参与改进

你在整理分镜时，哪一步最费时间？欢迎[提交使用反馈](https://github.com/al35f/FrameCue/issues/new/choose)，用虚构案例描述即可，请删去客户信息和私密内容。也欢迎修正英文翻译、补充测试及贡献原创模板。

[贡献指南](CONTRIBUTING.md) · [版本记录](CHANGELOG.md) · [MIT 许可证](LICENSE)
