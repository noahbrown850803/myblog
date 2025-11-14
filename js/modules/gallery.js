import { fetchJson } from '../services/dataService.js';
import { isLiked, toggleLike, getDisplayCount } from '../services/likeService.js';

let basePhotos = [];
let tempPhotos = [];
let selectedTag = '';
let likedOnly = false;

/**
 * 初始化相册页面：加载数据、渲染筛选与列表
 * @returns {Promise<void>} 初始化完成
 * @throws {Error} 当数据加载与渲染出现不可恢复错误时抛出
 */
export async function initGalleryPage() {
  try {
    basePhotos = await loadBasePhotos();
  } catch (e) {
    basePhotos = makePlaceholders();
  }
  renderTagOptions(getAllTags());
  bindToolbarEvents();
  renderList(applyFilter());
  window.addEventListener('beforeunload', resetTemporaryUploads);
}

/**
 * 加载基础图片数据
 * @returns {Promise<Array<{id:string,src:string,title:string,tags:string[],likedCount:number}>>}
 * @throws {Error} 网络错误或解析失败
 */
export async function loadBasePhotos() {
  const data = await fetchJson('../assets/data/photos.json');
  const list = Array.isArray(data) ? data : [];
  return list.map(p => ({
    id: String(p.id),
    src: String(p.src || p.thumb || ''),
    title: String(p.title || ''),
    tags: Array.isArray(p.tags) ? p.tags : [],
    likedCount: Math.max(0, Number(p.likedCount) || 0)
  }));
}

/**
 * 获取所有标签集合（去重）
 * @returns {string[]} 标签列表
 */
export function getAllTags() {
  const set = new Set();
  basePhotos.forEach(p => (p.tags || []).forEach(t => set.add(String(t))));
  return Array.from(set);
}

/**
 * 渲染标签筛选选项
 * @param {string[]} tags 标签列表
 * @returns {void}
 */
export function renderTagOptions(tags) {
  const sel = document.getElementById('tag-filter');
  if (!sel) return;
  sel.innerHTML = '<option value="">全部</option>' + tags.map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('');
}

/**
 * 绑定工具栏交互：视图切换、标签筛选、临时上传
 * @returns {void}
 */
export function bindToolbarEvents() {
  const viewAll = document.getElementById('view-all');
  const viewLiked = document.getElementById('view-liked');
  const tagSel = document.getElementById('tag-filter');
  const uploadInput = document.getElementById('upload-input');
  const uploadTag = document.getElementById('upload-tag');
  if (viewAll) viewAll.addEventListener('change', () => { likedOnly = false; renderList(applyFilter()); });
  if (viewLiked) viewLiked.addEventListener('change', () => { likedOnly = true; renderList(applyFilter()); });
  if (tagSel) tagSel.addEventListener('change', () => { selectedTag = String(tagSel.value || ''); renderList(applyFilter()); });
  if (uploadInput) uploadInput.addEventListener('change', () => handleUpload(uploadInput.files, String(uploadTag?.value || '').trim()));
}

/**
 * 处理临时上传：生成对象 URL，追加到临时集合
 * @param {FileList|null} files 文件列表
 * @param {string} tag 上传分类标签（可空）
 * @returns {void}
 */
export function handleUpload(files, tag) {
  if (!files || files.length === 0) return;
  const now = Date.now();
  Array.from(files).forEach((file, idx) => {
    const url = URL.createObjectURL(file);
    const item = {
      id: `temp-${now}-${idx}`,
      src: url,
      title: file.name || '临时图片',
      tags: tag ? [tag] : [],
      likedCount: 0,
      __temp: true
    };
    tempPhotos.push(item);
  });
  renderList(applyFilter());
}

/**
 * 应用筛选（标签、已点赞视图）
 * @returns {Array} 过滤后的列表
 */
export function applyFilter() {
  const merged = basePhotos.concat(tempPhotos);
  return merged.filter(p => {
    const tagOk = !selectedTag || (p.tags || []).includes(selectedTag);
    const likedOk = !likedOnly || (p.__temp ? Boolean(p.__liked) : isLiked(p.id));
    return tagOk && likedOk;
  });
}

/**
 * 渲染列表至瀑布流容器
 * @param {Array} list 图片列表
 * @returns {void}
 */
