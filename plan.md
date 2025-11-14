# 个人博客网站技术实现方案

## 项目目标与约束
- 目标：实现一个包含首页、我的页面、旅程、相册、读书、兴趣爱好、宠物七大板块的个人博客网站，提供瀑布流、滚动加载、互动地图、点赞、分享等交互体验。
- 约束：纯前端静态网站实现，不依赖自建后端服务；兼容主流现代浏览器；遵循语义化、可访问性与性能优化最佳实践。

## 技术选型
- 前端：原生 HTML5 + CSS3 + ES6 Modules（避免构建依赖，静态直出）。
- 地图：优先高德地图 Web JS API（Amap），备选 Leaflet + 开源底图服务。
- 互动与组件：尽量用原生实现；必要时通过 CDN 引入小型库（如轻量图片预览），统一放置于 `libs/`。
- 数据：静态 JSON 文件存放于 `assets/data/`；本地交互状态使用 `localStorage`。
- 部署：GitHub Pages 或 Netlify，零后端配置。

## 项目结构
```
project/
├── index.html               # 入口首页
├── pages/                   # 其他页面
│   ├── about.html           # 我的页面
│   ├── travel.html          # 旅程板块
│   ├── gallery.html         # 相册板块
│   ├── books.html           # 读书板块
│   ├── hobbies.html         # 兴趣爱好板块
│   └── pets.html            # 宠物板块
├── css/
│   ├── main.css             # 主样式（变量、布局、主题）
│   └── components/          # 组件样式（卡片、相册、时间线等）
├── js/
│   ├── main.js              # 通用脚本（导航、主题、工具）
│   ├── router.js            # 简易页面路由/导航高亮（多页下可选）
│   ├── services/            # 数据与状态服务
│   │   ├── dataService.js   # 读取 JSON 数据、缓存
│   │   └── likeService.js   # 点赞状态管理
│   ├── modules/             # 各板块模块化脚本
│   │   ├── home.js          # 首页交互
│   │   ├── about.js         # 我的页面交互
│   │   ├── travel.js        # 地图与地点详情
│   │   ├── gallery.js       # 瀑布流与滚动加载
│   │   ├── books.js         # 书单与笔记
│   │   ├── hobbies.js       # 兴趣卡片与收藏
│   │   └── pets.js          # 宠物时间线
├── assets/
│   ├── images/              # 图片（优先 WebP）
│   ├── fonts/               # 字体
│   ├── icons/               # 图标
│   └── data/                # 静态数据源
│       ├── profile.json
│       ├── travels.json
│       ├── photos.json
│       ├── books.json
│       ├── hobbies.json
│       └── pets.json
├── libs/                    # 第三方库（CDN 备份/小型工具）
└── plan.md                  # 技术方案（本文档）
```

## 数据设计
- `profile.json`
  - 字段：`name`、`avatar`、`wechatQr`、`bio`、`links[]`
- `travels.json`
  - 字段：`id`、`name`、`coords:{lat,lng}`、`date`、`photos[]`、`notes`
- `photos.json`
  - 字段：`id`、`src`、`thumb`、`title`、`tags[]`、`likedCount`（初始展示用）
- `books.json`
  - 字段：`id`、`title`、`author`、`cover`、`category`、`notes[]`
- `hobbies.json`
  - 字段：`id`、`title`、`image`、`summary`、`tags[]`
- `pets.json`
  - 字段：`id`、`name`、`avatar`、`timeline[]:{date,event,images[]}`

## 样式与响应式
- 使用 CSS 变量管理主题色与间距：`--primary-color`、`--spacing-md` 等。
- 移动优先断点：`(min-width: 600px)`、`(min-width: 900px)`。
- 布局：Flex + Grid；卡片统一组件风格；瀑布流优先 CSS Columns。
- 图片：`loading="lazy"` + `srcset/sizes`；优先 WebP，提供 JPEG/PNG 回退。

## 关键模块实现

