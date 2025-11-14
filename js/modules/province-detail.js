import { fetchJson } from '../services/dataService.js';
import { getItem, setItem } from '../services/storageService.js';

let province = null;
let travels = [];
let latest = null;
let currentRating = 0;

/**
 * 初始化详情页：解析参数，加载数据并渲染
 * @returns {Promise<void>}
 * @throws {Error} 当省份编码缺失或数据加载失败时抛出
 */
export async function initProvinceDetail() {
  const code = new URLSearchParams(location.search).get('province');
  if (!code) throw new Error('缺少省份编码');
  const provinces = await fetchJson('../assets/data/provinces.json');
  province = provinces.find(p => p.code === code);
  if (!province) throw new Error('省份不存在');
  travels = getTravelsByProvince(code);
  latest = getLatestTravel(code);
  renderHeader(province);
  renderGallery(getPhotos(code));
  bindAddPhoto(code);
  renderDetails(latest);
  bindEdit(latest);
}

/**
 * 渲染页头：省份名称与返回
 * @param {{name:string}} p 省份对象
 * @returns {void}
 */
export function renderHeader(p) {
  const el = document.getElementById('province-title');
  if (el) el.textContent = p.name;
}

/**
 * 渲染瀑布流照片
 * @param {Array<{id:string,dataUrl:string}>} photos 图片列表
 * @returns {void}
 */
export function renderGallery(photos) {
  const container = document.getElementById('gallery');
  if (!container) return;
  container.innerHTML = '';
  const list = photos && photos.length ? photos : getPlaceholderPhotos();
  list.forEach(ph => {
    const item = document.createElement('div');
    item.className = 'masonry-item';
    const img = document.createElement('img');
    img.alt = '旅程照片';
    img.loading = 'lazy';
    img.src = ph.dataUrl;
    item.appendChild(img);
    if (photos && photos.length) {
      const tb = document.createElement('div');
      tb.className = 'photo-toolbar';
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'btn btn-secondary'; del.textContent = '删除';
      del.addEventListener('click', async () => {
        const ok = await openConfirm('确定删除该照片？');
        if (!ok) return;
        deletePhoto(province.code, ph.id);
        renderGallery(getPhotos(province.code));
      });
      tb.appendChild(del);
      item.appendChild(tb);
    }
    container.appendChild(item);
  });
}

/**
 * 绑定添加照片交互
 * @param {string} code 省份编码
 * @returns {void}
 */
