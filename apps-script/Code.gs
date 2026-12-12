/**
 * =====================================================================
 *  YULITIANI HUB — Backend Google Apps Script
 *  Database : Google Sheets (satu Spreadsheet milik Owner)
 *  Panduan  : lihat apps-script/PANDUAN_SETUP.md
 * =====================================================================
 *
 *  Cara kerja singkat:
 *  - Semua device/pengguna mengirim request ke Web App ini.
 *  - Script berjalan sebagai Owner, jadi semua data masuk ke SATU spreadsheet.
 *  - Setiap request dikunci (LockService) sehingga penyimpanan dari banyak
 *    device diproses bergantian dan tidak saling menimpa.
 *  - Identitas pengguna diverifikasi dari token Google (OAuth) yang dikirim
 *    aplikasi, lalu dicocokkan dengan sheet "Pengguna" untuk menentukan role.
 */

// ========================= KONFIGURASI =========================
const OWNER_EMAIL = 'heejoojeda@gmail.com';
const GOOGLE_CLIENT_ID = '765910205001-jcg2trtcv6ghhnf63bi5i4dgc17d92b4.apps.googleusercontent.com';
// ===============================================================

// ATURAN: Jika menambah kolom baru di masa depan, WAJIB tambahkan di paling belakang agar tidak menggeser data lama.
const SCHEMA = {
  users: ['id', 'name', 'email', 'username', 'passwordHash', 'role', 'active', 'lastLogin'],
  products: [
    'id', 'sku', 'name', 'category', 'buyPrice', 'sellPrice', 'stock', 'minStock', 'unit', 'active',
    'brand', 'description', 'recipeIngredients', 'overheadCost', 'targetMargin', 'imageUrl',
  ],
  posTransactions: [
    'id', 'invoiceNo', 'date', 'cashierName', 'customerName', 'items', 'subtotal', 'discount',
    'tax', 'total', 'paidAmount', 'changeAmount', 'paymentMethod', 'financeAccountId', 'notes',
    'orderType', 'tableNumber', 'discountPercent', 'totalCost', 'grossProfit',
    'status', 'refundedAmount', 'cancelledAt', 'cancelledBy', 'cancelReason', 'updatedAt', 'updatedBy', 'adjustmentLogs',
  ],
  financeAccounts: ['id', 'name', 'type', 'accountNumber', 'initialBalance'],
  financeTransactions: [
    'id', 'date', 'type', 'category', 'accountId', 'amount', 'description', 'reference', 'source', 'createdBy',
  ],
  budgets: ['id', 'category', 'monthlyLimit'],
  employees: [
    'id', 'nip', 'nik', 'name', 'birthPlace', 'birthDate', 'gender', 'address', 'religion',
    'maritalStatus', 'email', 'linkedUserId', 'phone', 'department', 'position', 'joinDate',
    'baseSalary', 'allowance', 'status', 'workStartTime', 'workEndTime',
  ],
  attendance: [
    'id', 'employeeId', 'date', 'checkIn', 'checkOut', 'status', 'notes',
    'checkInLat', 'checkInLng', 'checkInDistance', 'checkInPhoto',
    'checkOutLat', 'checkOutLng', 'checkOutDistance', 'checkOutPhoto',
  ],
  leaveRequests: [
    'id', 'employeeId', 'type', 'startDate', 'endDate', 'totalDays', 'reason', 'status',
    'requestedAt', 'requestedBy', 'reviewedBy', 'reviewedAt', 'reviewNote',
  ],
  attendanceCorrections: [
    'id', 'employeeId', 'date', 'originalCheckIn', 'originalCheckOut', 'originalStatus',
    'requestedCheckIn', 'requestedCheckOut', 'requestedStatus', 'reason', 'status',
    'requestedAt', 'requestedBy', 'reviewedBy', 'reviewedAt', 'reviewNote',
  ],
  shiftSchedules: ['id', 'employeeId', 'date', 'shift', 'notes', 'updatedBy', 'updatedAt'],
  shiftSwapRequests: [
    'id', 'requesterEmployeeId', 'requesterDate', 'requesterShift',
    'targetEmployeeId', 'targetDate', 'targetShift', 'reason', 'status',
    'requestedAt', 'requestedBy', 'reviewedBy', 'reviewedAt', 'reviewNote',
  ],
  payrolls: [
    'id', 'employeeId', 'period', 'baseSalary', 'allowance', 'bonus', 'deduction', 'netSalary', 'status',
    'paidDate', 'financeTxId',
  ],
  settings: ['key', 'value'],
};

const SHEET_NAMES = {
  users: 'Pengguna',
  products: 'Produk',
  posTransactions: 'Penjualan',
  financeAccounts: 'AkunKeuangan',
  financeTransactions: 'ArusKas',
  budgets: 'Anggaran',
  employees: 'Pegawai',
  attendance: 'Absensi',
  leaveRequests: 'PengajuanIzinCuti',
  attendanceCorrections: 'KoreksiAbsensi',
  shiftSchedules: 'JadwalShift',
  shiftSwapRequests: 'TukarShift',
  payrolls: 'Penggajian',
  settings: 'Pengaturan',
};

const NUMBER_FIELDS = [
  'buyPrice', 'sellPrice', 'stock', 'minStock', 'overheadCost', 'targetMargin', 'subtotal', 'discount',
  'discountPercent', 'tax', 'total', 'totalCost', 'grossProfit', 'paidAmount', 'changeAmount',
  'refundedAmount',
  'initialBalance', 'amount', 'monthlyLimit', 'baseSalary', 'allowance', 'bonus', 'deduction', 'netSalary',
  'checkInLat', 'checkInLng', 'checkInDistance', 'checkOutLat', 'checkOutLng', 'checkOutDistance', 'totalDays',
];
const OPTIONAL_NUMBER_FIELDS = [
  'checkInLat', 'checkInLng', 'checkInDistance', 'checkOutLat', 'checkOutLng', 'checkOutDistance',
];
const DECIMAL_FIELDS = ['checkInLat', 'checkInLng', 'checkOutLat', 'checkOutLng'];
const BOOL_FIELDS = ['active'];
const JSON_FIELDS = ['items', 'recipeIngredients', 'adjustmentLogs'];
const ROLES = ['owner', 'kasir', 'keuangan', 'hrd'];

const DEFAULT_SETTINGS = {
  businessName: 'Yulitiani Business Hub',
  businessAddress: '',
  businessPhone: '',
  taxRate: 0,
  rolePermissions: {
    owner: { pos: true, finance: true, hr: true, settings: true },
    kasir: { pos: true, finance: false, hr: false, settings: false },
    keuangan: { pos: false, finance: true, hr: false, settings: false },
    hrd: { pos: false, finance: false, hr: true, settings: false },
  },
  attendanceSettings: {
    officeName: 'HEEJOO X JEDA (Komplek Komodo Gym)',
    officeLat: -8.498213999471561,
    officeLng: 119.89356344324295,
    radiusMeters: 100,
    workStartTime: '08:00',
    workEndTime: '17:00',
    lateToleranceMinutes: 15,
    requireSelfie: true,
    requireRadius: true,
  },
};

// Modul yang boleh MEMBACA tiap koleksi
const READ_ACCESS = {
  users: ['settings'],
  products: ['pos', 'finance'],
  posTransactions: ['pos', 'finance', 'hr'],
  financeAccounts: ['pos', 'finance', 'hr'],
  financeTransactions: ['finance'],
  budgets: ['finance'],
  employees: ['hr'],
  attendance: ['hr'],
  leaveRequests: ['hr'],
  attendanceCorrections: ['hr'],
  shiftSchedules: ['hr'],
  shiftSwapRequests: ['hr'],
  payrolls: ['hr', 'finance'],
};

// Modul yang boleh MENULIS tiap koleksi (lewat aksi upsert/delete umum)
const WRITE_ACCESS = {
  users: 'settings',
  products: 'pos',
  financeAccounts: 'finance',
  financeTransactions: 'finance',
  budgets: 'finance',
  employees: 'hr',
};

// ====================== ENTRY POINTS ======================

function doGet() {
  return json_({ ok: true, app: 'Yulitiani Hub API', version: 1 });
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    // Logout: cabut sesi persistent di server (best-effort)
    if (body.action === 'logout') {
      if (body.token) {
        revokeSessionToken_(body.token);
      }
      return json_({ ok: true, result: { loggedOut: true } });
    }

    // Login dengan Username / Email + Password (belum punya token)
    if (body.action === 'loginPassword') {
      const lockLogin = LockService.getScriptLock();
      if (!lockLogin.tryLock(25000)) throw new Error('Server sedang sibuk, silakan coba lagi beberapa detik lagi.');
      try {
        resetRequestCache_();
        ensureSetup_();
        const loginRes = loginPassword_(body.payload || {});
        return json_({
          ok: true,
          result: { sessionToken: loginRes.sessionToken, expiresAt: loginRes.expiresAt },
          me: sanitizeUser_(loginRes.user),
          db: snapshot_(loginRes.user),
          meta: meta_(loginRes.user),
        });
      } finally {
        resetRequestCache_();
        lockLogin.releaseLock();
      }
    }

    const auth = authenticate_(body.token);

    const lock = LockService.getScriptLock();
    if (!lock.tryLock(25000)) throw new Error('Server sedang sibuk, silakan coba lagi beberapa detik lagi.');
    try {
      resetRequestCache_();
      ensureSetup_();
      const user = resolveUser_(auth.email, body.name, body.action === 'bootstrap');
      let result = handle_(body.action, body.payload || {}, user);
      let sessionExpiresAt = auth.expiresAt || null;

      // Saat login Google pertama kali (bootstrap dengan Google access_token),
      // terbitkan token sesi jangka panjang (30 hari) agar tidak perlu login ulang tiap 1 jam.
      if (body.action === 'bootstrap' && !auth.isSessionToken) {
        const persistent = createPersistentSession_(user.email);
        result = {
          sessionToken: persistent.sessionToken,
          expiresAt: persistent.expiresAt,
        };
        sessionExpiresAt = persistent.expiresAt;
      }

      const mayMutateUsers =
        body.action === 'upsert' || body.action === 'delete' || body.action === 'importAll';
      const me = mayMutateUsers ? resolveUser_(auth.email, null, false) : user;
      const responseMeta = meta_(me);
      if (sessionExpiresAt) {
        responseMeta.sessionExpiresAt = sessionExpiresAt;
      }

      // Untuk aksi yang mendukung delta ringan (mis. posCheckout dengan deltaOnly: true),
      // kembalikan delta perubahan saja tanpa membaca ulang seluruh 12+ sheet (snapshot_).
      const useDeltaOnly = Boolean(body.payload && body.payload.deltaOnly === true && _reqDelta_);
      const responsePayload = {
        ok: true,
        result: result === undefined ? null : result,
        me: sanitizeUser_(me),
        meta: responseMeta,
      };
      if (useDeltaOnly) {
        responsePayload.delta = _reqDelta_;
      } else {
        responsePayload.db = snapshot_(me);
      }
      return json_(responsePayload);
    } finally {
      resetRequestCache_();
      lock.releaseLock();
    }
  } catch (err) {
    return json_({ ok: false, code: (err && err.code) || 'ERROR', error: String((err && err.message) || err) });
  }
}

