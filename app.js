// ============================================================================
// ระบบแจ้งเงินเดือนออนไลน์ องค์การบริหารส่วนจังหวัดศรีสะเกษ (PaySlip Web App)
// เชื่อมต่อระบบฐานข้อมูลกลางผ่าน /api/slip
// ============================================================================

const API_ENDPOINT = '/api/slip';
const SUPER_ADMIN_CID = '3330100466968';
const AUTH_STORAGE_KEY = 'SISAKET_SLIP_AUTH';
let currentMember = null;
let currentMonths = [];
let dataTableInstance = null;
let currentAuthToken = '';

function saveAuthStateToStorage(memberObj, token) {
  try {
    if (!memberObj) return;
    const cid = String(memberObj.cid || memberObj.idno || '').replace(/[^0-9]/g, '').trim();
    const role = getUserRole(memberObj);
    const hospitalCode = String(memberObj.hoscode || memberObj.hospital_code || (memberObj.director_scope && memberObj.director_scope.hoscode) || '').trim();
    const hname = String(memberObj.hname || memberObj.d70_hname || (memberObj.director_scope && memberObj.director_scope.hname) || '').trim();
    const hosp1 = String(memberObj.hosp1 || (memberObj.director_scope && memberObj.director_scope.hosp1) || '').trim();
    const payload = {
      cid,
      idno: cid || String(memberObj.idno || '').trim(),
      user_role: role,
      role,
      admin_role: role,
      is_super_admin: role === 'super_admin',
      is_admin: role === 'super_admin' || role === 'admin',
      hospital_code: hospitalCode,
      hoscode: hospitalCode,
      hname,
      hosp1,
      personnel_type: String(memberObj.personnel_type || '').trim(),
      token: String(token || memberObj.token || currentAuthToken || '').trim(),
      nname: memberObj.nname || '',
      nposit: memberObj.nposit || ''
    };
    const serialized = JSON.stringify(payload);
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(AUTH_STORAGE_KEY, serialized);
    } catch {}
    try {
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(AUTH_STORAGE_KEY, serialized);
    } catch {}
  } catch {}
}

function loadAuthStateFromStorage() {
  try {
    let raw = null;
    try {
      if (typeof sessionStorage !== 'undefined') raw = sessionStorage.getItem(AUTH_STORAGE_KEY);
    } catch {}
    if (!raw) {
      try {
        if (typeof localStorage !== 'undefined') raw = localStorage.getItem(AUTH_STORAGE_KEY);
      } catch {}
    }
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function clearAuthStateStorage() {
  currentAuthToken = '';
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {}
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {}
}

function getActiveAuthToken() {
  if (currentAuthToken) return currentAuthToken;
  if (currentMember && currentMember.token) return String(currentMember.token).trim();
  if (window.currentUser && window.currentUser.token) return String(window.currentUser.token).trim();
  const stored = loadAuthStateFromStorage();
  return stored && stored.token ? String(stored.token).trim() : '';
}

// ============================================================================
// Helper Function กลางสำหรับเรียก API (Safe Fetch Wrapper)
// ตรวจสอบ response.ok และ content-type: application/json ก่อนสั่ง .json() ทุกครั้ง
// เพื่อป้องกัน Error "Unexpected token '<'" และแสดง HTTP Status Code ที่ชัดเจน
// ============================================================================
async function safeApiFetch(url, options = {}) {
  const res = await fetch(url, options);
  const status = res.status;
  const contentType = String(res.headers.get('content-type') || '').toLowerCase();
  const isJson = contentType.includes('application/json') || contentType.includes('+json');

  if (!isJson) {
    let rawSnippet = '';
    try {
      rawSnippet = (await res.text()).slice(0, 120).trim();
    } catch {}
    const isHtml = rawSnippet.startsWith('<') || contentType.includes('text/html');
    const hint = status === 404
      ? 'ไม่พบปลายทาง API (HTTP 404)'
      : (status === 502 || status === 503 || status === 504)
        ? `เซิร์ฟเวอร์ตอบกลับชั่วคราวไม่พร้อมให้บริการ (HTTP ${status}) กรุณารอสักครู่แล้วลองใหม่อีกครั้ง`
        : isHtml
          ? `เซิร์ฟเวอร์ API ตอบกลับเป็นหน้า HTML แทนข้อมูล JSON (HTTP ${status})`
          : `เซิร์ฟเวอร์ API ตอบกลับข้อมูลไม่ใช่รูปแบบ JSON (HTTP ${status})`;
    const err = new Error(hint);
    err.httpStatus = status;
    err.isNonJson = true;
    err.retryable = (status === 502 || status === 503 || status === 504 || status === 429);
    throw err;
  }

  let data = null;
  try {
    data = await res.json();
  } catch (parseErr) {
    const err = new Error(`ไม่สามารถอ่านข้อมูล JSON จากเซิร์ฟเวอร์ได้ (HTTP ${status})`);
    err.httpStatus = status;
    err.retryable = (status >= 500);
    throw err;
  }

  if (!res.ok) {
    if (data && typeof data === 'object') {
      if (data.http_status === undefined) data.http_status = status;
      if (!data.message) data.message = `คำขอ API ไม่สำเร็จ (HTTP ${status})`;
      if (status === 502 || status === 503 || status === 504) {
        const err = new Error(data.message);
        err.httpStatus = status;
        err.retryable = true;
        throw err;
      }
      if (status === 500 && (data.retryable === true || /เชื่อมต่อระบบฐานข้อมูล|ECONNREFUSED|ECONNRESET|ETIMEDOUT|socket/i.test(String(data.message || '')))) {
        const err = new Error(data.message);
        err.httpStatus = status;
        err.retryable = true;
        throw err;
      }
      return data;
    }
    const err = new Error(`คำขอ API ล้มเหลว (HTTP ${status})`);
    err.httpStatus = status;
    err.retryable = (status >= 500);
    throw err;
  }

  return data;
}

// Helper เรียก API พร้อมแนบ Authorization Bearer Token + requester_cid และ Auto-Retry อัตโนมัติ
async function apiPost(payload, maxRetries = 3) {
  let lastData = null;
  const reqPayload = (payload && typeof payload === 'object') ? { ...payload } : {};
  const activeCid = getCurrentUserCid();
  if (activeCid && activeCid.length === 13 && reqPayload.action !== 'login' && reqPayload.action !== 'stats') {
    if (!reqPayload.requester_cid) reqPayload.requester_cid = activeCid;
  }
  const token = getActiveAuthToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  for (let i = 0; i < maxRetries; i++) {
    try {
      const data = await safeApiFetch(API_ENDPOINT, {
        method: 'POST',
        headers,
        body: JSON.stringify(reqPayload)
      });
      const isTransientMsg = !data.success && (
        data.retryable === true ||
        /ECONNREFUSED|ECONNRESET|ETIMEDOUT|เชื่อมต่อระบบฐานข้อมูล/i.test(String(data.message || ''))
      );
      if (isTransientMsg && i < maxRetries - 1) {
        await new Promise((r) => setTimeout(r, 600 * (i + 1)));
        continue;
      }
      return data;
    } catch (err) {
      const canRetry = (err && (err.retryable === true || !err.httpStatus));
      if (!canRetry || i === maxRetries - 1) throw err;
      await new Promise((r) => setTimeout(r, 700 * (i + 1)));
    }
  }
  return lastData || { success: false, message: 'ไม่สามารถเชื่อมต่อฐานข้อมูลได้ กรุณาลองใหม่อีกครั้ง' };
}

const THAI_MONTHS = {
  1: 'มกราคม', 2: 'กุมภาพันธ์', 3: 'มีนาคม', 4: 'เมษายน',
  5: 'พฤษภาคม', 6: 'มิถุนายน', 7: 'กรกฎาคม', 8: 'สิงหาคม',
  9: 'กันยายน', 10: 'ตุลาคม', 11: 'พฤศจิกายน', 12: 'ธันวาคม'
};

// โหลดสถิติจำนวนผู้มีสิทธิ์และสถิตินับการเข้าชมเว็บไซต์จากระบบฐานข้อมูลกลาง (ไม่เปิดเผย IP เซิร์ฟเวอร์บนหน้าสาธารณะ)
async function loadLoginStats() {
  try {
    let shouldCount = '1';
    try {
      if (sessionStorage.getItem('SISAKET_SLIP_VISITED') === '1') {
        shouldCount = '0';
      }
    } catch {}

    const data = await safeApiFetch(`${API_ENDPOINT}?action=stats&count_visit=${shouldCount}`);
    if (data && data.success) {
      if (shouldCount === '1') {
        try { sessionStorage.setItem('SISAKET_SLIP_VISITED', '1'); } catch {}
      }
      document.getElementById('statTotal').textContent = data.total_members;
      document.getElementById('statChanged').textContent = data.changed_members;
      const badge = document.getElementById('dbStatusBadge');
      if (badge) {
        badge.textContent = `🟢 เชื่อมต่อระบบฐานข้อมูลสำเร็จ (สมาชิกทั้งหมด ${data.total_members} คน)`;
      }
      if (data.visit_stats) {
        const elToday = document.getElementById('visitToday');
        const elMonth = document.getElementById('visitMonth');
        const elTotal = document.getElementById('visitTotal');
        if (elToday) elToday.textContent = Number(data.visit_stats.today || 0).toLocaleString('en-US');
        if (elMonth) elMonth.textContent = Number(data.visit_stats.month || 0).toLocaleString('en-US');
        if (elTotal) elTotal.textContent = Number(data.visit_stats.total || 0).toLocaleString('en-US');
      }
    }
  } catch (err) {
    console.warn('Stats fetch error:', err);
  }
}

// ดึงแถบสถานะเทคนิคของเซิร์ฟเวอร์ (เฉพาะสิทธิ์ admin / super_admin ที่ผ่านการยืนยัน Token ฝั่ง Server แล้วเท่านั้น)
async function loadAdminSystemStatus() {
  const bar = document.getElementById('adminServerStatusBar');
  if (!bar) return;

  if (!isCurrentUserAdmin()) {
    bar.innerHTML = '';
    bar.style.display = 'none';
    return;
  }

  try {
    const data = await apiPost({ action: 'admin_system_status' });
    if (data && data.success && (data.role === 'admin' || data.role === 'super_admin') && data.db_host) {
      const roleTag = data.role === 'super_admin' ? '👑 Super Admin' : '🛡️ Admin';
      const badgeEl = document.createElement('span');
      badgeEl.className = 'db-badge';
      badgeEl.style.background = '#fef3c7';
      badgeEl.style.color = '#92400e';
      badgeEl.style.borderColor = '#fcd34d';
      badgeEl.textContent = `${roleTag} | เซิร์ฟเวอร์ฐานข้อมูล: ${data.db_host}:${data.db_port} (${data.db_name}) | สถานะ: 🟢 ปกติ (สมาชิก ${data.total_members} คน)`;
      bar.innerHTML = '';
      bar.appendChild(badgeEl);
      bar.style.display = 'block';
    } else {
      bar.innerHTML = '';
      bar.style.display = 'none';
    }
  } catch {
    bar.innerHTML = '';
    bar.style.display = 'none';
  }
}

// สลับหน้าจอแสดงผล (SPA View Router)
function showView(viewId) {
  ['view-login', 'view-months', 'view-slip', 'view-chpass'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.style.display = id === viewId ? 'block' : 'none';
  });
  window.scrollTo(0, 0);
}

// เข้าสู่ระบบ
async function handleLogin(e) {
  e.preventDefault();
  const idno = document.getElementById('usnm').value.trim();
  const password = document.getElementById('pswd').value.trim();
  const errEl = document.getElementById('loginErrorMsg');
  const btn = document.getElementById('btnLoginSubmit');

  errEl.style.display = 'none';
  btn.disabled = true;
  btn.value = 'กำลังตรวจสอบ...';

  try {
    let data = null;
    const MAX_LOGIN_ATTEMPTS = 3;
    for (let attempt = 1; attempt <= MAX_LOGIN_ATTEMPTS; attempt++) {
      try {
        if (attempt > 1) {
          btn.value = `กำลังเชื่อมต่ออีกครั้ง (${attempt}/${MAX_LOGIN_ATTEMPTS})...`;
        }
        data = await apiPost({ action: 'login', idno, password }, 2);
        const isTransientLogin = data && !data.success && (
          data.retryable === true ||
          /เชื่อมต่อระบบฐานข้อมูล|ECONNREFUSED|ECONNRESET|ETIMEDOUT/i.test(String(data.message || ''))
        );
        if (!isTransientLogin || attempt === MAX_LOGIN_ATTEMPTS) break;
        await new Promise((r) => setTimeout(r, 800 * attempt));
      } catch (reqErr) {
        if (attempt === MAX_LOGIN_ATTEMPTS) throw reqErr;
        await new Promise((r) => setTimeout(r, 800 * attempt));
      }
    }

    if (!data || !data.success) {
      errEl.textContent = (data && data.message) || 'เลขประจำตัวประชาชน หรือ รหัสผ่าน ไม่ถูกต้อง!';
      errEl.style.display = 'block';
      return;
    }

    currentMember = data.member;
    currentAuthToken = String(data.token || (currentMember && currentMember.token) || '').trim();
    if (currentMember) {
      const cleanCid = String(currentMember.cid || currentMember.idno || '').replace(/[^0-9]/g, '').trim();
      currentMember.cid = cleanCid;
      currentMember.idno = cleanCid || String(currentMember.idno || '').trim();
      const resolvedRole = getUserRole(currentMember);
      currentMember.user_role = resolvedRole;
      currentMember.role = resolvedRole;
      currentMember.admin_role = resolvedRole;
      currentMember.is_super_admin = resolvedRole === 'super_admin';
      currentMember.is_admin = resolvedRole === 'super_admin' || resolvedRole === 'admin';
      currentMember.hospital_code = String(currentMember.hoscode || currentMember.hospital_code || (currentMember.director_scope && currentMember.director_scope.hoscode) || '').trim();
      currentMember.token = currentAuthToken;
    }
    window.currentUser = currentMember;
    currentMonths = data.months || [];
    saveAuthStateToStorage(currentMember, currentAuthToken);
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem('SISAKET_SLIP_USER', JSON.stringify({ idno, password }));
      }
    } catch {}

    populateMemberHeader();
    try {
      renderMonthsTable();
    } catch (tableErr) {
      console.error('renderMonthsTable error (non-blocking):', tableErr);
    }
    showView('view-months');
  } catch (err) {
    errEl.textContent = 'ไม่สามารถเชื่อมต่อระบบฐานข้อมูลได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง';
    errEl.style.display = 'block';
  } finally {
    btn.disabled = false;
    btn.value = 'ตกลง';
  }
}