export function bindAddPhoto(code) {
  const input = document.getElementById('add-photo-input');
  if (!input) return;
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const photos = getPhotos(code);
      photos.push({ id: Date.now().toString(36), dataUrl, createdAt: Date.now() });
      setPhotos(code, photos);
      renderGallery(photos);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * 渲染旅程详情
 * @param {Object|null} t 最近一次旅程对象
 * @returns {void}
 */
export function renderDetails(t) {
  const box = document.getElementById('details');
  if (!box) return;
  if (!t) {
    box.innerHTML = '<p style="margin:0">暂无此省份的旅程记录</p>';
    return;
  }
  const stars = '★'.repeat(t.rating) + '☆'.repeat(5 - t.rating);
  const companions = (t.companions || []).join('，') || '无';
  box.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
      <strong>${t.name}</strong>
      <div>
        <button id="edit-btn" class="btn btn-secondary">编辑</button>
        <button id="delete-btn" class="btn btn-secondary" style="margin-left:8px">删除</button>
      </div>
    </div>
    <p style="margin:6px 0">时间：${t.startDate} - ${t.endDate}</p>
    <p style="margin:6px 0">同行人：${companions}</p>
    <p style="margin:6px 0">感想：${t.notes || '（空）'}</p>
    <p style="margin:6px 0">喜欢程度：${stars}</p>
  `;
  const delBtn = document.getElementById('delete-btn');
  if (delBtn) {
    delBtn.addEventListener('click', async () => {
      const ok = await openConfirm('确定删除该旅程？此操作不可恢复');
      if (!ok) return;
      deleteTravel(t.id);
      latest = getLatestTravel(province.code);
      renderDetails(latest);
    });
  }
}

/**
 * 绑定编辑弹窗与保存
 * @param {Object|null} t 最近旅程对象
 * @returns {void}
 */
export function bindEdit(t) {
  const dialog = document.getElementById('edit-dialog');
  const form = document.getElementById('edit-form');
  const cancelBtn = document.getElementById('edit-cancel');
  const btn = document.getElementById('edit-btn');
  if (!dialog || !form || !btn) return;

  const initStars = () => {
    const container = document.getElementById('edit-rating-stars');
    const select = document.getElementById('edit-rating');
    const buttons = Array.from(container.querySelectorAll('button'));
    const setActive = (val) => {
      currentRating = val;
      buttons.forEach(b => b.classList.toggle('active', Number(b.dataset.value) <= val));
      select.value = String(val);
    };
    buttons.forEach(btn => {
      btn.addEventListener('click', () => setActive(Number(btn.dataset.value)));
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') setActive(Math.min(5, (currentRating || 1) + 1));
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') setActive(Math.max(1, (currentRating || 1) - 1));
      });
    });
    setActive(Number(select.value || 0) || 5);
  };

  btn.addEventListener('click', () => {
    fillForm(t);
    dialog.showModal();
    initStars();
  });
  if (cancelBtn) cancelBtn.addEventListener('click', () => dialog.close());
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = collectForm();
    const res = validateForm(data);
    clearErrors();
    if (!res.valid) { applyErrors(res.errors); return; }
    saveEditedTravel(t.id, data);
    dialog.close();
    latest = getLatestTravel(province.code);
    renderDetails(latest);
  });
}

/**
 * 表单填充
 * @param {Object} t 旅程对象
 * @returns {void}
 */
export function fillForm(t) {
  document.getElementById('edit-name').value = t?.name || '';
  document.getElementById('edit-start').value = t?.startDate || '';
  document.getElementById('edit-end').value = t?.endDate || '';
  document.getElementById('edit-companions').value = (t?.companions || []).join(', ');
  document.getElementById('edit-notes').value = t?.notes || '';
  document.getElementById('edit-rating').value = String(t?.rating || 5);
  currentRating = t?.rating || 5;
}

/**
 * 收集表单数据
 * @returns {Object} 数据对象
 */
export function collectForm() {
  const name = document.getElementById('edit-name').value.trim();
  const startDate = document.getElementById('edit-start').value;
  const endDate = document.getElementById('edit-end').value;
  const companions = document.getElementById('edit-companions').value
    .split(',').map(s => s.trim()).filter(Boolean);
  const notes = document.getElementById('edit-notes').value.trim();
  const rating = Number(document.getElementById('edit-rating').value || currentRating);
  return { name, startDate, endDate, companions, notes, rating };
}

/**
 * 校验
 * @param {Object} data 表单数据
 * @returns {{valid:boolean,errors:Record<string,string>}} 结果
 */
export function validateForm(data) {
  const errors = {};
  if (!data.name) errors.name = '请输入旅程名称';
  if (!data.startDate) errors.startDate = '请选择开始日期';
  if (!data.endDate) errors.endDate = '请选择结束日期';
  if (data.startDate && data.endDate && new Date(data.startDate) > new Date(data.endDate)) {
    errors.endDate = '结束日期需不早于开始日期';
  }
  if (!data.rating || data.rating < 1 || data.rating > 5) errors.rating = '请选择 1-5 星';
  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * 清理错误
 * @returns {void}
 */
export function clearErrors() {
  document.querySelectorAll('#edit-form .form-row').forEach(r => r.classList.remove('error'));
  document.querySelectorAll('#edit-form .error-text').forEach(e => e.textContent = '');
}

/**
 * 应用错误
 * @param {Record<string,string>} errors 字段错误
 * @returns {void}
 */
export function applyErrors(errors) {
  Object.entries(errors).forEach(([k,v]) => {
    const id = k === 'startDate' ? 'edit-start' : k === 'endDate' ? 'edit-end' : k === 'name' ? 'edit-name' : 'edit-rating';
    const field = document.getElementById(id);
    const row = field?.closest('.form-row');
    const hint = document.querySelector(`#edit-form .error-text[data-for="${k}"]`);
    if (row) row.classList.add('error');
    if (hint) hint.textContent = v;
  });
}

