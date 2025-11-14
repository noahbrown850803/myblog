import { fetchJson } from '../services/dataService.js';
import { getItem, setItem } from '../services/storageService.js';

let mapInstance = null;
let provinces = [];
const highlighted = new Map();
const STORAGE_KEY = 'travels';
let currentRating = 0;

/**
 * 初始化旅程页面：地图、数据与事件绑定
 * @returns {Promise<void>} 初始化完成
 * @throws {Error} 当地图脚本未加载或初始化失败时抛出异常
 */
export async function initTravelPage() {
  await loadLeaflet();
  mapInstance = initMap('map');
  provinces = await fetchJson('../assets/data/provinces.json');
  populateProvinceSelect(provinces);
  restoreHighlights();
  bindAddJourney();
  initStarRating();
}

/**
 * 初始化地图
 * @param {string} containerId 地图容器元素 ID
 * @returns {any} Leaflet 地图实例
 */
export function initMap(containerId) {
  const map = L.map(containerId).setView([35.0, 105.0], 4);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '© OpenStreetMap'
  }).addTo(map);
  return map;
}

/**
 * 动态加载 Leaflet（脚本与样式）
 * @returns {Promise<void>} 资源加载完成
 * @throws {Error} 当网络错误导致脚本无法加载时抛出异常
 */
export function loadLeaflet() {
  if (typeof window !== 'undefined' && typeof window.L !== 'undefined') {
    return Promise.resolve();
  }
  const sources = [
    {
      css: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
      js: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
    },
    {
      css: 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css',
      js: 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js'
    }
  ];
  return new Promise((resolve, reject) => {
    const tryLoad = (idx) => {
      if (idx >= sources.length) {
        reject(new Error('Leaflet 脚本加载失败'));
        return;
      }
      const src = sources[idx];
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = src.css;
      document.head.appendChild(link);

      const script = document.createElement('script');
      script.src = src.js;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => tryLoad(idx + 1);
      document.head.appendChild(script);
    };
    tryLoad(0);
  });
}

/**
 * 恢复已存旅程的省份高亮
 * @returns {void}
 */
export function restoreHighlights() {
  const list = getTravels();
  list.forEach((t) => {
    const p = findProvince(t.provinceCode, t.provinceName);
    if (p) highlightProvince(p, false);
  });
  fitToHighlights();
}

/**
 * 绑定新增旅程按钮与弹窗行为
 * @returns {void}
 */
export function bindAddJourney() {
  const btn = document.getElementById('add-journey-btn');
  const dialog = document.getElementById('add-journey-dialog');
  const form = document.getElementById('journey-form');
  const cancelBtn = document.getElementById('cancel-btn');

  if (btn && dialog) {
    btn.addEventListener('click', () => {
      resetForm();
      dialog.showModal();
    });
  }
  if (cancelBtn && dialog) {
    cancelBtn.addEventListener('click', () => dialog.close());
  }
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      handleSubmit();
    });
  }
}

/**
 * 提交表单：校验、保存与高亮
 * @returns {void}
 */
export function handleSubmit() {
  const dialog = document.getElementById('add-journey-dialog');
  const errEl = document.getElementById('form-error');
  const provinceSel = document.getElementById('province');
  const nameEl = document.getElementById('name');
  const startEl = document.getElementById('start-date');
  const endEl = document.getElementById('end-date');
  const companionsEl = document.getElementById('companions');
  const notesEl = document.getElementById('notes');
  const ratingEl = document.getElementById('rating');

  const data = {
    provinceCode: provinceSel.value || '',
    provinceName: provinceSel.options[provinceSel.selectedIndex]?.text || '',
    name: nameEl.value.trim(),
    startDate: startEl.value,
    endDate: endEl.value,
    companions: companionsEl.value
      .split(',')
      .map(s => s.trim())
      .filter(Boolean),
    notes: notesEl.value.trim(),
    rating: Number(currentRating || ratingEl.value)
  };

  const res = validateForm(data);
  clearFieldErrors();
  if (!res.valid) {
    applyFieldErrors(res.errors);
    if (errEl) { errEl.textContent = res.message; errEl.style.display = 'block'; }
    return;
  }

  const saved = saveTravel(data);
  const p = findProvince(saved.provinceCode, saved.provinceName);
  if (p) highlightProvince(p, true);
  if (dialog) dialog.close();
  if (errEl) errEl.style.display = 'none';
  showToast('已保存旅程：' + saved.name);
}