function getCurrentUserObject() {
  return currentMember || window.currentUser || loadAuthStateFromStorage() || null;
}

function getCurrentUserCid() {
  const user = getCurrentUserObject();
  if (!user) return '';
  return String(user.cid || user.idno || '').replace(/[^0-9]/g, '').trim();
}

// ฟังก์ชันกลางตรวจสอบระดับสิทธิ์ (Unified Role Helper)
function getUserRole(user) {
  const targetUser = user || getCurrentUserObject();
  if (!targetUser) return 'user';
  const cid = String(targetUser.cid || targetUser.idno || '').replace(/[^0-9]/g, '').trim();
  if (cid === SUPER_ADMIN_CID) return 'super_admin';
  const rawRole = String(targetUser.role || targetUser.admin_role || '').trim().toLowerCase();
  if (rawRole === 'admin' || rawRole === 'super_admin' || targetUser.is_admin === true) {
    return 'admin';
  }
  return 'user';
}

function checkAdminRole(user) {
  const role = getUserRole(user);
  return {
    role,
    cid: String((user || getCurrentUserObject() || {}).cid || (user || getCurrentUserObject() || {}).idno || '').replace(/[^0-9]/g, '').trim(),
    isSuperAdmin: role === 'super_admin',
    isAdmin: role === 'super_admin' || role === 'admin'
  };
}

function isCurrentUserSuperAdmin() {
  return getUserRole() === 'super_admin';
}

function isCurrentUserAdmin() {
  const role = getUserRole();
  return role === 'super_admin' || role === 'admin';
}

function handleAdminMenuClick() {
  if (isCurrentUserAdmin()) {
    openOtpModal();
  } else {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
  }
}

// ตัวช่วยเปิดหน้าต่างปุ่มหลัก 2 ปุ่มบน Member Dashboard แบบ Zero Silent-Fail
// ผูก Session ผู้ใช้งานโดยตรง ไม่ขึ้นกับตาราง PaySlip (ทำงานได้ทันทีแม้ตารางสลิปว่าง)
function ensureMainDashboardButtonsInteractive() {
  const userObj = getCurrentUserObject();
  const activeCid = getCurrentUserCid();
  const bar = document.getElementById('memberMainActionBar');
  if (bar) {
    bar.style.position = 'relative';
    bar.style.zIndex = '20';
    bar.style.pointerEvents = 'auto';
  }
  ['btnOpenData70Main', 'btnOpenTempStaffMain'].forEach((btnId) => {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    btn.disabled = false;
    btn.removeAttribute('disabled');
    btn.style.display = 'inline-block';
    btn.style.pointerEvents = 'auto';
    btn.style.position = 'relative';
    btn.style.zIndex = '21';
    btn.style.cursor = 'pointer';
    if (activeCid) btn.setAttribute('data-user-cid', activeCid);
    if (userObj && userObj.nname) btn.setAttribute('data-user-name', userObj.nname);
  });
}

function safeOpenMainData70Modal(ev) {
  if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
  try {
    ensureMainDashboardButtonsInteractive();
    const activeCid = getCurrentUserCid();
    if (!activeCid || activeCid.length !== 13) {
      alert('⚠️ ไม่พบข้อมูล Session ผู้ใช้งาน (เลขบัตรประชาชน 13 หลัก)\nกรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่อีกครั้งครับ');
      return;
    }
    if (typeof window.openData70Modal !== 'function') {
      alert('⚠️ โมดูลฟอร์มบันทึกข้อมูลส่วนบุคคล (data70.js) ยังโหลดไม่สมบูรณ์\nกรุณากดรีเฟรชหน้าเว็บ (Ctrl+F5) แล้วคลิกปุ่มใหม่อีกครั้งครับ');
      return;
    }
    Promise.resolve(window.openData70Modal(activeCid, false, false)).catch((err) => {
      console.error('[safeOpenMainData70Modal] async error:', err);
      alert('❌ ไม่สามารถเปิดหน้าต่างบันทึกข้อมูลส่วนบุคคลได้:\n' + (err && err.message ? err.message : String(err)));
    });
  } catch (err) {
    console.error('[safeOpenMainData70Modal] sync error:', err);
    alert('❌ เกิดข้อผิดพลาดขณะเปิดหน้าต่างบันทึกข้อมูลส่วนบุคคล:\n' + (err && err.message ? err.message : String(err)));
  }
}

function safeOpenMainTempStaffModal(ev) {
  if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
  try {
    ensureMainDashboardButtonsInteractive();
    const activeCid = getCurrentUserCid();
    if (!activeCid || activeCid.length !== 13) {
      alert('⚠️ ไม่พบข้อมูล Session ผู้ใช้งาน (เลขบัตรประชาชน 13 หลัก)\nกรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่อีกครั้งครับ');
      return;
    }
    if (typeof window.openTempMaintenanceStaffEntry !== 'function') {
      alert('⚠️ โมดูลบันทึกข้อมูล พ.ก.ส. / ลูกจ้างชั่วคราวเงินบำรุง (data70.js) ยังโหลดไม่สมบูรณ์\nกรุณากดรีเฟรชหน้าเว็บ (Ctrl+F5) แล้วคลิกปุ่มใหม่อีกครั้งครับ');
      return;
    }
    Promise.resolve(window.openTempMaintenanceStaffEntry()).catch((err) => {
      console.error('[safeOpenMainTempStaffModal] async error:', err);
      alert('❌ ไม่สามารถเปิดหน้าต่างบันทึกข้อมูล พ.ก.ส. / ลูกจ้างชั่วคราวได้:\n' + (err && err.message ? err.message : String(err)));
    });
  } catch (err) {
    console.error('[safeOpenMainTempStaffModal] sync error:', err);
    alert('❌ เกิดข้อผิดพลาดขณะเปิดหน้าต่างบันทึกข้อมูล พ.ก.ส. / ลูกจ้างชั่วคราว:\n' + (err && err.message ? err.message : String(err)));
  }
}

window.safeOpenMainData70Modal = safeOpenMainData70Modal;
window.safeOpenMainTempStaffModal = safeOpenMainTempStaffModal;
window.ensureMainDashboardButtonsInteractive = ensureMainDashboardButtonsInteractive;

function populateMemberHeader() {
  if (!currentMember) return;
  const officeName = currentMember.office_name || 'องค์การบริหารส่วนจังหวัดศรีสะเกษ';
  document.getElementById('userFullName').textContent = currentMember.nname || '-';
  document.getElementById('userPosition').textContent = currentMember.nposit || '-';
  document.getElementById('userOffice').textContent = officeName;

  const isAdmin = isCurrentUserAdmin();
  const isSuper = isCurrentUserSuperAdmin();
  const isDirector = Boolean(currentMember && (currentMember.is_director || (currentMember.director_scope && currentMember.director_scope.is_director)));
  const dirScope = (currentMember && currentMember.director_scope) ? currentMember.director_scope : null;

  const admTop = document.getElementById('adminMenuTop');
  const admStatusBar = document.getElementById('adminServerStatusBar');
  if (admTop) {
    if (isAdmin) {
      const roleLabel = isSuper ? '👑 Super Admin' : '🛡️ Admin';
      admTop.style.display = 'inline';
      admTop.innerHTML = `[ <span style="color:#b45309; font-weight:bold;">${roleLabel}</span> | <a href="javascript:void(0)" onclick="openAdminData70Modal()" style="color:#15803d; font-weight:bold;">🗂️ จัดการฐานข้อมูลบุคลากร (data70)</a> | <a href="javascript:void(0)" onclick="openMasterCascadeEditModal()" style="color:#b45309; font-weight:bold;">🛠️ แก้ไขข้อมูลหลัก &amp; ซิงก์ทุกตาราง</a> | <a href="javascript:void(0)" onclick="openOtpModal()" style="color:#1e40af; font-weight:bold;">🛡️ Admin: ค้นหา/ดูรหัส OTP</a> | <a href="javascript:void(0)" onclick="openUpdateContactsModal()" style="color:#1d4ed8;">📂 อัปเดตเบอร์โทร/อีเมล</a> | <a href="javascript:void(0)" onclick="openEmailConfigModal()" style="color:#0f766e;">⚙️ ตั้งค่าอีเมล OTP</a> ]`;
      // ดึงแถบสถานะเทคนิคของเซิร์ฟเวอร์จาก Backend (ตรวจสอบสิทธิ์ Session Token ฝั่ง Server เฉพาะ admin / super_admin เท่านั้น)
      loadAdminSystemStatus();
    } else {
      // ผู้ใช้งานทั่วไป: ซ่อนเมนูแอดมินและห้าม Render ข้อมูลสถานะเทคนิค/IP ลงใน DOM เด็ดขาด
      admTop.innerHTML = '';
      admTop.style.display = 'none';
      if (admStatusBar) {
        admStatusBar.innerHTML = '';
        admStatusBar.style.display = 'none';
      }
    }
  }

  // ปุ่ม "🗂️ จัดการฐานข้อมูลบุคลากร (data70)" และ "🛠️ แก้ไขข้อมูลหลัก & ซิงก์ทุกตาราง" ในหน้าหลัก: แสดงเฉพาะ Super Admin และ Admin เท่านั้น
  const btnMainAdminD70 = document.getElementById('btnOpenAdminData70Main');
  if (btnMainAdminD70) {
    btnMainAdminD70.style.display = isAdmin ? 'inline-block' : 'none';
  }
  const btnMainPaoDiv = document.getElementById('btnOpenPaoDivisionPortalMain');
  if (btnMainPaoDiv) {
    btnMainPaoDiv.style.display = isAdmin ? 'inline-block' : 'none';
  }
  const btnMainMasterCascade = document.getElementById('btnOpenMasterCascadeMain');
  if (btnMainMasterCascade) {
    btnMainMasterCascade.style.display = isAdmin ? 'inline-block' : 'none';
  }
  // ปุ่มจัดการบุคลากรและข้อมูลทั่วไป รพ.สต. สำหรับ ผอ.รพ.สต. / รักษาการ ผอ.รพ.สต. (และ Admin)
  const btnDirectorMain = document.getElementById('btnOpenDirectorPortalMain');
  if (btnDirectorMain) {
    if (isDirector || isAdmin) {
      btnDirectorMain.style.display = 'inline-block';
      if (isDirector && dirScope) {
        const unitLabel = dirScope.hosp1 || dirScope.hname || 'รพ.สต. สังกัดตน';
        btnDirectorMain.textContent = `🏥 จัดการบุคลากร & ข้อมูลทั่วไป (${dirScope.role_label || 'ผอ.รพ.สต.'} — ${unitLabel})`;
      } else {
        btnDirectorMain.textContent = '🏥 จัดการบุคลากร & ข้อมูลทั่วไป รพ.สต. (มุมมอง ผอ.รพ.สต.)';
      }
    } else {
      btnDirectorMain.style.display = 'none';
    }
  }
  const btnV42Main = document.getElementById('btnOpenV42SimulatorMain');
  if (btnV42Main) {
    btnV42Main.style.display = (isDirector || isAdmin) ? 'inline-block' : 'none';
  }

  // ปุ่ม "🔐 จัดการสิทธิ์แอดมิน" ภายในหน้าต่าง data70: แสดงเฉพาะ Super Admin (3330100466968) เท่านั้น
  const btnOpenRoles = document.getElementById('btnOpenAdminRolesModal');
  if (btnOpenRoles) {
    btnOpenRoles.style.display = isSuper ? 'inline-block' : 'none';
  }

  // หากไม่ใช่ Super Admin ให้ล้างและปิดหน้าต่างจัดการสิทธิ์แอดมินเสมอ
  if (!isSuper) {
    const admRolesBody = document.getElementById('adminRolesTableBody');
    if (admRolesBody) admRolesBody.innerHTML = '';
    const rolesModal = document.getElementById('adminRolesModal');
    if (rolesModal) rolesModal.style.display = 'none';
  }

  // หากไม่ใช่ผู้ดูแลระบบ ให้ล้างตารางข้อมูลและปิดหน้าต่าง Admin ทั้งหมดเพื่อไม่ให้เหลือปุ่มลบ/จัดการใน DOM
  if (!isAdmin) {
    const admD70Body = document.getElementById('admD70TableBody');
    if (admD70Body) admD70Body.innerHTML = '';
    const auditBody = document.getElementById('auditLogTableBody');
    if (auditBody) auditBody.innerHTML = '';
    ['adminData70Modal', 'adminRolesModal', 'adminAuditLogModal', 'adminBackupModal', 'preActionBackupModal', 'manpowerFrameworkModal', 'personnelReportModal', 'updateContactsModal', 'emailConfigModal', 'masterCascadeEditModal'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    });
    if (!isDirector) {
      const dirModal = document.getElementById('directorPortalModal');
      if (dirModal) dirModal.style.display = 'none';
    }
    if (typeof adminData70List !== 'undefined') adminData70List = [];
    if (typeof parsedImportData70Rows !== 'undefined') parsedImportData70Rows = [];
  }

  document.getElementById('chpFullName').textContent = currentMember.nname || '-';
  document.getElementById('chpPosition').textContent = currentMember.nposit || '-';
  // ยืนยันให้ปุ่มหลัก 2 ปุ่มบน Dashboard กดใช้งานได้เสมอทันทีหลังล็อกอิน (ไม่ขึ้นกับข้อมูลสลิปเงินเดือน)
  ensureMainDashboardButtonsInteractive();
  document.getElementById('chpOffice').textContent = officeName;
  const chpIdnoEl = document.getElementById('chpIdno');
  const chpPhoneEl = document.getElementById('chpPhone');
  const chpEmailEl = document.getElementById('chpEmail');
  if (chpIdnoEl) chpIdnoEl.value = getCurrentUserCid() || String(currentMember.idno || '').trim();
  if (chpPhoneEl) chpPhoneEl.value = (currentMember.mbphone && currentMember.mbphone !== '0') ? currentMember.mbphone : '';
  if (chpEmailEl) chpEmailEl.value = currentMember.email || '';

  // อัปเดตข้อมูลหัวรายงานใบรับรองการจ่ายเงินเดือน (#view-slip) ทันทีเมื่อข้อมูลผู้ใช้เปลี่ยน
  const slipNameEl = document.getElementById('slipFullName');
  if (slipNameEl && currentMember.nname) slipNameEl.textContent = currentMember.nname;
  const slipPosEl = document.getElementById('slipPosition');
  if (slipPosEl && currentMember.nposit) slipPosEl.textContent = currentMember.nposit;
  const slipHospEl = document.getElementById('slipHospName');
  if (slipHospEl) {
    const hTxt = formatHospLocation(currentMember);
    if (hTxt) slipHospEl.textContent = hTxt;
  }
  const slipBankNoEl = document.getElementById('slipBankNo');
  if (slipBankNoEl && currentMember.nobank) slipBankNoEl.textContent = currentMember.nobank;
}