export function renderList(list) {
  const container = document.getElementById('gallery');
  if (!container) return;
  container.innerHTML = '';
  // 响应式列数（CSS Columns 已在样式中处理，这里仅生成卡片）
  list.forEach(p => container.appendChild(renderCard(p)));
}

/**
 * 渲染单张图片卡片
 * @param {{id:string,src:string,title:string,tags:string[],likedCount:number,__temp?:boolean,__liked?:boolean}} p 图片数据
 * @returns {HTMLElement} 卡片元素
 */
export function renderCard(p) {
  const wrap = document.createElement('div');
  wrap.className = 'masonry-item';
  const img = document.createElement('img');
  img.alt = p.title || '相册图片';
  img.loading = 'lazy';
  img.src = p.src;
  wrap.appendChild(img);

  const bar = document.createElement('div');
  bar.className = 'toolbar toolbar-spread';

  const tagText = document.createElement('small');
  tagText.textContent = (p.tags && p.tags.length) ? `#${p.tags.join(' #')}` : '';
  const likeBtn = document.createElement('button');
  likeBtn.type = 'button'; likeBtn.className = 'btn btn-secondary';
  const liked = p.__temp ? Boolean(p.__liked) : isLiked(p.id);
  likeBtn.textContent = liked ? '取消点赞' : '点赞';
  const count = p.__temp ? (p.__liked ? 1 : 0) : getDisplayCount(p.likedCount, p.id);
  const countText = document.createElement('small');
  countText.textContent = `👍 ${count}`;

  likeBtn.addEventListener('click', () => {
    if (p.__temp) {
      p.__liked = !p.__liked;
      likeBtn.textContent = p.__liked ? '取消点赞' : '点赞';
      countText.textContent = `👍 ${p.__liked ? 1 : 0}`;
      if (likedOnly) renderList(applyFilter());
    } else {
      const next = toggleLike(p.id);
      likeBtn.textContent = next ? '取消点赞' : '点赞';
      countText.textContent = `👍 ${getDisplayCount(p.likedCount, p.id)}`;
      if (likedOnly) renderList(applyFilter());
    }
  });

  bar.appendChild(tagText);
  bar.appendChild(likeBtn);
  bar.appendChild(countText);
  if (p.__temp) {
    const delBtn = document.createElement('button');
    delBtn.type = 'button'; delBtn.className = 'btn btn-secondary'; delBtn.textContent = '删除';
    // 间距由 toolbar 的 gap 控制
    delBtn.addEventListener('click', () => {
      try { URL.revokeObjectURL(p.src); } catch (e) {}
      tempPhotos = tempPhotos.filter(x => x.id !== p.id);
      renderList(applyFilter());
    });
    bar.appendChild(delBtn);
  }
  wrap.appendChild(bar);
  return wrap;
}

/**
 * 重置临时上传并释放对象 URL
 * @returns {void}
 */
export function resetTemporaryUploads() {
  tempPhotos.forEach(p => { try { URL.revokeObjectURL(p.src); } catch (e) {} });
  tempPhotos = [];
}

/**
 * 生成占位数据（纯前端）
 * @returns {Array}
 */
export function makePlaceholders() {
  const mk = (id, w, h, title, tags) => ({
    id: String(id),
    src: svgDataUrl(w, h, title),
    title,
    tags,
    likedCount: Math.floor(Math.random() * 5)
  });
  return [
    mk(1, 320, 200, '旅行风景', ['旅行','风景']),
    mk(2, 320, 240, '城市街拍', ['日常','城市']),
    mk(3, 320, 180, '美食记录', ['美食','日常']),
    mk(4, 320, 220, '宠物日常', ['宠物','日常']),
    mk(5, 320, 210, '夜景摄影', ['风景']),
    mk(6, 320, 230, '读书时光', ['读书','日常'])
  ];
}

/**
 * 生成 SVG DataURL 占位图
 * @param {number} w 宽度
 * @param {number} h 高度
 * @param {string} text 文本
 * @returns {string} DataURL
 */
export function svgDataUrl(w, h, text) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>
    <rect width='100%' height='100%' fill='#f3f4f6'/>
    <text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='#9ca3af' font-family='Arial' font-size='16'>${escapeHtml(text)}</text>
  </svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/**
 * 转义 HTML 文本
 * @param {string} s 文本
 * @returns {string} 安全文本
 */
export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
}

// 入口
(async () => { try { await initGalleryPage(); } catch (e) { console.error(e); } })();