import { icon } from './icons.js'
const $ = (selector) => document.querySelector(selector)
const sec = (n) => Number(n.toFixed(2))
const range = (shots, i, duration) => sec(shots[i].start) + ' - ' + sec(shots[i + 1]?.start ?? duration)
const button = (id, ic, txt, css = '') =>
  `<button type="button" class="${css}" id="${id}">${icon(ic, 16)}${txt}</button>`
const dialogTitle = (mess, esc) => `<h2 id="dialogTitle">${esc(mess)}</h2>`

export function importPanel({ t, esc, request, openModal, closeModal, notify, report, done }) {
  openModal(
    t('批量导入', 'Bulk import'),
    `<div class="help">
  <p>${t('TXT 默认每行一条。多行提示词请用单独一行 --- 分隔。CSV 和 Excel 首行需要「提示词」或 prompt 列，可加标题、分类、模型、时长、画幅、标签、反向提示词。', 'TXT uses one prompt per line or --- on its own line between multiline prompts. The first row of CSV and Excel needs a prompt column. Optional fields: title, category, model, seconds, ratio, tags, negative.')}</p>
  <p>${t('读取 Excel 首张表，忽略公式。每个文件上限 4 MB，每批最多 500 条。标题和正文均相同会跳过。', 'Only the first worksheet is read. Formulas are ignored. Up to 4 MB per file and 500 entries per batch. Identical title and prompt pairs are skipped.')}</p>
  <input type="file" id="tableFile" multiple hidden accept=".txt,.csv,.xlsx">
  ${button('chooseTable', 'upload', t('选择 TXT、CSV 或 XLSX', 'Choose TXT, CSV or XLSX'))}
  <div id="tableInfo" role="status"></div><div id="tablePreview"></div></div>`,
    `<button data-a="close">${t('关闭', 'Close')}</button><button class="primary" disabled id="doImport">${t('确认导入', 'Import')}</button>`,
  )
  const accept = $('#doImport'),
    select = $('#chooseTable'),
    file = $('#tableFile'),
    info = $('#tableInfo'),
    list = $('#tablePreview')
  let rows = []
  select.onclick = () => file.click()
  file.onchange = async () => {
    if (!file.files.length) return
    accept.disabled = select.disabled = true
    rows = []
    list.innerHTML = ''
    info.textContent = t('正在读取…', 'Reading…')
    try {
      for (const f of file.files) {
        const kind = f.name.split('.').pop().toLowerCase()
        if (!['txt', 'xlsx', 'csv'].includes(kind) || f.size > 4194304) throw Error()
        rows.push(...(await request('preview/' + kind, f)))
        if (rows.length > 500 || new Blob([JSON.stringify(rows)]).size > 16 * 1024 ** 2) throw Error()
      }
      info.textContent = t(`预览 · ${rows.length} 条`, `Preview · ${rows.length} prompts`)
      list.innerHTML = rows
        .map(
          (r, i) =>
            `<details><summary>${i + 1}. ${esc(r.title)}</summary><div class="text">${esc(r.body)}</div></details>`,
        )
        .join('')
      accept.disabled = false
    } catch {
      info.textContent = t(
        '无法读取这批文件，请检查表头、格式、时长、条数与文件大小。尚未导入。',
        'Check file types, headers, duration, count and size. Nothing was imported.',
      )
    } finally {
      select.disabled = false
      file.value = ''
    }
  }
  accept.onclick = async () => {
    accept.disabled = select.disabled = true
    try {
      const r = await request('batch', rows)
      if (accept.isConnected) closeModal()
      await done()
      notify(t(`新增 ${r.added} 条，跳过 ${r.skipped} 条`, `Added ${r.added}, skipped ${r.skipped}`))
    } catch (err) {
      report(err)
      accept.disabled = select.disabled = false
    }
  }
}