/** Jalankan SEKALI secara manual dari editor untuk membuat semua sheet. */
function setup() {
  PropertiesService.getScriptProperties().deleteProperty('setupDone_v1');
  ensureSetup_();
  Logger.log('Setup selesai. Spreadsheet: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl());
}

// ====================== ROUTER ======================

function handle_(action, p, user) {
  switch (action) {
    case 'bootstrap':
    case 'sync':
      return null;
    case 'upsert':
      return upsertGeneric_(p.collection, p.record, user);
    case 'delete':
      return deleteGeneric_(p.collection, p.id, user);
    case 'posCheckout':
      return posCheckout_(p, user);
    case 'posRefundOrCancel':
      return posRefundOrCancel_(p, user);
    case 'posEditTransaction':
      return posEditTransaction_(p, user);
    case 'uploadProductImage':
      return uploadProductImage_(p, user);
    case 'upsertAttendance':
      return upsertAttendance_(p.record, user);
    case 'createLeaveRequest':
      return createLeaveRequest_(p.record, user);
    case 'reviewLeaveRequest':
      return reviewLeaveRequest_(p, user);
    case 'deleteLeaveRequest':
      return deleteLeaveRequest_(p.id, user);
    case 'createAttendanceCorrection':
      return createAttendanceCorrection_(p.record, user);
    case 'reviewAttendanceCorrection':
      return reviewAttendanceCorrection_(p, user);
    case 'deleteAttendanceCorrection':
      return deleteAttendanceCorrection_(p.id, user);
    case 'upsertShiftSchedules':
      return upsertShiftSchedules_(p.records || [], user);
    case 'deleteShiftSchedule':
      return deleteShiftSchedule_(p.employeeId, p.date, user);
    case 'createShiftSwapRequest':
      return createShiftSwapRequest_(p.record, user);
    case 'reviewShiftSwapRequest':
      return reviewShiftSwapRequest_(p, user);
    case 'deleteShiftSwapRequest':
      return deleteShiftSwapRequest_(p.id, user);
    case 'generatePayroll':
      return generatePayroll_(p.period, user);
    case 'updatePayroll':
      return updatePayroll_(p, user);
    case 'payPayroll':
      return payPayroll_(p, user);
    case 'updateSettings':
      return updateSettings_(p.settings || {}, user);
    case 'importAll':
      return importAll_(p.db || {}, user);
    default:
      throw new Error('Aksi tidak dikenal: ' + action);
  }
}

// ====================== AUTH & RBAC ======================

function authError_(msg) {
  const e = new Error(msg);
  e.code = 'AUTH';
  return e;
}

function sha256_(text) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text || ''), Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

function sanitizeUser_(u) {
  if (!u) return null;
  const copy = Object.assign({}, u);
  delete copy.passwordHash;
  delete copy.password;
  return copy;
}

const SESSION_TTL_DAYS = 30;
const SESSION_TTL_MS = SESSION_TTL_DAYS * 24 * 60 * 60 * 1000; // 30 hari
const SESSION_SLIDING_REFRESH_MS = 12 * 60 * 60 * 1000; // Perbarui expiry di server tiap 12 jam aktivitas
const SESSION_CACHE_TTL_SEC = 21600; // 6 jam (batas maksimal CacheService sebagai L1 cache)
const SESSION_PROP_PREFIX = 'sess_v2_';

function sessionPropKey_(token) {
  return SESSION_PROP_PREFIX + sha256_(String(token)).slice(0, 40);
}

function cleanupExpiredSessions_() {
  try {
    const props = PropertiesService.getScriptProperties();
    const all = props.getProperties();
    const now = Date.now();
    const keys = Object.keys(all);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (k.indexOf(SESSION_PROP_PREFIX) !== 0) continue;
      try {
        const rec = JSON.parse(all[k]);
        if (!rec || !rec.expiresAt || now > rec.expiresAt) {
          props.deleteProperty(k);
        }
      } catch (e) {
        props.deleteProperty(k);
      }
    }
  } catch (e) {
    // Abaikan error cleanup agar tidak menghambat login
  }
}

function createPersistentSession_(email) {
  cleanupExpiredSessions_();
  const sessionToken =
    'ses_' +
    Utilities.getUuid().replace(/-/g, '') +
    Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  const record = {
    email: String(email).toLowerCase(),
    createdAt: now,
    lastUsedAt: now,
    expiresAt: expiresAt,
  };
  const serialized = JSON.stringify(record);
  const propKey = sessionPropKey_(sessionToken);

  PropertiesService.getScriptProperties().setProperty(propKey, serialized);
  CacheService.getScriptCache().put(propKey, serialized, SESSION_CACHE_TTL_SEC);

  return {
    sessionToken: sessionToken,
    expiresAt: expiresAt,
  };
}

function revokeSessionToken_(token) {
  if (!token || String(token).indexOf('ses_') !== 0) return;
  const propKey = sessionPropKey_(token);
  try {
    PropertiesService.getScriptProperties().deleteProperty(propKey);
  } catch (e) {
    // ignore
  }
  try {
    const cache = CacheService.getScriptCache();
    cache.remove(propKey);
    cache.remove('sess_' + token);
  } catch (e) {
    // ignore
  }
}

function revokeUserSessions_(email) {
  const target = String(email || '').trim().toLowerCase();
  if (!target) return;
  try {
    const props = PropertiesService.getScriptProperties();
    const cache = CacheService.getScriptCache();
    const all = props.getProperties();
    const now = Date.now();
    const keys = Object.keys(all);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (k.indexOf(SESSION_PROP_PREFIX) !== 0) continue;
      try {
        const rec = JSON.parse(all[k]);
        if (!rec || rec.email === target || (rec.expiresAt && now > rec.expiresAt)) {
          props.deleteProperty(k);
          cache.remove(k);
        }
      } catch (e) {
        props.deleteProperty(k);
        cache.remove(k);
      }
    }
  } catch (e) {
    // ignore
  }
}

function loginPassword_(p) {
  const identifier = String(p.identifier || '').trim().toLowerCase();
  const password = String(p.password || '');
  if (!identifier || !password) {
    throw authError_('Username/Email dan Password wajib diisi.');
  }

  const users = readAll_('users');
  const u = users.find(function (x) {
    return (
      String(x.email || '').trim().toLowerCase() === identifier ||
      (x.username && String(x.username).trim().toLowerCase() === identifier)
    );
  });

  if (!u) {
    throw authError_('Username atau email tidak ditemukan.');
  }
  if (!u.active) {
    throw authError_('Akun Anda sedang dinonaktifkan oleh Owner.');
  }
  if (!u.passwordHash) {
    throw authError_('Password belum diatur untuk akun ini. Silakan login dengan Google atau minta Owner mengatur password di menu Pengaturan.');
  }
  if (u.passwordHash !== sha256_(password)) {
    throw authError_('Password salah. Silakan coba lagi.');
  }

  u.lastLogin = new Date().toISOString();
  upsertRow_('users', u);

  const persistent = createPersistentSession_(u.email);

  return {
    user: u,
    sessionToken: persistent.sessionToken,
    expiresAt: persistent.expiresAt,
  };
}

function authenticate_(token) {
  if (!token) throw authError_('Token login tidak ditemukan. Silakan login ulang.');
  const cache = CacheService.getScriptCache();

  // Sesi persistent (dari login Password maupun login Google)
  if (String(token).indexOf('ses_') === 0) {
    const propKey = sessionPropKey_(token);
    let sessRaw = cache.get(propKey);
    let fromCache = Boolean(sessRaw);
    if (!sessRaw) {
      sessRaw = PropertiesService.getScriptProperties().getProperty(propKey);
    }
    // Kompatibilitas sementara untuk sesi lama di CacheService sebelum upgrade
    if (!sessRaw) {
      const legacyRaw = cache.get('sess_' + token);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw);
        return { email: legacy.email, isSessionToken: true };
      }
      throw authError_('Sesi login telah berakhir. Silakan login kembali.');
    }

    const sess = JSON.parse(sessRaw);
    const now = Date.now();
    if (sess.expiresAt && now > sess.expiresAt) {
      revokeSessionToken_(token);
      throw authError_('Sesi login telah berakhir karena tidak aktif selama 30 hari. Silakan login kembali.');
    }

    // Sliding expiration: perpanjang 30 hari sejak aktivitas terakhir (hemat tulis tiap 12 jam)
    if (!sess.lastUsedAt || now - sess.lastUsedAt >= SESSION_SLIDING_REFRESH_MS) {
      sess.lastUsedAt = now;
      sess.expiresAt = now + SESSION_TTL_MS;
      const updated = JSON.stringify(sess);
      PropertiesService.getScriptProperties().setProperty(propKey, updated);
      cache.put(propKey, updated, SESSION_CACHE_TTL_SEC);
    } else if (!fromCache) {
      const remainingSec = Math.max(
        60,
        Math.min(SESSION_CACHE_TTL_SEC, Math.floor((sess.expiresAt - now) / 1000))
      );
      cache.put(propKey, sessRaw, remainingSec);
    }

    return {
      email: sess.email,
      expiresAt: sess.expiresAt,
      isSessionToken: true,
    };
  }

  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token);
  const key = 'tok_' + Utilities.base64EncodeWebSafe(digest);
  const hit = cache.get(key);
  if (hit) return JSON.parse(hit);

  const res = UrlFetchApp.fetch(
    'https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(token),
    { muteHttpExceptions: true }
  );
  if (res.getResponseCode() !== 200) throw authError_('Sesi Google habis atau tidak valid. Silakan login ulang.');
  const info = JSON.parse(res.getContentText());

  const configured = GOOGLE_CLIENT_ID && GOOGLE_CLIENT_ID.indexOf('TEMPEL_') !== 0;
  if (configured && info.aud !== GOOGLE_CLIENT_ID && info.azp !== GOOGLE_CLIENT_ID) {
    throw authError_('Token bukan berasal dari aplikasi Yulitiani Hub (Client ID tidak cocok).');
  }
  if (!info.email || String(info.email_verified) !== 'true') {
    throw authError_('Email akun Google belum terverifikasi.');
  }
  const out = { email: String(info.email).toLowerCase(), isSessionToken: false };
  cache.put(key, JSON.stringify(out), 600);
  return out;
}

