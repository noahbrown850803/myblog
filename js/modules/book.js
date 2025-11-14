import { fetchJson } from '../services/dataService.js';
import { getItem, setItem } from '../services/storageService.js';

const BOOK_OVERRIDES_KEY = 'books:overrides';
const SEEDED_FLAG_KEY = 'books:seeded';

/**
 * 初始化书的笔记页面：加载书籍与笔记，绑定事件
 * @returns {Promise<void>} 初始化完成
 * @throws {Error} 当数据加载或渲染出现不可恢复错误时抛出异常
 */
export async function initBookPage() {
  const bookId = getQueryParam('book');
  const titleEl = document.getElementById('book-title');
  const metaEl = document.getElementById('book-meta');
  const editLink = document.getElementById('edit-book-link');
  const inputEl = document.getElementById('note-input');
  const addBtn = document.getElementById('add-note-btn');
  const listEl = document.getElementById('notes-list');
  if (!titleEl || !metaEl || !inputEl || !addBtn || !listEl) return;

  await ensureSeedData();
  const seedBooks = await safeFetchBooks();
  const book = mergeBook(seedBooks.find(b => b.id === bookId) || null, getBookOverrides()[bookId]);
  if (!book) {
    titleEl.textContent = '书籍';
    metaEl.textContent = '未找到书籍';
    return;
  }
  titleEl.textContent = book.title;
  metaEl.textContent = [book.author, book.category].filter(Boolean).join(' · ');
  if (editLink) editLink.href = `./book-edit.html?book=${book.id}`;

  renderNotesList(listEl, book.id, await loadMergedNotes(book.id));

  addBtn.addEventListener('click', async () => {
    const content = String(inputEl.value || '').trim();
    if (!content) return;
    await createNote(book.id, content);
    inputEl.value = '';
    renderNotesList(listEl, book.id, await loadMergedNotes(book.id));
  });
  inputEl.addEventListener('keydown', async (e) => {
    if (e.key === 'Enter') {
      const content = String(inputEl.value || '').trim();
      if (!content) return;
      await createNote(book.id, content);
      inputEl.value = '';
      renderNotesList(listEl, book.id, await loadMergedNotes(book.id));
    }
  });
}

/**
 * 渲染笔记列表，提供编辑与删除操作
 * @param {HTMLElement} container 容器元素
 * @param {string} bookId 书籍 ID
 * @param {Array} notes 合并后的笔记列表
 * @returns {void}
 */
export function renderNotesList(container, bookId, notes) {
  const items = Array.isArray(notes) ? notes.slice().sort((a, b) => (new Date(b.updatedAt).getTime()) - (new Date(a.updatedAt).getTime())) : [];
  container.innerHTML = '';
  if (!items.length) {
    container.innerHTML = '<li>暂无笔记</li>';
    return;
  }
  items.forEach(n => {
    const li = document.createElement('li');
    const time = formatChinaDate(n.createdAt);
    li.className = 'note-item';
    li.innerHTML = `
      <div>
        <a href="./note.html?book=${bookId}&note=${n.id}" aria-label="查看笔记">${escapeHtml(n.content)}</a>
        <small class="muted"> ${time}</small>
      </div>
      <div class="note-actions">
        <button type="button" class="btn btn-secondary" data-act="edit">编辑</button>
        <button type="button" class="btn btn-secondary" data-act="delete">删除</button>
      </div>
    `;
    const editBtn = li.querySelector('button[data-act="edit"]');
    const delBtn = li.querySelector('button[data-act="delete"]');
    editBtn?.addEventListener('click', async () => {
      const newContent = prompt('编辑笔记内容', n.content);
      if (newContent == null) return;
      await updateNote(bookId, n.id, String(newContent));
      renderNotesList(container, bookId, await loadMergedNotes(bookId));
    });
    delBtn?.addEventListener('click', async () => {
      const ok = confirm('确认删除该笔记？');
      if (!ok) return;
      await deleteNote(bookId, n.id);
      renderNotesList(container, bookId, await loadMergedNotes(bookId));
    });
    container.appendChild(li);
  });
}

/**
 * 新增笔记（时间自动为当前中国时间，用户不可修改）
 * @param {string} bookId 书籍 ID
 * @param {string} content 笔记内容文本
 * @returns {Promise<Object>} 新增后的笔记对象
 */
export async function createNote(bookId, content) {
  const nowIso = chinaNowIso();
  const note = {
    id: makeId(),
    bookId,
    content,
    createdAt: nowIso,
    updatedAt: nowIso
  };
  const overlay = getNotesOverlay(bookId);
  overlay.added.push(note);
  setNotesOverlay(bookId, overlay);
  return note;
}