export function previewVideo(p, node, t, esc) {
  if (!p.video && !p.shots) return
  node.innerHTML =
    (p.video
      ? `<video class="resultVideo" src="/clip/${p.video}" controls preload="metadata" playsinline></video>`
      : '') +
    (p.shots
      ? `<h3>${t('分镜时间轴', 'Timeline')}</h3>` +
        p.shots
          .map(
            (s, i) =>
              `<button type="button" class="seekTo" data-time="${s.start}"><b>${range(p.shots, i, p.duration)}s</b>${esc(s.text || t('镜头', 'Shot') + ' ' + (i + 1))}</button>`,
          )
          .join('')
      : '')
  const v = node.querySelector('video')
  node.querySelectorAll('button').forEach(
    (el) =>
      (el.onclick = () => {
        if (v) {
          v.currentTime = Number(el.dataset.time)
          v.play().catch(() => {})
        }
      }),
  )
}

export function studioMarkup(t) {
  return `<section id="studio">
   <div class="studioHead"><div><h3>${icon('frame')} ${t('视频与分镜', 'Video & shots')}</h3><small>${t('本机保存 · MP4 / WebM · 128 MB 以内', 'Local storage · MP4 / WebM · Up to 128 MB')}</small></div>
   <div class="tools">${button('unlink', 'trash', t('解除关联', 'Detach'))}${button('pickClip', 'upload', t('关联视频', 'Attach video'))}</div>
   </div><input type="file" hidden id="clipInput" accept="video/mp4,video/webm,.mp4,.webm">
   <div id="clipArea" hidden>
     <div class="workbench"><div class="player">
       <video id="movie" muted controls playsinline preload="auto"></video>
       <div class="tools">${button('coverFrame', 'photo', t('设为封面', 'Set cover'))}${button('saveFrame', 'download', t('导出当前帧', 'Save frame'))}</div>
       <div id="filmstrip"></div>
     </div>
     <div class="shotBoard">
       <div class="tools">${button('cut', 'plus', t('在此切分', 'Split here'))}${button('auto', 'fields', t('检测切镜', 'Detect cuts'))}${button('reverse', 'spark', t('AI 反推', 'Infer prompts'), 'accent')}</div>
       <div id="shots"></div>
       <div class="row"><small id="shotCount"></small><div class="spacer"></div>${button('writeShots', 'edit', t('写入正文', 'Use as prompt'))}</div>
     </div></div>
   </div>
   <div id="stageStatus" role="status"></div>
 </section>`
}

const engines = { local: 'Qwen3-VL-2B', ollama: 'qwen2.5vl:3b', openai: 'gpt-5.4-mini' }

function assistant(task, opts, prepare, apply) {
  const { t, lang, request, esc } = opts
  const panel = document.createElement('dialog')
  panel.id = 'aiPanel'
  const reverse = task === 'reverse'
  const heading = reverse ? t('AI 反推分镜', 'Infer shot prompts') : t('AI 优化提示词', 'Improve prompt')
  panel.innerHTML = `<div class="dialogHead">${dialogTitle(heading, esc)}${button('dismissAI', 'close', '', 'icon')}</div>
   <div class="dialogBody stack">
    <label>${t('模型服务', 'Model service')}<select id="provider"><option value="local">FrameCue · llama.cpp (127.0.0.1:18826)</option><option value="ollama">Ollama (127.0.0.1:11434)</option><option value="openai">OpenAI API</option></select></label>
    <label>${t('模型名称', 'Model name')}<input id="modelName" maxlength="140" autocomplete="off"></label>
    <div id="secretBlock" hidden><label>OpenAI API key<input type="password" id="secret" autocomplete="off" spellcheck="false"></label></div>
    <small id="privacy"></small><div id="stateAI" role="status"></div>
    <textarea rows="8" readonly hidden id="aiResult" aria-label="${t('建议稿', 'Suggestion')}"></textarea></div>
    <footer>${button('runAI', 'spark', t('生成建议', 'Generate'), 'primary')}${button('useAI', 'check', t('采用建议', 'Apply'))}</footer>`
  document.body.append(panel)
  const status = $('#stateAI'),
    service = $('#provider'),
    name = $('#modelName'),
    key = $('#secret'),
    result = $('#aiResult'),
    use = $('#useAI'),
    run = $('#runAI')
  let suggestion
  service.onchange = () => {
    const cloud = service.value === 'openai'
    key.value = ''
    $('#secretBlock').hidden = !cloud
    name.value = engines[service.value]
    const source = reverse
      ? t('每镜头两张缩略图和时间码', 'Two thumbnails per shot and timestamps')
      : t('当前提示词正文', 'The current prompt')
    $('#privacy').textContent =
      source +
      (cloud
        ? t(
            '将发送至 OpenAI API，可能产生费用。密钥仅用于本次请求。',
            ' will go to the OpenAI API. Charges may apply. The key is used only for this request.',
          )
        : t(
            '将发送到所选本机服务。请先启动对应模型。',
            ' will go to the selected local server. Start the model first.',
          ))
    use.disabled = true
    status.textContent = ''
    result.hidden = true
  }
  service.onchange()
  panel.onclose = () => {
    key.value = ''
    panel.remove()
  }
  $('#dismissAI').onclick = () => panel.close()
  run.onclick = async () => {
    if (!name.value.trim() || (service.value === 'openai' && !key.value.trim())) {
      status.textContent = t('请填写模型名称及所需密钥', 'Enter the model name and required key')
      return
    }
    service.disabled = name.disabled = key.disabled = run.disabled = use.disabled = true
    result.hidden = true
    status.textContent = t('分析中，请稍候…', 'Analyzing…')
    try {
      const input = await prepare()
      if (!panel.open) return
      const obj = { provider: service.value, model: name.value.trim(), task, lang, ...input }
      if (service.value === 'openai') obj.key = key.value.trim()
      key.value = ''
      suggestion = await request('ai', obj)
      if (!panel.open) return
      result.value = reverse
        ? suggestion.shots.map((text, i) => input.shots[i].time + 's  ' + text).join('\n\n')
        : suggestion.text
      status.textContent = t('建议稿，请核对内容后采用。', 'Review before applying.')
      result.hidden = false
      use.disabled = false
    } catch (e) {
      status.textContent = e.message
    } finally {
      service.disabled = name.disabled = key.disabled = run.disabled = false
    }
  }
  use.onclick = () => {
    apply(suggestion)
    panel.close()
  }
  panel.showModal()
}