function resolveUser_(email, name, touchLogin) {
  const users = readAll_('users');
  let u = users.find(function (x) { return String(x.email).toLowerCase() === email; });
  const isOwner = email === OWNER_EMAIL.toLowerCase();

  if (isOwner) {
    const needsWrite = !u || u.role !== 'owner' || !u.active;
    if (!u) u = { id: newId_('usr'), name: name || 'Owner', email: email, role: 'owner', active: true, lastLogin: '' };
    u.role = 'owner';
    u.active = true;
    if (needsWrite) upsertRow_('users', u);
  }
  if (!u) {
    throw authError_(
      'Email ' + email + ' belum terdaftar. Minta Owner menambahkan email Anda di menu Pengaturan → Hak Akses & Pengguna.'
    );
  }
  if (!u.active) throw authError_('Akun Anda sedang dinonaktifkan oleh Owner.');

  if (touchLogin) {
    u.lastLogin = new Date().toISOString();
    if (name && (!u.name || u.name === 'Owner')) u.name = name;
    upsertRow_('users', u);
  }
  return u;
}

function perms_(user) {
  if (user.role === 'owner') return { pos: true, finance: true, hr: true, settings: true };
  const s = getSettings_();
  return (s.rolePermissions && s.rolePermissions[user.role]) || {};
}

function requirePerm_(user, mod) {
  if (!perms_(user)[mod]) throw new Error('Anda tidak memiliki hak akses untuk modul ini.');
}

function findEmployeeForUser_(user) {
  if (!user) return null;
  const email = String(user.email || '').trim().toLowerCase();
  const username = String(user.username || '').trim().toLowerCase();
  if (!email && !username) return null;
  const all = readAll_('employees');
  return (
    all.find(function (e) {
      const linked = String(e.linkedUserId || '').trim().toLowerCase();
      const empEmail = String(e.email || '').trim().toLowerCase();
      return (
        (email && (linked === email || empEmail === email)) ||
        (username && (linked === username || empEmail === username))
      );
    }) || null
  );
}

function requireHrOrSelf_(user, employeeId) {
  if (perms_(user).hr) return;
  const myEmp = findEmployeeForUser_(user);
  if (myEmp && String(myEmp.id) === String(employeeId)) return;
  throw new Error('Anda hanya dapat mengelola data absensi/pengajuan milik Anda sendiri.');
}

function snapshot_(user) {
  const p = perms_(user);
  const out = {};
  Object.keys(READ_ACCESS).forEach(function (coll) {
    const allowed = READ_ACCESS[coll].some(function (m) { return p[m]; });
    const rows = allowed ? readAll_(coll) : [];
    out[coll] = coll === 'users' ? rows.map(sanitizeUser_) : rows;
  });

  // Direktori pengguna minimal (tanpa passwordHash) agar relasi Pegawai <-> Kasir tetap berfungsi di HRD & Laporan Shift Kasir
  if (!p.settings) {
    if (p.hr) {
      out.users = readAll_('users').map(function (u) {
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          username: u.username || '',
          role: u.role,
          active: u.active,
        };
      });
    } else if (p.pos) {
      out.users = [sanitizeUser_(user)];
    }
  }

  // Self-service: pengguna non-HRD tetap menerima data pegawai & absensi/izin miliknya sendiri (tanpa data gaji/NIK/alamat pegawai lain)
  if (!p.hr) {
    const myEmp = findEmployeeForUser_(user);
    if (myEmp) {
      const allEmps = readAll_('employees');
      out.employees = allEmps
        .filter(function (e) { return e.status !== 'Nonaktif' || String(e.id) === String(myEmp.id); })
        .map(function (e) {
          if (String(e.id) === String(myEmp.id)) {
            return Object.assign({}, e, { baseSalary: 0, allowance: 0 });
          }
          // Profil minimal rekan kerja untuk pilihan tukar shift (tanpa data pribadi/gaji)
          return {
            id: e.id,
            nip: e.nip,
            name: e.name,
            email: '',
            phone: '',
            department: e.department,
            position: e.position,
            joinDate: '',
            baseSalary: 0,
            allowance: 0,
            status: e.status,
          };
        });
      out.attendance = readAll_('attendance').filter(function (a) {
        return String(a.employeeId) === String(myEmp.id);
      });
      out.leaveRequests = readAll_('leaveRequests').filter(function (r) {
        return String(r.employeeId) === String(myEmp.id);
      });
      out.attendanceCorrections = readAll_('attendanceCorrections').filter(function (c) {
        return String(c.employeeId) === String(myEmp.id);
      });
      out.shiftSchedules = readAll_('shiftSchedules');
      out.shiftSwapRequests = readAll_('shiftSwapRequests').filter(function (sw) {
        return (
          String(sw.requesterEmployeeId) === String(myEmp.id) ||
          String(sw.targetEmployeeId) === String(myEmp.id)
        );
      });
    }
  }

  out.settings = publicSettings_();
  return out;
}

function meta_(user) {
  return perms_(user).settings ? { spreadsheetUrl: SpreadsheetApp.getActiveSpreadsheet().getUrl() } : {};
}

// ====================== ACTIONS ======================

function upsertGeneric_(coll, record, user) {
  const mod = WRITE_ACCESS[coll];
  if (!mod) throw new Error('Koleksi tidak dapat diubah langsung: ' + coll);
  requirePerm_(user, mod);
  if (!record) throw new Error('Data kosong.');

  const existing = record.id ? findById_(coll, record.id) : null;
  const rec = Object.assign({}, existing || {}, record);
  if (!rec.id) rec.id = newId_(coll.slice(0, 3));

  if (coll === 'financeTransactions') {
    if (existing && existing.source && existing.source !== 'manual') {
      throw new Error('Transaksi otomatis dari Kasir/HRD tidak dapat diubah manual.');
    }
    if (rec.type !== 'income' && rec.type !== 'expense') {
      throw new Error('Jenis transaksi keuangan tidak valid.');
    }
    if (!(Number(rec.amount) > 0)) {
      throw new Error('Nominal transaksi harus lebih dari 0.');
    }
    rec.source = 'manual';
    rec.createdBy = rec.createdBy || user.name;
  }
  if (coll === 'financeAccounts') {
    rec.name = String(rec.name || '').trim();
    if (!rec.name) throw new Error('Nama akun kas/bank wajib diisi.');
  }
  if (coll === 'budgets') {
    rec.category = String(rec.category || '').trim();
    if (!rec.category) throw new Error('Kategori anggaran wajib diisi.');
    if (!(Number(rec.monthlyLimit) > 0)) throw new Error('Batas anggaran bulanan harus lebih dari 0.');
    if (!existing) {
      const dupBdg = readAll_('budgets').find(function (b) {
        return String(b.category || '').trim().toLowerCase() === rec.category.toLowerCase();
      });
      if (dupBdg) rec.id = dupBdg.id;
    }
  }
  if (coll === 'users') {
    const ownerEmail = OWNER_EMAIL.toLowerCase();
    const isExistingPrimaryOwner = existing && String(existing.email || '').trim().toLowerCase() === ownerEmail;
    rec.email = isExistingPrimaryOwner ? ownerEmail : String(rec.email || '').trim().toLowerCase();
    rec.username = String(rec.username || '').trim().toLowerCase();
    if (!rec.email) throw new Error('Email pengguna wajib diisi.');
    if (ROLES.indexOf(rec.role) < 0) rec.role = 'kasir';
    if (rec.email === ownerEmail || isExistingPrimaryOwner) {
      rec.role = 'owner';
      rec.active = true;
    }
    const allUsers = readAll_('users');
    const dup = allUsers.find(function (u) { return u.email === rec.email && u.id !== rec.id; });
    if (dup) throw new Error('Email ' + rec.email + ' sudah terdaftar.');
    if (rec.username) {
      const dupUser = allUsers.find(function (u) {
        return u.username && String(u.username).toLowerCase() === rec.username && u.id !== rec.id;
      });
      if (dupUser) throw new Error('Username "' + rec.username + '" sudah dipakai pengguna lain.');
    }
    let passwordChanged = false;
    if (record.password && String(record.password).trim() !== '') {
      if (String(record.password).trim().length < 4) {
        throw new Error('Password minimal 4 karakter.');
      }
      const nextHash = sha256_(String(record.password));
      passwordChanged = Boolean(existing && existing.passwordHash && existing.passwordHash !== nextHash);
      rec.passwordHash = nextHash;
    } else if (existing && existing.passwordHash) {
      rec.passwordHash = existing.passwordHash;
    }
    delete rec.password;
    upsertRow_(coll, rec);
    const oldEmail = existing ? String(existing.email || '').trim().toLowerCase() : '';
    const emailChanged = Boolean(oldEmail && oldEmail !== rec.email);
    if (passwordChanged || rec.active === false || emailChanged) {
      revokeUserSessions_(rec.email);
      if (oldEmail && oldEmail !== rec.email) revokeUserSessions_(oldEmail);
    }
    return sanitizeUser_(rec);
  }
  upsertRow_(coll, rec);
  return rec;
}

function deleteGeneric_(coll, id, user) {
  const mod = WRITE_ACCESS[coll];
  if (!mod) throw new Error('Koleksi tidak dapat dihapus langsung: ' + coll);
  requirePerm_(user, mod);
  const existing = findById_(coll, id);
  if (!existing) return null;
  if (coll === 'financeTransactions' && existing.source !== 'manual') {
    throw new Error('Transaksi otomatis dari Kasir/HRD tidak dapat dihapus.');
  }
  if (coll === 'users' && String(existing.email).toLowerCase() === OWNER_EMAIL.toLowerCase()) {
    throw new Error('Akun Owner utama tidak dapat dihapus.');
  }
  if (coll === 'users' && String(existing.email).toLowerCase() === String(user.email || '').toLowerCase()) {
    throw new Error('Anda tidak dapat menghapus akun Anda sendiri.');
  }
  deleteRow_(coll, id);
  if (coll === 'users' && existing.email) {
    revokeUserSessions_(existing.email);
  }
  return id;
}

