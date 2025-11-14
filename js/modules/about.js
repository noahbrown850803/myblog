import { getItem, setItem, removeItem } from '../services/storageService.js';

const STORAGE_KEY = 'profile';
const PLACEHOLDER_AVATAR = '../assets/images/avatar-placeholder.webp';
const DEFAULT_AVATAR = '../assets/images/head.jpg';

/**
 * 加载个人信息（含初始化回退）
 * @returns {{name:string,birth:string,city:string,signature:string,avatarUrl:string,links:Array<{title:string,url:string}>}} 规范化的个人信息对象
 * @throws {Error} 读取存储异常时抛出（通常被捕获并回退默认值）
 */
export function loadProfile() {
  try {
    const saved = getItem(STORAGE_KEY);
    const init = {
      name: '哈哈',
      birth: '暂无',
      city: '广州',
      signature: '开心就好',
      avatarUrl: DEFAULT_AVATAR,
      links: []
    };
    const profile = normalizeProfile(saved || init);
    // 首次写入以便持久化
    if (!saved) {
      try { setItem(STORAGE_KEY, profile); } catch (e) {}
    }
    return profile;
  } catch (e) {
    return {
      name: '哈哈',
      birth: '暂无',
      city: '广州',
      signature: '开心就好',
      avatarUrl: DEFAULT_AVATAR,
      links: []
    };
  }
}

/**
 * 规范化个人信息对象
 * @param {any} raw 原始对象
 * @returns {{name:string,birth:string,city:string,signature:string,avatarUrl:string,links:Array<{title:string,url:string}>}} 规范化后的对象
 */
export function normalizeProfile(raw) {
  const p = raw || {};
  return {
    name: typeof p.name === 'string' && p.name ? p.name : '哈哈',
    birth: typeof p.birth === 'string' ? p.birth : '暂无',
    city: typeof p.city === 'string' ? p.city : '广州',
    signature: typeof p.signature === 'string' ? p.signature : '开心就好',
    avatarUrl: typeof p.avatarUrl === 'string' && p.avatarUrl ? p.avatarUrl : DEFAULT_AVATAR,
    links: Array.isArray(p.links) ? p.links.filter(isValidLink) : []
  };
}

/**
 * 验证链接对象
 * @param {{title:string,url:string}} link 链接对象
 * @returns {boolean} 是否有效
 */
export function isValidLink(link) {
  if (!link || typeof link !== 'object') return false;
  const titleOk = typeof link.title === 'string' && link.title.trim().length > 0;
  const urlOk = /^https?:\/\//i.test(String(link.url || ''));
  return titleOk && urlOk;
}

/**
 * 渲染个人信息至页面
 * @param {ReturnType<normalizeProfile>} profile 个人信息
 * @returns {void}
 */
export function renderProfile(profile) {
  const img = document.getElementById('avatar-img');
  const nameEl = document.getElementById('display-name');
  const birthEl = document.getElementById('display-birth');
  const cityEl = document.getElementById('display-city');
  const sigEl = document.getElementById('display-signature');
  const linksList = document.getElementById('links-list');
  if (!img || !nameEl || !birthEl || !cityEl || !sigEl || !linksList) return;

  setAvatarWithFallback(img, profile.avatarUrl || DEFAULT_AVATAR);
  nameEl.textContent = profile.name || '-';
  birthEl.textContent = profile.birth || '-';
  cityEl.textContent = profile.city || '-';
  sigEl.textContent = profile.signature || '-';

  linksList.innerHTML = '';
  (profile.links || []).forEach(link => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = link.url; a.textContent = link.title; a.target = '_blank'; a.rel = 'noopener noreferrer';
    li.appendChild(a);
    linksList.appendChild(li);
  });
}

/**
 * 为头像设置带防抖的回退逻辑，避免 404 无限循环
 * @param {HTMLImageElement} img 头像元素
 * @param {string} url 初始头像地址
 * @returns {void}
 */
export function setAvatarWithFallback(img, url) {
  let triedFallback = false;
  let triedDataUrl = false;
  img.onerror = () => {
    // 第一次失败：尝试使用占位资源文件
    if (!triedFallback && url !== PLACEHOLDER_AVATAR) {
      triedFallback = true;
      img.src = PLACEHOLDER_AVATAR;
      return;
    }
    // 第二次失败：使用内联 SVG DataURL，终止错误循环
    if (!triedDataUrl) {
      triedDataUrl = true;
      img.src = getAvatarPlaceholderDataUrl(120);
      img.onerror = null;
      return;
    }
    img.onerror = null;
  };
  img.src = url;
}

/**
 * 生成头像占位图（SVG DataURL）
 * @param {number} size 尺寸（像素）
 * @returns {string} SVG DataURL
 */
