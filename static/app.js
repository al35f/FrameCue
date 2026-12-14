import { icon } from './icons.js'
import { startStudio, previewVideo, importPanel, studioMarkup } from './studio.js'

const $ = (selector) => document.querySelector(selector)
const root = $('#root'),
  modal = $('#modal'),
  viewer = $('#viewer')
let lang = localStorage.lang || (navigator.language.startsWith('zh') ? 'zh' : 'en')
const t = (zh, en) => (lang === 'zh' ? zh : en)
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c],
  )
const models = ['Seedance', 'Veo', 'Kling', 'Runway', 'Sora', 'Wan', 'Hailuo', 'Luma']
const categories = () =>
  new Map([
    ['film', t('电影叙事', 'Cinematic')],
    ['product', t('产品广告', 'Product')],
    ['travel', t('旅行风光', 'Travel')],
    ['nature', t('自然微距', 'Nature')],
    ['scifi', t('科幻世界', 'Sci-fi')],
    ['other', t('未分类', 'Unsorted')],
  ])
const category = (key) => categories().get(key) || key || categories().get('other')
const tags = (p) =>
  p.tags
    .split(/[,，]/)
    .map((a) => a.trim())
    .filter(Boolean)
const keys = (obj) => [...new Set(obj.filter(Boolean))]
const localized = (p) => (lang === 'en' && p.en ? { ...p, ...p.en } : p)
const art = (p) => '/image/' + p.image
const stamp = (p) => new Date(p.updated).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US')
const opt = (value, text, current) =>
  `<option value="${esc(value)}" ${current === value ? 'selected' : ''}>${esc(text)}</option>`
const btn = (action, symbol, text = '', cls = '', title = text) =>
  `<button type="button" data-a="${action}" class="${cls}" title="${esc(title)}" aria-label="${esc(title)}">${symbol ? icon(symbol) : ''}${esc(text)}</button>`
const ib = (a, s, label, c = '') => btn(a, s, '', 'icon ' + c, label)
let data = [],
  version = '',
  locationName = '',
  current = null,
  dirty = false,
  draftImage,
  busy = false
let page = 'all',
  group = '',
  model = '',
  order = 'recent',
  query = '',
  layout = localStorage.layout === 'list' ? 'list' : 'grid'
let toastTimer,
  stopped = false