function posCheckout_(p, user) {
  requirePerm_(user, 'pos');
  const items = p.items || [];
  if (!items.length) throw new Error('Keranjang belanja kosong.');

  // Baca sheet produk sekali sambil mencatat nomor baris untuk update stok cepat
  const prodSheet = sheet_('products');
  const prodCols = SCHEMA.products;
  const prodLast = prodSheet.getLastRow();
  const idIdx = prodCols.indexOf('id');
  const nameIdx = prodCols.indexOf('name');
  const stockIdx = prodCols.indexOf('stock');
  const byId = {};
  if (prodLast >= 2) {
    const prodValues = prodSheet.getRange(2, 1, prodLast - 1, prodCols.length).getValues();
    for (let r = 0; r < prodValues.length; r++) {
      const rowId = String(prodValues[r][idIdx] || '');
      if (!rowId) continue;
      byId[rowId] = {
        rowNum: r + 2,
        id: rowId,
        name: String(prodValues[r][nameIdx] || ''),
        stock: Number(prodValues[r][stockIdx]) || 0,
      };
    }
  }

  // Akumulasi qty per productId (aman jika ada item dengan productId sama di keranjang)
  const qtyByProductId = {};
  const orderedProductIds = [];
  items.forEach(function (i) {
    const pid = String(i.productId || '');
    const qty = Number(i.qty) || 0;
    const prod = byId[pid];
    if (!prod) throw new Error('Produk tidak ditemukan: ' + i.name);
    if (qtyByProductId[pid] === undefined) {
      qtyByProductId[pid] = 0;
      orderedProductIds.push(pid);
    }
    qtyByProductId[pid] += qty;
  });

  orderedProductIds.forEach(function (pid) {
    const prod = byId[pid];
    if (prod.stock < qtyByProductId[pid]) {
      throw new Error('Stok ' + prod.name + ' tidak cukup (sisa ' + prod.stock + '). Muat ulang data lalu coba lagi.');
    }
  });

  const now = new Date();
  const year = now.getFullYear();
  const seqKey = 'invoiceSeq_' + year;
  const seq = (Number(getSettings_()[seqKey]) || 0) + 1;
  setSetting_(seqKey, seq);
  const invoiceNo = 'INV-' + year + '-' + ('0000' + seq).slice(-4);

  // Update langsung sel kolom stock pada baris produk yang dibeli (tanpa scan ulang seluruh tabel)
  const updatedProducts = [];
  const stockCol = stockIdx + 1;
  orderedProductIds.forEach(function (pid) {
    const prod = byId[pid];
    const newStock = prod.stock - qtyByProductId[pid];
    prod.stock = newStock;
    prodSheet.getRange(prod.rowNum, stockCol).setValue(newStock);
    updatedProducts.push({ id: prod.id, stock: newStock });
  });

  let accId = p.financeAccountId || '';
  if (!accId) {
    const accounts = readAll_('financeAccounts');
    const pick = function (t) { const a = accounts.find(function (x) { return x.type === t; }); return a ? a.id : ''; };
    accId =
      (p.paymentMethod === 'Tunai'
        ? pick('cash')
        : ['QRIS', 'Grab', 'Gojek', 'E-Wallet'].indexOf(p.paymentMethod) >= 0
        ? pick('ewallet')
        : pick('bank')) ||
      (accounts[0] ? accounts[0].id : '');
  }

  const tx = {
    id: newId_('pos'),
    invoiceNo: invoiceNo,
    date: now.toISOString(),
    cashierName: user.name,
    customerName: p.customerName || 'Pelanggan Umum',
    orderType: p.orderType || 'Dine In',
    tableNumber: p.tableNumber || '-',
    items: items,
    subtotal: Number(p.subtotal) || 0,
    discount: Number(p.discount) || 0,
    discountPercent: Number(p.discountPercent) || 0,
    tax: Number(p.tax) || 0,
    total: Number(p.total) || 0,
    totalCost: Number(p.totalCost) || 0,
    grossProfit: Number(p.grossProfit) || 0,
    paidAmount: Number(p.paidAmount) || 0,
    changeAmount: Number(p.changeAmount) || 0,
    paymentMethod: p.paymentMethod || 'Tunai',
    financeAccountId: accId,
    notes: p.notes || '',
    status: 'completed',
    refundedAmount: 0,
    adjustmentLogs: [],
  };
  appendRow_('posTransactions', tx);

  const financeEntry = {
    id: newId_('fin'),
    date: p.localDate || todayStr_(),
    type: 'income',
    category: 'Penjualan POS',
    accountId: accId,
    amount: tx.total,
    description: 'Penjualan Kasir ' + invoiceNo + ' (' + tx.customerName + ')',
    reference: invoiceNo,
    source: 'pos',
    createdBy: user.name,
  };
  appendRow_('financeTransactions', financeEntry);

  _reqDelta_ = {
    posTransaction: tx,
    financeTransaction: financeEntry,
    updatedProducts: updatedProducts,
  };
  return tx;
}

function requireOwnerOrCashier_(user) {
  requirePerm_(user, 'pos');
  if (user.role !== 'owner' && user.role !== 'kasir') {
    throw new Error('Hanya Owner atau Kasir yang dapat mengubah/membatalkan transaksi.');
  }
}

function resolvePosAccountId_(paymentMethod, financeAccountId) {
  const accounts = readAll_('financeAccounts');
  const pick = function (t) {
    const a = accounts.find(function (x) { return x.type === t; });
    return a ? a.id : '';
  };
  return (
    financeAccountId ||
    (paymentMethod === 'Tunai'
      ? pick('cash')
      : ['QRIS', 'Grab', 'Gojek', 'E-Wallet'].indexOf(paymentMethod) >= 0
      ? pick('ewallet')
      : pick('bank')) ||
    (accounts[0] ? accounts[0].id : '')
  );
}

function posRefundOrCancel_(p, user) {
  requireOwnerOrCashier_(user);
  const reason = String((p && p.reason) || '').trim();
  if (!reason) throw new Error('Alasan pembatalan/refund wajib diisi.');

  const allTx = readAll_('posTransactions');
  const tx = allTx.find(function (x) { return x.id === p.transactionId; });
  if (!tx) throw new Error('Transaksi tidak ditemukan.');
  if (tx.status === 'cancelled' || tx.status === 'refunded') {
    throw new Error('Transaksi ini sudah dibatalkan/direfund penuh.');
  }

  const nowIso = new Date().toISOString();
  const mode = p.mode || 'refund';
  const restock = p.restock !== false;
  const products = readAll_('products');
  const prodById = {};
  products.forEach(function (x) { prodById[x.id] = x; });

  const oldItems = Array.isArray(tx.items) ? tx.items : [];
  const logs = Array.isArray(tx.adjustmentLogs) ? tx.adjustmentLogs.slice() : [];
  const localDate = p.localDate || todayStr_();

  // Tentukan apakah penuh atau sebagian
  let isFull = mode === 'cancel' || mode === 'refund';
  let refundMap = {};
  if (!isFull) {
    const reqItems = Array.isArray(p.refundItems) ? p.refundItems : [];
    reqItems.forEach(function (r) {
      const q = Math.max(0, Math.floor(Number(r.qty) || 0));
      if (q > 0) refundMap[r.productId] = (refundMap[r.productId] || 0) + q;
    });
    const hasAny = Object.keys(refundMap).length > 0;
    if (!hasAny) throw new Error('Pilih minimal 1 item untuk dibatalkan/direfund.');

    let allRemoved = true;
    oldItems.forEach(function (it) {
      const rq = Math.min(Number(it.qty) || 0, refundMap[it.productId] || 0);
      if ((Number(it.qty) || 0) - rq > 0) allRemoved = false;
    });
    if (allRemoved) isFull = true;
  }

  if (isFull) {
    const finalStatus = mode === 'cancel' ? 'cancelled' : 'refunded';
    const refundAmount = Number(tx.total) || 0;
    if (restock) {
      oldItems.forEach(function (it) {
        const prod = prodById[it.productId];
        if (prod) {
          prod.stock = Number(prod.stock || 0) + Number(it.qty || 0);
          upsertRow_('products', prod);
        }
      });
    }

    logs.push({
      at: nowIso,
      by: user.name,
      role: user.role,
      action: mode === 'cancel' ? 'cancel' : 'refund',
      reason: reason,
      summary: (mode === 'cancel' ? 'Cancel penuh' : 'Refund penuh') + ' seluruh item (' + oldItems.length + ' menu)',
      amountDelta: -refundAmount,
      restocked: restock,
    });

    tx.status = finalStatus;
    tx.refundedAmount = (Number(tx.refundedAmount) || 0) + refundAmount;
    tx.cancelledAt = nowIso;
    tx.cancelledBy = user.name;
    tx.cancelReason = reason;
    tx.updatedAt = nowIso;
    tx.updatedBy = user.name;
    tx.adjustmentLogs = logs;
    upsertRow_('posTransactions', tx);

    if (refundAmount > 0) {
      upsertRow_('financeTransactions', {
        id: newId_('fin'),
        date: localDate,
        type: 'expense',
        category: mode === 'cancel' ? 'Batal Order POS' : 'Refund Penjualan POS',
        accountId: tx.financeAccountId || resolvePosAccountId_(tx.paymentMethod, ''),
        amount: refundAmount,
        description: (mode === 'cancel' ? 'Batal Order ' : 'Refund ') + tx.invoiceNo + ' — ' + reason,
        reference: tx.invoiceNo,
        source: 'pos',
        createdBy: user.name,
      });
    }
    return tx;
  }

  // Partial refund per item
  const remainingItems = [];
  const refundedSummaryParts = [];
  oldItems.forEach(function (it) {
    const origQty = Number(it.qty) || 0;
    const rq = Math.min(origQty, refundMap[it.productId] || 0);
    if (rq > 0) {
      refundedSummaryParts.push(rq + 'x ' + it.name);
      if (restock) {
        const prod = prodById[it.productId];
        if (prod) {
          prod.stock = Number(prod.stock || 0) + rq;
          upsertRow_('products', prod);
        }
      }
    }
    const remQty = origQty - rq;
    if (remQty > 0) {
      remainingItems.push({
        productId: it.productId,
        sku: it.sku,
        name: it.name,
        brand: it.brand,
        price: Number(it.price) || 0,
        buyPrice: Number(it.buyPrice) || 0,
        qty: remQty,
        subtotal: (Number(it.price) || 0) * remQty,
        note: it.note || '',
      });
    }
  });

  const oldTotal = Number(tx.total) || 0;
  const oldSubtotal = Number(tx.subtotal) || 0;
  const oldTaxable = Math.max(0, oldSubtotal - (Number(tx.discount) || 0));
  const effTaxRate = oldTaxable > 0 && Number(tx.tax) > 0 ? Number(tx.tax) / oldTaxable : 0;

  const newSubtotal = remainingItems.reduce(function (s, i) { return s + i.subtotal; }, 0);
  const discPct = Number(tx.discountPercent) || 0;
  const newDiscount = discPct > 0
    ? Math.round((newSubtotal * discPct) / 100)
    : Math.min(Number(tx.discount) || 0, newSubtotal);
  const newTax = effTaxRate > 0 ? Math.round((newSubtotal - newDiscount) * effTaxRate) : 0;
  const newTotal = Math.max(0, newSubtotal - newDiscount + newTax);
  const newTotalCost = remainingItems.reduce(function (s, i) { return s + (Number(i.buyPrice) || 0) * i.qty; }, 0);
  const newGrossProfit = newTotal - newTotalCost;
  const refundDelta = Math.max(0, oldTotal - newTotal);

  logs.push({
    at: nowIso,
    by: user.name,
    role: user.role,
    action: 'partial_refund',
    reason: reason,
    summary: 'Cancel/refund sebagian: ' + refundedSummaryParts.join(', '),
    amountDelta: -refundDelta,
    restocked: restock,
  });

  tx.items = remainingItems;
  tx.subtotal = newSubtotal;
  tx.discount = newDiscount;
  tx.tax = newTax;
  tx.total = newTotal;
  tx.totalCost = newTotalCost;
  tx.grossProfit = newGrossProfit;
  tx.paidAmount = Math.max(newTotal, (Number(tx.paidAmount) || 0) - refundDelta);
  tx.changeAmount = Math.max(0, tx.paidAmount - newTotal);
  tx.status = 'partial_refund';
  tx.refundedAmount = (Number(tx.refundedAmount) || 0) + refundDelta;
  tx.updatedAt = nowIso;
  tx.updatedBy = user.name;
  tx.adjustmentLogs = logs;
  upsertRow_('posTransactions', tx);

  if (refundDelta > 0) {
    upsertRow_('financeTransactions', {
      id: newId_('fin'),
      date: localDate,
      type: 'expense',
      category: 'Refund Sebagian POS',
      accountId: tx.financeAccountId || resolvePosAccountId_(tx.paymentMethod, ''),
      amount: refundDelta,
      description: 'Refund sebagian ' + tx.invoiceNo + ' (' + refundedSummaryParts.join(', ') + ') — ' + reason,
      reference: tx.invoiceNo,
      source: 'pos',
      createdBy: user.name,
    });
  }
  return tx;
}

