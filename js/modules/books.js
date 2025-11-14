import { fetchJson } from '../services/dataService.js';
import { getItem, setItem } from '../services/storageService.js';

const BOOK_OVERRIDES_KEY = 'books:overrides';
const BOOKS_LIST_SEEDED_KEY = 'bookslist:seeded';

let books = [];
let currentBookId = '';

/**
 * 初始化读书页面：加载书单数据并渲染列表
 * @returns {Promise<void>} 初始化完成
 * @throws {Error} 当数据加载失败时抛出异常
 */
export async function initBooksPage() {
  const bookListEl = document.getElementById('book-list');
  const noteListEl = document.getElementById('note-list');
  if (!bookListEl || !noteListEl) return;
  try {
    await ensureBooksSeed();
    const base = await fetchJson('../assets/data/books.json');
    const overrides = getBookOverrides();
    books = mergeBooks(base, overrides);
  } catch (e) {
    books = [];
  }
  currentBookId = getQueryParam('book') || '';
  renderBookList(bookListEl, books);
  const book = books.find(b => b.id === currentBookId) || books[0];
  if (book) {
    currentBookId = book.id;
    renderNotesList(noteListEl, book);
    highlightActiveBook(bookListEl, currentBookId);
  } else {
    noteListEl.innerHTML = '<li>暂无笔记</li>';
  }
}

/**
 * 渲染书籍列表
 * @param {HTMLElement} container 容器元素
 * @param {Array} list 书籍数据列表
 * @returns {void}
 */
export function renderBookList(container, list) {
  const items = Array.isArray(list) ? list : [];
  container.innerHTML = '';
  items.forEach(b => {
    const li = document.createElement('li');
    li.innerHTML = `<a href="./book.html?book=${b.id}" data-id="${b.id}" aria-label="进入笔记页">${escapeHtml(b.title)} <small class="muted">${escapeHtml(b.author || '')}</small></a>`;
    container.appendChild(li);
  });
}

/**
 * 合并书单（基础 + 覆盖）
 * @param {Array} base 基础列表
 * @param {Object} overrides 覆盖字典
 * @returns {Array} 合并后的列表
 */
export function mergeBooks(base, overrides) {
  const list = Array.isArray(base) ? base : [];
  const dict = overrides && typeof overrides === 'object' ? overrides : {};
  const byId = new Map(list.map(b => [b.id, { ...b }]));
  Object.entries(dict).forEach(([id, partial]) => {
    byId.set(id, { ...(byId.get(id) || { id }), ...(partial || {}) });
  });
  return Array.from(byId.values());
}

/**
 * 读取书本覆盖层
 * @returns {Object} 覆盖字典
 */
export function getBookOverrides() {
  return getItem(BOOK_OVERRIDES_KEY) || {};
}

/**
 * 保存书本覆盖层
 * @param {string} bookId 书籍 ID
 * @param {Object} partial 覆盖字段
 * @returns {void}
 */
export function saveBookOverride(bookId, partial) {
  const dict = getBookOverrides();
  dict[bookId] = { ...(dict[bookId] || {}), ...(partial || {}) };
  setItem(BOOK_OVERRIDES_KEY, dict);
}

/**
 * 确保书单至少 20 本（首次运行自动生成并写入覆盖层）
 * @returns {Promise<void>} 完成种子覆盖
 */
export async function ensureBooksSeed() {
  const seeded = getItem(BOOKS_LIST_SEEDED_KEY);
  if (seeded) return;
  let base = [];
  try { base = await fetchJson('../assets/data/books.json'); } catch {}
  const need = Math.max(0, 20 - (Array.isArray(base) ? base.length : 0));
  if (need <= 0) { setItem(BOOKS_LIST_SEEDED_KEY, true); return; }
  const dict = getBookOverrides();
  for (let i = 0; i < need; i++) {
    const b = makeSampleBook(`b_seed_${i+1}`);
    dict[b.id] = b;
  }
  setItem(BOOK_OVERRIDES_KEY, dict);
  setItem(BOOKS_LIST_SEEDED_KEY, true);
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
    category: pick(cats)
  };
}

/**
 * 高亮当前选中的书籍
 * @param {HTMLElement} container 书籍列表容器
 * @param {string} bookId 当前书籍 ID
 * @returns {void}
 */
export function highlightActiveBook(container, bookId) {
  container.querySelectorAll('a[data-id]').forEach(a => {
    const active = a.getAttribute('data-id') === bookId;
    a.style.fontWeight = active ? '600' : '400';
  });
}

/**
 * 渲染某本书的笔记列表
 * @param {HTMLElement} container 容器元素
 * @param {Object} book 书籍对象
 * @returns {void}
 */
export function renderNotesList(container, book) {
  const notes = Array.isArray(book?.notes) ? book.notes : [];
  container.innerHTML = '';
  if (!notes.length) {
    container.innerHTML = '<li>暂无笔记</li>';
    return;
  }
  notes
    .slice()
    .sort((a, b) => (new Date(b.updatedAt).getTime()) - (new Date(a.updatedAt).getTime()))
    .forEach(n => {
      const li = document.createElement('li');
      const time = formatChinaDate(n.updatedAt || n.createdAt);
      li.innerHTML = `<a href="./note.html?book=${book.id}&note=${n.id}" aria-label="查看笔记">${escapeHtml(n.content.slice(0, 40))}... <small style="color:#666">${time}</small></a>`;
      container.appendChild(li);
    });
}

/**
 * 按中国时区格式化时间（YYYY-MM-DD HH:mm:SS）
 * @param {string|number|Date} input 时间输入（ISO 字符串、时间戳或 Date）
 * @returns {string} 格式化后的字符串
 * @throws {Error} 当输入无法被解析为合法时间时抛出异常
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
  const yyyy = get('year');
  const mm = get('month');
  const dd = get('day');
  const hh = get('hour');
  const min = get('minute');
  const ss = get('second');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
}

/**
 * 读取查询参数
 * @param {string} key 参数名
 * @returns {string} 参数值；不存在时返回空字符串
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
initBooksPage();