function renderMonthsTable(skipRpstFetch) {
  if (dataTableInstance) {
    dataTableInstance.destroy();
    dataTableInstance = null;
  }

  const tbody = document.getElementById('monthsTableBody');
  tbody.innerHTML = '';

  // รวมรายการเดือนจาก tbdetail และ monthly_payroll_rpst เรียงจากล่าสุดลงไป (ปี พ.ศ. DESC, เดือน DESC) (#104)
  const mergedMap = new Map();
  (currentMonths || []).forEach((m) => {
    const yy = Number(m.yy || 0);
    const mm = Number(m.mm || 0);
    const key = `${yy}-${String(mm).padStart(2, '0')}`;
    mergedMap.set(key, {
      source: 'tbdetail',
      nauto: m.nauto,
      yy,
      mm,
      month_name: m.month_name || THAI_MONTHS[mm] || m.mm,
      daypay: m.daypay && m.daypay !== '0' ? m.daypay : '',
      notes: m.notes && m.notes.trim() !== '' ? m.notes : '-'
    });
  });
  (memberRpstSlipsCache || []).forEach((r, idx) => {
    const yy = Number(r.pay_year || 0);
    const mm = Number(r.pay_month || 0);
    const key = `${yy}-${String(mm).padStart(2, '0')}`;
    if (!mergedMap.has(key)) {
      mergedMap.set(key, {
        source: 'rpst',
        rpst_idx: idx,
        yy,
        mm,
        month_name: THAI_MONTHS[mm] || String(mm),
        daypay: '',
        notes: (r.remark && String(r.remark).trim() !== '') ? String(r.remark).trim() : '-'
      });
    } else {
      // หากเดือนเดียวกันมีในทั้งสองตาราง ให้ผูก rpst_idx ไว้เป็นข้อมูลเสริมได้
      mergedMap.get(key).rpst_idx = idx;
    }
  });

  const sortedMonths = Array.from(mergedMap.values()).sort((a, b) => (b.yy - a.yy) || (b.mm - a.mm));

  sortedMonths.forEach((m, index) => {
    const label = `${m.month_name} ${m.yy}`;
    const clickExpr = m.source === 'rpst'
      ? `openRpstSlipInOfficialView(${m.rpst_idx})`
      : `openSlipDetail(${m.nauto})`;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td align="center">${index + 1}</td>
      <td align="left">&nbsp;&nbsp;<font face="ms sans serif" size="3"><a href="javascript:void(0)" onclick="${clickExpr}">${label}</a></font></td>
      <td align="center"><font face="ms sans serif" size="3">${m.daypay}</font></td>
      <td align="center"><font face="ms sans serif" size="3">${m.notes}</font></td>
    `;
    tbody.appendChild(tr);
  });

  if (window.jQuery && window.jQuery.fn && window.jQuery.fn.DataTable) {
    dataTableInstance = window.jQuery('#tbmoney').DataTable({
      pageLength: 10,
      ordering: true,
      order: [[0, 'asc']]
    });
  }
  if (!skipRpstFetch && typeof loadMemberRpstPayrollSlips === 'function') {
    loadMemberRpstPayrollSlips();
  }
}

function fmtMoney(val) {
  const num = parseFloat(String(val || '0').replace(/,/g, ''));
  if (isNaN(num)) return '0.00';
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// แปลงตัวเลขเป็นตัวอักษรภาษาไทย (บาทถ้วน / สตางค์)
function thaiBahtText(amountInput) {
  let num = parseFloat(String(amountInput || '0').replace(/,/g, ''));
  if (isNaN(num) || num <= 0) return 'ศูนย์บาทถ้วน';

  const txtNum = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
  const txtDigit = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน', 'ล้าน'];

  function convertInt(nStr) {
    let res = '';
    const len = nStr.length;
    for (let i = 0; i < len; i++) {
      const d = parseInt(nStr.charAt(i), 10);
      const pos = len - i - 1;
      if (d !== 0) {
        if (pos % 6 === 0 && pos > 0) {
          if (d === 1 && i > 0) res += 'เอ็ด';
          else res += txtNum[d];
          res += 'ล้าน';
        } else {
          const p = pos % 6;
          if (p === 0 && d === 1 && len > 1 && nStr.charAt(i - 1) !== '0') {
            res += 'เอ็ด';
          } else if (p === 1 && d === 2) {
            res += 'ยี่สิบ';
          } else if (p === 1 && d === 1) {
            res += 'สิบ';
          } else {
            res += txtNum[d] + txtDigit[p];
          }
        }
      } else if (pos % 6 === 0 && pos > 0) {
        res += 'ล้าน';
      }
    }
    return res;
  }

  const fixed = num.toFixed(2).split('.');
  const bahtStr = fixed[0];
  const satangStr = fixed[1];

  let result = '';
  if (parseInt(bahtStr, 10) > 0) {
    result += convertInt(bahtStr) + 'บาท';
  }
  if (parseInt(satangStr, 10) > 0) {
    result += convertInt(String(parseInt(satangStr, 10))) + 'สตางค์';
  } else {
    result += 'ถ้วน';
  }
  return result;
}

// Helper หาชื่อเต็ม รพ.สต. จากรหัส 5 หลัก (hoscode) ใน CHOSPITAL_SISAKET ป้องกันชื่อ รพ.สต. ซ้ำข้ามอำเภอ (#116)
function resolveHospNameByHoscodeClient(rawHoscode) {
  const hc = String(rawHoscode || '').trim();
  if (!/^\d{5}$/.test(hc)) return '';
  if (typeof window !== 'undefined' && Array.isArray(window.CHOSPITAL_SISAKET_ROWS)) {
    const hit = window.CHOSPITAL_SISAKET_ROWS.find((r) => String(r[0] || '').trim() === hc);
    if (hit) {
      const rawName = String(hit[1] || '').trim();
      const distCode = String(hit[2] || '').trim().padStart(2, '0');
      let distName = '';
      if (window.SISAKET_DIST_NAME_TO_CODE) {
        for (const [dName, dCode] of Object.entries(window.SISAKET_DIST_NAME_TO_CODE)) {
          if (dCode === distCode) { distName = dName; break; }
        }
      }
      const shortHosp = rawName
        .replace(/^โรงพยาบาลส่งเสริมสุขภาพตำบล\s*/, 'รพ.สต.')
        .replace(/\s*(?:ตำบล|ต\.)[^\s,]+/g, '')
        .trim();
      const mTam = rawName.match(/(?:ตำบล|ต\.)\s*([^\s,]+)/);
      const tam = mTam && mTam[1] ? `ต.${mTam[1].trim()}` : '';
      const amp = distName ? `อ.${distName}` : '';
      return [shortHosp || rawName, tam, amp].filter(Boolean).join(' ');
    }
  }
  return '';
}

// Helper จัดรูปแบบชื่อ รพ.สต. โดยยึดลำดับความสำคัญ: 1) resolved_hospname / hoscode 5 หลัก  2) personnel_data70 (d70_hname ตาม CID 13 หลัก)  3) person (#116)
function formatHospLocation(obj) {
  if (!obj) return '';
  const resolvedName = String(obj.resolved_hospname || '').trim();
  if (resolvedName) return resolvedName;

  const d70Hname = String(obj.d70_hname || obj.hname || '').trim();
  const hc = String(obj.person_hoscode || obj.hoscode || '').trim();
  const byHc = resolveHospNameByHoscodeClient(hc);

  // หากมี hoscode 5 หลักที่ชัดเจนและ d70_hname ไม่ได้ระบุ ต./อ. ครบ ให้ใช้ชื่อเต็มจาก hoscode เสมอ
  if (byHc && !(d70Hname.includes('ต.') && d70Hname.includes('อ.'))) {
    return byHc;
  }
  if (d70Hname) return d70Hname;
  if (byHc) return byHc;

  const h = String(obj.hosp1 || '').trim();
  const t = String(obj.tam1 || '').trim();
  const a = String(obj.amp1 || '').trim();
  const parts = [];
  if (h) parts.push(h);
  if (t) parts.push(/^(ต\.|ตำบล)/.test(t) ? t : `ต.${t}`);
  if (a) parts.push(/^(อ\.|อำเภอ)/.test(a) ? a : `อ.${a}`);
  return parts.join(' ');
}

// เปิดดูใบรับรองการจ่ายเงินเดือนและเงินอื่น (viewmmCivil.php)
async function openSlipDetail(nauto) {
  try {
    const data = await apiPost({
      action: 'slip_detail',
      nauto,
      idno: currentMember ? currentMember.idno : ''
    });
    if (!data.success || !data.slip) {
      alert(data.message || 'ไม่พบข้อมูลสลิปเงินเดือน');
      return;
    }

    const s = data.slip;
    const mmNum = Number(s.mm);
    const mName = s.month_name || THAI_MONTHS[mmNum] || s.mm;

    document.getElementById('slipMonthYear').innerHTML = `${mName}&nbsp;ปี พ.ศ.${s.yy}`;
    document.getElementById('slipDayPay').textContent = s.daypay && s.daypay !== '0' ? s.daypay : '';
    document.getElementById('slipFullName').textContent = s.nname || (currentMember && currentMember.nname) || '-';

    const posEl = document.getElementById('slipPosition');
    if (posEl) {
      posEl.textContent = s.nposit || (currentMember && currentMember.nposit) || '-';
    }

    const hospEl = document.getElementById('slipHospName');
    if (hospEl) {
      const hospText = formatHospLocation(s) || formatHospLocation(currentMember) || '-';
      hospEl.textContent = hospText;
    }

    const bankOnly = String(s.bank_name || 'ธนาคารกรุงไทย จำกัด(มหาชน)').replace(/\s*สาขา.*$/, '').trim();
    document.getElementById('slipBankName').textContent = bankOnly;
    document.getElementById('slipOfficeName').textContent = s.office_name || 'องค์การบริหารส่วนจังหวัดศรีสะเกษ';
    document.getElementById('slipBankNo').textContent = s.nobank || '-';

    for (let i = 1; i <= 12; i++) {
      const mEl = document.getElementById('m' + i);
      if (mEl) mEl.textContent = fmtMoney(s['money' + i]);
    }

    for (let i = 1; i <= 13; i++) {
      const eEl = document.getElementById('e' + i);
      if (eEl) eEl.textContent = fmtMoney(s['exp' + i]);
    }

    const defaultLabs = {
      7: 'ธ.อ.ส.',
      8: 'ภาษีหัก ณ ที่จ่าย/ประกันสังคม',
      9: 'สหกรณ์ฯ อุบลฯ/สุรินทร์/อำนาจฯ/มุกฯ/สรรพสิทธิ์',
      10: 'สหกรณ์ฯ ร้อยเอ็ด/กาฬสินธุ์/ขอนแก่น',
      11: 'สหกรณ์ฯ รพช/อบจ ศก./พมจ./ตราด',
      12: 'สหกรณ์/ตราด/สกลนคร/ยโสธร',
      13: ''
    };
    for (let k = 7; k <= 13; k++) {
      const lEl = document.getElementById('lab' + k);
      if (lEl) {
        const customLab = s['lab' + k];
        lEl.textContent = customLab && customLab.trim() !== '' ? customLab : defaultLabs[k];
      }
    }

    document.getElementById('slipSumGet').textContent = fmtMoney(s.sumget);
    document.getElementById('slipSumPay').textContent = fmtMoney(s.sumpay);
    document.getElementById('slipSumNet').textContent = fmtMoney(s.sumnet);
    document.getElementById('slipSumNetThai').textContent = thaiBahtText(s.sumnet);

    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    document.getElementById('slipPrintTimestamp').textContent =
      `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} เวลา ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())} น.`;

    showView('view-slip');
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการดึงข้อมูลสลิป: ' + err.message);
  }
}

// ============================================================================
// #102: แสดงผลสลิปเงินเดือนรายเดือนออนไลน์จากตาราง monthly_payroll_rpst (ชื่อย่อ สอ.)
// ============================================================================
let memberRpstSlipsCache = [];
const MEMBER_RPST_INCOME_LABELS = [
  ['salary', 'เงินเดือน'], ['retro_salary', 'ตกเบิกเงินเดือน'], ['monthly_allowance', 'ค่าตอบแทนรายเดือน'],
  ['percent_allowance', 'เงินเพิ่ม %'], ['position_allowance', 'ประจำตำแหน่ง'], ['retro_pos_allowance', 'ตกเบิก ปจต.'],
  ['psr', 'พ.ส.ร.'], ['pts', 'พ.ต.ส.']
];
const MEMBER_RPST_DEDUCT_LABELS = [
  ['tax', 'ภาษี'], ['student_loan', 'กยศ.'], ['gsj', 'กสจ.'], ['cremation_health', 'ฌาปนกิจสาสุข'],
  ['legal_execution', 'กรมบังคับคดี'], ['cremation_ssk', 'ฌส. ศก'], ['coop_ssk', 'สอ.ศก.'],
  ['coop_chonburi', 'สอ.ชลบุรี'], ['coop_nongbualamphu', 'สอ.หนองบัวลำภู'], ['coop_mahasarakham', 'สอ.มหาสารคาม'],
  ['coop_ddc', 'สอ.กรมควบคุมโรค จำกัด'], ['coop_roiet', 'สอ.ร้อยเอ็ด'], ['coop_ubon', 'สอ.อุบลฯ'],
  ['coop_khonkaen', 'สอ.ขอนแก่น'], ['coop_kalasin', 'สอ.กาฬสินธุ์'], ['coop_surin', 'สอ.อนามัยสุรินทร์ จำกัด'],
  ['coop_trat', 'สอ.ตราด'], ['coop_amnatcharoen', 'สอ.อำนาจเจริญ'], ['coop_sappasit', 'สอ.รพ.สรรพสิทธิประสงค์ อุบลราชธานี'],
  ['coop_loei', 'สอ.เลย จำกัด'], ['coop_sakonnakhon', 'สอ.สกลนคร'], ['coop_yasothon', 'สอ.ยโสธร'],
  ['hosp_ssk', 'สอ.รพ.ศก.'], ['ktb', 'กรุงไทย'], ['islamic_bank', 'ธ.อิสลาม'],
  ['coop_rphc', 'สอ.รพช.ศก.'], ['ghb', 'ธอส.'], ['gpf', 'กบข.']
];

let memberRpstSlipsLoadedCid = '';
async function loadMemberRpstPayrollSlips() {
  const sec = document.getElementById('rpstMemberSlipSection');
  if (sec) sec.style.display = 'none';
  if (!currentMember || !currentMember.idno) return;
  if (memberRpstSlipsLoadedCid === currentMember.idno) return;
  memberRpstSlipsLoadedCid = currentMember.idno;
  try {
    const res = await apiPost({
      action: 'list_monthly_payroll_rpst',
      mode: 'my_months',
      cid: currentMember.idno,
      requester_cid: currentMember.idno
    });
    const rows = (res && res.success && Array.isArray(res.rows)) ? res.rows : [];
    memberRpstSlipsCache = rows;
    if (rows.length > 0) {
      renderMonthsTable(true);
    }
  } catch (_) {}
}
window.loadMemberRpstPayrollSlips = loadMemberRpstPayrollSlips;

// แสดงสลิปจากตาราง monthly_payroll_rpst ในรูปแบบใบรับรองการจ่ายเงินเดือนและเงินอื่นมาตรฐาน (#view-slip) เหมือนไฟล์ PDF ต้นฉบับ (#104)
function openRpstSlipInOfficialView(idx) {
  const r = memberRpstSlipsCache[idx];
  if (!r) return;
  const n = (k) => Number(r[k] || 0) || 0;
  const mmNum = Number(r.pay_month || 0);
  const mName = THAI_MONTHS[mmNum] || String(mmNum);

  document.getElementById('slipMonthYear').innerHTML = `${mName}&nbsp;ปี พ.ศ.${r.pay_year}`;
  document.getElementById('slipDayPay').textContent = '';
  document.getElementById('slipFullName').textContent = r.fullname || (currentMember && currentMember.nname) || '-';

  const posEl = document.getElementById('slipPosition');
  if (posEl) posEl.textContent = (currentMember && currentMember.nposit) || '-';
  const hospEl = document.getElementById('slipHospName');
  if (hospEl) hospEl.textContent = formatHospLocation(r) || formatHospLocation(currentMember) || r.hospname || '-';

  document.getElementById('slipBankName').textContent = 'ธนาคารกรุงไทย จำกัด(มหาชน)';
  document.getElementById('slipOfficeName').textContent = 'องค์การบริหารส่วนจังหวัดศรีสะเกษ';
  document.getElementById('slipBankNo').textContent = (currentMember && currentMember.nobank) || '-';

  // แมปรายรับ 8 คอลัมน์ -> ช่องมาตรฐาน m1..m12
  const mVals = {
    1: n('salary'),
    2: n('retro_salary') + n('monthly_allowance') + n('percent_allowance'),
    3: n('position_allowance'),
    4: n('retro_pos_allowance'),
    5: n('pts'),
    6: 0,
    7: 0,
    8: n('psr'),
    9: 0,
    10: 0,
    11: 0,
    12: 0
  };
  for (let i = 1; i <= 12; i++) {
    const mEl = document.getElementById('m' + i);
    if (mEl) mEl.textContent = fmtMoney(mVals[i]);
  }

  // แมปรายจ่าย 28 คอลัมน์ (ชื่อย่อ สอ.) -> ช่องมาตรฐาน e1..e14
  const joinActive = (pairs, fallback) => {
    const act = pairs.filter(([k]) => n(k) > 0).map(([, lbl]) => lbl);
    return act.length > 0 ? act.join('/') : fallback;
  };
  const eVals = {
    1: n('student_loan'),
    2: n('ktb'),
    3: n('hosp_ssk') + n('coop_loei'),
    4: n('coop_ssk'),
    5: n('cremation_health') + n('cremation_ssk'),
    6: n('gpf') + n('gsj'),
    7: n('ghb'),
    8: n('tax'),
    9: n('coop_ubon') + n('coop_surin') + n('coop_amnatcharoen') + n('coop_sappasit'),
    10: n('coop_roiet') + n('coop_kalasin') + n('coop_khonkaen'),
    11: n('coop_rphc') + n('coop_chonburi') + n('coop_nongbualamphu') + n('coop_mahasarakham') + n('coop_ddc'),
    12: n('coop_trat') + n('coop_sakonnakhon') + n('coop_yasothon'),
    13: n('legal_execution') + n('islamic_bank'),
    14: 0
  };
  for (let i = 1; i <= 14; i++) {
    const eEl = document.getElementById('e' + i);
    if (eEl) eEl.textContent = fmtMoney(eVals[i]);
  }

  const dynLabs = {
    7: 'ธ.อ.ส.',
    8: 'ภาษีหัก ณ ที่จ่าย/ประกันสังคม',
    9: joinActive([['coop_ubon', 'สอ.อุบลฯ'], ['coop_surin', 'สอ.อนามัยสุรินทร์'], ['coop_amnatcharoen', 'สอ.อำนาจเจริญ'], ['coop_sappasit', 'สอ.รพ.สรรพสิทธิประสงค์']], 'สอ.อุบลฯ/สอ.อนามัยสุรินทร์/สอ.อำนาจเจริญ/สอ.สรรพสิทธิ์'),
    10: joinActive([['coop_roiet', 'สอ.ร้อยเอ็ด'], ['coop_kalasin', 'สอ.กาฬสินธุ์'], ['coop_khonkaen', 'สอ.ขอนแก่น']], 'สอ.ร้อยเอ็ด/สอ.กาฬสินธุ์/สอ.ขอนแก่น'),
    11: joinActive([['coop_rphc', 'สอ.รพช.ศก.'], ['coop_chonburi', 'สอ.ชลบุรี'], ['coop_nongbualamphu', 'สอ.หนองบัวลำภู'], ['coop_mahasarakham', 'สอ.มหาสารคาม'], ['coop_ddc', 'สอ.กรมควบคุมโรค']], 'สอ.รพช.ศก./สอ.ชลบุรี/สอ.มหาสารคาม/สอ.กรมควบคุมโรค'),
    12: joinActive([['coop_trat', 'สอ.ตราด'], ['coop_sakonnakhon', 'สอ.สกลนคร'], ['coop_yasothon', 'สอ.ยโสธร']], 'สอ.ตราด/สอ.สกลนคร/สอ.ยโสธร'),
    13: joinActive([['legal_execution', 'กรมบังคับคดี'], ['islamic_bank', 'ธ.อิสลาม']], '')
  };
  for (let k = 7; k <= 13; k++) {
    const lEl = document.getElementById('lab' + k);
    if (lEl) lEl.textContent = dynLabs[k];
  }

  document.getElementById('slipSumGet').textContent = fmtMoney(r.total_income);
  document.getElementById('slipSumPay').textContent = fmtMoney(r.total_deduct);
  document.getElementById('slipSumNet').textContent = fmtMoney(r.net_pay);
  document.getElementById('slipSumNetThai').textContent = thaiBahtText(r.net_pay);

  const now = new Date();
  const pad = (v) => String(v).padStart(2, '0');
  document.getElementById('slipPrintTimestamp').textContent =
    `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} เวลา ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())} น.`;

  showView('view-slip');
}
window.openRpstSlipInOfficialView = openRpstSlipInOfficialView;

function openMemberRpstSlipModal(idx) {
  const r = memberRpstSlipsCache[idx];
  if (!r) return;
  const mName = THAI_MONTHS[Number(r.pay_month)] || r.pay_month;
  const incItems = MEMBER_RPST_INCOME_LABELS.filter(([k]) => Number(r[k] || 0) > 0);
  const dedItems = MEMBER_RPST_DEDUCT_LABELS.filter(([k]) => Number(r[k] || 0) > 0);
  const wrap = document.getElementById('rpstMemberSlipPrintable');
  if (wrap) {
    wrap.innerHTML = `
      <div style="text-align:center; margin-bottom:10px;">
        <div style="font-size:16px; font-weight:bold; color:#0f172a;">ใบรับรองการจ่ายเงินเดือนและเงินอื่น</div>
        <div style="font-size:13.5px; color:#334155;">กองสาธารณสุข องค์การบริหารส่วนจังหวัดศรีสะเกษ | ประจำเดือน <b>${mName} พ.ศ. ${r.pay_year}</b></div>
      </div>
      <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:6px; padding:8px 12px; margin-bottom:10px; font-size:13px;">
        <div><b>ชื่อ-สกุล:</b> ${r.fullname || (currentMember && currentMember.nname) || '-'} &nbsp;|&nbsp; <b>สังกัด:</b> ${formatHospLocation(r) || formatHospLocation(currentMember) || r.hospname || '-'}</div>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:10px;">
        <div>
          <table width="100%" cellspacing="0" cellpadding="5" style="border-collapse:collapse; font-size:12.5px;">
            <thead><tr style="background:#dcfce7; color:#166534;"><th style="border:1px solid #cbd5e1; text-align:left;">รายการรับ</th><th style="border:1px solid #cbd5e1; text-align:right; width:110px;">จำนวนเงิน (บาท)</th></tr></thead>
            <tbody>
              ${incItems.map(([k, lbl]) => `<tr><td style="border:1px solid #cbd5e1;">${lbl}</td><td align="right" style="border:1px solid #cbd5e1;">${fmtMoney(r[k])}</td></tr>`).join('')}
              <tr style="background:#f0fdf4; font-weight:bold;"><td style="border:1px solid #cbd5e1;">รวมรายรับ</td><td align="right" style="border:1px solid #cbd5e1;">${fmtMoney(r.total_income)}</td></tr>
            </tbody>
          </table>
        </div>
        <div>
          <table width="100%" cellspacing="0" cellpadding="5" style="border-collapse:collapse; font-size:12.5px;">
            <thead><tr style="background:#fee2e2; color:#991b1b;"><th style="border:1px solid #cbd5e1; text-align:left;">รายการหัก</th><th style="border:1px solid #cbd5e1; text-align:right; width:110px;">จำนวนเงิน (บาท)</th></tr></thead>
            <tbody>
              ${dedItems.length > 0 ? dedItems.map(([k, lbl]) => `<tr><td style="border:1px solid #cbd5e1;">${lbl}</td><td align="right" style="border:1px solid #cbd5e1;">${fmtMoney(r[k])}</td></tr>`).join('') : '<tr><td colspan="2" align="center" style="border:1px solid #cbd5e1; color:#64748b;">ไม่มีรายการหัก</td></tr>'}
              <tr style="background:#fef2f2; font-weight:bold;"><td style="border:1px solid #cbd5e1;">รวมรายจ่าย</td><td align="right" style="border:1px solid #cbd5e1;">${fmtMoney(r.total_deduct)}</td></tr>
            </tbody>
          </table>
        </div>
      </div>
      <div style="background:#f0fdfa; border:1.5px solid #14b8a6; border-radius:6px; padding:10px 12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div style="font-size:13px; color:#115e59;">(${thaiBahtText(r.net_pay)})</div>
        <div style="font-size:16px; font-weight:bold; color:#0f766e;">รับสุทธิคงเหลือ: ${fmtMoney(r.net_pay)} บาท</div>
      </div>
      ${r.remark ? `<div style="margin-top:8px; font-size:12px; color:#475569;"><b>หมายเหตุ:</b> ${r.remark}</div>` : ''}
    `;
  }
  const modal = document.getElementById('rpstMemberSlipModal');
  if (modal) modal.style.display = 'flex';
}
window.openMemberRpstSlipModal = openMemberRpstSlipModal;

function closeMemberRpstSlipModal() {
  const modal = document.getElementById('rpstMemberSlipModal');
  if (modal) modal.style.display = 'none';
}
window.closeMemberRpstSlipModal = closeMemberRpstSlipModal;

function printMemberRpstSlip() {
  const html = document.getElementById('rpstMemberSlipPrintable')?.innerHTML || '';
  const w = window.open('', '_blank', 'width=820,height=720');
  if (!w) { window.print(); return; }
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>สลิปเงินเดือน รพ.สต.</title><style>body{font-family:Tahoma,sans-serif;padding:20px;}</style></head><body>${html}<script>window.onload=function(){window.print();};<\/script></body></html>`);
  w.document.close();
}
window.printMemberRpstSlip = printMemberRpstSlip;