/**
 * 编辑笔记内容（时间不可编辑，更新 updatedAt）
 * @param {string} bookId 书籍 ID
 * @param {string} noteId 笔记 ID
 * @param {string} content 新的内容
 * @returns {Promise<Object>} 更新后的覆盖对象
 */
export async function updateNote(bookId, noteId, content) {
  const overlay = getNotesOverlay(bookId);
  overlay.updated[noteId] = { content, updatedAt: chinaNowIso() };
  setNotesOverlay(bookId, overlay);
  return overlay.updated[noteId];
}

/**
 * 删除笔记（静态与新增笔记均支持删除）
 * @param {string} bookId 书籍 ID
 * @param {string} noteId 笔记 ID
 * @returns {Promise<void>} 完成删除
 */
export async function deleteNote(bookId, noteId) {
  const overlay = getNotesOverlay(bookId);
  if (!overlay.deleted.includes(noteId)) overlay.deleted.push(noteId);
  // 同时移除可能存在的新增条目
  overlay.added = overlay.added.filter(n => n.id !== noteId);
  setNotesOverlay(bookId, overlay);
}

/**
 * 加载并合并笔记（静态种子 + 覆盖层）
 * @param {string} bookId 书籍 ID
 * @returns {Promise<Array>} 合并后的笔记列表
 */
export async function loadMergedNotes(bookId) {
  const book = (await safeFetchBooks()).find(b => b.id === bookId);
  const base = Array.isArray(book?.notes) ? book.notes : [];
  const overlay = getNotesOverlay(bookId);
  const deleted = new Set(overlay.deleted);
  const byId = new Map(base.filter(n => !deleted.has(n.id)).map(n => [n.id, { ...n }]));
  // 覆盖更新
  Object.entries(overlay.updated).forEach(([id, patch]) => {
    if (byId.has(id)) byId.set(id, { ...byId.get(id), ...patch });
  });
  // 新增
  overlay.added.forEach(n => {
    if (!deleted.has(n.id)) byId.set(n.id, { ...n });
  });
  return Array.from(byId.values());
}

/**
 * 生成并确保初次运行有 20 本书与每本 ≥10 条笔记
 * @returns {Promise<void>} 完成种子覆盖
 */
export async function ensureSeedData() {
  const seeded = getItem(SEEDED_FLAG_KEY);
  if (seeded) return;
  const books = await safeFetchBooks();
  const need = Math.max(0, 20 - books.length);
  const extra = Array.from({ length: need }).map((_, i) => makeSampleBook(`b_extra_${i+1}`));
  const merged = books.concat(extra);
  // 为每本书至少补足 10 条笔记到覆盖层
  for (const b of merged) {
    const overlay = getNotesOverlay(b.id);
    const baseCount = Array.isArray(b.notes) ? b.notes.length : 0;
    const addedNeed = Math.max(0, 10 - (baseCount + overlay.added.length));
    for (let i = 0; i < addedNeed; i++) {
      overlay.added.push(makeSampleNote(b.id, i));
    }
    setNotesOverlay(b.id, overlay);
  }
  // 保存覆盖的书本信息（若需要可扩展，这里仅标记 seeded）
  setItem(SEEDED_FLAG_KEY, true);
}

/**
 * 安全读取书单种子
 * @returns {Promise<Array>} 书籍列表；失败返回空数组
 */
