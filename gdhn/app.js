/* =====================================================================
   CỔNG GIÁO DỤC HÒA NHẬP – client
   ===================================================================== */
const S = { token: store('get', 'gdhn_token'), user: null, cfg: {}, lists: {}, users: [], signRoles: [], signLabel: {},
            namHoc: '', page: 'dashboard', students: [], ctx: {} };

const NAV = [
  { id: 'dashboard', icon: 'space_dashboard', label: 'Tổng quan' },
  { group: 'Giáo dục hòa nhập' },
  { id: 'students', icon: 'diversity_3', label: 'Học sinh khuyết tật' },
  { id: 'plans', icon: 'event_note', label: 'Kế hoạch GD cá nhân' },
  { id: 'logbook', icon: 'menu_book', label: 'Sổ đầu bài' },
  { id: 'sign', icon: 'verified', label: 'Ký số & Phê duyệt', badge: true },
  { group: 'Tổ chuyên môn' },
  { id: 'records', icon: 'folder_shared', label: 'Nộp hồ sơ, giáo án' },
  { id: 'materials', icon: 'local_library', label: 'Kho học liệu' },
  { group: 'Hệ thống', roles: ['admin', 'bgh'] },
  { id: 'admin', icon: 'admin_panel_settings', label: 'Quản trị', roles: ['admin', 'bgh'] }
];
const PAGES = {
  dashboard: { title: 'Tổng quan', sub: 'Bức tranh chung về công tác giáo dục hòa nhập', fn: pgDashboard },
  students:  { title: 'Học sinh khuyết tật', sub: 'Hồ sơ học sinh học hòa nhập', fn: pgStudents },
  plans:     { title: 'Kế hoạch giáo dục cá nhân', sub: '4 giai đoạn trong năm học', fn: pgPlans },
  logbook:   { title: 'Sổ đầu bài', sub: 'Ghi chép tiết dạy học sinh khuyết tật', fn: pgLogbook },
  sign:      { title: 'Ký số & Phê duyệt', sub: 'Văn bản chờ ký, lịch sử và tra cứu xác thực', fn: pgSign },
  records:   { title: 'Hồ sơ tổ chuyên môn', sub: 'Nộp, duyệt giáo án và hồ sơ chuyên môn', fn: pgRecords },
  materials: { title: 'Kho học liệu', sub: 'Chia sẻ bài giảng, tài liệu dùng chung', fn: pgMaterials },
  admin:     { title: 'Quản trị hệ thống', sub: 'Tài khoản người dùng và cấu hình', fn: pgAdmin }
};
const PHASE_DEF = [ // gợi ý thời gian 4 giai đoạn
  { s: '09-05', e: '10-31', y: 0 }, { s: '11-01', e: '01-15', y: 0, ey: 1 },
  { s: '01-16', e: '03-31', y: 1 }, { s: '04-01', e: '05-31', y: 1 }
];
const MAT_ICON = { 'Bài giảng điện tử': 'co_present', 'Giáo án mẫu': 'description', 'Phiếu học tập': 'assignment',
  'Video': 'smart_display', 'Tranh ảnh - Học cụ': 'image', 'Tài liệu tham khảo': 'menu_book', 'Đề kiểm tra': 'quiz' };

/* ---------------- Tiện ích ---------------- */
function store(op, k, v) { try { if (op === 'get') return localStorage.getItem(k); if (op === 'set') localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { return null; } }
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vn = s => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})(.*)$/); return m ? `${m[3]}/${m[2]}/${m[1]}${m[4] ? ' ' + m[4].trim().slice(0, 5) : ''}` : (s || ''); };
const todayISO = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const opts = (arr, sel, ph) => (ph !== undefined ? `<option value="">${h(ph)}</option>` : '') +
  arr.map(o => { const v = typeof o === 'object' ? o.v : o, t = typeof o === 'object' ? o.t : o; return `<option value="${h(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${h(t)}</option>`; }).join('');
const userName = em => { const u = S.users.find(x => x.Email === String(em).toLowerCase()); return u ? u.HoTen : em; };
const initials = n => String(n || '?').trim().split(/\s+/).slice(-1)[0].charAt(0).toUpperCase();
const ms = (i, cls) => `<span class="ms ${cls || ''}">${i}</span>`;
const emptyHtml = (icon, text) => `<div class="empty">${ms(icon)}${h(text)}</div>`;

function call(action, data) {
  return new Promise((resolve, reject) => {
    google.script.run
      .withSuccessHandler(r => {
        let o; try { o = JSON.parse(r); } catch (e) { return reject(new Error('Phản hồi không hợp lệ từ máy chủ')); }
        if (o.ok) return resolve(o.data);
        if (o.code === 'AUTH') { logoutLocal(); }
        reject(new Error(o.error));
      })
      .withFailureHandler(e => reject(e instanceof Error ? e : new Error(String(e && e.message || e))))
      .api(S.token, action, data || {});
  });
}
async function run(fn, text) {
  loader(true, text);
  try { return await fn(); }
  catch (e) { toast(e.message, 'err'); throw e; }
  finally { loader(false); }
}
function loader(on, text) { $('#loader').classList.toggle('hidden', !on); $('#loaderText').textContent = text || 'Đang xử lý…'; }
function toast(msg, type) {
  const t = document.createElement('div');
  t.className = 'toast ' + (type || 'ok');
  t.innerHTML = ms(type === 'err' ? 'error' : 'check_circle') + `<span>${h(msg)}</span>`;
  $('#toasts').appendChild(t);
  setTimeout(() => t.remove(), type === 'err' ? 6000 : 3500);
}
function pillStatus(s) {
  const map = { 'Nháp': 'gray', 'GV đã ký': 'info', 'Tổ trưởng đã duyệt': 'warn', 'BGH đã phê duyệt': 'ok', 'Cần ký lại': 'bad',
                'Chờ duyệt': 'warn', 'Đã duyệt': 'ok', 'Cần chỉnh sửa': 'bad', 'Hoạt động': 'ok', 'Khóa': 'bad' };
  return `<span class="pill ${map[s] || ''}">${h(s || '—')}</span>`;
}