### 首页（index.html + home.js）
- 功能：模块导航、进入网站按钮、滚动动效。
- 实现要点：
  - 使用 IntersectionObserver 触发入场动画。
  - 导航高亮与快捷入口（定位至对应页面）。

### 我的页面（about.html + about.js）
- 功能：个人信息展示、动态二维码、最近动态简述。
- 实现要点：
  - 从 `profile.json` 渲染头像、昵称、二维码。
  - 可选：二维码设置过期提示（静态文本）。

### 旅程（travel.html + travel.js）
- 功能：互动地图标记，点击显示地点详情（照片、笔记）。
- 实现要点：
  - 集成高德地图 JS API，初始化地图与 Marker。
  - 点击 Marker 打开侧边面板或模态，加载 `travels.json` 的对应内容。
  - 无密钥提交策略：在 `js/config.example.js` 中示例 `AMAP_KEY`，用户本地创建 `config.js` 注入；`config.js` 不纳入版本控制。

### 相册（gallery.html + gallery.js）
- 功能：瀑布流展示、滚动加载、点赞、图片大图预览。
- 实现要点：
  - 布局：CSS Columns（简单稳定），列数随断点调整。
  - 数据分页：`photos.json` 分批加载，IntersectionObserver 触发下一页。
  - 点赞：`localStorage` 持久化（单设备），按 `photoId` 存储。
  - 预览：原生 `<dialog>` 或轻量库（如 PhotoSwipe，CDN 引入）。

### 读书（books.html + books.js）
- 功能：书单与笔记展示，按类型筛选。
- 实现要点：
  - 列表 + 过滤标签；笔记折叠展开。

### 兴趣爱好（hobbies.html + hobbies.js）
- 功能：卡片网格、标签筛选、收藏与分享。
- 实现要点：
  - 收藏状态使用 `localStorage`，分享使用 Web Share API（有回退复制链接）。

### 宠物（pets.html + pets.js）
- 功能：时间线形式展示成长记录，支持图片集。
- 实现要点：
  - 时间线组件（左右交错布局），图片懒加载。

## 交互与社交
- 点赞：前端本地 `localStorage`，键：`like:photo:<id>`，计数本地累加并与初始值合并显示（非全站真实计数）。
- 评论：可选接入 Giscus（GitHub Discussions 驱动），通过页面级 `<script>` 配置；无后端时默认不启用评论。
- 分享：Web Share API；回退为复制当前页面链接到剪贴板。

## JavaScript 模块与方法设计（示例）

### js/services/dataService.js
```js
/**
 * 加载并缓存静态 JSON 数据
 * @param {string} path 相对路径，如 'assets/data/photos.json'
 * @returns {Promise<any>} 返回解析后的 JSON 对象
 * @throws {Error} 网络错误或解析失败时抛出异常
 */
export async function fetchJson(path) { /* ... */ }

/**
 * 分页获取数据
 * @param {Array} list 原始数据数组
 * @param {number} page 当前页码，从 1 开始
 * @param {number} pageSize 每页数量
 * @returns {{items:Array, hasMore:boolean}} 当前页数据与是否有更多
 */
export function paginate(list, page, pageSize) { /* ... */ }
```

### js/services/likeService.js
```js
/**
 * 读取某图片是否已点赞
 * @param {string|number} photoId 图片唯一标识
 * @returns {boolean} 是否点赞
 */
export function isLiked(photoId) { /* ... */ }

/**
 * 切换点赞状态
 * @param {string|number} photoId 图片唯一标识
 * @returns {boolean} 切换后的状态（true 为已点赞）
 */
export function toggleLike(photoId) { /* ... */ }
```