function seek(v, time) {
  return new Promise((resolve, reject) => {
    const next = Math.max(0, Math.min(time, v.duration - 0.002))
    if (Math.abs(v.currentTime - next) < 0.0001 && v.readyState >= 2 && !v.seeking) {
      resolve()
      return
    }
    const finish = (ok) => {
      clearTimeout(timer)
      v.removeEventListener('seeked', done)
      ok ? resolve() : reject(Error('Video seek timeout'))
    }
    const done = () => finish(true)
    const timer = setTimeout(() => finish(false), 6500)
    v.addEventListener('seeked', done, { once: true })
    v.currentTime = next
  })
}
function capture(v, limit) {
  const factor = Math.min(1, limit / Math.max(v.videoWidth, v.videoHeight))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(factor * v.videoWidth))
  c.height = Math.max(1, Math.round(factor * v.videoHeight))
  c.getContext('2d').drawImage(v, 0, 0, c.width, c.height)
  return c
}
async function detect(video, duration) {
  const n = Math.min(80, Math.max(3, Math.ceil(duration * 4)))
  let prev
  const changes = []
  for (let i = 0; i < n; i++) {
    const time = (duration * (i + 0.25)) / n
    await seek(video, time)
    const c = capture(video, 64)
    const rgba = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
    if (prev && prev.length === rgba.length) {
      let sum = 0
      for (let j = 0; j < rgba.length; j += 4)
        sum +=
          Math.abs(rgba[j] - prev[j]) +
          Math.abs(rgba[j + 1] - prev[j + 1]) +
          Math.abs(rgba[j + 2] - prev[j + 2])
      const delta = (sum * 4) / (3 * rgba.length)
      if (delta > 40) changes.push({ time: sec((i * duration) / n), delta })
    }
    prev = rgba
  }
  const cuts = [0]
  for (const hit of changes.sort((a, b) => b.delta - a.delta)) {
    if (cuts.length >= 8) break
    if (hit.time < duration - 0.25 && cuts.every((at) => Math.abs(at - hit.time) > 0.35))
      cuts.push(hit.time)
  }
  return cuts.sort((a, b) => a - b).map((start) => ({ start, text: '' }))
}