function posEditTransaction_(p, user) {
  requireOwnerOrCashier_(user);
  const reason = String((p && p.reason) || '').trim();
  if (!reason) throw new Error('Alasan edit transaksi wajib diisi.');

  const allTx = readAll_('posTransactions');
  const tx = allTx.find(function (x) { return x.id === p.transactionId; });
  if (!tx) throw new Error('Transaksi tidak ditemukan.');
  if (tx.status === 'cancelled' || tx.status === 'refunded') {
    throw new Error('Transaksi yang sudah dibatalkan/direfund penuh tidak dapat diedit.');
  }

  const newItemsRaw = Array.isArray(p.items) ? p.items : [];
  const newItems = newItemsRaw
    .filter(function (i) { return Number(i.qty) > 0; })
    .map(function (i) {
      const qty = Math.floor(Number(i.qty));
      const price = Number(i.price) || 0;
      return {
        productId: i.productId,
        sku: i.sku || '',
        name: i.name || '',
        brand: i.brand,
        price: price,
        buyPrice: Number(i.buyPrice) || 0,
        qty: qty,
        subtotal: price * qty,
        note: i.note || '',
      };
    });
  if (!newItems.length) {
    throw new Error('Minimal harus ada 1 item. Gunakan fitur Cancel/Refund Penuh untuk membatalkan semua item.');
  }

  const adjustStock = p.adjustStock !== false;
  const oldItems = Array.isArray(tx.items) ? tx.items : [];
  if (adjustStock) {
    const products = readAll_('products');
    const prodById = {};
    products.forEach(function (x) { prodById[x.id] = x; });

    const oldQtyMap = {};
    oldItems.forEach(function (it) { oldQtyMap[it.productId] = (oldQtyMap[it.productId] || 0) + Number(it.qty || 0); });
    const newQtyMap = {};
    newItems.forEach(function (it) { newQtyMap[it.productId] = (newQtyMap[it.productId] || 0) + Number(it.qty || 0); });

    const touchedIds = {};
    Object.keys(oldQtyMap).forEach(function (k) { touchedIds[k] = true; });
    Object.keys(newQtyMap).forEach(function (k) { touchedIds[k] = true; });

    // Validasi stok terlebih dahulu jika ada penambahan qty
    Object.keys(touchedIds).forEach(function (pid) {
      const delta = (newQtyMap[pid] || 0) - (oldQtyMap[pid] || 0);
      if (delta > 0) {
        const prod = prodById[pid];
        if (prod && Number(prod.stock || 0) < delta) {
          throw new Error('Stok ' + prod.name + ' tidak cukup untuk menambah ' + delta + ' qty (sisa ' + prod.stock + ').');
        }
      }
    });

    // Terapkan perubahan stok
    Object.keys(touchedIds).forEach(function (pid) {
      const delta = (newQtyMap[pid] || 0) - (oldQtyMap[pid] || 0);
      if (delta !== 0 && prodById[pid]) {
        prodById[pid].stock = Math.max(0, Number(prodById[pid].stock || 0) - delta);
        upsertRow_('products', prodById[pid]);
      }
    });
  }

  const nowIso = new Date().toISOString();
  const oldTotal = Number(tx.total) || 0;
  const oldMethod = tx.paymentMethod || 'Tunai';
  const newMethod = p.paymentMethod || oldMethod;
  const newAccId = resolvePosAccountId_(newMethod, p.financeAccountId || (newMethod === oldMethod ? tx.financeAccountId : ''));

  const oldSubtotal = Number(tx.subtotal) || 0;
  const oldTaxable = Math.max(0, oldSubtotal - (Number(tx.discount) || 0));
  const effTaxRate = oldTaxable > 0 && Number(tx.tax) > 0 ? Number(tx.tax) / oldTaxable : 0;

  const newSubtotal = newItems.reduce(function (s, i) { return s + i.subtotal; }, 0);
  const discPct = p.discountPercent !== undefined ? Number(p.discountPercent) || 0 : Number(tx.discountPercent) || 0;
  const newDiscount =
    p.discount !== undefined
      ? Math.min(Number(p.discount) || 0, newSubtotal)
      : discPct > 0
      ? Math.round((newSubtotal * discPct) / 100)
      : Math.min(Number(tx.discount) || 0, newSubtotal);
  const newTax = effTaxRate > 0 ? Math.round((newSubtotal - newDiscount) * effTaxRate) : 0;
  const newTotal = Math.max(0, newSubtotal - newDiscount + newTax);
  const newTotalCost = newItems.reduce(function (s, i) { return s + (Number(i.buyPrice) || 0) * i.qty; }, 0);
  const newGrossProfit = newTotal - newTotalCost;
  const amountDelta = newTotal - oldTotal;

  const summaryParts = [];
  if (newMethod !== oldMethod) summaryParts.push('Metode: ' + oldMethod + ' → ' + newMethod);
  if (amountDelta !== 0) summaryParts.push('Total berubah (' + (amountDelta > 0 ? '+' : '') + amountDelta + ')');
  if (!summaryParts.length) summaryParts.push('Item/catatan diperbarui');

  const logs = Array.isArray(tx.adjustmentLogs) ? tx.adjustmentLogs.slice() : [];
  logs.push({
    at: nowIso,
    by: user.name,
    role: user.role,
    action: 'edit',
    reason: reason,
    summary: summaryParts.join(' • '),
    amountDelta: amountDelta,
    restocked: adjustStock,
  });

  tx.items = newItems;
  tx.subtotal = newSubtotal;
  tx.discount = newDiscount;
  tx.discountPercent = discPct;
  tx.tax = newTax;
  tx.total = newTotal;
  tx.totalCost = newTotalCost;
  tx.grossProfit = newGrossProfit;
  tx.paymentMethod = newMethod;
  tx.financeAccountId = newAccId;
  if (p.notes !== undefined) tx.notes = p.notes;
  tx.paidAmount = newMethod === 'Tunai' ? Math.max(newTotal, Number(tx.paidAmount) || newTotal) : newTotal;
  tx.changeAmount = Math.max(0, tx.paidAmount - newTotal);
  tx.updatedAt = nowIso;
  tx.updatedBy = user.name;
  tx.adjustmentLogs = logs;
  upsertRow_('posTransactions', tx);

  // Sinkronkan entri pemasukan POS & contra-entry partial refund di Keuangan
  const finList = readAll_('financeTransactions');
  const incomeFin = finList.find(function (f) {
    return f.source === 'pos' && f.reference === tx.invoiceNo && f.type === 'income';
  });
  if (incomeFin) {
    incomeFin.accountId = newAccId;
    incomeFin.amount = Math.max(0, Number(incomeFin.amount || 0) + amountDelta);
    incomeFin.description = 'Penjualan Kasir ' + tx.invoiceNo + ' (' + (tx.customerName || 'Umum') + ') [Diedit]';
    upsertRow_('financeTransactions', incomeFin);
  }
  // Jika sebelumnya pernah ada partial refund, pindahkan akun expense refund agar saldo kedua akun tetap seimbang
  finList.forEach(function (f) {
    if (f.source === 'pos' && f.reference === tx.invoiceNo && f.type === 'expense' && f.accountId !== newAccId) {
      f.accountId = newAccId;
      upsertRow_('financeTransactions', f);
    }
  });

  return tx;
}