### js/modules/gallery.js
```js
/**
 * 初始化相册瀑布流
 * @param {string} containerSelector 容器选择器
 * @param {number} pageSize 每次加载的数量
 * @returns {Promise<void>} 初始化完成
 */
export async function initGallery(containerSelector, pageSize = 20) { /* ... */ }

/**
 * 渲染图片卡片
 * @param {HTMLElement} container 瀑布流容器
 * @param {Array} photos 图片数据列表
 * @returns {void}
 */
export function renderPhotos(container, photos) { /* ... */ }

/**
 * 绑定滚动加载触发器
 * @param {HTMLElement} sentinel 观察触底的占位元素
 * @param {Function} onLoad 回调函数，触发加载下一页
 * @returns {IntersectionObserver} 返回观察器实例
 */
export function bindInfiniteScroll(sentinel, onLoad) { /* ... */ }
```

### js/modules/travel.js
```js
/**
 * 初始化地图并渲染标记
 * @param {string} containerId 地图容器元素 ID
 * @param {Array} places 旅行点列表（含经纬度、名称等）
 * @returns {Promise<void>}
 * @throws {Error} 地图脚本加载失败或密钥未配置
 */
export async function initMap(containerId, places) { /* ... */ }

/**
 * 显示地点详情面板
 * @param {Object} place 旅行点数据对象
 * @returns {void}
 */
export function showPlaceDetail(place) { /* ... */ }
```

### 通用工具（js/main.js）
```js
/**
 * 节流函数
 * @param {Function} fn 待节流的函数
 * @param {number} wait 间隔毫秒
 * @returns {Function} 包装后的函数
 */
export function throttle(fn, wait = 200) { /* ... */ }

/**
 * 防抖函数
 * @param {Function} fn 待防抖的函数
 * @param {number} delay 延迟毫秒
 * @returns {Function} 包装后的函数
 */
export function debounce(fn, delay = 200) { /* ... */ }
```

## 可访问性与 SEO
- 语义化标签：`header`、`main`、`section`、`article`、`footer`。
- 图片添加 `alt`，表单元素配 `label`，适当使用 ARIA 属性。
- SEO：合理 `title/description`，结构化内容，站点地图（后续可生成静态 XML）。

## 性能优化
- 资源：图片压缩与 WebP；非关键 CSS/JS 异步加载；字体 `font-display: swap`。
- 懒加载：IntersectionObserver；列表虚拟化（必要时）。
- 缓存：静态资源文件名带版本号（手动管理）。

## 安全与密钥
- 地图密钥：示例文件 `js/config.example.js`；用户本地复制为 `config.js` 写入 `window.AMAP_KEY`；`config.js` 不提交仓库。
- 不记录任何敏感信息或访问令牌。

## 部署方案
- GitHub Pages：将仓库设为 Pages 源（`/` 根目录），确保相对路径资源可用。
- Netlify：拖拽部署或连接仓库，构建命令为空，发布目录为项目根。

## 里程碑与任务拆分
1. 初始化项目结构与基础样式（导航、主题变量）。
2. 接入数据服务与 `localStorage` 状态管理。
3. 实现相册瀑布流与滚动加载、点赞与预览。
4. 集成地图与旅程详情面板。
5. 完成读书、兴趣与宠物模块的列表与交互。
6. 统一可访问性与响应式优化，完善 SEO。
7. 接入分享与（可选）评论；整理部署。

## 风险与备选
- 地图服务限制：若高德密钥使用受限，使用 Leaflet 与开源底图（OpenStreetMap/Tiles）。
- 瀑布流性能：图片过多时改用分页或虚拟列表减少 DOM 压力。
- 评论功能：默认不启用；如需多端评论，使用 Giscus（需 GitHub 仓库与配置）。

## 开发规范与注释模板
- 命名规范：HTML `kebab-case`；CSS BEM 或 `kebab-case`；JS `camelCase`。
- 注释要求：所有函数与复杂逻辑添加中文注释，包含参数、返回值、异常说明。
```js
/**
 * 方法名称：示例说明
 * @param {Type} param1 参数1说明
 * @param {Type} param2 参数2说明
 * @returns {ReturnType} 返回值说明
 * @throws {Error} 异常抛出条件说明
 */
function example(param1, param2) { /* ... */ }
```