let studio
const notify = (text) => {
  const el = $('#toast')
  el.textContent = text
  el.classList.add('shown')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.classList.remove('shown'), 3200)
}
async function request(route, body) {
  const opts = { headers: { 'X-FrameCue': '1' } }
  if (body !== undefined)
    Object.assign(opts, { method: 'POST', body: body instanceof Blob ? body : JSON.stringify(body) })
  const res = await fetch('/api/' + route, opts)
  if (!res.ok) {
    if (res.status === 502) {
      const info = (await res.json()).error
      throw Error(
        info === 'connection'
          ? t(
              '无法连接模型。请先启动本地服务，或检查网络。',
              'Model unavailable. Start a local server or check your connection.',
            )
          : info === 'format' || info === 'empty'
            ? t('未收到完整结果，请减少镜头或重试', 'Incomplete response. Use fewer shots or retry.')
            : t('模型服务返回错误，请检查模型和密钥。', 'Check the model and credentials. ') + info,
      )
    }
    const errors = {
      400: t('请检查字段、画幅格式或备份文件', 'Check the fields, aspect ratio or backup file'),
      409: t(
        '这条内容已在其他窗口更改，请先复制草稿再刷新',
        'Changed in another window. Copy your draft and refresh.',
      ),
      413: t('文件超过大小限制，请查看备份说明', 'File too large. See backup limits.'),
    }
    throw new Error(
      errors[res.status] ||
        t('操作失败，请检查本地存储', 'Could not complete action. Check local storage.'),
    )
  }
  return route === 'export' ? res.blob() : res.json()
}
function report(error) {
  const msg =
    error instanceof TypeError
      ? t('连接已断开，请重新启动 FrameCue', 'Disconnected. Restart FrameCue.')
      : error.message
  const host = modal.open ? modal : document.body
  host.append($('#toast'))
  notify(msg)
}
async function load() {
  const result = await request('library')
  data = result.items
  version = result.version
  locationName = result.location
  build()
}
function allCategories() {
  const map = categories()
  for (const p of data) if (p.category && !map.has(p.category)) map.set(p.category, p.category)
  return map
}
function build() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
  document.title = 'FrameCue · ' + t('AI 视频提示词库', 'AI Video Prompt Library')
  const list = data.filter((p) => !p.archived)
  const cats = [...allCategories()].filter(([v]) => list.some((p) => (p.category || 'other') === v))
  if (group && !cats.some(([key]) => key === group)) group = ''
  const used = keys(data.map((p) => p.model)).sort()
  if (!used.includes(model)) model = ''
  const nav = (name, symbol, title, n) =>
    `<button data-a="nav" data-key="${name}" class="nav ${!group && page === name ? 'active' : ''}">${icon(symbol)}<span>${title}</span><small>${n}</small></button>`
  root.innerHTML = `<div class="scrim" data-a="menu"></div><aside>
    <div class="brand"><img src="/logo.svg" width="34" alt="">FrameCue</div>
    <nav>
      <div class="section">${t('提示词库', 'LIBRARY')}</div>
      ${nav('all', 'grid', t('全部提示词', 'All prompts'), list.length)}
      ${nav('fav', 'heart', t('我的收藏', 'Favorites'), list.filter((p) => p.favorite).length)}
      ${nav('archive', 'archive', t('已归档', 'Archived'), data.length - list.length)}
      <div class="section categories">${t('分类', 'COLLECTIONS')}${ib('newgroup', 'plus', t('按新分类创建提示词', 'Create a prompt in a new collection'))}</div>
      ${cats.map(([key, title], idx) => `<button class="nav ${group === key ? 'active' : ''}" data-a="group" data-key="${esc(key)}"><i class="dot c${idx % 6}"></i><span>${esc(title)}</span><small>${list.filter((x) => (x.category || 'other') === key).length}</small></button>`).join('')}
    </nav>
    <div class="asideFoot">
      ${btn('batch', 'upload', t('批量导入', 'Bulk import'), 'nav')}
      ${btn('backup', 'database', t('数据与备份', 'Data & backup'), 'nav')}
      ${btn('guide', 'help', t('使用指南', 'Quick guide'), 'nav')}
      <div class="status"><i class="dot"></i>${t('本地存储', 'Local storage')}<span>v${esc(version)}</span>${ib('quit', 'power', t('退出程序', 'Quit app'))}</div>
    </div>
  </aside>
  <main><header>
    ${ib('menu', 'menu', t('菜单', 'Menu'), 'burger')}
    <div class="search">${icon('search', 20)}<input id="query" type="search" autocomplete="off" aria-label="${t('搜索', 'Search')}" placeholder="${t('搜索标题、提示词、标签…', 'Search titles, prompts, tags…')}" value="${esc(query)}"><kbd>Ctrl K</kbd></div>
    <div class="spacer"></div>
    ${btn('lang', 'globe', t('EN', '中文'), 'lang', t('切换到英文', 'Switch to Chinese'))}
    ${btn('new', 'plus', t('新建提示词', 'New prompt'), 'primary new')}
  </header>
  <section class="content"><div class="toolbar"><h1 id="heading"></h1><span id="count"></span><div class="spacer"></div>
    <div class="controls">
      <label class="select">${icon('fields', 16)}<select id="model" aria-label="${t('模型筛选', 'Filter by model')}">${opt('', t('全部模型', 'All models'), model)}${used.map((m) => opt(m, m, model)).join('')}</select>${icon('down', 13)}</label>
      <label class="select">${icon('sort', 16)}<select id="order" aria-label="${t('排序', 'Sort')}">${opt('recent', t('最近更新', 'Last edited'), order)}${opt('title', t('标题排序', 'By title'), order)}${opt('duration', t('时长优先', 'Longest'), order)}</select>${icon('down', 13)}</label>
      <div class="toggle">${ib('grid', 'grid', t('网格', 'Grid'), layout === 'grid' ? 'on' : '')}${ib('list', 'list', t('列表', 'List'), layout === 'list' ? 'on' : '')}</div>
    </div>
  </div><div id="cards"></div></section></main>`
  $('#query').oninput = (e) => {
    query = e.target.value
    render()
  }
  $('#model').onchange = (e) => {
    model = e.target.value
    render()
  }
  $('#order').onchange = (e) => {
    order = e.target.value
    render()
  }
  render()
}
function render() {
  const terms = query.toLowerCase().trim().split(/\s+/)
  const items = data.map(localized).filter((p) => {
    if ((page === 'archive') !== p.archived || (page === 'fav' && !p.favorite)) return false
    if ((group && (p.category || 'other') !== group) || (model && p.model !== model)) return false
    const text = [
      p.title,
      p.tags,
      p.model,
      p.body,
      p.negative,
      p.ratio,
      category(p.category),
      ...(p.shots || []).map((s) => s.text),
    ]
      .join(' ')
      .toLowerCase()
    return terms.every((q) => text.includes(q))
  })
  if (order === 'title') items.sort((a, b) => a.title.localeCompare(b.title, lang))
  if (order === 'duration') items.sort((a, b) => b.seconds - a.seconds)
  $('#heading').textContent = group
    ? category(group)
    : {
        all: t('全部提示词', 'All prompts'),
        fav: t('我的收藏', 'Favorites'),
        archive: t('已归档', 'Archived'),
      }[page]
  $('#count').textContent = items.length
  const cards = $('#cards')
  cards.className = layout
  cards.innerHTML =
    items
      .map(
        (p) => `<article data-id="${p.id}">
    <button class="hit" data-a="detail" aria-label="${esc(p.title)}"></button>
    <div class="cover">${p.image ? `<img loading="lazy" src="${art(p)}" alt="">` : `<span class="placeholder">${icon('frame', 44)}</span>`}
      <div class="time">${icon(p.video ? 'frame' : 'clock', 13)} ${p.seconds}s <b></b> ${esc(p.ratio)}${p.video ? ' · ' + t('视频', 'Video') : ''}</div>
    </div>
    ${ib('fav', 'heart', p.favorite ? t('取消收藏', 'Unfavorite') : t('收藏', 'Favorite'), 'heart ' + (p.favorite ? 'loved' : ''))}
    <div class="info"><h2>${esc(p.title)}</h2>
      <p>${esc(p.body.replace(/\{\{[^|{}]+\|([^{}]+)\}\}/g, '$1'))}</p>
      <div class="chips">${p.model ? `<span class="model">${esc(p.model)}</span>` : ''}${tags(p)
        .slice(0, 2)
        .map((tag) => `<span>${esc(tag)}</span>`)
        .join('')}</div>
    </div>
    ${ib('copy', 'copy', t('复制提示词', 'Copy prompt'), 'copy')}
  </article>`,
      )
      .join('') ||
    `<div class="empty">${icon('folder', 38)}<h2>${t('这里还没有提示词', 'No prompts here')}</h2>${query || model ? btn('clear', 'search', t('清除筛选', 'Clear filters')) : btn('new', 'plus', t('新建提示词', 'New prompt'), 'primary')}</div>`
}

