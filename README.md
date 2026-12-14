# FrameCue

**An offline AI video prompt library for your shots, reference frames and reusable templates.**

[简体中文](README.zh-CN.md) · [Download for Windows](https://github.com/al35f/FrameCue/releases/latest) · [Installation](docs/INSTALL.md) · [Share feedback](https://github.com/al35f/FrameCue/issues/new/choose) · [MIT](LICENSE)

![Six example shots in FrameCue, with filters for model, collection and favorites](docs/images/library-en.webp)

Find the camera move you used last week, swap the subject and copy a new prompt without losing the original. FrameCue opens in your browser and keeps a SQLite library on your own computer. It needs no account, cloud service or API key.

## Try it in a minute

1. **Windows x64** — Extract the [release ZIP](https://github.com/al35f/FrameCue/releases/latest) and open **FrameCue.exe**. The build is unsigned. See [checksum and installation instructions](docs/INSTALL.md).
2. Open **The Dune Walker**. Replace the garment with `blue linen coat`. Watch the shot description change.
3. Click **Copy prompt** and paste it into your video tool. The original template stays intact. Use **Duplicate** to create a separate entry for a different cut.

![Editing the garment variable in The Dune Walker](docs/images/template-en.webp)

## What it does

| Task | How |
| --- | --- |
| Find a shot | Press Ctrl K, enter words such as `macro steam`, or filter by model, collection and favorites. Switch between grid and list. |
| Save a setup | Add your prompt, negative prompt, model name, aspect ratio, seconds and tags. Paste or drop a reference image. Press Ctrl Enter to save. |
| Reuse a template | Write `Slow push toward {{subject\|a ceramic cup}}`. In detail view, fill the field before copying. On the card, copy uses defaults. |
| Undo an edit | Open history to restore one of the 20 previous versions. Archive unused shots before deciding whether to delete them. |
| Transfer a library | Export a ZIP with current prompts and images. Import skips existing IDs. Copy the closed database to preserve history. |

The UI and six starter prompts are available in English and Simplified Chinese. Switching language leaves your own text untouched. Sample covers are [AI-generated stills](docs/artwork.md). Video model names are editable labels. FrameCue does not generate videos.

## New in 1.1

Choose **Video & shots** when creating or editing a prompt. Attach a local clip, capture frames, detect cuts, split a timeline and jump to a saved shot. Import TXT, CSV and XLSX with a preview and duplicate checks.

![Three shots and local playback in the Chinese interface](docs/images/studio-zh.webp)

Optional AI tools can infer shot prompts and improve drafts. Use a local llama.cpp or Ollama model, or opt into OpenAI with your own API key. Cloud mode sends sampled frames and timestamps or draft text and may incur charges. Model weights are separate. [Video guide, model setup and import examples](docs/VIDEO.md)

## Run from source

Use Python 3.10 or later with SQLite, and a modern browser. No pip installation is needed at runtime.

```sh
git clone https://github.com/al35f/FrameCue.git
cd FrameCue
python3 app.py
```

On Windows use `py -3 app.py`. For a new blank library use `--empty` on first launch. Use `--data-dir` for a separate folder. The app binds to 127.0.0.1 only. The default launcher exits about three minutes after all tabs close. For a persistent foreground server use `--no-browser`.

## Data and limits

- The database path appears under **Data & backup**. SQLite files and exports are unencrypted. Keep private copies away from public repositories.
- Uploaded images are saved as WebP previews up to 1440 px. Keep original images separately. Video files are copied into the database and included in ZIP backups. Backups are limited to 256 MB. For larger libraries copy the data folder after quitting.
- See [installation, migration and troubleshooting](docs/INSTALL.md) for OS paths and recovery instructions.

## Get involved

What part of your shot-to-shot workflow still takes too many steps? [Describe it in English or Chinese](https://github.com/al35f/FrameCue/issues/new/choose). Use a fictional example and remove private information. [Contributing](CONTRIBUTING.md) · [Release notes](CHANGELOG.md) · [MIT License](LICENSE)