export function getAvatarPlaceholderDataUrl(size = 120) {
  const s = Math.max(60, Number(size) || 120);
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${s}' height='${s}'>
    <rect width='100%' height='100%' rx='${Math.floor(s/2)}' fill='#f3f4f6'/>
    <text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='#9ca3af' font-family='Arial' font-size='${Math.floor(s/5)}'>无头像</text>
  </svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/**
 * 打开编辑弹窗并填充初始值
 * @param {ReturnType<normalizeProfile>} profile 个人信息
 * @returns {void}
 */
export function openEditDialog(profile) {
  const dialog = document.getElementById('edit-dialog');
  const nameInput = document.getElementById('name');
  const birthInput = document.getElementById('birth');
  const cityInput = document.getElementById('city');
  const sigInput = document.getElementById('signature');
  const linksEditor = document.getElementById('links-editor');
  const addLinkBtn = document.getElementById('add-link');
  const cancelBtn = document.getElementById('cancel-btn');
  const saveBtn = document.getElementById('save-btn');
  if (!dialog || !nameInput || !birthInput || !cityInput || !sigInput || !linksEditor || !addLinkBtn || !cancelBtn || !saveBtn) return;

  nameInput.value = profile.name || '';
  birthInput.value = profile.birth || '';
  cityInput.value = profile.city || '';
  sigInput.value = profile.signature || '';

  linksEditor.innerHTML = '';
  (profile.links || []).forEach(link => addLinkRow(linksEditor, link.title, link.url));

  addLinkBtn.onclick = () => addLinkRow(linksEditor, '', '');
  cancelBtn.onclick = () => dialog.close();
  saveBtn.onclick = async () => {
    const data = await readFormData();
    const { valid, errors } = validateProfile(data);
    applyErrors(errors);
    if (!valid) return;
    try {
      setItem(STORAGE_KEY, data);
      renderProfile(data);
      dialog.close();
    } catch (e) {
      alert('保存失败，请检查浏览器设置');
    }
  };

  dialog.showModal();
}

/**
 * 添加一行链接编辑控件
 * @param {HTMLElement} editor 容器元素
 * @param {string} title 初始标题
 * @param {string} url 初始链接
 * @returns {void}
 */
export function addLinkRow(editor, title, url) {
  const row = document.createElement('div');
  row.style.display = 'grid';
  row.style.gridTemplateColumns = '1fr 2fr auto';
  row.style.gap = '8px';
  const t = document.createElement('input'); t.type = 'text'; t.placeholder = '标题'; t.value = title || '';
  const u = document.createElement('input'); u.type = 'url'; u.placeholder = 'https://...'; u.value = url || '';
  const del = document.createElement('button'); del.type = 'button'; del.className = 'btn btn-secondary'; del.textContent = '删除';
  del.onclick = () => editor.removeChild(row);
  row.appendChild(t); row.appendChild(u); row.appendChild(del);
  editor.appendChild(row);
}

/**
 * 读取表单数据（含头像上传）
 * @returns {Promise<{name:string,birth:string,city:string,signature:string,avatarUrl:string,links:Array<{title:string,url:string}>}>} 收集的数据
 */
export async function readFormData() {
  const nameInput = document.getElementById('name');
  const birthInput = document.getElementById('birth');
  const cityInput = document.getElementById('city');
  const sigInput = document.getElementById('signature');
  const avatarInput = document.getElementById('avatar-input');
  const linksEditor = document.getElementById('links-editor');
  const profile = loadProfile();

  const links = Array.from(linksEditor.children).map(row => {
    const [t, u] = row.querySelectorAll('input');
    return { title: t?.value?.trim() || '', url: u?.value?.trim() || '' };
  }).filter(x => x.title || x.url);

  const maybeAvatar = await readFileAsDataUrl(avatarInput?.files?.[0]);
  return {
    name: String(nameInput?.value || '').trim(),
    birth: String(birthInput?.value || '').trim(),
    city: String(cityInput?.value || '').trim(),
    signature: String(sigInput?.value || '').trim(),
    avatarUrl: maybeAvatar || profile.avatarUrl || DEFAULT_AVATAR,
    links
  };
}

/**
 * 将文件读取为 DataURL
 * @param {File|undefined|null} file 文件对象
 * @returns {Promise<string>} DataURL 字符串；无文件时返回空字符串
 */
export function readFileAsDataUrl(file) {
  return new Promise((resolve) => {
    if (!file) { resolve(''); return; }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

/**
 * 校验表单数据
 * @param {{name:string,links:Array<{title:string,url:string}>}} data 表单数据（只校验关键字段）
 * @returns {{valid:boolean,errors:Record<string,string>}} 是否有效与错误映射
 */
export function validateProfile(data) {
  const errors = {};
  if (!data.name) errors.name = '请输入昵称';
  const badLinks = (data.links || []).filter(l => l.title || l.url).filter(l => !isValidLink(l));
  if (badLinks.length > 0) errors.links = '链接需包含标题且以 http/https 开头';
  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * 应用错误提示
 * @param {Record<string,string>} errors 错误映射
 * @returns {void}
 */
export function applyErrors(errors) {
  document.querySelectorAll('.error-text').forEach(el => { el.textContent = ''; });
  Object.entries(errors || {}).forEach(([key, msg]) => {
    const el = document.querySelector(`.error-text[data-for="${key}"]`);
    if (el) el.textContent = msg;
  });
}

/**
 * 重置为默认信息
 * @returns {void}
 * @throws {Error} 删除失败时抛出异常
 */
export function resetToDefault() {
  try { removeItem(STORAGE_KEY); } catch (e) {}
  const p = loadProfile();
  renderProfile(p);
}

/**
 * 入口初始化
 * @returns {void}
 */
export function initAboutPage() {
  const profile = loadProfile();
  renderProfile(profile);
  const editBtn = document.getElementById('edit-btn');
  const resetBtn = document.getElementById('reset-btn');
  if (editBtn) editBtn.onclick = () => openEditDialog(loadProfile());
  if (resetBtn) resetBtn.onclick = () => resetToDefault();
}

// 自动初始化
(function () { try { initAboutPage(); } catch (e) { console.error(e); } })();