function openModal(title, body, footer = '', wide = false) {
  studio?.dispose()
  studio = null
  document.body.append($('#toast'))
  modal.className = wide ? 'wide' : ''
  modal.innerHTML = `<div class="dialogHead"><h2 id="dialogTitle">${esc(title)}</h2>${ib('close', 'close', t('关闭', 'Close'))}</div>
    <div class="dialogBody">${body}</div>${footer ? `<footer>${footer}</footer>` : ''}`
  if (!modal.open) modal.showModal()
  $('.dialogBody').scrollTop = 0
  dirty = false
}
function closeModal() {
  if (dirty && !confirm(t('放弃未保存的修改？', 'Discard unsaved changes?'))) return
  dirty = false
  studio?.dispose()
  studio = null
  modal.querySelectorAll('video').forEach((v) => v.pause())
  document.body.append($('#toast'))
  modal.close()
}
const fieldsRE = /\{\{([^{}|\n]{1,60})(?:\|([^{}\n]{0,200}))?\}\}/g
function fill(text) {
  const fields = new Map(
    [...modal.querySelectorAll('[data-var]')].map((el) => [el.dataset.var, el.value]),
  )
  return text.replace(
    fieldsRE,
    (_, name, value) => fields.get(name)?.trim() || value || '{{' + name + '}}',
  )
}
function detail(p) {
  current = p
  const vars = new Map()
  for (const m of (p.body + '\n' + p.negative).matchAll(fieldsRE)) vars.set(m[1], m[2] || '')
  openModal(
    p.title,
    `<div class="split">
    <div>${p.image ? `<button data-a="expand" class="preview" aria-label="${t('查看大图', 'View image')}" title="${t('查看大图', 'View image')}"><img src="${art(p)}" alt="${esc(p.title)}">${icon('expand')}</button>` : ''}
      <div id="mediaDetail"></div>
      <div class="meta">${[category(p.category), p.model, p.ratio, p.seconds + 's'].filter(Boolean).map(esc).join('　·　')}</div>
      <div class="chips">${tags(p)
        .map((tag) => `<span>${esc(tag)}</span>`)
        .join('')}</div>
      ${vars.size ? `<h3>${t('模板变量', 'Template fields')}</h3>${[...vars].map(([name, def]) => `<label class="variable">${esc(name)}<input data-var="${esc(name)}" value="${esc(def)}" maxlength="300"></label>`).join('')}` : ''}
    </div>
    <div><h3>${t('提示词', 'Prompt')}</h3><div id="positive" class="text"></div>
      ${p.negative ? `<h3>${t('反向提示词', 'Negative prompt')}</h3><div id="negative" class="text"></div>` : ''}
    </div>
  </div>`,
    ib('history', 'history', t('历史版本', 'History')) +
      ib('archived', 'archive', p.archived ? t('移出归档', 'Unarchive') : t('归档', 'Archive')) +
      (p.archived ? ib('delete', 'trash', t('永久删除', 'Delete permanently'), 'danger') : '') +
      ib('duplicate', 'plus', t('另存为新提示词', 'Duplicate')) +
      '<div class="spacer"></div>' +
      btn('edit', 'edit', t('编辑', 'Edit')) +
      btn('filled', 'copy', t('复制提示词', 'Copy prompt'), 'primary'),
    true,
  )
  function preview() {
    $('#positive').textContent = fill(p.body)
    if ($('#negative')) $('#negative').textContent = fill(p.negative)
  }
  previewVideo(p, $('#mediaDetail'), t, esc)
  modal.querySelectorAll('[data-var]').forEach((el) => (el.oninput = preview))
  preview()
}
async function copyPrompt(p, live = false) {
  const replace = (text) => (live ? fill(text) : text.replace(fieldsRE, (m, k, d) => d || m))
  const text =
    replace(p.body) +
    (p.negative ? '\n\n' + t('反向提示词：', 'Negative prompt: ') + replace(p.negative) : '')
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ;(modal.open ? modal : document.body).append(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    if (!ok) throw Error(t('复制失败，请手动选择正文', 'Select the prompt and copy it manually.'))
  }
  ;(modal.open ? modal : document.body).append($('#toast'))
  notify(t('提示词已复制', 'Prompt copied'))
}