export function startStudio(opts) {
  const { form, p, t, dirty, request, report, setPhoto, esc } = opts
  const area = $('#clipArea'),
    input = $('#clipInput'),
    movie = $('#movie'),
    strip = $('#filmstrip'),
    notes = $('#shots'),
    status = $('#stageStatus')
  const body = form.elements.body
  const sampler = document.createElement('video')
  sampler.preload = 'auto'
  sampler.muted = true
  let video = p.video,
    shots = (p.shots || []).map((s) => ({ ...s })),
    duration = p.duration || p.seconds
  let url = '',
    file = null,
    live = true,
    working = false
  const mark = (msg) => {
    if (live) status.textContent = msg
  }
  const linked = () => !!(video || file)
  function block(flag) {
    working = flag
    area.querySelectorAll('button').forEach((b) => (b.disabled = flag))
    $('#pickClip').disabled = $('#unlink').disabled = flag
    $('#save').disabled = flag
  }
  function clear() {
    movie.pause()
    for (const v of [movie, sampler]) {
      v.removeAttribute('src')
      v.load()
    }
    if (url) URL.revokeObjectURL(url)
    url = ''
  }
  function refresh() {
    area.hidden = !linked()
    $('#unlink').hidden = !linked()
    $('#pickClip').lastChild.textContent = linked()
      ? t('更换视频', 'Replace video')
      : t('关联视频', 'Attach video')
  }
  function markActive() {
    const i = shots.findLastIndex((s) => s.start <= movie.currentTime + 0.001)
    for (const r of [strip, notes])
      Array.from(r.children).forEach((el, n) => el.classList.toggle('now', i === n))
  }
  movie.ontimeupdate = markActive
  const promptText = () => shots.map((s, i) => range(shots, i, duration) + 's  ' + s.text).join('\n')
  function write() {
    const value = promptText()
    if (!shots.some((s) => s.text.trim()))
      return mark(t('请先填写分镜或使用 AI 反推', 'Enter shot notes or generate suggestions first'))
    if (value.length > 40000)
      return mark(t('分镜合计超过 40000 字', 'Shot text exceeds 40,000 characters'))
    if (
      body.value.trim() &&
      body.value !== value &&
      !confirm(t('用当前分镜替换正文？', 'Replace the prompt with the shot list?'))
    )
      return
    body.value = value
    dirty()
    mark(t('已写入正文，保存后生效', 'Inserted. Save to keep changes.'))
  }
  async function draw() {
    if (!live) return
    block(true)

    notes.innerHTML = shots
      .map(
        (s, i) => `<div class="shotRow"><div class="tools">
   <button type="button" data-jump="${i}">${String(i + 1).padStart(2, '0')}　${range(shots, i, duration)}s</button>
   <div class="spacer"></div>${i ? `<button class="icon" type="button" title="${t('与前镜合并', 'Merge into previous')}" data-merge="${i}">${icon('minus', 15)}</button>` : ''}</div>
   <textarea rows="2" maxlength="2000" aria-label="${t('镜头', 'Shot')} ${i + 1}" data-note="${i}" placeholder="${t('主体、动作、运镜…', 'Subject, action, camera…')}">${esc(s.text)}</textarea></div>`,
      )
      .join('')
    strip.innerHTML = shots
      .map(
        (s, i) =>
          `<button type="button" data-jump="${i}"><img alt=""><span>${sec(s.start)}s</span></button>`,
      )
      .join('')
    $('#shotCount').textContent = t(
      `${shots.length} 镜 · ${sec(duration)} 秒`,
      `${shots.length} shots · ${sec(duration)}s`,
    )
    markActive()
    try {
      for (let i = 0; i < shots.length && live; i++) {
        const s = shots[i]
        await seek(sampler, s.start + Math.min(0.18, ((shots[i + 1]?.start ?? duration) - s.start) / 2))
        if (live)
          strip.children[i].querySelector('img').src = capture(sampler, 240).toDataURL(
            'image/jpeg',
            0.78,
          )
      }
    } catch {
      mark(t('部分缩略图提取失败，请检查视频格式', 'Some thumbnails failed. Check your codec.'))
    } finally {
      if (live) block(false)
    }
  }
  async function attach(src, newClip) {
    movie.src = src
    sampler.src = src
    refresh()
    block(true)
    try {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(Error()), 12000)
        sampler.onloadeddata = () => {
          clearTimeout(timer)
          resolve()
        }
        sampler.onerror = () => {
          clearTimeout(timer)
          reject(Error())
        }
      })
      if (!live) return
      if (
        !Number.isFinite(sampler.duration) ||
        sampler.duration <= 0 ||
        sampler.duration > 3600 ||
        !sampler.videoWidth
      )
        throw Error()
      if (newClip || !shots.length) {
        duration = sampler.duration
        shots = [{ start: 0, text: '' }]
        form.elements.seconds.value = Math.max(1, Math.round(duration))
        const gcd = (a, b) => (b ? gcd(b, a % b) : a)
        const w = sampler.videoWidth,
          h = sampler.videoHeight,
          g = gcd(w, h)
        const standard = [
          [16, 9],
          [9, 16],
          [4, 3],
          [3, 4],
          [1, 1],
          [21, 9],
        ].find(([x, y]) => Math.abs((w * y) / h / x - 1) < 0.006)
        if (standard) form.elements.ratio.value = standard.join(':')
        else if (w / g < 10000 && h / g < 10000) form.elements.ratio.value = `${w / g}:${h / g}`
      }
      await draw()
      if (newClip && live && !$('#drop img')) {
        await takeCover(sampler)
      }
      if (newClip && live) $('#studio').scrollIntoView({ block: 'nearest' })
      mark(t('拖动播放进度再切分，或检测明显的画面变化。', 'Scrub to split a shot or detect hard cuts.'))
    } catch {
      if (!live) return
      if (newClip) {
        clear()
        video = p.video
        file = null
        shots = (p.shots || []).map((s) => ({ ...s }))
        duration = p.duration || p.seconds
        refresh()
      }
      block(false)
      if (newClip && video) await attach('/clip/' + video, false)
      mark(
        t(
          '无法解码。请使用一小时内的 H.264 MP4 或 WebM。',
          'Cannot decode. Try an H.264 MP4 or WebM up to one hour.',
        ),
      )
    }
  }
  async function takeCover(v) {
    const blob = await new Promise((resolve) => capture(v, 1440).toBlob(resolve, 'image/jpeg', 0.95))
    if (live && blob) {
      await setPhoto(blob)
      mark(t('已将当前帧设为封面', 'Frame set as cover'))
    }
  }
  $('#pickClip').onclick = () => input.click()
  $('#videoShortcut').onclick = () =>
    linked() ? $('#studio').scrollIntoView({ block: 'nearest' }) : input.click()
  input.onchange = async () => {
    const next = input.files[0]
    input.value = ''
    if (!next || working) return
    if (!next.size || next.size > 128 * 1024 ** 2 || !/\.(mp4|webm)$/i.test(next.name))
      return mark(t('请选择 128 MB 以内的 MP4 或 WebM', 'Choose an MP4 or WebM up to 128 MB'))
    if (
      linked() &&
      !confirm(t('更换视频将重置分镜，继续吗？', 'Replacing the video resets the timeline. Continue?'))
    )
      return
    clear()
    file = next
    video = undefined
    dirty()
    url = URL.createObjectURL(file)
    if (!form.elements.title.value.trim())
      form.elements.title.value = next.name.replace(/\.[^/.]+$/, '').slice(0, 160)
    await attach(url, true)
  }
  $('#unlink').onclick = () => {
    if (
      !confirm(
        t('移除视频和分镜？正文和封面将保留。', 'Detach video and shots? The prompt and cover stay.'),
      )
    )
      return
    clear()
    video = undefined
    file = null
    shots = []
    refresh()
    dirty()
    mark('')
  }
  $('#coverFrame').onclick = () => takeCover(movie).catch(report)
  $('#saveFrame').onclick = () => {
    const a = document.createElement('a')
    a.download = 'framecue-' + sec(movie.currentTime) + 's.png'
    a.href = capture(movie, 4096).toDataURL('image/png')
    a.click()
    mark(t('已导出当前帧', 'Exported current frame'))
  }
  $('#writeShots').onclick = write
  $('#cut').onclick = async () => {
    movie.pause()
    const start = sec(movie.currentTime)
    if (
      shots.length >= 60 ||
      start >= duration - 0.05 ||
      shots.some((s) => Math.abs(s.start - start) < 0.05)
    )
      return mark(t('请在镜头内切分，最多 60 镜', 'Split inside a shot. Maximum 60 shots.'))
    shots.push({ start, text: '' })
    shots.sort((a, b) => a.start - b.start)
    dirty()
    await draw()
    notes.querySelector('.now')?.scrollIntoView({ block: 'nearest' })
  }
  notes.oninput = (e) => {
    if (e.target.dataset.note !== undefined) shots[Number(e.target.dataset.note)].text = e.target.value
    dirty()
  }
  strip.onclick = notes.onclick = async (e) => {
    const b = e.target.closest('button')
    if (!b || working) return
    if (b.dataset.jump !== undefined) {
      movie.pause()
      movie.currentTime = shots[+b.dataset.jump].start
      notes.children[+b.dataset.jump].scrollIntoView({ block: 'nearest' })
    }
    if (b.dataset.merge !== undefined) {
      const i = +b.dataset.merge
      const combined = [shots[i - 1].text, shots[i].text].filter(Boolean).join('\n')
      if (combined.length > 2000)
        return mark(t('合并超过 2000 字', 'Merged notes exceed 2,000 characters'))
      shots[i - 1].text = combined
      shots.splice(i, 1)
      dirty()
      await draw()
    }
  }
  $('#auto').onclick = async () => {
    if (
      (shots.length > 1 || shots[0].text) &&
      !confirm(t('重新检测将替换现有分镜，继续吗？', 'Replace current shots with detected cuts?'))
    )
      return
    block(true)
    mark(t('正在本机检测切镜…', 'Detecting cuts locally…'))
    try {
      shots = await detect(sampler, duration)
      if (!live) return
      dirty()
      await draw()
      mark(t('检测完成，请回看并手动调整。', 'Cuts estimated. Review and refine manually.'))
    } catch {
      if (live) {
        block(false)
        mark(t('检测失败，请手动切分', 'Detection failed. Split manually.'))
      }
    }
  }
  $('#improve').onclick = () => {
    const prompt = body.value.trim()
    if (!prompt || prompt.length > 16000) {
      body.focus()
      return report(Error(t('请填写 1–16000 字正文', 'Enter 1–16,000 characters')))
    }
    assistant(
      'improve',
      opts,
      () => ({ prompt }),
      (r) => {
        body.value = r.text
        dirty()
      },
    )
  }
  $('#reverse').onclick = () => {
    if (shots.length > 8)
      return mark(t('一次最多分析 8 镜，请先合并部分镜头。', 'Merge to 8 shots or fewer for analysis.'))
    movie.pause()
    assistant(
      'reverse',
      opts,
      async () => {
        const input = []
        for (let i = 0; i < shots.length; i++) {
          const start = shots[i].start,
            length = (shots[i + 1]?.start ?? duration) - start
          const frames = []
          for (const part of [0.16, 0.84]) {
            if (!live || !$('#aiPanel')?.open) throw Error('Cancelled')
            await seek(sampler, start + length * part)
            frames.push(capture(sampler, 448).toDataURL('image/jpeg', 0.78).split(',')[1])
          }
          input.push({ time: range(shots, i, duration), frames })
        }
        return { shots: input }
      },
      (r) => {
        shots.forEach((s, i) => {
          s.text = r.shots[i]
          notes.querySelector(`[data-note="${i}"]`).value = s.text
        })
        dirty()
        if (!body.value.trim()) write()
        else
          mark(
            t(
              '已更新分镜。点击「写入正文」可替换原文。',
              'Shot notes updated. Choose Use as prompt to replace the original.',
            ),
          )
      },
    )
  }
  refresh()
  if (video) attach('/clip/' + video, false)
  return {
    dispose() {
      live = false
      clear()
    },
    async save(change) {
      if (working) throw Error(t('请等待分镜处理完成', 'Wait for shot processing'))
      if (shots.length) Object.assign(change.doc, { shots, duration })
      if (video) change.doc.video = video
      if (!file) return request('change', change)
      const json = new TextEncoder().encode(JSON.stringify(change))
      const size = new DataView(new ArrayBuffer(4))
      size.setUint32(0, json.byteLength)
      return request('video', new Blob([size, json, file]))
    },
  }
}