export async function safeFetchBooks() {
  try {
    const data = await fetchJson('../assets/data/books.json');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

/**
 * 读取书本覆盖层并与种子合并
 * @param {Object|null} base 种子书本对象
 * @param {Object|undefined} override 覆盖对象
 * @returns {Object|null} 合并后的书本对象；找不到返回 null
 */
export function mergeBook(base, override) {
  if (!base && !override) return null;
  return { ...(base || {}), ...(override || {}) };
}

/**
 * 获取所有书本的覆盖字典
 * @returns {Object} 覆盖字典 { [bookId]: partial }
 */
export function getBookOverrides() {
  return getItem(BOOK_OVERRIDES_KEY) || {};
}

/**
 * 保存某书本覆盖
 * @param {string} bookId 书籍 ID
 * @param {Object} partial 覆盖的字段
 * @returns {void}
 */
export function saveBookOverride(bookId, partial) {
  const dict = getBookOverrides();
  dict[bookId] = { ...(dict[bookId] || {}), ...(partial || {}) };
  setItem(BOOK_OVERRIDES_KEY, dict);
}

/**
 * 获取某书籍的笔记覆盖层结构
 * @param {string} bookId 书籍 ID
 * @returns {{added:Array, updated:Object, deleted:Array}} 覆盖层对象
 */
export function getNotesOverlay(bookId) {
  const raw = getItem(`notes:${bookId}`);
  const obj = raw && typeof raw === 'object' ? raw : {};
  return {
    added: Array.isArray(obj.added) ? obj.added : [],
    updated: obj.updated && typeof obj.updated === 'object' ? obj.updated : {},
    deleted: Array.isArray(obj.deleted) ? obj.deleted : []
  };
}

/**
 * 保存某书籍的笔记覆盖层
 * @param {string} bookId 书籍 ID
 * @param {{added:Array, updated:Object, deleted:Array}} overlay 覆盖层对象
 * @returns {void}
 */
export function setNotesOverlay(bookId, overlay) {
  setItem(`notes:${bookId}`, overlay);
}

/**
 * 生成中国时区的当前时间 ISO 字符串（含 +08:00）
 * @returns {string} ISO 字符串
 */
export function chinaNowIso() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false
  }).formatToParts(now);
  const get = (type) => parts.find(p => p.type === type)?.value || '';
  const yyyy = get('year');
  const mm = get('month');
  const dd = get('day');
  const hh = get('hour');
  const mi = get('minute');
  const ss = get('second');
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}+08:00`;
}

/**
 * 时间格式化为中国时区字符串
 * @param {string|number|Date} input 输入时间
 * @returns {string} YYYY-MM-DD HH:mm:SS
 * @throws {Error} 非法时间抛出异常
 */
export function formatChinaDate(input) {
  const d = input instanceof Date ? input : new Date(input);
  if (isNaN(d.getTime())) throw new Error('非法时间输入');
  const parts = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false
  }).formatToParts(d);
  const get = (type) => parts.find(p => p.type === type)?.value || '';
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}:${get('second')}`;
}

/**
 * 生成示例书籍
 * @param {string} id 书籍 ID
 * @returns {Object} 书籍对象
 */
export function makeSampleBook(id) {
  const cats = ['小说','历史','科技','心理','管理','文学','传记'];
  const titles = ['晨读笔记','思辨之旅','系统之美','人类故事','算法与人生','观念与认知','时间的秩序','写作之道'];
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  return {
    id,
    title: `${pick(titles)} ${Math.floor(Math.random()*100)}`,
    author: '佚名',
    cover: '',
    category: pick(cats),
    notes: []
  };
}

/**
 * 生成示例笔记
 * @param {string} bookId 书籍 ID
 * @param {number} i 序号用于差异化
 * @returns {Object} 笔记对象
 */
export function makeSampleNote(bookId, i) {
  const corpus = [
    '今天读到一段很触动的论述，决定记录下来。',
    '作者对结构的把握很有启发性，值得反复琢磨。',
    '把复杂问题拆解后再合并，清晰度显著提升。',
    '用生活中的例子帮助理解抽象概念，更接地气。',
    '记下关键术语与其关系图，后续复习更高效。',
    '提出的反例提醒我不要过度归纳，保持警觉。',
    '读到这里恍然大悟，之前卡住的点终于通了。',
    '尝试用自己的话复述一遍，检查理解程度。',
    '与之前读过的书形成互证，有助于建立知识网络。',
    '把这章的核心结论写成 checklist，便于应用。'
  ];
  const content = `${corpus[i % corpus.length]}`;
  const base = new Date(Date.now() - (i+1) * 86400000);
  const iso = `${base.getFullYear()}-${String(base.getMonth()+1).padStart(2,'0')}-${String(base.getDate()).padStart(2,'0')}T${String(base.getHours()).padStart(2,'0')}:${String(base.getMinutes()).padStart(2,'0')}:${String(base.getSeconds()).padStart(2,'0')}+08:00`;
  return { id: makeId(), bookId, content, createdAt: iso, updatedAt: iso };
}

/**
 * 生成随机 ID
 * @returns {string} 唯一 ID
 */
export function makeId() {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2,6)}`;
}

/**
 * 读取查询参数
 * @param {string} key 参数名
 * @returns {string} 参数值或空串
 */
export function getQueryParam(key) {
  try {
    const url = new URL(window.location.href);
    return url.searchParams.get(key) || '';
  } catch {
    return '';
  }
}

/**
 * 对文本进行基本转义，防止 XSS
 * @param {string} s 输入字符串
 * @returns {string} 转义后的字符串
 */
export function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// 自动初始化
initBookPage();