/**
 * 表单校验
 * @param {Object} data 表单数据对象
 * @returns {{valid:boolean, message:string}} 是否有效与错误信息
 */
export function validateForm(data) {
  const errors = {};
  if (!data.provinceCode) errors.province = '请选择省份';
  if (!data.name) errors.name = '请输入旅程名称';
  if (!data.startDate) errors.startDate = '请选择开始日期';
  if (!data.endDate) errors.endDate = '请选择结束日期';
  if (data.startDate && data.endDate && new Date(data.startDate) > new Date(data.endDate)) {
    errors.endDate = '结束日期需不早于开始日期';
  }
  if (!data.rating || data.rating < 1 || data.rating > 5) errors.rating = '请选择 1-5 星的喜欢程度';
  const valid = Object.keys(errors).length === 0;
  return { valid, message: valid ? '' : '请检查填写内容', errors };
}

/**
 * 高亮省份并聚焦视图
 * @param {{code:string,name:string,center:{lat:number,lng:number}}} province 省份信息
 * @param {boolean} focus 是否聚焦视图
 * @returns {void}
 */
export function highlightProvince(province, focus = true) {
  if (!mapInstance) return;
  const key = province.code;
  if (highlighted.has(key)) {
    if (focus) fitToHighlights();
    return;
  }
  const circle = L.circle([province.center.lat, province.center.lng], {
    radius: 120000,
    color: '#2563eb',
    fillColor: '#3b82f6',
    fillOpacity: 0.18,
    weight: 2
  }).addTo(mapInstance);
  bindProvinceEvents(circle, province);
  highlighted.set(key, circle);
  if (focus) fitToHighlights();
  animateCircle(circle, 100000, 160000, 800);
}

/**
 * 从存储读取旅程列表
 * @returns {Array} 旅程列表
 */
export function getTravels() {
  return Array.isArray(getItem(STORAGE_KEY)) ? getItem(STORAGE_KEY) : [];
}

/**
 * 保存旅程到存储
 * @param {Object} data 旅程对象（不含 id）
 * @returns {Object} 保存后的对象（含 id 与 createdAt）
 */
export function saveTravel(data) {
  const list = getTravels();
  const item = {
    id: Date.now().toString(36),
    createdAt: Date.now(),
    ...data
  };
  list.push(item);
  setItem(STORAGE_KEY, list);
  return item;
}

/**
 * 根据省份编码或名称查找省份
 * @param {string} code 省份编码（可选）
 * @param {string} name 省份名称（可选）
 * @returns {Object|null} 省份对象或 null
 */
export function findProvince(code, name) {
  if (!provinces || provinces.length === 0) return null;
  let p = null;
  if (code) p = provinces.find(x => x.code === code);
  if (!p && name) p = provinces.find(x => x.name === name);
  return p || null;
}

/**
 * 渲染省份选择下拉框
 * @param {Array} list 省份列表
 * @returns {void}
 */
export function populateProvinceSelect(list) {
  const sel = document.getElementById('province');
  if (!sel) return;
  sel.innerHTML = '';
  const empty = document.createElement('option');
  empty.value = '';
  empty.textContent = '请选择省份';
  sel.appendChild(empty);
  list.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.code;
    opt.textContent = p.name;
    sel.appendChild(opt);
  });
}

/**
 * 视图适配所有高亮标注
 * @returns {void}
 */
export function fitToHighlights() {
  if (!mapInstance || highlighted.size === 0) return;
  const group = L.featureGroup(Array.from(highlighted.values()));
  const bounds = group.getBounds();
  if (bounds.isValid()) {
    mapInstance.fitBounds(bounds, { padding: [40, 40], maxZoom: 7 });
    Array.from(highlighted.values()).forEach(c => c.bringToFront());
  }
}