/* ---------------- Modal & form ---------------- */
function modal(o) {
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal ${o.size || ''}">
      <div class="modal-head">${o.icon ? ms(o.icon) : ''}<h3>${h(o.title)}</h3><button class="icon-btn" data-close>${ms('close')}</button></div>
      <div class="modal-body">${o.body}</div>
      ${o.foot === false ? '' : `<div class="modal-foot"><button class="btn" data-close>Hủy</button>${(o.buttons || []).map((b, i) =>
        `<button class="btn ${b.cls || 'primary'}" data-btn="${i}">${b.icon ? ms(b.icon) : ''}${h(b.text)}</button>`).join('')}</div>`}
    </div>`;
  const close = () => bg.remove();
  bg.addEventListener('mousedown', e => { if (e.target === bg) close(); });
  $$('[data-close]', bg).forEach(b => b.onclick = close);
  (o.buttons || []).forEach((b, i) => {
    const el = $(`[data-btn="${i}"]`, bg);
    el.onclick = async () => {
      const form = $('form', bg);
      if (form && b.validate !== false && !form.reportValidity()) return;
      el.disabled = true;
      try { const r = await b.onClick(bg, close); if (r !== false) close(); }
      catch (e) { /* đã toast */ }
      finally { el.disabled = false; }
    };
  });
  $('#modalRoot').appendChild(bg);
  if (o.onOpen) o.onOpen(bg);
  const f = $('input:not([type=hidden]),select,textarea', bg); if (f && !o.noFocus) setTimeout(() => f.focus(), 50);
  return { el: bg, close };
}
function formHtml(fields, v) {
  v = v || {};
  return `<form class="form-grid" onsubmit="return false">${fields.map(f => {
    const val = v[f.k] !== undefined ? v[f.k] : (f.def !== undefined ? f.def : '');
    const req = f.req ? 'required' : '';
    const lab = `${h(f.label)}${f.req ? ' <span class="req">*</span>' : ''}${f.hint ? ` <span class="hint">${h(f.hint)}</span>` : ''}`;
    let input;
    if (f.type === 'textarea') input = `<textarea name="${f.k}" ${req} rows="${f.rows || 3}" placeholder="${h(f.ph || '')}">${h(val)}</textarea>`;
    else if (f.type === 'select') input = `<select name="${f.k}" ${req} ${f.multiple ? 'multiple size="5"' : ''}>${f.multiple
        ? f.options.map(o => `<option value="${h(o.v)}" ${String(val).toLowerCase().split(/[,;\s]+/).includes(String(o.v).toLowerCase()) ? 'selected' : ''}>${h(o.t)}</option>`).join('')
        : opts(f.options, val, f.ph)}</select>`;
    else if (f.type === 'html') input = f.html;
    else input = `<input name="${f.k}" type="${f.type || 'text'}" value="${h(val)}" ${req} placeholder="${h(f.ph || '')}" ${f.attrs || ''}>`;
    if (f.ai) return `<div class="lbl full"><div class="lbl-row"><span>${lab}</span><span class="ai-acts">
        <button type="button" class="ai-chip" data-ai="write" data-f="${f.k}" title="AI viết gợi ý cho mục này">${ms('auto_awesome')} Gợi ý</button>
        <button type="button" class="ai-chip" data-ai="improve" data-f="${f.k}" title="AI hoàn thiện nội dung bạn đã viết">${ms('magic_button')} Hoàn thiện</button></span></div>
      ${input}<div class="ai-sug hidden" data-sug="${f.k}"></div></div>`;
    const tag = f.type === 'html' ? 'div' : 'label';
    return `<${tag} class="lbl ${f.full ? 'full' : ''}">${f.label ? `<span>${lab}</span>` : ''}${input}</${tag}>`;
  }).join('')}</form>`;
}
function readForm(root) {
  const o = {};
  $$('[name]', root).forEach(el => {
    if (el.type === 'file' || (el.type === 'radio' && !el.checked)) return;
    if (el.multiple) o[el.name] = $$('option:checked', el).map(x => x.value).join(',');
    else o[el.name] = el.value.trim();
  });
  return o;
}
function readFile(input) {
  const f = input && input.files && input.files[0];
  if (!f) return Promise.resolve(null);
  if (f.size > 45 * 1024 * 1024) return Promise.reject(new Error('Tệp quá lớn (tối đa 45MB). Với tệp lớn hãy dùng đường link Drive.'));
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res({ name: f.name, mime: f.type || 'application/octet-stream', base64: String(r.result).split(',')[1] });
    r.onerror = () => rej(new Error('Không đọc được tệp'));
    r.readAsDataURL(f);
  });
}
function dropzone(name, accept) {
  return `<div class="dropzone" data-dz><input type="file" name="${name}" ${accept ? `accept="${accept}"` : ''} hidden>
    ${ms('cloud_upload')}<div><b>Chọn tệp</b> hoặc kéo thả vào đây</div><small class="dz-name">Word, PDF, PowerPoint, hình ảnh, video…</small></div>`;
}
function bindDropzone(root) {
  $$('[data-dz]', root).forEach(dz => {
    const inp = $('input', dz), nm = $('.dz-name', dz);
    const show = () => { if (inp.files[0]) nm.innerHTML = `<b>${h(inp.files[0].name)}</b> · ${(inp.files[0].size / 1048576).toFixed(2)} MB`; };
    dz.onclick = () => inp.click();
    inp.onchange = show;
    dz.ondragover = e => { e.preventDefault(); dz.classList.add('drag'); };
    dz.ondragleave = () => dz.classList.remove('drag');
    dz.ondrop = e => { e.preventDefault(); dz.classList.remove('drag'); inp.files = e.dataTransfer.files; show(); };
  });
}
function downloadB64(o) {
  if (o.url) { window.open(o.url, '_blank'); return; }
  const bin = atob(o.base64), arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([arr], { type: o.mime }));
  a.download = o.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ---------------- Khởi động ---------------- */
document.addEventListener('DOMContentLoaded', init);
async function init() {
  $('#loginForm').onsubmit = doLogin;
  $('#btnVerifyPublic').onclick = () => verifyDialog();
  $('#menuBtn').onclick = () => toggleSide(true);
  $('#scrim').onclick = () => toggleSide(false);
  $('#userChip').onclick = e => { e.stopPropagation(); $('#userMenu').classList.toggle('open'); };
  document.addEventListener('click', () => $('#userMenu').classList.remove('open'));
  $$('#userMenu button').forEach(b => b.onclick = () => b.dataset.act === 'logout' ? logout() : passwordDialog());
  $('#yearSel').onchange = e => { S.namHoc = e.target.value; go(S.page); };
  if (!S.token) return showLogin();
  try { await loadBoot(); } catch (e) { showLogin(); }
}
function showLogin() { $('#login').classList.remove('hidden'); $('#app').classList.add('hidden'); }
async function doLogin(e) {
  e.preventDefault();
  const d = readForm(e.target);
  $('#loginErr').textContent = '';
  const btn = $('button[type=submit]', e.target); btn.disabled = true;
  try {
    const r = await call('login', d);
    S.token = r.token; store('set', 'gdhn_token', r.token);
    await loadBoot();
  } catch (err) { $('#loginErr').textContent = err.message; }
  finally { btn.disabled = false; }
}
async function loadBoot() {
  const b = await call('bootstrap');
  Object.assign(S, { user: b.user, cfg: b.cfg, lists: b.lists, users: b.users, signRoles: b.signRoles, signLabel: b.signLabel, appUrl: b.appUrl, roles: b.roles, aiEnabled: b.aiEnabled });
  S.namHoc = S.namHoc || b.cfg.NamHoc;
  $('#login').classList.add('hidden'); $('#app').classList.remove('hidden');
  $('#userName').textContent = b.user.HoTen;
  $('#userRole').textContent = b.user.TenVaiTro + (b.user.To ? ' · ' + b.user.To : '');
  $('#avatar').textContent = initials(b.user.HoTen);
  $('#schoolName').textContent = b.cfg.TenTruong;
  const y0 = parseInt(String(b.cfg.NamHoc).slice(0, 4)) || new Date().getFullYear();
  $('#yearSel').innerHTML = opts([-2, -1, 0, 1].map(i => `${y0 + i}-${y0 + i + 1}`), S.namHoc);
  renderNav();
  go(location.hash.slice(1) || 'dashboard');
}
async function logout() { try { await call('logout'); } catch (e) { } logoutLocal(); }
function logoutLocal() { store('del', 'gdhn_token'); S.token = null; showLogin(); }
function toggleSide(on) { $('#sidebar').classList.toggle('open', on); $('#scrim').classList.toggle('open', on); }

function renderNav(badge) {
  const role = S.user.VaiTro;
  $('#nav').innerHTML = NAV.filter(n => !n.roles || n.roles.includes(role)).map(n => n.group
    ? `<div class="nav-group">${h(n.group)}</div>`
    : `<button class="nav-item ${S.page === n.id ? 'active' : ''}" data-go="${n.id}">${ms(n.icon)}<span>${h(n.label)}</span>${n.badge && badge ? `<span class="badge">${badge}</span>` : ''}</button>`).join('');
  $$('#nav [data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
}
async function go(page, ctx) {
  if (!PAGES[page]) page = 'dashboard';
  if (page === 'admin' && !['admin', 'bgh'].includes(S.user.VaiTro)) page = 'dashboard';
  S.page = page; if (ctx) Object.assign(S.ctx, ctx);
  history.replaceState(null, '', '#' + page);
  $$('#nav [data-go]').forEach(b => b.classList.toggle('active', b.dataset.go === page));
  $('#pageTitle').textContent = PAGES[page].title;
  $('#pageSub').textContent = PAGES[page].sub + ' · Năm học ' + S.namHoc;
  toggleSide(false);
  const v = $('#view');
  v.innerHTML = `<div class="grid g3">${'<div class="skeleton"></div>'.repeat(6)}</div>`;
  try { await PAGES[page].fn(v); }
  catch (e) { v.innerHTML = `<div class="card">${emptyHtml('error', e.message)}</div>`; }
}
async function ensureStudents(force) {
  if (!S.students.length || force) S.students = await call('students.list');
  return S.students;
}

/* =====================================================================
   TRANG: TỔNG QUAN
   ===================================================================== */
async function pgDashboard(v) {
  const d = await call('dashboard', { namHoc: S.namHoc });
  renderNav(d.canKy);
  const stat = (icon, label, val, page) => `<div class="card stat" ${page ? `style="cursor:pointer" onclick="go('${page}')"` : ''}>
      <div class="ic">${ms(icon)}</div><div><b>${val}</b><small>${h(label)}</small></div></div>`;
  const t = d.tongHS || 1;
  v.innerHTML = `
    <div class="hero">
      <div><h2>Xin chào, ${h(S.user.HoTen)} 👋</h2><p>${h(S.cfg.TenTruong)} · Năm học ${h(S.namHoc)}${d.canKy ? ` · Bạn có <b>${d.canKy}</b> việc cần ký/duyệt` : ''}</p></div>
      <div class="actions">
        <button class="btn gold" onclick="go('plans')">${ms('add_notes')} Lập kế hoạch</button>
        <button class="btn" onclick="go('logbook')">${ms('edit_note')} Ghi sổ đầu bài</button>
        <button class="btn" onclick="go('records')">${ms('upload_file')} Nộp giáo án</button>
      </div>
    </div>
    <div class="grid g3">
      ${stat('diversity_3', 'Học sinh khuyết tật', d.tongHS, 'students')}
      ${stat('event_note', 'Kế hoạch giai đoạn đã lập', d.tongKH, 'plans')}
      ${stat('menu_book', 'Tiết dạy đã ghi sổ', d.tongTiet, 'logbook')}
      ${stat('verified', 'Việc chờ ký / duyệt', d.canKy, 'sign')}
      ${stat('folder_shared', `Hồ sơ đã nộp (${d.choDuyet} chờ duyệt)`, d.tongHoSo, 'records')}
      ${stat('local_library', 'Học liệu dùng chung', d.tongHocLieu, 'materials')}
    </div>
    <div class="grid g2 mt">
      <div class="card">
        <div class="card-head"><h3>${ms('timeline')} Tiến độ kế hoạch theo giai đoạn</h3>
          <div class="legend"><span><i style="background:var(--navy-600)"></i>Đã lập</span><span><i style="background:#16a34a"></i>Đã phê duyệt</span></div></div>
        ${d.phases.map(p => `<div class="phase-row"><b>Giai đoạn ${p.gd}</b>
          <div class="bar"><i style="width:${Math.min(100, p.coKH / t * 100)}%"></i><i class="ok" style="width:${Math.min(100, p.daDuyet / t * 100)}%"></i></div>
          <small class="muted">${p.daDuyet}/${p.coKH}/${d.tongHS}</small></div>`).join('')}
        <p class="hint">Định dạng: đã phê duyệt / đã lập / tổng số học sinh</p>
      </div>
      <div class="card">
        <div class="card-head"><h3>${ms('folder_open')} Hồ sơ mới nộp</h3><button class="btn sm" onclick="go('records')">Xem tất cả</button></div>
        <div class="list">${d.hoSoMoi.length ? d.hoSoMoi.map(r => `<div class="li"><div class="ic">${ms('description')}</div>
          <div class="tx"><b>${h(r.TieuDe)}</b><small>${h(r.LoaiHoSo)} · ${h(r.TenNguoiNop)} · ${vn(r.NgayNop)}</small></div>${pillStatus(r.TrangThai)}</div>`).join('')
          : emptyHtml('inbox', 'Chưa có hồ sơ nào')}</div>
      </div>
    </div>
    <div class="card mt">
      <div class="card-head"><h3>${ms('auto_stories')} Học liệu mới chia sẻ</h3><button class="btn sm" onclick="go('materials')">Vào kho học liệu</button></div>
      <div class="list">${d.hocLieuMoi.length ? d.hocLieuMoi.map(m => `<div class="li"><div class="ic">${ms(MAT_ICON[m.Loai] || 'draft')}</div>
        <div class="tx"><b>${h(m.TieuDe)}</b><small>${h(m.MonHoc)} · ${h(m.Khoi)} · ${h(m.TenNguoiChiaSe)}</small></div><span class="pill">${h(m.Loai)}</span></div>`).join('')
        : emptyHtml('library_books', 'Chưa có học liệu')}</div>
    </div>`;
}

/* =====================================================================
   TRANG: HỌC SINH
   ===================================================================== */
async function pgStudents(v) {
  const list = await ensureStudents(true);
  v.innerHTML = `
    <div class="toolbar">
      <div class="search">${ms('search')}<input id="stuQ" placeholder="Tìm theo tên, lớp, dạng khuyết tật…"></div>
      <select id="stuDang">${opts(S.lists.DangKhuyetTat, '', 'Tất cả dạng khuyết tật')}</select>
      <span class="spacer"></span>
      <button class="btn primary" id="addStu">${ms('person_add')} Thêm học sinh</button>
    </div>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>#</th><th>Họ và tên</th><th>Ngày sinh</th><th>Lớp</th><th>Dạng khuyết tật</th>
      <th>Mức độ</th><th>GV phụ trách</th><th></th></tr></thead><tbody id="stuBody"></tbody></table></div>`;
  const draw = () => {
    const q = $('#stuQ').value.toLowerCase(), dg = $('#stuDang').value;
    const rows = list.filter(s => (!dg || s.DangKhuyetTat === dg) && (!q || [s.HoTen, s.Lop, s.DangKhuyetTat].join(' ').toLowerCase().includes(q)));
    $('#stuBody').innerHTML = rows.length ? rows.map((s, i) => `<tr>
      <td>${i + 1}</td><td><b>${h(s.HoTen)}</b><br><small class="muted">${h(s.GioiTinh)}</small></td><td>${vn(s.NgaySinh)}</td><td>${h(s.Lop)}</td>
      <td>${h(s.DangKhuyetTat)}</td><td>${s.MucDo ? `<span class="pill ${s.MucDo === 'Nhẹ' ? 'info' : 'warn'}">${h(s.MucDo)}</span>` : ''}</td>
      <td>${String(s.GVPhuTrach).split(/[,;]+/).filter(Boolean).map(e => h(userName(e.trim()))).join('<br>')}</td>
      <td class="acts">
        <button class="btn sm" onclick="go('plans',{maHS:'${s.Ma}'})" title="Kế hoạch">${ms('event_note')}</button>
        <button class="btn sm" onclick="go('logbook',{maHS:'${s.Ma}'})" title="Sổ đầu bài">${ms('menu_book')}</button>
        <button class="btn sm" data-edit="${s.Ma}" title="Sửa">${ms('edit')}</button>
        <button class="btn sm danger" data-del="${s.Ma}" title="Xóa">${ms('delete')}</button>
      </td></tr>`).join('') : `<tr><td colspan="8">${emptyHtml('person_search', 'Chưa có học sinh. Bấm “Thêm học sinh” để bắt đầu.')}</td></tr>`;
    $$('[data-edit]').forEach(b => b.onclick = () => studentDialog(list.find(s => s.Ma === b.dataset.edit)));
    $$('[data-del]').forEach(b => b.onclick = () => confirmDlg('Xóa học sinh này?', async () => {
      await run(() => call('students.delete', { Ma: b.dataset.del })); toast('Đã xóa học sinh'); go('students');
    }));
  };
  $('#stuQ').oninput = draw; $('#stuDang').onchange = draw; $('#addStu').onclick = () => studentDialog();
  draw();
}
function studentDialog(s) {
  s = s || {};
  const gvOpts = S.users.filter(u => u.VaiTro !== 'admin' || u.Email === S.user.Email).map(u => ({ v: u.Email, t: `${u.HoTen}${u.To ? ' – ' + u.To : ''}` }));
  modal({
    title: s.Ma ? 'Cập nhật thông tin học sinh' : 'Thêm học sinh khuyết tật', icon: 'person', size: 'lg',
    body: formHtml([
      { k: 'HoTen', label: 'Họ và tên', req: true }, { k: 'NgaySinh', label: 'Ngày sinh', type: 'date' },
      { k: 'GioiTinh', label: 'Giới tính', type: 'select', options: ['Nam', 'Nữ'], ph: '— Chọn —' },
      { k: 'Lop', label: 'Lớp', req: true, ph: 'VD: 3A' },
      { k: 'DangKhuyetTat', label: 'Dạng khuyết tật', type: 'select', options: S.lists.DangKhuyetTat, ph: '— Chọn —', req: true },
      { k: 'MucDo', label: 'Mức độ khuyết tật', type: 'select', options: S.lists.MucDo, ph: '— Chọn —' },
      { k: 'GVPhuTrach', label: 'Giáo viên phụ trách / dạy', type: 'select', multiple: true, options: gvOpts, full: true, def: S.user.Email, hint: '(giữ Ctrl để chọn nhiều)' },
      { k: 'PhuHuynh', label: 'Cha/mẹ (người giám hộ)' }, { k: 'SDT', label: 'Điện thoại', type: 'tel' },
      { k: 'DiaChi', label: 'Địa chỉ', full: true }, { k: 'GhiChu', label: 'Ghi chú (đặc điểm, sở thích, lưu ý)', type: 'textarea', full: true }
    ], s),
    buttons: [{ text: 'Lưu', icon: 'save', onClick: async bg => {
      await run(() => call('students.save', Object.assign({ Ma: s.Ma }, readForm(bg))));
      toast('Đã lưu học sinh'); S.students = []; if (S.page === 'students') go('students');
    } }]
  });
}
function confirmDlg(text, onYes) {
  modal({ title: 'Xác nhận', icon: 'help', size: 'sm', body: `<p>${h(text)}</p>`, noFocus: true,
    buttons: [{ text: 'Đồng ý', cls: 'primary', onClick: onYes }] });
}

/* =====================================================================
   CHỌN HỌC SINH (dùng chung cho Kế hoạch & Sổ đầu bài)
   ===================================================================== */
async function studentPicker(v, extra) {
  const list = await ensureStudents();
  if (!list.length) { v.innerHTML = `<div class="card">${emptyHtml('person_add', 'Bạn chưa có học sinh nào. Hãy thêm học sinh trước.')}<div style="text-align:center"><button class="btn primary" onclick="go('students')">Đến trang Học sinh</button></div></div>`; return null; }
  if (!S.ctx.maHS || !list.find(s => s.Ma === S.ctx.maHS)) S.ctx.maHS = list[0].Ma;
  const s = list.find(x => x.Ma === S.ctx.maHS);
  v.innerHTML = `
    <div class="card" style="margin-bottom:18px">
      <div class="stu-head">
        <div class="av">${h(initials(s.HoTen))}</div>
        <div style="flex:1;min-width:220px"><h3 style="font-size:18px;color:var(--navy-800)">${h(s.HoTen)}</h3>
          <div class="kv"><span>Lớp <b>${h(s.Lop)}</b></span><span>Ngày sinh <b>${vn(s.NgaySinh) || '—'}</b></span><span>Dạng KT <b>${h(s.DangKhuyetTat || '—')}</b></span><span>Mức độ <b>${h(s.MucDo || '—')}</b></span></div></div>
        <select id="pickStu" style="width:auto;min-width:260px">${opts(list.map(x => ({ v: x.Ma, t: `${x.HoTen} – ${x.Lop}` })), s.Ma)}</select>
      </div>
    </div><div id="sub"></div>`;
  $('#pickStu').onchange = e => { S.ctx.maHS = e.target.value; go(S.page); };
  return s;
}

/* =====================================================================
   TRANG: KẾ HOẠCH GIÁO DỤC CÁ NHÂN
   ===================================================================== */
function phaseDates(g) {
  const y = parseInt(S.namHoc.slice(0, 4)), p = PHASE_DEF[g - 1];
  return { TuNgay: `${y + p.y}-${p.s}`, DenNgay: `${y + (p.ey !== undefined ? p.ey : p.y)}-${p.e}` };
}
function sigSteps(sigs) {
  return `<div class="sig-steps">${['NguoiLap', 'ToTruong', 'HieuTruong'].map(r => {
    const s = (sigs || []).find(x => x.VaiTroKy === r);
    const cls = s ? (s.valid ? 'on' : 'off') : '';
    const label = { NguoiLap: 'Người lập', ToTruong: 'Tổ trưởng', HieuTruong: 'Hiệu trưởng' }[r];
    return `<div class="sig-step ${cls}" title="${s ? h(s.TenNguoiKy + ' · ' + s.ThoiGian + ' · Mã ' + s.MaXacThuc + (s.valid ? '' : ' (nội dung đã thay đổi)')) : 'Chưa ký'}">
      <b>${label}</b>${s ? (s.valid ? '✔ ' + h(vn(s.ThoiGian).slice(0, 10)) : '⚠ cần ký lại') : 'Chưa ký'}</div>`;
  }).join('')}</div>`;
}
async function pgPlans(v) {
  const s = await studentPicker(v); if (!s) return;
  const sub = $('#sub');
  const plans = await call('plans.list', { maHS: s.Ma, namHoc: S.namHoc });
  sub.innerHTML = `
    <div class="toolbar">
      <h3 style="color:var(--navy-800)">Kế hoạch năm học ${h(S.namHoc)}</h3><span class="spacer"></span>
      ${S.aiEnabled ? `<button class="btn ai" id="aiChatBtn">${ms('auto_awesome')} Trợ lý AI Gemini</button>`
        : S.user.VaiTro === 'admin' ? `<button class="btn" onclick="go('admin',{adminTab:'ai'})">${ms('auto_awesome')} Kích hoạt trợ lý AI</button>` : ''}
      <button class="btn" id="caYear">${ms('workspace_premium')} Ký số CA cả năm</button>
      <button class="btn" id="expAllW">${ms('description')} Xuất cả năm (Word)</button>
      <button class="btn primary" id="expAllP">${ms('picture_as_pdf')} Xuất cả năm (PDF)</button>
    </div>
    <div class="grid g4">${[1, 2, 3, 4].map(g => {
      const p = plans.find(x => Number(x.GiaiDoan) === g);
      const dd = p ? p : phaseDates(g);
      return `<div class="card phase ${!p ? 'none' : p.TrangThai === 'BGH đã phê duyệt' ? 'done' : ''}">
        <div class="ph-top"><div class="num">${g}</div><div style="flex:1"><h4>Giai đoạn ${g}</h4><div class="dates">${vn(dd.TuNgay)} → ${vn(dd.DenNgay)}</div></div>
          ${p ? pillStatus(p.TrangThai) : '<span class="pill gray">Chưa lập</span>'}</div>
        <div class="goal">${p ? `<b>Mục tiêu:</b> ${h(p.MucTieu)}` : '<span class="muted">Chưa có kế hoạch cho giai đoạn này.</span>'}</div>
        ${p ? sigSteps(p.sigs) : ''}
        ${p && p.ca ? `<div class="ca-badge ${p.ca.ok ? '' : 'bad'}" title="${h(p.ca.KetQua)}">${ms(p.ca.ok ? 'workspace_premium' : 'gpp_bad')} Bản ký số CA: ${h(p.ca.signers.join(', '))}</div>` : ''}
        <div class="btns">
          <button class="btn sm ${p ? '' : 'primary'}" data-plan="${g}">${ms(p ? 'edit' : 'add')} ${p ? 'Sửa / đánh giá' : 'Lập kế hoạch'}</button>
          ${p ? `<button class="btn sm gold" data-sign="${p.Ma}">${ms('draw')} Ký số</button>
                 <button class="btn sm" data-ca="${g}" title="Ký số bằng chứng thư số CA (có giá trị pháp lý)">${ms('workspace_premium')} Ký CA</button>
                 <button class="btn sm" data-exp="${g}" data-f="docx" title="Xuất Word">${ms('description')} Word</button>
                 <button class="btn sm" data-exp="${g}" data-f="pdf" title="Xuất PDF">${ms('picture_as_pdf')} PDF</button>
                 <button class="btn sm danger" data-delp="${p.Ma}" title="Xóa">${ms('delete')}</button>` : ''}
        </div></div>`;
    }).join('')}</div>
    <div class="card mt"><h3>${ms('info')} Quy trình ký duyệt</h3>
      <div class="kv"><span><b>1.</b> Giáo viên lập kế hoạch → ký số (Người lập)</span><span><b>2.</b> Tổ trưởng chuyên môn ký duyệt</span><span><b>3.</b> Hiệu trưởng ký phê duyệt</span>
      <span><b>Lưu ý:</b> sửa nội dung sau khi ký → trạng thái “Cần ký lại”, chữ ký cũ không còn hiệu lực.</span></div></div>`;
  $$('[data-plan]', sub).forEach(b => b.onclick = () => planDialog(s, Number(b.dataset.plan), plans.find(x => Number(x.GiaiDoan) === Number(b.dataset.plan))));
  $$('[data-sign]', sub).forEach(b => { const p = plans.find(x => x.Ma === b.dataset.sign); b.onclick = () => signDialog({ loai: 'KH', maTL: p.Ma, ten: `Kế hoạch GDCN – Giai đoạn ${p.GiaiDoan} – ${s.HoTen}`, trangThai: p.TrangThai }); });
  $$('[data-exp]', sub).forEach(b => b.onclick = () => exportDoc({ loai: 'KH', maHS: s.Ma, namHoc: S.namHoc, giaiDoan: Number(b.dataset.exp), format: b.dataset.f }));
  $$('[data-delp]', sub).forEach(b => b.onclick = () => confirmDlg('Xóa kế hoạch giai đoạn này?', async () => { await run(() => call('plans.delete', { Ma: b.dataset.delp })); toast('Đã xóa'); go('plans'); }));
  if ($('#aiChatBtn')) $('#aiChatBtn').onclick = () => aiChat(s);
  $$('[data-ca]', sub).forEach(b => b.onclick = () => caDialog({ loai: 'KH', maHS: s.Ma, namHoc: S.namHoc, giaiDoan: Number(b.dataset.ca), ten: `Kế hoạch GDCN – Giai đoạn ${b.dataset.ca} – ${s.HoTen}` }));
  $('#caYear').onclick = () => caDialog({ loai: 'KH', maHS: s.Ma, namHoc: S.namHoc, giaiDoan: 0, ten: `Kế hoạch GDCN cả năm – ${s.HoTen}` });
  $('#expAllW').onclick = () => exportDoc({ loai: 'KH', maHS: s.Ma, namHoc: S.namHoc, giaiDoan: 0, format: 'docx' });
  $('#expAllP').onclick = () => exportDoc({ loai: 'KH', maHS: s.Ma, namHoc: S.namHoc, giaiDoan: 0, format: 'pdf' });
}
function planDialog(s, g, p) {
  const base = p || Object.assign({ NguoiThucHien: S.user.HoTen }, phaseDates(g));
  const ai = !!S.aiEnabled;
  const m = modal({
    title: `Kế hoạch giai đoạn ${g} – ${s.HoTen}`, icon: 'event_note', size: 'lg',
    body: (p && p.TrangThai !== 'Nháp' ? `<div class="sign-box">${ms('warning')}<div>Kế hoạch đã được ký. Nếu thay đổi nội dung, trạng thái sẽ chuyển sang <b>“Cần ký lại”</b>.</div></div>` : '') +
      (ai ? `<div class="ai-bar">
          <div class="ai-bar-top"><span class="ai-logo">${ms('auto_awesome')}</span><div style="flex:1"><b>Trợ lý AI Gemini</b><br><small>Gợi ý dựa trên dạng khuyết tật, kết quả các giai đoạn trước và sổ đầu bài. Họ tên học sinh đã được ẩn khi gửi AI.</small></div></div>
          <div class="ai-bar-row"><input id="aiIns" placeholder="Yêu cầu thêm (tùy chọn): VD tập trung kỹ năng giao tiếp, tự phục vụ; học sinh thích âm nhạc…">
            <button type="button" class="btn sm ai" id="aiDraft">${ms('auto_awesome')} Soạn nháp cả giai đoạn</button>
            <button type="button" class="btn sm" id="aiAsk">${ms('forum')} Hỏi trợ lý</button>
            <button type="button" class="btn sm gold hidden" id="aiUseAll">${ms('done_all')} Dùng tất cả gợi ý</button></div>
        </div>` : '') +
      formHtml([
        { k: 'TuNgay', label: 'Từ ngày', type: 'date', req: true }, { k: 'DenNgay', label: 'Đến ngày', type: 'date', req: true },
        { k: 'KhaNang', label: '1. Khả năng hiện tại của học sinh', type: 'textarea', full: true, ai, ph: 'Điểm mạnh, những gì HS đã làm được (nhận thức, ngôn ngữ, vận động, tự phục vụ, xã hội…)' },
        { k: 'NhuCau', label: '2. Nhu cầu, khó khăn', type: 'textarea', full: true, ai, ph: 'Những khó khăn, nhu cầu cần hỗ trợ' },
        { k: 'MucTieu', label: '3. Mục tiêu giáo dục', type: 'textarea', full: true, ai, req: true, rows: 4, ph: '- Kiến thức, kĩ năng…\n- Kĩ năng xã hội, giao tiếp…' },
        { k: 'NoiDung', label: '4. Nội dung giáo dục', type: 'textarea', full: true, ai, rows: 4 },
        { k: 'BienPhap', label: '5. Biện pháp, hình thức thực hiện', type: 'textarea', full: true, ai, ph: 'Phương pháp, đồ dùng, điều chỉnh, phối hợp gia đình…' },
        { k: 'NguoiThucHien', label: '6. Người thực hiện / phối hợp', type: ai ? 'textarea' : 'text', rows: 2, full: true, ai },
        { k: 'DanhGia', label: '7. Kết quả đánh giá cuối giai đoạn', type: 'textarea', full: true, ai, ph: ai ? 'Bấm “Gợi ý”: AI tổng hợp từ sổ đầu bài trong giai đoạn để đánh giá từng mục tiêu' : 'Ghi khi kết thúc giai đoạn: mục tiêu đạt / chưa đạt, điều chỉnh cho giai đoạn sau' }
      ], base),
    buttons: [{ text: 'Lưu kế hoạch', icon: 'save', onClick: async bg => {
      const d = Object.assign(readForm($('form', bg)), { Ma: p && p.Ma, MaHS: s.Ma, NamHoc: S.namHoc, GiaiDoan: g });
      await run(() => call('plans.save', d)); toast('Đã lưu kế hoạch giai đoạn ' + g); go('plans');
    } }]
  });
  if (ai) bindPlanAI(m.el, s, g);
}
function bindPlanAI(bg, s, g) {
  const form = $('form', bg);
  const field = k => $(`[name="${k}"]`, form);
  const req = extra => Object.assign({ maHS: s.Ma, namHoc: S.namHoc, giaiDoan: g, draft: readForm(form), instruction: $('#aiIns', bg).value.trim() }, extra);
  const refreshUseAll = () => $('#aiUseAll', bg).classList.toggle('hidden', !$$('.ai-sug:not(.hidden) textarea', bg).length);
  const showSug = (k, text, mode) => {
    const box = $(`[data-sug="${k}"]`, bg);
    box.classList.remove('hidden');
    box.innerHTML = `<div class="ai-sug-head">${ms('auto_awesome')} Gợi ý của AI <small>(có thể sửa trước khi dùng)</small></div>
      <textarea class="ai-sug-text" rows="${Math.min(12, Math.max(3, text.split('\n').length + 1))}">${h(text)}</textarea>
      <div class="ai-sug-acts"><button type="button" class="btn sm primary" data-use>${ms('check')} Dùng gợi ý</button>
        <button type="button" class="btn sm" data-append>${ms('playlist_add')} Thêm vào cuối</button>
        <button type="button" class="btn sm" data-retry>${ms('refresh')} Viết lại</button>
        <button type="button" class="btn sm ghost" data-dismiss>${ms('close')} Bỏ</button></div>`;
    const t = () => $('.ai-sug-text', box).value.trim();
    const close = () => { box.classList.add('hidden'); box.innerHTML = ''; refreshUseAll(); };
    $('[data-use]', box).onclick = () => { field(k).value = t(); close(); };
    $('[data-append]', box).onclick = () => { const f = field(k); f.value = (f.value.trim() ? f.value.trim() + '\n' : '') + t(); close(); };
    $('[data-retry]', box).onclick = () => aiField(k, mode || 'write');
    $('[data-dismiss]', box).onclick = close;
    refreshUseAll();
  };
  const busy = (k, on) => {
    const box = $(`[data-sug="${k}"]`, bg);
    if (on) { box.classList.remove('hidden'); box.innerHTML = `<div class="ai-loading"><span class="dot"></span><span class="dot"></span><span class="dot"></span> Gemini đang soạn…</div>`; }
  };
  const aiField = async (k, mode) => {
    if (mode === 'improve' && !field(k).value.trim()) return toast('Hãy viết nội dung trước, AI sẽ hoàn thiện giúp bạn.', 'err');
    busy(k, true);
    try { const r = await call('ai.suggest', req({ field: k, mode })); showSug(k, r.text, mode); }
    catch (e) { $(`[data-sug="${k}"]`, bg).classList.add('hidden'); toast(e.message, 'err'); }
  };
  $$('[data-ai]', bg).forEach(b => b.onclick = () => aiField(b.dataset.f, b.dataset.ai));
  $('#aiDraft', bg).onclick = async () => {
    const keys = ['KhaNang', 'NhuCau', 'MucTieu', 'NoiDung', 'BienPhap', 'NguoiThucHien'];
    keys.forEach(k => busy(k, true));
    const btn = $('#aiDraft', bg); btn.disabled = true;
    try {
      const r = await call('ai.draftPlan', req({}));
      keys.forEach(k => r[k] ? showSug(k, r[k]) : $(`[data-sug="${k}"]`, bg).classList.add('hidden'));
      toast('AI đã soạn nháp. Xem lại từng mục rồi bấm “Dùng gợi ý” hoặc “Dùng tất cả gợi ý”.');
    } catch (e) { keys.forEach(k => $(`[data-sug="${k}"]`, bg).classList.add('hidden')); toast(e.message, 'err'); }
    finally { btn.disabled = false; }
  };
  $('#aiUseAll', bg).onclick = () => $$('.ai-sug:not(.hidden) [data-use]', bg).forEach(b => b.click());
  $('#aiAsk', bg).onclick = () => aiChat(s);
}

/* ---------------- Trợ lý AI dạng hội thoại ---------------- */
function mdLite(t) {
  const lines = h(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split('\n');
  let out = '', inList = false;
  lines.forEach(l => {
    const li = l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (li) { if (!inList) { out += '<ul>'; inList = true; } out += `<li>${li[1]}</li>`; return; }
    if (inList) { out += '</ul>'; inList = false; }
    const hd = l.match(/^#{1,6}\s*(.*)$/);
    out += hd ? `<p><b>${hd[1]}</b></p>` : (l.trim() ? `<p>${l}</p>` : '');
  });
  return out + (inList ? '</ul>' : '');
}
function aiChat(s) {
  const msgs = [];
  const quick = ['Gợi ý hoạt động phát triển ngôn ngữ – giao tiếp', 'Cách điều chỉnh bài Toán trong lớp cho em',
    'Xử lý khi em có hành vi la hét, bỏ chỗ ngồi', 'Đồ dùng dạy học tự làm phù hợp', 'Hướng dẫn phụ huynh hỗ trợ tại nhà', 'Nhận xét kế hoạch cả năm của em'];
  const m = modal({ title: 'Trợ lý AI giáo dục hòa nhập', icon: 'auto_awesome', size: 'lg', foot: false,
    body: `<div class="chat">
      <div class="chat-ctx">${ms('person')} Đang hỗ trợ cho học sinh: <b>${h(s.HoTen)}</b> · ${h(s.DangKhuyetTat || '')} · Lớp ${h(s.Lop)} <small class="muted">(AI chỉ nhận thông tin đã ẩn danh)</small></div>
      <div class="chat-log" id="chatLog"><div class="msg ai"><div class="bubble">Xin chào! Tôi có thể gợi ý mục tiêu, hoạt động, biện pháp hỗ trợ, cách đánh giá… cho học sinh này. Bạn cần hỗ trợ gì?</div></div></div>
      <div class="chat-quick">${quick.map(q => `<button type="button" class="ai-chip" data-q="${h(q)}">${h(q)}</button>`).join('')}</div>
      <form class="chat-input" onsubmit="return false"><textarea id="chatIn" rows="2" placeholder="Nhập câu hỏi… (Enter để gửi, Shift+Enter xuống dòng)"></textarea>
        <button class="btn ai" id="chatSend">${ms('send')}</button></form></div>` });
  const log = $('#chatLog', m.el), inp = $('#chatIn', m.el), send = $('#chatSend', m.el);
  const add = (role, text) => {
    const d = document.createElement('div');
    d.className = 'msg ' + (role === 'user' ? 'user' : 'ai');
    d.innerHTML = `<div class="bubble">${role === 'user' ? h(text).replace(/\n/g, '<br>') : mdLite(text)}</div>` +
      (role === 'model' ? `<button type="button" class="copy-btn" title="Sao chép">${ms('content_copy')} Sao chép</button>` : '');
    if (role === 'model') $('.copy-btn', d).onclick = () => { navigator.clipboard && navigator.clipboard.writeText(text.replace(/\*\*/g, '')); toast('Đã sao chép'); };
    log.appendChild(d); log.scrollTop = log.scrollHeight; return d;
  };
  const ask = async text => {
    text = String(text || '').trim(); if (!text) return;
    inp.value = ''; add('user', text); msgs.push({ role: 'user', text });
    const wait = document.createElement('div'); wait.className = 'msg ai';
    wait.innerHTML = '<div class="bubble ai-loading"><span class="dot"></span><span class="dot"></span><span class="dot"></span></div>';
    log.appendChild(wait); log.scrollTop = log.scrollHeight; send.disabled = true;
    try { const r = await call('ai.chat', { maHS: s.Ma, namHoc: S.namHoc, messages: msgs }); wait.remove(); msgs.push({ role: 'model', text: r.text }); add('model', r.text); }
    catch (e) { wait.remove(); msgs.pop(); add('model', '⚠ ' + e.message); }
    finally { send.disabled = false; inp.focus(); }
  };
  send.onclick = () => ask(inp.value);
  inp.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(inp.value); } };
  $$('[data-q]', m.el).forEach(b => b.onclick = () => ask(b.dataset.q));
}

/* =====================================================================
   KÝ SỐ & XUẤT FILE
   ===================================================================== */
function signDialog(doc) {
  if (!S.signRoles.length) return toast('Tài khoản của bạn không có quyền ký.', 'err');
  const pre = doc.vaiTro || (doc.trangThai === 'GV đã ký' && S.signRoles.includes('ToTruong') ? 'ToTruong'
            : doc.trangThai === 'Tổ trưởng đã duyệt' && S.signRoles.includes('HieuTruong') ? 'HieuTruong' : S.signRoles[0]);
  modal({
    title: 'Ký số văn bản', icon: 'draw', size: 'sm',
    body: `<div class="sign-box">${ms('verified_user')}<div><b>${h(doc.ten)}</b><br><small class="muted">Người ký: ${h(S.user.HoTen)} · ${h(S.user.ChucVu || S.user.TenVaiTro)}</small></div></div>` +
      formHtml([
        { k: 'vaiTro', label: 'Ký với vai trò', type: 'select', options: S.signRoles.map(r => ({ v: r, t: S.signLabel[r] })), req: true, full: true },
        ...(doc.loai === 'SDB' ? [{ k: 'denNgay', label: 'Xác nhận nội dung sổ đến ngày', type: 'date', def: todayISO(), req: true, full: true }] : []),
        { k: 'ghiChu', label: 'Ý kiến / ghi chú', full: true, ph: 'VD: Đồng ý, đề nghị thực hiện' },
        { k: 'matKhau', label: 'Nhập mật khẩu để xác nhận ký', type: 'password', req: true, full: true, attrs: 'autocomplete="current-password"' }
      ], { vaiTro: pre }) +
      `<p class="hint" style="margin-top:12px">Hệ thống ghi nhận dấu thời gian, băm SHA-256 nội dung văn bản và sinh mã xác thực. Mã được in trên file Word/PDF để tra cứu.</p>`,
    buttons: [{ text: 'Ký số', icon: 'draw', cls: 'gold', onClick: async bg => {
      const r = await run(() => call('sign.do', Object.assign({ loai: doc.loai, maTL: doc.maTL, maHS: doc.maHS, namHoc: doc.namHoc }, readForm(bg))), 'Đang ký số…');
      modal({ title: 'Ký số thành công', icon: 'task_alt', size: 'sm', body: `<div class="sign-box">${ms('verified')}<div><b>${h(r.TenTL)}</b><br>Thời gian: ${h(r.ThoiGian)}<br>Mã xác thực: <b style="font-size:16px;letter-spacing:.05em">${h(r.MaXacThuc)}</b></div></div>`, buttons: [] });
      go(S.page);
    } }]
  });
}
/* ---------------- Ký số CA (có giá trị pháp lý) ---------------- */
function caSigHtml(g, i) {
  const ok = v => v === true ? `<span class="pill ok">${ms('check')} Đạt</span>` : v === false ? `<span class="pill bad">${ms('close')} Không đạt</span>` : '<span class="pill gray">Không xác định</span>';
  if (g.error) return `<div class="ca-sig bad"><b>Chữ ký ${i + 1}:</b> ${h(g.error)}</div>`;
  const sg = g.signer || {}, is = g.issuer || {};
  return `<div class="ca-sig ${g.integrity === false ? 'bad' : ''}">
    <div class="ca-sig-head">${ms(g.integrity === false ? 'gpp_bad' : 'workspace_premium')}<div><b>${i + 1}. ${h(sg.CN || '—')}</b>
      <small>${h([sg.T, sg.OU, sg.O].filter(Boolean).join(' · '))}</small></div>
      ${g.matched ? `<span class="pill info" title="Tên trên chứng thư khớp với tài khoản">${ms('person_check')} ${h(g.matched)}</span>` : ''}</div>
    <table class="kvt">
      <tr><td>Tổ chức cung cấp dịch vụ chứng thực</td><td>${h(is.CN || '—')}${is.O && is.O !== is.CN ? ` <small class="muted">(${h(is.O)})</small>` : ''}</td></tr>
      <tr><td>Thời điểm ký (khai báo)</td><td>${h(g.signingTime || '—')}${g.hasTimestamp ? ` <span class="pill ok">${ms('schedule')} Có dấu thời gian TSA</span>` : ''}</td></tr>
      <tr><td>Hiệu lực chứng thư</td><td>${h(g.notBefore || '?')} → ${h(g.notAfter || '?')} ${g.certValidAtSigning === false ? '<span class="pill bad">Ngoài hạn khi ký</span>' : ''}</td></tr>
      <tr><td>Số hiệu chứng thư</td><td><code>${h(g.serial || '—')}</code></td></tr>
      <tr><td>Toàn vẹn nội dung</td><td>${ok(g.integrity)} <small class="muted">${g.coversWhole ? 'Chữ ký bao phủ toàn bộ tệp' : 'Ký trên phiên bản trước; có nội dung được thêm sau (thường là chữ ký kế tiếp)'}</small></td></tr>
    </table></div>`;
}
function caDialog(o) {
  const exp = o.loai === 'HS' ? null : { loai: o.loai, maHS: o.maHS, namHoc: o.namHoc, giaiDoan: o.giaiDoan || 0, format: 'pdf' };
  const m = modal({ title: 'Ký số bằng chứng thư số (có giá trị pháp lý)', icon: 'workspace_premium', size: 'lg', foot: false,
    body: `<div class="sign-box">${ms('description')}<div><b>${h(o.ten)}</b><br><small class="muted">Ký bằng chữ ký số do tổ chức cung cấp dịch vụ chứng thực được cấp phép (VNPT, Viettel, FPT, BKAV, MISA…) hoặc chữ ký số chuyên dùng công vụ (Ban Cơ yếu Chính phủ).</small></div></div>
      <div class="ca-steps">
        <div class="ca-step"><span class="n">1</span><div><b>Lấy bản PDF cần ký</b><small>${exp ? 'Bản xuất từ hệ thống (đã có khối chữ ký). Người ký sau tải <b>bản đã ký mới nhất</b> ở danh sách bên dưới để ký tiếp.' : 'Tải tệp hồ sơ (PDF) hoặc bản đã ký mới nhất bên dưới.'}</small>
          ${exp ? `<button class="btn sm" id="caExp">${ms('picture_as_pdf')} Xuất PDF</button>` : `<button class="btn sm" id="caRec">${ms('download')} Tải tệp hồ sơ</button>`}</div></div>
        <div class="ca-step"><span class="n">2</span><div><b>Ký số bằng công cụ của bạn</b><small>
          • <b>VNPT SmartCA / Viettel MySign / FPT.eSign…</b> (ký từ xa): mở ứng dụng hoặc trang ký của nhà cung cấp → chọn tệp PDF → đặt vị trí chữ ký → xác nhận trên điện thoại.<br>
          • <b>USB token</b>: mở PDF bằng Adobe Acrobat Reader hoặc phần mềm ký của nhà cung cấp → Ký số.<br>
          • <b>Chữ ký số chuyên dùng (Ban Cơ yếu)</b>: dùng phần mềm ký số chuyên dùng (vSign…) được cấp kèm.<br>
          Thứ tự đề nghị: Người lập → Tổ trưởng → Hiệu trưởng; mỗi người ký thêm vào cùng một tệp.</small></div></div>
        <div class="ca-step"><span class="n">3</span><div style="flex:1"><b>Tải lên bản đã ký để hệ thống kiểm tra và lưu trữ</b>
          <div style="margin-top:8px">${dropzone('caFile', 'application/pdf,.pdf')}</div>
          <div style="text-align:right;margin-top:8px"><button class="btn primary" id="caUp">${ms('upload')} Tải lên &amp; kiểm tra</button></div></div></div>
      </div>
      <div id="caRes"></div>
      <h4 style="margin:18px 0 8px;color:var(--navy-800)">${ms('history')} Các bản đã ký số</h4><div id="caList">${'<div class="skeleton" style="height:60px"></div>'}</div>
      <p class="hint" style="margin-top:12px">Hệ thống đọc chữ ký trong PDF và kiểm tra tính toàn vẹn (nội dung không bị sửa sau khi ký). Việc xác thực chuỗi chứng thư và tình trạng thu hồi được thực hiện bằng công cụ kiểm tra chính thức của Trung tâm Chứng thực điện tử quốc gia (NEAC) hoặc Adobe Acrobat Reader.</p>` });
  bindDropzone(m.el);
  const q = Object.assign({ loai: o.loai, maHS: o.maHS, namHoc: o.namHoc, giaiDoan: o.giaiDoan || 0, maTL: o.maTL });
  const load = async () => {
    const list = await call('ca.list', q);
    $('#caList', m.el).innerHTML = list.length ? list.map((v, i) => `<details class="ca-ver" ${i === 0 ? 'open' : ''}><summary>
        ${ms(/không|hết hạn/i.test(v.KetQua) ? 'gpp_bad' : 'workspace_premium')}<b>${h(v.KetQua)}</b><span class="muted">· ${h(v.TenNguoiTaiLen)} · ${vn(v.ThoiGian)}${i === 0 ? ' · <b>mới nhất</b>' : ''}</span>
        <button class="btn sm" data-cadl="${v.Ma}" style="margin-left:auto">${ms('download')} Tải PDF</button></summary>
        ${v.sigs.map(caSigHtml).join('')}</details>`).join('') : emptyHtml('workspace_premium', 'Chưa có bản ký số CA nào');
    $$('[data-cadl]', m.el).forEach(b => b.onclick = async e => { e.preventDefault(); downloadB64(await run(() => call('file.download', { loai: 'CA', Ma: b.dataset.cadl }), 'Đang tải…')); });
  };
  load().catch(e => $('#caList', m.el).innerHTML = emptyHtml('error', e.message));
  if ($('#caExp', m.el)) $('#caExp', m.el).onclick = () => exportDoc(exp);
  if ($('#caRec', m.el)) $('#caRec', m.el).onclick = async () => downloadB64(await run(() => call('file.download', { loai: 'HS', Ma: o.recMa }), 'Đang tải…'));
  $('#caUp', m.el).onclick = async () => {
    let file;
    try { file = await readFile($('input[type=file]', m.el)); } catch (e) { return toast(e.message, 'err'); }
    if (!file) return toast('Vui lòng chọn tệp PDF đã ký', 'err');
    const r = await run(() => call('ca.upload', Object.assign({}, q, { file })), 'Đang kiểm tra chữ ký số…');
    const bad = /không|hết hạn/i.test(r.KetQua);
    $('#caRes', m.el).innerHTML = `<div class="sign-box" style="${bad ? 'background:var(--bad-bg);border-color:#fecaca' : 'background:var(--ok-bg);border-color:#bbf7d0'}">${ms(bad ? 'gpp_bad' : 'verified')}<div><b>${h(r.KetQua)}</b><br><small>Đã lưu bản ký số vào hồ sơ điện tử.</small></div></div>`;
    toast(bad ? 'Phát hiện chữ ký không hợp lệ!' : 'Đã kiểm tra và lưu bản ký số', bad ? 'err' : 'ok');
    load();
  };
}
async function exportDoc(p) {
  const r = await run(() => call('export.doc', p), p.format === 'pdf' ? 'Đang tạo file PDF…' : 'Đang tạo file Word…');
  downloadB64(r);
  toast('Đã xuất ' + r.name);
}
function verifyDialog(code) {
  const m = modal({
    title: 'Tra cứu mã xác thực chữ ký', icon: 'qr_code_scanner', size: 'sm',
    body: `<form onsubmit="return false"><label>Mã xác thực<input name="code" placeholder="XXXX-XXXX-XXXX" value="${h(code || '')}" required style="text-transform:uppercase;letter-spacing:.06em"></label></form><div class="verify-res" id="vres"></div>`,
    buttons: [{ text: 'Tra cứu', icon: 'search', onClick: async bg => {
      const r = await run(() => call('verify', readForm(bg)));
      $('#vres', bg).innerHTML = verifyHtml(r);
      return false;
    } }]
  });
  return m;
}
function verifyHtml(r) {
  if (!r.found) return `<div class="sign-box" style="background:var(--bad-bg);border-color:#fecaca">${ms('cancel')}<div>Không tìm thấy mã xác thực này.</div></div>`;
  return `<div class="sign-box" style="${r.intact ? 'background:var(--ok-bg);border-color:#bbf7d0' : 'background:var(--warn-bg);border-color:#fde68a'}">${ms(r.intact ? 'verified' : 'warning')}
    <div><b>${r.intact ? 'Chữ ký hợp lệ – văn bản còn nguyên vẹn' : 'Chữ ký có thật nhưng văn bản đã bị sửa sau khi ký'}</b><br>
    <small>${h(r.TenTL)}<br>Người ký: <b>${h(r.TenNguoiKy)}</b> (${h(r.ChucVu)} – ${h(r.VaiTro)})<br>Thời gian: ${h(r.ThoiGian)}</small></div></div>`;
}

/* =====================================================================
   TRANG: SỔ ĐẦU BÀI
   ===================================================================== */
async function pgLogbook(v) {
  const s = await studentPicker(v); if (!s) return;
  const sub = $('#sub');
  const data = await call('logs.list', { maHS: s.Ma, namHoc: S.namHoc });
  const months = Array.from(new Set(data.entries.map(e => e.Ngay.slice(0, 7)))).sort().reverse();
  sub.innerHTML = `
    <div class="toolbar">
      <button class="btn primary" id="addLog">${ms('add')} Ghi tiết dạy</button>
      <select id="logMonth">${opts(months.map(m => ({ v: m, t: 'Tháng ' + m.slice(5) + '/' + m.slice(0, 4) })), S.ctx.month || '', 'Tất cả các tháng')}</select>
      <select id="logMon">${opts(S.lists.DanhSachMon, '', 'Tất cả môn')}</select>
      <span class="spacer"></span>
      <button class="btn gold" id="signLog">${ms('draw')} Ký xác nhận sổ</button>
      <button class="btn" id="caLog">${ms('workspace_premium')} Ký số CA${data.ca ? ` <span class="pill ${data.ca.ok ? 'ok' : 'bad'}">${data.ca.SoChuKy}</span>` : ''}</button>
      <button class="btn" id="expLog">${ms('download')} Xuất Word / PDF</button>
    </div>
    <div class="grid split">
      <div class="table-wrap"><table class="tbl"><thead><tr><th>Ngày</th><th>Tiết</th><th>Môn</th><th>Tên bài / nội dung</th><th>Biện pháp hỗ trợ</th><th>Nhận xét HS</th><th>Mức đạt</th><th>GV</th><th></th></tr></thead>
        <tbody id="logBody"></tbody></table></div>
      <div class="card"><h3>${ms('verified')} Xác nhận ký sổ</h3>
        <div class="list">${data.sigs.length ? data.sigs.map(g => `<div class="li"><div class="ic" style="${g.valid ? '' : 'background:var(--warn-bg);color:var(--warn)'}">${ms(g.valid ? 'verified' : 'warning')}</div>
          <div class="tx"><b>${h(g.TenNguoiKy)}</b><small>${h(g.TenVaiTro)}<br>Đến ngày ${vn(g.PhamVi)} · ${h(g.ThoiGian)}<br>Mã: ${h(g.MaXacThuc)}${g.valid ? '' : ' · <b style="color:var(--warn)">sổ đã sửa sau khi ký</b>'}</small></div></div>`).join('')
          : emptyHtml('draw', 'Chưa có xác nhận')}</div></div>
    </div>`;
  const draw = () => {
    const m = $('#logMonth').value, mon = $('#logMon').value;
    S.ctx.month = m;
    const rows = data.entries.filter(e => (!m || e.Ngay.startsWith(m)) && (!mon || e.MonHoc === mon));
    $('#logBody').innerHTML = rows.length ? rows.map(e => `<tr><td style="white-space:nowrap">${vn(e.Ngay)}</td><td>${h(e.Tiet)}</td><td>${h(e.MonHoc)}</td>
      <td><b>${h(e.TenBai)}</b>${e.MucTieu ? `<br><small class="muted">MT: ${h(e.MucTieu)}</small>` : ''}</td><td>${h(e.HoTro)}</td><td>${h(e.NhanXet)}</td>
      <td>${e.XepLoai ? `<span class="pill ${/tốt|tiến bộ/i.test(e.XepLoai) ? 'ok' : /Chưa/.test(e.XepLoai) ? 'warn' : 'info'}">${h(e.XepLoai)}</span>` : ''}</td><td>${h(e.TenGV)}</td>
      <td class="acts">${e.GVDay === S.user.Email || S.user.VaiTro === 'admin' ? `<button class="btn sm" data-el="${e.Ma}">${ms('edit')}</button><button class="btn sm danger" data-dl="${e.Ma}">${ms('delete')}</button>` : ''}</td></tr>`).join('')
      : `<tr><td colspan="9">${emptyHtml('edit_note', 'Chưa có tiết dạy nào được ghi.')}</td></tr>`;
    $$('[data-el]').forEach(b => b.onclick = () => logDialog(s, data.entries.find(x => x.Ma === b.dataset.el)));
    $$('[data-dl]').forEach(b => b.onclick = () => confirmDlg('Xóa tiết dạy này?', async () => { await run(() => call('logs.delete', { Ma: b.dataset.dl })); toast('Đã xóa'); go('logbook'); }));
  };
  $('#logMonth').onchange = draw; $('#logMon').onchange = draw; draw();
  $('#addLog').onclick = () => logDialog(s);
  $('#caLog').onclick = () => caDialog({ loai: 'SDB', maHS: s.Ma, namHoc: S.namHoc, ten: `Sổ đầu bài – ${s.HoTen} – ${S.namHoc}` });
  $('#signLog').onclick = () => signDialog({ loai: 'SDB', maHS: s.Ma, namHoc: S.namHoc, ten: `Sổ đầu bài – ${s.HoTen} – ${S.namHoc}` });
  $('#expLog').onclick = () => {
    const m = $('#logMonth').value;
    let tu = '', den = '';
    if (m) { tu = m + '-01'; den = m + '-' + new Date(+m.slice(0, 4), +m.slice(5), 0).getDate(); }
    modal({ title: 'Xuất sổ đầu bài', icon: 'download', size: 'sm',
      body: formHtml([{ k: 'tuNgay', label: 'Từ ngày', type: 'date' }, { k: 'denNgay', label: 'Đến ngày', type: 'date' },
        { k: 'format', label: 'Định dạng', type: 'select', options: [{ v: 'docx', t: 'Word (.docx)' }, { v: 'pdf', t: 'PDF' }], full: true }], { tuNgay: tu, denNgay: den }) +
        '<p class="hint">Để trống ngày để xuất toàn bộ năm học. Sổ được trình bày khổ A4 ngang, có khối chữ ký số.</p>',
      buttons: [{ text: 'Xuất file', icon: 'download', onClick: async bg => { const f = readForm(bg); await exportDoc(Object.assign({ loai: 'SDB', maHS: s.Ma, namHoc: S.namHoc }, f)); } }] });
  };
}
function logDialog(s, e) {
  e = e || { Ngay: todayISO(), Tiet: 1 };
  modal({ title: (e.Ma ? 'Sửa tiết dạy' : 'Ghi tiết dạy') + ' – ' + s.HoTen, icon: 'edit_note', size: 'lg',
    body: formHtml([
      { k: 'Ngay', label: 'Ngày dạy', type: 'date', req: true }, { k: 'Tiet', label: 'Tiết thứ', type: 'number', attrs: 'min="1" max="12"', req: true },
      { k: 'MonHoc', label: 'Môn học / hoạt động', type: 'select', options: S.lists.DanhSachMon, ph: '— Chọn —', req: true },
      { k: 'XepLoai', label: 'Mức độ đạt của HS', type: 'select', options: S.lists.XepLoai, ph: '— Chọn —' },
      { k: 'TenBai', label: 'Tên bài / nội dung dạy', full: true, req: true },
      { k: 'MucTieu', label: 'Mục tiêu riêng cho học sinh khuyết tật', type: 'textarea', full: true, rows: 2 },
      { k: 'HoTro', label: 'Biện pháp, đồ dùng hỗ trợ', type: 'textarea', full: true, rows: 2 },
      { k: 'NhanXet', label: 'Nhận xét học sinh trong tiết học', type: 'textarea', full: true, rows: 2 }
    ], e),
    buttons: [{ text: 'Lưu', icon: 'save', onClick: async bg => {
      await run(() => call('logs.save', Object.assign(readForm(bg), { Ma: e.Ma, MaHS: s.Ma, NamHoc: S.namHoc })));
      toast('Đã ghi sổ đầu bài'); go('logbook');
    } }] });
}

/* =====================================================================
   TRANG: KÝ SỐ & PHÊ DUYỆT
   ===================================================================== */
async function pgSign(v) {
  const [pending, hist] = await Promise.all([call('sign.pending', { namHoc: S.namHoc }), call('sign.history')]);
  renderNav(pending.length);
  v.innerHTML = `
    <div class="grid split2">
      <div class="card"><div class="card-head"><h3>${ms('pending_actions')} Văn bản chờ bạn ký / duyệt</h3><span class="pill warn">${pending.length}</span></div>
        <div class="list">${pending.length ? pending.map((p, i) => `<div class="li"><div class="ic">${ms(p.loai === 'HSD' ? 'folder_open' : 'event_note')}</div>
          <div class="tx"><b>${h(p.ten)}</b><small>${h(p.nguoi || '')} · ${vn(p.ngay)} · ${p.vaiTro ? 'Ký với vai trò: ' + h(S.signLabel[p.vaiTro]) : 'Duyệt hồ sơ'}</small></div>
          ${pillStatus(p.trangThai)}<button class="btn sm gold" data-pi="${i}">${ms(p.loai === 'HSD' ? 'rule' : 'draw')} ${p.loai === 'HSD' ? 'Duyệt' : 'Ký'}</button></div>`).join('')
          : emptyHtml('task_alt', 'Không có văn bản nào đang chờ. Tuyệt vời!')}</div></div>
      <div class="grid" style="align-content:start">
        <div class="card"><h3>${ms('qr_code_scanner')} Tra cứu mã xác thực</h3>
          <form onsubmit="return false" style="display:flex;gap:8px"><input id="vcode" placeholder="XXXX-XXXX-XXXX" style="text-transform:uppercase"><button class="btn primary" id="vbtn">${ms('search')}</button></form>
          <div id="vres2"></div>
          ${S.appUrl ? `<p class="hint">Liên kết tra cứu công khai: <a href="${h(S.appUrl)}?verify=" target="_blank">${h(S.appUrl)}?verify=&lt;mã&gt;</a></p>` : ''}</div>
        <div class="card"><h3>${ms('history')} Lịch sử ký của tôi</h3>
          <div class="list" style="max-height:420px;overflow:auto">${hist.length ? hist.map(k => `<div class="li"><div class="ic">${ms('verified')}</div>
            <div class="tx"><b>${h(k.TenTL)}</b><small>${h(k.VaiTro)} · ${h(k.ThoiGian)} · <b>${h(k.MaXacThuc)}</b></small></div></div>`).join('')
            : emptyHtml('history', 'Chưa ký văn bản nào')}</div></div>
      </div>
    </div>`;
  $$('[data-pi]').forEach(b => b.onclick = () => {
    const p = pending[+b.dataset.pi];
    if (p.loai === 'HSD') reviewDialog({ Ma: p.maTL, TieuDe: p.ten });
    else signDialog(p);
  });
  $('#vbtn').onclick = async () => { const r = await run(() => call('verify', { code: $('#vcode').value })); $('#vres2').innerHTML = `<div class="verify-res">${verifyHtml(r)}</div>`; };
}

/* =====================================================================
   TRANG: HỒ SƠ TỔ CHUYÊN MÔN
   ===================================================================== */
async function pgRecords(v) {
  const list = await call('records.list', { namHoc: S.namHoc });
  const cnt = st => list.filter(r => r.TrangThai === st).length;
  v.innerHTML = `
    <div class="grid g4" style="margin-bottom:18px">
      <div class="card stat"><div class="ic">${ms('folder')}</div><div><b>${list.length}</b><small>Tổng hồ sơ</small></div></div>
      <div class="card stat"><div class="ic" style="background:var(--warn-bg);color:var(--warn)">${ms('hourglass_top')}</div><div><b>${cnt('Chờ duyệt')}</b><small>Chờ duyệt</small></div></div>
      <div class="card stat"><div class="ic" style="background:var(--ok-bg);color:var(--ok)">${ms('task_alt')}</div><div><b>${cnt('Đã duyệt')}</b><small>Đã duyệt</small></div></div>
      <div class="card stat"><div class="ic" style="background:var(--bad-bg);color:var(--bad)">${ms('edit_document')}</div><div><b>${cnt('Cần chỉnh sửa')}</b><small>Cần chỉnh sửa</small></div></div>
    </div>
    <div class="toolbar">
      <div class="search">${ms('search')}<input id="rq" placeholder="Tìm tiêu đề, người nộp…"></div>
      <select id="rTo">${opts(S.lists.DanhSachTo, S.user.VaiTro === 'totruong' ? S.user.To : '', 'Tất cả tổ')}</select>
      <select id="rLoai">${opts(S.lists.LoaiHoSo, '', 'Tất cả loại hồ sơ')}</select>
      <select id="rSt">${opts(['Chờ duyệt', 'Đã duyệt', 'Cần chỉnh sửa'], '', 'Mọi trạng thái')}</select>
      <span class="spacer"></span>
      <button class="btn primary" id="addRec">${ms('upload_file')} Nộp hồ sơ</button>
    </div>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>Hồ sơ</th><th>Loại</th><th>Tổ</th><th>Người nộp</th><th>Ngày nộp</th><th>Trạng thái</th><th>Nhận xét</th><th></th></tr></thead><tbody id="rBody"></tbody></table></div>`;
  const draw = () => {
    const q = $('#rq').value.toLowerCase(), to = $('#rTo').value, lo = $('#rLoai').value, st = $('#rSt').value;
    const rows = list.filter(r => (!to || r.To === to) && (!lo || r.LoaiHoSo === lo) && (!st || r.TrangThai === st) &&
      (!q || (r.TieuDe + ' ' + r.TenNguoiNop + ' ' + r.MoTa).toLowerCase().includes(q)));
    $('#rBody').innerHTML = rows.length ? rows.map(r => {
      const vs = (r.sigs || []).filter(s => s.valid);
      return `<tr><td><b>${h(r.TieuDe)}</b><br><small class="muted">${ms('attach_file')} ${h(r.TenFile)}</small>${vs.length ? `<br><span class="pill ok">${ms('verified')} Đã ký: ${vs.map(s => h(s.TenNguoiKy)).join(', ')}</span>` : ''}${r.ca ? `<br><span class="pill ${r.ca.ok ? 'info' : 'bad'}">${ms('workspace_premium')} Ký số CA: ${h(r.ca.signers.join(', '))}</span>` : ''}</td>
      <td>${h(r.LoaiHoSo)}</td><td>${h(r.To)}</td><td>${h(r.TenNguoiNop)}</td><td style="white-space:nowrap">${vn(r.NgayNop)}</td><td>${pillStatus(r.TrangThai)}</td>
      <td>${h(r.NhanXet)}${r.NguoiDuyet ? `<br><small class="muted">— ${h(r.NguoiDuyet)}, ${vn(r.NgayDuyet)}</small>` : ''}</td>
      <td class="acts"><button class="btn sm" data-dl="${r.Ma}" title="Tải về">${ms('download')}</button><button class="btn sm" data-carec="${r.Ma}" title="Ký số CA">${ms('workspace_premium')}</button>
        ${r.canReview ? `<button class="btn sm gold" data-rv="${r.Ma}" title="Duyệt">${ms('rule')}</button><button class="btn sm" data-sg="${r.Ma}" title="Ký số">${ms('draw')}</button>` : ''}
        ${(r.NguoiNop === S.user.Email && r.TrangThai !== 'Đã duyệt') || S.user.VaiTro === 'admin' ? `<button class="btn sm danger" data-rm="${r.Ma}" title="Xóa">${ms('delete')}</button>` : ''}</td></tr>`;
    }).join('') : `<tr><td colspan="8">${emptyHtml('folder_off', 'Không có hồ sơ phù hợp')}</td></tr>`;
    $$('[data-dl]').forEach(b => b.onclick = async () => downloadB64(await run(() => call('file.download', { loai: 'HS', Ma: b.dataset.dl }), 'Đang tải tệp…')));
    $$('[data-carec]').forEach(b => { const r = list.find(x => x.Ma === b.dataset.carec); b.onclick = () => caDialog({ loai: 'HS', maTL: r.Ma, namHoc: r.NamHoc, ten: r.LoaiHoSo + ': ' + r.TieuDe, recMa: r.Ma }); });
    $$('[data-rv]').forEach(b => b.onclick = () => reviewDialog(list.find(r => r.Ma === b.dataset.rv)));
    $$('[data-sg]').forEach(b => { const r = list.find(x => x.Ma === b.dataset.sg); b.onclick = () => signDialog({ loai: 'HS', maTL: r.Ma, ten: r.LoaiHoSo + ': ' + r.TieuDe, vaiTro: S.signRoles.includes('HieuTruong') ? 'HieuTruong' : S.signRoles.includes('ToTruong') ? 'ToTruong' : '' }); });
    $$('[data-rm]').forEach(b => b.onclick = () => confirmDlg('Xóa hồ sơ này? Tệp trên Drive sẽ được chuyển vào thùng rác.', async () => { await run(() => call('records.delete', { Ma: b.dataset.rm })); toast('Đã xóa hồ sơ'); go('records'); }));
  };
  ['#rq', '#rTo', '#rLoai', '#rSt'].forEach(s => $(s).oninput = draw);
  draw();
  $('#addRec').onclick = () => {
    const m = modal({ title: 'Nộp hồ sơ / giáo án', icon: 'upload_file',
      body: formHtml([
        { k: 'To', label: 'Tổ chuyên môn', type: 'select', options: S.lists.DanhSachTo, ph: '— Chọn tổ —', req: true },
        { k: 'LoaiHoSo', label: 'Loại hồ sơ', type: 'select', options: S.lists.LoaiHoSo, ph: '— Chọn —', req: true },
        { k: 'TieuDe', label: 'Tiêu đề', full: true, req: true, ph: 'VD: Giáo án Toán 3 – Tuần 12 (điều chỉnh cho HS hòa nhập)' },
        { k: 'MoTa', label: 'Mô tả', type: 'textarea', full: true, rows: 2 },
        { k: 'file', label: 'Tệp đính kèm', type: 'html', full: true, html: dropzone('file') }
      ], { To: S.user.To }),
      buttons: [{ text: 'Nộp hồ sơ', icon: 'send', onClick: async bg => {
        const file = await readFile($('input[type=file]', bg)).catch(e => { toast(e.message, 'err'); throw e; });
        if (!file) { toast('Vui lòng chọn tệp đính kèm', 'err'); return false; }
        await run(() => call('records.upload', Object.assign(readForm(bg), { NamHoc: S.namHoc, file })), 'Đang tải lên Drive…');
        toast('Đã nộp hồ sơ, đang chờ tổ trưởng duyệt'); go('records');
      } }] });
    bindDropzone(m.el);
  };
}
function reviewDialog(r) {
  modal({ title: 'Duyệt hồ sơ', icon: 'rule', size: 'sm',
    body: `<div class="sign-box">${ms('description')}<div><b>${h(r.TieuDe)}</b>${r.TenNguoiNop ? `<br><small class="muted">${h(r.TenNguoiNop)}</small>` : ''}</div></div>` +
      formHtml([{ k: 'TrangThai', label: 'Kết quả', type: 'select', options: ['Đã duyệt', 'Cần chỉnh sửa'], full: true, req: true },
                { k: 'NhanXet', label: 'Nhận xét, góp ý', type: 'textarea', full: true }], { TrangThai: 'Đã duyệt' }),
    buttons: [{ text: 'Lưu kết quả', icon: 'check', onClick: async bg => {
      await run(() => call('records.review', Object.assign({ Ma: r.Ma }, readForm(bg)))); toast('Đã cập nhật kết quả duyệt'); go(S.page);
    } }] });
}

/* =====================================================================
   TRANG: KHO HỌC LIỆU
   ===================================================================== */
async function pgMaterials(v) {
  const list = await call('materials.list');
  v.innerHTML = `
    <div class="toolbar">
      <div class="search">${ms('search')}<input id="mq" placeholder="Tìm học liệu, từ khóa…"></div>
      <select id="mMon">${opts(S.lists.DanhSachMon, '', 'Tất cả môn')}</select>
      <select id="mKhoi">${opts(S.lists.Khoi, '', 'Tất cả khối')}</select>
      <select id="mLoai">${opts(S.lists.LoaiHocLieu, '', 'Tất cả loại')}</select>
      <select id="mDang">${opts(S.lists.DangKhuyetTat, '', 'Mọi dạng khuyết tật')}</select>
      <span class="spacer"></span>
      <button class="btn primary" id="addMat">${ms('add_circle')} Chia sẻ học liệu</button>
    </div>
    <div class="mat-grid" id="mGrid"></div>`;
  const draw = () => {
    const q = $('#mq').value.toLowerCase(), mo = $('#mMon').value, kh = $('#mKhoi').value, lo = $('#mLoai').value, dg = $('#mDang').value;
    const rows = list.filter(m => (!mo || m.MonHoc === mo) && (!kh || m.Khoi === kh) && (!lo || m.Loai === lo) && (!dg || m.DangKT === dg) &&
      (!q || [m.TieuDe, m.MoTa, m.Tags, m.TenNguoiChiaSe].join(' ').toLowerCase().includes(q)));
    $('#mGrid').innerHTML = rows.length ? rows.map(m => `<div class="card mat">
      <div class="thumb"><span class="type">${h(m.Loai)}</span>${ms(MAT_ICON[m.Loai] || (m.FileId ? 'draft' : 'link'))}</div>
      <div class="body"><h4>${h(m.TieuDe)}</h4><p>${h(m.MoTa || '—')}</p>
        <div class="tags"><span class="pill">${h(m.MonHoc)}</span>${m.Khoi ? `<span class="pill gray">${h(m.Khoi)}</span>` : ''}${m.DangKT ? `<span class="pill info">${h(m.DangKT)}</span>` : ''}
        ${String(m.Tags || '').split(',').filter(t => t.trim()).map(t => `<span class="pill gray">#${h(t.trim())}</span>`).join('')}</div></div>
      <div class="foot">${ms('person', '')}<span>${h(m.TenNguoiChiaSe)}</span><span class="sp"></span>${ms('visibility')} ${h(m.LuotXem || 0)}</div>
      <div style="display:flex;gap:6px;padding:0 16px 16px">
        <button class="btn sm primary" style="flex:1" data-pv="${m.Ma}">${ms('play_circle')} Xem</button>
        ${m.FileId ? `<button class="btn sm" data-dlm="${m.Ma}" title="Tải về">${ms('download')}</button>` : ''}
        ${m.NguoiChiaSe === S.user.Email || ['admin', 'bgh'].includes(S.user.VaiTro) ? `<button class="btn sm danger" data-rmm="${m.Ma}" title="Xóa">${ms('delete')}</button>` : ''}
      </div></div>`).join('') : `<div class="card" style="grid-column:1/-1">${emptyHtml('library_books', 'Chưa có học liệu phù hợp. Hãy là người đầu tiên chia sẻ!')}</div>`;
    $$('[data-pv]').forEach(b => b.onclick = () => previewMaterial(list.find(m => m.Ma === b.dataset.pv)));
    $$('[data-dlm]').forEach(b => b.onclick = async () => downloadB64(await run(() => call('file.download', { loai: 'HL', Ma: b.dataset.dlm }), 'Đang tải…')));
    $$('[data-rmm]').forEach(b => b.onclick = () => confirmDlg('Xóa học liệu này?', async () => { await run(() => call('materials.delete', { Ma: b.dataset.rmm })); toast('Đã xóa'); go('materials'); }));
  };
  ['#mq', '#mMon', '#mKhoi', '#mLoai', '#mDang'].forEach(s => $(s).oninput = draw);
  draw();
  $('#addMat').onclick = materialDialog;
}
function embedUrl(m) {
  if (m.FileId) return `https://drive.google.com/file/d/${m.FileId}/preview`;
  const u = m.Url || '';
  const yt = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([\w-]{11})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const gd = u.match(/docs\.google\.com\/(document|presentation|spreadsheets)\/d\/([\w-]+)/);
  if (gd) return `https://docs.google.com/${gd[1]}/d/${gd[2]}/preview`;
  const df = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  if (df) return `https://drive.google.com/file/d/${df[1]}/preview`;
  return '';
}
function previewMaterial(m) {
  call('materials.view', { Ma: m.Ma }).catch(() => { });
  const src = embedUrl(m);
  modal({ title: m.TieuDe, icon: MAT_ICON[m.Loai] || 'draft', size: 'lg', foot: false,
    body: (src ? `<iframe class="preview-frame" src="${h(src)}" allow="autoplay; fullscreen" allowfullscreen></iframe>`
              : emptyHtml('open_in_new', 'Học liệu này là liên kết ngoài, không xem trước được.')) +
      `<div style="display:flex;gap:10px;margin-top:12px;align-items:center"><small class="muted" style="flex:1">${h(m.MoTa)}</small>
       <a class="btn primary" href="${h(m.Url)}" target="_blank" rel="noopener">${ms('open_in_new')} Mở trong tab mới</a></div>` });
}
function materialDialog() {
  const m = modal({ title: 'Chia sẻ học liệu, bài giảng', icon: 'add_circle', size: 'lg',
    body: formHtml([
      { k: 'TieuDe', label: 'Tiêu đề', full: true, req: true },
      { k: 'MonHoc', label: 'Môn học', type: 'select', options: S.lists.DanhSachMon, ph: '— Chọn —', req: true },
      { k: 'Khoi', label: 'Khối lớp', type: 'select', options: S.lists.Khoi, ph: '— Chọn —' },
      { k: 'Loai', label: 'Loại học liệu', type: 'select', options: S.lists.LoaiHocLieu, ph: '— Chọn —', req: true },
      { k: 'DangKT', label: 'Phù hợp với dạng khuyết tật', type: 'select', options: S.lists.DangKhuyetTat, ph: 'Dùng chung' },
      { k: 'MoTa', label: 'Mô tả, hướng dẫn sử dụng', type: 'textarea', full: true, rows: 2 },
      { k: 'Tags', label: 'Từ khóa', full: true, ph: 'Cách nhau bởi dấu phẩy, VD: đếm số, trực quan, tự kỉ' },
      { k: 'src', label: 'Nguồn học liệu', type: 'html', full: true, html: `<div class="radio-row"><label><input type="radio" name="src" value="file" checked> Tải tệp lên</label><label><input type="radio" name="src" value="link"> Đường link (YouTube, Drive, web…)</label></div>` },
      { k: 'file', label: '', type: 'html', full: true, html: `<div id="srcFile">${dropzone('file')}</div><div id="srcLink" class="hidden"><input name="Url" placeholder="https://…"></div>` }
    ]),
    buttons: [{ text: 'Chia sẻ', icon: 'share', onClick: async bg => {
      const d = readForm(bg);
      if (d.src === 'file') {
        d.file = await readFile($('input[type=file]', bg)).catch(e => { toast(e.message, 'err'); throw e; });
        if (!d.file) { toast('Vui lòng chọn tệp', 'err'); return false; }
        delete d.Url;
      }
      await run(() => call('materials.save', d), 'Đang tải học liệu lên…'); toast('Đã chia sẻ học liệu'); go('materials');
    } }] });
  bindDropzone(m.el);
  $$('input[name=src]', m.el).forEach(r => r.onchange = () => { const f = r.value === 'file' && r.checked; $('#srcFile', m.el).classList.toggle('hidden', !f); $('#srcLink', m.el).classList.toggle('hidden', f); });
}