// ============================================================================
// ตัวนับเวลาถอยหลัง 5 นาที (300 วินาที) สำหรับรหัส OTP และแถบแจ้งเตือน SMS
// ============================================================================
let otpTimerInterval = null;
let chpTimerInterval = null;

function formatSeconds(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s} นาที`;
}

function startOtpCountdown(elementId, isModal) {
  let remaining = 300; // 5 นาที (300 วินาที)
  if (isModal && otpTimerInterval) clearInterval(otpTimerInterval);
  if (!isModal && chpTimerInterval) clearInterval(chpTimerInterval);

  const updateLabel = () => {
    const el = document.getElementById(elementId);
    if (!el) return;
    if (remaining <= 0) {
      el.textContent = 'หมดอายุแล้ว (กรุณากดส่งรหัส OTP อีกครั้ง)';
      el.style.color = '#dc2626';
      if (isModal && otpTimerInterval) clearInterval(otpTimerInterval);
      if (!isModal && chpTimerInterval) clearInterval(chpTimerInterval);
      return;
    }
    el.textContent = formatSeconds(remaining);
    remaining--;
  };

  updateLabel();
  const id = setInterval(updateLabel, 1000);
  if (isModal) otpTimerInterval = id;
  else chpTimerInterval = id;
}

function showSmsNotification(maskedPhone, otpCode, refCode) {
  const banner = document.getElementById('smsPushBanner');
  if (!banner) return;
  // แสดง Popup รหัส OTP เฉพาะเมื่อล็อกอินด้วยสิทธิ์ Admin เท่านั้น สมาชิกทั่วไปจะไม่แสดงให้เห็น
  if (!isCurrentUserAdmin() || !otpCode) {
    banner.style.display = 'none';
    return;
  }
  document.getElementById('smsBannerPhone').textContent = maskedPhone || '-';
  document.getElementById('smsBannerOtp').textContent = otpCode || '------';
  document.getElementById('smsBannerRef').textContent = refCode || '----';
  banner.style.display = 'block';
}

function hideSmsNotification() {
  const banner = document.getElementById('smsPushBanner');
  if (banner) banner.style.display = 'none';
}

// ============================================================================
// ระบบเปลี่ยนรหัสผ่านเมื่อล็อกอินแล้ว (ยืนยัน OTP ผ่านเบอร์โทรศัพท์ หรือ อีเมล ที่ลงทะเบียนไว้)
// ============================================================================
let chpCurrentRef = '';

async function openChangePasswordView() {
  if (!currentMember) {
    showView('view-login');
    return;
  }
  const activeCid = getCurrentUserCid() || String(currentMember.idno || '').replace(/[^0-9]/g, '').trim();
  const chpIdnoEl = document.getElementById('chpIdno');
  const chpPhoneEl = document.getElementById('chpPhone');
  const chpEmailEl = document.getElementById('chpEmail');
  const badgeEl = document.getElementById('chpContactSyncBadge');

  if (chpIdnoEl) chpIdnoEl.value = activeCid;
  if (chpPhoneEl) chpPhoneEl.value = (currentMember.mbphone && currentMember.mbphone !== '0') ? String(currentMember.mbphone).replace(/[^0-9]/g, '') : '';
  if (chpEmailEl) chpEmailEl.value = currentMember.email || '';
  if (document.getElementById('chpOtpCode')) document.getElementById('chpOtpCode').value = '';
  if (document.getElementById('newPwd1')) document.getElementById('newPwd1').value = '';
  if (document.getElementById('newPwd2')) document.getElementById('newPwd2').value = '';
  if (document.getElementById('chpOtpInfoRow')) document.getElementById('chpOtpInfoRow').style.display = 'none';
  if (badgeEl) badgeEl.textContent = '⏳ กำลังดึงเบอร์โทร/อีเมลล่าสุด...';

  showView('view-chpass');

  // ดึงเบอร์โทรศัพท์และอีเมลล่าสุดจากทั้ง tbmain และ personnel_data70 (พร้อม Auto-Sync เข้า tbmain)
  if (activeCid.length === 13) {
    try {
      const data = await apiPost({ action: 'get_member_contact', idno: activeCid });
      if (data && data.success) {
        if (data.nname && document.getElementById('chpFullName')) {
          document.getElementById('chpFullName').textContent = data.nname;
        }
        if (data.nposit && document.getElementById('chpPosition')) {
          document.getElementById('chpPosition').textContent = data.nposit;
        }
        if (data.mbphone) {
          currentMember.mbphone = data.mbphone;
          if (chpPhoneEl) chpPhoneEl.value = data.mbphone;
        }
        if (data.email) {
          currentMember.email = data.email;
          if (chpEmailEl) chpEmailEl.value = data.email;
        }
        if (badgeEl) {
          badgeEl.textContent = (data.mbphone || data.email)
            ? '✅ ซิงก์ข้อมูลติดต่อล่าสุดแล้ว'
            : 'ℹ️ กรอกเบอร์โทรหรืออีเมลเพื่อรับ OTP';
        }
      } else if (badgeEl) {
        badgeEl.textContent = '';
      }
    } catch {
      if (badgeEl) badgeEl.textContent = '';
    }
  } else if (badgeEl) {
    badgeEl.textContent = '';
  }
}

async function requestChpOtp(channel = 'phone') {
  if (!currentMember) return;
  const activeCid = (
    (document.getElementById('chpIdno') ? document.getElementById('chpIdno').value : '') ||
    getCurrentUserCid() ||
    currentMember.idno || ''
  ).replace(/[^0-9]/g, '').trim();
  const chpPhone = document.getElementById('chpPhone') ? document.getElementById('chpPhone').value.trim() : '';
  const chpEmail = document.getElementById('chpEmail') ? document.getElementById('chpEmail').value.trim() : '';

  if (activeCid.length !== 13) {
    alert('ไม่พบเลขประจำตัวประชาชน 13 หลักของผู้ใช้งาน กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
    return;
  }

  if (channel === 'email') {
    if (!chpEmail || !chpEmail.includes('@')) {
      alert('กรุณากรอกอีเมล (Email) ที่ลงทะเบียนไว้ เช่น name@gmail.com ก่อนกดขอรหัส OTP ทางอีเมล');
      return;
    }
  } else {
    if (!chpPhone || chpPhone.replace(/[^0-9]/g, '').length < 9) {
      alert('กรุณากรอกหมายเลขโทรศัพท์ที่ลงทะเบียนไว้ (10 หลัก) ก่อนกดขอรหัส OTP ทางเบอร์โทรศัพท์');
      return;
    }
  }

  const btn = channel === 'email' ? document.getElementById('btnChpReqEmailOtp') : document.getElementById('btnChpReqOtp');
  const origText = btn ? btn.textContent : '';
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'กำลังส่ง OTP...';
  }

  try {
    const data = await apiPost({
      action: 'request_otp',
      idno: activeCid,
      channel: channel,
      phone: chpPhone,
      email: chpEmail,
      contact: channel === 'email' ? chpEmail : chpPhone,
      logged_in: true,
      is_admin: isCurrentUserAdmin()
    });
    if (!data.success) {
      alert(data.message || 'ไม่สามารถขอรหัส OTP ได้');
      return;
    }

    chpCurrentRef = data.ref_code;
    const targetDisp = data.masked_target || (channel === 'email' ? (data.masked_email || chpEmail) : (data.masked_phone || chpPhone));
    document.getElementById('chpMaskedPhone').textContent = targetDisp;
    document.getElementById('chpRefCode').textContent = data.ref_code || '-';
    document.getElementById('chpOtpCode').value = '';
    document.getElementById('chpOtpInfoRow').style.display = '';
    const chpOtpVal = data.fallback_otp || data.demo_otp || '';
    if (document.getElementById('chpFallbackOtpBox')) {
      document.getElementById('chpFallbackOtpCode').textContent = chpOtpVal || '------';
      if (!data.sms_sent || isCurrentUserAdmin()) {
        document.getElementById('chpFallbackOtpBox').style.display = chpOtpVal ? 'block' : 'none';
        if (document.getElementById('btnRevealChpOtp')) document.getElementById('btnRevealChpOtp').style.display = 'none';
      } else {
        document.getElementById('chpFallbackOtpBox').style.display = 'none';
        if (document.getElementById('btnRevealChpOtp')) document.getElementById('btnRevealChpOtp').style.display = chpOtpVal ? 'inline-block' : 'none';
      }
    }
    startOtpCountdown('chpTimerText', false);
    showSmsNotification(targetDisp, data.demo_otp, data.ref_code);
    document.getElementById('chpOtpCode').focus();
  } catch (err) {
    alert('เกิดข้อผิดพลาด: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = origText || (channel === 'email' ? '📧 ขอรหัส OTP (อีเมล)' : '📲 ขอรหัส OTP (เบอร์โทร)');
    }
  }
}

function revealChpFallbackOtp() {
  if (document.getElementById('chpFallbackOtpBox')) {
    document.getElementById('chpFallbackOtpBox').style.display = 'block';
  }
  if (document.getElementById('btnRevealChpOtp')) {
    document.getElementById('btnRevealChpOtp').style.display = 'none';
  }
}

function fillChpFallbackOtp() {
  const code = document.getElementById('chpFallbackOtpCode') ? document.getElementById('chpFallbackOtpCode').textContent.trim() : '';
  if (code && code !== '------') {
    document.getElementById('chpOtpCode').value = code;
  }
}

async function handleChangePassword(e) {
  e.preventDefault();
  if (!currentMember) return;

  const activeCid = (
    (document.getElementById('chpIdno') ? document.getElementById('chpIdno').value : '') ||
    getCurrentUserCid() ||
    currentMember.idno || ''
  ).replace(/[^0-9]/g, '').trim();
  const p1 = document.getElementById('newPwd1').value.trim();
  const p2 = document.getElementById('newPwd2').value.trim();
  const chpPhone = document.getElementById('chpPhone') ? document.getElementById('chpPhone').value.trim() : '';
  const chpEmail = document.getElementById('chpEmail') ? document.getElementById('chpEmail').value.trim() : '';
  const chpOtpCode = document.getElementById('chpOtpCode') ? document.getElementById('chpOtpCode').value.trim() : '';

  if (activeCid.length !== 13) {
    alert('ไม่พบเลขประจำตัวประชาชน 13 หลักของผู้ใช้งาน กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
    return;
  }
  if (!chpOtpCode || chpOtpCode.length !== 6) {
    alert('กรุณากดปุ่ม "📲 ขอรหัส OTP" และกรอกรหัสยืนยัน OTP 6 หลักก่อนเปลี่ยนรหัสผ่าน');
    return;
  }
  if (p1 !== p2) {
    alert('รหัสผ่านใหม่ทั้ง 2 ช่องไม่ตรงกัน กรุณาตรวจสอบอีกครั้ง');
    return;
  }
  if (p1.length < 4) {
    alert('กรุณากำหนดรหัสผ่านความยาวอย่างน้อย 4 ตัวอักษร');
    return;
  }

  try {
    const data = await apiPost({
      action: 'change_password',
      idno: activeCid,
      new_password: p1,
      otp_code: chpOtpCode,
      ref_code: chpCurrentRef,
      mbphone: chpPhone,
      email: chpEmail
    });
    if (data.success) {
      if (chpTimerInterval) clearInterval(chpTimerInterval);
      hideSmsNotification();
      currentMember.mbphone = chpPhone;
      currentMember.email = chpEmail;
      alert(data.message || 'ยืนยันรหัส OTP และเปลี่ยนรหัสผ่านเรียบร้อยแล้ว');
      document.getElementById('newPwd1').value = '';
      document.getElementById('newPwd2').value = '';
      document.getElementById('chpOtpCode').value = '';
      document.getElementById('chpOtpInfoRow').style.display = 'none';
      showView('view-months');
    } else {
      alert(data.message || 'ไม่สามารถเปลี่ยนรหัสผ่านได้');
    }
  } catch (err) {
    alert('เกิดข้อผิดพลาด: ' + err.message);
  }
}

const PWD_EYE_OPEN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
const PWD_EYE_OFF_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

function togglePasswordVisibility(inputId, btnEl) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const btn = btnEl || document.querySelector(`.pwd-toggle-btn[data-pwd-target="${inputId}"]`);
  const showing = input.type === 'text';
  if (showing) {
    input.type = 'password';
    if (btn) {
      btn.innerHTML = PWD_EYE_OPEN_SVG;
      btn.title = 'แสดงรหัสผ่าน';
      btn.setAttribute('aria-label', 'แสดงรหัสผ่าน');
      btn.setAttribute('aria-pressed', 'false');
    }
  } else {
    input.type = 'text';
    if (btn) {
      btn.innerHTML = PWD_EYE_OFF_SVG;
      btn.title = 'ซ่อนรหัสผ่าน';
      btn.setAttribute('aria-label', 'ซ่อนรหัสผ่าน');
      btn.setAttribute('aria-pressed', 'true');
    }
  }
}

function resetPasswordVisibility(inputId) {
  const input = document.getElementById(inputId);
  if (!input) return;
  input.type = 'password';
  const btn = document.querySelector(`.pwd-toggle-btn[data-pwd-target="${inputId}"]`);
  if (btn) {
    btn.innerHTML = PWD_EYE_OPEN_SVG;
    btn.title = 'แสดงรหัสผ่าน';
    btn.setAttribute('aria-label', 'แสดงรหัสผ่าน');
    btn.setAttribute('aria-pressed', 'false');
  }
}

function handleLogout() {
  currentMember = null;
  window.currentUser = null;
  currentMonths = [];
  clearAuthStateStorage();
  sessionStorage.removeItem('SISAKET_SLIP_USER');
  document.getElementById('pswd').value = '';
  ['pswd', 'newPwd1', 'newPwd2', 'otpNewPassword', 'otpNewPasswordConfirm', 'emCfgApiSecret'].forEach(resetPasswordVisibility);
  if (typeof resetExcelCidMaskState === 'function') resetExcelCidMaskState();
  const admTop = document.getElementById('adminMenuTop');
  if (admTop) {
    admTop.innerHTML = '';
    admTop.style.display = 'none';
  }
  const admStatusBar = document.getElementById('adminServerStatusBar');
  if (admStatusBar) {
    admStatusBar.innerHTML = '';
    admStatusBar.style.display = 'none';
  }
  const btnMainAdminD70 = document.getElementById('btnOpenAdminData70Main');
  if (btnMainAdminD70) btnMainAdminD70.style.display = 'none';
  const btnMainPaoDiv = document.getElementById('btnOpenPaoDivisionPortalMain');
  if (btnMainPaoDiv) btnMainPaoDiv.style.display = 'none';
  const btnMainMasterCascade = document.getElementById('btnOpenMasterCascadeMain');
  if (btnMainMasterCascade) btnMainMasterCascade.style.display = 'none';
  const btnDirectorMain = document.getElementById('btnOpenDirectorPortalMain');
  if (btnDirectorMain) btnDirectorMain.style.display = 'none';
  const btnV42Main = document.getElementById('btnOpenV42SimulatorMain');
  if (btnV42Main) btnV42Main.style.display = 'none';
  const btnOpenRoles = document.getElementById('btnOpenAdminRolesModal');
  if (btnOpenRoles) btnOpenRoles.style.display = 'none';
  ['data70Modal', 'adminData70Modal', 'paoDivisionPortalModal', 'adminRolesModal', 'adminAuditLogModal', 'adminBackupModal', 'preActionBackupModal', 'manpowerFrameworkModal', 'personnelReportModal', 'updateContactsModal', 'emailConfigModal', 'masterCascadeEditModal', 'directorPortalModal', 'batchPositionNoModal', 'normalizePosNoModal', 'duplicatePosAuditModal', 'v42SimulatorModal'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });
  const admD70Body = document.getElementById('admD70TableBody');
  if (admD70Body) admD70Body.innerHTML = '';
  const admRolesBody = document.getElementById('adminRolesTableBody');
  if (admRolesBody) admRolesBody.innerHTML = '';
  const auditBody = document.getElementById('auditLogTableBody');
  if (auditBody) auditBody.innerHTML = '';
  if (typeof adminData70List !== 'undefined') adminData70List = [];
  if (typeof parsedImportData70Rows !== 'undefined') parsedImportData70Rows = [];
  showView('view-login');
  loadLoginStats();
}

// ============================================================================
// ระบบยืนยัน OTP ผ่านหมายเลขโทรศัพท์ หรือ อีเมล ที่ลงทะเบียนไว้เพื่อแก้ไขรหัสผ่าน
// ============================================================================
let otpCurrentRef = '';
let otpCurrentIdno = '';
let otpVerifiedPhone = '';
let otpSelectedChannel = 'phone';

function setOtpChannel(channel) {
  otpSelectedChannel = channel === 'email' ? 'email' : 'phone';
  const tabPhone = document.getElementById('tabOtpPhone');
  const tabEmail = document.getElementById('tabOtpEmail');
  const label = document.getElementById('otpContactLabel');
  const input = document.getElementById('otpContactInput');
  const btn = document.getElementById('btnReqOtp');

  if (otpSelectedChannel === 'email') {
    if (tabEmail) {
      tabEmail.style.background = '#0d9488';
      tabEmail.style.color = '#ffffff';
      tabEmail.style.border = '2px solid #0d9488';
    }
    if (tabPhone) {
      tabPhone.style.background = '#f8fafc';
      tabPhone.style.color = '#334155';
      tabPhone.style.border = '1px solid #cbd5e1';
    }
    if (label) {
      label.textContent = 'กรอกอีเมล (Email) ที่ลงทะเบียนไว้ในระบบ:';
      label.style.color = '#0f766e';
    }
    if (input) {
      input.placeholder = 'กรอกอีเมลที่ลงทะเบียนไว้ เช่น name@gmail.com';
      input.style.borderColor = '#0d9488';
      input.style.background = '#f0fdfa';
      input.value = '';
      input.focus();
    }
    if (btn) {
      btn.style.background = '#0d9488';
      btn.textContent = '📧 ยืนยันอีเมลและขอรหัส OTP';
    }
  } else {
    if (tabPhone) {
      tabPhone.style.background = '#2563eb';
      tabPhone.style.color = '#ffffff';
      tabPhone.style.border = '2px solid #2563eb';
    }
    if (tabEmail) {
      tabEmail.style.background = '#f8fafc';
      tabEmail.style.color = '#334155';
      tabEmail.style.border = '1px solid #cbd5e1';
    }
    if (label) {
      label.textContent = 'กรอกหมายเลขโทรศัพท์มือถือที่ลงทะเบียนไว้ (10 หลัก):';
      label.style.color = '#1e40af';
    }
    if (input) {
      input.placeholder = 'กรอกเบอร์โทรศัพท์ที่ลงทะเบียนไว้ เช่น 0652424982';
      input.style.borderColor = '#2563eb';
      input.style.background = '#eff6ff';
      input.value = '';
      input.focus();
    }
    if (btn) {
      btn.style.background = '#2563eb';
      btn.textContent = '📲 ยืนยันหมายเลขโทรศัพท์และขอรหัส OTP';
    }
  }
}

function openOtpModal(defaultChannel = 'phone') {
  resetOtpModal();
  setOtpChannel(defaultChannel);
  const admCfgWrap = document.getElementById('otpAdminEmailConfigWrap');
  if (admCfgWrap) admCfgWrap.style.display = isCurrentUserAdmin() ? 'block' : 'none';
  const typedId = (document.getElementById('usnm') ? document.getElementById('usnm').value : '').replace(/[^0-9]/g, '').trim();
  const loggedInCid = currentMember ? getCurrentUserCid() : '';
  const targetCid = typedId.length === 13 ? typedId : (loggedInCid.length === 13 ? loggedInCid : '');
  const idnoEl = document.getElementById('otpIdno');
  const contactEl = document.getElementById('otpContactInput');
  if (idnoEl && targetCid) {
    idnoEl.value = targetCid;
  }
  if (contactEl && currentMember && targetCid === loggedInCid) {
    if (defaultChannel === 'email' && currentMember.email) {
      contactEl.value = currentMember.email;
    } else if (defaultChannel !== 'email' && currentMember.mbphone && currentMember.mbphone !== '0') {
      contactEl.value = String(currentMember.mbphone).replace(/[^0-9]/g, '');
    }
  }
  document.getElementById('otpModal').style.display = 'flex';
}

function closeOtpModal() {
  if (otpTimerInterval) clearInterval(otpTimerInterval);
  hideSmsNotification();
  document.getElementById('otpModal').style.display = 'none';
}

function resetOtpModal() {
  if (otpTimerInterval) clearInterval(otpTimerInterval);
  hideSmsNotification();
  document.getElementById('otpStep1').style.display = 'block';
  document.getElementById('otpStep2').style.display = 'none';
  document.getElementById('otpInputCode').value = '';
  document.getElementById('otpNewPassword').value = '';
  if (document.getElementById('otpNewPasswordConfirm')) {
    document.getElementById('otpNewPasswordConfirm').value = '';
  }
}

async function requestOtpCode() {
  const idno = (document.getElementById('otpIdno') ? document.getElementById('otpIdno').value : '').replace(/[^0-9]/g, '').trim();
  const rawContact = document.getElementById('otpContactInput') ? document.getElementById('otpContactInput').value.trim() : '';
  if (idno.length !== 13) {
    alert('กรุณากรอกเลขประจำตัวประชาชน 13 หลักให้ครบถ้วน');
    return;
  }
  if (document.getElementById('otpIdno')) {
    document.getElementById('otpIdno').value = idno;
  }

  // ถ้าระบุ @ ในช่องกรอก ให้สลับเป็นโหมดยืนยันด้วยอีเมลอัตโนมัติ
  const activeChannel = rawContact.includes('@') ? 'email' : otpSelectedChannel;

  if (activeChannel === 'email') {
    if (!rawContact || !rawContact.includes('@')) {
      alert('กรุณากรอกอีเมล (Email) ที่ลงทะเบียนไว้ในระบบ เช่น name@gmail.com เพื่อยืนยันตัวตน');
      return;
    }
  } else {
    if (!rawContact || rawContact.replace(/[^0-9]/g, '').length < 9) {
      alert('กรุณากรอกหมายเลขโทรศัพท์มือถือที่ลงทะเบียนไว้ (10 หลัก) เพื่อยืนยันตัวตน');
      return;
    }
  }

  const btn = document.getElementById('btnReqOtp');
  btn.disabled = true;
  btn.textContent = activeChannel === 'email'
    ? 'กำลังตรวจสอบอีเมลและสร้างรหัส OTP...'
    : 'กำลังตรวจสอบเบอร์โทรศัพท์และส่งรหัส OTP...';

  try {
    const data = await apiPost({
      action: 'request_otp',
      idno,
      channel: activeChannel,
      contact: rawContact,
      phone: activeChannel === 'phone' ? rawContact : '',
      email: activeChannel === 'email' ? rawContact : '',
      is_admin: isCurrentUserAdmin()
    });
    if (!data.success) {
      alert(data.message || 'ไม่สามารถยืนยันข้อมูลได้');
      return;
    }

    otpCurrentIdno = idno;
    otpCurrentRef = data.ref_code;
    otpVerifiedPhone = data.mbphone || (activeChannel === 'phone' ? rawContact.replace(/[^0-9]/g, '') : '');
    const targetDisplay = data.masked_target || (activeChannel === 'email' ? data.masked_email : data.masked_phone) || '-';

    document.getElementById('otpMemName').textContent = data.member_name || '-';
    document.getElementById('otpMemPos').textContent = data.member_position || '-';
    if (document.getElementById('otpChannelText')) {
      document.getElementById('otpChannelText').textContent = activeChannel === 'email' ? 'อีเมล' : 'หมายเลขโทรศัพท์';
    }
    document.getElementById('otpMaskedPhone').textContent = targetDisplay;
    if (document.getElementById('otpEditPhone')) {
      document.getElementById('otpEditPhone').value = otpVerifiedPhone;
    }
    if (document.getElementById('otpEditEmail')) {
      document.getElementById('otpEditEmail').value = data.email || (activeChannel === 'email' ? rawContact : '');
    }
    document.getElementById('otpRefCode').textContent = data.ref_code || '-';
    document.getElementById('otpInputCode').value = '';
    document.getElementById('otpNewPassword').value = '';
    if (document.getElementById('otpNewPasswordConfirm')) {
      document.getElementById('otpNewPasswordConfirm').value = '';
    }
    const modalOtpVal = data.fallback_otp || data.demo_otp || '';
    if (document.getElementById('otpFallbackBox')) {
      document.getElementById('otpFallbackPhone').textContent = targetDisplay;
      document.getElementById('otpFallbackCode').textContent = modalOtpVal || '------';
      if (document.getElementById('otpFallbackNote')) {
        if (activeChannel === 'email') {
          document.getElementById('otpFallbackNote').textContent = !data.sms_sent
            ? '* ยังไม่ได้ผูกระบบส่งอีเมล (Email Gateway) เข้ากับ Gmail จึงแสดงรหัส OTP ด้านบน (ผู้ดูแลระบบสามารถกดปุ่มด้านล่างเพื่อผูก Gmail ส่งเข้ากล่องจดหมายจริงได้ฟรี)'
            : '* ส่งรหัส OTP เข้ากล่องจดหมายอีเมลเรียบร้อยแล้ว';
        } else {
          document.getElementById('otpFallbackNote').textContent = !data.sms_sent
            ? '* โควตาส่ง SMS ฟรีรายวันเต็มชั่วคราว ระบบจึงแสดงรหัส OTP 6 หลักสำหรับเบอร์ที่ยืนยันถูกต้องแล้วด้านบน สามารถกดปุ่ม "📋 คลิกนำไปกรอก" ได้ทันที'
            : '* รหัส OTP 6 หลักสำหรับหมายเลขโทรศัพท์ที่ยืนยันตรงกับฐานข้อมูลแล้ว';
        }
      }
      if (document.getElementById('emailSetupBtnWrap')) {
        document.getElementById('emailSetupBtnWrap').style.display = (activeChannel === 'email' && !data.sms_sent) ? 'block' : 'none';
      }
      if (!data.sms_sent || isCurrentUserAdmin()) {
        document.getElementById('otpFallbackBox').style.display = modalOtpVal ? 'block' : 'none';
        if (document.getElementById('otpRevealBtnWrap')) document.getElementById('otpRevealBtnWrap').style.display = 'none';
      } else {
        document.getElementById('otpFallbackBox').style.display = 'none';
        if (document.getElementById('otpRevealBtnWrap')) document.getElementById('otpRevealBtnWrap').style.display = modalOtpVal ? 'block' : 'none';
      }
    }

    document.getElementById('otpStep1').style.display = 'none';
    document.getElementById('otpStep2').style.display = 'block';
    startOtpCountdown('otpTimerText', true);
    showSmsNotification(targetDisplay, data.demo_otp, data.ref_code);
    document.getElementById('otpInputCode').focus();
  } catch (err) {
    alert('เกิดข้อผิดพลาด: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = otpSelectedChannel === 'email'
      ? '📧 ยืนยันอีเมลและขอรหัส OTP'
      : '📲 ยืนยันหมายเลขโทรศัพท์และขอรหัส OTP';
  }
}

function revealModalFallbackOtp() {
  if (document.getElementById('otpFallbackBox')) {
    document.getElementById('otpFallbackBox').style.display = 'block';
  }
  if (document.getElementById('otpRevealBtnWrap')) {
    document.getElementById('otpRevealBtnWrap').style.display = 'none';
  }
}

function fillModalFallbackOtp() {
  const code = document.getElementById('otpFallbackCode') ? document.getElementById('otpFallbackCode').textContent.trim() : '';
  if (code && code !== '------') {
    document.getElementById('otpInputCode').value = code;
  }
}

function usePhoneAsOtpPassword() {
  if (otpVerifiedPhone) {
    document.getElementById('otpNewPassword').value = otpVerifiedPhone;
    if (document.getElementById('otpNewPasswordConfirm')) {
      document.getElementById('otpNewPasswordConfirm').value = otpVerifiedPhone;
    }
  }
}

function autoGenPassword() {
  const uppers = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lowers = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '0123456789';
  const specials = '@#$!&';

  const l1 = uppers[Math.floor(Math.random() * uppers.length)];
  const l2 = lowers[Math.floor(Math.random() * lowers.length)];
  const l3 = lowers[Math.floor(Math.random() * lowers.length)];
  let d6 = '';
  for (let i = 0; i < 6; i++) d6 += digits[Math.floor(Math.random() * digits.length)];
  const sp = specials[Math.floor(Math.random() * specials.length)];

  const pwd = `${l1}${l2}${l3}${d6}${sp}`;
  document.getElementById('otpNewPassword').value = pwd;
  if (document.getElementById('otpNewPasswordConfirm')) {
    document.getElementById('otpNewPasswordConfirm').value = pwd;
  }
}

async function submitOtpReset() {
  const otpCode = document.getElementById('otpInputCode').value.trim();
  const newPass = document.getElementById('otpNewPassword').value.trim();
  const confirmPass = document.getElementById('otpNewPasswordConfirm') ? document.getElementById('otpNewPasswordConfirm').value.trim() : newPass;
  const editPhone = document.getElementById('otpEditPhone') ? document.getElementById('otpEditPhone').value.trim() : '';
  const editEmail = document.getElementById('otpEditEmail') ? document.getElementById('otpEditEmail').value.trim() : '';

  if (!otpCode || otpCode.length !== 6) {
    alert('กรุณากรอกรหัสยืนยัน OTP 6 หลัก');
    return;
  }
  if (!newPass || newPass.length < 4) {
    alert('กรุณากำหนดรหัสผ่านใหม่อย่างน้อย 4 ตัวอักษร');
    return;
  }
  if (newPass !== confirmPass) {
    alert('รหัสผ่านใหม่และยืนยันรหัสผ่านใหม่ไม่ตรงกัน กรุณาตรวจสอบอีกครั้ง');
    return;
  }

  const btn = document.getElementById('btnSubmitOtpReset');
  btn.disabled = true;

  try {
    const data = await apiPost({
      action: 'reset_password_otp',
      idno: otpCurrentIdno,
      otp_code: otpCode,
      ref_code: otpCurrentRef,
      new_password: newPass,
      mbphone: editPhone,
      email: editEmail
    });
    if (!data.success) {
      alert(data.message || 'ไม่สามารถตั้งรหัสผ่านใหม่ได้');
      return;
    }

    alert(`✅ ยืนยันตัวตนด้วยรหัส OTP และตั้งรหัสผ่านใหม่สำเร็จ!\n\nเลขประชาชน: ${otpCurrentIdno}\nรหัสผ่านใหม่: ${newPass}\n\nระบบได้กรอกรหัสผ่านใหม่ในช่องเข้าสู่ระบบให้เรียบร้อยแล้ว`);
    document.getElementById('usnm').value = otpCurrentIdno;
    document.getElementById('pswd').value = newPass;
    closeOtpModal();
  } catch (err) {
    alert('เกิดข้อผิดพลาด: ' + err.message);
  } finally {
    btn.disabled = false;
  }
}

// ============================================================================
// ตั้งค่าระบบส่งรหัส OTP เข้าอีเมลจริง (Gmail / Google Apps Script / Brevo)
// ============================================================================
async function openEmailConfigModal() {
  if (!isCurrentUserAdmin()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  const modal = document.getElementById('emailConfigModal');
  if (!modal) return;
  modal.style.display = 'flex';
  try {
    const data = await apiPost({ action: 'get_email_config' });
    if (data && data.success) {
      document.getElementById('emCfgProvider').value = data.provider || 'gas';
      document.getElementById('emCfgApiKey').value = data.api_key || '';
      document.getElementById('emCfgApiSecret').value = data.api_secret || '';
      onEmCfgProviderChange();
    }
  } catch (e) {}
}

function closeEmailConfigModal() {
  const modal = document.getElementById('emailConfigModal');
  if (modal) modal.style.display = 'none';
}

function onEmCfgProviderChange() {
  const p = document.getElementById('emCfgProvider').value;
  const gasHelp = document.getElementById('emCfgGasHelp');
  const keyLabel = document.getElementById('emCfgKeyLabel');
  const keyInput = document.getElementById('emCfgApiKey');
  const secWrap = document.getElementById('emCfgSecretWrap');
  const secLabel = document.getElementById('emCfgSecretLabel');
  const secInput = document.getElementById('emCfgApiSecret');

  if (p === 'gas') {
    if (gasHelp) gasHelp.style.display = 'block';
    if (keyLabel) keyLabel.textContent = 'Web App URL (จาก Google Apps Script):';
    if (keyInput) keyInput.placeholder = 'เช่น https://script.google.com/macros/s/AKfycb.../exec';
    if (secWrap) secWrap.style.display = 'none';
  } else if (p === 'gmail') {
    if (gasHelp) gasHelp.style.display = 'none';
    if (keyLabel) keyLabel.textContent = 'อีเมล Gmail ผู้ส่ง (เช่น tnt203ssk@gmail.com):';
    if (keyInput) keyInput.placeholder = 'เช่น tnt203ssk@gmail.com';
    if (secWrap) secWrap.style.display = 'block';
    if (secLabel) secLabel.textContent = 'รหัสผ่านแอป Gmail 16 หลัก (App Password):';
    if (secInput) secInput.placeholder = 'กรอก App Password 16 หลักของบัญชี Gmail';
  } else {
    if (gasHelp) gasHelp.style.display = 'none';
    if (keyLabel) keyLabel.textContent = 'Brevo API Key (xkeysib-...):';
    if (keyInput) keyInput.placeholder = 'กรอก xkeysib-... จาก Brevo';
    if (secWrap) secWrap.style.display = 'block';
    if (secLabel) secLabel.textContent = 'อีเมลผู้ส่งที่ยืนยันใน Brevo (Sender Email):';
    if (secInput) secInput.placeholder = 'เช่น tnt203ssk@gmail.com';
  }
}

function copyGasEmailCode() {
  const gasCode = `function doPost(e) {
  var data = JSON.parse(e.postData.contents);
  MailApp.sendEmail({
    to: data.to,
    subject: data.subject,
    htmlBody: data.htmlBody || data.message,
    name: "ระบบสลิปเงินเดือน อบจ.ศรีสะเกษ"
  });
  return ContentService.createTextOutput(JSON.stringify({ status: "ok" })).setMimeType(ContentService.MimeType.JSON);
}`;
  navigator.clipboard.writeText(gasCode).then(() => {
    alert('✅ คัดลอกโค้ด Google Apps Script เรียบร้อยแล้ว!\n\nขั้นตอนถัดไป:\n1. กดปุ่ม "🚀 เปิดหน้า Google Apps Script"\n2. กด "โครงการใหม่ (New Project)" แล้ววางโค้ดนี้ทับทั้งหมด\n3. กดปุ่ม "ทำให้ใช้งานได้ (Deploy)" -> "การทำให้ใช้งานได้รายการใหม่"\n4. เลือกประเภท "เว็บแอป (Web app)" และตั้งค่าผู้มีสิทธิ์เข้าถึงเป็น "ทุกคน (Anyone)"\n5. คัดลอก Web App URL มาวางในช่องด้านล่างได้เลยครับ');
  });
}

async function saveEmailGatewayConfig() {
  const provider = document.getElementById('emCfgProvider').value;
  const apiKey = document.getElementById('emCfgApiKey').value.trim();
  const apiSecret = document.getElementById('emCfgApiSecret').value.trim();
  const testEmail = document.getElementById('emCfgTestEmail').value.trim();

  if (!apiKey) {
    alert('กรุณากรอกข้อมูล Web App URL หรือ อีเมล Gmail / API Key ก่อนกดบันทึก');
    return;
  }

  const btn = document.getElementById('btnSaveEmCfg');
  btn.disabled = true;
  btn.textContent = 'กำลังบันทึกและทดสอบส่งอีเมล...';

  try {
    const data = await apiPost({
      action: 'save_email_config',
      provider,
      api_key: apiKey,
      api_secret: apiSecret,
      sender: 'GmailOTP',
      test_email: testEmail
    });
    if (data.success) {
      alert('✅ ' + data.message);
      if (data.test_sent !== false) {
        closeEmailConfigModal();
      }
    } else {
      alert(data.message || 'ไม่สามารถบันทึกตั้งค่าได้');
    }
  } catch (err) {
    alert('เกิดข้อผิดพลาด: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = '💾 บันทึกตั้งค่าและส่งอีเมล OTP ทดสอบ';
  }
}

function detectAndShowInAppBrowserBanner() {
  try {
    const ua = String((typeof navigator !== 'undefined' && navigator.userAgent) || '');
    let detectedName = '';
    if (/\bLine\//i.test(ua)) detectedName = 'LINE';
    else if (/FBAN|FBAV|FB_IAB/i.test(ua)) detectedName = 'Facebook';
    else if (/Instagram/i.test(ua)) detectedName = 'Instagram';
    else if (/; wv\)/i.test(ua)) detectedName = 'In-App Browser';
    if (!detectedName) return;
    const banner = document.getElementById('inAppBrowserBanner');
    const nameEl = document.getElementById('inAppBrowserName');
    if (nameEl) nameEl.textContent = `${detectedName} In-App Browser`;
    if (banner) banner.style.display = 'block';
  } catch {}
}

function openInExternalBrowser() {
  try {
    const urlObj = new URL(window.location.href);
    urlObj.searchParams.set('openExternalBrowser', '1');
    window.location.href = urlObj.toString();
  } catch {
    window.location.href = 'https://sisaket-payslip.pages.dev/?openExternalBrowser=1';
  }
}

function copyCurrentSiteUrlForBrowser() {
  const cleanUrl = 'https://sisaket-payslip.pages.dev/';
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(cleanUrl).then(() => {
        alert('✅ คัดลอกลิงก์ ' + cleanUrl + ' เรียบร้อยแล้ว\nกรุณานำไปวางเปิดในแอป Chrome หรือ Safari ครับ');
      }).catch(() => {
        prompt('คัดลอกลิงก์นี้ไปเปิดใน Chrome / Safari:', cleanUrl);
      });
      return;
    }
  } catch {}
  prompt('คัดลอกลิงก์นี้ไปเปิดใน Chrome / Safari:', cleanUrl);
}

window.openInExternalBrowser = openInExternalBrowser;
window.copyCurrentSiteUrlForBrowser = copyCurrentSiteUrlForBrowser;

window.addEventListener('DOMContentLoaded', () => {
  detectAndShowInAppBrowserBanner();
  loadLoginStats();
});

// ============================================================================
// ระบบอัปเดตเบอร์โทรศัพท์และอีเมลในตาราง tbmain (จากตาราง sheet1 หรือไฟล์ Excel)
// ============================================================================
let parsedExcelContacts = [];

function openUpdateContactsModal() {
  if (!isCurrentUserAdmin()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  const modal = document.getElementById('updateContactsModal');
  if (modal) modal.style.display = 'flex';
}

function closeUpdateContactsModal() {
  const modal = document.getElementById('updateContactsModal');
  if (modal) modal.style.display = 'none';
}

async function syncContactsFromSheet1() {
  const btn = document.getElementById('btnSyncSheet1');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'กำลังอัปเดตข้อมูลจากตาราง sheet1 ลง tbmain...';
  }
  try {
    const data = await apiPost({ action: 'sync_from_sheet1' });
    if (data.success) {
      alert('✅ ' + data.message);
    } else {
      alert(data.message || 'ไม่สามารถอัปเดตจากตาราง sheet1 ได้');
    }
  } catch (err) {
    alert('เกิดข้อผิดพลาด: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🔄 คลิกอัปเดตเบอร์โทร & อีเมล จากตาราง sheet1 ลง tbmain ทันที';
    }
  }
}

function normalizeExcelPhone(raw) {
  let d = String(raw || '').trim().replace(/[^0-9]/g, '');
  if (!d || d === '0') return '';
  if (d.length === 9 && !d.startsWith('0')) d = '0' + d;
  if (d.length === 11 && d.startsWith('66')) d = '0' + d.slice(2);
  if (d.length > 10 && d.startsWith('0')) d = d.slice(0, 10);
  return d.length >= 9 ? d : '';
}

function previewExcelContactsFile(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  if (typeof XLSX === 'undefined') {
    alert('กำลังโหลดไลบรารีอ่านไฟล์ Excel กรุณารอสักครู่แล้วลองใหม่อีกครั้ง');
    return;
  }

  const reader = new FileReader();
  reader.onload = function (evt) {
    try {
      const data = new Uint8Array(evt.target.result);
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheet = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheet];
      const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

      parsedExcelContacts = [];
      let headerMap = { idno: -1, phone: -1, email: -1 };
      let startRow = 0;

      // ตรวจหาแถวหัวตาราง (Header Row)
      for (let r = 0; r < Math.min(5, rows.length); r++) {
        const row = rows[r];
        for (let c = 0; c < row.length; c++) {
          const h = String(row[c] || '').trim().toLowerCase();
          if (h === 'idno' || h === 'cid' || h.includes('เลขบัตร') || h.includes('ประชาชน') || h.includes('13')) {
            headerMap.idno = c;
            startRow = r + 1;
          } else if (h === 'tel2' || h === 'mbphone' || h === 'tel' || h === 'tel1' || h === 'phone' || h.includes('โทร')) {
            if (headerMap.phone === -1 || h === 'tel2' || h === 'mbphone') headerMap.phone = c;
            startRow = r + 1;
          } else if (h === 'email' || h.includes('อีเมล') || h.includes('เมล')) {
            headerMap.email = c;
            startRow = r + 1;
          }
        }
      }

      for (let r = startRow; r < rows.length; r++) {
        const row = rows[r];
        if (!row || row.length === 0) continue;

        let idno = '';
        let phone = '';
        let email = '';

        if (headerMap.idno !== -1 && row[headerMap.idno] !== undefined) {
          const cleanId = String(row[headerMap.idno]).replace(/[^0-9]/g, '');
          if (cleanId.length === 13) idno = cleanId;
        }
        if (headerMap.phone !== -1 && row[headerMap.phone] !== undefined) {
          phone = normalizeExcelPhone(row[headerMap.phone]);
        }
        if (headerMap.email !== -1 && row[headerMap.email] !== undefined) {
          const em = String(row[headerMap.email]).trim();
          if (em.includes('@')) email = em;
        }

        // Fallback auto-detect per cell if column headers weren't standard
        for (let c = 0; c < row.length; c++) {
          const val = String(row[c] || '').trim();
          if (!val) continue;
          const digits = val.replace(/[^0-9]/g, '');
          if (!idno && digits.length === 13) {
            idno = digits;
          } else if (!email && val.includes('@') && val.includes('.')) {
            email = val;
          } else if (!phone && (digits.length === 9 || digits.length === 10)) {
            const p = normalizeExcelPhone(digits);
            if (p.startsWith('06') || p.startsWith('08') || p.startsWith('09') || p.startsWith('02') || p.startsWith('04')) {
              phone = p;
            }
          }
        }

        if (idno && (phone || email)) {
          parsedExcelContacts.push({ idno, mbphone: phone, email });
        }
      }

      const sumEl = document.getElementById('excelContactsSummary');
      const wrapEl = document.getElementById('excelContactsPreviewWrap');
      const bodyEl = document.getElementById('excelContactsPreviewBody');

      if (sumEl) {
        sumEl.style.display = 'block';
        sumEl.textContent = `✅ อ่านไฟล์ "${file.name}" สำเร็จ: พบข้อมูลเลข 13 หลักพร้อมเบอร์โทร/อีเมล จำนวน ${parsedExcelContacts.length} รายการ`;
      }
      if (bodyEl && wrapEl) {
        bodyEl.innerHTML = parsedExcelContacts.slice(0, 50).map((item, idx) => `
          <tr>
            <td align="center">${idx + 1}</td>
            <td align="center"><b>${item.idno}</b></td>
            <td align="center" style="color:#1d4ed8;">${item.mbphone || '-'}</td>
            <td align="left" style="color:#0f766e;">${item.email || '-'}</td>
          </tr>
        `).join('');
        wrapEl.style.display = parsedExcelContacts.length > 0 ? 'block' : 'none';
      }
    } catch (err) {
      alert('ไม่สามารถอ่านไฟล์ Excel ได้: ' + err.message);
    }
  };
  reader.readAsArrayBuffer(file);
}

async function uploadExcelContactsToTbmain() {
  if (!parsedExcelContacts || parsedExcelContacts.length === 0) {
    alert('กรุณาเลือกไฟล์ Excel (.xlsx, .xls, .csv) ที่มีข้อมูลเลข 13 หลักและเบอร์โทรศัพท์/อีเมลก่อนครับ');
    return;
  }

  const btn = document.getElementById('btnUploadExcelContacts');
  if (btn) {
    btn.disabled = true;
    btn.textContent = `กำลังตรวจสอบเลข 13 หลักและอัปเดต ${parsedExcelContacts.length} รายการลง tbmain...`;
  }

  try {
    // แบ่งส่งทีละชุด (Chunk) ชุดละ 200 รายการเพื่อความรวดเร็วและเสถียร
    let totalMatched = 0;
    let totalPhone = 0;
    let totalEmail = 0;
    let totalNotFound = 0;
    const chunkSize = 200;

    for (let i = 0; i < parsedExcelContacts.length; i += chunkSize) {
      const chunk = parsedExcelContacts.slice(i, i + chunkSize);
      const res = await apiPost({
        action: 'sync_contacts_batch',
        items: chunk
      });
      if (!res.success) {
        throw new Error(res.message || 'อัปเดตข้อมูลไม่สำเร็จ');
      }
      totalMatched += Number(res.matched_count || 0);
      totalPhone += Number(res.updated_phone || 0);
      totalEmail += Number(res.updated_email || 0);
      totalNotFound += Number(res.not_found || 0);
    }

    alert(
      `✅ อัปเดตข้อมูลเบอร์โทรศัพท์และอีเมลในตาราง tbmain สำเร็จ!\n\n` +
      `• จำนวนในไฟล์ Excel ทั้งหมด: ${parsedExcelContacts.length} รายการ\n` +
      `• เลข 13 หลักตรงกับ tbmain: ${totalMatched} คน\n` +
      `• อัปเดตเบอร์โทรศัพท์ (mbphone): ${totalPhone} คน\n` +
      `• อัปเดตอีเมล (email): ${totalEmail} คน\n` +
      `• ไม่พบเลข 13 หลักใน tbmain: ${totalNotFound} รายการ`
    );
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการอัปเดต: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🚀 ตรวจสอบเลข 13 หลักในฐาน tbmain และอัปเดตข้อมูลจากไฟล์ Excel';
    }
  }
}