/**
 * 绑定省份圆的交互事件：悬浮提示与点击跳转
 * @param {any} circle Leaflet circle 实例
 * @param {{code:string,name:string}} province 省份信息
 * @returns {void}
 */
export function bindProvinceEvents(circle, province) {
  const latest = getLatestTravel(province.code);
  const ratingStars = latest ? '★'.repeat(latest.rating) + '☆'.repeat(5 - latest.rating) : '暂无评分';
  const timeRange = latest ? `${latest.startDate} - ${latest.endDate}` : '暂无时间';
  const tipHtml = `<div><strong>${province.name}</strong><br/>${timeRange}<br/>${ratingStars}</div>`;
  circle.bindTooltip(tipHtml, { permanent: false, direction: 'top', offset: [0, -6] });
  circle.on('mouseover', () => circle.openTooltip());
  circle.on('mouseout', () => circle.closeTooltip());
  circle.on('click', () => {
    window.location.href = `./province-detail.html?province=${encodeURIComponent(province.code)}`;
  });
}

/**
 * 获取某省份最近一次旅程
 * @param {string} provinceCode 省份编码
 * @returns {Object|null} 最近旅程或 null
 */
export function getLatestTravel(provinceCode) {
  const list = getTravels().filter(t => t.provinceCode === provinceCode);
  if (list.length === 0) return null;
  return list.sort((a,b) => (new Date(b.endDate).getTime() || b.createdAt) - (new Date(a.endDate).getTime() || a.createdAt))[0];
}

/**
 * 初始化星级评分交互，将选择同步到隐藏选择框
 * @returns {void}
 */
export function initStarRating() {
  const container = document.getElementById('rating-stars');
  const select = document.getElementById('rating');
  if (!container || !select) return;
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
}

/**
 * 清理字段错误状态
 * @returns {void}
 */
export function clearFieldErrors() {
  document.querySelectorAll('.form-row').forEach(row => row.classList.remove('error'));
  document.querySelectorAll('.error-text').forEach(p => p.textContent = '');
}

/**
 * 应用字段级错误文本与样式
 * @param {Record<string,string>} errors 字段错误映射
 * @returns {void}
 */
export function applyFieldErrors(errors) {
  Object.entries(errors).forEach(([key, msg]) => {
    const fieldId = key === 'province' ? 'province' : key === 'startDate' ? 'start-date' : key === 'endDate' ? 'end-date' : key;
    const field = document.getElementById(fieldId);
    const row = field?.closest('.form-row');
    const hint = document.querySelector(`.error-text[data-for="${key}"]`);
    if (row) row.classList.add('error');
    if (hint) hint.textContent = msg;
  });
}

/**
 * 重置表单内容与错误状态
 * @returns {void}
 */
export function resetForm() {
  const form = document.getElementById('journey-form');
  if (form) form.reset();
  clearFieldErrors();
  currentRating = 0;
  initStarRating();
}

/**
 * 显示轻量提示信息（自动隐藏）
 * @param {string} message 提示文本
 * @returns {void}
 */
export function showToast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.style.display = 'block';
  setTimeout(() => { el.style.display = 'none'; }, 2500);
}

/**
 * 圆形标注半径缓动动画
 * @param {any} circle Leaflet circle 实例
 * @param {number} from 起始半径
 * @param {number} to 结束半径
 * @param {number} duration 毫秒时长
 * @returns {void}
 */
export function animateCircle(circle, from, to, duration) {
  const start = performance.now();
  const tick = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 0.5 - Math.cos(Math.PI * t) / 2; // easeInOut
    const r = from + (to - from) * eased;
    circle.setRadius(r);
    circle.setStyle({ fillOpacity: 0.15 + 0.1 * (1 - Math.abs(0.5 - t) * 2) });
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// 模块加载后自动初始化
(async () => {
  try {
    await initTravelPage();
  } catch (e) {
    console.error(e);
  }
})();