/* =====================================================================
   TRANG: QUẢN TRỊ
   ===================================================================== */
async function pgAdmin(v) {
  const users = await call('users.list');
  const isAdmin = S.user.VaiTro === 'admin';
  const tab = S.ctx.adminTab || 'users';
  v.innerHTML = `<div class="tabs"><button class="tab ${tab === 'users' ? 'active' : ''}" data-t="users">${ms('group')} Người dùng</button>
    ${isAdmin ? `<button class="tab ${tab === 'cfg' ? 'active' : ''}" data-t="cfg">${ms('settings')} Cấu hình</button>
      <button class="tab ${tab === 'ai' ? 'active' : ''}" data-t="ai">${ms('auto_awesome')} Trợ lý AI</button>` : ''}</div><div id="adm"></div>`;
  $$('[data-t]').forEach(b => b.onclick = () => { S.ctx.adminTab = b.dataset.t; go('admin'); });
  const adm = $('#adm');
  if (tab === 'ai' && isAdmin) return adminAI(adm);
  if (tab === 'cfg' && isAdmin) {
    const keys = [['CoQuanChuQuan', 'Cơ quan chủ quản'], ['TenTruong', 'Tên trường'], ['DiaDanh', 'Địa danh'], ['NamHoc', 'Năm học hiện hành'], ['HieuTruong', 'Họ tên Hiệu trưởng'], ['DiaChiWeb', 'Tên miền riêng (https://…)'],
      ['DanhSachTo', 'Danh sách tổ chuyên môn'], ['DanhSachMon', 'Danh sách môn học'], ['LoaiHoSo', 'Loại hồ sơ'], ['LoaiHocLieu', 'Loại học liệu'],
      ['DangKhuyetTat', 'Dạng khuyết tật'], ['MucDo', 'Mức độ khuyết tật'], ['XepLoai', 'Mức đạt (sổ đầu bài)'], ['Khoi', 'Khối lớp']];
    adm.innerHTML = `<div class="card">${formHtml(keys.map(([k, l], i) => ({ k, label: l, type: i >= 6 ? 'textarea' : 'text', full: i >= 5, rows: 2, hint: i >= 6 ? '(cách nhau bởi dấu ;)' : '' })), S.cfg)}
      <div style="margin-top:16px;text-align:right"><button class="btn primary" id="saveCfg">${ms('save')} Lưu cấu hình</button></div></div>`;
    $('#saveCfg').onclick = async () => { await run(() => call('config.save', readForm(adm))); toast('Đã lưu cấu hình'); await loadBoot(); };
    return;
  }
  adm.innerHTML = `<div class="toolbar"><div class="search">${ms('search')}<input id="uq" placeholder="Tìm người dùng…"></div><span class="spacer"></span>
      ${isAdmin ? `<button class="btn primary" id="addU">${ms('person_add')} Thêm tài khoản</button>` : ''}</div>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>Họ tên</th><th>Email</th><th>Vai trò</th><th>Tổ</th><th>Chức vụ</th><th>Trạng thái</th><th></th></tr></thead><tbody id="uBody"></tbody></table></div>`;
  const draw = () => {
    const q = $('#uq').value.toLowerCase();
    $('#uBody').innerHTML = users.filter(u => !q || (u.HoTen + u.Email + u.To).toLowerCase().includes(q)).map(u => `<tr>
      <td><b>${h(u.HoTen)}</b></td><td>${h(u.Email)}</td><td><span class="pill">${h(u.TenVaiTro)}</span></td><td>${h(u.To)}</td><td>${h(u.ChucVu)}</td><td>${pillStatus(u.TrangThai)}</td>
      <td class="acts">${isAdmin ? `<button class="btn sm" data-eu="${h(u.Email)}">${ms('edit')}</button><button class="btn sm danger" data-du="${h(u.Email)}">${ms('delete')}</button>` : ''}</td></tr>`).join('');
    $$('[data-eu]').forEach(b => b.onclick = () => userDialog(users.find(u => u.Email === b.dataset.eu)));
    $$('[data-du]').forEach(b => b.onclick = () => confirmDlg('Xóa tài khoản ' + b.dataset.du + '?', async () => { await run(() => call('users.delete', { Email: b.dataset.du })); toast('Đã xóa tài khoản'); go('admin'); }));
  };
  $('#uq').oninput = draw; draw();
  if (isAdmin) $('#addU').onclick = () => userDialog();
}
async function adminAI(adm) {
  const c = await call('ai.config');
  adm.innerHTML = `<div class="grid split2">
    <div class="card"><h3>${ms('auto_awesome')} Kết nối Google Gemini</h3>
      <div class="sign-box" style="${c.hasKey ? 'background:var(--ok-bg);border-color:#bbf7d0' : ''}">${ms(c.hasKey ? 'check_circle' : 'info')}
        <div>${c.hasKey ? `Đang hoạt động · Khóa <b>${h(c.masked)}</b> · Model <b>${h(c.model)}</b>` : 'Chưa kích hoạt. Nhập khóa API để bật trợ lý AI cho toàn trường.'}</div></div>
      <form class="form-grid" onsubmit="return false">
        <label class="full">Khóa API Gemini <span class="hint">(${c.hasKey ? 'để trống nếu giữ khóa hiện tại' : 'bắt buộc'})</span><input name="apiKey" type="password" autocomplete="off" placeholder="AIza…"></label>
        <label class="full">Model<input name="model" list="aiModels" value="${h(c.model)}">
          <datalist id="aiModels"><option value="gemini-2.5-flash"><option value="gemini-2.5-pro"><option value="gemini-2.5-flash-lite"></datalist>
          <span class="hint">Khuyên dùng gemini-2.5-flash (nhanh, có gói miễn phí). Có thể nhập tên model mới hơn khi Google phát hành.</span></label>
      </form>
      <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:14px">
        ${c.hasKey ? `<button class="btn danger" id="aiOff">${ms('power_settings_new')} Tắt trợ lý AI</button>` : ''}
        <button class="btn primary" id="aiSave">${ms('bolt')} Lưu &amp; kiểm tra kết nối</button></div></div>
    <div class="card"><h3>${ms('help')} Lấy khóa API miễn phí</h3>
      <ol style="margin:0;padding-left:18px;line-height:1.8">
        <li>Mở <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> bằng tài khoản Google của trường.</li>
        <li>Bấm <b>Create API key</b> → sao chép khóa.</li><li>Dán vào ô bên trái → <b>Lưu &amp; kiểm tra</b>.</li></ol>
      <p class="hint">Khóa được lưu trong Script Properties của Apps Script, không lưu trên trang tính và không gửi xuống trình duyệt. Họ tên học sinh được thay bằng “HS” trước khi gửi tới Gemini. Gói miễn phí có giới hạn số lượt/phút; mỗi người dùng tối đa 200 lượt trong khoảng 6 giờ.</p></div></div>`;
  $('#aiSave').onclick = async () => {
    await run(() => call('ai.configSave', readForm(adm)), 'Đang kiểm tra kết nối Gemini…');
    S.aiEnabled = true; toast('Đã kích hoạt trợ lý AI Gemini'); go('admin');
  };
  if ($('#aiOff')) $('#aiOff').onclick = () => confirmDlg('Tắt trợ lý AI và xóa khóa API?', async () => {
    await run(() => call('ai.configSave', { clearKey: true })); S.aiEnabled = false; toast('Đã tắt trợ lý AI'); go('admin');
  });
}
function userDialog(u) {
  const isNew = !u; u = u || { VaiTro: 'giaovien', TrangThai: 'Hoạt động' };
  modal({ title: isNew ? 'Thêm tài khoản' : 'Sửa tài khoản', icon: 'manage_accounts',
    body: formHtml([
      { k: 'Email', label: 'Email', type: 'email', req: true, attrs: isNew ? '' : 'readonly' }, { k: 'HoTen', label: 'Họ và tên', req: true },
      { k: 'VaiTro', label: 'Vai trò', type: 'select', options: Object.keys(S.roles).map(k => ({ v: k, t: S.roles[k] })), req: true },
      { k: 'To', label: 'Tổ chuyên môn', type: 'select', options: S.lists.DanhSachTo, ph: '— Không —' },
      { k: 'ChucVu', label: 'Chức vụ (in trên chữ ký)', ph: 'VD: Giáo viên, Tổ trưởng, Hiệu trưởng' },
      { k: 'TrangThai', label: 'Trạng thái', type: 'select', options: ['Hoạt động', 'Khóa'] },
      { k: 'MatKhau', label: isNew ? 'Mật khẩu ban đầu' : 'Đặt lại mật khẩu', type: 'text', full: true, req: isNew, ph: isNew ? 'Tối thiểu 6 ký tự' : 'Để trống nếu không đổi' }
    ], u),
    buttons: [{ text: 'Lưu', icon: 'save', onClick: async bg => { await run(() => call('users.save', readForm(bg))); toast('Đã lưu tài khoản'); const b = await call('bootstrap'); S.users = b.users; go('admin'); } }] });
}
function passwordDialog() {
  modal({ title: 'Đổi mật khẩu', icon: 'key', size: 'sm',
    body: formHtml([{ k: 'old', label: 'Mật khẩu hiện tại', type: 'password', req: true, full: true },
                    { k: 'pass', label: 'Mật khẩu mới', type: 'password', req: true, full: true, attrs: 'minlength="6"' }]),
    buttons: [{ text: 'Đổi mật khẩu', icon: 'save', onClick: async bg => { await run(() => call('changePassword', readForm(bg))); toast('Đã đổi mật khẩu'); } }] });
}