function edit(p = {}, duplicate = false, newGroup = false) {
  current = duplicate ? null : p
  draftImage = undefined
  const title = p.title ? (duplicate ? p.title.slice(0, 148) + t(' 副本', ' copy') : p.title) : ''
  const groupName = newGroup ? '' : p.category || group ? category(p.category || group) : ''
  const field = (key, text, defaultValue, limit, attrs = '') =>
    `<label>${text}<input name="${key}" value="${esc(defaultValue)}" maxlength="${limit}" ${attrs}></label>`
  openModal(
    p.id && !duplicate ? t('编辑提示词', 'Edit prompt') : t('新建提示词', 'New prompt'),
    `
    <form id="editor" class="split">
    <div class="stack">
      <label>${t('参考画面', 'Reference frame')}</label>
      <button type="button" id="drop" data-a="pick">${p.image ? `<img src="${art(p)}" alt="">` : dropText()}</button>
      <input id="file" type="file" accept="image/jpeg,image/webp,image/png" hidden>
      <div class="photoActions">${btn('pick', 'photo', t('选择图片', 'Choose image'))}${ib('remove', 'trash', t('移除图片', 'Remove image'))}</div>
      ${field('category', t('分类', 'Collection'), groupName, 50, `list="collections" placeholder="${t('选择或输入新分类', 'Choose or enter a name')}"`)}
      <datalist id="collections">${[...allCategories().values()].map((c) => opt(c, c)).join('')}</datalist>
      ${field('model', t('视频模型', 'Video model'), p.model || model, 64, `list="modelNames" placeholder="${t('选择或输入模型', 'Choose or type a model')}"`)}
      <datalist id="modelNames">${keys([...models, ...data.map((x) => x.model)])
        .map((m) => opt(m, m))
        .join('')}</datalist>
      <div class="row">${field('ratio', t('画幅', 'Aspect ratio'), p.ratio || '16:9', 12, 'required list="ratios" pattern="[1-9][0-9]{0,3}:[1-9][0-9]{0,3}"')}
        ${field('seconds', t('时长（秒）', 'Seconds'), p.seconds || 10, 4, 'required type="number" min="1" max="3600"')}</div>
      <datalist id="ratios">${['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'].map((r) => opt(r, r)).join('')}</datalist>
    </div>
    <div class="stack">
      ${field('title', t('标题 *', 'Title *'), title, 160, 'required')}
      <label>${t('提示词 *', 'Prompt *')}<textarea name="body" required maxlength="40000" rows="8" placeholder="${t('描述首帧、动作、镜头和转场…', 'Describe the first frame, action and camera movement…')}">${esc(p.body)}</textarea></label>
      <div class="aiLine"><small>${t('变量示例 {{主体|白猫}}', 'Variable {{subject|white cat}}')}</small>
      <button type="button" id="improve">${icon('spark', 16)} ${t('AI 优化', 'Improve')}</button></div>
      <label>${t('反向提示词', 'Negative prompt')}<textarea name="negative" maxlength="8000" rows="2">${esc(p.negative)}</textarea></label>
      ${field('tags', t('标签', 'Tags'), p.tags, 300, `placeholder="${t('用逗号分隔，例如 微距，慢动作', 'Separate tags with commas')}"`)}
      ${p.en ? `<small>${t('保存后，这条示例将只保留当前语言。', 'Saving this sample keeps the displayed language only.')}</small>` : ''}
    </div>${studioMarkup(t)}</form>`,
    `<button id="videoShortcut" type="button">${icon('frame')}${t('视频与分镜', 'Video & shots')}</button><div class="spacer"></div>` +
      btn('close', '', t('取消', 'Cancel')) +
      `<button id="save" class="primary" form="editor">${icon('check')}${t('保存提示词', 'Save prompt')}</button>`,
    true,
  )
  const form = $('#editor')
  studio = startStudio({
    p,
    form,
    t,
    esc,
    lang,
    request,
    setPhoto,
    dirty: () => {
      dirty = true
    },
    report,
  })
  form.oninput = () => {
    dirty = true
  }
  form.onsubmit = async (e) => {
    e.preventDefault()
    if (busy || $('#save').disabled) return
    busy = true
    try {
      const doc = Object.fromEntries(new FormData(form))
      doc.seconds = Number(doc.seconds)
      doc.category =
        [...allCategories()].find(([key, name]) => doc.category.trim() === name)?.[0] ||
        doc.category.trim() ||
        'other'
      doc.favorite = duplicate ? false : !!p.favorite
      doc.archived = duplicate ? false : !!p.archived
      if (!doc.title.trim() || !doc.body.trim())
        throw Error(t('请输入标题和正文', 'Enter a title and prompt'))
      if (duplicate && p.image && draftImage === undefined) {
        const r = await fetch(art(p))
        if (!r.ok) throw Error(t('图片读取失败', 'Image unavailable'))
        draftImage = await encode(await r.blob())
      }
      await studio.save({
        action: 'save',
        id: current?.id,
        rev: current?.rev,
        doc,
        photo: draftImage,
      })
      dirty = false
      closeModal()
      group = query = model = ''
      page = doc.archived ? 'archive' : 'all'
      order = 'recent'
      await load()
      notify(t('已保存到本机', 'Saved locally'))
    } catch (err) {
      report(err)
    } finally {
      busy = false
    }
  }
  const drop = $('#drop')
  drop.ondragover = (e) => {
    e.preventDefault()
    drop.classList.add('drag')
  }
  drop.ondragleave = () => drop.classList.remove('drag')
  drop.ondrop = (e) => {
    e.preventDefault()
    drop.classList.remove('drag')
    setPhoto(e.dataTransfer.files[0])
  }
  $('#file').onchange = (e) => setPhoto(e.target.files[0])
  form.elements[newGroup ? 'category' : 'title'].focus()
}
function dropText() {
  return (
    icon('photo', 28) +
    `<span>${t('拖入、粘贴或选择图片', 'Drop, paste or choose an image')}</span><small>JPG / PNG / WebP · 15 MB</small>`
  )
}
function encode(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result.split(',')[1])
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}
async function setPhoto(file) {
  const save = $('#save')
  if (!file || !save || save.disabled) return
  save.disabled = true
  try {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 15 * 1024 * 1024)
      throw Error(
        t('请选择 15 MB 以内的 JPG、PNG 或 WebP 图片', 'Choose a JPG, PNG or WebP up to 15 MB'),
      )
    const img = await createImageBitmap(file)
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 1440 / Math.max(img.width, img.height))
    canvas.width = Math.max(1, Math.round(img.width * scale))
    canvas.height = Math.max(1, Math.round(img.height * scale))
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
    img.close()
    const url = canvas.toDataURL('image/webp', 0.85)
    if (!url.startsWith('data:image/webp') || url.length > 2796200)
      throw Error(t('图片转换失败，请换一张较小的图片', 'Try a smaller image in Chrome or Edge'))
    if (!save.isConnected) return
    draftImage = url.split(',')[1]
    $('#drop').innerHTML = `<img alt="" src="${url}">`
    dirty = true
  } catch (err) {
    report(err)
  } finally {
    save.disabled = false
  }
}
async function historyView() {
  const entries = (await request('history/' + current.id)).map(localized)
  openModal(
    t('历史版本', 'Version history'),
    entries
      .map(
        (
          p,
          i,
        ) => `<details ${!i ? 'open' : ''}><summary>${esc(stamp(p))} · ${esc(p.title)} ${i ? '' : t('（当前）', '(current)')}</summary>
      <div class="text">${esc(p.body)}\n${esc(p.negative)}</div>
      ${i ? `<button data-a="restore" data-rev="${p.rev}">${t('恢复此版本', 'Restore this version')}</button>` : ''}</details>`,
      )
      .join(''),
    btn('back', '', t('返回详情', 'Back')),
  )
}
function backup() {
  openModal(
    t('数据与备份', 'Data & backup'),
    `<div class="help">
    <h3>${t('本机数据库', 'Local database')}</h3><code>${esc(locationName)}</code>
    <p>${t('ZIP 含当前提示词、归档、图片、分镜和视频原文件，不含历史版本。导入仅新增，遇到相同 ID 会跳过。请妥善保管未加密的文件。', 'ZIP includes current and archived prompts, images, shots and original videos. History is excluded. Import adds missing IDs and skips existing ones. Keep unencrypted files private.')}</p>
    <p>${t('只支持 FrameCue 导出的原始 ZIP，最大 256 MB。完整迁移请退出程序后复制数据库。', 'Use original FrameCue ZIP files up to 256 MB. To migrate with history, quit and copy the database.')}</p>
    <input hidden id="zip" type="file" accept=".zip"></div>`,
    btn('import', 'upload', t('导入 ZIP', 'Import ZIP')) +
      btn('export', 'download', t('导出备份', 'Export backup'), 'primary'),
  )
  $('#zip').onchange = async (e) => {
    const file = e.target.files[0]
    if (!file || busy) return
    busy = true
    try {
      if (file.size > 256 * 1024 ** 2) throw Error(t('文件超过 256 MB', 'File exceeds 256 MB'))
      const result = await request('import', file)
      closeModal()
      await load()
      notify(
        t(
          `新增 ${result.added} 条，跳过 ${result.skipped} 条`,
          `Added ${result.added}, skipped ${result.skipped}`,
        ),
      )
    } catch (err) {
      report(err)
    } finally {
      busy = false
    }
  }
}
function guide() {
  const tips = [
    [
      t('开始使用', 'Getting started'),
      t(
        '内置六条可编辑示例。点击画面查看详情，点击爱心收藏。新建时可以直接输入新的分类或模型名。',
        'Explore the six editable samples. Open a card to see details, or click its heart to favorite. Type your own collection or model when creating a prompt.',
      ),
    ],
    [
      t('查找与复制', 'Find and copy'),
      t(
        '按 Ctrl K 聚焦搜索框，多个词用空格分隔。卡片复制按钮使用变量默认值，详情页可先修改变量。反向提示词一并复制。',
        'Ctrl K focuses search. Separate terms with spaces. Copy a card with defaults or fill variables in detail view. Negative prompts are included.',
      ),
    ],
    [
      t('编辑与恢复', 'Edit and restore'),
      t(
        '编辑时可粘贴图片，按 Ctrl Enter 保存。历史保留之前的 20 个版本。先归档，再从归档中永久删除。',
        'Paste images in the editor. Press Ctrl Enter to save. History keeps 20 earlier revisions. Archive before deleting permanently.',
      ),
    ],
    [
      t('离线使用', 'Working offline'),
      t(
        '提示词和视频保存在本机。点击「视频与分镜」关联视频、检测切镜、导出帧。AI 功能需先启动本地模型，或选择 OpenAI API 并填密钥。云端只在点击生成建议时发送相应的文字或采样帧。请定期备份。默认启动时，关闭所有页面约 3 分钟后程序自动退出。',
        'Use Video & shots to link a clip, detect cuts or export frames. For AI, start your own local model or enter an OpenAI key. Cloud mode sends text or sampled frames only on Generate. Back up regularly. In normal mode it exits about three minutes after all tabs close.',
      ),
    ],
  ]
  openModal(
    t('使用指南', 'Quick guide'),
    '<div class="help">' + tips.map(([k, v]) => `<h3>${k}</h3><p>${v}</p>`).join('') + '</div>',
  )
}