function getOrCreateProductPhotoFolder_() {
  const folderName = 'TIA Business Hub - Foto Produk';
  const folders = DriveApp.getFoldersByName(folderName);
  if (folders.hasNext()) {
    return folders.next();
  }
  return DriveApp.createFolder(folderName);
}

function uploadProductImage_(p, user) {
  requirePerm_(user, 'pos');
  if (!p || !p.base64) {
    throw new Error('Data file gambar kosong.');
  }
  const mimeType = String(p.mimeType || 'image/jpeg');
  const rawName = String(p.fileName || ('produk-' + Date.now() + '.jpg'))
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 80);
  const bytes = Utilities.base64Decode(String(p.base64));
  const blob = Utilities.newBlob(bytes, mimeType, rawName);
  const folder = getOrCreateProductPhotoFolder_();
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  const fileId = file.getId();
  return {
    fileId: fileId,
    imageUrl: 'https://lh3.googleusercontent.com/d/' + fileId,
  };
}

function upsertAttendance_(record, user) {
  if (!record || !record.employeeId || !record.date) throw new Error('Data absensi tidak lengkap.');
  requireHrOrSelf_(user, record.employeeId);
  const existing = readAll_('attendance').find(function (a) {
    return a.employeeId === record.employeeId && a.date === record.date;
  });
  const rec = Object.assign({}, existing || {}, record);
  // Jika memulai Shift Tambahan (checkOut dikosongkan eksplisit), bersihkan data Clock Out Shift 1
  if (record.checkOut === '') {
    rec.checkOutPhoto = '';
    rec.checkOutLat = '';
    rec.checkOutLng = '';
    rec.checkOutDistance = '';
  }
  rec.id = existing ? existing.id : newId_('att');
  upsertRow_('attendance', rec);
  return rec;
}

function enumerateDates_(startStr, endStr) {
  const out = [];
  const start = new Date(startStr + 'T00:00:00Z');
  const end = new Date(endStr + 'T00:00:00Z');
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) return out;
  const cur = new Date(start.getTime());
  let guard = 0;
  while (cur <= end && guard < 90) {
    out.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
    guard++;
  }
  return out;
}

function createLeaveRequest_(record, user) {
  if (!record || !record.employeeId || !record.startDate || !record.endDate || !record.type) {
    throw new Error('Data pengajuan izin/cuti tidak lengkap.');
  }
  requireHrOrSelf_(user, record.employeeId);
  const dates = enumerateDates_(record.startDate, record.endDate);
  if (!dates.length) throw new Error('Rentang tanggal tidak valid.');
  const rec = {
    id: newId_('lvr'),
    employeeId: record.employeeId,
    type: record.type,
    startDate: record.startDate,
    endDate: record.endDate,
    totalDays: dates.length,
    reason: String(record.reason || '').trim(),
    status: 'Menunggu',
    requestedAt: new Date().toISOString(),
    requestedBy: record.requestedBy || user.name,
    reviewedBy: '',
    reviewedAt: '',
    reviewNote: '',
  };
  upsertRow_('leaveRequests', rec);
  return rec;
}

function reviewLeaveRequest_(p, user) {
  if (user.role !== 'owner') {
    throw new Error('Hanya Owner yang dapat menyetujui atau menolak pengajuan izin/cuti.');
  }
  const rec = findById_('leaveRequests', p.id);
  if (!rec) throw new Error('Pengajuan izin/cuti tidak ditemukan.');
  if (p.status !== 'Disetujui' && p.status !== 'Ditolak') {
    throw new Error('Status persetujuan tidak valid.');
  }
  rec.status = p.status;
  rec.reviewedBy = user.name;
  rec.reviewedAt = new Date().toISOString();
  rec.reviewNote = String(p.reviewNote || '').trim();
  upsertRow_('leaveRequests', rec);

  if (p.status === 'Disetujui') {
    const attStatus = rec.type === 'Sakit' ? 'Sakit' : rec.type === 'Izin' ? 'Izin' : 'Cuti';
    const dates = enumerateDates_(rec.startDate, rec.endDate);
    const allAtt = readAll_('attendance');
    dates.forEach(function (d) {
      const existing = allAtt.find(function (a) {
        return a.employeeId === rec.employeeId && a.date === d;
      });
      const attRec = Object.assign({}, existing || {}, {
        id: existing ? existing.id : newId_('att'),
        employeeId: rec.employeeId,
        date: d,
        checkIn: '',
        checkOut: '',
        checkInLat: '',
        checkInLng: '',
        checkInDistance: '',
        checkInPhoto: '',
        checkOutLat: '',
        checkOutLng: '',
        checkOutDistance: '',
        checkOutPhoto: '',
        status: attStatus,
        notes: '[' + rec.type + ' Disetujui Owner] ' + (rec.reason || ''),
      });
      upsertRow_('attendance', attRec);
    });
  }
  return rec;
}

function deleteLeaveRequest_(id, user) {
  const rec = findById_('leaveRequests', id);
  if (!rec) return null;
  requireHrOrSelf_(user, rec.employeeId);
  if (rec.status !== 'Menunggu' && user.role !== 'owner') {
    throw new Error('Pengajuan yang sudah diproses hanya dapat dihapus oleh Owner.');
  }
  deleteRow_('leaveRequests', id);
  return id;
}

function createAttendanceCorrection_(record, user) {
  if (!record || !record.employeeId || !record.date || !record.requestedStatus) {
    throw new Error('Data pengajuan koreksi absen tidak lengkap.');
  }
  requireHrOrSelf_(user, record.employeeId);
  const existing = readAll_('attendance').find(function (a) {
    return a.employeeId === record.employeeId && a.date === record.date;
  });
  const rec = {
    id: newId_('cor'),
    employeeId: record.employeeId,
    date: record.date,
    originalCheckIn: existing ? (existing.checkIn || '') : (record.originalCheckIn || ''),
    originalCheckOut: existing ? (existing.checkOut || '') : (record.originalCheckOut || ''),
    originalStatus: existing ? (existing.status || '') : (record.originalStatus || ''),
    requestedCheckIn: record.requestedCheckIn || '',
    requestedCheckOut: record.requestedCheckOut || '',
    requestedStatus: record.requestedStatus,
    reason: String(record.reason || '').trim(),
    status: 'Menunggu',
    requestedAt: new Date().toISOString(),
    requestedBy: record.requestedBy || user.name,
    reviewedBy: '',
    reviewedAt: '',
    reviewNote: '',
  };
  upsertRow_('attendanceCorrections', rec);
  return rec;
}

function reviewAttendanceCorrection_(p, user) {
  if (user.role !== 'owner') {
    throw new Error('Hanya Owner yang dapat menyetujui atau menolak koreksi absen.');
  }
  const rec = findById_('attendanceCorrections', p.id);
  if (!rec) throw new Error('Pengajuan koreksi absen tidak ditemukan.');
  if (p.status !== 'Disetujui' && p.status !== 'Ditolak') {
    throw new Error('Status persetujuan tidak valid.');
  }
  rec.status = p.status;
  rec.reviewedBy = user.name;
  rec.reviewedAt = new Date().toISOString();
  rec.reviewNote = String(p.reviewNote || '').trim();
  upsertRow_('attendanceCorrections', rec);

  if (p.status === 'Disetujui') {
    const existing = readAll_('attendance').find(function (a) {
      return a.employeeId === rec.employeeId && a.date === rec.date;
    });
    const isAbsenceStatus = ['Izin', 'Cuti', 'Sakit', 'Alpha'].indexOf(rec.requestedStatus) >= 0;
    const attRec = Object.assign({}, existing || {}, {
      id: existing ? existing.id : newId_('att'),
      employeeId: rec.employeeId,
      date: rec.date,
      checkIn: isAbsenceStatus ? (rec.requestedCheckIn || '') : (rec.requestedCheckIn || (existing ? existing.checkIn : '')),
      checkOut: isAbsenceStatus ? (rec.requestedCheckOut || '') : (rec.requestedCheckOut || (existing ? existing.checkOut : '')),
      status: rec.requestedStatus,
      notes: '[Koreksi Disetujui Owner] ' + (rec.reason || ''),
    });
    upsertRow_('attendance', attRec);
  }
  return rec;
}

function deleteAttendanceCorrection_(id, user) {
  const rec = findById_('attendanceCorrections', id);
  if (!rec) return null;
  requireHrOrSelf_(user, rec.employeeId);
  if (rec.status !== 'Menunggu' && user.role !== 'owner') {
    throw new Error('Koreksi yang sudah diproses hanya dapat dihapus oleh Owner.');
  }
  deleteRow_('attendanceCorrections', id);
  return id;
}

function upsertShiftSchedules_(records, user) {
  if (!Array.isArray(records) || records.length === 0) {
    throw new Error('Data jadwal shift kosong.');
  }
  const VALID_SHIFTS = ['PAGI', 'MIDDLE', 'SORE', 'LIBUR'];
  const nowIso = new Date().toISOString();

  // Deduplikasi input berdasarkan (employeeId, date) — ambil entri terbaru
  const incomingOrder = [];
  const incomingByKey = {};
  records.forEach(function (item) {
    if (!item || !item.employeeId || !item.date) return;
    const empId = String(item.employeeId).trim();
    const dateStr = String(item.date).trim();
    if (!empId || !dateStr) return;
    requireHrOrSelf_(user, empId);
    const shift = String(item.shift || '').trim().toUpperCase();
    if (VALID_SHIFTS.indexOf(shift) < 0) return;

    const key = empId + '__' + dateStr;
    if (!incomingByKey[key]) incomingOrder.push(key);
    incomingByKey[key] = {
      employeeId: empId,
      date: dateStr,
      shift: shift,
      notes: String(item.notes || '').trim(),
    };
  });

  if (incomingOrder.length === 0) return [];

  // Baca seluruh baris eksisting & bersihkan jika ada duplikat (employeeId, date)
  const existingAll = readAll_('shiftSchedules');
  const mergedOrder = [];
  const mergedByKey = {};
  let hasDuplicates = false;

  existingAll.forEach(function (s) {
    const empId = String(s.employeeId || '').trim();
    const dateStr = String(s.date || '').trim();
    if (!empId || !dateStr) return;
    const key = empId + '__' + dateStr;
    if (mergedByKey[key]) {
      hasDuplicates = true;
    } else {
      mergedOrder.push(key);
    }
    mergedByKey[key] = Object.assign({}, s, { employeeId: empId, date: dateStr });
  });

  const saved = [];
  incomingOrder.forEach(function (key) {
    const item = incomingByKey[key];
    const prev = mergedByKey[key];
    const rec = {
      id: prev ? prev.id : newId_('shf'),
      employeeId: item.employeeId,
      date: item.date,
      shift: item.shift,
      notes: item.notes,
      updatedBy: user.name,
      updatedAt: nowIso,
    };
    if (!prev) mergedOrder.push(key);
    mergedByKey[key] = rec;
    saved.push(rec);
  });

  // Jika hanya 1 perubahan dan tidak ada baris duplikat, cukup upsert 1 baris (cepat).
  // Jika batch (>1) atau terdeteksi duplikat, tulis ulang seluruh sheet dalam 1 panggilan batch agar bersih & bebas duplikat.
  if (saved.length === 1 && !hasDuplicates) {
    upsertRow_('shiftSchedules', saved[0]);
  } else {
    const finalList = mergedOrder.map(function (k) { return mergedByKey[k]; });
    writeAll_('shiftSchedules', finalList);
  }

  return saved;
}

