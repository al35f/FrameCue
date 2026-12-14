# 视频、分镜与 AI · Video, shots and AI

[安装 / Install](INSTALL.md) · [首页 / Home](../README.md)

## 中文

1. 新建或编辑一条提示词，点底部的 **视频与分镜**。选择一段自己有权使用的 MP4 或 WebM。支持浏览器能解码的视频，每条提示词限一段，最大 128 MB、最长一小时。优先使用 Chrome 或 Edge 播放的 H.264 MP4。保存后原始视频作为副本保存在本地数据库，移动原文件不会影响回放。
2. 拖动播放进度，点「设为封面」或「导出当前帧」。导出为 PNG，长边最高 4096 像素。没选图片时会从视频自动生成封面。点击下方缩略图会跳到对应镜头。
3. 「检测切镜」在本地抽样比较画面变化，最多采样 80 帧，自动生成最多 8 个镜头。长视频、叠化和快速运动可能漏判或误判，建议先剪成短片。手动拖到切点并点「在此切分」，减号会合并到前一镜头。手动最多 60 镜。重新检测会重置分镜，请先保存重要修改。
4. 可以逐镜写描述，也可以点「AI 反推」。每镜抽取约 16% 与 84% 两张缩略图，附时间段发送给选定的模型。一次最多 8 镜，不发送音频或视频原文件。结果是根据画面推测的可编辑建议，请核实物体、时间和运镜，无法还原作者写过的原始提示词。
5. 点「采用建议」后，分镜会更新，空白正文会自动填入。有原文时可点「写入正文」确认替换。「AI 优化」只读取编辑区正文，最多 16000 字符，建议稿可预览。最后点「保存提示词」。打开已保存的详情，点击任意分镜会从对应秒数播放。
6. 导出 ZIP 会包含当前视频原文件、分镜、图片和归档，不含历史记录。含分镜或视频的包需要 1.1 或更高版本导入。ZIP 总上限 256 MB，超过时请先退出程序，备份整个数据目录。解除关联后，旧版本仍可能引用视频。

### 可选模型服务

核心库、视频播放、手动分镜、检测切镜、截帧、批量导入均可离线运行。Windows 软件包不含模型权重。选择以下一种方式即可，点击「生成建议」才发送本次请求。

- **本机 llama.cpp**。从 [llama.cpp 官方发行页](https://github.com/ggml-org/llama.cpp/releases) 获取适合系统的版本，从 [Qwen 官方模型页](https://huggingface.co/Qwen/Qwen3-VL-2B-Instruct-GGUF) 下载下方两份权重。将文件放在同一目录，在该目录启动下方命令，保持窗口运行。实测组合为 Windows x64 CPU、llama.cpp b13171 和 Qwen3-VL-2B。完成后按 Ctrl+C 退出。
- **Ollama**。先启动本机服务，安装支持图像与结构化输出的模型，填入实际模型名。默认调用 127.0.0.1 的 11434 端口。参考 [Ollama 兼容接口](https://docs.ollama.com/api/openai-compatibility)。
- **OpenAI API**。主动选择此项并填入自己的 API 密钥后才会调用云端。仅使用授权公开或可提交的数据。使用 API 可能额外计费。软件不会读取系统环境中的密钥，也不会把输入的密钥存入数据库。接口需要支持图像与结构化输出，默认选用 [GPT-5.4 mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini)。请勿把密钥写在提示词里。

```powershell
.\llama-server.exe -m Qwen3VL-2B-Instruct-Q4_K_M.gguf --mmproj mmproj-Qwen3VL-2B-Instruct-Q8_0.gguf --alias Qwen3-VL-2B --host 127.0.0.1 --port 18826 -c 8192 -np 1 --no-webui --no-warmup --jinja --cors-origins http://127.0.0.1:18764 --no-cors-credentials
```

### 批量导入

点左侧「批量导入」选择文件。预览后再确认，标题和正文都相同的记录会跳过。每个文件不超过 4 MB，每批最多 500 条，提交时 JSON 总量上限 16 MB。TXT 和 CSV 可用 UTF-8 或 GB18030。TXT 默认每行一条，多行段落之间单独一行写 `---`。只读 XLSX 第一张表，不执行公式。旧版 XLS 请先另存为 XLSX。CSV 使用逗号分隔，包含英文逗号的单元格请加双引号。

```csv
标题,提示词,反向提示词,分类,模型,时长,画幅,标签
山风,镜头缓缓推近一片迎风摇动的绿叶,抖动,自然,Kling,6,9:16,"微距,清晨"
```

## English

Open **New prompt → Video & shots**. Attach one browser-playable MP4 or WebM up to 128 MB and one hour. The saved record stores a local copy. Scrub the player and set a cover, or export the current frame as a PNG up to 4096 px. Click thumbnails to seek.

**Detect cuts** compares at most 80 sampled frames and proposes up to eight shots. Check the cuts, especially for fast motion, long clips and dissolves. Split at the playhead or merge with the previous shot using the minus button. You can maintain up to 60 shots manually. Running detection again resets shot notes.

**Infer prompts** samples two frames per shot at roughly 16% and 84% of the interval, up to eight shots per request. It sends only these thumbnails and times to the selected provider. It infers plausible descriptions and cannot recover the original prompt. Review the output. Apply fills the shot notes and any empty prompt. To replace a nonempty prompt choose **Use as prompt**. **Improve** sends only your draft text, up to 16,000 characters. Save explicitly. Click a saved shot to play from its start.

**Providers** are optional. The Windows release does not include model weights. Use the command above with the [llama.cpp Windows CPU build](https://github.com/ggml-org/llama.cpp/releases/tag/b13171) and the two named [Qwen3-VL model files](https://huggingface.co/Qwen/Qwen3-VL-2B-Instruct-GGUF). Run only on a trusted computer and keep the console open. Ctrl+C stops it. Alternatively, use a local Ollama vision model on port 11434, or opt into OpenAI with a per-request API key. Cloud processing may incur charges. Only send material you can share. No environment API keys are read. Use a model that supports vision and structured output.

**Bulk import** previews TXT, CSV and XLSX before saving. Use one prompt per line or separate multiline entries by a line containing three hyphens. The first worksheet or CSV requires a prompt column. Formulas are ignored. Identical title and prompt pairs are skipped. Limits are 500 prompts, 4 MB per file and 16 MB per submitted JSON batch.

```csv
title,prompt,negative,category,model,seconds,ratio,tags
Breeze,Push in on a leaf moving in the wind,shake,Nature,Kling,6,9:16,"macro,dawn"
```

**Backups** include the current original video, notes, frames and archived items, without history. Backups containing videos or shots require version 1.1+. For libraries over 256 MB, quit and copy the whole data directory. Old versions may still reference detached clips.