async function action(el) {
  const a = el.dataset.a
  const key = el.closest('article')?.dataset.id
  const p = key ? localized(data.find((p) => p.id === key)) : current
  if (a === 'menu') return root.classList.toggle('menuOpen')
  if (a === 'nav' || a === 'group') {
    page = a === 'nav' ? el.dataset.key : 'all'
    group = a === 'group' ? el.dataset.key : ''
    query = model = ''
    root.classList.remove('menuOpen')
    build()
    window.scrollTo(0, 0)
  }
  if (a === 'clear') {
    query = model = ''
    build()
  }
  if (a === 'grid' || a === 'list') {
    localStorage.layout = layout = a
    build()
  }
  if (a === 'lang') {
    localStorage.lang = lang = t('en', 'zh')
    build()
  }
  if (a === 'detail') detail(p)
  if (a === 'back') detail(current)
  if (a === 'copy' || a === 'filled') return copyPrompt(p, a === 'filled')
  if (a === 'new' || a === 'newgroup') {
    root.classList.remove('menuOpen')
    edit({}, false, a === 'newgroup')
  }
  if (a === 'edit' || a === 'duplicate') edit(p, a === 'duplicate')
  if (a === 'expand') {
    viewer.innerHTML = `<img src="${art(p)}" alt="${esc(p.title)}">${ib('shrink', 'close', t('关闭', 'Close'))}`
    viewer.showModal()
  }
  if (a === 'shrink') viewer.close()
  if (a === 'pick') $('#file').click()
  if (a === 'remove' && !$('#save').disabled) {
    draftImage = null
    $('#drop').innerHTML = dropText()
    dirty = true
  }
  if (a === 'close') closeModal()
  if (a === 'history') await historyView()
  if (['fav', 'archived', 'restore', 'delete'].includes(a)) {
    if (
      a === 'delete' &&
      !confirm(t('永久删除该提示词和它的历史版本？', 'Permanently delete the prompt and its history?'))
    )
      return
    await request('change', {
      id: p.id,
      rev: p.rev,
      action: a === 'fav' ? 'favorite' : a,
      fromRev: Number(el.dataset.rev),
    })
    closeModal()
    await load()
    if (a === 'restore') detail(localized(data.find((item) => item.id === p.id)))
    if (a === 'archived') notify(p.archived ? t('已移出归档', 'Unarchived') : t('已归档', 'Archived'))
  }
  if (a === 'guide') guide()
  if (a === 'batch') {
    root.classList.remove('menuOpen')
    importPanel({
      t,
      esc,
      request,
      openModal,
      closeModal,
      report,
      notify,
      done: async () => {
        group = query = model = ''
        page = 'all'
        order = 'recent'
        await load()
      },
    })
  }
  if (a === 'backup') backup()
  if (a === 'import') $('#zip').click()
  if (a === 'export') {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(await request('export'))
    link.download = 'FrameCue-' + new Date().toISOString().slice(0, 10) + '.zip'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    closeModal()
  }
  if (
    a === 'quit' &&
    confirm(
      t(
        '退出本地服务？请先保存其他窗口的修改。',
        'Stop the local server? Save work in other windows first.',
      ),
    )
  ) {
    await request('stop', {})
    stopped = true
    root.innerHTML = `<div class="empty"><h2>${t('已退出，可以关闭本页。', 'App stopped. You can close this tab.')}</h2></div>`
  }
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]')
  if (el && !busy) action(el).catch(report)
})
modal.oncancel = (e) => {
  e.preventDefault()
  if (!busy) closeModal()
}
viewer.onclick = () => viewer.close()
window.addEventListener('beforeunload', (e) => {
  if (dirty) {
    e.preventDefault()
    e.returnValue = true
  }
})
document.addEventListener('paste', (e) => {
  if (modal.open && $('#editor') && e.clipboardData.files.length) {
    e.preventDefault()
    setPhoto(e.clipboardData.files[0])
  }
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !modal.open) root.classList.remove('menuOpen')
  if (e.metaKey || e.ctrlKey) {
    if (e.key.toLowerCase() === 'k' && !modal.open) {
      e.preventDefault()
      $('#query')?.focus()
    }
    if (e.key === 'Enter' && modal.open && $('#editor') && !$('#aiPanel')?.open) {
      e.preventDefault()
      $('#editor').requestSubmit()
    }
  }
})
setInterval(() => {
  if (!stopped) request('ping').catch(report)
}, 45000)
load().catch(report)