function deleteShiftSchedule_(employeeId, date, user) {
  const empId = String(employeeId || '').trim();
  const dateStr = String(date || '').trim();
  if (!empId || !dateStr) return null;
  requireHrOrSelf_(user, empId);

  const existingAll = readAll_('shiftSchedules');
  const matches = existingAll.filter(function (s) {
    return String(s.employeeId || '').trim() === empId && String(s.date || '').trim() === dateStr;
  });
  if (!matches.length) return null;

  // Hapus SEMUA baris yang cocok (termasuk duplikat jika ada)
  if (matches.length === 1) {
    deleteRow_('shiftSchedules', matches[0].id);
  } else {
    const remaining = existingAll.filter(function (s) {
      return !(String(s.employeeId || '').trim() === empId && String(s.date || '').trim() === dateStr);
    });
    writeAll_('shiftSchedules', remaining);
  }
  return matches[0].id;
}

function createShiftSwapRequest_(record, user) {
  if (
    !record ||
    !record.requesterEmployeeId ||
    !record.targetEmployeeId ||
    !record.requesterDate ||
    !record.targetDate
  ) {
    throw new Error('Data pengajuan tukar shift tidak lengkap.');
  }
  if (
    String(record.requesterEmployeeId) === String(record.targetEmployeeId) &&
    String(record.requesterDate) === String(record.targetDate)
  ) {
    throw new Error('Tidak dapat menukar shift dengan diri sendiri pada tanggal yang sama.');
  }
  requireHrOrSelf_(user, record.requesterEmployeeId);

  const rec = {
    id: newId_('swp'),
    requesterEmployeeId: record.requesterEmployeeId,
    requesterDate: record.requesterDate,
    requesterShift: String(record.requesterShift || 'PAGI').toUpperCase(),
    targetEmployeeId: record.targetEmployeeId,
    targetDate: record.targetDate,
    targetShift: String(record.targetShift || 'MIDDLE').toUpperCase(),
    reason: String(record.reason || '').trim(),
    status: 'Menunggu',
    requestedAt: new Date().toISOString(),
    requestedBy: record.requestedBy || user.name,
    reviewedBy: '',
    reviewedAt: '',
    reviewNote: '',
  };
  upsertRow_('shiftSwapRequests', rec);
  return rec;
}

function reviewShiftSwapRequest_(p, user) {
  if (user.role !== 'owner') {
    throw new Error('Hanya Owner yang dapat menyetujui atau menolak pengajuan tukar shift.');
  }
  const rec = findById_('shiftSwapRequests', p.id);
  if (!rec) throw new Error('Pengajuan tukar shift tidak ditemukan.');
  if (p.status !== 'Disetujui' && p.status !== 'Ditolak') {
    throw new Error('Status persetujuan tidak valid.');
  }
  rec.status = p.status;
  rec.reviewedBy = user.name;
  rec.reviewedAt = new Date().toISOString();
  rec.reviewNote = String(p.reviewNote || '').trim();
  upsertRow_('shiftSwapRequests', rec);

  // Jika disetujui Owner, otomatis tukar jadwal kedua karyawan pada JadwalShift
  if (p.status === 'Disetujui') {
    const noteText = '[Tukar Shift Disetujui Owner] ' + (rec.reason || '');
    upsertShiftSchedules_(
      [
        {
          employeeId: rec.requesterEmployeeId,
          date: rec.requesterDate,
          shift: rec.targetShift,
          notes: noteText,
        },
        {
          employeeId: rec.targetEmployeeId,
          date: rec.targetDate,
          shift: rec.requesterShift,
          notes: noteText,
        },
      ],
      user
    );
  }
  return rec;
}

function deleteShiftSwapRequest_(id, user) {
  const rec = findById_('shiftSwapRequests', id);
  if (!rec) return null;
  requireHrOrSelf_(user, rec.requesterEmployeeId);
  if (rec.status !== 'Menunggu' && user.role !== 'owner') {
    throw new Error('Pengajuan tukar shift yang sudah diproses hanya dapat dihapus oleh Owner.');
  }
  deleteRow_('shiftSwapRequests', id);
  return id;
}

function generatePayroll_(period, user) {
  requirePerm_(user, 'hr');
  if (!period) throw new Error('Periode wajib diisi.');
  const payrolls = readAll_('payrolls');
  let count = 0;
  readAll_('employees')
    .filter(function (e) { return e.status !== 'Nonaktif'; })
    .forEach(function (emp) {
      const exists = payrolls.some(function (p) { return p.employeeId === emp.id && p.period === period; });
      if (exists) return;
      upsertRow_('payrolls', {
        id: newId_('pay'),
        employeeId: emp.id,
        period: period,
        baseSalary: emp.baseSalary,
        allowance: emp.allowance,
        bonus: 0,
        deduction: 0,
        netSalary: Number(emp.baseSalary) + Number(emp.allowance),
        status: 'Draft',
        paidDate: '',
        financeTxId: '',
      });
      count++;
    });
  return count;
}

function updatePayroll_(p, user) {
  requirePerm_(user, 'hr');
  const rec = findById_('payrolls', p.id);
  if (!rec) throw new Error('Data gaji tidak ditemukan.');
  if (rec.status === 'Dibayar') throw new Error('Gaji yang sudah dibayar tidak dapat diubah.');
  if (p.bonus !== undefined) rec.bonus = Math.max(0, Number(p.bonus) || 0);
  if (p.deduction !== undefined) rec.deduction = Math.max(0, Number(p.deduction) || 0);
  rec.netSalary = Math.max(0, Number(rec.baseSalary) + Number(rec.allowance) + rec.bonus - rec.deduction);
  upsertRow_('payrolls', rec);
  return rec;
}

function payPayroll_(p, user) {
  requirePerm_(user, 'hr');
  const rec = findById_('payrolls', p.id);
  if (!rec) throw new Error('Data gaji tidak ditemukan.');
  if (rec.status === 'Dibayar') throw new Error('Gaji ini sudah dibayar.');
  const accId = String((p && p.accountId) || '').trim();
  const accounts = readAll_('financeAccounts');
  const validAcc = accounts.find(function (a) { return String(a.id) === accId; });
  if (!validAcc) {
    throw new Error('Akun kas/bank sumber pembayaran gaji tidak valid. Pilih akun keuangan terlebih dahulu.');
  }
  const emp = findById_('employees', rec.employeeId);
  const date = p.localDate || todayStr_();
  const finId = newId_('fin');
  upsertRow_('financeTransactions', {
    id: finId,
    date: date,
    type: 'expense',
    category: 'Gaji & Tunjangan',
    accountId: validAcc.id,
    amount: rec.netSalary,
    description: 'Pembayaran Gaji ' + (emp ? emp.name : 'Pegawai') + ' Periode ' + rec.period,
    reference: rec.id,
    source: 'hr',
    createdBy: user.name,
  });
  rec.status = 'Dibayar';
  rec.paidDate = date;
  rec.financeTxId = finId;
  upsertRow_('payrolls', rec);
  return rec;
}

function updateSettings_(partial, user) {
  requirePerm_(user, 'settings');
  ['businessName', 'businessAddress', 'businessPhone'].forEach(function (k) {
    if (partial[k] !== undefined) setSetting_(k, String(partial[k]));
  });
  if (partial.taxRate !== undefined) setSetting_('taxRate', Math.max(0, Number(partial.taxRate) || 0));
  if (partial.rolePermissions) {
    const rp = partial.rolePermissions;
    rp.owner = { pos: true, finance: true, hr: true, settings: true };
    setSetting_('rolePermissions', rp);
  }
  if (partial.receiptSettings) setSetting_('receiptSettings', partial.receiptSettings);
  if (partial.printerSettings) setSetting_('printerSettings', partial.printerSettings);
  if (partial.attendanceSettings) setSetting_('attendanceSettings', partial.attendanceSettings);
  return publicSettings_();
}