/**
 * 保存编辑结果
 * @param {string} id 旅程 ID
 * @param {Object} data 更新数据
 * @returns {void}
 */
export function saveEditedTravel(id, data) {
  const list = getTravels();
  const idx = list.findIndex(t => t.id === id);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...data };
    setItem('travels', list);
  }
}

/**
 * 删除旅程
 * @param {string} id 旅程 ID
 * @returns {void}
 */
export function deleteTravel(id) {
  const list = getTravels().filter(t => t.id !== id);
  setItem('travels', list);
}

/**
 * 读取该省所有旅程
 * @param {string} code 省份编码
 * @returns {Array} 旅程列表
 */
export function getTravelsByProvince(code) {
  return getTravels().filter(t => t.provinceCode === code);
}

/**
 * 获取最近一次旅程
 * @param {string} code 省份编码
 * @returns {Object|null} 最近旅程
 */
export function getLatestTravel(code) {
  const list = getTravelsByProvince(code);
  if (list.length === 0) return null;
  return list.sort((a,b) => (new Date(b.endDate).getTime() || b.createdAt) - (new Date(a.endDate).getTime() || a.createdAt))[0];
}

/**
 * 通用读取旅程列表
 * @returns {Array}
 */
export function getTravels() {
  return Array.isArray(getItem('travels')) ? getItem('travels') : [];
}

/**
 * 读取/保存照片
 * @param {string} code 省份编码
 * @returns {Array}
 */
export function getPhotos(code) {
  return Array.isArray(getItem(`photos-${code}`)) ? getItem(`photos-${code}`) : [];
}
export function setPhotos(code, list) { setItem(`photos-${code}`, list); }

/**
 * 删除照片
 * @param {string} code 省份编码
 * @param {string} photoId 照片ID
 * @returns {void}
 */
export function deletePhoto(code, photoId) {
  const list = getPhotos(code).filter(p => p.id !== photoId);
  setPhotos(code, list);
}

/**
 * 打开确认弹窗
 * @param {string} text 提示文本
 * @returns {Promise<boolean>} 是否确认
 */
export function openConfirm(text) {
  return new Promise((resolve) => {
    const dialog = document.getElementById('confirm-dialog');
    const txt = document.getElementById('confirm-text');
    const yes = document.getElementById('confirm-yes');
    const no = document.getElementById('confirm-no');
    if (!dialog || !txt || !yes || !no) { resolve(false); return; }
    txt.textContent = text || '确定进行此操作？';
    const onYes = () => { cleanup(); resolve(true); };
    const onNo = () => { cleanup(); resolve(false); };
    const cleanup = () => {
      yes.removeEventListener('click', onYes);
      no.removeEventListener('click', onNo);
      dialog.close();
    };
    yes.addEventListener('click', onYes);
    no.addEventListener('click', onNo);
    dialog.showModal();
  });
}

/**
 * 生成占位图片（纯前端 SVG）
 * @returns {Array<{id:string,dataUrl:string}>}
 */
export function getPlaceholderPhotos() {
  const make = (w, h, text) => {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>
      <rect width='100%' height='100%' fill='#f3f4f6'/>
      <text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='#9ca3af' font-family='Arial' font-size='16'>${text}</text>
    </svg>`;
    return { id: Math.random().toString(36).slice(2), dataUrl: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) };
  };
  return [make(320, 180, '照片占位'), make(320, 240, '照片占位'), make(320, 200, '照片占位')];
}

// 入口
(async () => {
  try { await initProvinceDetail(); } catch (e) { console.error(e); }
})();