function importAll_(db, user) {
  if (user.role !== 'owner') throw new Error('Hanya Owner yang dapat mengimpor seluruh data.');
  Object.keys(SCHEMA).forEach(function (coll) {
    if (coll === 'settings' || !Array.isArray(db[coll])) return;
    let records = db[coll];
    if (coll === 'users') {
      const ownerEmail = OWNER_EMAIL.toLowerCase();
      const existingUsers = readAll_('users');
      const existingByEmail = {};
      existingUsers.forEach(function (eu) {
        const em = String(eu.email || '').trim().toLowerCase();
        if (em) existingByEmail[em] = eu;
      });

      const seenEmails = {};
      const cleaned = [];
      records.forEach(function (u) {
        const em = String((u && u.email) || '').trim().toLowerCase();
        if (!em || em === ownerEmail || seenEmails[em]) return;
        seenEmails[em] = true;
        const prev = existingByEmail[em];
        const merged = Object.assign({}, u, { email: em });
        if (!merged.passwordHash && prev && prev.passwordHash) {
          merged.passwordHash = prev.passwordHash;
        }
        cleaned.push(merged);
      });

      // Pastikan Owner Utama selalu ada & passwordHash-nya tidak hilang
      const existingOwner = existingByEmail[ownerEmail];
      const primaryOwner = existingOwner
        ? Object.assign({}, existingOwner, { role: 'owner', active: true })
        : {
            id: user.email === ownerEmail ? user.id : newId_('usr'),
            name: user.email === ownerEmail ? user.name : 'Owner',
            email: ownerEmail,
            username: user.email === ownerEmail ? (user.username || '') : '',
            passwordHash: user.email === ownerEmail ? (user.passwordHash || '') : '',
            role: 'owner',
            active: true,
            lastLogin: new Date().toISOString(),
          };
      cleaned.unshift(primaryOwner);

      // Jika pengimpor adalah Owner sekunder dan belum ada di daftar, pertahankan akunnya
      const importerEmail = String(user.email || '').trim().toLowerCase();
      if (importerEmail && importerEmail !== ownerEmail && !seenEmails[importerEmail]) {
        cleaned.push(Object.assign({}, user, { email: importerEmail, role: 'owner', active: true }));
      }
      records = cleaned;
    }
    writeAll_(coll, records);
  });
  if (db.settings) updateSettings_(db.settings, user);
  return true;
}

// ====================== SHEET HELPERS ======================

// Cache in-memory khusus 1 kali eksekusi request (otomatis di-reset di awal & akhir doPost)
var _reqSS_ = null;
var _reqSheets_ = {};
var _reqSettings_ = null;
var _reqDelta_ = null;

function resetRequestCache_() {
  _reqSS_ = null;
  _reqSheets_ = {};
  _reqSettings_ = null;
  _reqDelta_ = null;
}

function getSS_() {
  if (!_reqSS_) {
    _reqSS_ = SpreadsheetApp.getActiveSpreadsheet();
  }
  return _reqSS_;
}

function ensureSetup_() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('setupDone_v1')) return;
  const ss = getSS_();
  Object.keys(SCHEMA).forEach(function (coll) { sheet_(coll); });

  const s = getSettings_();
  if (!s.__initialized) {
    setSetting_('businessName', DEFAULT_SETTINGS.businessName);
    setSetting_('businessAddress', DEFAULT_SETTINGS.businessAddress);
    setSetting_('businessPhone', DEFAULT_SETTINGS.businessPhone);
    setSetting_('taxRate', DEFAULT_SETTINGS.taxRate);
    setSetting_('rolePermissions', DEFAULT_SETTINGS.rolePermissions);
    setSetting_('__initialized', true);
  }
  if (readAll_('financeAccounts').length === 0) {
    upsertRow_('financeAccounts', { id: 'acc-cash', name: 'Kas Tunai Toko', type: 'cash', accountNumber: '', initialBalance: 0 });
  }
  ['Sheet1', 'Lembar1', 'Lembar 1'].forEach(function (n) {
    const sh = ss.getSheetByName(n);
    if (sh && sh.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sh);
  });
  props.setProperty('setupDone_v1', '1');
}

function sheet_(coll) {
  if (_reqSheets_[coll]) return _reqSheets_[coll];
  const ss = getSS_();
  const name = SHEET_NAMES[coll];
  const cols = SCHEMA[coll];
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold').setBackground('#e0e7ff');
    sh.setFrozenRows(1);
  } else {
    const existingCols = sh.getLastColumn();
    const curHeader = existingCols > 0 ? sh.getRange(1, 1, 1, Math.min(existingCols, cols.length)).getValues()[0] : [];
    const headerMismatch =
      existingCols < cols.length ||
      cols.some(function (c, i) { return curHeader[i] !== c; });
    if (headerMismatch) {
      sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold').setBackground('#e0e7ff');
    }
  }
  _reqSheets_[coll] = sh;
  return sh;
}

function fmt_(field) {
  if (DECIMAL_FIELDS.indexOf(field) >= 0) return '0.000000';
  return NUMBER_FIELDS.indexOf(field) >= 0 ? '#,##0' : '@';
}

function encodeValue_(field, v) {
  if (OPTIONAL_NUMBER_FIELDS.indexOf(field) >= 0) {
    if (v === '' || v === null || v === undefined) return '';
    const num = Number(v);
    return isNaN(num) ? '' : num;
  }
  if (NUMBER_FIELDS.indexOf(field) >= 0) return Number(v) || 0;
  if (BOOL_FIELDS.indexOf(field) >= 0) return v === true || String(v).toLowerCase() === 'true' ? 'TRUE' : 'FALSE';
  if (JSON_FIELDS.indexOf(field) >= 0) return JSON.stringify(v || []);
  return v === null || v === undefined ? '' : String(v);
}

function decodeValue_(field, v) {
  if (OPTIONAL_NUMBER_FIELDS.indexOf(field) >= 0) {
    if (v === '' || v === null || v === undefined) return undefined;
    const num = Number(v);
    if (isNaN(num)) return undefined;
    // Koordinat lat/lng tepat 0 adalah data kosong lama yang ter-encode jadi 0
    if (DECIMAL_FIELDS.indexOf(field) >= 0 && num === 0) return undefined;
    return num;
  }
  if (NUMBER_FIELDS.indexOf(field) >= 0) return v === '' || v === null ? 0 : Number(v) || 0;
  if (BOOL_FIELDS.indexOf(field) >= 0) return v === true || String(v).toLowerCase() === 'true';
  if (JSON_FIELDS.indexOf(field) >= 0) {
    if (!v) return [];
    try { return JSON.parse(v); } catch (e) { return []; }
  }
  if (v instanceof Date) {
    const tz = Session.getScriptTimeZone();
    if (
      field === 'checkIn' ||
      field === 'checkOut' ||
      field === 'originalCheckIn' ||
      field === 'originalCheckOut' ||
      field === 'requestedCheckIn' ||
      field === 'requestedCheckOut' ||
      field === 'workStartTime' ||
      field === 'workEndTime'
    ) {
      return Utilities.formatDate(v, tz, 'HH:mm');
    }
    if (field === 'period') return Utilities.formatDate(v, tz, 'yyyy-MM');
    return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  }
  return v === null || v === undefined ? '' : String(v);
}

function readAll_(coll) {
  const sh = sheet_(coll);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const cols = SCHEMA[coll];
  return sh
    .getRange(2, 1, last - 1, cols.length)
    .getValues()
    .filter(function (r) { return r[0] !== '' && r[0] !== null; })
    .map(function (r) {
      const o = {};
      cols.forEach(function (c, i) { o[c] = decodeValue_(c, r[i]); });
      return o;
    });
}

function findRow_(coll, id) {
  const sh = sheet_(coll);
  const last = sh.getLastRow();
  if (last < 2) return -1;
  const ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) return i + 2;
  }
  return -1;
}

function findById_(coll, id) {
  return readAll_(coll).find(function (x) { return String(x.id) === String(id); }) || null;
}

function writeRow_(sh, row, cols, obj) {
  const range = sh.getRange(row, 1, 1, cols.length);
  range.setNumberFormats([cols.map(fmt_)]);
  range.setValues([cols.map(function (c) { return encodeValue_(c, obj[c]); })]);
}

function appendRow_(coll, obj) {
  const sh = sheet_(coll);
  const cols = SCHEMA[coll];
  writeRow_(sh, sh.getLastRow() + 1, cols, obj);
}

function upsertRow_(coll, obj) {
  const sh = sheet_(coll);
  const cols = SCHEMA[coll];
  const row = findRow_(coll, obj.id);
  writeRow_(sh, row > 0 ? row : sh.getLastRow() + 1, cols, obj);
}

function deleteRow_(coll, id) {
  const row = findRow_(coll, id);
  if (row > 0) sheet_(coll).deleteRow(row);
}

function writeAll_(coll, records) {
  const sh = sheet_(coll);
  const cols = SCHEMA[coll];
  const last = sh.getLastRow();
  if (last >= 2) sh.getRange(2, 1, last - 1, cols.length).clearContent();
  if (!records.length) return;
  const range = sh.getRange(2, 1, records.length, cols.length);
  range.setNumberFormats(records.map(function () { return cols.map(fmt_); }));
  range.setValues(
    records.map(function (r) {
      const rec = Object.assign({}, r);
      if (!rec.id) rec.id = newId_(coll.slice(0, 3));
      return cols.map(function (c) { return encodeValue_(c, rec[c]); });
    })
  );
}

// ---- Settings (sheet key/value, value disimpan sebagai JSON) ----

function getSettings_() {
  if (_reqSettings_) return _reqSettings_;
  const sh = sheet_('settings');
  const last = sh.getLastRow();
  const out = {};
  if (last >= 2) {
    sh.getRange(2, 1, last - 1, 2).getValues().forEach(function (r) {
      if (r[0] === '') return;
      try { out[r[0]] = JSON.parse(r[1]); } catch (e) { out[r[0]] = r[1]; }
    });
  }
  const merged = Object.assign({}, DEFAULT_SETTINGS, out);
  merged.rolePermissions = Object.assign({}, DEFAULT_SETTINGS.rolePermissions, out.rolePermissions || {});
  _reqSettings_ = merged;
  return merged;
}

function publicSettings_() {
  const s = getSettings_();
  return {
    businessName: s.businessName,
    businessAddress: s.businessAddress,
    businessPhone: s.businessPhone,
    taxRate: Number(s.taxRate) || 0,
    rolePermissions: s.rolePermissions,
    receiptSettings: s.receiptSettings || null,
    printerSettings: s.printerSettings || null,
    attendanceSettings: s.attendanceSettings || DEFAULT_SETTINGS.attendanceSettings,
  };
}

function setSetting_(key, value) {
  const sh = sheet_('settings');
  const last = sh.getLastRow();
  let row = -1;
  if (last >= 2) {
    const keys = sh.getRange(2, 1, last - 1, 1).getValues();
    for (let i = 0; i < keys.length; i++) {
      if (keys[i][0] === key) { row = i + 2; break; }
    }
  }
  if (row < 0) row = last + 1;
  const range = sh.getRange(row, 1, 1, 2);
  range.setNumberFormats([['@', '@']]);
  range.setValues([[key, JSON.stringify(value)]]);
  _reqSettings_ = null;
}

// ---- Utils ----

function newId_(prefix) {
  return prefix + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
}

function todayStr_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
