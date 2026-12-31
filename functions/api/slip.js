import net from 'node:net';
import tls from 'node:tls';
import { resolveHoscodeFromChospital, SISAKET_DIST_NAME_TO_CODE } from './chospital_sisaket.js';

// In-Isolate Schema Cache ป้องกันการรัน DDL/Migration ซ้ำซ้อนบนทุก Request (สาเหตุของ Cloudflare Worker HTTP 503 Timeout)
const _ensuredTablesCache = {
  data70: false,
  data70Nullable: false,
  data70Indexes: false,
  siteVisits: false,
  tempMaint: false,
  adminUsers: false,
  hospitalProfile: false,
  auditLog: false,
  manpower: false,
  manpowerReplaced: false,
  facilityConfig: false,
  v42Proposals: false,
  personnelOrders: false,
  facilityOverrides: false
};

// In-Isolate Counts Cache (5 นาที) สำหรับสถิติรวมหน้า list_data70 ลด Query ซ้ำซ้อน (#065, #082)
const _data70CountsCache = {
  tbmainCount: null,
  tbmainTs: 0,
  d70Count: null,
  d70Ts: 0
};

// ============================================================================
// Pure JavaScript Gmail Implicit TLS (Port 465) SMTP Client for Cloudflare
// ============================================================================
async function sendGmailSmtp({ gmailUser, appPassword, toEmail, subject, htmlBody }) {
  return new Promise((resolve) => {
    let buffer = '';
    let step = 0;
    let finished = false;
    let sock = null;
    const done = (ok, msg) => {
      if (finished) return;
      finished = true;
      try { if (sock) sock.destroy(); } catch (_) {}
      resolve({ ok, msg });
    };

    const timer = setTimeout(() => done(false, 'SMTP Timeout'), 9000);
    sock = tls.connect({ host: 'smtp.gmail.com', port: 465, servername: 'smtp.gmail.com' });

    const sendLine = (line) => {
      sock.write(line + '\r\n');
    };

    const utf8ToB64 = (str) => {
      const bytes = new TextEncoder().encode(str);
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin);
    };

    sock.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split('\r\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        if (line.length < 4 || line[3] === '-') continue;
        const code = parseInt(line.slice(0, 3), 10);
        if (step === 0 && code === 220) {
          step = 1;
          sendLine('EHLO sisaket-payslip.pages.dev');
        } else if (step === 1 && code === 250) {
          step = 2;
          sendLine('AUTH LOGIN');
        } else if (step === 2 && code === 334) {
          step = 3;
          sendLine(utf8ToB64(gmailUser.trim()));
        } else if (step === 3 && code === 334) {
          step = 4;
          sendLine(utf8ToB64(appPassword.replace(/\s+/g, '')));
        } else if (step === 4 && code === 235) {
          step = 5;
          sendLine(`MAIL FROM:<${gmailUser.trim()}>`);
        } else if (step === 5 && code === 250) {
          step = 6;
          sendLine(`RCPT TO:<${toEmail.trim()}>`);
        } else if (step === 6 && code === 250) {
          step = 7;
          sendLine('DATA');
        } else if (step === 7 && code === 354) {
          step = 8;
          const subjB64 = utf8ToB64(subject);
          const bodyB64 = utf8ToB64(htmlBody);
          const mime = [
            `From: =?UTF-8?B?${utf8ToB64('ระบบสลิปเงินเดือน อบจ.ศรีสะเกษ')}?= <${gmailUser.trim()}>`,
            `To: <${toEmail.trim()}>`,
            `Subject: =?UTF-8?B?${subjB64}?=`,
            'MIME-Version: 1.0',
            'Content-Type: text/html; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
            '',
            bodyB64,
            '.'
          ].join('\r\n');
          sendLine(mime);
        } else if (step === 8 && code === 250) {
          step = 9;
          clearTimeout(timer);
          sendLine('QUIT');
          done(true, 'ส่งอีเมลผ่าน Gmail SMTP สำเร็จ');
        } else if (code >= 400) {
          clearTimeout(timer);
          done(false, 'SMTP Error: ' + line);
        }
      }
    });

    sock.on('error', (err) => {
      clearTimeout(timer);
      done(false, 'TLS Error: ' + (err?.message || String(err)));
    });
  });
}

async function sendOtpEmailViaGateway(db, context, { toEmail, otpCode, refCode, memberName }) {
  const subject = `รหัส OTP (${otpCode}) ยืนยันการแก้ไขรหัสผ่านสลิปเงินเดือน อบจ.ศรีสะเกษ [Ref: ${refCode}]`;
  const htmlBody = `
    <div style="font-family: Tahoma, Arial, sans-serif; max-width: 520px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden;">
      <div style="background: #1e40af; color: #ffffff; padding: 14px 18px; font-size: 16px; font-weight: bold;">
        🔐 รหัสยืนยันตัวตน (OTP) ระบบสลิปเงินเดือนออนไลน์ อบจ.ศรีสะเกษ
      </div>
      <div style="padding: 18px; background: #ffffff; color: #1e293b; font-size: 14px; line-height: 1.6;">
        <p style="margin-top:0;">เรียน <b>${memberName || 'สมาชิกสลิปเงินเดือนออนไลน์'}</b>,</p>
        <p>ท่านได้ทำการขอรหัส OTP เพื่อยืนยันตัวตนสำหรับการตั้งรหัสผ่านใหม่ในระบบสลิปเงินเดือนออนไลน์ องค์การบริหารส่วนจังหวัดศรีสะเกษ:</p>
        <div style="background: #f0fdf4; border: 2px dashed #16a34a; border-radius: 8px; padding: 14px; text-align: center; margin: 16px 0;">
          <div style="font-size: 13px; color: #166534;">รหัสยืนยัน OTP 6 หลักของท่านคือ</div>
          <div style="font-size: 30px; font-weight: bold; color: #b91c1c; letter-spacing: 6px; margin: 6px 0;">${otpCode}</div>
          <div style="font-size: 13px; color: #475569;">รหัสอ้างอิง (Ref Code): <b>${refCode}</b> | อายุใช้งาน: <b>5 นาที</b></div>
        </div>
        <p style="font-size: 12.5px; color: #64748b; margin-bottom:0;">* กรุณานำรหัส 6 หลักนี้ไปกรอกในหน้าเว็บไซต์เพื่อกำหนดรหัสผ่านใหม่ของท่าน</p>
      </div>
    </div>
  `;

  try {
    const DEFAULT_GAS_EMAIL_URL = 'https://script.google.com/macros/s/AKfycbz-eEjLmWMEZfIiO4CVnfScsTQYsKs34xTHJaB_3gQ_Cw_KCt0-94DHaSyWAXShhlvB/exec';
    let provider = context.env?.EMAIL_PROVIDER || 'gas';
    let apiKey = context.env?.EMAIL_WEBHOOK_URL || context.env?.EMAIL_API_KEY || DEFAULT_GAS_EMAIL_URL;
    let apiSecret = context.env?.EMAIL_API_SECRET || '';
    let sender = context.env?.EMAIL_SENDER || 'GmailOTP';

    const qEmCfg = await db.query("SELECT provider, api_key, api_secret, sender FROM tb_sms_config WHERE id = 2 LIMIT 1;");
    if (qEmCfg.rows.length > 0 && qEmCfg.rows[0].api_key) {
      provider = String(qEmCfg.rows[0].provider || 'gas').trim().toLowerCase();
      apiKey = String(qEmCfg.rows[0].api_key || '').trim();
      apiSecret = String(qEmCfg.rows[0].api_secret || '').trim();
      sender = String(qEmCfg.rows[0].sender || '').trim();
    }

    if (!apiKey) {
      return { sent: false, detail: 'ยังไม่ได้ตั้งค่าระบบส่งอีเมล (Email Gateway)' };
    }

    if (provider === 'gas' || apiKey.startsWith('https://script.google.com/')) {
      const emRes = await fetch(apiKey, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          to: toEmail,
          subject: subject,
          htmlBody: htmlBody,
          message: `รหัส OTP แก้ไขรหัสผ่านสลิปเงินเดือน อบจ.ศรีสะเกษ คือ ${otpCode} (Ref: ${refCode}) อายุ 5 นาที`,
          otp_code: otpCode,
          ref_code: refCode,
          member_name: memberName
        })
      });
      if (emRes.ok) {
        return { sent: true, detail: 'ส่งอีเมลผ่าน Google Apps Script (Gmail) สำเร็จ' };
      }
      return { sent: false, detail: 'ส่งอีเมลผ่าน Google Apps Script ไม่สำเร็จ (HTTP ' + emRes.status + ')' };
    }

    if (provider === 'gmail' || (apiKey.includes('@') && apiSecret)) {
      const res = await sendGmailSmtp({
        gmailUser: apiKey,
        appPassword: apiSecret,
        toEmail,
        subject,
        htmlBody
      });
      return { sent: res.ok, detail: res.msg };
    }

    if (provider === 'brevo') {
      const emRes = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': apiKey,
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          sender: { name: 'ระบบสลิปเงินเดือน อบจ.ศรีสะเกษ', email: sender || apiSecret || 'noreply@sisaket-payslip.pages.dev' },
          to: [{ email: toEmail, name: memberName || toEmail }],
          subject: subject,
          htmlContent: htmlBody
        })
      });
      if (emRes.ok) {
        return { sent: true, detail: 'ส่งอีเมลผ่าน Brevo API สำเร็จ' };
      }
      return { sent: false, detail: 'ส่งอีเมลผ่าน Brevo ไม่สำเร็จ (HTTP ' + emRes.status + ')' };
    }

    // Generic Webhook fallback
    const emRes = await fetch(apiKey, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: toEmail, subject, htmlBody, otp_code: otpCode, ref_code: refCode })
    });
    return { sent: emRes.ok, detail: emRes.ok ? 'ส่งอีเมลสำเร็จ' : 'ส่งอีเมลไม่สำเร็จ (' + emRes.status + ')' };
  } catch (err) {
    return { sent: false, detail: 'เกิดข้อผิดพลาดในการส่งอีเมล: ' + (err?.message || String(err)) };
  }
}

// ============================================================================
// Pure JavaScript MySQL Wire Protocol Client for Cloudflare Pages Functions
// Connects directly to MySQL Server 183.88.214.9:3306 via TCP Socket
// ============================================================================

async function sha1(bytes) {
  const buf = await crypto.subtle.digest('SHA-1', bytes);
  return new Uint8Array(buf);
}

async function mysqlNativePasswordAuth(password, scramble) {
  if (!password) return new Uint8Array(0);
  const enc = new TextEncoder();
  const pwdBytes = enc.encode(password);
  const stage1 = await sha1(pwdBytes);
  const stage2 = await sha1(stage1);

  const combined = new Uint8Array(scramble.length + stage2.length);
  combined.set(scramble, 0);
  combined.set(stage2, scramble.length);
  const stage3 = await sha1(combined);

  const token = new Uint8Array(stage1.length);
  for (let i = 0; i < stage1.length; i++) {
    token[i] = stage1[i] ^ stage3[i];
  }
  return token;
}

class MySqlDriver {
  constructor(config) {
    this.host = config.host || '183.88.214.9';
    this.port = config.port || 3306;
    this.user = config.user || 'jojo204';
    this.password = config.password || 'jo11032518jo';
    this.database = config.database || 'slip';
    this.socket = null;
    // O(1) Zero-Copy Chunk Queue ป้องกัน O(N^2) buffer.slice() copy bomb บนผลลัพธ์ขนาดใหญ่ (#082)
    this.chunks = [];
    this.headIdx = 0;
    this.headOffset = 0;
    this.bufferedBytes = 0;
    this.waitResolve = null;
    this.waitReject = null;
    this._closedErr = null;
  }

  appendBuffer(chunk) {
    if (!chunk || !chunk.length) return;
    // คัดลอก chunk 1 ครั้งแบบ O(chunk.length) เพื่อป้องกัน Shared Buffer Slab overwrite ใน node:net แต่ยังคงเป็น O(N) ไม่มี O(N^2) (#083)
    const src = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
    const u8 = new Uint8Array(src.byteLength);
    u8.set(src);
    this.chunks.push(u8);
    this.bufferedBytes += u8.length;
    if (this.waitResolve) {
      const r = this.waitResolve;
      this.waitResolve = null;
      this.waitReject = null;
      r();
    }
  }

  async ensureBytes(n) {
    while (this.bufferedBytes < n) {
      if (this._closedErr) throw this._closedErr;
      await new Promise((resolve, reject) => {
        this.waitResolve = resolve;
        this.waitReject = reject;
      });
    }
  }

  consumeBytes(n) {
    if (n === 0) return new Uint8Array(0);
    const head = this.chunks[this.headIdx];
    const headAvail = head.length - this.headOffset;
    if (headAvail >= n) {
      const view = head.subarray(this.headOffset, this.headOffset + n);
      this.headOffset += n;
      this.bufferedBytes -= n;
      if (this.headOffset >= head.length) {
        this.chunks[this.headIdx] = null;
        this.headIdx++;
        this.headOffset = 0;
        if (this.headIdx >= 64 && this.headIdx * 2 >= this.chunks.length) {
          this.chunks = this.chunks.slice(this.headIdx);
          this.headIdx = 0;
        }
      }
      return view;
    }
    const out = new Uint8Array(n);
    let written = 0;
    while (written < n) {
      const cur = this.chunks[this.headIdx];
      const avail = cur.length - this.headOffset;
      const take = Math.min(avail, n - written);
      out.set(cur.subarray(this.headOffset, this.headOffset + take), written);
      written += take;
      this.headOffset += take;
      this.bufferedBytes -= take;
      if (this.headOffset >= cur.length) {
        this.chunks[this.headIdx] = null;
        this.headIdx++;
        this.headOffset = 0;
      }
    }
    if (this.headIdx >= 64 && this.headIdx * 2 >= this.chunks.length) {
      this.chunks = this.chunks.slice(this.headIdx);
      this.headIdx = 0;
    }
    return out;
  }

  async readPacket() {
    await this.ensureBytes(4);
    const hdr = this.consumeBytes(4);
    const len = hdr[0] | (hdr[1] << 8) | (hdr[2] << 16);
    const seq = hdr[3];
    await this.ensureBytes(len);
    const payload = this.consumeBytes(len);
    return { seq, payload };
  }

  writePacket(seq, payload) {
    const len = payload.length;
    const pkt = new Uint8Array(4 + len);
    pkt[0] = len & 0xff;
    pkt[1] = (len >> 8) & 0xff;
    pkt[2] = (len >> 16) & 0xff;
    pkt[3] = seq & 0xff;
    pkt.set(payload, 4);
    this.socket.write(pkt);
  }

  async _connectAndHandshakeOnce() {
    this.chunks = [];
    this.headIdx = 0;
    this.headOffset = 0;
    this.bufferedBytes = 0;
    this.waitResolve = null;
    this.waitReject = null;
    this._closedErr = null;

    await new Promise((resolve, reject) => {
      let settled = false;
      const doneOk = () => {
        if (settled) return;
        settled = true;
        clearTimeout(connTimer);
        resolve();
      };
      const doneErr = (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(connTimer);
        reject(err);
      };
      const connTimer = setTimeout(() => {
        const tErr = new Error('MySQL connect timeout');
        this._closedErr = tErr;
        try { if (this.socket) this.socket.destroy(); } catch (_) {}
        doneErr(tErr);
      }, 6000);

      this.socket = net.createConnection({ host: this.host, port: this.port }, () => doneOk());
      this.socket.on('data', (chunk) => this.appendBuffer(chunk));
      this.socket.on('error', (err) => {
        this._closedErr = err;
        if (this.waitReject) {
          const rj = this.waitReject;
          this.waitResolve = null;
          this.waitReject = null;
          rj(err);
        }
        doneErr(err);
      });
      this.socket.on('end', () => {
        if (!this._closedErr) this._closedErr = new Error('MySQL socket closed unexpectedly');
        if (this.waitReject) {
          const rj = this.waitReject;
          this.waitResolve = null;
          this.waitReject = null;
          rj(this._closedErr);
        }
        doneErr(this._closedErr);
      });
      this.socket.on('close', () => {
        if (!this._closedErr) this._closedErr = new Error('MySQL socket closed unexpectedly');
        if (this.waitReject) {
          const rj = this.waitReject;
          this.waitResolve = null;
          this.waitReject = null;
          rj(this._closedErr);
        }
        doneErr(this._closedErr);
      });
    });

    // 1. Read Initial Handshake Packet
    const initPkt = await this.readPacket();
    const p = initPkt.payload;
    if (p[0] === 0xff) {
      throw new Error('MySQL Handshake Error: ' + new TextDecoder().decode(p.slice(3)));
    }

    let pos = 1; // protocol version
    while (pos < p.length && p[pos] !== 0) pos++;
    pos++; // null-terminated server version
    pos += 4; // connection id

    const authData1 = p.slice(pos, pos + 8);
    pos += 8;
    pos += 1; // filler
    const capLow = p[pos] | (p[pos + 1] << 8);
    pos += 2;
    const charSet = p[pos];
    pos += 1;
    pos += 2; // status flags
    const capHigh = p[pos] | (p[pos + 1] << 8);
    pos += 2;
    const authDataLen = p[pos];
    pos += 1;
    pos += 10; // reserved

    const restLen = Math.max(13, authDataLen - 8);
    const authData2 = p.slice(pos, pos + restLen - 1);
    const scramble = new Uint8Array(authData1.length + authData2.length);
    scramble.set(authData1, 0);
    scramble.set(authData2, authData1.length);

    // 2. Build Handshake Response (Protocol 41)
    const token = await mysqlNativePasswordAuth(this.password, scramble);
    const enc = new TextEncoder();
    const userBytes = enc.encode(this.user);
    const dbBytes = enc.encode(this.database);
    const pluginBytes = enc.encode('mysql_native_password');

    // Capabilities: CLIENT_LONG_PASSWORD | CLIENT_PROTOCOL_41 | CLIENT_SECURE_CONNECTION | CLIENT_CONNECT_WITH_DB | CLIENT_PLUGIN_AUTH
    const clientFlags = 0x00000001 | 0x00000200 | 0x00008000 | 0x00000008 | 0x00080000;

    const respLen = 4 + 4 + 1 + 23 + userBytes.length + 1 + 1 + token.length + dbBytes.length + 1 + pluginBytes.length + 1;
    const resp = new Uint8Array(respLen);
    const dv = new DataView(resp.buffer);
    dv.setUint32(0, clientFlags, true);
    dv.setUint32(4, 16777215, true);
    resp[8] = 33; // utf8_general_ci (charset 33)

    let offset = 32;
    resp.set(userBytes, offset);
    offset += userBytes.length;
    resp[offset++] = 0;

    resp[offset++] = token.length;
    resp.set(token, offset);
    offset += token.length;

    resp.set(dbBytes, offset);
    offset += dbBytes.length;
    resp[offset++] = 0;

    resp.set(pluginBytes, offset);
    offset += pluginBytes.length;
    resp[offset++] = 0;

    this.writePacket(initPkt.seq + 1, resp);

    // 3. Read Auth Response
    const authRes = await this.readPacket();
    if (authRes.payload[0] === 0xff) {
      const errMsg = new TextDecoder().decode(authRes.payload.slice(9));
      throw new Error('MySQL Auth Failed: ' + errMsg);
    }

    // Set UTF8
    await this.query("SET NAMES utf8;");
  }

  async connect() {
    let lastErr = null;
    // ครอบ Retry ทั้งวงจร TCP Connect + MySQL Handshake + Auth + SET NAMES utf8 (#083)
    for (let attempt = 1; attempt <= 4; attempt++) {
      try {
        await this._connectAndHandshakeOnce();
        return;
      } catch (connErr) {
        lastErr = connErr;
        try { if (this.socket) this.socket.destroy(); } catch (_) {}
        this.socket = null;
        if (attempt < 4) {
          await new Promise((r) => setTimeout(r, 300 * attempt));
        }
      }
    }
    throw lastErr;
  }

  static readLenEncInt(buf, offset) {
    const first = buf[offset];
    if (first < 0xfb) return { val: first, next: offset + 1 };
    if (first === 0xfb) return { val: null, next: offset + 1 };
    if (first === 0xfc) {
      return { val: buf[offset + 1] | (buf[offset + 2] << 8), next: offset + 3 };
    }
    if (first === 0xfd) {
      return {
        val: buf[offset + 1] | (buf[offset + 2] << 8) | (buf[offset + 3] << 16),
        next: offset + 4
      };
    }
    const low = buf[offset + 1] | (buf[offset + 2] << 8) | (buf[offset + 3] << 16) | (buf[offset + 4] * 0x1000000);
    return { val: low, next: offset + 9 };
  }

  static readLenEncStr(buf, offset, decoder) {
    const lenInfo = MySqlDriver.readLenEncInt(buf, offset);
    if (lenInfo.val === null) return { str: null, next: lenInfo.next };
    if (lenInfo.val === 0) return { str: '', next: lenInfo.next };
    const slice = buf.subarray(lenInfo.next, lenInfo.next + lenInfo.val);
    return { str: decoder.decode(slice), next: lenInfo.next + lenInfo.val };
  }

  async query(sql) {
    const enc = new TextEncoder();
    const dec = new TextDecoder('utf-8');
    const sqlBytes = enc.encode(sql);
    const payload = new Uint8Array(1 + sqlBytes.length);
    payload[0] = 0x03; // COM_QUERY
    payload.set(sqlBytes, 1);

    this.writePacket(0, payload);

    const firstPkt = await this.readPacket();
    const head = firstPkt.payload[0];

    if (head === 0xff) {
      const errMsg = dec.decode(firstPkt.payload.slice(9));
      throw new Error('SQL Error: ' + errMsg);
    }

    if (head === 0x00) {
      // OK Packet
      const affected = MySqlDriver.readLenEncInt(firstPkt.payload, 1);
      const insertId = MySqlDriver.readLenEncInt(firstPkt.payload, affected.next);
      return { affectedRows: affected.val, insertId: insertId.val, rows: [] };
    }

    // Result Set: Column count
    const colCountInfo = MySqlDriver.readLenEncInt(firstPkt.payload, 0);
    const colCount = colCountInfo.val;
    const columns = [];

    for (let i = 0; i < colCount; i++) {
      const colPkt = await this.readPacket();
      let off = 0;
      off = MySqlDriver.readLenEncStr(colPkt.payload, off, dec).next; // catalog
      off = MySqlDriver.readLenEncStr(colPkt.payload, off, dec).next; // schema
      off = MySqlDriver.readLenEncStr(colPkt.payload, off, dec).next; // table
      off = MySqlDriver.readLenEncStr(colPkt.payload, off, dec).next; // org_table
      const nameInfo = MySqlDriver.readLenEncStr(colPkt.payload, off, dec); // name
      columns.push(nameInfo.str);
    }

    // Read EOF packet after columns
    const eof1 = await this.readPacket();

    // Read rows until EOF (0xfe and length < 9) or ERR (0xff)
    const rows = [];
    while (true) {
      const rowPkt = await this.readPacket();
      if (rowPkt.payload[0] === 0xfe && rowPkt.payload.length < 9) {
        break;
      }
      if (rowPkt.payload[0] === 0xff) {
        const errMsg = dec.decode(rowPkt.payload.slice(9));
        throw new Error('Row Error: ' + errMsg);
      }

      let off = 0;
      const rowObj = {};
      for (let c = 0; c < colCount; c++) {
        const valInfo = MySqlDriver.readLenEncStr(rowPkt.payload, off, dec);
        rowObj[columns[c]] = valInfo.str;
        off = valInfo.next;
      }
      rows.push(rowObj);
    }

    return { rows, columns };
  }

  close() {
    try {
      if (this.socket) {
        this.writePacket(0, new Uint8Array([0x01])); // COM_QUIT
        this.socket.end();
      }
    } catch {}
  }
}

function sqlEsc(val) {
  if (val === null || val === undefined) return "''";
  return "'" + String(val).replace(/\\/g, "\\\\").replace(/'/g, "''") + "'";
}

function sqlNum(val) {
  if (val === null || val === undefined || val === '') return '0';
  const cleaned = String(val).replace(/,/g, '').trim();
  const n = Number(cleaned);
  return Number.isFinite(n) ? String(n) : '0';
}

function sqlEscNullable(val) {
  if (val === null || val === undefined) return 'NULL';
  return sqlEsc(val);
}

function sqlNumNullable(val) {
  if (val === null || val === undefined || val === '') return 'NULL';
  return sqlNum(val);
}

const DATA70_CHANGE_COLS_DDL = Array.from({ length: 14 }, (_, idx) => {
  const i = idx + 1;
  return `
    change_date_${i} VARCHAR(40) NULL DEFAULT NULL,
    change_pos_${i} VARCHAR(150) NULL DEFAULT NULL,
    change_level_${i} VARCHAR(100) NULL DEFAULT NULL`;
}).join(',');

const SUPER_ADMIN_CID = '3330100466968';

function normalizeSpaces(str) {
  return String(str || '').replace(/[\u00A0\u200B\uFEFF]+/g, ' ').trim().replace(/\s+/g, ' ');
}

function normalizeHospitalShortPrefix(str) {
  return normalizeSpaces(str)
    .replace(/^โรงพยาบาลส่งเสริมสุขภาพตำบล\s*/, 'รพ.สต.')
    .replace(/^รพ\.สต\.บ้านกระแชง(?=\s|$)/, 'รพ.สต.กระแชง')
    .replace(/^รพ\.สต\.บ้านเสลานาก๊อก(?=\s|$)/, 'รพ.สต.บ้านนาก๊อก');
}

function cleanCid13(val) {
  return String(val || '').replace(/[^0-9]/g, '').trim();
}

function isValidThaiCid(val) {
  const d = cleanCid13(val);
  if (d.length !== 13) return false;
  if (/^(\d)\1{12}$/.test(d)) return false; // 0000000000000, 1111111111111 ฯลฯ
  if (/^(110000000000|800000000000|900000000000)/.test(d)) return false; // เลขตัวอย่าง/เลขชั่วคราว
  if (d[0] === '0' || d[0] === '9') return false; // หลักแรกของบัตรประชาชนไทยคือ 1-8
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(d[i]) * (13 - i);
  }
  const checkDigit = (11 - (sum % 11)) % 10;
  return checkDigit === Number(d[12]);
}

function sanitizeImportEmail(rawEmail) {
  const e = String(rawEmail || '').trim();
  if (!e) return '';
  if (/^example\d*@gmail\.com$/i.test(e) || /@example\.(com|org|net)$/i.test(e)) {
    return '';
  }
  return e;
}

function maskCidPdpa(val) {
  const s = String(val ?? '').trim();
  if (!s) return '';
  const d = cleanCid13(s);
  if (d.length === 13) {
    return `${d.slice(0, 3)}XXXXX${d.slice(8, 11)}XX`;
  }
  return s;
}

function resolveEffectiveMaskCid(auth, body, url) {
  // เฉพาะ Super Admin เท่านั้นที่เลือกส่งออกแบบไม่ปิดบังเลข 13 หลักได้; สิทธิ์อื่นบังคับปิดบังเสมอ (PDPA)
  if (!auth?.status?.isSuperAdmin) return true;
  const raw = body?.mask_cid !== undefined ? body.mask_cid : url?.searchParams?.get('mask_cid');
  if (raw === false || raw === 'false' || raw === '0' || raw === 0) return false;
  return true;
}

const THAI_MONTH_MAP_API = {
  'ม.ค.': 1, 'มกราคม': 1, 'มค': 1,
  'ก.พ.': 2, 'กุมภาพันธ์': 2, 'กพ': 2,
  'มี.ค.': 3, 'มีนาคม': 3, 'มีค': 3,
  'เม.ย.': 4, 'เมษายน': 4, 'เมย': 4,
  'พ.ค.': 5, 'พฤษภาคม': 5, 'พค': 5,
  'มิ.ย.': 6, 'มิถุนายน': 6, 'มิย': 6,
  'ก.ค.': 7, 'กรกฎาคม': 7, 'กค': 7,
  'ส.ค.': 8, 'สิงหาคม': 8, 'สค': 8,
  'ก.ย.': 9, 'กันยายน': 9, 'กย': 9,
  'ต.ค.': 10, 'ตุลาคม': 10, 'ตค': 10,
  'พ.ย.': 11, 'พฤศจิกายน': 11, 'พย': 11,
  'ธ.ค.': 12, 'ธันวาคม': 12, 'ธค': 12
};

function isValidBeCalendarDate(beYear, month, day) {
  if (!Number.isInteger(beYear) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (beYear < 2400 || beYear > 2700) return false;
  if (month < 1 || month > 12) return false;
  const ceYear = beYear - 543;
  const maxDay = new Date(Date.UTC(ceYear, month, 0)).getUTCDate();
  return day >= 1 && day <= maxDay;
}

function formatThaiDateISO(rawVal) {
  const raw = String(rawVal ?? '').trim();
  if (!raw || raw === '-' || raw === 'ไม่มี' || raw === '0000-00-00') return '';

  const s = raw.replace(/[T\s]\d{1,2}:\d{2}(:\d{2})?(\.\d+)?Z?$/i, '').trim();
  const pad2 = (n) => String(n).padStart(2, '0');
  const toBeYear = (y) => {
    if (y >= 2400 && y <= 2700) return y;
    if (y >= 1900 && y <= 2150) return y + 543;
    if (y >= 0 && y <= 99) return (y <= 39 ? 2000 + y : 1900 + y) + 543;
    return y;
  };

  // 1. YYYY-MM-DD / YYYY/MM/DD / YYYY.MM.DD
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    const y = toBeYear(parseInt(m[1], 10));
    const mo = parseInt(m[2], 10);
    const d = parseInt(m[3], 10);
    if (isValidBeCalendarDate(y, mo, d)) return `${y}-${pad2(mo)}-${pad2(d)}`;
    return raw;
  }

  // 2. 8 consecutive digits: YYYYMMDD (พ.ศ./ค.ศ.) or DDMMYYYY
  m = s.match(/^(\d{8})$/);
  if (m) {
    const digits = m[1];
    const yHead = parseInt(digits.slice(0, 4), 10);
    const mMid = parseInt(digits.slice(4, 6), 10);
    const dTail = parseInt(digits.slice(6, 8), 10);
    if ((yHead >= 2400 && yHead <= 2700) || (yHead >= 1900 && yHead <= 2150)) {
      const yBe = toBeYear(yHead);
      if (isValidBeCalendarDate(yBe, mMid, dTail)) return `${yBe}-${pad2(mMid)}-${pad2(dTail)}`;
    }
    const dHead = parseInt(digits.slice(0, 2), 10);
    const mHead = parseInt(digits.slice(2, 4), 10);
    const yTail = parseInt(digits.slice(4, 8), 10);
    if ((yTail >= 2400 && yTail <= 2700) || (yTail >= 1900 && yTail <= 2150)) {
      const yBe = toBeYear(yTail);
      if (isValidBeCalendarDate(yBe, mHead, dHead)) return `${yBe}-${pad2(mHead)}-${pad2(dHead)}`;
    }
    return raw;
  }

  // 3. DD/MM/YYYY or D/M/YYYY (4-digit year at end)
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) {
    let p1 = parseInt(m[1], 10);
    let p2 = parseInt(m[2], 10);
    const y = toBeYear(parseInt(m[3], 10));
    let d = p1;
    let mo = p2;
    if (p1 <= 12 && p2 > 12) {
      mo = p1;
      d = p2;
    }
    if (isValidBeCalendarDate(y, mo, d)) return `${y}-${pad2(mo)}-${pad2(d)}`;
    return raw;
  }

  // 4. M/D/YY (Excel US short date e.g. 10/2/22 -> 2565-10-02) or D/M/YY if first > 12
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2})$/);
  if (m) {
    const p1 = parseInt(m[1], 10);
    const p2 = parseInt(m[2], 10);
    const y = toBeYear(parseInt(m[3], 10));
    let mo = p1;
    let d = p2;
    if (p1 > 12 && p2 <= 12) {
      d = p1;
      mo = p2;
    }
    if (isValidBeCalendarDate(y, mo, d)) return `${y}-${pad2(mo)}-${pad2(d)}`;
    return raw;
  }

  // 5. Thai text date e.g. 2 ต.ค. 2565 or 11 มีนาคม 2518
  m = s.match(/^(\d{1,2})\s+([^\d\s]+)\s+(\d{2,4})$/);
  if (m) {
    const d = parseInt(m[1], 10);
    const mo = THAI_MONTH_MAP_API[m[2].trim()];
    const y = toBeYear(parseInt(m[3], 10));
    if (mo && isValidBeCalendarDate(y, mo, d)) return `${y}-${pad2(mo)}-${pad2(d)}`;
  }

  // 6. Excel serial date number (e.g. 44836 -> 2022-10-02 -> 2565-10-02)
  if (/^\d{5}$/.test(s)) {
    const serial = parseInt(s, 10);
    if (serial >= 18000 && serial <= 60000) {
      const dt = new Date(Date.UTC(1899, 11, 30) + serial * 86400000);
      const y = dt.getUTCFullYear() + 543;
      const mo = dt.getUTCMonth() + 1;
      const d = dt.getUTCDate();
      if (isValidBeCalendarDate(y, mo, d)) return `${y}-${pad2(mo)}-${pad2(d)}`;
    }
  }

  return raw;
}

function standardizeData70RecordDates(row) {
  if (!row || typeof row !== 'object') return row;
  const out = { ...row };
  if ('birth_date' in out) out.birth_date = formatThaiDateISO(out.birth_date);
  if ('transfer_date' in out) out.transfer_date = formatThaiDateISO(out.transfer_date);
  if ('first_appoint_date' in out) out.first_appoint_date = formatThaiDateISO(out.first_appoint_date);
  if ('employment_status_date' in out) out.employment_status_date = formatThaiDateISO(out.employment_status_date);
  for (let i = 1; i <= 14; i++) {
    const k = `change_date_${i}`;
    if (k in out) out[k] = formatThaiDateISO(out[k]);
  }
  return out;
}

async function ensureTempMaintenanceTable(db) {
  if (_ensuredTablesCache.tempMaint) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS temp_maintenance_personnel (
      cid VARCHAR(13) NOT NULL,
      sml_seq INT DEFAULT 0,
      hname VARCHAR(255) DEFAULT '',
      sml_size VARCHAR(10) DEFAULT '',
      personnel_type VARCHAR(100) NOT NULL DEFAULT '',
      contract_type VARCHAR(80) DEFAULT '',
      wage_pay_type VARCHAR(40) DEFAULT '',
      contract_start_date VARCHAR(40) DEFAULT '',
      contract_end_date VARCHAR(40) DEFAULT '',
      contract_status VARCHAR(60) DEFAULT 'ยังอยู่ในสัญญา (ปกติ)',
      contract_end_reason VARCHAR(255) DEFAULT '',
      resign_date VARCHAR(40) DEFAULT '',
      fullname VARCHAR(255) DEFAULT '',
      birth_date VARCHAR(40) DEFAULT '',
      phone VARCHAR(50) DEFAULT '',
      email VARCHAR(150) DEFAULT '',
      bank_account VARCHAR(50) DEFAULT '',
      current_position VARCHAR(150) DEFAULT '',
      current_level VARCHAR(100) DEFAULT '',
      work_group VARCHAR(100) DEFAULT '',
      position_no VARCHAR(100) NULL DEFAULT NULL,
      edu_degree VARCHAR(150) DEFAULT '',
      edu_major VARCHAR(255) DEFAULT '',
      salary DECIMAL(12,2) DEFAULT 0,
      allowance DECIMAL(12,2) NULL DEFAULT NULL,
      ch11_allowance DECIMAL(12,2) DEFAULT 0,
      total_income DECIMAL(12,2) DEFAULT 0,
      employment_status VARCHAR(80) DEFAULT '',
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (cid),
      INDEX idx_tmp_sml (sml_seq),
      INDEX idx_tmp_ptype (personnel_type),
      INDEX idx_tmp_pos (current_position)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_general_ci;
  `);
  _ensuredTablesCache.tempMaint = true;
}

async function syncTempMaintenanceTable(db, row) {
  const cid = cleanCid13(row.cid || '');
  if (cid.length !== 13) return;
  await ensureTempMaintenanceTable(db);
  const ptype = normalizePersonnelType(row.personnel_type, row.current_position);
  if (!isTempMaintenanceType(ptype)) {
    try {
      await db.query(`DELETE FROM temp_maintenance_personnel WHERE TRIM(cid) = ${sqlEsc(cid)};`);
    } catch (_) {}
    return;
  }
  await db.query(`
    INSERT INTO temp_maintenance_personnel (
      cid, sml_seq, hname, sml_size, personnel_type, contract_type, wage_pay_type,
      contract_start_date, contract_end_date, contract_status, contract_end_reason, resign_date,
      fullname, birth_date, phone, email, bank_account,
      current_position, current_level, work_group, position_no, edu_degree, edu_major,
      salary, allowance, ch11_allowance, total_income, employment_status
    ) VALUES (
      ${sqlEsc(cid)},
      ${Number(row.sml_seq || 0)},
      ${sqlEsc(normalizeSpaces(row.hname || ''))},
      ${sqlEsc(String(row.sml_size || '').trim().toUpperCase())},
      ${sqlEsc(ptype)},
      ${sqlEsc(String(row.contract_type || '').trim())},
      ${sqlEsc(String(row.wage_pay_type || '').trim())},
      ${sqlEsc(String(row.contract_start_date || '').trim())},
      ${sqlEsc(String(row.contract_end_date || '').trim())},
      ${sqlEsc(String(row.contract_status || 'ยังอยู่ในสัญญา (ปกติ)').trim())},
      ${sqlEsc(String(row.contract_end_reason || '').trim())},
      ${sqlEsc(String(row.resign_date || '').trim())},
      ${sqlEsc(normalizeSpaces(row.fullname || ''))},
      ${sqlEsc(String(row.birth_date || '').trim())},
      ${sqlEsc(String(row.phone || '').trim())},
      ${sqlEsc(String(row.email || '').trim())},
      ${sqlEsc(String(row.bank_account || '').trim())},
      ${sqlEsc(String(row.current_position || '').trim())},
      ${sqlEsc(String(row.current_level || '').trim())},
      ${sqlEsc(String(row.work_group || '').trim())},
      ${sqlEscNullable(row.position_no ? String(row.position_no).trim() : null)},
      ${sqlEsc(String(row.edu_degree || '').trim())},
      ${sqlEsc(String(row.edu_major || '').trim())},
      ${sqlNum(row.salary || 0)},
      NULL,
      ${sqlNum(row.ch11_allowance || 0)},
      ${sqlNum(row.total_income || 0)},
      ${sqlEsc(String(row.employment_status || '').trim())}
    )
    ON DUPLICATE KEY UPDATE
      sml_seq = VALUES(sml_seq),
      hname = VALUES(hname),
      sml_size = VALUES(sml_size),
      personnel_type = VALUES(personnel_type),
      contract_type = VALUES(contract_type),
      wage_pay_type = VALUES(wage_pay_type),
      contract_start_date = VALUES(contract_start_date),
      contract_end_date = VALUES(contract_end_date),
      contract_status = VALUES(contract_status),
      contract_end_reason = VALUES(contract_end_reason),
      resign_date = VALUES(resign_date),
      fullname = VALUES(fullname),
      birth_date = VALUES(birth_date),
      phone = VALUES(phone),
      email = VALUES(email),
      bank_account = VALUES(bank_account),
      current_position = VALUES(current_position),
      current_level = VALUES(current_level),
      work_group = VALUES(work_group),
      position_no = VALUES(position_no),
      edu_degree = VALUES(edu_degree),
      edu_major = VALUES(edu_major),
      salary = VALUES(salary),
      allowance = VALUES(allowance),
      ch11_allowance = VALUES(ch11_allowance),
      total_income = VALUES(total_income),
      employment_status = VALUES(employment_status);
  `);
}

async function ensureAdminUsersTable(db) {
  if (_ensuredTablesCache.adminUsers) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS admin_users (
      cid VARCHAR(13) PRIMARY KEY,
      fullname VARCHAR(255) DEFAULT '',
      role VARCHAR(50) DEFAULT 'admin',
      granted_by VARCHAR(13) DEFAULT '',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_general_ci;
  `);

  // กำหนดให้เลขประชาชน 3330100466968 เป็น Super Admin หลักของระบบเสมอ (Root Admin ที่ไม่สามารถลบออกได้)
  let rootName = 'นายธนโชติ ดวงตะวัน';
  try {
    const qRoot = await db.query(`
      SELECT COALESCE(
        (SELECT NULLIF(TRIM(fullname), '') FROM personnel_data70 WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(SUPER_ADMIN_CID)} COLLATE utf8_general_ci LIMIT 1),
        (SELECT NULLIF(TRIM(nname), '') FROM tbmain WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(SUPER_ADMIN_CID)} COLLATE utf8_general_ci LIMIT 1),
        'นายธนโชติ ดวงตะวัน'
      ) AS fullname;
    `);
    if (qRoot.rows && qRoot.rows[0]?.fullname) {
      rootName = normalizeSpaces(qRoot.rows[0].fullname);
    }
  } catch {}

  await db.query(`
    INSERT INTO admin_users (cid, fullname, role, granted_by)
    VALUES (${sqlEsc(SUPER_ADMIN_CID)}, ${sqlEsc(rootName)}, 'super_admin', ${sqlEsc(SUPER_ADMIN_CID)})
    ON DUPLICATE KEY UPDATE
      role = 'super_admin',
      fullname = CASE WHEN fullname IS NULL OR TRIM(fullname) = '' THEN VALUES(fullname) ELSE fullname END;
  `);
  _ensuredTablesCache.adminUsers = true;
}

async function getAdminStatus(db, rawCid) {
  const cid = cleanCid13(rawCid);
  if (cid.length !== 13) {
    return { isAdmin: false, isSuperAdmin: false, role: 'user', cid: '' };
  }
  if (cid === SUPER_ADMIN_CID) {
    return { isAdmin: true, isSuperAdmin: true, role: 'super_admin', cid };
  }
  // Fast Read-Only Path (#065): อ่านจาก admin_users ตรงๆ ก่อน ห้ามรัน DDL/Write ทุกครั้งตอนเปิดหน้าเว็บ
  let q;
  try {
    q = await db.query(`
      SELECT cid, fullname, role
      FROM admin_users
      WHERE cid = ${sqlEsc(cid)}
      LIMIT 1;
    `);
    _ensuredTablesCache.adminUsers = true;
  } catch (err) {
    await ensureAdminUsersTable(db);
    q = await db.query(`
      SELECT cid, fullname, role
      FROM admin_users
      WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci
      LIMIT 1;
    `);
  }
  if (q.rows && q.rows.length > 0) {
    const r = q.rows[0];
    // นิยามระดับสิทธิ์: เฉพาะ SUPER_ADMIN_CID (3330100466968) เท่านั้นที่เป็น super_admin
    // รายชื่ออื่นในตาราง admin_users จะเป็นสิทธิ์ admin เสมอ
    return {
      isAdmin: true,
      isSuperAdmin: false,
      role: 'admin',
      cid,
      fullname: r.fullname || ''
    };
  }
  return { isAdmin: false, isSuperAdmin: false, role: 'user', cid };
}

// ============================================================================
// Bearer Token (HMAC-SHA256 via Web Crypto) สำหรับยืนยันตัวตนผู้ใช้งานใน API
// ============================================================================
function getAuthTokenSecret(env) {
  return String(env?.AUTH_SECRET || env?.DB_PASS || 'sisaket-payslip-pao-secret-2569');
}

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64u) {
  const padLen = (4 - (b64u.length % 4)) % 4;
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

async function signHmacSha256(dataStr, secret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(dataStr));
  const bytes = new Uint8Array(sigBuf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function createAuthToken(cid, role, env) {
  const clean = cleanCid13(cid);
  const payload = {
    cid: clean,
    role: role || 'user',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + (7 * 24 * 60 * 60) // อายุ 7 วัน
  };
  const bodyB64 = toBase64Url(JSON.stringify(payload));
  const sig = await signHmacSha256(bodyB64, getAuthTokenSecret(env));
  return `${bodyB64}.${sig}`;
}

async function verifyAuthToken(token, env) {
  try {
    const raw = String(token || '').trim();
    const parts = raw.split('.');
    if (parts.length !== 2) return null;
    const [bodyB64, sig] = parts;
    if (!bodyB64 || !sig) return null;
    const expectedSig = await signHmacSha256(bodyB64, getAuthTokenSecret(env));
    if (sig !== expectedSig) return null;
    const payload = JSON.parse(fromBase64Url(bodyB64));
    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.exp && nowSec > Number(payload.exp)) return null;
    const cid = cleanCid13(payload.cid || '');
    if (cid.length !== 13) return null;
    return { cid, role: String(payload.role || 'user') };
  } catch {
    return null;
  }
}

async function verifyBearerFromRequest(request, env) {
  try {
    const authHeader = request?.headers?.get('authorization') || request?.headers?.get('Authorization') || '';
    const m = String(authHeader).match(/^Bearer\s+(.+)$/i);
    if (!m || !m[1]) return null;
    return await verifyAuthToken(m[1].trim(), env);
  } catch {
    return null;
  }
}

function extractActorCid(body, url) {
  const tokenCid = cleanCid13(body._token_cid || '');
  const reqCid = cleanCid13(body.requester_cid || url.searchParams.get('requester_cid') || '');
  const admCid = cleanCid13(body.admin_cid || url.searchParams.get('admin_cid') || '');
  if (tokenCid) {
    return tokenCid;
  }
  if (reqCid && admCid && reqCid !== admCid) {
    return '';
  }
  return reqCid || admCid;
}

async function requireAdminAuth(db, body, url, corsHeaders) {
  const adminCid = extractActorCid(body, url);
  const status = await getAdminStatus(db, adminCid);
  if (!status.isAdmin) {
    return {
      ok: false,
      adminCid,
      status,
      response: new Response(JSON.stringify({
        success: false,
        code: 'FORBIDDEN',
        message: '⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น'
      }), { status: 403, headers: corsHeaders })
    };
  }
  return { ok: true, adminCid, status };
}

async function requireSuperAdminAuth(db, body, url, corsHeaders, customMessage) {
  const actorCid = extractActorCid(body, url);
  const status = await getAdminStatus(db, actorCid);
  if (actorCid !== SUPER_ADMIN_CID || !status.isSuperAdmin) {
    return {
      ok: false,
      adminCid: actorCid,
      status,
      response: new Response(JSON.stringify({
        success: false,
        code: 'FORBIDDEN',
        message: customMessage || '⛔ เฉพาะ Super Admin เท่านั้นที่มีสิทธิ์ดำเนินการนี้'
      }), { status: 403, headers: corsHeaders })
    };
  }
  return { ok: true, adminCid: actorCid, status };
}

// ============================================================================
// ระบบตรวจสอบสิทธิ์ ผอ.รพ.สต. / รักษาการ ผอ.รพ.สต. และตารางข้อมูลทั่วไป รพ.สต.
// ============================================================================
async function ensureHospitalProfileTable(db) {
  if (_ensuredTablesCache.hospitalProfile) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS tb_hospital_profile (
      sml_seq INT NOT NULL PRIMARY KEY,
      hoscode VARCHAR(10) DEFAULT '',
      hosp_short_name VARCHAR(255) DEFAULT '',
      hname VARCHAR(255) DEFAULT '',
      sml_size VARCHAR(10) DEFAULT '',
      address_no VARCHAR(255) DEFAULT '',
      tam1 VARCHAR(120) DEFAULT '',
      amp1 VARCHAR(120) DEFAULT '',
      provine1 VARCHAR(120) DEFAULT 'จ.ศรีสะเกษ',
      zipcode VARCHAR(10) DEFAULT '',
      phone VARCHAR(80) DEFAULT '',
      email VARCHAR(150) DEFAULT '',
      line_or_facebook VARCHAR(255) DEFAULT '',
      director_name VARCHAR(255) DEFAULT '',
      director_phone VARCHAR(60) DEFAULT '',
      service_hours VARCHAR(255) DEFAULT 'จันทร์–ศุกร์ 08.30–16.30 น.',
      population_served INT DEFAULT 0,
      villages_count INT DEFAULT 0,
      latitude VARCHAR(40) DEFAULT '',
      longitude VARCHAR(40) DEFAULT '',
      remark TEXT,
      updated_by_cid VARCHAR(13) DEFAULT '',
      updated_by_name VARCHAR(255) DEFAULT '',
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_general_ci;
  `);
  _ensuredTablesCache.hospitalProfile = true;
}

function isDirectorTitleText(str) {
  const s = String(str || '').trim();
  if (!s) return false;
  return /ผอ\.?\s*รพ\.?\s*สต|ผู้อำนวยการโรงพยาบาลส่งเสริม|รักษาการ.*ผอ|รักษาการ.*ผู้อำนวยการ/i.test(s);
}

async function getDirectorScope(db, rawCid) {
  const cid = cleanCid13(rawCid || '');
  const empty = {
    isDirector: false,
    isActing: false,
    roleLabel: '',
    smlSeq: 0,
    hname: '',
    hosp1: '',
    tam1: '',
    amp1: '',
    provine1: 'จ.ศรีสะเกษ',
    hoscode: '',
    source: ''
  };
  if (cid.length !== 13) return empty;

  let isDirector = false;
  let isActing = false;
  let smlSeq = 0;
  let hname = '';
  let hosp1 = '';
  let tam1 = '';
  let amp1 = '';
  let provine1 = 'จ.ศรีสะเกษ';
  let hoscode = '';
  let source = '';
  let personFullname = '';

  // 1. ตรวจสอบจาก personnel_data70 (มี work_group = 'ผอ.รพ.สต.' และ sml_seq ชัดเจน)
  try {
    const qD70 = await db.query(`
      SELECT sml_seq, TRIM(IFNULL(hname,'')) AS hname, TRIM(IFNULL(fullname,'')) AS fullname,
             TRIM(IFNULL(work_group,'')) AS wg, TRIM(IFNULL(current_position,'')) AS cpos,
             TRIM(IFNULL(employment_status_note,'')) AS note
      FROM personnel_data70
      WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci
      LIMIT 1;
    `);
    const r = qD70.rows && qD70.rows[0];
    if (r) {
      if (Number(r.sml_seq) > 0) smlSeq = Number(r.sml_seq);
      if (r.hname) hname = normalizeSpaces(r.hname);
      if (r.fullname) personFullname = normalizeSpaces(r.fullname);
      if (isDirectorTitleText(r.wg) || isDirectorTitleText(r.cpos) || isDirectorTitleText(r.note)) {
        isDirector = true;
        source = 'personnel_data70';
        if (/รักษาการ/.test(`${r.wg} ${r.cpos} ${r.note}`)) isActing = true;
      }
    }
  } catch (_) {}

  // 2. ตรวจสอบจาก manpower_framework (ตำแหน่ง ผอ.รพ.สต. ที่ครองโดยตรง หรือ รักษาการใน acting_note)
  try {
    const qMf = await db.query(`
      SELECT sml_seq, TRIM(IFNULL(hname,'')) AS hname, TRIM(IFNULL(work_group,'')) AS wg,
             TRIM(IFNULL(framework_position,'')) AS fpos, TRIM(IFNULL(assigned_cid,'')) AS acid,
             TRIM(IFNULL(acting_note,'')) AS acting_note
      FROM manpower_framework
      WHERE (work_group LIKE '%ผอ%' OR framework_position LIKE '%ผู้อำนวยการ%')
        AND (
          TRIM(assigned_cid) COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci
          ${personFullname ? `OR acting_note LIKE ${sqlEsc('%' + personFullname + '%')}` : ''}
        )
      LIMIT 1;
    `);
    const m = qMf.rows && qMf.rows[0];
    if (m) {
      isDirector = true;
      if (Number(m.sml_seq) > 0) smlSeq = Number(m.sml_seq);
      if (m.hname) hname = normalizeSpaces(m.hname);
      if (/รักษาการ/.test(m.acting_note || '') || cleanCid13(m.acid) !== cid) isActing = true;
      source = source || 'manpower_framework';
    }
  } catch (_) {}

  // 3. ตรวจสอบจากตาราง person (nposit ที่มี ผอ.รพ.สต. / รักษาการ ผอ.รพ.สต. และดึง hosp1/tam1/amp1/hoscode)
  try {
    const qPs = await db.query(`
      SELECT TRIM(IFNULL(nname,'')) AS nname, TRIM(IFNULL(nposit,'')) AS nposit,
             TRIM(IFNULL(hosp1,'')) AS hosp1, TRIM(IFNULL(tam1,'')) AS tam1,
             TRIM(IFNULL(amp1,'')) AS amp1, TRIM(IFNULL(provine1,'')) AS provine1,
             TRIM(IFNULL(hoscode,'')) AS hoscode
      FROM person
      WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci
      LIMIT 1;
    `);
    const p = qPs.rows && qPs.rows[0];
    if (p) {
      if (!personFullname && p.nname) personFullname = normalizeSpaces(p.nname);
      if (p.hosp1) hosp1 = normalizeSpaces(p.hosp1);
      if (p.tam1) tam1 = normalizeSpaces(p.tam1);
      if (p.amp1) amp1 = normalizeSpaces(p.amp1);
      if (p.provine1) provine1 = normalizeSpaces(p.provine1);
      if (p.hoscode && p.hoscode !== '00000') hoscode = String(p.hoscode).trim();
      if (isDirectorTitleText(p.nposit)) {
        isDirector = true;
        if (/รักษาการ/.test(p.nposit)) isActing = true;
        source = source || 'person';
      }
    }
  } catch (_) {}

  // 4. ตรวจสอบจากตาราง tbmain (nposit ที่มี ผอ.รพ.สต. / ผู้อำนวยการ / รักษาการ ผอ.)
  try {
    const qTb = await db.query(`
      SELECT TRIM(IFNULL(nname,'')) AS nname, TRIM(IFNULL(nposit,'')) AS nposit
      FROM tbmain
      WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci
      LIMIT 1;
    `);
    const t = qTb.rows && qTb.rows[0];
    if (t && isDirectorTitleText(t.nposit)) {
      isDirector = true;
      if (/รักษาการ/.test(t.nposit)) isActing = true;
      source = source || 'tbmain';
    }
  } catch (_) {}

  if (!isDirector) return empty;

  // หากยังไม่มี smlSeq แต่มี hosp1 ลองหาจาก personnel_data70 ที่ชื่อ รพ.สต. ตรงกัน
  if (!smlSeq && hosp1) {
    try {
      const qFindSeq = await db.query(`
        SELECT sml_seq, TRIM(IFNULL(hname,'')) AS hname
        FROM personnel_data70
        WHERE sml_seq > 0 AND hname LIKE ${sqlEsc('%' + hosp1 + '%')}
        LIMIT 1;
      `);
      const fs = qFindSeq.rows && qFindSeq.rows[0];
      if (fs && Number(fs.sml_seq) > 0) {
        smlSeq = Number(fs.sml_seq);
        if (!hname && fs.hname) hname = normalizeSpaces(fs.hname);
      }
    } catch (_) {}
  }

  // หากยังไม่มี hosp1 แต่มี smlSeq ลองดึงจาก person ที่เชื่อมผ่าน personnel_data70
  if (!hosp1 && smlSeq > 0) {
    try {
      const qH = await db.query(`
        SELECT TRIM(IFNULL(p.hosp1,'')) AS hosp1, TRIM(IFNULL(p.tam1,'')) AS tam1,
               TRIM(IFNULL(p.amp1,'')) AS amp1, TRIM(IFNULL(p.provine1,'')) AS provine1,
               TRIM(IFNULL(p.hoscode,'')) AS hoscode
        FROM personnel_data70 d
        INNER JOIN person p ON TRIM(d.cid) COLLATE utf8_general_ci = TRIM(p.idno) COLLATE utf8_general_ci
        WHERE d.sml_seq = ${smlSeq} AND p.hosp1 IS NOT NULL AND TRIM(p.hosp1) <> ''
        LIMIT 1;
      `);
      const hr = qH.rows && qH.rows[0];
      if (hr) {
        hosp1 = normalizeSpaces(hr.hosp1 || '');
        if (!tam1 && hr.tam1) tam1 = normalizeSpaces(hr.tam1);
        if (!amp1 && hr.amp1) amp1 = normalizeSpaces(hr.amp1);
        if (hr.provine1) provine1 = normalizeSpaces(hr.provine1);
        if (!hoscode && hr.hoscode && hr.hoscode !== '00000') hoscode = String(hr.hoscode).trim();
      }
    } catch (_) {}
  }

  if (!hname && hosp1) hname = normalizeSpaces([hosp1, tam1, amp1].filter(Boolean).join(' '));
  if (!smlSeq && !hosp1) return empty; // ไม่ทราบหน่วยบริการสังกัด -> ไม่อนุญาตเพื่อความปลอดภัย

  return {
    isDirector: true,
    isActing,
    roleLabel: isActing ? 'รักษาการ ผอ.รพ.สต.' : 'ผอ.รพ.สต.',
    smlSeq,
    hname,
    hosp1,
    tam1,
    amp1,
    provine1: provine1 || 'จ.ศรีสะเกษ',
    hoscode,
    source
  };
}

async function isStaffInDirectorScope(db, rawTargetCid, scope) {
  const targetCid = cleanCid13(rawTargetCid || '');
  if (targetCid.length !== 13 || !scope || !scope.isDirector) return false;
  if (scope.smlSeq > 0) {
    try {
      const q1 = await db.query(`SELECT 1 FROM personnel_data70 WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(targetCid)} COLLATE utf8_general_ci AND sml_seq = ${scope.smlSeq} LIMIT 1;`);
      if (q1.rows && q1.rows.length > 0) return true;
    } catch (_) {}
    try {
      const q2 = await db.query(`SELECT 1 FROM manpower_framework WHERE TRIM(assigned_cid) COLLATE utf8_general_ci = ${sqlEsc(targetCid)} COLLATE utf8_general_ci AND sml_seq = ${scope.smlSeq} LIMIT 1;`);
      if (q2.rows && q2.rows.length > 0) return true;
    } catch (_) {}
  }
  if (scope.hosp1) {
    try {
      const q3 = await db.query(`SELECT 1 FROM person WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(targetCid)} COLLATE utf8_general_ci AND (TRIM(hosp1) COLLATE utf8_general_ci = ${sqlEsc(scope.hosp1)} COLLATE utf8_general_ci ${scope.hname ? `OR TRIM(hosp1) COLLATE utf8_general_ci = ${sqlEsc(scope.hname)} COLLATE utf8_general_ci` : ''}) LIMIT 1;`);
      if (q3.rows && q3.rows.length > 0) return true;
    } catch (_) {}
  }
  return false;
}

// ============================================================================
// ระบบบันทึกประวัติการใช้งานแอดมิน (Admin Audit Log - Append-Only)
// ============================================================================
async function ensureAdminAuditLogTable(db) {
  if (_ensuredTablesCache.auditLog) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS admin_audit_log (
      id INT AUTO_INCREMENT PRIMARY KEY,
      action_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      actor_cid VARCHAR(13) DEFAULT '',
      actor_name VARCHAR(255) DEFAULT '',
      actor_role VARCHAR(30) DEFAULT 'user',
      action_type VARCHAR(50) DEFAULT '',
      target_cid VARCHAR(13) DEFAULT '',
      target_name VARCHAR(255) DEFAULT '',
      changed_fields TEXT,
      ip_address VARCHAR(100) DEFAULT '',
      INDEX idx_audit_time (action_time),
      INDEX idx_audit_actor (actor_cid),
      INDEX idx_audit_target (target_cid),
      INDEX idx_audit_action (action_type)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_general_ci;
  `);
  _ensuredTablesCache.auditLog = true;
}

function extractClientIp(request) {
  try {
    const h = request && request.headers;
    if (!h) return '';
    const cfIp = h.get('cf-connecting-ip');
    const xff = h.get('x-forwarded-for');
    const realIp = h.get('x-real-ip') || h.get('true-client-ip');
    let ip = cfIp || (xff ? xff.split(',')[0] : '') || realIp || '';
    ip = String(ip || '').trim().replace(/^::ffff:/, '');
    return ip.slice(0, 100);
  } catch {
    return '';
  }
}

async function resolvePersonNameByCid(db, rawCid, fallbackName = '') {
  const cid = cleanCid13(rawCid);
  const fb = normalizeSpaces(fallbackName || '');
  if (cid.length !== 13) return fb;
  try {
    const q = await db.query(`
      SELECT COALESCE(
        (SELECT NULLIF(TRIM(fullname), '') FROM personnel_data70 WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci LIMIT 1),
        (SELECT NULLIF(TRIM(nname), '') FROM tbmain WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci LIMIT 1),
        (SELECT NULLIF(TRIM(fullname), '') FROM admin_users WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci LIMIT 1),
        ${sqlEsc(fb)}
      ) AS fullname;
    `);
    const found = normalizeSpaces(q.rows && q.rows[0] ? q.rows[0].fullname : '');
    return found || fb;
  } catch {
    return fb;
  }
}

function formatAuditNum(val) {
  const n = Number(String(val ?? 0).replace(/,/g, ''));
  if (!Number.isFinite(n)) return '0';
  const hasDec = Math.abs(n - Math.round(n)) > 0.0001;
  return n.toLocaleString('en-US', {
    minimumFractionDigits: hasDec ? 2 : 0,
    maximumFractionDigits: 2
  });
}

function formatAuditTimeBE(mysqlDt) {
  const s = String(mysqlDt || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2}:\d{2})/);
  if (!m) return s || '-';
  const beYear = Number(m[1]) + 543;
  return `${m[3]}/${m[2]}/${beYear} ${m[4]}`;
}

const DATA70_AUDIT_FIELD_SPECS = (() => {
  const specs = [
    { key: 'seq_no', label: 'ลำดับ', type: 'int' },
    { key: 'sml_seq', label: 'ลำดับ SML', type: 'int' },
    { key: 'hname', label: 'ชื่อ รพ.สต.', type: 'text' },
    { key: 'sml_size', label: 'ขนาด SML', type: 'text' },
    { key: 'bank_account', label: 'เลขบัญชีธนาคาร', type: 'text' },
    { key: 'fullname', label: 'ชื่อ-สกุล', type: 'text' },
    { key: 'birth_date', label: 'วันเดือนปีเกิด', type: 'date' },
    { key: 'transfer_date', label: 'วันรับโอน/ย้าย', type: 'date' },
    { key: 'current_position', label: 'ตำแหน่งปัจจุบัน', type: 'text' },
    { key: 'current_level', label: 'ระดับปัจจุบัน', type: 'text' },
    { key: 'work_group', label: 'กลุ่มงาน', type: 'text' },
    { key: 'position_no', label: 'เลขตำแหน่ง', type: 'text' },
    { key: 'edu_degree', label: 'วุฒิการศึกษา', type: 'text' },
    { key: 'edu_major', label: 'สาขาวิชาเอก', type: 'text' },
    { key: 'salary', label: 'เงินเดือน', type: 'money' },
    { key: 'allowance', label: 'ค่าตอบแทน/เงินประจำตำแหน่ง', type: 'money' },
    { key: 'position_allowance', label: 'ค่าตอบแทนนอกเหนือเงินเดือน', type: 'money' },
    { key: 'pts_allowance', label: 'เงิน พ.ต.ส.', type: 'money' },
    { key: 'psr_allowance', label: 'เงิน พ.ส.ร.', type: 'money' },
    { key: 'house_rent', label: 'ค่าเช่าบ้าน', type: 'money' },
    { key: 'child_tuition', label: 'ค่าเล่าเรียนบุตรรวม', type: 'money' },
    { key: 'gpf_member', label: 'สมาชิก กบข./กสจ.', type: 'text' },
    { key: 'gpf_amount', label: 'เงินสะสม กบข./กสจ.', type: 'money' },
    { key: 'ch11_allowance', label: 'เงิน ฉ.11', type: 'money' },
    { key: 'total_income', label: 'รวมรายรับ', type: 'money' },
    { key: 'coop_member', label: 'สมาชิกสหกรณ์', type: 'text' },
    { key: 'first_appoint_date', label: 'วันบรรจุครั้งแรก', type: 'date' },
    { key: 'first_position', label: 'ตำแหน่งแรกบรรจุ', type: 'text' },
    { key: 'first_level', label: 'ระดับแรกบรรจุ', type: 'text' },
    { key: 'transfer_type', label: 'ประเภทการถ่ายโอน', type: 'text' },
    { key: 'phone', label: 'เบอร์โทรศัพท์', type: 'text' },
    { key: 'email', label: 'อีเมล', type: 'text' },
    { key: 'child1_school_type', label: 'บุตรคนที่ 1 ประเภทสถานศึกษา', type: 'text' },
    { key: 'child1_grade', label: 'บุตรคนที่ 1 ระดับชั้น', type: 'text' },
    { key: 'child1_tuition', label: 'บุตรคนที่ 1 ค่าเล่าเรียน', type: 'money' },
    { key: 'child2_school_type', label: 'บุตรคนที่ 2 ประเภทสถานศึกษา', type: 'text' },
    { key: 'child2_grade', label: 'บุตรคนที่ 2 ระดับชั้น', type: 'text' },
    { key: 'child2_tuition', label: 'บุตรคนที่ 2 ค่าเล่าเรียน', type: 'money' },
    { key: 'child3_school_type', label: 'บุตรคนที่ 3 ประเภทสถานศึกษา', type: 'text' },
    { key: 'child3_grade', label: 'บุตรคนที่ 3 ระดับชั้น', type: 'text' },
    { key: 'child3_tuition', label: 'บุตรคนที่ 3 ค่าเล่าเรียน', type: 'money' },
    { key: 'employment_status', label: 'สถานะการดำรงตำแหน่ง', type: 'text' },
    { key: 'employment_status_date', label: 'วันที่มีผลสถานะ', type: 'date' },
    { key: 'employment_status_note', label: 'หมายเหตุสถานะ', type: 'text' }
  ];
  for (let i = 1; i <= 14; i++) {
    specs.push(
      { key: `change_date_${i}`, label: `ปรับตำแหน่งครั้งที่ ${i} (วันที่)`, type: 'date' },
      { key: `change_pos_${i}`, label: `ปรับตำแหน่งครั้งที่ ${i} (ตำแหน่ง)`, type: 'text' },
      { key: `change_level_${i}`, label: `ปรับตำแหน่งครั้งที่ ${i} (ระดับ)`, type: 'text' }
    );
  }
  return specs;
})();

function buildData70DiffSummary(oldRow, newRow) {
  const diffs = [];
  for (const spec of DATA70_AUDIT_FIELD_SPECS) {
    const rawOld = oldRow ? oldRow[spec.key] : '';
    const rawNew = newRow ? newRow[spec.key] : '';
    if (spec.type === 'money' || spec.type === 'int') {
      const nOld = Number(String(rawOld ?? 0).replace(/,/g, '')) || 0;
      const nNew = Number(String(rawNew ?? 0).replace(/,/g, '')) || 0;
      if (Math.abs(nOld - nNew) > 0.001) {
        diffs.push(`${spec.label}: ${formatAuditNum(nOld)} -> ${formatAuditNum(nNew)}`);
      }
    } else if (spec.type === 'date') {
      const dOld = formatThaiDateISO(rawOld || '');
      const dNew = formatThaiDateISO(rawNew || '');
      if (dOld !== dNew) {
        diffs.push(`${spec.label}: ${dOld || '-'} -> ${dNew || '-'}`);
      }
    } else {
      const sOld = normalizeSpaces(String(rawOld ?? ''));
      const sNew = normalizeSpaces(String(rawNew ?? ''));
      if (sOld !== sNew) {
        diffs.push(`${spec.label}: ${sOld || '-'} -> ${sNew || '-'}`);
      }
    }
  }
  return diffs.length > 0 ? diffs.join(' | ') : 'บันทึกข้อมูลซ้ำ (ไม่มีฟิลด์ที่เปลี่ยนแปลงค่า)';
}

function buildData70AddSummary(newRow) {
  const parts = ['เพิ่มข้อมูลบุคลากรใหม่'];
  if (newRow.hname) parts.push(`สังกัด: ${newRow.hname}`);
  const fullPos = buildFullPosition(newRow.current_position, newRow.current_level);
  if (fullPos) parts.push(`ตำแหน่ง: ${fullPos}`);
  if (newRow.work_group) parts.push(`กลุ่มงาน: ${newRow.work_group}`);
  if (newRow.position_no) parts.push(`เลขตำแหน่ง: ${newRow.position_no}`);
  parts.push(`เงินเดือน: ${formatAuditNum(newRow.salary)}`);
  parts.push(`รวมรายรับ: ${formatAuditNum(newRow.total_income)}`);
  return parts.join(' | ');
}

async function writeAuditLog(db, {
  actorCid = '',
  actorName = '',
  actorRole = 'user',
  actionType = '',
  targetCid = '',
  targetName = '',
  changedFields = '',
  ipAddress = ''
}) {
  try {
    await ensureAdminAuditLogTable(db);
    const cleanActorCid = cleanCid13(actorCid);
    const resolvedActorName = normalizeSpaces(actorName) || await resolvePersonNameByCid(db, cleanActorCid, cleanActorCid || '-');
    const safeRole = ['super_admin', 'admin', 'user'].includes(actorRole) ? actorRole : 'user';
    const safeTargetCid = String(targetCid || '').trim().slice(0, 13);
    const safeTargetName = normalizeSpaces(targetName || '').slice(0, 255);
    const safeAction = String(actionType || '').trim().slice(0, 50);
    const safeChanged = String(changedFields || '').trim().slice(0, 60000);
    const safeIp = String(ipAddress || '').trim().slice(0, 100);

    await db.query(`
      INSERT INTO admin_audit_log (
        actor_cid, actor_name, actor_role, action_type,
        target_cid, target_name, changed_fields, ip_address
      ) VALUES (
        ${sqlEsc(cleanActorCid)},
        ${sqlEsc(resolvedActorName.slice(0, 255))},
        ${sqlEsc(safeRole)},
        ${sqlEsc(safeAction)},
        ${sqlEsc(safeTargetCid)},
        ${sqlEsc(safeTargetName)},
        ${sqlEsc(safeChanged)},
        ${sqlEsc(safeIp)}
      );
    `);
  } catch (err) {
    // ไม่ให้ error ของการเขียน log ไปขัดจังหวะการทำงานหลัก
    console.error('[AuditLog Error]', err?.message || err);
  }
}

// ============================================================================
// ระบบสำรองข้อมูลฐานข้อมูล (Database Backup: SQL Dump & Full Excel Data)
// ============================================================================
function formatBackupTimestampBE(dateObj = new Date()) {
  // คำนวณเวลาประเทศไทย (UTC+7) พร้อมปี พ.ศ. -> เช่น 2569-11-29_1720
  const thMs = dateObj.getTime() + (7 * 60 * 60 * 1000);
  const d = new Date(thMs);
  const beYear = d.getUTCFullYear() + 543;
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mi = String(d.getUTCMinutes()).padStart(2, '0');
  return `${beYear}-${mm}-${dd}_${hh}${mi}`;
}

function sqlDumpValue(val, colType) {
  if (val === null || val === undefined) return 'NULL';
  const t = String(colType || '').toLowerCase();
  const isNumericType = /^(tinyint|smallint|mediumint|int|integer|bigint|decimal|numeric|float|double|real)/.test(t);
  const strVal = String(val);
  if (isNumericType && /^-?\d+(\.\d+)?$/.test(strVal.trim())) {
    return strVal.trim();
  }
  return "'" + strVal
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\0/g, '\\0') + "'";
}

async function buildTableSqlDump(db, tableName) {
  const safeTable = String(tableName || '').replace(/[^a-zA-Z0-9_]/g, '');
  const qCreate = await db.query(`SHOW CREATE TABLE \`${safeTable}\`;`);
  const createRow = qCreate.rows && qCreate.rows[0] ? qCreate.rows[0] : {};
  const rawCreateSql = createRow['Create Table'] || Object.values(createRow)[1] || '';
  const createIfNotExistsSql = rawCreateSql.replace(/^CREATE TABLE\s+/i, 'CREATE TABLE IF NOT EXISTS ');

  const qCols = await db.query(`SHOW COLUMNS FROM \`${safeTable}\`;`);
  const colMeta = (qCols.rows || []).map((c) => ({
    name: c.Field,
    type: c.Type || ''
  }));

  const qData = await db.query(`SELECT * FROM \`${safeTable}\`;`);
  const rows = qData.rows || [];

  const lines = [];
  lines.push(`-- ============================================================================`);
  lines.push(`-- ตาราง: \`${safeTable}\` (จำนวนทั้งหมด ${rows.length} แถว)`);
  lines.push(`-- ============================================================================`);
  if (createIfNotExistsSql) {
    lines.push(`${createIfNotExistsSql};`);
    lines.push('');
  }

  if (rows.length > 0 && colMeta.length > 0) {
    const colListSql = colMeta.map((c) => `\`${c.name}\``).join(', ');
    const batchSize = 50;
    for (let i = 0; i < rows.length; i += batchSize) {
      const slice = rows.slice(i, i + batchSize);
      const tuples = slice.map((row) => {
        const vals = colMeta.map((c) => sqlDumpValue(row[c.name], c.type));
        return `  (${vals.join(', ')})`;
      });
      lines.push(`INSERT INTO \`${safeTable}\` (${colListSql}) VALUES`);
      lines.push(tuples.join(',\n') + ';');
      lines.push('');
    }
  } else {
    lines.push(`-- (ไม่มีข้อมูลในตาราง \`${safeTable}\`)`);
    lines.push('');
  }

  return {
    table: safeTable,
    rowCount: rows.length,
    sql: lines.join('\n')
  };
}

async function ensureManpowerFrameworkTable(db) {
  if (_ensuredTablesCache.manpower) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS manpower_framework (
      id INT AUTO_INCREMENT PRIMARY KEY,
      sml_seq INT NOT NULL DEFAULT 0,
      hname VARCHAR(255) NOT NULL DEFAULT '',
      work_group VARCHAR(100) NOT NULL DEFAULT '',
      slot_order INT NOT NULL DEFAULT 0,
      old_position_no VARCHAR(100) DEFAULT '',
      new_position_no VARCHAR(100) DEFAULT '',
      framework_position VARCHAR(255) DEFAULT '',
      framework_level VARCHAR(100) DEFAULT '',
      assigned_cid VARCHAR(13) DEFAULT '',
      acting_note VARCHAR(255) DEFAULT '',
      remark VARCHAR(255) DEFAULT '',
      is_custom_slot TINYINT(1) NOT NULL DEFAULT 0,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_mf_sml (sml_seq),
      INDEX idx_mf_hname (hname),
      INDEX idx_mf_cid (assigned_cid)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_general_ci;
  `);
  try {
    const qCustomCol = await db.query("SHOW COLUMNS FROM manpower_framework LIKE 'is_custom_slot';");
    if (!qCustomCol.rows || qCustomCol.rows.length === 0) {
      await db.query("ALTER TABLE manpower_framework ADD COLUMN is_custom_slot TINYINT(1) NOT NULL DEFAULT 0 AFTER remark;");
    }
  } catch (_) {}
  _ensuredTablesCache.manpower = true;
}

// ตารางจัดเก็บประวัติเลขที่คำสั่งและวันที่สั่ง (Multi-Order History Table — รองรับไม่จำกัดรอบ #097)
async function ensurePersonnelOrdersTable(db) {
  if (_ensuredTablesCache.personnelOrders) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS personnel_orders (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      cid VARCHAR(20) NOT NULL,
      fullname VARCHAR(255) NOT NULL DEFAULT '',
      order_type VARCHAR(80) NOT NULL DEFAULT 'ย้ายภายในสังกัด',
      order_no VARCHAR(80) NOT NULL DEFAULT '',
      order_date VARCHAR(20) NOT NULL DEFAULT '',
      effective_date VARCHAR(20) NOT NULL DEFAULT '',
      old_hospname VARCHAR(255) NOT NULL DEFAULT '',
      old_hoscode VARCHAR(20) NOT NULL DEFAULT '',
      old_workgroup VARCHAR(120) NOT NULL DEFAULT '',
      old_position VARCHAR(180) NOT NULL DEFAULT '',
      old_level VARCHAR(120) NOT NULL DEFAULT '',
      old_position_no VARCHAR(80) NOT NULL DEFAULT '',
      new_hospname VARCHAR(255) NOT NULL DEFAULT '',
      new_hoscode VARCHAR(20) NOT NULL DEFAULT '',
      new_workgroup VARCHAR(120) NOT NULL DEFAULT '',
      new_position VARCHAR(180) NOT NULL DEFAULT '',
      new_level VARCHAR(120) NOT NULL DEFAULT '',
      new_position_no VARCHAR(80) NOT NULL DEFAULT '',
      salary DOUBLE NOT NULL DEFAULT 0,
      remark TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_po_cid_order_eff (cid, order_no, effective_date),
      INDEX idx_po_cid (cid),
      INDEX idx_po_order_no (order_no),
      INDEX idx_po_effective_date (effective_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_general_ci;
  `);
  _ensuredTablesCache.personnelOrders = true;
}

async function upsertPersonnelOrderRecord(db, rec) {
  await ensurePersonnelOrdersTable(db);
  const cid = cleanCid13(rec.cid || '');
  if (cid.length !== 13) return false;
  const fullname = normalizeSpaces(rec.fullname || '');
  const orderType = normalizeSpaces(rec.order_type || 'ย้ายภายในสังกัด') || 'ย้ายภายในสังกัด';
  const orderNo = normalizeSpaces(rec.order_no || '');
  const orderDate = formatThaiDateISO(rec.order_date || '') || String(rec.order_date || '').trim();
  const effectiveDate = formatThaiDateISO(rec.effective_date || '') || String(rec.effective_date || '').trim();
  const oldHosp = normalizeSpaces(rec.old_hospname || '');
  const oldHoscode = String(rec.old_hoscode || '').trim();
  const oldWg = normalizeSpaces(rec.old_workgroup || '');
  const oldPos = normalizeSpaces(rec.old_position || '');
  const oldLvl = normalizeSpaces(rec.old_level || '');
  const oldPosNo = normalizeSpaces(rec.old_position_no || '');
  const newHosp = normalizeSpaces(rec.new_hospname || '');
  const newHoscode = String(rec.new_hoscode || '').trim();
  const newWg = normalizeSpaces(rec.new_workgroup || '');
  const newPos = normalizeSpaces(rec.new_position || '');
  const newLvl = normalizeSpaces(rec.new_level || '');
  const newPosNo = normalizeSpaces(rec.new_position_no || '');
  const salary = Number(rec.salary || 0) || 0;
  const remark = normalizeSpaces(rec.remark || '');

  await db.query(`
    INSERT INTO personnel_orders (
      cid, fullname, order_type, order_no, order_date, effective_date,
      old_hospname, old_hoscode, old_workgroup, old_position, old_level, old_position_no,
      new_hospname, new_hoscode, new_workgroup, new_position, new_level, new_position_no,
      salary, remark
    ) VALUES (
      ${sqlEsc(cid)}, ${sqlEsc(fullname)}, ${sqlEsc(orderType)}, ${sqlEsc(orderNo)}, ${sqlEsc(orderDate)}, ${sqlEsc(effectiveDate)},
      ${sqlEsc(oldHosp)}, ${sqlEsc(oldHoscode)}, ${sqlEsc(oldWg)}, ${sqlEsc(oldPos)}, ${sqlEsc(oldLvl)}, ${sqlEsc(oldPosNo)},
      ${sqlEsc(newHosp)}, ${sqlEsc(newHoscode)}, ${sqlEsc(newWg)}, ${sqlEsc(newPos)}, ${sqlEsc(newLvl)}, ${sqlEsc(newPosNo)},
      ${sqlNum(salary)}, ${sqlEsc(remark)}
    )
    ON DUPLICATE KEY UPDATE
      fullname = VALUES(fullname),
      order_type = VALUES(order_type),
      order_date = VALUES(order_date),
      old_hospname = VALUES(old_hospname),
      old_hoscode = VALUES(old_hoscode),
      old_workgroup = VALUES(old_workgroup),
      old_position = VALUES(old_position),
      old_level = VALUES(old_level),
      old_position_no = VALUES(old_position_no),
      new_hospname = VALUES(new_hospname),
      new_hoscode = VALUES(new_hoscode),
      new_workgroup = VALUES(new_workgroup),
      new_position = VALUES(new_position),
      new_level = VALUES(new_level),
      new_position_no = VALUES(new_position_no),
      salary = VALUES(salary),
      remark = VALUES(remark);
  `);
  return true;
}

// ตารางเก็บชื่อ รพ.สต. / ตำบล / อำเภอ ที่แก้ไขถาวร (Persistent Facility Name Override #099)
async function ensureFacilityOverridesTable(db) {
  if (_ensuredTablesCache.facilityOverrides) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS facility_overrides (
      hoscode VARCHAR(20) NOT NULL PRIMARY KEY,
      sml_seq INT NOT NULL DEFAULT 0,
      hospname VARCHAR(255) NOT NULL DEFAULT '',
      tambon VARCHAR(120) NOT NULL DEFAULT '',
      amphur VARCHAR(120) NOT NULL DEFAULT '',
      full_name VARCHAR(255) NOT NULL DEFAULT '',
      sml_size VARCHAR(10) NOT NULL DEFAULT '',
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_fo_sml_seq (sml_seq)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_general_ci;
  `);
  _ensuredTablesCache.facilityOverrides = true;
}

async function upsertFacilityOverride(db, rec) {
  await ensureFacilityOverridesTable(db);
  const smlSeq = Number(rec.sml_seq || 0) || 0;
  let hoscode = String(rec.hoscode || '').replace(/[^0-9]/g, '').trim();
  if (hoscode.length === 4) hoscode = '0' + hoscode;
  const key = hoscode.length === 5 ? hoscode : (smlSeq > 0 ? `SML-${smlSeq}` : '');
  if (!key) return null;
  const hospname = normalizeSpaces(rec.hospname || '');
  const tambon = normalizeSpaces(rec.tambon || '');
  const amphur = normalizeSpaces(rec.amphur || '');
  const fullName = normalizeSpaces(rec.full_name || '') || normalizeSpaces([hospname, tambon, amphur].filter(Boolean).join(' '));
  const smlSize = String(rec.sml_size || '').trim().toUpperCase();
  await db.query(`
    INSERT INTO facility_overrides (hoscode, sml_seq, hospname, tambon, amphur, full_name, sml_size)
    VALUES (${sqlEsc(key)}, ${smlSeq}, ${sqlEsc(hospname)}, ${sqlEsc(tambon)}, ${sqlEsc(amphur)}, ${sqlEsc(fullName)}, ${sqlEsc(smlSize)})
    ON DUPLICATE KEY UPDATE
      sml_seq = CASE WHEN VALUES(sml_seq) > 0 THEN VALUES(sml_seq) ELSE sml_seq END,
      hospname = CASE WHEN VALUES(hospname) <> '' THEN VALUES(hospname) ELSE hospname END,
      tambon = CASE WHEN VALUES(tambon) <> '' THEN VALUES(tambon) ELSE tambon END,
      amphur = CASE WHEN VALUES(amphur) <> '' THEN VALUES(amphur) ELSE amphur END,
      full_name = CASE WHEN VALUES(full_name) <> '' THEN VALUES(full_name) ELSE full_name END,
      sml_size = CASE WHEN VALUES(sml_size) <> '' THEN VALUES(sml_size) ELSE sml_size END;
  `);
  return { hoscode: key, sml_seq: smlSeq, hospname, tambon, amphur, full_name: fullName, sml_size: smlSize };
}

// ตารางกำหนดขนาดหน่วยบริการถาวร (Dynamic Facility Size Override S/M/L #091)
async function ensureFacilityConfigTable(db) {
  if (_ensuredTablesCache.facilityConfig) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS facility_config (
      sml_seq INT NOT NULL PRIMARY KEY,
      hoscode VARCHAR(20) NOT NULL DEFAULT '',
      hname VARCHAR(255) NOT NULL DEFAULT '',
      sml_size VARCHAR(10) NOT NULL DEFAULT 'S',
      updated_by VARCHAR(50) NOT NULL DEFAULT '',
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_fc_hoscode (hoscode)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_general_ci;
  `);
  _ensuredTablesCache.facilityConfig = true;
}

async function loadFacilitySizeOverridesMap(db, seqList) {
  const map = new Map();
  try {
    const whereSql = Array.isArray(seqList) && seqList.length > 0
      ? `WHERE sml_seq IN (${seqList.map((n) => Number(n || 0)).filter((n) => n >= 1 && n <= 999).join(',')})`
      : '';
    if (Array.isArray(seqList) && seqList.length > 0 && !whereSql.includes('(')) return map;
    const q = await db.query(`SELECT sml_seq, hoscode, hname, sml_size FROM facility_config ${whereSql};`);
    for (const r of (q.rows || [])) {
      const s = Number(r.sml_seq || 0);
      const sz = String(r.sml_size || '').trim().toUpperCase();
      if (s >= 1 && ['S', 'M', 'L'].includes(sz)) {
        map.set(s, { sml_seq: s, hoscode: String(r.hoscode || '').trim(), hname: normalizeSpaces(r.hname || ''), sml_size: sz });
      }
    }
  } catch (_) {}
  return map;
}

function isCustomManpowerSlotRow(row) {
  if (!row) return false;
  if (Number(row.is_custom_slot || 0) === 1 || row.is_custom_slot === true) return true;
  return String(row.remark || '').includes('[กรอบอนุมัติเพิ่ม]');
}

function normalizeFacilitySizeCode(raw) {
  const s = String(raw || '').trim().toUpperCase();
  if (!s) return '';
  if (s === 'S' || s === 'M' || s === 'L') return s;
  const m = s.match(/(?:ขนาด\s*|SIZE\s*|^|\s|\()([SML])(?:\s|\)|$)/i);
  return m && m[1] ? m[1].toUpperCase() : '';
}

// ตารางทะเบียนพักเลขตำแหน่งเดิมที่ถูกขอปรับเปลี่ยนตามกรอบ 2570 (แสดงด้านล่างสุดของผัง ไม่นับรวมในยอดกรอบ S=7, M=12, L=14 — #060)
async function ensureManpowerReplacedPositionsTable(db) {
  if (_ensuredTablesCache.manpowerReplaced) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS manpower_replaced_positions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      sml_seq INT NOT NULL DEFAULT 0,
      hname VARCHAR(255) NOT NULL DEFAULT '',
      sml_size VARCHAR(10) NOT NULL DEFAULT '',
      work_group VARCHAR(100) NOT NULL DEFAULT '',
      old_position_no VARCHAR(100) NOT NULL DEFAULT '',
      old_position_name VARCHAR(255) NOT NULL DEFAULT '',
      old_level VARCHAR(100) NOT NULL DEFAULT '',
      replaced_by_position VARCHAR(255) NOT NULL DEFAULT '',
      replaced_by_slot_order INT NOT NULL DEFAULT 0,
      replaced_by_position_no VARCHAR(100) NOT NULL DEFAULT '',
      replaced_by_fullname VARCHAR(255) NOT NULL DEFAULT '',
      reason VARCHAR(500) NOT NULL DEFAULT '',
      source_file VARCHAR(255) NOT NULL DEFAULT '',
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_mrp_sml (sml_seq),
      INDEX idx_mrp_pos (old_position_no)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_general_ci;
  `);
  _ensuredTablesCache.manpowerReplaced = true;
}

function normalizeFrameworkWorkGroup(rawGroup) {
  const s = normalizeSpaces(rawGroup || '');
  if (!s) return 'กลุ่มเวชปฏิบัติครอบครัว';
  if (s.includes('ผอ') || s.includes('ผู้อำนวยการ')) return 'ผอ.รพ.สต.';
  if (s.includes('บริหาร')) return 'กลุ่มบริหารสาธารณสุข';
  if (s.includes('ส่งเสริม') || s.includes('ป้องกัน') || s.includes('ควบคุมโรค')) return 'กลุ่มส่งเสริมป้องกันควบคุมโรค';
  if (s.includes('เวชปฏิบัติ')) return 'กลุ่มเวชปฏิบัติครอบครัว';
  return s;
}

function normalizeWorkGroupNullable(rawGroup) {
  const s = normalizeSpaces(rawGroup || '');
  if (!s) return '';
  return normalizeFrameworkWorkGroup(s);
}

function normalizeGpfMemberValue(rawVal) {
  const s = String(rawVal ?? '').trim();
  if (s === 'เป็น' || s === 'มี') return 'เป็น';
  return 'ไม่เป็น';
}

const DATA70_ALLOWED_CURRENT_POSITIONS = [
  'เจ้าพนักงานการเงินและบัญชี',
  'เจ้าพนักงานทันตสาธารณสุข',
  'เจ้าพนักงานธุรการ',
  'เจ้าพนักงานเภสัชกรรม',
  'เจ้าพนักงานสาธารณสุข',
  'นักกายภาพบำบัด',
  'นักวิชาการสาธารณสุข',
  'นักสาธารณสุข',
  'พยาบาลวิชาชีพ',
  'แพทย์แผนไทย',
  'เภสัชกร',
  'แพทย์',
  'ทันตแพทย์',
  'พยาบาลเทคนิค',
  'ลูกจ้างประจำ'
];
const DATA70_ALLOWED_CURRENT_POS_SET = new Set(DATA70_ALLOWED_CURRENT_POSITIONS);

const DATA70_ALLOWED_CURRENT_LEVELS = [
  'ปฏิบัติการ',
  'ปฏิบัติงาน',
  'ชำนาญการ',
  'ชำนาญงาน',
  'ชำนาญการพิเศษ',
  'อาวุโส',
  'เชี่ยวชาญ',
  'ลูกจ้างประจำ',
  'พนักงานกระทรวงสาธารณสุข (สัญญา 4 ปี)',
  'ลูกจ้างชั่วคราวเงินบำรุง (รายเดือน)',
  'ลูกจ้างชั่วคราวเงินบำรุง (รายวัน)',
  'ลูกจ้างชั่วคราวเงินบำรุง (รายคาบ)'
];
const DATA70_ALLOWED_CURRENT_LVL_SET = new Set(DATA70_ALLOWED_CURRENT_LEVELS);

// ฐานข้อมูลตำแหน่งมาตรฐานสำหรับลูกจ้างชั่วคราวเงินบำรุง 2 ประเภท (พ.ก.ส. สัญญา 4 ปี และลูกจ้างชั่วคราวเงินบำรุง สัญญา 1 ปี/จ้างต่อเนื่อง) — 22 ตำแหน่ง เรียงตามตัวอักษรภาษาไทย
const DATA70_TEMP_MAINT_POSITIONS = [
  'คนงาน',
  'คนสวน',
  'เจ้าพนักงานการเงินและบัญชี',
  'เจ้าพนักงานทันตสาธารณสุข',
  'เจ้าพนักงานธุรการ',
  'เจ้าพนักงานเภสัชกรรม',
  'เจ้าพนักงานสาธารณสุข',
  'นักกายภาพบำบัด',
  'นักวิชาการสาธารณสุข',
  'นักสาธารณสุข',
  'พนักงานช่วยการพยาบาล',
  'พนักงานทำความสะอาด',
  'พนักงานทั่วไป',
  'พนักงานบริบารท้องถิ่น',
  'พนักงานบันทึกข้อมูล',
  'พนักงานบริการ',
  'พยาบาลวิชาชีพ',
  'ผู้ช่วยเจ้าหน้าที่สาธารณสุข',
  'ผู้ช่วยพยาบาล',
  'ผู้ช่วยแพทย์แผนไทย',
  'แพทย์แผนไทย',
  'เภสัชกร'
];
const DATA70_TEMP_MAINT_POS_SET = new Set(DATA70_TEMP_MAINT_POSITIONS);

const DATA70_PERSONNEL_TYPES = [
  'ข้าราชการ',
  'ลูกจ้างประจำ',
  'พนักงานกระทรวงสาธารณสุข(พ.ก.ส)',
  'ลูกจ้างชั่วคราวเงินบำรุง(รายวัน/รายคาบ/รายเดือน)'
];

function normalizePersonnelType(rawType, rawPos) {
  const t = normalizeSpaces(rawType || '');
  if (t === 'ข้าราชการ') return 'ข้าราชการ';
  if (t === 'ลูกจ้างประจำ') return 'ลูกจ้างประจำ';
  if (t.includes('พนักงานกระทรวง') || t.includes('พ.ก.ส')) return 'พนักงานกระทรวงสาธารณสุข(พ.ก.ส)';
  if (t.includes('ลูกจ้างชั่วคราว') || t.includes('เงินบำรุง')) return 'ลูกจ้างชั่วคราวเงินบำรุง(รายวัน/รายคาบ/รายเดือน)';
  if (normalizeSpaces(rawPos || '') === 'ลูกจ้างประจำ') return 'ลูกจ้างประจำ';
  return 'ข้าราชการ';
}

function isTempMaintenanceType(ptype) {
  const t = normalizeSpaces(ptype || '');
  if (!t || t === 'ข้าราชการ' || t === 'ลูกจ้างประจำ') return false;
  return t === 'พนักงานกระทรวงสาธารณสุข(พ.ก.ส)'
    || t === 'ลูกจ้างชั่วคราวเงินบำรุง(รายวัน/รายคาบ/รายเดือน)'
    || t.includes('พนักงานกระทรวง')
    || t.includes('พ.ก.ส')
    || t.includes('ลูกจ้างชั่วคราว')
    || t.includes('ลูกจ้างเงินบำรุง');
}

function normalizeWagePayType(rawWage, ptype) {
  const w = normalizeSpaces(rawWage || '');
  if (w === 'รายวัน' || w === 'รายคาบ' || w === 'รายเดือน') return w;
  if (ptype === 'พนักงานกระทรวงสาธารณสุข(พ.ก.ส)') return 'รายเดือน';
  if (ptype === 'ลูกจ้างชั่วคราวเงินบำรุง(รายวัน/รายคาบ/รายเดือน)') return 'รายเดือน';
  return '';
}

function normalizeContractType(rawContract, ptype) {
  const c = normalizeSpaces(rawContract || '');
  if (ptype === 'พนักงานกระทรวงสาธารณสุข(พ.ก.ส)') return c || 'สัญญา 4 ปี';
  if (ptype === 'ลูกจ้างชั่วคราวเงินบำรุง(รายวัน/รายคาบ/รายเดือน)') return c || 'สัญญา 1 ปี / จ้างต่อเนื่อง';
  return '';
}

// ============================================================================
// กฎมาตรฐานการเรียงลำดับรายงาน + โครงสร้างรหัสเลขที่ตำแหน่ง + วงจรเลขตำแหน่ง รพ.สต. ถ่ายโอน (อบจ.)
// ============================================================================
const POSITION_PREFIX_RULES = [
  { position: 'นักวิชาการสาธารณสุข', prefix: '55-1-06-3601', digits9: '551063601', isPermanentEmployee: false },
  { position: 'พยาบาลวิชาชีพ', prefix: '55-1-06-3602', digits9: '551063602', isPermanentEmployee: false },
  { position: 'นักกายภาพบำบัด', prefix: '55-1-06-3603', digits9: '551063603', isPermanentEmployee: false },
  { position: 'แพทย์แผนไทย', prefix: '55-1-06-3605', digits9: '551063605', isPermanentEmployee: false },
  { position: 'เภสัชกร', prefix: '55-1-06-3612', digits9: '551063612', isPermanentEmployee: false },
  { position: 'นักสาธารณสุข', prefix: '55-1-06-3617', digits9: '551063617', isPermanentEmployee: false },
  { position: 'เจ้าพนักงานธุรการ', prefix: '55-1-06-4101', digits9: '551064101', isPermanentEmployee: false },
  { position: 'เจ้าพนักงานการเงินและบัญชี', prefix: '55-1-06-4201', digits9: '551064201', minStart: 12, isPermanentEmployee: false },
  { position: 'เจ้าพนักงานสาธารณสุข', prefix: '55-1-06-4601', digits9: '551064601', isPermanentEmployee: false },
  { position: 'เจ้าพนักงานเภสัชกรรม', prefix: '55-1-06-4608', digits9: '551064608', isPermanentEmployee: false },
  { position: 'เจ้าพนักงานทันตสาธารณสุข', prefix: '55-1-06-4609', digits9: '551064609', isPermanentEmployee: false },
  { position: 'ลูกจ้างประจำ', prefix: '01-0-1(-ถ)-', digits9: '0101', isPermanentEmployee: true }
];

const SEPARATED_STATUS_SET = new Set(['เสียชีวิต', 'ย้ายไปต่างจังหวัด', 'เกษียณอายุ', 'ย้ายไปหน่วยงานอื่น', 'ไม่ต่อสัญญา', 'ลาออก']);

function isSeparatedStatusValue(status) {
  return SEPARATED_STATUS_SET.has(normalizeSpaces(status || ''));
}

function getPositionPrefixRule(positionName, personnelType = '') {
  const ptype = normalizeSpaces(personnelType || '');
  if (ptype === 'ลูกจ้างประจำ') {
    return POSITION_PREFIX_RULES.find((r) => r.isPermanentEmployee) || null;
  }
  let pos = normalizeSpaces(positionName || '');
  pos = pos
    .replace(/\s*\[(เสียชีวิต|ย้ายไปต่างจังหวัด|ย้ายไปหน่วยงานอื่น|เกษียณอายุ)\]\s*/g, '')
    .replace(/\s*(ปก\.\/ชก\.|ปง\.\/ชง\.|ปฏิบัติการ|ปฎิบัติการ|ชำนาญการพิเศษ|ชำนาญการ|ปฏิบัติงาน|ปฎิบัติงาน|ชำนาญงาน|อาวุโส|เชี่ยวชาญ|ทักษะพิเศษ).*$/i, '')
    .trim();
  if (!pos) return null;
  if (pos === 'เจ้าพนักงานสาธารณสุขชุมชน') pos = 'เจ้าพนักงานสาธารณสุข';
  const exact = POSITION_PREFIX_RULES.find((r) => r.position === pos);
  if (exact) return exact;
  return POSITION_PREFIX_RULES.find((r) => pos.startsWith(r.position)) || null;
}

function extractPositionNoParts(rawPosNo) {
  const raw = normalizeSpaces(rawPosNo || '');
  if (!raw || raw === '-' || raw === 'ไม่มี' || raw === 'รอเลขตำแหน่ง' || raw === 'รอเลขที่ตำแหน่ง' || /^รอเลข/.test(raw)) {
    return { raw, isEmpty: true, digits9: '', runNum: null, isPermanentEmployee: false, compareKey: '' };
  }
  // ลูกจ้างประจำ: 01-0-1(-ถ)-XXX หรือ 0101(-ถ)XXX
  const mPerm = raw.match(/^01[\s-]*0[\s-]*1\s*\(\s*-?\s*ถ\s*\)[\s-]*(\d{1,4})?/i);
  if (mPerm) {
    const runNum = mPerm[1] ? parseInt(mPerm[1], 10) : 0;
    const compareKey = `0101(-ถ)${mPerm[1] ? String(runNum).padStart(3, '0') : ''}`;
    return { raw, isEmpty: false, digits9: '0101', runNum: Number.isFinite(runNum) ? runNum : 0, isPermanentEmployee: true, compareKey };
  }
  const digitsOnly = raw.replace(/[^0-9]/g, '');
  if (digitsOnly.startsWith('0101') && raw.includes('ถ')) {
    const tail = digitsOnly.slice(4);
    const runNum = tail ? parseInt(tail, 10) : 0;
    return { raw, isEmpty: false, digits9: '0101', runNum: Number.isFinite(runNum) ? runNum : 0, isPermanentEmployee: true, compareKey: `0101(-ถ)${tail ? String(runNum).padStart(3, '0') : ''}` };
  }
  // ข้าราชการถ่ายโอน: 9 หลักแรก (55-1-06-XXXX) + เลขรัน 3 หลักท้าย + (ถ)
  if (digitsOnly.length >= 10 && digitsOnly.length <= 12 && digitsOnly.startsWith('55106')) {
    const digits9 = digitsOnly.slice(0, 9);
    const tail = digitsOnly.slice(9);
    const runNum = parseInt(tail, 10);
    const suffix = raw.includes('(ถ)') || raw.includes('ถ') ? '(ถ)' : (raw.includes('(อ)') ? '(อ)' : '');
    return {
      raw,
      isEmpty: false,
      digits9,
      runNum: Number.isFinite(runNum) ? runNum : null,
      isPermanentEmployee: false,
      compareKey: `${digits9}${String(runNum).padStart(3, '0')}${suffix}`
    };
  }
  return {
    raw,
    isEmpty: false,
    digits9: digitsOnly.length >= 9 ? digitsOnly.slice(0, 9) : digitsOnly,
    runNum: digitsOnly ? parseInt(digitsOnly, 10) : null,
    isPermanentEmployee: false,
    compareKey: raw.replace(/[\s-]+/g, '').toLowerCase()
  };
}

function normalizePositionNoKey(rawPosNo) {
  return extractPositionNoParts(rawPosNo).compareKey;
}

function formatStandardPositionNo(rule, runNum) {
  if (!rule) return '';
  const n = Math.max(1, Math.min(999, Number(runNum) || 1));
  const padded = String(n).padStart(3, '0');
  if (rule.isPermanentEmployee) {
    return `${rule.prefix}${padded}`;
  }
  return `${rule.prefix}-${padded}(ถ)`;
}

function formatPositionNumber(pos) {
  const raw = normalizeSpaces(pos || '');
  if (!raw || raw === '-' || raw === 'ไม่มี' || raw === 'รอเลขตำแหน่ง' || raw === 'รอเลขที่ตำแหน่ง' || /^รอเลข/.test(raw)) {
    return raw;
  }
  // ลูกจ้างประจำ: 01-0-1(-ถ)-XXX (หรือ 01-0-1(-ถ)- หากยังไม่มีเลขต่อท้าย)
  const mPerm = raw.match(/^01[\s-]*0[\s-]*1\s*\(\s*-?\s*ถ\s*\)[\s-]*(\d{1,4})?/i);
  if (mPerm) {
    return mPerm[1] ? `01-0-1(-ถ)-${String(parseInt(mPerm[1], 10)).padStart(3, '0')}` : '01-0-1(-ถ)-';
  }
  const digitsOnly = raw.replace(/[^0-9]/g, '');
  if (digitsOnly.startsWith('0101') && raw.includes('ถ')) {
    const tail = digitsOnly.slice(4);
    return tail ? `01-0-1(-ถ)-${String(parseInt(tail, 10)).padStart(3, '0')}` : '01-0-1(-ถ)-';
  }
  // ข้าราชการถ่ายโอน: XX-X-XX-XXXX-XXX(ถ) (เช่น 551063601031(ถ) หรือ 551063601031 -> 55-1-06-3601-031(ถ))
  if (digitsOnly.startsWith('55106') && digitsOnly.length >= 10 && digitsOnly.length <= 12) {
    const p9 = digitsOnly.slice(0, 9);
    const runStr = String(parseInt(digitsOnly.slice(9), 10)).padStart(3, '0');
    const suffix = raw.includes('(อ)') ? '(อ)' : '(ถ)';
    return `${p9.slice(0, 2)}-${p9.slice(2, 3)}-${p9.slice(3, 5)}-${p9.slice(5, 9)}-${runStr}${suffix}`;
  }
  // กรณีเลขตำแหน่ง 12 หลักทั่วไปที่มีวงเล็บ (ถ) หรือ (อ)
  if (digitsOnly.length === 12 && (raw.includes('ถ') || raw.includes('(อ)'))) {
    const suffix = raw.includes('(อ)') ? '(อ)' : '(ถ)';
    return `${digitsOnly.slice(0, 2)}-${digitsOnly.slice(2, 3)}-${digitsOnly.slice(3, 5)}-${digitsOnly.slice(5, 9)}-${digitsOnly.slice(9, 12)}${suffix}`;
  }
  return raw;
}

function thaiToArabicDigits(str) {
  return String(str ?? '').replace(/[๐-๙]/g, (ch) => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(ch)));
}

function getPositionLevelRankInfo(rawLevel) {
  const lv = normalizeSpaces(thaiToArabicDigits(rawLevel || '')).replace(/ปฎิบัติ/g, 'ปฏิบัติ');
  if (!lv || lv === '-' || lv === 'ไม่มี' || lv === 'ยังไม่ได้ปรับระดับ' || lv === 'ยังไม่ได้เลื่อนระดับ') {
    return { level: '', track: '', rank: -1, specific: false, isBroad: false };
  }
  // รูปแบบกว้างๆ (ปก./ชก., ปง./ชง.) -> ไม่ระบุระดับชัดเจน ถือว่าต่ำกว่าระดับเฉพาะที่ชัดเจนเสมอ
  if (/ปก\.?\s*\/\s*ชก\.?|ปฏิบัติการ\s*\/\s*ชำนาญการ/.test(lv)) {
    return { level: lv, track: 'academic', rank: 0, specific: false, isBroad: true };
  }
  if (/ปง\.?\s*\/\s*ชง\.?|ปฏิบัติงาน\s*\/\s*ชำนาญงาน/.test(lv)) {
    return { level: lv, track: 'general', rank: 0, specific: false, isBroad: true };
  }
  // สายวิชาการ: ปฏิบัติการ (1) < ชำนาญการ (2) < ชำนาญการพิเศษ (3) < เชี่ยวชาญ (4) < ทรงคุณวุฒิ (5)
  if (lv.includes('ทรงคุณวุฒิ')) return { level: 'ทรงคุณวุฒิ', track: 'academic', rank: 5, specific: true, isBroad: false };
  if (lv.includes('เชี่ยวชาญ')) return { level: 'เชี่ยวชาญ', track: 'academic', rank: 4, specific: true, isBroad: false };
  if (lv.includes('ชำนาญการพิเศษ')) return { level: 'ชำนาญการพิเศษ', track: 'academic', rank: 3, specific: true, isBroad: false };
  if (lv.includes('ชำนาญการ')) return { level: 'ชำนาญการ', track: 'academic', rank: 2, specific: true, isBroad: false };
  if (lv.includes('ปฏิบัติการ')) return { level: 'ปฏิบัติการ', track: 'academic', rank: 1, specific: true, isBroad: false };

  // สายทั่วไป: ปฏิบัติงาน (1) < ชำนาญงาน (2) < อาวุโส (3) < ทักษะพิเศษ (4)
  if (lv.includes('ทักษะพิเศษ')) return { level: 'ทักษะพิเศษ', track: 'general', rank: 4, specific: true, isBroad: false };
  if (lv.includes('อาวุโส')) return { level: 'อาวุโส', track: 'general', rank: 3, specific: true, isBroad: false };
  if (lv.includes('ชำนาญงาน')) return { level: 'ชำนาญงาน', track: 'general', rank: 2, specific: true, isBroad: false };
  if (lv.includes('ปฏิบัติงาน')) return { level: 'ปฏิบัติงาน', track: 'general', rank: 1, specific: true, isBroad: false };

  return { level: lv, track: 'other', rank: 0, specific: false, isBroad: false };
}

function comparePositionLevels(webRawLevel, fileRawLevel) {
  const w = getPositionLevelRankInfo(webRawLevel);
  const f = getPositionLevelRankInfo(fileRawLevel);
  // หากข้อมูลในเว็บระบุระดับชัดเจน แต่ไฟล์นำเข้าเป็นแบบกว้างๆ (ปก./ชก., ปง./ชง.) หรือไม่ระบุ -> เว็บสูงกว่าเสมอ
  if (w.specific && !f.specific) {
    return { result: 'web_higher', webInfo: w, fileInfo: f };
  }
  if (!w.specific && f.specific) {
    return { result: 'file_higher', webInfo: w, fileInfo: f };
  }
  if (w.specific && f.specific) {
    if (w.rank > f.rank) return { result: 'web_higher', webInfo: w, fileInfo: f };
    if (f.rank > w.rank) return { result: 'file_higher', webInfo: w, fileInfo: f };
    return { result: 'equal', webInfo: w, fileInfo: f };
  }
  return { result: 'equal', webInfo: w, fileInfo: f };
}

function get2570WorkGroupBySizeAndOrder(sizeRaw, staffOrder, posName = '') {
  const pos = normalizeSpaces(posName || '');
  const ord = Number(staffOrder);
  if (ord === 0 || /ผู้อำนวยการ|ผอ\./.test(pos)) return 'ผอ.รพ.สต.';
  const sz = String(sizeRaw || '').trim().toUpperCase();
  if (sz === 'S') {
    if (ord >= 1 && ord <= 2) return 'กลุ่มบริหารสาธารณสุข';
    if (ord >= 3 && ord <= 4) return 'กลุ่มส่งเสริมป้องกันควบคุมโรค';
    return 'กลุ่มเวชปฏิบัติครอบครัว';
  }
  if (sz === 'M') {
    if (ord >= 1 && ord <= 3) return 'กลุ่มบริหารสาธารณสุข';
    if (ord >= 4 && ord <= 6) return 'กลุ่มส่งเสริมป้องกันควบคุมโรค';
    return 'กลุ่มเวชปฏิบัติครอบครัว';
  }
  // Size L (1+3+4+6 = 14)
  if (ord >= 1 && ord <= 3) return 'กลุ่มบริหารสาธารณสุข';
  if (ord >= 4 && ord <= 7) return 'กลุ่มส่งเสริมป้องกันควบคุมโรค';
  return 'กลุ่มเวชปฏิบัติครอบครัว';
}

// ซ่อมแซมเลขตำแหน่งที่พิมพ์ตกหลักในกลุ่ม 4 หลักกลาง เช่น 55-1-06-460-016 (จพ.สธ.) -> 55-1-06-4601-016(ถ) หรือ 55-1-06-360-139 (นักวิชาการสาธารณสุข) -> 55-1-06-3601-139(ถ)
function autoHealMalformed2570PositionNo(rawPosNo, frameworkPos) {
  const cleaned = normalizeSpaces(thaiToArabicDigits(rawPosNo || '')).replace(/[…\.]{2,}/g, '').trim();
  if (!cleaned) return { healed: '', wasHealed: false, reason: '' };
  const suf = cleaned.includes('(อ)') ? '(อ)' : '(ถ)';
  const rule = getPositionPrefixRule(frameworkPos || '', 'ข้าราชการ');

  // กรณีที่ 0: พิมพ์เกินหลัก 55-01-06-XXXX-XXX(ถ) (เช่น 55-01-06-4201-128(ถ) -> 55-1-06-4201-128(ถ))
  const mExtraZero = cleaned.match(/^55[\s-]*01[\s-]*06[\s-]*(\d{4})[\s-]*(\d{1,3})\s*(?:\((ถ|อ)\))?$/);
  if (mExtraZero) {
    const run3Ez = String(parseInt(mExtraZero[2], 10)).padStart(3, '0');
    const healedEz = `55-1-06-${mExtraZero[1]}-${run3Ez}${mExtraZero[3] === 'อ' ? '(อ)' : '(ถ)'}`;
    return {
      healed: healedEz,
      wasHealed: true,
      reason: `🔧 ซ่อมแซมเลขตำแหน่งพิมพ์เกินหลักอัตโนมัติ: "${cleaned}" → "${healedEz}"`
    };
  }

  // กรณีที่ 1: มีขีด/ช่องว่างคั่น และกลุ่ม 4 หลักกลางพิมพ์ตกเหลือ 3 หลัก เช่น 55-1-06-460-016 หรือ 55-1-06-360-139
  let mid3 = '';
  let runRaw = '';
  const mMid3 = cleaned.match(/^55[\s-]*0?1[\s-]*06[\s-]*(\d{3})[\s-]+(\d{1,3})\s*(?:\((ถ|อ)\))?$/);
  if (mMid3) {
    mid3 = mMid3[1];
    runRaw = mMid3[2];
  } else {
    const digitsOnly = cleaned.replace(/[^0-9]/g, '');
    if (digitsOnly.length === 11 && digitsOnly.startsWith('55106')) {
      mid3 = digitsOnly.slice(5, 8);
      runRaw = digitsOnly.slice(8, 11);
    }
  }

  if (mid3 && runRaw) {
    const run3 = String(parseInt(runRaw, 10)).padStart(3, '0');
    let healedMid4 = '';
    if (rule && !rule.isPermanentEmployee && rule.digits9 && rule.digits9.startsWith('55106')) {
      const expectedMid4 = rule.digits9.slice(5, 9);
      // ตรวจสอบว่า mid3 เป็นส่วนย่อยของ expectedMid4 (เช่น 460 -> 4601, 360 -> 3601/3602/3605)
      if (expectedMid4.startsWith(mid3) || expectedMid4.endsWith(mid3) || (expectedMid4[0] === mid3[0] && expectedMid4[1] === mid3[1])) {
        healedMid4 = expectedMid4;
      }
    }
    if (!healedMid4) {
      const fallbackMidMap = {
        '460': '4601',
        '360': '3601',
        '420': '4201',
        '410': '4101',
        '361': '3617'
      };
      if (fallbackMidMap[mid3]) healedMid4 = fallbackMidMap[mid3];
    }
    if (healedMid4) {
      const healed = `55-1-06-${healedMid4}-${run3}${suf}`;
      return {
        healed,
        wasHealed: true,
        reason: `🔧 ซ่อมแซมเลขตำแหน่งพิมพ์ตกหลักอัตโนมัติ: "${cleaned}" → "${healed}" (กรุณาตรวจสอบ)`
      };
    }
  }
  return { healed: '', wasHealed: false, reason: '' };
}

function analyze2570PositionNo(rawPosNo, frameworkPos, isDirector = false, isReclassified = false, autoHealedFrom = '') {
  const cleaned = normalizeSpaces(thaiToArabicDigits(rawPosNo || '')).replace(/[…\.]{2,}/g, '').trim();
  if (!cleaned || cleaned === '-' || cleaned === 'ว่าง' || cleaned === 'รอออกเลขตำแหน่งใหม่' || cleaned === 'รอเลขตำแหน่ง') {
    return { formatted: '', hasWarning: false, warningText: '', suggestedFix: '', autoHealed: false };
  }
  const warnings = [];
  let suggested = formatPositionNumber(cleaned);
  let autoHealed = false;

  if (autoHealedFrom) {
    const cleanFrom = normalizeSpaces(thaiToArabicDigits(autoHealedFrom));
    if (cleanFrom && cleanFrom !== suggested) {
      warnings.push(`🔧 ซ่อมแซมเลขตำแหน่งพิมพ์ตกหลักอัตโนมัติ: "${cleanFrom}" → "${suggested}" (กรุณาตรวจสอบ)`);
      autoHealed = true;
    }
  }

  // 0. ตรวจจับและซ่อมแซมเลขพิมพ์ตกหลักในกลุ่ม 4 หลักกลาง (เช่น 55-1-06-460-016 -> 55-1-06-4601-016(ถ))
  const healCheck = autoHealMalformed2570PositionNo(cleaned, frameworkPos);
  if (healCheck.wasHealed) {
    suggested = healCheck.healed;
    warnings.push(healCheck.reason);
    autoHealed = true;
  }

  // 1. ตรวจจับเลขพิมพ์เกินหลัก เช่น 55-01-06-4201-128(ถ) (01 แทน 1)
  const mExtraZero = !healCheck.wasHealed ? cleaned.match(/^55[\s-]*01[\s-]*06[\s-]*(\d{4})[\s-]*(\d{1,3})\s*(?:\((ถ|อ)\))?$/) : null;
  if (mExtraZero) {
    const suf = mExtraZero[3] === 'อ' ? '(อ)' : '(ถ)';
    suggested = `55-1-06-${mExtraZero[1]}-${String(parseInt(mExtraZero[2], 10)).padStart(3, '0')}${suf}`;
    warnings.push(`เลขตำแหน่งพิมพ์เกินหลัก "${cleaned}" → ควรเป็น "${suggested}"`);
  } else if (!healCheck.wasHealed) {
    const digitsOnly = cleaned.replace(/[^0-9]/g, '');
    if (digitsOnly.length === 13 && digitsOnly.startsWith('550106')) {
      const suf = cleaned.includes('(อ)') ? '(อ)' : '(ถ)';
      suggested = `55-1-06-${digitsOnly.slice(6, 10)}-${digitsOnly.slice(10, 13)}${suf}`;
      warnings.push(`เลขตำแหน่งพิมพ์เกินหลัก (${digitsOnly.length} หลัก) → ควรเป็น "${suggested}"`);
    } else if (digitsOnly.length === 11 && (digitsOnly.startsWith('5106') || digitsOnly.startsWith('5506'))) {
      const suf = cleaned.includes('(อ)') ? '(อ)' : '(ถ)';
      const tail7 = digitsOnly.slice(4);
      suggested = `55-1-06-${tail7.slice(0, 4)}-${tail7.slice(4, 7)}${suf}`;
      warnings.push(`เลขตำแหน่งพิมพ์ขาด 1 หลัก (${digitsOnly.length} หลัก) → ควรเป็น "${suggested}"`);
    } else if (digitsOnly.length > 0 && digitsOnly.length !== 12 && !/^01[\s-]*0[\s-]*1/i.test(cleaned)) {
      warnings.push(`จำนวนตัวเลขไม่ครบ 12 หลัก (${digitsOnly.length} หลัก): "${cleaned}"`);
    }
  }

  // 2. ตรวจจับรหัส 9 หลักไม่ตรงสายงาน (ยกเว้น ผอ.รพ.สต. ที่อาจมาจากหลายสายงาน และเคสปรับเกลี่ยที่แยกจัดการต่างหาก)
  if (!isDirector && !isReclassified) {
    const rule = getPositionPrefixRule(frameworkPos, 'ข้าราชการ');
    const parts = extractPositionNoParts(suggested);
    if (rule && !rule.isPermanentEmployee && !parts.isEmpty && parts.digits9 && parts.digits9.startsWith('55106') && parts.digits9 !== rule.digits9) {
      const runStr = parts.runNum !== null ? String(parts.runNum).padStart(3, '0') : '001';
      const suf = suggested.includes('(อ)') ? '(อ)' : '(ถ)';
      const fixedByPrefix = `${rule.prefix}-${runStr}${suf}`;
      warnings.push(`รหัส 9 หลักไม่ตรงสายงาน "${rule.position}" (พบ ${parts.digits9.slice(0,2)}-${parts.digits9.slice(2,3)}-${parts.digits9.slice(3,5)}-${parts.digits9.slice(5,9)} แต่สายงานนี้ต้องเป็น ${rule.prefix}) → แนะนำ "${fixedByPrefix}"`);
      suggested = fixedByPrefix;
    }
  }

  return {
    formatted: healCheck.wasHealed ? healCheck.healed : formatPositionNumber(cleaned),
    hasWarning: warnings.length > 0,
    warningText: warnings.join(' ; '),
    suggestedFix: warnings.length > 0 ? suggested : '',
    autoHealed
  };
}

function getTodayBeIsoStr() {
  const nowTh = new Date(Date.now() + (7 * 60 * 60 * 1000));
  return `${nowTh.getUTCFullYear() + 543}-${String(nowTh.getUTCMonth() + 1).padStart(2, '0')}-${String(nowTh.getUTCDate()).padStart(2, '0')}`;
}

function appendPositionHistoryText(oldHist, entry) {
  const cleanEntry = normalizeSpaces(entry || '');
  const base = String(oldHist || '').trim();
  if (!cleanEntry) return base;
  if (!base) return cleanEntry;
  if (base.includes(cleanEntry)) return base;
  return `${base} | ${cleanEntry}`.slice(0, 1000);
}

function isStandardCivilOrPermanentPositionNo(rawPosNo) {
  const parts = extractPositionNoParts(rawPosNo);
  if (parts.isEmpty) return false;
  if (parts.isPermanentEmployee) return true;
  if (parts.digits9 && parts.digits9.startsWith('55106')) return true;
  const digitsOnly = String(parts.raw || '').replace(/[^0-9]/g, '');
  if (digitsOnly.length === 12 && (parts.raw.includes('ถ') || parts.raw.includes('(อ)'))) return true;
  return false;
}

function isLegacyMophPositionNo(rawPosNo) {
  const raw = normalizeSpaces(rawPosNo || '');
  if (isEmptyPositionNoValue(raw)) return false;
  const std = formatPositionNumber(raw);
  if (isEmptyPositionNoValue(std)) return false;
  // หากมี (ถ) หรือ (อ) หรือรูปแบบมาตรฐาน อบจ. หรือเป็นเลขลูกจ้างประจำ ไม่ใช่เลขเดิม สธ.
  if (std.includes('(ถ)') || std.includes('(อ)') || std.includes('ถ')) return false;
  if (/^\d{2}-\d-\d{2}-\d{4}-\d{3}\((ถ|อ)\)$/.test(std)) return false;
  if (/^01[\s-]*0[\s-]*1/i.test(std)) return false;
  const digitsOnly = std.replace(/[^0-9]/g, '');
  if (/^0+$/.test(digitsOnly) && digitsOnly.length > 0) return false;
  if (digitsOnly.length === 12 && digitsOnly.startsWith('55106')) return false;
  return true;
}

function parseAutoTempPosStatus(positionHistory) {
  const hist = String(positionHistory || '').trim();
  if (!hist) return { isPendingAdminReview: false, legacyMophPosNo: '' };
  const pendingToken = 'รอแอดมินตรวจสอบ/แก้ไข';
  const confirmedToken = 'แอดมินตรวจสอบและยืนยันเลขตำแหน่งแล้ว';
  const pendingIdx = hist.lastIndexOf(pendingToken);
  const confirmedIdx = hist.lastIndexOf(confirmedToken);
  let legacyMophPosNo = '';
  const matches = Array.from(hist.matchAll(/เลขตำแหน่งเดิม\s*สธ\.?\s*:\s*([^)\]|]+)/g));
  if (matches.length > 0) {
    legacyMophPosNo = normalizeSpaces(matches[matches.length - 1][1] || '');
  }
  return {
    isPendingAdminReview: Boolean(pendingIdx >= 0 && pendingIdx > confirmedIdx),
    legacyMophPosNo
  };
}

function buildLegacyMophHistoryEntry(beDate, legacyPosNo) {
  const d = beDate || getTodayBeIsoStr();
  return `[${d}] ถ่ายโอนมาใหม่ (เลขตำแหน่งเดิม สธ.: ${normalizeSpaces(legacyPosNo || '-')}) ระบบออกเลขชั่วคราวให้อัตโนมัติ (รอแอดมินตรวจสอบ/แก้ไข)`;
}

function buildAdminConfirmedPosHistoryEntry(beDate, posNo) {
  const d = beDate || getTodayBeIsoStr();
  return `[${d}] แอดมินตรวจสอบและยืนยันเลขตำแหน่งแล้ว (${normalizeSpaces(posNo || '-')})`;
}

function inferOriginalPositionFromPosNo(rawPosNo, fallbackPos = '', fallbackLevel = '', fallbackPtype = 'ข้าราชการ') {
  const parts = extractPositionNoParts(rawPosNo);
  if (parts.isPermanentEmployee) {
    return {
      position: 'ลูกจ้างประจำ',
      level: 'ลูกจ้างประจำ',
      personnelType: 'ลูกจ้างประจำ'
    };
  }
  const matchedRule = parts.digits9
    ? POSITION_PREFIX_RULES.find((r) => !r.isPermanentEmployee && r.digits9 === parts.digits9)
    : null;
  const cleanFallbackPos = normalizeSpaces(fallbackPos || '');
  const cleanFallbackLvl = normalizeSpaces(fallbackLevel || '');
  const isFallbackTempLvl = isTempMaintenanceType(cleanFallbackLvl) || cleanFallbackLvl.includes('สัญญา');
  return {
    position: matchedRule ? matchedRule.position : (cleanFallbackPos || ''),
    level: isFallbackTempLvl ? '' : cleanFallbackLvl,
    personnelType: matchedRule ? 'ข้าราชการ' : (isTempMaintenanceType(fallbackPtype) ? 'ข้าราชการ' : (normalizeSpaces(fallbackPtype) || 'ข้าราชการ'))
  };
}

async function preserveVacantRowForPositionNo(db, opts = {}) {
  const {
    prevRow = null,
    oldPositionNo = '',
    reasonText = '',
    defaultBeToday = getTodayBeIsoStr(),
    excludeCid = '',
    fallbackSmlSeq = 0,
    fallbackHname = '',
    fallbackSmlSize = '',
    fallbackWorkGroup = '',
    fallbackHolderName = ''
  } = opts;
  const stdOldPosNo = formatPositionNumber(oldPositionNo || (prevRow ? prevRow.position_no : '') || '');
  if (isEmptyPositionNoValue(stdOldPosNo)) {
    return { created: false, reason: 'empty_position_no' };
  }
  const oldCompact = stdOldPosNo.replace(/[\s-]+/g, '').toLowerCase();
  const qCheckOld = await db.query(`
    SELECT cid FROM personnel_data70
    WHERE LOWER(REPLACE(REPLACE(TRIM(IFNULL(position_no, '')), '-', ''), ' ', '')) = ${sqlEsc(oldCompact)}
      ${excludeCid ? `AND TRIM(cid) COLLATE utf8_general_ci <> ${sqlEsc(excludeCid)} COLLATE utf8_general_ci` : ''}
    LIMIT 1;
  `);
  if (qCheckOld.rows && qCheckOld.rows.length > 0) {
    return { created: false, reason: 'already_exists', existingCid: String(qCheckOld.rows[0].cid || '').trim(), positionNo: stdOldPosNo };
  }

  const oldVacCid = await generateUniqueVacantCid(db);
  const oldHolderName = normalizeSpaces(prevRow?.fullname || fallbackHolderName || excludeCid || '-');
  const finalReason = normalizeSpaces(reasonText || `ว่างจากการเปลี่ยนประเภทบุคลากรของ ${oldHolderName}`);
  const oldVacNote = finalReason.slice(0, 255);
  const oldVacHist = appendPositionHistoryText(prevRow?.position_history, `[${defaultBeToday}] ${finalReason}`);

  const oldSmlSeq = Number(prevRow?.sml_seq || fallbackSmlSeq || 0) || 0;
  const oldHname = normalizeHospitalShortPrefix(prevRow?.hname || fallbackHname || '');
  const oldSmlSize = String(prevRow?.facility_size || prevRow?.sml_size || fallbackSmlSize || '').trim().toUpperCase();
  const oldWorkGroup = normalizeSpaces(prevRow?.work_group || fallbackWorkGroup || '');

  const prevWasTemp = isTempMaintenanceType(prevRow?.personnel_type || '');
  let oldPosName = normalizeSpaces(prevRow?.current_position || '');
  let oldPosLevel = normalizeSpaces(prevRow?.current_level || '');
  let oldPtype = normalizePersonnelType(prevRow?.personnel_type, oldPosName);
  if (prevWasTemp || !oldPosName || isTempMaintenanceType(oldPosLevel)) {
    const inferred = inferOriginalPositionFromPosNo(stdOldPosNo, prevRow?.first_position || oldPosName, oldPosLevel, oldPtype);
    oldPosName = inferred.position || oldPosName;
    oldPosLevel = inferred.level;
    oldPtype = inferred.personnelType;
  } else if (extractPositionNoParts(stdOldPosNo).isPermanentEmployee) {
    oldPosName = oldPosName || 'ลูกจ้างประจำ';
    oldPosLevel = 'ลูกจ้างประจำ';
    oldPtype = 'ลูกจ้างประจำ';
  }

  const qNextVacSeq = await db.query("SELECT COALESCE(MAX(seq_no), 0) + 1 AS next_seq FROM personnel_data70;");
  const vacSeqNo = Number(qNextVacSeq.rows[0]?.next_seq || 1);

  await db.query(`
    INSERT INTO personnel_data70 (
      seq_no, sml_seq, hname, sml_size, facility_size, cid, bank_account, fullname, birth_date, transfer_date,
      current_position, current_level, work_group, position_no, position_history, edu_degree, edu_major,
      salary, allowance, position_allowance, pts_allowance, psr_allowance, house_rent, child_tuition,
      gpf_member, gpf_amount, ch11_allowance, total_income, coop_member,
      first_appoint_date, first_position, first_level,
      phone, email,
      employment_status, employment_status_date, employment_status_note,
      personnel_type, contract_type, wage_pay_type, contract_start_date, contract_end_date
    ) VALUES (
      ${vacSeqNo},
      ${oldSmlSeq},
      ${sqlEsc(oldHname)},
      ${sqlEsc(oldSmlSize)},
      ${sqlEsc(oldSmlSize)},
      ${sqlEsc(oldVacCid)},
      '',
      'อัตราว่าง',
      '',
      '',
      ${sqlEsc(oldPosName)},
      ${sqlEsc(oldPosLevel)},
      ${sqlEsc(oldWorkGroup)},
      ${sqlEsc(stdOldPosNo)},
      ${sqlEsc(oldVacHist)},
      '',
      '',
      0, 0, 0, 0, 0, 0, 0,
      'ไม่เป็น', 0, 0, 0, 'ไม่ได้เป็นสมาชิกสหกรณ์',
      '', '', '',
      '', '',
      '',
      ${sqlEsc(defaultBeToday)},
      ${sqlEsc(oldVacNote)},
      ${sqlEsc(oldPtype)},
      '', '', '', ''
    );
  `);

  return {
    created: true,
    vacantCid: oldVacCid,
    positionNo: stdOldPosNo,
    positionName: oldPosName,
    positionLevel: oldPosLevel,
    personnelType: oldPtype,
    smlSeq: oldSmlSeq,
    hname: oldHname,
    workGroup: oldWorkGroup,
    reasonText: finalReason
  };
}

function filterActivePersonnelForExport(records) {
  if (!Array.isArray(records)) return [];
  return records.filter((row) => {
    if (!row) return false;
    if (isVacantPersonnelRow(row)) return false;
    if (isSeparatedStatusValue(row.employment_status)) return false;
    return true;
  });
}

function isVacantPersonnelRow(row) {
  if (!row) return true;
  if (row.is_vacant === true || row.filled === false) return true;
  const cidStr = String(row.cid || '').trim().toUpperCase();
  if (cidStr.startsWith('VAC')) return true;
  const name = normalizeSpaces(row.fullname || row.name || '');
  if (!name || name === '-') return true;
  if (/^(ว่าง|อัตราว่าง|ตำแหน่งว่าง)(\s|$|\(|\[|-)/i.test(name)) return true;
  if (name === 'อัตราว่าง' || name === 'ตำแหน่งว่าง' || name === 'ว่าง') return true;
  return false;
}

function isEmptyPositionNoValue(rawPosNo) {
  return extractPositionNoParts(rawPosNo).isEmpty;
}

// ตรวจจับเลขตำแหน่งหลอก/จำลองหรือรอออกเลขใหม่ (ห้ามสร้างหรือแสดงเป็นแถวอัตราว่างจำลองใน Web-First Source of Truth #057)
function isDummyOrPendingPositionNo(rawPosNo) {
  const s = normalizeSpaces(thaiToArabicDigits(rawPosNo || '')).trim();
  if (!s) return true;
  if (isEmptyPositionNoValue(s)) return true;
  if (/^[-–—]+$/.test(s)) return true;
  if (/^(ว่าง|ไม่มี|รอออกเลขตำแหน่งใหม่|รอเลขตำแหน่ง|รอเลข|pending|null|none|n\/a)$/i.test(s)) return true;
  if (/รอออกเลข|รอเลขตำแหน่ง/i.test(s)) return true;
  if (/x{2,}/i.test(s)) return true; // เช่น 55-1-06-xxxx-xxx (ถ), xxxx-xxx
  if (/[…\.]{2,}/.test(s)) return true;
  return false;
}

// ตรวจสอบว่าเป็นเลขที่ตำแหน่งจริงตามโครงสร้างมาตรฐาน อบจ./ถ่ายโอน (ไม่ใช่เลขหลอก xxxx-xxx หรือว่าง/รอออกเลขใหม่)
function isValidOfficialPositionNo(rawPosNo) {
  if (isDummyOrPendingPositionNo(rawPosNo)) return false;
  const fmt = formatPositionNumber(normalizeSpaces(thaiToArabicDigits(rawPosNo || '')));
  if (isDummyOrPendingPositionNo(fmt)) return false;
  if (/^\d{2}-\d-\d{2}-\d{4}-\d{3}\([ถอ]\)$/.test(fmt)) return true;
  if (/^01-0-1\(-ถ\)-\d{3}$/.test(fmt)) return true;
  return false;
}

function inferDefaultWorkGroupFromPosition(posName) {
  const p = normalizeSpaces(posName || '');
  if (/ผู้อำนวยการ|ผอ\./.test(p)) return 'ผอ.รพ.สต.';
  if (/การเงินและบัญชี|ธุรการ/.test(p)) return 'กลุ่มบริหารสาธารณสุข';
  if (/แพทย์แผนไทย|เภสัช|ทันต|กายภาพ|พยาบาล/.test(p)) return 'กลุ่มเวชปฏิบัติครอบครัว';
  if (/เจ้าพนักงานสาธารณสุข|นักวิชาการสาธารณสุข|นักสาธารณสุข/.test(p)) return 'กลุ่มส่งเสริมป้องกันควบคุมโรค';
  return 'กลุ่มเวชปฏิบัติครอบครัว';
}

function cleanPositionBaseTitle2570(raw) {
  return normalizeSpaces(String(raw || ''))
    .replace(/\s*(ปก\.\/ชก\.|ปง\.\/ชง\.|ชำนาญการพิเศษ|ชำนาญการ|ปฏิบัติการ|ปฎิบัติการ|ชำนาญงาน|ปฏิบัติงาน|ปฎิบัติงาน|อาวุโส|เชี่ยวชาญ|ทักษะพิเศษ).*$/i, '')
    .trim();
}

function isExactSamePositionBase2570(posA, posB) {
  const a = cleanPositionBaseTitle2570(posA);
  const b = cleanPositionBaseTitle2570(posB);
  return Boolean(a && b && a === b);
}

const CLINICAL_SPECIALIST_BASE_TITLES_2570 = new Set([
  'แพทย์แผนไทย',
  'เจ้าพนักงานทันตสาธารณสุข',
  'เจ้าพนักงานเภสัชกรรม',
  'นักกายภาพบำบัด',
  'เภสัชกร'
]);

function isClinicalSpecialistPosition2570(pos) {
  return CLINICAL_SPECIALIST_BASE_TITLES_2570.has(cleanPositionBaseTitle2570(pos));
}

function isSameJobFamilyPosition2570(posA, posB) {
  const a = cleanPositionBaseTitle2570(posA);
  const b = cleanPositionBaseTitle2570(posB);
  if (!a || !b) return false;
  if (a === b) return true;
  const ra = getPositionPrefixRule(a, 'ข้าราชการ');
  const rb = getPositionPrefixRule(b, 'ข้าราชการ');
  if (ra && rb && ra.digits9 && rb.digits9 && ra.digits9 === rb.digits9) return true;
  return false;
}

function getStandardGroupQuotaBySize(size) {
  const sz = String(size || 'S').trim().toUpperCase();
  if (sz === 'L') {
    return { size: 'L', total: 14, groups: { 'ผอ.รพ.สต.': 1, 'กลุ่มบริหารสาธารณสุข': 3, 'กลุ่มส่งเสริมป้องกันควบคุมโรค': 4, 'กลุ่มเวชปฏิบัติครอบครัว': 6 } };
  }
  if (sz === 'M') {
    return { size: 'M', total: 12, groups: { 'ผอ.รพ.สต.': 1, 'กลุ่มบริหารสาธารณสุข': 3, 'กลุ่มส่งเสริมป้องกันควบคุมโรค': 3, 'กลุ่มเวชปฏิบัติครอบครัว': 5 } };
  }
  return { size: 'S', total: 7, groups: { 'ผอ.รพ.สต.': 1, 'กลุ่มบริหารสาธารณสุข': 2, 'กลุ่มส่งเสริมป้องกันควบคุมโรค': 2, 'กลุ่มเวชปฏิบัติครอบครัว': 2 } };
}

// ============================================================================
// กฎมาตรฐานโครงสร้าง รพ.สต. ครบทั้ง 3 ขนาด:
//   - Size S (7 อัตรา = ผอ. 1 + 2/2/2)  (#070)
//   - Size M (12 อัตรา = ผอ. 1 + 3/3/5) (#071)
//   - Size L (14 อัตรา = ผอ. 1 + 3/4/6) (#072)
// พร้อมเกณฑ์ระดับตำแหน่ง (ปง./ชง. vs ปก./ชก. และ Non-Downgrade)
// ============================================================================
const SIZE_S_STANDARD_SLOTS = [
  {
    slot_order: 1,
    work_group: 'ผอ.รพ.สต.',
    allowed_positions: ['นักวิชาการสาธารณสุข', 'พยาบาลวิชาชีพ', 'เจ้าพนักงานสาธารณสุข', 'นักสาธารณสุข'],
    default_vacant_position: 'ผู้อำนวยการโรงพยาบาลส่งเสริมสุขภาพตำบล',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 2,
    work_group: 'กลุ่มบริหารสาธารณสุข',
    allowed_positions: ['นักวิชาการสาธารณสุข', 'นักสาธารณสุข', 'เจ้าพนักงานสาธารณสุข'],
    default_vacant_position: 'นักวิชาการสาธารณสุข',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 3,
    work_group: 'กลุ่มบริหารสาธารณสุข',
    allowed_positions: ['เจ้าพนักงานการเงินและบัญชี', 'เจ้าพนักงานธุรการ'],
    preferred_position: 'เจ้าพนักงานการเงินและบัญชี',
    default_vacant_position: 'เจ้าพนักงานการเงินและบัญชี',
    default_vacant_level: 'ปง./ชง.'
  },
  {
    slot_order: 4,
    work_group: 'กลุ่มส่งเสริมป้องกันควบคุมโรค',
    allowed_positions: ['พยาบาลวิชาชีพ'],
    default_vacant_position: 'พยาบาลวิชาชีพ',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 5,
    work_group: 'กลุ่มส่งเสริมป้องกันควบคุมโรค',
    allowed_positions: ['นักวิชาการสาธารณสุข', 'นักสาธารณสุข', 'เจ้าพนักงานสาธารณสุข', 'เจ้าพนักงานทันตสาธารณสุข'],
    default_vacant_position: 'นักสาธารณสุข',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 6,
    work_group: 'กลุ่มเวชปฏิบัติครอบครัว',
    allowed_positions: ['พยาบาลวิชาชีพ'],
    default_vacant_position: 'พยาบาลวิชาชีพ',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 7,
    work_group: 'กลุ่มเวชปฏิบัติครอบครัว',
    allowed_positions: ['นักวิชาการสาธารณสุข', 'นักสาธารณสุข', 'นักกายภาพบำบัด', 'แพทย์แผนไทย', 'เจ้าพนักงานสาธารณสุข', 'เจ้าพนักงานทันตสาธารณสุข', 'เจ้าพนักงานเภสัชกรรม'],
    default_vacant_position: 'แพทย์แผนไทย',
    default_vacant_level: 'ปก./ชก.'
  }
];

const SIZE_M_STANDARD_SLOTS = [
  {
    slot_order: 1,
    work_group: 'ผอ.รพ.สต.',
    allowed_positions: ['นักวิชาการสาธารณสุข', 'พยาบาลวิชาชีพ', 'เจ้าพนักงานสาธารณสุข', 'นักสาธารณสุข'],
    default_vacant_position: 'ผู้อำนวยการโรงพยาบาลส่งเสริมสุขภาพตำบล',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 2,
    work_group: 'กลุ่มบริหารสาธารณสุข',
    allowed_positions: ['นักวิชาการสาธารณสุข', 'นักสาธารณสุข', 'เจ้าพนักงานสาธารณสุข'],
    default_vacant_position: 'นักวิชาการสาธารณสุข',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 3,
    work_group: 'กลุ่มบริหารสาธารณสุข',
    allowed_positions: ['เจ้าพนักงานการเงินและบัญชี', 'เจ้าพนักงานธุรการ'],
    preferred_position: 'เจ้าพนักงานการเงินและบัญชี',
    default_vacant_position: 'เจ้าพนักงานการเงินและบัญชี',
    default_vacant_level: 'ปง./ชง.'
  },
  {
    slot_order: 4,
    work_group: 'กลุ่มบริหารสาธารณสุข',
    allowed_positions: ['เจ้าพนักงานการเงินและบัญชี', 'เจ้าพนักงานธุรการ'],
    preferred_position: 'เจ้าพนักงานธุรการ',
    default_vacant_position: 'เจ้าพนักงานธุรการ',
    default_vacant_level: 'ปง./ชง.'
  },
  {
    slot_order: 5,
    work_group: 'กลุ่มส่งเสริมป้องกันควบคุมโรค',
    allowed_positions: ['พยาบาลวิชาชีพ'],
    default_vacant_position: 'พยาบาลวิชาชีพ',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 6,
    work_group: 'กลุ่มส่งเสริมป้องกันควบคุมโรค',
    allowed_positions: ['นักวิชาการสาธารณสุข', 'นักสาธารณสุข', 'เจ้าพนักงานสาธารณสุข'],
    default_vacant_position: 'นักวิชาการสาธารณสุข',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 7,
    work_group: 'กลุ่มส่งเสริมป้องกันควบคุมโรค',
    allowed_positions: ['นักวิชาการสาธารณสุข', 'นักสาธารณสุข', 'เจ้าพนักงานทันตสาธารณสุข'],
    default_vacant_position: 'เจ้าพนักงานทันตสาธารณสุข',
    default_vacant_level: 'ปง./ชง.'
  },
  {
    slot_order: 8,
    work_group: 'กลุ่มเวชปฏิบัติครอบครัว',
    allowed_positions: ['พยาบาลวิชาชีพ'],
    default_vacant_position: 'พยาบาลวิชาชีพ',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 9,
    work_group: 'กลุ่มเวชปฏิบัติครอบครัว',
    allowed_positions: ['พยาบาลวิชาชีพ'],
    default_vacant_position: 'พยาบาลวิชาชีพ',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 10,
    work_group: 'กลุ่มเวชปฏิบัติครอบครัว',
    allowed_positions: ['นักวิชาการสาธารณสุข', 'นักสาธารณสุข', 'เจ้าพนักงานสาธารณสุข', 'เจ้าพนักงานทันตสาธารณสุข'],
    default_vacant_position: 'นักวิชาการสาธารณสุข',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 11,
    work_group: 'กลุ่มเวชปฏิบัติครอบครัว',
    allowed_positions: ['นักกายภาพบำบัด', 'แพทย์แผนไทย', 'เจ้าพนักงานสาธารณสุข'],
    default_vacant_position: 'แพทย์แผนไทย',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 12,
    work_group: 'กลุ่มเวชปฏิบัติครอบครัว',
    allowed_positions: ['นักวิชาการสาธารณสุข', 'นักสาธารณสุข', 'เภสัชกร', 'เจ้าพนักงานเภสัชกรรม'],
    default_vacant_position: 'เจ้าพนักงานเภสัชกรรม',
    default_vacant_level: 'ปง./ชง.'
  }
];

const SIZE_L_STANDARD_SLOTS = [
  {
    slot_order: 1,
    work_group: 'ผอ.รพ.สต.',
    allowed_positions: ['นักวิชาการสาธารณสุข', 'พยาบาลวิชาชีพ', 'เจ้าพนักงานสาธารณสุข', 'นักสาธารณสุข'],
    default_vacant_position: 'ผู้อำนวยการโรงพยาบาลส่งเสริมสุขภาพตำบล',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 2,
    work_group: 'กลุ่มบริหารสาธารณสุข',
    allowed_positions: ['นักวิชาการสาธารณสุข', 'นักสาธารณสุข', 'เจ้าพนักงานสาธารณสุข'],
    default_vacant_position: 'นักวิชาการสาธารณสุข',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 3,
    work_group: 'กลุ่มบริหารสาธารณสุข',
    allowed_positions: ['เจ้าพนักงานการเงินและบัญชี'],
    preferred_position: 'เจ้าพนักงานการเงินและบัญชี',
    default_vacant_position: 'เจ้าพนักงานการเงินและบัญชี',
    default_vacant_level: 'ปง./ชง.'
  },
  {
    slot_order: 4,
    work_group: 'กลุ่มบริหารสาธารณสุข',
    allowed_positions: ['เจ้าพนักงานธุรการ'],
    preferred_position: 'เจ้าพนักงานธุรการ',
    default_vacant_position: 'เจ้าพนักงานธุรการ',
    default_vacant_level: 'ปง./ชง.'
  },
  {
    slot_order: 5,
    work_group: 'กลุ่มส่งเสริมป้องกันควบคุมโรค',
    allowed_positions: ['พยาบาลวิชาชีพ'],
    default_vacant_position: 'พยาบาลวิชาชีพ',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 6,
    work_group: 'กลุ่มส่งเสริมป้องกันควบคุมโรค',
    allowed_positions: ['นักวิชาการสาธารณสุข', 'นักสาธารณสุข', 'เจ้าพนักงานสาธารณสุข'],
    default_vacant_position: 'นักวิชาการสาธารณสุข',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 7,
    work_group: 'กลุ่มส่งเสริมป้องกันควบคุมโรค',
    allowed_positions: ['นักวิชาการสาธารณสุข', 'นักสาธารณสุข', 'เจ้าพนักงานสาธารณสุข'],
    default_vacant_position: 'นักสาธารณสุข',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 8,
    work_group: 'กลุ่มส่งเสริมป้องกันควบคุมโรค',
    allowed_positions: ['นักวิชาการสาธารณสุข', 'นักสาธารณสุข', 'เจ้าพนักงานทันตสาธารณสุข'],
    default_vacant_position: 'เจ้าพนักงานทันตสาธารณสุข',
    default_vacant_level: 'ปง./ชง.'
  },
  {
    slot_order: 9,
    work_group: 'กลุ่มเวชปฏิบัติครอบครัว',
    allowed_positions: ['พยาบาลวิชาชีพ'],
    default_vacant_position: 'พยาบาลวิชาชีพ',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 10,
    work_group: 'กลุ่มเวชปฏิบัติครอบครัว',
    allowed_positions: ['พยาบาลวิชาชีพ'],
    default_vacant_position: 'พยาบาลวิชาชีพ',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 11,
    work_group: 'กลุ่มเวชปฏิบัติครอบครัว',
    allowed_positions: ['นักวิชาการสาธารณสุข', 'นักสาธารณสุข', 'เจ้าพนักงานสาธารณสุข', 'เจ้าพนักงานทันตสาธารณสุข'],
    default_vacant_position: 'นักวิชาการสาธารณสุข',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 12,
    work_group: 'กลุ่มเวชปฏิบัติครอบครัว',
    allowed_positions: ['นักวิชาการสาธารณสุข', 'นักสาธารณสุข', 'เจ้าพนักงานสาธารณสุข', 'เจ้าพนักงานทันตสาธารณสุข'],
    default_vacant_position: 'นักสาธารณสุข',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 13,
    work_group: 'กลุ่มเวชปฏิบัติครอบครัว',
    allowed_positions: ['นักกายภาพบำบัด', 'แพทย์แผนไทย', 'เจ้าพนักงานสาธารณสุข'],
    default_vacant_position: 'แพทย์แผนไทย',
    default_vacant_level: 'ปก./ชก.'
  },
  {
    slot_order: 14,
    work_group: 'กลุ่มเวชปฏิบัติครอบครัว',
    allowed_positions: ['นักวิชาการสาธารณสุข', 'นักสาธารณสุข', 'เภสัชกร', 'เจ้าพนักงานเภสัชกรรม'],
    default_vacant_position: 'เจ้าพนักงานเภสัชกรรม',
    default_vacant_level: 'ปง./ชง.'
  }
];

function getStandardSlotSpecsBySize(size) {
  const sz = String(size || '').trim().toUpperCase();
  if (sz === 'S') return SIZE_S_STANDARD_SLOTS;
  if (sz === 'M') return SIZE_M_STANDARD_SLOTS;
  if (sz === 'L') return SIZE_L_STANDARD_SLOTS;
  return null;
}

function extractDirectorBasePosition2570(rawPos) {
  let s = cleanPositionBaseTitle2570(rawPos || '');
  s = s.replace(/^ผู้อำนวยการโรงพยาบาลส่งเสริมสุขภาพตำบล\s*/, '')
    .replace(/^ผอ\.?\s*รพ\.?\s*สต\.?\s*/, '')
    .replace(/[()]/g, '')
    .trim();
  return cleanPositionBaseTitle2570(s);
}

// แยกประเภทสายงาน: สายทั่วไป ('general') -> ว่างเป็น "ปง./ชง." | สายวิชาการ ('academic') -> ว่างเป็น "ปก./ชก."
function getPositionTrack2570(positionTitle) {
  const base = extractDirectorBasePosition2570(positionTitle) || cleanPositionBaseTitle2570(positionTitle);
  if (/^(?:เจ้าพนักงาน|นายช่าง|ช่าง|พนักงาน)/.test(base)) return 'general';
  return 'academic';
}

function normalizePositionLevelByTrackAndStatus(positionTitle, rawLevel, isVacant) {
  const track = getPositionTrack2570(positionTitle);
  const vacantDefault = track === 'general' ? 'ปง./ชง.' : 'ปก./ชก.';
  if (isVacant) return vacantDefault;
  // กรณีมีคนครองตำแหน่ง: คงระดับจริงของบุคลากรไว้เสมอ (Non-Downgrade Rule)
  const cleanLvl = normalizeSpaces(String(rawLevel || '')).replace('ปฎิบัติ', 'ปฏิบัติ');
  if (cleanLvl && !/^(?:ปก\.\/ชก\.|ปง\.\/ชง\.|-)$/.test(cleanLvl)) {
    return cleanLvl;
  }
  return cleanLvl || (track === 'general' ? 'ปฏิบัติงาน' : 'ปฏิบัติการ');
}

function isPositionAllowedInStandardSlot(slotSpecs, slotOrder, positionTitle) {
  const spec = Array.isArray(slotSpecs) ? slotSpecs.find((x) => x.slot_order === Number(slotOrder)) : null;
  if (!spec) return false;
  const base = Number(slotOrder) === 1
    ? extractDirectorBasePosition2570(positionTitle)
    : cleanPositionBaseTitle2570(positionTitle);
  if (!base) return Number(slotOrder) === 1 && /ผู้อำนวยการ|ผอ\./.test(String(positionTitle || ''));
  return spec.allowed_positions.some((allowed) => base === allowed);
}

function isPositionAllowedInSizeSSlot(slotOrder, positionTitle) {
  return isPositionAllowedInStandardSlot(SIZE_S_STANDARD_SLOTS, slotOrder, positionTitle);
}

function isPositionAllowedInSizeMSlot(slotOrder, positionTitle) {
  return isPositionAllowedInStandardSlot(SIZE_M_STANDARD_SLOTS, slotOrder, positionTitle);
}

function isPositionAllowedInSizeLSlot(slotOrder, positionTitle) {
  return isPositionAllowedInStandardSlot(SIZE_L_STANDARD_SLOTS, slotOrder, positionTitle);
}

// ============================================================================
// กฎตรวจสอบบังคับก่อนบันทึก: ตำแหน่ง ผอ.รพ.สต. (4 ตำแหน่งมาตรฐาน) + ตำแหน่งตามกลุ่มงานและลำดับ S/M/L (#073)
// Hard Save Block ทั้งใน save_data70, director_save_staff และ save_manpower_framework
// ============================================================================
const ALLOWED_DIRECTOR_POSITIONS_STANDARD = [
  'นักวิชาการสาธารณสุข',
  'พยาบาลวิชาชีพ',
  'เจ้าพนักงานสาธารณสุข',
  'นักสาธารณสุข'
];

// กฎควบคุมตำแหน่งนอกกรอบและลูกจ้างประจำ (#076 — กฎข้อที่ 33):
// - อนุญาตเฉพาะ Size M (12 อัตรา) และ Size L (14 อัตรา) เท่านั้น (ห้ามลงใน Size S = 7 อัตรา โดยเด็ดขาด)
// - ลงแทนได้เฉพาะช่องที่มีตัวเลือกกลุ่ม "เจ้าพนักงาน" เท่านั้น (ห้ามลงช่อง ผอ. และช่องบังคับเฉพาะพยาบาลวิชาชีพ)
const CHAO_PHANAG_NGAN_ALLOWED_SLOTS = {
  S: [],
  M: [2, 3, 4, 6, 7, 10, 11, 12],
  L: [2, 3, 4, 6, 7, 8, 11, 12, 13, 14]
};

const STANDARD_FRAMEWORK_POSITIONS_ALL = [
  'นักวิชาการสาธารณสุข',
  'พยาบาลวิชาชีพ',
  'เจ้าพนักงานสาธารณสุข',
  'นักสาธารณสุข',
  'เจ้าพนักงานการเงินและบัญชี',
  'เจ้าพนักงานธุรการ',
  'เจ้าพนักงานทันตสาธารณสุข',
  'นักกายภาพบำบัด',
  'แพทย์แผนไทย',
  'เภสัชกร',
  'เจ้าพนักงานเภสัชกรรม'
];

function isOutOfFrameworkOrPermanentPosition2570(positionTitle, personnelType, positionNo) {
  const pType = normalizePersonnelType(personnelType || '', positionTitle || '');
  if (isTempMaintenanceType(pType)) return false;
  if (pType === 'ลูกจ้างประจำ') return true;
  const rawPos = normalizeSpaces(positionTitle || '');
  if (/ลูกจ้างประจำ/.test(rawPos)) return true;
  if (positionNo && /^01-0-1\(-ถ\)-/.test(formatPositionNumber(positionNo))) return true;
  if (!rawPos) return false;
  if (/^(?:ผู้อำนวยการ|ผอ\.)/.test(rawPos)) {
    const dirBase = extractDirectorBasePosition2570(rawPos);
    if (!dirBase) return false;
    return !STANDARD_FRAMEWORK_POSITIONS_ALL.includes(dirBase);
  }
  const base = cleanPositionBaseTitle2570(rawPos);
  if (!base) return false;
  return !STANDARD_FRAMEWORK_POSITIONS_ALL.includes(base);
}

function formatChaoPhanagNganAllowedSlotsHint(smlSize) {
  const sz = String(smlSize || '').trim().toUpperCase();
  if (sz === 'L') {
    return 'ลำดับที่ 2, 3, 4 (กลุ่มบริหารสาธารณสุข), ลำดับที่ 6, 7, 8 (กลุ่มส่งเสริมป้องกันควบคุมโรค), และลำดับที่ 11, 12, 13, 14 (กลุ่มเวชปฏิบัติครอบครัว)';
  }
  return 'ลำดับที่ 2, 3, 4 (กลุ่มบริหารสาธารณสุข), ลำดับที่ 6, 7 (กลุ่มส่งเสริมป้องกันควบคุมโรค), และลำดับที่ 10, 11, 12 (กลุ่มเวชปฏิบัติครอบครัว)';
}

// ============================================================================
// ระบบพักและดึงคืนเลขตำแหน่งข้าราชการเดิมเมื่อลูกจ้างประจำ (ประเภท 2) เข้าลงแทน/พ้นสภาพ (#077)
// - ขาเข้า: ย้ายเลขตำแหน่งข้าราชการ (55-1-06-...) ของช่องว่างไปพักใน manpower_replaced_positions (ไม่นับเกิน 12/14 อัตรา)
// - ขาออก: เมื่อลูกจ้างประจำพ้นสภาพ/เกษียณ/ย้ายออก/ถูกลบ ดึงเลขข้าราชการเดิมคืนเป็น [อัตราว่าง] ในกลุ่มงานและลำดับเดิมอัตโนมัติ
// ============================================================================
const PERMANENT_PARK_SOURCE_PREFIX = 'permanent_emp_slot_replacement';

function isCivilServicePositionNo2570(rawPosNo) {
  const std = formatPositionNumber(rawPosNo || '');
  if (!std || isEmptyPositionNoValue(std) || isDummyOrPendingPositionNo(std)) return false;
  return /^55-\d-\d{2}-\d{4}-\d{3}/.test(std);
}

function buildPermanentParkedReasonText(permFullname, workGroup, slotOrder) {
  const wgClean = normalizeFrameworkWorkGroup(workGroup || '');
  const wgPhrase = wgClean.startsWith('กลุ่ม') ? wgClean : `กลุ่ม${wgClean}`;
  const ordNum = Number(slotOrder || 0);
  const ordPart = ordNum > 0 ? ` ลำดับที่ ${ordNum}` : '';
  return `พักเลขตำแหน่งข้าราชการชั่วคราว (มีลูกจ้างประจำ ${normalizeSpaces(permFullname || '-')} ครองอัตราแทนใน${wgPhrase}${ordPart})`.slice(0, 500);
}

async function parkCivilPositionForPermanentEmployee(db, opts) {
  const o = opts || {};
  const smlSeq = Number(o.smlSeq || 0) || 0;
  const hname = normalizeHospitalShortPrefix(o.hname || '');
  const smlSize = String(o.smlSize || '').trim().toUpperCase();
  const workGroup = normalizeFrameworkWorkGroup(o.workGroup || '');
  const slotOrder = Number(o.slotOrder || 0) || 0;
  const oldPosNo = formatPositionNumber(o.oldPosNo || '');
  const oldPosName = normalizeSpaces(o.oldPosName || '') || inferOriginalPositionFromPosNo(oldPosNo) || 'เจ้าพนักงานสาธารณสุข';
  const oldLevel = normalizePositionLevelByTrackAndStatus(oldPosName, o.oldLevel || '', true);
  const permCid = cleanCid13(o.permCid || '');
  const permFullname = normalizeSpaces(o.permFullname || '') || permCid || '-';
  const permPosition = normalizeSpaces(o.permPosition || '') || 'ลูกจ้างประจำ';
  const permPosNo = formatPositionNumber(o.permPosNo || '') || permCid;
  if (!smlSeq || !isCivilServicePositionNo2570(oldPosNo)) return { parked: false };

  await ensureManpowerReplacedPositionsTable(db);
  const sourceTag = permCid ? `${PERMANENT_PARK_SOURCE_PREFIX}:${permCid}` : PERMANENT_PARK_SOURCE_PREFIX;
  const reasonText = buildPermanentParkedReasonText(permFullname, workGroup, slotOrder);
  const oldPosKey = normalizePositionNoKey(oldPosNo);

  const qEx = await db.query(`
    SELECT id, old_position_no FROM manpower_replaced_positions
    WHERE sml_seq = ${smlSeq};
  `);
  const existingRow = (qEx.rows || []).find((r) => normalizePositionNoKey(r.old_position_no || '') === oldPosKey);
  if (existingRow) {
    await db.query(`
      UPDATE manpower_replaced_positions
      SET hname = ${sqlEsc(hname)},
          sml_size = ${sqlEsc(smlSize)},
          work_group = ${sqlEsc(workGroup)},
          old_position_no = ${sqlEsc(oldPosNo)},
          old_position_name = ${sqlEsc(oldPosName)},
          old_level = ${sqlEsc(oldLevel)},
          replaced_by_position = ${sqlEsc(permPosition)},
          replaced_by_slot_order = ${slotOrder},
          replaced_by_position_no = ${sqlEsc(permPosNo)},
          replaced_by_fullname = ${sqlEsc(permFullname)},
          reason = ${sqlEsc(reasonText)},
          source_file = ${sqlEsc(sourceTag)}
      WHERE id = ${Number(existingRow.id)};
    `);
  } else {
    await db.query(`
      INSERT INTO manpower_replaced_positions (
        sml_seq, hname, sml_size, work_group,
        old_position_no, old_position_name, old_level,
        replaced_by_position, replaced_by_slot_order, replaced_by_position_no,
        replaced_by_fullname, reason, source_file
      ) VALUES (
        ${smlSeq}, ${sqlEsc(hname)}, ${sqlEsc(smlSize)}, ${sqlEsc(workGroup)},
        ${sqlEsc(oldPosNo)}, ${sqlEsc(oldPosName)}, ${sqlEsc(oldLevel)},
        ${sqlEsc(permPosition)}, ${slotOrder}, ${sqlEsc(permPosNo)},
        ${sqlEsc(permFullname)}, ${sqlEsc(reasonText)}, ${sqlEsc(sourceTag)}
      );
    `);
  }

  // ลบแถว VAC* ใน personnel_data70 ที่ถือเลขข้าราชการที่เพิ่งย้ายเข้ากล่องพัก (ป้องกันนับซ้อนเกินกรอบ 12/14 อัตรา)
  try {
    const qVac = await db.query(`
      SELECT cid, position_no FROM personnel_data70
      WHERE sml_seq = ${smlSeq}
        AND (UPPER(TRIM(cid)) LIKE 'VAC%' OR TRIM(COALESCE(fullname,'')) IN ('', 'ว่าง', 'อัตราว่าง', 'ตำแหน่งว่าง'));
    `);
    for (const vr of (qVac.rows || [])) {
      if (normalizePositionNoKey(vr.position_no || '') === oldPosKey) {
        await db.query(`DELETE FROM personnel_data70 WHERE cid = ${sqlEsc(vr.cid)};`);
      }
    }
  } catch (_) {}

  return { parked: true, oldPosNo, oldPosName, oldLevel, workGroup, slotOrder, reasonText };
}

async function syncPermanentEmployeeInboundSlotReplacement(db, opts) {
  const o = opts || {};
  const smlSeq = Number(o.smlSeq || 0) || 0;
  const smlSize = String(o.smlSize || '').trim().toUpperCase();
  const permCid = cleanCid13(o.permCid || '');
  if (!smlSeq || (smlSize !== 'M' && smlSize !== 'L') || permCid.length !== 13) return { synced: false };

  const hname = normalizeHospitalShortPrefix(o.hname || '');
  const permFullname = normalizeSpaces(o.permFullname || '') || permCid;
  const permPosition = normalizeSpaces(o.permPosition || '') || 'ลูกจ้างประจำ';
  const permLevel = normalizeSpaces(o.permLevel || '') || 'ลูกจ้างประจำ';
  const permPosNo = formatPositionNumber(o.permPosNo || '');
  const preferredWg = normalizeWorkGroupNullable(o.workGroup || '');
  const allowedCpn = CHAO_PHANAG_NGAN_ALLOWED_SLOTS[smlSize] || [];
  if (allowedCpn.length === 0) return { synced: false };

  await ensureManpowerFrameworkTable(db);
  await ensureManpowerReplacedPositionsTable(db);

  const qMf = await db.query(`
    SELECT id, sml_seq, hname, work_group, slot_order,
           old_position_no, new_position_no, framework_position, framework_level,
           assigned_cid, remark
    FROM manpower_framework
    WHERE sml_seq = ${smlSeq}
    ORDER BY slot_order ASC, id ASC;
  `);
  const mfRows = qMf.rows || [];
  if (mfRows.length === 0) return { synced: false };

  // 1) หากลูกจ้างประจำคนนี้ครองช่องอยู่ใน manpower_framework แล้ว ให้อัปเดตชื่อ/ตำแหน่งให้เป็นปัจจุบัน
  const existingAssigned = mfRows.find((r) => cleanCid13(r.assigned_cid || '') === permCid);
  if (existingAssigned) {
    const slotOrd = Number(existingAssigned.slot_order || 0);
    const slotWg = normalizeFrameworkWorkGroup(existingAssigned.work_group || preferredWg || '');
    await db.query(`
      UPDATE manpower_framework
      SET framework_position = ${sqlEsc(permPosition)},
          framework_level = ${sqlEsc(permLevel)},
          new_position_no = ${sqlEsc(permPosNo || existingAssigned.new_position_no || '')}
      WHERE id = ${Number(existingAssigned.id)};
    `);
    const sourceTag = `${PERMANENT_PARK_SOURCE_PREFIX}:${permCid}`;
    try {
      await db.query(`
        UPDATE manpower_replaced_positions
        SET replaced_by_position = ${sqlEsc(permPosition)},
            replaced_by_position_no = ${sqlEsc(permPosNo || permCid)},
            replaced_by_fullname = ${sqlEsc(permFullname)},
            reason = ${sqlEsc(buildPermanentParkedReasonText(permFullname, slotWg, slotOrd))}
        WHERE sml_seq = ${smlSeq} AND source_file = ${sqlEsc(sourceTag)};
      `);
    } catch (_) {}
    return { synced: true, slotOrder: slotOrd, workGroup: slotWg, parked: null };
  }

  // 2) ค้นหาช่องว่างในกลุ่ม "เจ้าพนักงาน" (เลือกกลุ่มงานที่ตรงก่อน หากไม่มีให้เลือกช่องว่างกลุ่มเจ้าพนักงานแรกที่ว่าง)
  const vacantCpnRows = mfRows.filter((r) => {
    const ord = Number(r.slot_order || 0);
    return allowedCpn.includes(ord) && cleanCid13(r.assigned_cid || '').length !== 13;
  });
  if (vacantCpnRows.length === 0) return { synced: false };

  const targetSlot = (preferredWg && vacantCpnRows.find((r) => normalizeFrameworkWorkGroup(r.work_group || '') === preferredWg))
    || vacantCpnRows[0];
  const slotOrd = Number(targetSlot.slot_order || 0);
  const slotWg = normalizeFrameworkWorkGroup(targetSlot.work_group || preferredWg || '');
  const displacedCivilPos = formatPositionNumber(targetSlot.new_position_no || targetSlot.old_position_no || '');
  let parkedInfo = null;

  if (isCivilServicePositionNo2570(displacedCivilPos)) {
    parkedInfo = await parkCivilPositionForPermanentEmployee(db, {
      smlSeq,
      hname: hname || targetSlot.hname || '',
      smlSize,
      workGroup: slotWg,
      slotOrder: slotOrd,
      oldPosNo: displacedCivilPos,
      oldPosName: targetSlot.framework_position || '',
      oldLevel: targetSlot.framework_level || '',
      permCid,
      permFullname,
      permPosition,
      permPosNo
    });
  }

  const slotRemark = parkedInfo && parkedInfo.parked
    ? `ลูกจ้างประจำ ${permFullname} ครองอัตราแทน (พักเลขข้าราชการเดิม ${displacedCivilPos} ไว้กล่องพักด้านล่าง)`.slice(0, 255)
    : `ลูกจ้างประจำ ${permFullname} ครองอัตราแทนช่องว่างกลุ่มเจ้าพนักงาน`.slice(0, 255);

  await db.query(`
    UPDATE manpower_framework
    SET assigned_cid = ${sqlEsc(permCid)},
        framework_position = ${sqlEsc(permPosition)},
        framework_level = ${sqlEsc(permLevel)},
        old_position_no = ${sqlEsc(isCivilServicePositionNo2570(displacedCivilPos) ? displacedCivilPos : (targetSlot.old_position_no || ''))},
        new_position_no = ${sqlEsc(permPosNo || '')},
        remark = ${sqlEsc(slotRemark)}
    WHERE id = ${Number(targetSlot.id)};
  `);

  return { synced: true, slotOrder: slotOrd, workGroup: slotWg, parked: parkedInfo };
}

async function restoreParkedCivilPositionForPermanentEmployee(db, opts) {
  const o = opts || {};
  const permCid = cleanCid13(o.permCid || '');
  const prevSmlSeq = Number(o.prevSmlSeq || 0) || 0;
  const fallbackSlotOrder = Number(o.slotOrder || 0) || 0;
  const permFullname = normalizeSpaces(o.permFullname || '') || permCid || '-';
  const departureReason = normalizeSpaces(o.departureReason || 'พ้นสภาพ/ย้ายออก');
  const defaultBeToday = o.defaultBeToday || getTodayBeIsoStr();

  await ensureManpowerReplacedPositionsTable(db);
  await ensureManpowerFrameworkTable(db);
  await ensureData70Table(db);

  const condParts = [];
  if (permCid) {
    condParts.push(`source_file = ${sqlEsc(`${PERMANENT_PARK_SOURCE_PREFIX}:${permCid}`)}`);
  }
  if (prevSmlSeq > 0 && fallbackSlotOrder > 0) {
    condParts.push(`(sml_seq = ${prevSmlSeq} AND replaced_by_slot_order = ${fallbackSlotOrder} AND source_file LIKE ${sqlEsc(`${PERMANENT_PARK_SOURCE_PREFIX}%`)})`);
  }
  if (condParts.length === 0) return { restored: [], summaryText: '' };

  const seqGuard = prevSmlSeq > 0 ? `AND sml_seq = ${prevSmlSeq}` : '';
  const qParked = await db.query(`
    SELECT * FROM manpower_replaced_positions
    WHERE (${condParts.join(' OR ')}) ${seqGuard}
    ORDER BY id ASC;
  `);
  const parkedRows = qParked.rows || [];
  const restored = [];

  for (const rp of parkedRows) {
    const seq = Number(rp.sml_seq || prevSmlSeq || 0);
    const slotOrd = Number(rp.replaced_by_slot_order || fallbackSlotOrder || 0);
    const oldPosNo = formatPositionNumber(rp.old_position_no || '');
    const oldPosName = normalizeSpaces(rp.old_position_name || '') || inferOriginalPositionFromPosNo(oldPosNo) || 'เจ้าพนักงานสาธารณสุข';
    const restoredLvl = normalizePositionLevelByTrackAndStatus(oldPosName, rp.old_level || '', true);
    const wg = normalizeFrameworkWorkGroup(rp.work_group || '');
    const hospName = normalizeHospitalShortPrefix(rp.hname || o.prevHname || '');
    const sz = String(rp.sml_size || o.prevSmlSize || '').trim().toUpperCase();
    const restoreRemark = `คืนสภาพอัตราว่างข้าราชการเดิมอัตโนมัติ (หลังจากลูกจ้างประจำ ${permFullname} ${departureReason} วันที่ ${defaultBeToday})`.slice(0, 255);

    // 1) คืนเลขตำแหน่งข้าราชการเดิมกลับเข้าช่องเดิมใน manpower_framework เป็น [ อัตราว่าง ]
    if (seq > 0) {
      let updatedMf = false;
      if (slotOrd > 0) {
        const qSlot = await db.query(`
          SELECT id FROM manpower_framework
          WHERE sml_seq = ${seq} AND slot_order = ${slotOrd}
          LIMIT 1;
        `);
        if (qSlot.rows && qSlot.rows.length > 0) {
          await db.query(`
            UPDATE manpower_framework
            SET assigned_cid = '',
                work_group = ${sqlEsc(wg)},
                framework_position = ${sqlEsc(oldPosName)},
                framework_level = ${sqlEsc(restoredLvl)},
                old_position_no = ${sqlEsc(oldPosNo)},
                new_position_no = ${sqlEsc(oldPosNo)},
                acting_note = '',
                remark = ${sqlEsc(restoreRemark)}
            WHERE id = ${Number(qSlot.rows[0].id)};
          `);
          updatedMf = true;
        }
      }
      if (!updatedMf && permCid) {
        await db.query(`
          UPDATE manpower_framework
          SET assigned_cid = '',
              work_group = ${sqlEsc(wg)},
              framework_position = ${sqlEsc(oldPosName)},
              framework_level = ${sqlEsc(restoredLvl)},
              old_position_no = ${sqlEsc(oldPosNo)},
              new_position_no = ${sqlEsc(oldPosNo)},
              acting_note = '',
              remark = ${sqlEsc(restoreRemark)}
          WHERE sml_seq = ${seq} AND TRIM(assigned_cid) COLLATE utf8_general_ci = ${sqlEsc(permCid)} COLLATE utf8_general_ci;
        `);
      }
    }

    // 2) คืนแถว "อัตราว่าง" ข้าราชการลงใน personnel_data70 (กันซ้ำด้วยเลขตำแหน่ง)
    let restoredVacCid = '';
    if (oldPosNo) {
      const oldPosKey = normalizePositionNoKey(oldPosNo);
      const qCheckPos = await db.query(`
        SELECT cid, position_no FROM personnel_data70
        WHERE sml_seq = ${seq} AND TRIM(COALESCE(position_no,'')) <> '';
      `);
      const existsInD70 = (qCheckPos.rows || []).some((r) => normalizePositionNoKey(r.position_no || '') === oldPosKey);
      if (!existsInD70) {
        restoredVacCid = await generateUniqueVacantCid(db);
        const qMaxSeq = await db.query('SELECT COALESCE(MAX(seq_no), 0) + 1 AS next_seq FROM personnel_data70;');
        const nextSeqNo = Number(qMaxSeq.rows?.[0]?.next_seq || 1);
        const histEntry = `[${defaultBeToday}] ดึงเลขตำแหน่งข้าราชการเดิม (${oldPosNo}) กลับคืนเป็นอัตราว่างอัตโนมัติ (หลังจากลูกจ้างประจำ ${permFullname} ${departureReason})`;
        await db.query(`
          INSERT INTO personnel_data70 (
            seq_no, sml_seq, hname, sml_size, facility_size, cid, bank_account, fullname, birth_date, transfer_date,
            current_position, current_level, work_group, position_no, position_history, edu_degree, edu_major,
            salary, allowance, position_allowance, pts_allowance, psr_allowance, house_rent, child_tuition,
            gpf_member, gpf_amount, ch11_allowance, total_income, coop_member,
            first_appoint_date, first_position, first_level,
            phone, email,
            employment_status, employment_status_date, employment_status_note,
            personnel_type, contract_type, wage_pay_type, contract_start_date, contract_end_date
          ) VALUES (
            ${nextSeqNo}, ${seq}, ${sqlEsc(hospName)}, ${sqlEsc(sz)}, ${sqlEsc(sz)}, ${sqlEsc(restoredVacCid)},
            '', 'อัตราว่าง', '', '',
            ${sqlEsc(oldPosName)}, ${sqlEsc(restoredLvl)}, ${sqlEsc(wg)}, ${sqlEsc(oldPosNo)}, ${sqlEsc(histEntry)},
            '', '',
            0, 0, 0, 0, 0, 0, 0,
            'ไม่เป็น', 0, 0, 0, 'ไม่ได้เป็นสมาชิกสหกรณ์',
            '', '', '',
            '', '',
            '', '', ${sqlEsc(restoreRemark)},
            'ข้าราชการ', '', '', '', ''
          );
        `);
      }
    }

    // 3) ลบรายการออกจากกล่องพักเมื่อดึงคืนสำเร็จแล้ว
    await db.query(`DELETE FROM manpower_replaced_positions WHERE id = ${Number(rp.id)};`);
    restored.push({
      smlSeq: seq,
      slotOrder: slotOrd,
      workGroup: wg,
      oldPosNo,
      oldPosName,
      restoredLvl,
      vacantCid: restoredVacCid
    });
  }

  // เคลียร์ช่อง assigned_cid ใน manpower_framework หากยังค้างชี้ถึง permCid (กรณีพ้นสภาพโดยไม่มีเลขข้าราชการพักไว้)
  if (permCid && prevSmlSeq > 0 && restored.length === 0 && o.clearFrameworkIfUnparked) {
    try {
      await db.query(`
        UPDATE manpower_framework
        SET assigned_cid = '',
            remark = ${sqlEsc(`ว่างจากการ${departureReason}ของ ${permFullname}`.slice(0, 255))}
        WHERE sml_seq = ${prevSmlSeq} AND TRIM(assigned_cid) COLLATE utf8_general_ci = ${sqlEsc(permCid)} COLLATE utf8_general_ci;
      `);
    } catch (_) {}
  }

  const summaryText = restored.length > 0
    ? restored.map((r) => `ดึงเลขตำแหน่งข้าราชการเดิม ${r.oldPosNo} (${r.oldPosName} ${r.restoredLvl}) กลับคืนเป็น [อัตราว่าง] ใน${r.workGroup} ลำดับที่ ${r.slotOrder} อัตโนมัติ`).join(' | ')
    : '';
  return { restored, summaryText };
}

async function checkOutOfFrameworkQuotaInDb(db, params) {
  const p = params || {};
  const smlSeq = Number(p.smlSeq || 0) || 0;
  const smlSize = String(p.smlSize || '').trim().toUpperCase();
  const targetCid = cleanCid13(p.targetCid || '');
  const workGroup = normalizeWorkGroupNullable(p.workGroup || '');
  if (!smlSeq || (smlSize !== 'M' && smlSize !== 'L')) return { ok: true };

  const expectedQuota = smlSize === 'L' ? 14 : 12;
  const allowedCpnOrders = CHAO_PHANAG_NGAN_ALLOWED_SLOTS[smlSize] || [];
  const slotSpecs = getStandardSlotSpecsBySize(smlSize) || [];
  const quotaErrMsg = 'ไม่สามารถบันทึกได้: อัตรากำลังรวมของ รพ.สต. เต็มกรอบมาตรฐาน (12 อัตรา สำหรับ M / 14 อัตรา สำหรับ L) หรือไม่มีช่องว่างกลุ่มเจ้าพนักงานให้ลงแทน';

  try {
    // 1) ตรวจยอดผู้ครองตำแหน่งจริง (ประเภท 1 + 2 ที่ยังปฏิบัติงานปกติ ไม่รวมตัวเอง) ห้ามเกิน 12 (M) / 14 (L)
    const qD70 = await db.query(`
      SELECT TRIM(cid) AS cid, TRIM(COALESCE(fullname,'')) AS fullname,
             TRIM(COALESCE(personnel_type,'')) AS personnel_type,
             TRIM(COALESCE(current_position,'')) AS current_position,
             TRIM(COALESCE(employment_status,'')) AS employment_status
      FROM personnel_data70
      WHERE sml_seq = ${smlSeq};
    `);
    const sepSet = new Set(['เสียชีวิต', 'ย้ายไปต่างจังหวัด', 'เกษียณอายุ', 'ย้ายไปหน่วยงานอื่น', 'ไม่ต่อสัญญา', 'ลาออก']);
    const otherOccupiedCids = new Set();
    for (const r of (qD70.rows || [])) {
      const c = cleanCid13(r.cid || '');
      if (c.length !== 13 || c === targetCid) continue;
      if (isVacantPersonnelRow(r)) continue;
      if (sepSet.has(normalizeSpaces(r.employment_status || ''))) continue;
      const pt = normalizePersonnelType(r.personnel_type, r.current_position);
      if (isTempMaintenanceType(pt)) continue;
      otherOccupiedCids.add(c);
    }
    if (otherOccupiedCids.size >= expectedQuota) {
      return {
        ok: false,
        code: 'OUT_OF_FRAMEWORK_QUOTA_FULL',
        message: `${quotaErrMsg} (ปัจจุบันมีผู้ครองตำแหน่งแล้ว ${otherOccupiedCids.size}/${expectedQuota} อัตรา ในขนาด ${smlSize})`
      };
    }

    // 2) ตรวจช่องว่างในกลุ่ม "เจ้าพนักงาน" จากตาราง manpower_framework ของ รพ.สต. นี้
    const qMf = await db.query(`
      SELECT slot_order, TRIM(COALESCE(work_group,'')) AS work_group, TRIM(COALESCE(assigned_cid,'')) AS assigned_cid
      FROM manpower_framework
      WHERE sml_seq = ${smlSeq}
      ORDER BY slot_order ASC;
    `);
    const mfRows = qMf.rows || [];
    if (mfRows.length > 0) {
      const occupiedCpnOther = new Set();
      let targetAlreadyInAllowedCpn = false;
      let targetCurrentWg = '';
      for (const mr of mfRows) {
        const ord = Number(mr.slot_order || 0);
        const c = cleanCid13(mr.assigned_cid || '');
        if (!allowedCpnOrders.includes(ord)) continue;
        if (c.length === 13) {
          if (c === targetCid) {
            targetAlreadyInAllowedCpn = true;
            targetCurrentWg = normalizeFrameworkWorkGroup(mr.work_group || '');
          } else {
            occupiedCpnOther.add(ord);
          }
        }
      }
      if (!targetAlreadyInAllowedCpn && occupiedCpnOther.size >= allowedCpnOrders.length) {
        return {
          ok: false,
          code: 'OUT_OF_FRAMEWORK_NO_CPN_SLOT',
          message: quotaErrMsg
        };
      }
      // หากระบุกลุ่มงานมาด้วย ให้ตรวจว่ากลุ่มงานนั้นยังมีช่องว่างกลุ่มเจ้าพนักงานให้ลงแทนอยู่หรือไม่
      if (workGroup && workGroup !== 'ผอ.รพ.สต.') {
        const wgAllowedOrds = allowedCpnOrders.filter((ord) => {
          const sp = slotSpecs[ord - 1];
          return sp && sp.work_group === workGroup;
        });
        if (wgAllowedOrds.length > 0 && !(targetAlreadyInAllowedCpn && targetCurrentWg === workGroup)) {
          const occupiedInWg = wgAllowedOrds.filter((ord) => occupiedCpnOther.has(ord));
          if (occupiedInWg.length >= wgAllowedOrds.length) {
            const freeWgs = [];
            for (const wgName of ['กลุ่มบริหารสาธารณสุข', 'กลุ่มส่งเสริมป้องกันควบคุมโรค', 'กลุ่มเวชปฏิบัติครอบครัว']) {
              if (wgName === workGroup) continue;
              const ords = allowedCpnOrders.filter((ord) => slotSpecs[ord - 1]?.work_group === wgName);
              const freeOrds = ords.filter((ord) => !occupiedCpnOther.has(ord));
              if (freeOrds.length > 0) freeWgs.push(`${wgName} (ลำดับ ${freeOrds.join(', ')})`);
            }
            const hint = freeWgs.length > 0
              ? ` — กรุณาย้ายไปลงแทนช่องว่างใน ${freeWgs.join(' หรือ ')}`
              : '';
            return {
              ok: false,
              code: 'OUT_OF_FRAMEWORK_WG_CPN_FULL',
              message: `${quotaErrMsg} (ช่องกลุ่มเจ้าพนักงานใน "${workGroup}" เต็ม ${occupiedInWg.length}/${wgAllowedOrds.length} ช่องแล้ว${hint})`
            };
          }
        }
      }
    }
  } catch (err) {
    console.error('checkOutOfFrameworkQuotaInDb error:', err);
  }
  return { ok: true };
}

function formatAllowedSlotsHintForPosition(slotSpecs, basePos) {
  if (!Array.isArray(slotSpecs) || !basePos) return '';
  const matched = slotSpecs.filter((sp) => sp.slot_order >= 2 && sp.allowed_positions.includes(basePos));
  if (matched.length === 0) return '';
  const byWg = new Map();
  for (const sp of matched) {
    if (!byWg.has(sp.work_group)) byWg.set(sp.work_group, []);
    byWg.get(sp.work_group).push(sp.slot_order);
  }
  return Array.from(byWg.entries())
    .map(([wg, ords]) => `${wg} (ลำดับ ${ords.join(', ')})`)
    .join(' หรือ ');
}

function validatePersonWorkgroupAndPosition2570(params) {
  const p = params || {};
  const rawPos = normalizeSpaces(p.position || '');
  const rawWg = normalizeWorkGroupNullable(p.work_group || '');
  const smlSize = String(p.sml_size || '').trim().toUpperCase();
  const personnelType = normalizePersonnelType(p.personnel_type || '', rawPos);
  const isVacant = Boolean(p.is_vacant);
  const slotOrder = Number(p.slot_order || 0) || 0;
  const posNo = String(p.position_no || '').trim();

  // พ.ก.ส. (ประเภท 3) และลูกจ้างชั่วคราวเงินบำรุง (ประเภท 4) อยู่นอกกรอบ S/M/L (ยังคงบล็อกหากเลือกกลุ่ม ผอ.รพ.สต.)
  if (isTempMaintenanceType(personnelType)) {
    if (rawWg === 'ผอ.รพ.สต.') {
      return {
        ok: false,
        code: 'INVALID_DIRECTOR_POSITION',
        message: `ไม่สามารถบันทึกได้: ตำแหน่ง ${rawPos || personnelType} ไม่สามารถดำรงตำแหน่ง ผอ.รพ.สต. ได้ (อนุญาตเฉพาะ นักวิชาการสาธารณสุข, พยาบาลวิชาชีพ, เจ้าพนักงานสาธารณสุข หรือ นักสาธารณสุข เท่านั้น) กรุณาแก้ไขตำแหน่งหรือเปลี่ยนกลุ่มงานให้ถูกต้อง`
      };
    }
    return { ok: true };
  }

  // 0) กฎควบคุมตำแหน่งนอกกรอบและลูกจ้างประจำ (#076 — กฎข้อที่ 33):
  const isOutOfFw = isOutOfFrameworkOrPermanentPosition2570(rawPos, personnelType, posNo);
  if (isOutOfFw) {
    // เงื่อนไข 1: อนุญาตเฉพาะ Size M (12 อัตรา) และ Size L (14 อัตรา) เท่านั้น — ห้ามลงใน Size S (7 อัตรา) โดยเด็ดขาด
    if (smlSize === 'S') {
      return {
        ok: false,
        code: 'OUT_OF_FRAMEWORK_SIZE_S_FORBIDDEN',
        message: 'ไม่สามารถบันทึกได้: ตำแหน่งนอกกรอบ / ลูกจ้างประจำ สามารถบรรจุหรือจัดวางได้เฉพาะใน รพ.สต. ขนาดกลาง (M) และขนาดใหญ่ (L) เท่านั้น (ไม่อนุญาตในขนาดเล็ก S)'
      };
    }
    // เงื่อนไข 3 (ส่วนกลุ่ม ผอ.): ห้ามลงในกลุ่มงาน ผอ.รพ.สต. โดยเด็ดขาด
    if (rawWg === 'ผอ.รพ.สต.') {
      return {
        ok: false,
        code: 'INVALID_DIRECTOR_POSITION',
        message: `ไม่สามารถบันทึกได้: ตำแหน่งนอกกรอบ / ลูกจ้างประจำ (${rawPos || personnelType}) ไม่สามารถดำรงตำแหน่ง ผอ.รพ.สต. ได้ — กรุณาย้ายไปลงแทนเฉพาะช่องที่มีตัวเลือกกลุ่มเจ้าพนักงาน ได้แก่ ${formatChaoPhanagNganAllowedSlotsHint(smlSize || 'M')}`
      };
    }
    // เงื่อนไข 3 (ส่วนลำดับช่อง): หากระบุลำดับช่อง ต้องเป็นลำดับที่มีตัวเลือกกลุ่ม "เจ้าพนักงาน" เท่านั้น
    if (slotOrder > 0 && (smlSize === 'M' || smlSize === 'L')) {
      const allowedOrders = CHAO_PHANAG_NGAN_ALLOWED_SLOTS[smlSize] || [];
      if (!allowedOrders.includes(slotOrder)) {
        return {
          ok: false,
          code: 'OUT_OF_FRAMEWORK_INVALID_SLOT',
          message: `ไม่สามารถบันทึกได้: ตำแหน่งนอกกรอบ / ลูกจ้างประจำ (${rawPos || personnelType}) ใน รพ.สต. ขนาด ${smlSize} ไม่สามารถจัดวางในลำดับที่ ${slotOrder} ได้ — กรุณาย้ายไปลงแทนเฉพาะช่องที่มีตัวเลือกกลุ่มเจ้าพนักงาน ได้แก่ ${formatChaoPhanagNganAllowedSlotsHint(smlSize)}`
        };
      }
    }
    return { ok: true, is_out_of_framework: true };
  }

  if (!rawWg) return { ok: true };

  // 1) กฎข้อ 1 (Hard Block กลุ่มงาน ผอ.รพ.สต. — บังคับทุกขนาด S/M/L):
  if (rawWg === 'ผอ.รพ.สต.') {
    if (!rawPos) {
      if (isVacant) return { ok: true };
      return {
        ok: false,
        code: 'INVALID_DIRECTOR_POSITION',
        message: 'ไม่สามารถบันทึกได้: กรุณาระบุตำแหน่งปัจจุบันให้ถูกต้องสำหรับกลุ่มงาน ผอ.รพ.สต. (อนุญาตเฉพาะ นักวิชาการสาธารณสุข, พยาบาลวิชาชีพ, เจ้าพนักงานสาธารณสุข หรือ นักสาธารณสุข เท่านั้น)'
      };
    }
    const dirBase = extractDirectorBasePosition2570(rawPos);
    const isGenericVacantDir = isVacant && !dirBase && /ผู้อำนวยการ|ผอ\./.test(rawPos);
    if (!isGenericVacantDir && !ALLOWED_DIRECTOR_POSITIONS_STANDARD.includes(dirBase)) {
      return {
        ok: false,
        code: 'INVALID_DIRECTOR_POSITION',
        message: `ไม่สามารถบันทึกได้: ตำแหน่ง ${rawPos} ไม่สามารถดำรงตำแหน่ง ผอ.รพ.สต. ได้ (อนุญาตเฉพาะ นักวิชาการสาธารณสุข, พยาบาลวิชาชีพ, เจ้าพนักงานสาธารณสุข หรือ นักสาธารณสุข เท่านั้น) กรุณาแก้ไขตำแหน่งหรือเปลี่ยนกลุ่มงานให้ถูกต้อง`
      };
    }
    return { ok: true };
  }

  // 2) กฎข้อ 2 (ตรวจสอบความสอดคล้องของตำแหน่งกับกลุ่มงานตามขนาด S/M/L สำหรับข้าราชการและช่องในกรอบอัตรากำลัง):
  const slotSpecs = getStandardSlotSpecsBySize(smlSize);
  if (!slotSpecs || !rawPos) return { ok: true };

  const basePos = cleanPositionBaseTitle2570(rawPos);
  if (!basePos) return { ok: true };
  const wgSpecs = slotSpecs.filter((sp) => sp.work_group === rawWg);
  if (wgSpecs.length === 0) return { ok: true };

  const allowedInWg = wgSpecs.some((sp) => sp.allowed_positions.includes(basePos));
  if (!allowedInWg) {
    const allowedHint = formatAllowedSlotsHintForPosition(slotSpecs, basePos);
    const wgAllowedList = Array.from(new Set(wgSpecs.flatMap((sp) => sp.allowed_positions))).join(', ');
    const targetHint = allowedHint
      ? `ต้องอยู่กลุ่มงาน: ${allowedHint}`
      : `ตำแหน่งที่อนุญาตในกลุ่มงาน "${rawWg}" ขนาด ${smlSize} ได้แก่: ${wgAllowedList}`;
    return {
      ok: false,
      code: 'INVALID_WORKGROUP_POSITION',
      message: `ไม่สามารถบันทึกได้: ตำแหน่ง ${rawPos} ไม่ตรงตามเกณฑ์มาตรฐานของกลุ่มงาน "${rawWg}" (รพ.สต. ขนาด ${smlSize}) — ${targetHint} กรุณาแก้ไขตำแหน่งหรือเปลี่ยนกลุ่มงานให้ถูกต้อง`
    };
  }
  return { ok: true };
}

function validateManpowerFrameworkSlotsStandard2570(slots, smlSizeRaw, personInfoByCid) {
  const list = Array.isArray(slots) ? slots : [];
  const sz = String(smlSizeRaw || '').trim().toUpperCase() || (list.length > 12 ? 'L' : (list.length > 7 ? 'M' : 'S'));
  const slotSpecs = getStandardSlotSpecsBySize(sz);
  const expectedQuota = sz === 'L' ? 14 : (sz === 'M' ? 12 : 7);
  const pMap = personInfoByCid instanceof Map ? personInfoByCid : new Map();
  const errors = [];
  let hasOutOfFrameworkSlot = false;

  for (let i = 0; i < list.length; i++) {
    const s = list[i] || {};
    const isCustomSlot = isCustomManpowerSlotRow(s);
    const wg = normalizeFrameworkWorkGroup(s.work_group || '');
    const slotOrder = Number(s.slot_order || (i + 1)) || (i + 1);
    const fwPos = normalizeSpaces(s.framework_position || '');
    const cid = cleanCid13(s.assigned_cid || '');
    const isVacant = cid.length !== 13;
    const pInfo = cid ? pMap.get(cid) : null;
    const slotPType = normalizePersonnelType(s.personnel_type || pInfo?.personnel_type || '', fwPos || pInfo?.current_position || '');
    const slotPosNo = String(s.new_position_no || s.old_position_no || '').trim();
    const isOutOfFw = isOutOfFrameworkOrPermanentPosition2570(fwPos || pInfo?.current_position || '', slotPType, slotPosNo);
    if (isOutOfFw && !isCustomSlot) hasOutOfFrameworkSlot = true;

    // กรอบอนุมัติเพิ่มพิเศษ (is_custom_slot = 1): อนุญาตให้อยู่ในกลุ่มงานใดก็ได้ (ยกเว้น ผอ.รพ.สต. ที่ยังต้องตรง 4 สายงาน) โดยไม่ติดเกณฑ์ลำดับ/โควตาปกติ (#091)
    if (isCustomSlot) {
      if (wg === 'ผอ.รพ.สต.') {
        const dirChk = validatePersonWorkgroupAndPosition2570({
          position: fwPos || pInfo?.current_position || '',
          work_group: wg,
          sml_size: sz,
          personnel_type: slotPType,
          position_no: slotPosNo,
          slot_order: 1,
          is_vacant: isVacant
        });
        if (!dirChk.ok) errors.push(`ลำดับที่ ${slotOrder} (${wg}): ${dirChk.message}`);
      }
      continue;
    }

    // 1. ตรวจ ผอ.รพ.สต. + ตำแหน่งนอกกรอบ/ลูกจ้างประจำ + กลุ่มงาน (Hard Block)
    const wgCheck = validatePersonWorkgroupAndPosition2570({
      position: fwPos || pInfo?.current_position || '',
      work_group: wg,
      sml_size: sz,
      personnel_type: slotPType,
      position_no: slotPosNo,
      slot_order: slotOrder,
      is_vacant: isVacant
    });
    if (!wgCheck.ok) {
      errors.push(`ลำดับที่ ${slotOrder} (${wg || '-'}): ${wgCheck.message}`);
      continue;
    }

    // 2. ตรวจลำดับช่องตรงตามเกณฑ์มาตรฐาน S / M / L
    if (slotSpecs && slotOrder >= 1 && slotOrder <= slotSpecs.length && (fwPos || isOutOfFw)) {
      const expectedSpec = slotSpecs[slotOrder - 1];
      if (expectedSpec.work_group !== wg) {
        errors.push(`ลำดับที่ ${slotOrder}: ต้องอยู่กลุ่มงาน "${expectedSpec.work_group}" ตามเกณฑ์มาตรฐาน รพ.สต. ขนาด ${sz} (ปัจจุบันอยู่ "${wg || '-'}")`);
        continue;
      }
      if (isOutOfFw) {
        const allowedCpn = CHAO_PHANAG_NGAN_ALLOWED_SLOTS[sz] || [];
        if (!allowedCpn.includes(slotOrder)) {
          errors.push(`ลำดับที่ ${slotOrder} (${expectedSpec.work_group}): ตำแหน่งนอกกรอบ / ลูกจ้างประจำ "${fwPos || slotPType}" ไม่สามารถลงในช่องนี้ได้ (อนุญาตเฉพาะช่องกลุ่มเจ้าพนักงาน ได้แก่ ${formatChaoPhanagNganAllowedSlotsHint(sz)})`);
        }
        continue;
      }
      if (!isPositionAllowedInStandardSlot(slotSpecs, slotOrder, fwPos)) {
        const basePos = slotOrder === 1 ? extractDirectorBasePosition2570(fwPos) : cleanPositionBaseTitle2570(fwPos);
        const hint = formatAllowedSlotsHintForPosition(slotSpecs, basePos);
        const slotAllowed = expectedSpec.allowed_positions.join(', ');
        errors.push(
          `ลำดับที่ ${slotOrder} (${expectedSpec.work_group}): ตำแหน่ง "${fwPos}" ไม่ตรงลำดับช่องมาตรฐาน รพ.สต. ขนาด ${sz}` +
          (hint ? ` (ควรจัดวางใน ${hint})` : ` (ช่องนี้อนุญาต: ${slotAllowed})`)
        );
      }
    }
  }

  // เงื่อนไข 2 (#076): หากมีการจัดวางตำแหน่งนอกกรอบ / ลูกจ้างประจำ ยอดรวมช่องมาตรฐานของ รพ.สต. ห้ามเกินกรอบมาตรฐาน 12 (M) หรือ 14 (L) (ไม่นับช่องกรอบอนุมัติเพิ่มพิเศษ #091)
  const nonCustomCount = list.filter((s) => !isCustomManpowerSlotRow(s)).length;
  if (hasOutOfFrameworkSlot && (sz === 'M' || sz === 'L') && nonCustomCount > expectedQuota) {
    errors.push(`ไม่สามารถบันทึกได้: อัตรากำลังรวมของ รพ.สต. เต็มกรอบมาตรฐาน (12 อัตรา สำหรับ M / 14 อัตรา สำหรับ L) หรือไม่มีช่องว่างกลุ่มเจ้าพนักงานให้ลงแทน (ปัจจุบันมี ${nonCustomCount}/${expectedQuota} ช่อง — ต้องลงแทนที่ช่องว่างกลุ่มเจ้าพนักงานเดิมเท่านั้น)`);
  }

  return {
    ok: errors.length === 0,
    sml_size: sz,
    errors,
    message: errors.length > 0
      ? `ไม่สามารถบันทึกกรอบอัตรากำลังได้ เนื่องจากพบรายการที่ไม่ตรงตามเกณฑ์มาตรฐาน รพ.สต. ขนาด ${sz} จำนวน ${errors.length} รายการ:\n• ${errors.join('\n• ')}\n\n💡 แนะนำ: กดปุ่ม "🔍 ตรวจสอบและจัดเรียงตำแหน่งให้ตรงตามเกณฑ์มาตรฐาน (S / M / L)" เพื่อจัดเรียงอัตโนมัติ`
      : ''
  };
}

// ตรวจสอบและจัดเรียงตำแหน่ง รพ.สต. ให้ตรงตามเกณฑ์มาตรฐานครบทั้ง 3 ขนาด (Size S = 7, Size M = 12, Size L = 14 + เกณฑ์ระดับ ปง./ชง. vs ปก./ชก. #070-#072 + คงกรอบอนุมัติเพิ่ม is_custom_slot #091)
function alignHospitalToStandardStructure(dRows, mRows, fallbackHname, seq, opts) {
  const mListAll = Array.isArray(mRows) ? mRows : [];
  // แยกช่องกรอบอนุมัติเพิ่มพิเศษ (is_custom_slot = 1) ออกมาก่อนเพื่อไม่ให้ถูกทับ/ลบตอนจัดเรียงมาตรฐาน (#091)
  const customMfRows = mListAll.filter((mr) => isCustomManpowerSlotRow(mr));
  const standardMfRows = mListAll.filter((mr) => !isCustomManpowerSlotRow(mr));
  const customOccupiedCids = new Set(customMfRows.map((mr) => cleanCid13(mr.assigned_cid || '')).filter((c) => c.length === 13));
  const customPosKeys = new Set(customMfRows.map((mr) => normalizePositionNoKey(mr.new_position_no || mr.old_position_no || '')).filter(Boolean));
  const dListFiltered = (Array.isArray(dRows) ? dRows : []).filter((r) => {
    const c13 = cleanCid13(r.cid || '');
    if (c13.length === 13 && customOccupiedCids.has(c13)) return false;
    const pk = normalizePositionNoKey(r.position_no || '');
    if (pk && customPosKeys.has(pk) && isVacantPersonnelRow(r)) return false;
    return true;
  });
  const dByCidAll = new Map();
  for (const r of (Array.isArray(dRows) ? dRows : [])) {
    const c13 = cleanCid13(r.cid || '');
    if (c13.length === 13) dByCidAll.set(c13, r);
  }
  const buildPreservedCustomSlots = (hnameVal, startOrder) => customMfRows.map((cm, idx) => {
    const c13 = cleanCid13(cm.assigned_cid || '');
    const dr = c13.length === 13 ? dByCidAll.get(c13) : null;
    const isVac = !(c13.length === 13 && dr);
    const wg = normalizeFrameworkWorkGroup(cm.work_group || (dr ? dr.work_group : '') || 'กลุ่มเวชปฏิบัติครอบครัว');
    const posTitle = normalizeSpaces((!isVac && dr && dr.current_position) ? dr.current_position : (cm.framework_position || 'นักวิชาการสาธารณสุข'));
    const posLvl = normalizePositionLevelByTrackAndStatus(posTitle, (!isVac && dr && dr.current_level) ? dr.current_level : (cm.framework_level || ''), isVac);
    return {
      id: Number(cm.id || 0),
      sml_seq: seq,
      hname: hnameVal,
      work_group: wg,
      slot_order: startOrder + idx,
      old_position_no: formatPositionNumber(cm.old_position_no || ''),
      new_position_no: formatPositionNumber((!isVac && dr && dr.position_no) ? dr.position_no : (cm.new_position_no || cm.old_position_no || '')),
      framework_position: posTitle,
      framework_level: posLvl,
      assigned_cid: isVac ? '' : c13,
      acting_note: normalizeSpaces(cm.acting_note || ''),
      remark: normalizeSpaces(cm.remark || '[กรอบอนุมัติเพิ่ม]'),
      is_custom_slot: 1,
      updated_at: cm.updated_at || '',
      is_vacant: isVac,
      d70_cid: isVac ? '' : c13,
      d70_row: dr || null,
      person_fullname: isVac ? '' : normalizeSpaces(dr.fullname || ''),
      person_position: isVac ? '' : normalizeSpaces(dr.current_position || ''),
      person_level: isVac ? '' : normalizeSpaces(dr.current_level || ''),
      person_work_group: wg,
      person_position_no: isVac ? '' : formatPositionNumber(dr.position_no || ''),
      _level_changed: false,
      _group_changed: false,
      _order_changed: false,
      _in_spec: true
    };
  });

  const baseline = buildWebFirstSlotsForHospital(dListFiltered, standardMfRows, fallbackHname, seq, {
    enforceQuota: false,
    overrideSize: opts && opts.overrideSize ? opts.overrideSize : ''
  });
  const smlSize = baseline.smlSize;
  const hname = baseline.hname;
  const warnings = [];
  const slotSpecs = getStandardSlotSpecsBySize(smlSize);

  // กรณีขนาด L (ยังไม่มีตารางเฉพาะรายช่อง): ใช้เกณฑ์โควตามาตรฐาน 14 อัตรา + ปรับระดับอัตราว่างเป็น ปง./ชง. หรือ ปก./ชก. ตามสายงาน (คงระดับจริงคนครอง)
  if (!slotSpecs) {
    const wf = buildWebFirstSlotsForHospital(dRows, mRows, fallbackHname, seq, { enforceQuota: true });
    let levelFixedCount = 0;
    let groupChangedCount = 0;
    const finalSlots = wf.slots.map((sl, i) => {
      const nextLvl = normalizePositionLevelByTrackAndStatus(sl.framework_position, sl.framework_level, Boolean(sl.is_vacant));
      const lvlChanged = normalizeSpaces(sl.framework_level || '') !== nextLvl;
      if (lvlChanged && sl.is_vacant) levelFixedCount++;
      const origWg = sl.d70_row ? normalizeSpaces(sl.d70_row.work_group || '') : sl.work_group;
      if (sl.d70_row && origWg !== sl.work_group) groupChangedCount++;
      return {
        ...sl,
        slot_order: i + 1,
        framework_level: nextLvl,
        _level_changed: lvlChanged,
        _group_changed: Boolean(sl.d70_row && origWg !== sl.work_group),
        _in_spec: true
      };
    });
    return {
      sml_seq: seq,
      hname,
      sml_size: smlSize,
      is_size_s: false,
      is_size_m: false,
      expected_quota: wf.expectedQuota,
      slots: finalSlots,
      archived_vacants: wf.archivedVacantSlots || [],
      vac_cids_to_delete: Array.from(new Set([
        ...(wf.dummyVacantRows || []).map((v) => String(v.cid || '').trim()),
        ...(wf.excessVacCidsToDelete || [])
      ].filter((c) => c && (c.toUpperCase().startsWith('VAC') || cleanCid13(c).length !== 13)))),
      warnings,
      stats: {
        total_slots: finalSlots.length,
        occupied_count: finalSlots.filter((s) => !s.is_vacant).length,
        vacant_count: finalSlots.filter((s) => s.is_vacant).length,
        reordered_count: groupChangedCount,
        group_changed_count: groupChangedCount,
        vacant_level_fixed_count: levelFixedCount,
        archived_count: (wf.archivedVacantSlots || []).length,
        warning_count: warnings.length
      }
    };
  }

  // ===== Size S (7 อัตรา) หรือ Size M (12 อัตรา) ตามตาราง slotSpecs =====
  const totalQuota = slotSpecs.length;
  const subOrders = slotSpecs.filter((x) => x.slot_order >= 2).map((x) => x.slot_order);
  const slotsByOrder = {};
  for (const sp of slotSpecs) slotsByOrder[sp.slot_order] = null;
  const occupiedPool = baseline.slots.filter((s) => !s.is_vacant);
  const vacantPool = baseline.slots.filter((s) => s.is_vacant);
  const usedOccupied = new Set();
  const usedVacant = new Set();

  // 1) ลำดับ 1: ผอ.รพ.สต. (ยึดคนครองตำแหน่ง ผอ. เดิมก่อน หากไม่มีจึงดูแถวว่าง ผอ.)
  let dirIdx = occupiedPool.findIndex((s) => s.work_group === 'ผอ.รพ.สต.' || /ผู้อำนวยการ|ผอ\./.test(s.framework_position || ''));
  if (dirIdx !== -1) {
    const dirItem = occupiedPool[dirIdx];
    usedOccupied.add(dirIdx);
    slotsByOrder[1] = { ...dirItem, work_group: 'ผอ.รพ.สต.', _in_spec: isPositionAllowedInStandardSlot(slotSpecs, 1, dirItem.framework_position) };
    if (!slotsByOrder[1]._in_spec) {
      warnings.push(`ลำดับ 1 (ผอ.รพ.สต.): ตำแหน่ง "${dirItem.framework_position}" (${dirItem.person_fullname}) อยู่นอกเกณฑ์มาตรฐาน Size ${smlSize} (อนุญาต: นักวิชาการสาธารณสุข, พยาบาลวิชาชีพ, เจ้าพนักงานสาธารณสุข, นักสาธารณสุข) — คงบุคลากรไว้ในช่องเดิม`);
    }
  } else {
    const dirVacIdx = vacantPool.findIndex((s) => s.work_group === 'ผอ.รพ.สต.' || /ผู้อำนวยการ|ผอ\./.test(s.framework_position || ''));
    if (dirVacIdx !== -1) {
      usedVacant.add(dirVacIdx);
      slotsByOrder[1] = { ...vacantPool[dirVacIdx], work_group: 'ผอ.รพ.สต.', _in_spec: true };
    }
  }

  // 2) ลำดับ 2..N: จัดลงช่องด้วย Most-Constrained-First (คนครองตัวจริงก่อน แล้วจึงตามด้วยแถวอัตราว่างที่มีเลขตำแหน่งจริง)
  const assignPoolToOrders = (pool, usedSet, isVacPool) => {
    const candidates = [];
    for (let i = 0; i < pool.length; i++) {
      if (usedSet.has(i)) continue;
      const item = pool[i];
      const itemPType = item.d70_row?.personnel_type || item.personnel_type || '';
      const itemOutOfFw = isOutOfFrameworkOrPermanentPosition2570(item.framework_position, itemPType, item.new_position_no || item.old_position_no || '');
      const allowedOrders = itemOutOfFw
        ? ((smlSize === 'M' || smlSize === 'L')
          ? subOrders.filter((ord) => (CHAO_PHANAG_NGAN_ALLOWED_SLOTS[smlSize] || []).includes(ord))
          : [])
        : subOrders.filter((ord) => isPositionAllowedInStandardSlot(slotSpecs, ord, item.framework_position));
      candidates.push({ idx: i, item, basePos: cleanPositionBaseTitle2570(item.framework_position), allowedOrders, isOutOfFw: itemOutOfFw });
    }
    // เรียงตัวเลือกที่จำกัดช่องมากที่สุดก่อน และให้ตำแหน่งมาตรฐานจัดลงช่องก่อนตำแหน่งนอกกรอบ/ลูกจ้างประจำ
    candidates.sort((a, b) => {
      if (a.isOutOfFw !== b.isOutOfFw) return a.isOutOfFw ? 1 : -1;
      const la = a.allowedOrders.length > 0 ? a.allowedOrders.length : 99;
      const lb = b.allowedOrders.length > 0 ? b.allowedOrders.length : 99;
      if (la !== lb) return la - lb;
      return Number(a.item._sort_hint || 999) - Number(b.item._sort_hint || 999);
    });

    for (const c of candidates) {
      const openAllowed = c.allowedOrders.filter((ord) => !slotsByOrder[ord]);
      if (openAllowed.length === 0) continue;
      // ลำดับความสำคัญการเลือกช่อง: (1) กลุ่มงานเดิม + preferred_position ตรง (เช่น จพ.การเงินฯ -> ช่อง 3, จพ.ธุรการ -> ช่อง 4)
      // (2) preferred_position ตรง -> (3) กลุ่มงานเดิมตรง (เช่น พยาบาลกลุ่มส่งเสริมฯ -> ช่อง 5, เวชปฏิบัติฯ -> ช่อง 8/9) -> (4) ช่องแรกที่ว่าง
      let chosenOrd = openAllowed.find((ord) => slotSpecs[ord - 1].work_group === c.item.work_group && slotSpecs[ord - 1].preferred_position === c.basePos)
        || openAllowed.find((ord) => slotSpecs[ord - 1].preferred_position === c.basePos)
        || openAllowed.find((ord) => slotSpecs[ord - 1].work_group === c.item.work_group)
        || openAllowed[0];
      usedSet.add(c.idx);
      const spec = slotSpecs[chosenOrd - 1];
      slotsByOrder[chosenOrd] = {
        ...c.item,
        work_group: spec.work_group,
        person_work_group: spec.work_group,
        _in_spec: true
      };
    }

    // กรณีเป็นคนครองตำแหน่งตัวจริงที่ยังจัดลงช่องอนุญาตไม่ได้ (เช่น พยาบาลเกินจำนวนช่องเฉพาะ หรือตำแหน่งนอกเกณฑ์) -> ห้ามลบทิ้ง ให้วางในช่องว่างที่เหลือและแจ้งเตือน!
    const overflowOccupied = [];
    if (!isVacPool) {
      for (let i = 0; i < pool.length; i++) {
        if (usedSet.has(i)) continue;
        const item = pool[i];
        usedSet.add(i);
        const openAny = subOrders.filter((ord) => !slotsByOrder[ord]);
        let chosenOrd = openAny.find((ord) => slotSpecs[ord - 1].work_group === item.work_group) || openAny[0];
        if (chosenOrd) {
          const spec = slotSpecs[chosenOrd - 1];
          slotsByOrder[chosenOrd] = {
            ...item,
            work_group: spec.work_group,
            person_work_group: spec.work_group,
            _in_spec: false
          };
          warnings.push(`ลำดับ ${chosenOrd} (${spec.work_group}): ตำแหน่ง "${item.framework_position}" (${item.person_fullname}) ไม่ตรงเกณฑ์ตำแหน่งของช่องนี้ใน Size ${smlSize} (อนุญาต: ${spec.allowed_positions.join(', ')}) — คงบุคลากรตัวจริงไว้ให้แอดมินพิจารณา`);
        } else {
          overflowOccupied.push({ ...item, _in_spec: false });
          warnings.push(`บุคลากรเกินกรอบ Size ${smlSize} (${totalQuota} อัตรา): ${item.person_fullname} (${item.framework_position} ${item.new_position_no || '-'}) — คงบุคลากรไว้ห้ามลบ`);
        }
      }
    }
    return overflowOccupied;
  };

  const overflowOccupied = assignPoolToOrders(occupiedPool, usedOccupied, false);
  assignPoolToOrders(vacantPool, usedVacant, true);

  // 3) แถวอัตราว่างส่วนเกิน / ไม่ตรงเกณฑ์ช่องที่เหลือ -> ย้ายเลขตำแหน่งเดิมเข้ากล่องพัก (manpower_replaced_positions) และลบ VAC เก่าออก
  const archivedVacants = [];
  const vacCidsToDelete = (baseline.dummyVacantRows || [])
    .map((v) => String(v.cid || '').trim())
    .filter((c) => c && (c.toUpperCase().startsWith('VAC') || cleanCid13(c).length !== 13));
  const seenArchPk = new Set();

  for (let i = 0; i < vacantPool.length; i++) {
    if (usedVacant.has(i)) continue;
    const v = vacantPool[i];
    const vCid = String(v.d70_cid || '').trim();
    if (vCid && vCid.toUpperCase().startsWith('VAC') && !vacCidsToDelete.includes(vCid)) {
      vacCidsToDelete.push(vCid);
    }
    const oldNo = formatPositionNumber(v.new_position_no || v.old_position_no || '');
    const pk = normalizePositionNoKey(oldNo);
    const isAutoGen = /ออกเลขตำแหน่งอัตโนมัติ/.test(v.remark || '');
    const allowShrinkArchive = Boolean(opts && opts.archiveAllExcessVacantsOnShrink);
    const shouldArchiveThisVac = allowShrinkArchive
      ? (!pk || !seenArchPk.has(pk))
      : (isValidOfficialPositionNo(oldNo) && pk && !seenArchPk.has(pk) && !isAutoGen);
    if (shouldArchiveThisVac) {
      if (pk) seenArchPk.add(pk);
      // ตรวจสอบว่ามีลูกจ้างประจำ (ประเภท 2) ครองอัตราแทนอยู่ในกลุ่มงานเดียวกัน/ขนาด M-L หรือไม่ เพื่อติดป้ายพักเลขตำแหน่งข้าราชการชั่วคราว (#077)
      const permHolder = (smlSize === 'M' || smlSize === 'L') && isCivilServicePositionNo2570(oldNo)
        ? (Object.values(slotsByOrder).find((s) =>
            s && !s.is_vacant &&
            isOutOfFrameworkOrPermanentPosition2570(s.framework_position, s.d70_row?.personnel_type || s.personnel_type || '', s.new_position_no || '') &&
            normalizeFrameworkWorkGroup(s.work_group || '') === normalizeFrameworkWorkGroup(v.work_group || '')
          ) || Object.values(slotsByOrder).find((s) =>
            s && !s.is_vacant &&
            isOutOfFrameworkOrPermanentPosition2570(s.framework_position, s.d70_row?.personnel_type || s.personnel_type || '', s.new_position_no || '')
          ))
        : null;
      const permCid = permHolder ? cleanCid13(permHolder.assigned_cid || '') : '';
      const permOrd = permHolder ? (Number(Object.keys(slotsByOrder).find((k) => slotsByOrder[k] === permHolder) || 0)) : 0;
      const permWg = permHolder ? normalizeFrameworkWorkGroup(permHolder.work_group || '') : '';
      archivedVacants.push({
        sml_seq: seq,
        hname,
        sml_size: smlSize,
        work_group: v.work_group || inferDefaultWorkGroupFromPosition(v.framework_position || ''),
        old_position_no: oldNo || '(รอเลขตำแหน่ง)',
        old_position_name: normalizeSpaces(v.framework_position || 'ตำแหน่งเดิม'),
        old_level: normalizePositionLevelByTrackAndStatus(v.framework_position, v.framework_level, true),
        replaced_by_position: permHolder ? normalizeSpaces(permHolder.framework_position || 'ลูกจ้างประจำ') : `(จัดเรียงมาตรฐาน Size ${smlSize} — ${totalQuota} อัตรา)`,
        replaced_by_slot_order: permOrd,
        replaced_by_position_no: permHolder ? (formatPositionNumber(permHolder.new_position_no || '') || permCid) : '',
        replaced_by_fullname: permHolder ? normalizeSpaces(permHolder.person_fullname || '') : '',
        reason: permHolder
          ? buildPermanentParkedReasonText(permHolder.person_fullname || permCid, permWg, permOrd)
          : `ย้ายอัตราว่างเกินเกณฑ์/นอกช่องมาตรฐาน Size ${smlSize} (${v.framework_position} ${oldNo}) ไปเก็บในกล่องพักทะเบียนเลขตำแหน่งเดิม (#070/#071)`.slice(0, 500),
        source_file: permHolder && permCid ? `${PERMANENT_PARK_SOURCE_PREFIX}:${permCid}` : `standard_align_size_${smlSize.toLowerCase()}`
      });
      warnings.push(
        permHolder
          ? `${buildPermanentParkedReasonText(permHolder.person_fullname || permCid, permWg, permOrd)} — เลขข้าราชการเดิม ${oldNo}`
          : `ย้ายอัตราว่างส่วนเกิน/นอกเกณฑ์ "${v.framework_position}" (${oldNo}) เข้ากล่องพักทะเบียนเลขตำแหน่งเดิมด้านล่างสุด`
      );
    }
  }

  // 4) เติมช่องว่างมาตรฐานสำหรับลำดับ 1..N ที่ยังว่างอยู่ (ไม่สร้างเลขหลอกใน personnel_data70 และไม่เติมสายเฉพาะทาง/ธุรการ-การเงินซ้ำในกลุ่มเดียวกัน)
  const finalSlots = [];
  let reorderedCount = 0;
  let groupChangedCount = 0;
  let vacantLevelFixedCount = 0;

  for (const spec of slotSpecs) {
    let sl = slotsByOrder[spec.slot_order];
    if (!sl) {
      let defPos = spec.default_vacant_position;
      // กรณีช่องว่างมี allowed_positions หลายตัว (เช่น ช่อง 3-4 การเงิน/ธุรการ หรือช่อง 7/11/12) ถ้าตำแหน่ง default มีอยู่แล้วใน รพ.สต. ให้เลือกตัวถัดไปใน allowed_positions ที่ยังไม่ซ้ำ
      const existingAllNow = Object.values(slotsByOrder).filter(Boolean).concat(finalSlots);
      const alreadyHasDefInSameWg = existingAllNow.some((x) => x.work_group === spec.work_group && isExactSamePositionBase2570(x.framework_position, defPos));
      const alreadyHasSpecInHosp = isClinicalSpecialistPosition2570(defPos) && existingAllNow.some((x) => isExactSamePositionBase2570(x.framework_position, defPos));
      if (alreadyHasDefInSameWg || alreadyHasSpecInHosp) {
        const alt = spec.allowed_positions.find((cand) =>
          !existingAllNow.some((x) => x.work_group === spec.work_group && isExactSamePositionBase2570(x.framework_position, cand)) &&
          !(isClinicalSpecialistPosition2570(cand) && existingAllNow.some((x) => isExactSamePositionBase2570(x.framework_position, cand)))
        );
        if (alt) defPos = alt;
      }
      const defLvl = normalizePositionLevelByTrackAndStatus(defPos, spec.default_vacant_level, true);
      sl = {
        id: 0,
        sml_seq: seq,
        hname,
        work_group: spec.work_group,
        old_position_no: '',
        new_position_no: '',
        framework_position: defPos,
        framework_level: defLvl,
        assigned_cid: '',
        acting_note: '',
        remark: `อัตราว่างตามเกณฑ์มาตรฐาน รพ.สต. ขนาด ${smlSize} (ลำดับ ${spec.slot_order})`,
        updated_at: '',
        is_vacant: true,
        is_quota_placeholder: true,
        d70_cid: '',
        d70_row: null,
        person_fullname: '',
        person_position: '',
        person_level: '',
        person_work_group: spec.work_group,
        person_position_no: '',
        _in_spec: true
      };
    }

    const prevLvl = normalizeSpaces(sl.framework_level || '');
    const normLvl = normalizePositionLevelByTrackAndStatus(sl.framework_position, sl.framework_level, Boolean(sl.is_vacant));
    const lvlChanged = prevLvl !== normLvl;
    if (lvlChanged && sl.is_vacant) vacantLevelFixedCount++;

    const origWg = sl.d70_row ? normalizeSpaces(sl.d70_row.work_group || '') : spec.work_group;
    const wgChanged = Boolean(sl.d70_row && origWg !== spec.work_group);
    if (wgChanged) groupChangedCount++;

    const prevOrder = Number(sl._sort_hint || 0);
    const ordChanged = Boolean(prevOrder && prevOrder !== spec.slot_order && prevOrder < 900);
    if (ordChanged || wgChanged) reorderedCount++;

    finalSlots.push({
      ...sl,
      slot_order: spec.slot_order,
      work_group: spec.work_group,
      person_work_group: spec.work_group,
      framework_level: normLvl,
      _prev_order: prevOrder < 900 ? prevOrder : null,
      _prev_work_group: origWg,
      _prev_level: prevLvl,
      _level_changed: lvlChanged,
      _group_changed: wgChanged,
      _order_changed: ordChanged
    });
  }

  // ต่อท้ายเฉพาะกรณีมีคนครองตัวจริงเกินกรอบมาตรฐาน (ห้ามลบคนจริง)
  for (const ov of overflowOccupied) {
    const normLvl = normalizePositionLevelByTrackAndStatus(ov.framework_position, ov.framework_level, false);
    finalSlots.push({
      ...ov,
      slot_order: finalSlots.length + 1,
      framework_level: normLvl,
      is_custom_slot: Number(ov.is_custom_slot || 0),
      _level_changed: false,
      _group_changed: false,
      _order_changed: false,
      _in_spec: false
    });
  }

  // คงช่องกรอบอนุมัติเพิ่มพิเศษ (is_custom_slot = 1) ต่อท้ายเสมอ ห้ามลบทิ้งตอนกดตรวจสอบมาตรฐาน (#091)
  const preservedCustoms = buildPreservedCustomSlots(hname, finalSlots.length + 1);
  for (const cs of preservedCustoms) {
    finalSlots.push(cs);
  }

  return {
    sml_seq: seq,
    hname,
    sml_size: smlSize,
    is_size_s: smlSize === 'S',
    is_size_m: smlSize === 'M',
    is_size_l: smlSize === 'L',
    expected_quota: totalQuota,
    slots: finalSlots,
    archived_vacants: archivedVacants,
    vac_cids_to_delete: Array.from(new Set(vacCidsToDelete)),
    warnings,
    stats: {
      total_slots: finalSlots.length,
      occupied_count: finalSlots.filter((s) => !s.is_vacant).length,
      vacant_count: finalSlots.filter((s) => s.is_vacant).length,
      reordered_count: reorderedCount,
      group_changed_count: groupChangedCount,
      vacant_level_fixed_count: vacantLevelFixedCount,
      archived_count: archivedVacants.length,
      warning_count: warnings.length
    }
  };
}

const STANDARD_VACANT_DEFAULTS_BY_GROUP = {
  'ผอ.รพ.สต.': [
    { pos: 'ผู้อำนวยการโรงพยาบาลส่งเสริมสุขภาพตำบล', lvl: 'ชำนาญการ' }
  ],
  'กลุ่มบริหารสาธารณสุข': [
    { pos: 'เจ้าพนักงานการเงินและบัญชี', lvl: 'ปง./ชง.' },
    { pos: 'เจ้าพนักงานธุรการ', lvl: 'ปง./ชง.' },
    { pos: 'นักวิชาการสาธารณสุข', lvl: 'ปก./ชก.' }
  ],
  'กลุ่มส่งเสริมป้องกันควบคุมโรค': [
    { pos: 'นักวิชาการสาธารณสุข', lvl: 'ปก./ชก.' },
    { pos: 'พยาบาลวิชาชีพ', lvl: 'ปก./ชก.' },
    { pos: 'เจ้าพนักงานสาธารณสุข', lvl: 'ปง./ชง.' },
    { pos: 'เจ้าพนักงานทันตสาธารณสุข', lvl: 'ปง./ชง.' }
  ],
  'กลุ่มเวชปฏิบัติครอบครัว': [
    { pos: 'พยาบาลวิชาชีพ', lvl: 'ปก./ชก.' },
    { pos: 'นักวิชาการสาธารณสุข', lvl: 'ปก./ชก.' },
    { pos: 'แพทย์แผนไทย', lvl: 'ปก./ชก.' },
    { pos: 'เจ้าพนักงานเภสัชกรรม', lvl: 'ปง./ชง.' },
    { pos: 'พยาบาลวิชาชีพ', lvl: 'ปก./ชก.' },
    { pos: 'เจ้าพนักงานสาธารณสุข', lvl: 'ปง./ชง.' }
  ]
};

function pickDefaultVacantTemplateForGroup(wg, existingInGroup, allSlotsInHospital) {
  const pool = STANDARD_VACANT_DEFAULTS_BY_GROUP[wg] || [{ pos: 'นักวิชาการสาธารณสุข', lvl: 'ปก./ชก.' }];
  const list = Array.isArray(existingInGroup) ? existingInGroup : [];
  const allList = Array.isArray(allSlotsInHospital) ? allSlotsInHospital : list;
  for (const cand of pool) {
    const alreadyInGroup = list.some((sl) => isSameJobFamilyPosition2570(sl.framework_position, cand.pos));
    if (alreadyInGroup) continue;
    // ห้ามเติมช่องว่างสายวิชาชีพเฉพาะทาง (แพทย์แผนไทย/ทันตฯ/เภสัชฯ/กายภาพฯ) ซ้ำ หากใน รพ.สต. มีคนครองหรือช่องตำแหน่งนี้อยู่แล้วในกลุ่มอื่น (#068)
    if (isClinicalSpecialistPosition2570(cand.pos) && allList.some((sl) => isExactSamePositionBase2570(sl.framework_position, cand.pos))) {
      continue;
    }
    return cand;
  }
  return pool[list.length % pool.length];
}

// แหล่งข้อมูลจริงหนึ่งเดียวแบบ Web-First + Standard Quota & Deduplication Engine (#057 / #064):
// สร้างรายการช่องกรอบของ รพ.สต. จากตาราง personnel_data70 เป็นหลัก 100% พร้อม:
// 1. ยุบรวมการ์ด "[อัตราว่าง]" ที่ซ้อนทับกับคนครองตำแหน่งตัวจริงในสายงานเดียวกัน (ห้ามแสดงซ้อนเกินกรอบ)
// 2. เกลี่ยและบังคับจำนวนช่องในผังหลักให้ตรงตามขนาดมาตรฐาน รพ.สต. เสมอ (S=7 [1+2+2+2], M=12 [1+3+3+5], L=14 [1+3+4+6])
// 3. แยกเลขตำแหน่งว่างส่วนเกิน/ถูกปรับเปลี่ยนเข้า archivedVacantSlots เพื่อเก็บในกล่องพักด้านล่างสุด (manpower_replaced_positions)
// 4. เติมช่องว่างมาตรฐาน (เลขตำแหน่งว่าง ไม่สร้างเลขหลอก 55-1-06-xxxx-xxx) เฉพาะใน manpower_framework เมื่อกลุ่มงานยังไม่ครบเกณฑ์ S/M/L
function buildWebFirstSlotsForHospital(dRows, mRows, fallbackHname, seq, opts) {
  const enforceQuota = !(opts && opts.enforceQuota === false);
  const overrideSize = String((opts && opts.overrideSize) || '').trim().toUpperCase();
  const manualParkedByGroup = (opts && opts.manualParkedByGroup) || {};
  const groupOrder = ['ผอ.รพ.สต.', 'กลุ่มบริหารสาธารณสุข', 'กลุ่มส่งเสริมป้องกันควบคุมโรค', 'กลุ่มเวชปฏิบัติครอบครัว'];
  const subGroupOrder = ['กลุ่มบริหารสาธารณสุข', 'กลุ่มส่งเสริมป้องกันควบคุมโรค', 'กลุ่มเวชปฏิบัติครอบครัว'];
  const dList = Array.isArray(dRows) ? dRows : [];
  const mList = Array.isArray(mRows) ? mRows : [];

  const firstWithName = dList.find((r) => normalizeSpaces(r.hname || '')) || mList.find((r) => normalizeSpaces(r.hname || ''));
  const hname = normalizeHospitalShortPrefix(fallbackHname || (firstWithName ? firstWithName.hname : `รพ.สต.ลำดับที่ ${seq}`));

  let detectedSize = ['S', 'M', 'L'].includes(overrideSize) ? overrideSize : '';
  const activePeople = [];
  const realVacantRows = [];
  const dummyVacantRows = [];
  const activePosKeys = new Set();
  const seenActiveCids = new Set();

  // รอบที่ 1: คัดแยกคนครองตำแหน่งตัวจริง (ประเภท 1 และ 2 ที่ยังไม่พ้นสภาพ)
  const rawVacantCandidates = [];
  for (const r of dList) {
    if (!detectedSize) {
      const sz = String(r.facility_size || r.sml_size || '').trim().toUpperCase();
      if (['S', 'M', 'L'].includes(sz)) detectedSize = sz;
    }
    if (isSeparatedStatusValue(r.employment_status) || isTempMaintenanceType(r.personnel_type || '')) continue;
    const rawCid = String(r.cid || '').trim();
    const c13 = cleanCid13(rawCid);
    if (isVacantPersonnelRow(r) || c13.length !== 13) {
      rawVacantCandidates.push(r);
      continue;
    }
    if (seenActiveCids.has(c13)) continue;
    seenActiveCids.add(c13);
    const fmtPosNo = isDummyOrPendingPositionNo(r.position_no) ? '' : formatPositionNumber(r.position_no || '');
    const pk = normalizePositionNoKey(fmtPosNo);
    if (pk) activePosKeys.add(pk);
    activePeople.push({
      ...r,
      cid13: c13,
      raw_cid: rawCid,
      formatted_position_no: fmtPosNo
    });
  }

  // รอบที่ 2: คัดแยกแถวอัตราว่างที่มีเลขตำแหน่งจริง vs แถวอัตราว่างจำลอง/เลขหลอก/เลขซ้ำกับคนมีตัวตน
  const seenRealVacPosKeys = new Set();
  for (const vr of rawVacantCandidates) {
    const rawPos = String(vr.position_no || '').trim();
    if (isDummyOrPendingPositionNo(rawPos)) {
      dummyVacantRows.push(vr);
      continue;
    }
    const fmtPosNo = formatPositionNumber(rawPos);
    const pk = normalizePositionNoKey(fmtPosNo);
    if (!pk || activePosKeys.has(pk) || seenRealVacPosKeys.has(pk)) {
      dummyVacantRows.push(vr);
      continue;
    }
    seenRealVacPosKeys.add(pk);
    realVacantRows.push({
      ...vr,
      raw_cid: String(vr.cid || '').trim(),
      formatted_position_no: fmtPosNo
    });
  }

  if (!['S', 'M', 'L'].includes(detectedSize)) {
    const totalReal = activePeople.length + realVacantRows.length;
    detectedSize = totalReal > 12 ? 'L' : (totalReal > 7 ? 'M' : 'S');
  }

  // ใช้ manpower_framework เดิมเป็นเพียง Metadata Overlay (work_group / acting_note / remark / old_position_no / slot_order)
  const mfMetaByCid = new Map();
  const mfMetaByPosKey = new Map();
  for (const mr of mList) {
    const mc = cleanCid13(mr.assigned_cid || '');
    if (mc.length === 13 && !mfMetaByCid.has(mc)) mfMetaByCid.set(mc, mr);
    const mpk = normalizePositionNoKey(mr.new_position_no || mr.old_position_no || '');
    if (mpk && !mfMetaByPosKey.has(mpk)) mfMetaByPosKey.set(mpk, mr);
  }

  const slotsByGroup = {
    'ผอ.รพ.สต.': [],
    'กลุ่มบริหารสาธารณสุข': [],
    'กลุ่มส่งเสริมป้องกันควบคุมโรค': [],
    'กลุ่มเวชปฏิบัติครอบครัว': []
  };

  // หา ผอ.รพ.สต. สูงสุด 1 อัตราเท่านั้น (ให้ความสำคัญคนตัวจริงก่อน หากไม่มีจึงดูแถวอัตราว่างจริง)
  let directorCidKey = '';
  let directorVacCid = '';
  const dirPerson = activePeople.find((p) => {
    const wgD70 = normalizeFrameworkWorkGroup(p.work_group || '');
    const mf = mfMetaByCid.get(p.cid13) || mfMetaByPosKey.get(normalizePositionNoKey(p.formatted_position_no));
    const wgMf = mf ? normalizeFrameworkWorkGroup(mf.work_group || '') : '';
    return wgD70 === 'ผอ.รพ.สต.' || wgMf === 'ผอ.รพ.สต.' || /ผู้อำนวยการ|ผอ\./.test(p.current_position || '');
  });
  if (dirPerson) {
    directorCidKey = dirPerson.cid13;
  } else {
    const dirVac = realVacantRows.find((vr) => {
      const wgD70 = normalizeFrameworkWorkGroup(vr.work_group || '');
      const mf = mfMetaByPosKey.get(normalizePositionNoKey(vr.formatted_position_no));
      const wgMf = mf ? normalizeFrameworkWorkGroup(mf.work_group || '') : '';
      return wgD70 === 'ผอ.รพ.สต.' || wgMf === 'ผอ.รพ.สต.' || /ผู้อำนวยการ|ผอ\./.test(vr.current_position || '');
    });
    if (dirVac) directorVacCid = dirVac.raw_cid;
  }

  const pickSafeWorkGroup = (rawWgD70, rawWgMf, posName, isChosenDirector) => {
    if (isChosenDirector) return 'ผอ.รพ.สต.';
    let wg = normalizeFrameworkWorkGroup(rawWgD70 || '');
    if (!wg || wg === 'ผอ.รพ.สต.' || !slotsByGroup[wg]) {
      const wgMf = normalizeFrameworkWorkGroup(rawWgMf || '');
      if (wgMf && wgMf !== 'ผอ.รพ.สต.' && slotsByGroup[wgMf]) {
        wg = wgMf;
      } else {
        wg = inferDefaultWorkGroupFromPosition(posName);
        if (wg === 'ผอ.รพ.สต.') wg = 'กลุ่มบริหารสาธารณสุข';
      }
    }
    return wg;
  };

  // สร้างรายการช่องสำหรับคนครองตำแหน่งตัวจริงทุกคนใน personnel_data70
  for (const p of activePeople) {
    const pk = normalizePositionNoKey(p.formatted_position_no);
    const mf = mfMetaByCid.get(p.cid13) || (pk ? mfMetaByPosKey.get(pk) : null);
    const isChosenDir = p.cid13 === directorCidKey;
    const wg = pickSafeWorkGroup(p.work_group, mf ? mf.work_group : '', p.current_position, isChosenDir);
    const oldPosNo = (mf && !isDummyOrPendingPositionNo(mf.old_position_no))
      ? formatPositionNumber(mf.old_position_no)
      : p.formatted_position_no;
    slotsByGroup[wg].push({
      id: mf ? Number(mf.id || 0) : 0,
      sml_seq: seq,
      hname,
      work_group: wg,
      _sort_hint: mf ? Number(mf.slot_order || 999) : 999,
      old_position_no: oldPosNo,
      new_position_no: p.formatted_position_no,
      framework_position: normalizeSpaces(p.current_position || (mf ? mf.framework_position : '') || ''),
      framework_level: normalizeSpaces(p.current_level || (mf ? mf.framework_level : '') || ''),
      assigned_cid: p.cid13,
      acting_note: normalizeSpaces(mf ? mf.acting_note : ''),
      remark: normalizeSpaces(mf ? mf.remark : ''),
      is_custom_slot: isCustomManpowerSlotRow(mf) ? 1 : 0,
      updated_at: mf ? (mf.updated_at || '') : '',
      is_vacant: false,
      d70_cid: p.cid13,
      d70_row: p,
      person_fullname: normalizeSpaces(p.fullname || ''),
      person_position: normalizeSpaces(p.current_position || ''),
      person_level: normalizeSpaces(p.current_level || ''),
      person_edu_degree: normalizeSpaces(p.edu_degree || ''),
      person_salary: Number(p.salary || 0),
      person_position_allowance: Number(p.position_allowance || 0),
      person_allowance: Number(p.allowance || 0),
      person_pts_allowance: Number(p.pts_allowance || 0),
      person_psr_allowance: Number(p.psr_allowance || 0),
      person_ch11_allowance: Number(p.ch11_allowance || 0),
      person_total_income: Number(p.total_income || 0),
      person_hname: normalizeSpaces(p.hname || hname),
      person_work_group: wg,
      person_position_no: p.formatted_position_no,
      person_employment_status: normalizeSpaces(p.employment_status || ''),
      person_employment_status_date: normalizeSpaces(p.employment_status_date || ''),
      person_employment_status_note: normalizeSpaces(p.employment_status_note || '')
    });
  }

  // สร้างรายการช่องสำหรับแถว "อัตราว่าง" ที่มีเลขตำแหน่งจริงใน personnel_data70 เท่านั้น
  for (const vr of realVacantRows) {
    const pk = normalizePositionNoKey(vr.formatted_position_no);
    const mf = pk ? mfMetaByPosKey.get(pk) : null;
    const isChosenDir = !directorCidKey && vr.raw_cid === directorVacCid;
    const wg = pickSafeWorkGroup(vr.work_group, mf ? mf.work_group : '', vr.current_position, isChosenDir);
    const oldPosNo = (mf && !isDummyOrPendingPositionNo(mf.old_position_no))
      ? formatPositionNumber(mf.old_position_no)
      : vr.formatted_position_no;
    slotsByGroup[wg].push({
      id: mf ? Number(mf.id || 0) : 0,
      sml_seq: seq,
      hname,
      work_group: wg,
      _sort_hint: mf ? Number(mf.slot_order || 999) : 999,
      old_position_no: oldPosNo,
      new_position_no: vr.formatted_position_no,
      framework_position: normalizeSpaces(vr.current_position || (mf ? mf.framework_position : '') || 'นักวิชาการสาธารณสุข'),
      framework_level: normalizeSpaces(vr.current_level || (mf ? mf.framework_level : '') || 'ปก./ชก.'),
      assigned_cid: '',
      acting_note: normalizeSpaces(mf ? mf.acting_note : ''),
      remark: normalizeSpaces(vr.employment_status_note || (mf ? mf.remark : '') || ''),
      is_custom_slot: isCustomManpowerSlotRow(mf) ? 1 : 0,
      updated_at: mf ? (mf.updated_at || '') : '',
      is_vacant: true,
      d70_cid: vr.raw_cid,
      d70_row: vr,
      person_fullname: '',
      person_position: '',
      person_level: '',
      person_edu_degree: '',
      person_salary: 0,
      person_position_allowance: 0,
      person_allowance: 0,
      person_pts_allowance: 0,
      person_psr_allowance: 0,
      person_ch11_allowance: 0,
      person_total_income: 0,
      person_hname: '',
      person_work_group: wg,
      person_position_no: vr.formatted_position_no,
      person_employment_status: '',
      person_employment_status_date: '',
      person_employment_status_note: normalizeSpaces(vr.employment_status_note || '')
    });
  }

  const quotaSpec = getStandardGroupQuotaBySize(detectedSize);
  const archivedVacantSlots = [];
  const archivedPosKeysSeen = new Set();
  const excessVacCidsToDelete = [];
  let dedupedVacantCount = 0;
  let filledQuotaSlotsCount = 0;

  const archiveExcessVacantSlot = (vacSlot, replacedBySlot, reasonText) => {
    const oldNo = formatPositionNumber(vacSlot.new_position_no || vacSlot.old_position_no || '');
    if (isValidOfficialPositionNo(oldNo)) {
      const pk = normalizePositionNoKey(oldNo);
      if (pk && !archivedPosKeysSeen.has(pk) && !activePosKeys.has(pk)) {
        archivedPosKeysSeen.add(pk);
        archivedVacantSlots.push({
          sml_seq: seq,
          hname,
          sml_size: quotaSpec.size,
          work_group: vacSlot.work_group || inferDefaultWorkGroupFromPosition(vacSlot.framework_position || ''),
          old_position_no: oldNo,
          old_position_name: normalizeSpaces(vacSlot.framework_position || 'ตำแหน่งเดิม'),
          old_level: normalizeSpaces(vacSlot.framework_level || 'ปก./ชก.'),
          replaced_by_position: replacedBySlot ? normalizeSpaces(replacedBySlot.framework_position || '') : '(เกินกรอบมาตรฐาน S/M/L)',
          replaced_by_slot_order: replacedBySlot ? Number(replacedBySlot._sort_hint < 999 ? replacedBySlot._sort_hint : 0) : 0,
          replaced_by_position_no: replacedBySlot ? formatPositionNumber(replacedBySlot.new_position_no || '') : '',
          replaced_by_fullname: replacedBySlot ? normalizeSpaces(replacedBySlot.person_fullname || '') : '',
          reason: normalizeSpaces(reasonText || `อัตราว่างเดิม (${vacSlot.framework_position || '-'} ${oldNo}) ถูกยุบรวม/เกินกรอบขนาด ${quotaSpec.size} (${quotaSpec.total} อัตรา) — พักไว้รอขอใช้ในอนาคต`).slice(0, 500),
          source_file: 'sync_quota_dedupe'
        });
      }
    }
    const vCid = String(vacSlot.d70_cid || '').trim();
    if (vCid && (vCid.toUpperCase().startsWith('VAC') || cleanCid13(vCid).length !== 13)) {
      if (!excessVacCidsToDelete.includes(vCid)) excessVacCidsToDelete.push(vCid);
    }
  };

  if (enforceQuota) {
    const getTotalCount = () => groupOrder.reduce((sum, wg) => sum + slotsByGroup[wg].length, 0);

    // Pass A0 (#068): ซ่อมแซมสายงานเฉพาะทาง (แพทย์แผนไทย/เจ้าพนักงานทันตฯ/เจ้าพนักงานเภสัชฯ/นักกายภาพฯ) ที่หลุดไปอยู่กลุ่มบริหารฯ
    // และยุบรวมการ์ด "[อัตราว่าง]" สายงานเฉพาะทางที่ซ้ำซ้อนกับคนครองตำแหน่งตัวจริงสายงานเดียวกัน (Exact Position Base Match)
    // A0-1: ย้ายสายวิชาชีพเฉพาะทางที่หลุดไปอยู่ "กลุ่มบริหารสาธารณสุข" กลับเข้า "กลุ่มเวชปฏิบัติครอบครัว" (และแทนที่ช่องว่างเฉพาะทางเดิมหากมีซ้อน)
    for (let i = slotsByGroup['กลุ่มบริหารสาธารณสุข'].length - 1; i >= 0; i--) {
      const sl = slotsByGroup['กลุ่มบริหารสาธารณสุข'][i];
      if (sl.is_vacant || !isClinicalSpecialistPosition2570(sl.framework_position)) continue;
      const movedSpec = slotsByGroup['กลุ่มบริหารสาธารณสุข'].splice(i, 1)[0];
      movedSpec.work_group = 'กลุ่มเวชปฏิบัติครอบครัว';
      movedSpec.person_work_group = 'กลุ่มเวชปฏิบัติครอบครัว';
      // หากในกลุ่มเวชปฏิบัติฯ มีช่องว่างตำแหน่งเดียวกันเป๊ะอยู่แล้ว ให้สวมลำดับแทนและพัก/ลบช่องว่างซ้อนนั้นทันที
      const dupVacIdx = slotsByGroup['กลุ่มเวชปฏิบัติครอบครัว'].findIndex((v) => v.is_vacant && isExactSamePositionBase2570(v.framework_position, movedSpec.framework_position));
      if (dupVacIdx !== -1) {
        const dupVac = slotsByGroup['กลุ่มเวชปฏิบัติครอบครัว'].splice(dupVacIdx, 1)[0];
        movedSpec._sort_hint = Math.min(Number(movedSpec._sort_hint || 999), Number(dupVac._sort_hint || 999));
        dedupedVacantCount++;
        const isAutoGenDup = /ออกเลขตำแหน่งอัตโนมัติ/.test(dupVac.remark || '');
        if (isAutoGenDup) {
          const vCid = String(dupVac.d70_cid || '').trim();
          if (vCid && vCid.toUpperCase().startsWith('VAC') && !excessVacCidsToDelete.includes(vCid)) {
            excessVacCidsToDelete.push(vCid);
          }
        } else {
          archiveExcessVacantSlot(
            dupVac,
            movedSpec,
            `ย้าย ${movedSpec.person_fullname} (${movedSpec.framework_position}) จากกลุ่มบริหารฯ เข้ากลุ่มเวชปฏิบัติครอบครัว แทนช่องว่างซ้อน (${dupVac.new_position_no || '-'})`
          );
        }
      }
      slotsByGroup['กลุ่มเวชปฏิบัติครอบครัว'].push(movedSpec);
    }

    // A0-2: หากมีบุคลากรตัวจริงสายเฉพาะทาง (แพทย์แผนไทย/ทันตฯ/เภสัชฯ/กายภาพฯ) และยังมีช่องว่างตำแหน่งเดียวกันเป๊ะอยู่ใน รพ.สต. เดียวกัน (ไม่ว่ากลุ่มใด)
    // ให้ยุบรวมช่องว่างซ้อนนั้นและย้ายคนครองเข้ากลุ่ม/ลำดับของช่องว่างนั้นหากเดิมอยู่คนละกลุ่ม
    for (const occWg of subGroupOrder) {
      for (let oi = slotsByGroup[occWg].length - 1; oi >= 0; oi--) {
        const occ = slotsByGroup[occWg][oi];
        if (occ.is_vacant || !isClinicalSpecialistPosition2570(occ.framework_position)) continue;
        let foundVacWg = '';
        let foundVacIdx = -1;
        for (const vWg of subGroupOrder) {
          const vi = slotsByGroup[vWg].findIndex((v) => v.is_vacant && isExactSamePositionBase2570(v.framework_position, occ.framework_position));
          if (vi !== -1) {
            foundVacWg = vWg;
            foundVacIdx = vi;
            break;
          }
        }
        if (foundVacIdx === -1) continue;
        // ข้ามกรณีช่องว่างนั้นเป็นช่องปรับเกลี่ยที่เพิ่งขอเปิดเพิ่มจริงในกลุ่มเดียวกันและมีเลขตำแหน่งต่าง prefix
        const dupVac = slotsByGroup[foundVacWg][foundVacIdx];
        if (/ปรับเปลี่ยนจาก/.test(dupVac.remark || '') && getTotalCount() <= quotaSpec.total) continue;
        slotsByGroup[foundVacWg].splice(foundVacIdx, 1);
        dedupedVacantCount++;
        const isAutoGenDup = /ออกเลขตำแหน่งอัตโนมัติ/.test(dupVac.remark || '');
        if (foundVacWg !== occWg && foundVacWg === 'กลุ่มเวชปฏิบัติครอบครัว') {
          slotsByGroup[occWg].splice(oi, 1);
          occ.work_group = foundVacWg;
          occ.person_work_group = foundVacWg;
          occ._sort_hint = Number(dupVac._sort_hint || occ._sort_hint || 999);
          slotsByGroup[foundVacWg].push(occ);
        } else {
          occ._sort_hint = Math.min(Number(occ._sort_hint || 999), Number(dupVac._sort_hint || 999));
        }
        if (isAutoGenDup) {
          const vCid = String(dupVac.d70_cid || '').trim();
          if (vCid && vCid.toUpperCase().startsWith('VAC') && !excessVacCidsToDelete.includes(vCid)) {
            excessVacCidsToDelete.push(vCid);
          }
        } else {
          archiveExcessVacantSlot(
            dupVac,
            occ,
            `ยุบรวมอัตราว่างสายเฉพาะทางซ้อนกับบุคลากรตัวจริง (${occ.person_fullname} ${occ.framework_position} เลขจริง ${occ.new_position_no || '-'}) — พักเลขว่างเดิม (${dupVac.new_position_no || '-'}) ไว้รอขอใช้ในอนาคต`
          );
        }
      }
    }

    // Pass A (#064/#068): ยุบรวมการ์ด "[อัตราว่าง]" ที่ซ้อนทับกับคนครองตำแหน่งตัวจริง (ยึด Exact Position Base Match ก่อนเสมอ แล้วจึงเทียบ Job Family)
    for (const matchFn of [isExactSamePositionBase2570, isSameJobFamilyPosition2570]) {
      for (const wg of subGroupOrder) {
        let guard = 0;
        while ((slotsByGroup[wg].length > quotaSpec.groups[wg] || getTotalCount() > quotaSpec.total) && guard++ < 30) {
          const list = slotsByGroup[wg];
          let foundVacIdx = -1;
          let foundOcc = null;
          for (let vi = 0; vi < list.length; vi++) {
            const v = list[vi];
            if (!v.is_vacant) continue;
            const matchOcc = list.find((o) => !o.is_vacant && matchFn(v.framework_position, o.framework_position));
            if (matchOcc) {
              foundVacIdx = vi;
              foundOcc = matchOcc;
              break;
            }
          }
          if (foundVacIdx === -1 || !foundOcc) break;
          const removedVac = list.splice(foundVacIdx, 1)[0];
          // คงลำดับที่ถูกต้องตามไฟล์ Word โดยให้คนครองตำแหน่งจริงสวมลำดับที่เร็วกว่าของช่องนั้นทันที
          foundOcc._sort_hint = Math.min(Number(foundOcc._sort_hint || 999), Number(removedVac._sort_hint || 999));
          dedupedVacantCount++;
          archiveExcessVacantSlot(
            removedVac,
            foundOcc,
            `ยุบรวมอัตราว่างซ้อนกับบุคลากรตัวจริงในสายงานเดียวกัน (${foundOcc.person_fullname} ${foundOcc.framework_position} เลขจริง ${foundOcc.new_position_no || '-'}) — พักเลขว่างเดิม (${removedVac.new_position_no || '-'}) ไว้รอขอใช้ในอนาคต`
          );
        }
      }
    }

    // Pass B (#064/#068): ยุบรวมการ์ด "[อัตราว่าง]" ที่ซ้อนทับกับคนครองตำแหน่งตัวจริงข้ามกลุ่มงาน (Exact Match ก่อน แล้วจึงเทียบ Job Family)
    for (const matchFn of [isExactSamePositionBase2570, isSameJobFamilyPosition2570]) {
      let guardB = 0;
      while ((getTotalCount() > quotaSpec.total || subGroupOrder.some((wg) => slotsByGroup[wg].length > quotaSpec.groups[wg])) && guardB++ < 30) {
        let merged = false;
        const allOcc = groupOrder.flatMap((wg) => slotsByGroup[wg].filter((s) => !s.is_vacant));
        const candidateGroups = subGroupOrder
          .filter((wg) => slotsByGroup[wg].length > quotaSpec.groups[wg])
          .concat(getTotalCount() > quotaSpec.total ? subGroupOrder.filter((wg) => slotsByGroup[wg].length <= quotaSpec.groups[wg]) : []);
        for (const wg of candidateGroups) {
          const list = slotsByGroup[wg];
          for (let vi = 0; vi < list.length; vi++) {
            const v = list[vi];
            if (!v.is_vacant) continue;
            const matchOcc = allOcc.find((o) => matchFn(v.framework_position, o.framework_position));
            if (matchOcc) {
              list.splice(vi, 1);
              dedupedVacantCount++;
              archiveExcessVacantSlot(
                v,
                matchOcc,
                `ยุบรวมอัตราว่างซ้อนข้ามกลุ่มงานกับบุคลากรตัวจริง (${matchOcc.person_fullname} ${matchOcc.framework_position} เลขจริง ${matchOcc.new_position_no || '-'}) — พักเลขว่างเดิมไว้รอขอใช้ในอนาคต`
              );
              merged = true;
              break;
            }
          }
          if (merged) break;
        }
        if (!merged) break;
      }
    }

    // Pass C (#064): เกลี่ยกลุ่มงานที่เกินโควตาไปยังกลุ่มงานที่ยังขาดโควตา (เช่น แพทย์แผนไทยจากกลุ่มส่งเสริมฯ 3 → กลุ่มเวชปฏิบัติฯ 1 ในขนาด S)
    let guardC = 0;
    while (guardC++ < 30) {
      const overWg = subGroupOrder.find((wg) => slotsByGroup[wg].length > quotaSpec.groups[wg]);
      const underWg = subGroupOrder.find((wg) => slotsByGroup[wg].length < quotaSpec.groups[wg]);
      if (!overWg || !underWg) break;
      const overList = slotsByGroup[overWg];
      // 1) เลือกตำแหน่งที่สายงานโดยธรรมชาติตรงกับกลุ่มงานที่ขาดก่อน (เช่น แพทย์แผนไทย / เภสัช / พยาบาล -> เวชปฏิบัติครอบครัว)
      let moveIdx = overList.findIndex((sl) => inferDefaultWorkGroupFromPosition(sl.framework_position) === underWg);
      // 2) หากไม่มี ให้เลือกช่องว่างในกลุ่มเกินโควตา (ลำดับท้ายสุด)
      if (moveIdx === -1) {
        for (let i = overList.length - 1; i >= 0; i--) {
          if (overList[i].is_vacant) { moveIdx = i; break; }
        }
      }
      // 3) หากมีแต่คนครอง ให้เลือกลำดับท้ายสุดในกลุ่มเกินโควตา
      if (moveIdx === -1) moveIdx = overList.length - 1;
      const moved = overList.splice(moveIdx, 1)[0];
      moved.work_group = underWg;
      moved.person_work_group = underWg;
      slotsByGroup[underWg].push(moved);
    }

    // Pass D (#064): หากยังมีกลุ่มงานใดเกินโควตาหรือยอดรวมเกินเกณฑ์ S/M/L ให้ย้ายเฉพาะช่องว่างส่วนเกินลงกล่องพักด้านล่างสุด (ห้ามลบคนครองตัวจริง!)
    let guardD = 0;
    while ((getTotalCount() > quotaSpec.total || subGroupOrder.some((wg) => slotsByGroup[wg].length > quotaSpec.groups[wg])) && guardD++ < 30) {
      const targetWg = subGroupOrder.find((wg) => slotsByGroup[wg].length > quotaSpec.groups[wg] && slotsByGroup[wg].some((s) => s.is_vacant))
        || (getTotalCount() > quotaSpec.total ? subGroupOrder.find((wg) => slotsByGroup[wg].some((s) => s.is_vacant)) : null);
      if (!targetWg) break;
      const list = slotsByGroup[targetWg];
      // ให้ความสำคัญกับการย้ายแถวว่างที่มีหมายเหตุ "ปรับเปลี่ยนจาก" หรือแถวว่างลำดับท้ายสุดออกก่อน
      let trimIdx = -1;
      for (let i = list.length - 1; i >= 0; i--) {
        if (list[i].is_vacant && /ปรับเปลี่ยนจาก/.test(list[i].remark || '')) { trimIdx = i; break; }
      }
      if (trimIdx === -1) {
        for (let i = list.length - 1; i >= 0; i--) {
          if (list[i].is_vacant) { trimIdx = i; break; }
        }
      }
      if (trimIdx === -1) break;
      const trimmedVac = list.splice(trimIdx, 1)[0];
      dedupedVacantCount++;
      archiveExcessVacantSlot(
        trimmedVac,
        null,
        `อัตราว่างเกินกรอบมาตรฐานขนาด ${quotaSpec.size} (${quotaSpec.total} อัตรา) หรือถูกปรับเปลี่ยนตำแหน่ง (${trimmedVac.framework_position} ${trimmedVac.new_position_no || '-'}) — พักไว้ในกล่องทะเบียนเลขตำแหน่งเดิม`
      );
    }

    // Pass E (#064 + #091): เติมช่องว่างมาตรฐานให้ครบโครงสร้าง S=7, M=12, L=14 (หักลบจำนวนช่องที่แอดมินสั่งพัก/ลดกรอบ manual_parked_slot และรักษาช่องกรอบอนุมัติเพิ่มพิเศษ is_custom_slot = 1)
    const savedPlaceholderByWg = {
      'ผอ.รพ.สต.': [],
      'กลุ่มบริหารสาธารณสุข': [],
      'กลุ่มส่งเสริมป้องกันควบคุมโรค': [],
      'กลุ่มเวชปฏิบัติครอบครัว': []
    };
    const existingUsedMfIds = new Set(groupOrder.flatMap((g) => slotsByGroup[g].map((s) => Number(s.id || 0))).filter((id) => id > 0));
    const existingUsedPosKeys = new Set(groupOrder.flatMap((g) => slotsByGroup[g].map((s) => normalizePositionNoKey(s.new_position_no || s.old_position_no || ''))).filter(Boolean));
    const customExtraSlotsToAppend = [];

    for (const mr of mList) {
      const mWg = normalizeFrameworkWorkGroup(mr.work_group || '');
      if (isCustomManpowerSlotRow(mr)) {
        const mid = Number(mr.id || 0);
        const mPosKey = normalizePositionNoKey(mr.new_position_no || mr.old_position_no || '');
        const mc = cleanCid13(mr.assigned_cid || '');
        const alreadyIncluded = (mid > 0 && existingUsedMfIds.has(mid))
          || (mc.length === 13 && seenActiveCids.has(mc))
          || (mPosKey && existingUsedPosKeys.has(mPosKey));
        if (!alreadyIncluded && slotsByGroup[mWg]) {
          customExtraSlotsToAppend.push({
            id: mid,
            sml_seq: seq,
            hname,
            work_group: mWg,
            _sort_hint: Number(mr.slot_order || 999),
            old_position_no: formatPositionNumber(mr.old_position_no || ''),
            new_position_no: formatPositionNumber(mr.new_position_no || mr.old_position_no || ''),
            framework_position: normalizeSpaces(mr.framework_position || 'นักวิชาการสาธารณสุข'),
            framework_level: normalizeSpaces(mr.framework_level || 'ปก./ชก.'),
            assigned_cid: '',
            acting_note: normalizeSpaces(mr.acting_note || ''),
            remark: normalizeSpaces(mr.remark || '[กรอบอนุมัติเพิ่ม]'),
            is_custom_slot: 1,
            updated_at: mr.updated_at || '',
            is_vacant: true,
            d70_cid: '',
            d70_row: null,
            person_fullname: '',
            person_position: '',
            person_level: '',
            person_edu_degree: '',
            person_salary: 0,
            person_position_allowance: 0,
            person_allowance: 0,
            person_pts_allowance: 0,
            person_psr_allowance: 0,
            person_ch11_allowance: 0,
            person_total_income: 0,
            person_hname: '',
            person_work_group: mWg,
            person_position_no: formatPositionNumber(mr.new_position_no || mr.old_position_no || ''),
            person_employment_status: '',
            person_employment_status_date: '',
            person_employment_status_note: ''
          });
        }
        continue;
      }
      const mc = cleanCid13(mr.assigned_cid || '');
      const mPos = String(mr.new_position_no || mr.old_position_no || '').trim();
      if (mc.length === 13 || isValidOfficialPositionNo(mPos)) continue;
      if (/xx/i.test(mPos)) continue; // ข้ามเลขหลอกเก่า 55-1-06-xxxx-xxx
      if (savedPlaceholderByWg[mWg]) savedPlaceholderByWg[mWg].push(mr);
    }

    for (const wg of groupOrder) {
      const parkedReduce = Math.max(0, Number(manualParkedByGroup[wg] || 0));
      const targetWgQuota = Math.max(wg === 'ผอ.รพ.สต.' ? 1 : 0, quotaSpec.groups[wg] - parkedReduce);
      while (slotsByGroup[wg].length < targetWgQuota) {
        const savedTpl = (savedPlaceholderByWg[wg] && savedPlaceholderByWg[wg].length > 0)
          ? savedPlaceholderByWg[wg].shift()
          : null;
        const allSlotsNow = groupOrder.flatMap((g) => slotsByGroup[g]);
        const defTpl = pickDefaultVacantTemplateForGroup(wg, slotsByGroup[wg], allSlotsNow);
        const posTitle = normalizeSpaces((savedTpl && savedTpl.framework_position) || defTpl.pos);
        const posLvl = normalizeSpaces((savedTpl && savedTpl.framework_level) || defTpl.lvl);
        slotsByGroup[wg].push({
          id: savedTpl ? Number(savedTpl.id || 0) : 0,
          sml_seq: seq,
          hname,
          work_group: wg,
          _sort_hint: savedTpl ? Number(savedTpl.slot_order || 999) : 999,
          old_position_no: '',
          new_position_no: '',
          framework_position: posTitle,
          framework_level: posLvl,
          assigned_cid: '',
          acting_note: normalizeSpaces(savedTpl ? savedTpl.acting_note : ''),
          remark: normalizeSpaces((savedTpl && savedTpl.remark) || `อัตราว่างตามกรอบมาตรฐานขนาด ${quotaSpec.size} (${quotaSpec.total} อัตรา)`),
          is_custom_slot: 0,
          updated_at: savedTpl ? (savedTpl.updated_at || '') : '',
          is_vacant: true,
          is_quota_placeholder: true,
          d70_cid: '',
          d70_row: null,
          person_fullname: '',
          person_position: '',
          person_level: '',
          person_edu_degree: '',
          person_salary: 0,
          person_position_allowance: 0,
          person_allowance: 0,
          person_pts_allowance: 0,
          person_psr_allowance: 0,
          person_ch11_allowance: 0,
          person_total_income: 0,
          person_hname: '',
          person_work_group: wg,
          person_position_no: '',
          person_employment_status: '',
          person_employment_status_date: '',
          person_employment_status_note: ''
        });
        filledQuotaSlotsCount++;
      }
    }

    // แนบช่องกรอบอนุมัติเพิ่มพิเศษ (is_custom_slot = 1) เข้ากลุ่มงานของตนเองโดยไม่ถูกตัดทิ้ง (#091)
    for (const cs of customExtraSlotsToAppend) {
      if (slotsByGroup[cs.work_group]) slotsByGroup[cs.work_group].push(cs);
    }
  }

  const finalSlots = [];
  let ord = 1;
  for (const wg of groupOrder) {
    const grpList = slotsByGroup[wg];
    // กฎ Word-Order (#060): ยึดลำดับช่องตามแผนผังไฟล์ Word 2570 (slot_order ที่บันทึกไว้) เสมอ
    // ห้ามจับช่องคนครองแซงหน้าช่องอัตราว่างเมื่อมีลำดับ slot_order จากไฟล์ Word อยู่แล้ว
    grpList.sort((a, b) => {
      const aHasOrder = Number(a._sort_hint || 999) < 999;
      const bHasOrder = Number(b._sort_hint || 999) < 999;
      if (aHasOrder || bHasOrder) {
        if (a._sort_hint !== b._sort_hint) return a._sort_hint - b._sort_hint;
      }
      if (a.is_vacant !== b.is_vacant) return a.is_vacant ? 1 : -1;
      return String(a.new_position_no || '').localeCompare(String(b.new_position_no || ''));
    });
    for (const sl of grpList) {
      const cleanSlot = { ...sl, slot_order: ord++ };
      delete cleanSlot._sort_hint;
      finalSlots.push(cleanSlot);
    }
  }

  return {
    hname,
    smlSize: quotaSpec.size,
    expectedQuota: quotaSpec.total,
    slots: finalSlots,
    activePeople,
    realVacantRows,
    dummyVacantRows,
    archivedVacantSlots,
    excessVacCidsToDelete,
    dedupedVacantCount,
    filledQuotaSlotsCount
  };
}

function getDirectorRankInfo(row) {
  const wg = normalizeSpaces(row.work_group || row.group || '');
  const pos = normalizeSpaces(row.current_position || row.pos || '');
  const lvl = normalizeSpaces(row.current_level || row.level || '');
  const subPos = normalizeSpaces(row.sub_pos || '');
  const actingNote = normalizeSpaces(row.acting_note || '');
  const remark = normalizeSpaces(row.remark || '');
  const combined = `${wg} ${pos} ${lvl} ${subPos} ${actingNote} ${remark}`;

  const hasDirectorTitle =
    /ผู้อำนวยการโรงพยาบาลส่งเสริมสุขภาพตำบล|ผู้อำนวยการ\s*รพ\.?\s*สต\.?|ผอ\.?\s*รพ\.?\s*สต\.?/i.test(combined) ||
    wg === 'ผอ.รพ.สต.';
  const hasActingKeyword = Boolean(row.acting) || /รักษาการในตำแหน่ง|รักษาราชการแทน|รักษาการ/i.test(combined);
  const isActingDirector = hasActingKeyword && (/ผอ\.?|ผู้อำนวยการ/i.test(combined) || wg === 'ผอ.รพ.สต.');
  const isDirector = hasDirectorTitle || isActingDirector;
  if (!isDirector) return { isDirector: false, directorSubRank: 9 };

  const vacant = isVacantPersonnelRow(row);
  if (vacant) return { isDirector: true, directorSubRank: 2 };
  if (isActingDirector) return { isDirector: true, directorSubRank: 1 };
  return { isDirector: true, directorSubRank: 0 };
}

function getCanonicalWorkGroupOrder(rawWg) {
  const wg = normalizeSpaces(rawWg || '');
  if (!wg || wg === '-') return { order: 5, label: '' };
  if (wg.includes('ผอ') || wg.includes('ผู้อำนวยการ')) return { order: 0, label: 'ผอ.รพ.สต.' };
  if (wg.includes('บริหาร')) return { order: 1, label: 'กลุ่มบริหารสาธารณสุข' };
  if (wg.includes('ส่งเสริม') || wg.includes('ป้องกัน') || wg.includes('ควบคุมโรค')) return { order: 2, label: 'กลุ่มส่งเสริมป้องกันควบคุมโรค' };
  if (wg.includes('เวชปฏิบัติ')) return { order: 3, label: 'กลุ่มเวชปฏิบัติครอบครัว' };
  return { order: 4, label: wg };
}

function comparePositionNumbers(rawA, rawB) {
  const pa = extractPositionNoParts(rawA);
  const pb = extractPositionNoParts(rawB);
  if (pa.isEmpty && pb.isEmpty) return 0;
  if (pa.isEmpty) return 1;
  if (pb.isEmpty) return -1;

  if (pa.digits9 !== pb.digits9) {
    if (pa.digits9 && pb.digits9) {
      const cmp9 = pa.digits9.localeCompare(pb.digits9, 'en', { numeric: true });
      if (cmp9 !== 0) return cmp9;
    }
  }
  if (pa.runNum !== null && pb.runNum !== null && pa.runNum !== pb.runNum) {
    return pa.runNum - pb.runNum;
  }
  return pa.raw.localeCompare(pb.raw, 'th', { numeric: true });
}

function sortPersonnelForReport(records) {
  if (!Array.isArray(records)) return [];
  const decorated = records.map((rec, origIdx) => {
    const smlSeq = Number(rec.sml_seq || 0) > 0 ? Number(rec.sml_seq) : 999999;
    const hoscode = String(rec.hoscode || '').replace(/[^0-9]/g, '').trim();
    const hname = normalizeSpaces(rec.hname || '');
    const dirInfo = getDirectorRankInfo(rec);
    const wgInfo = getCanonicalWorkGroupOrder(rec.work_group || rec.group || '');
    const vacant = isVacantPersonnelRow(rec);
    const posNoVal = rec.position_no !== undefined ? rec.position_no : (rec.pos_no || rec.new_position_no || rec.old_position_no || '');
    const emptyPos = isEmptyPositionNoValue(posNoVal);
    // 3 กลุ่มย่อยต่อเนื่องกัน: 1=มีตัวตน+มีเลขตำแหน่ง, 2=คนมาใหม่รอเลขตำแหน่ง, 3=อัตราว่าง
    const subGroup = vacant ? 3 : (emptyPos ? 2 : 1);
    const fullname = normalizeSpaces(rec.fullname || rec.name || '');
    const posName = normalizeSpaces(rec.current_position || rec.pos || '');
    return {
      rec,
      origIdx,
      smlSeq,
      hoscode,
      hname,
      isDirector: dirInfo.isDirector,
      directorSubRank: dirInfo.directorSubRank,
      wgOrder: wgInfo.order,
      wgLabel: wgInfo.label,
      subGroup,
      posNoVal,
      fullname,
      posName
    };
  });

  decorated.sort((a, b) => {
    // 1. จัดกลุ่มตาม รพ.สต. (sml_seq -> hoscode -> ชื่อ รพ.สต.)
    if (a.smlSeq !== b.smlSeq) return a.smlSeq - b.smlSeq;
    if (a.hoscode && b.hoscode && a.hoscode !== b.hoscode) {
      const hc = a.hoscode.localeCompare(b.hoscode, 'en', { numeric: true });
      if (hc !== 0) return hc;
    }
    if (a.hname !== b.hname) {
      const hn = a.hname.localeCompare(b.hname, 'th');
      if (hn !== 0) return hn;
    }

    // 2. ลำดับที่ 1 เสมอ: ผอ.รพ.สต. (ตัวจริง -> ผู้รักษาการ -> อัตราว่าง ผอ.)
    if (a.isDirector !== b.isDirector) return a.isDirector ? -1 : 1;
    if (a.isDirector && b.isDirector) {
      if (a.directorSubRank !== b.directorSubRank) return a.directorSubRank - b.directorSubRank;
      const cmpDirPos = comparePositionNumbers(a.posNoVal, b.posNoVal);
      if (cmpDirPos !== 0) return cmpDirPos;
      return a.fullname.localeCompare(b.fullname, 'th');
    }

    // 3. ลำดับถัดมา: เรียงตามกลุ่มงาน
    if (a.wgOrder !== b.wgOrder) return a.wgOrder - b.wgOrder;
    if (a.wgLabel !== b.wgLabel) {
      const wgCmp = a.wgLabel.localeCompare(b.wgLabel, 'th');
      if (wgCmp !== 0) return wgCmp;
    }

    // 4. แบ่งเป็น 3 กลุ่มย่อยต่อเนื่องกัน: (1) มีตัวตน+มีเลขตำแหน่ง -> (2) คนมาใหม่รอเลขตำแหน่ง -> (3) อัตราว่าง
    if (a.subGroup !== b.subGroup) return a.subGroup - b.subGroup;

    // 5. การเรียงภายในแต่ละกลุ่มย่อย
    if (a.subGroup === 1 || a.subGroup === 3) {
      const pCmp = comparePositionNumbers(a.posNoVal, b.posNoVal);
      if (pCmp !== 0) return pCmp;
    }
    if (a.posName !== b.posName) {
      const pnCmp = a.posName.localeCompare(b.posName, 'th');
      if (pnCmp !== 0) return pnCmp;
    }
    if (a.fullname !== b.fullname) {
      const fnCmp = a.fullname.localeCompare(b.fullname, 'th');
      if (fnCmp !== 0) return fnCmp;
    }
    return a.origIdx - b.origIdx;
  });

  return decorated.map((d) => d.rec);
}

async function generateUniqueVacantCid(db) {
  const baseTs = String(Date.now()).slice(-8);
  for (let attempt = 0; attempt < 20; attempt++) {
    const rnd = String(Math.floor(Math.random() * 100)).padStart(2, '0');
    const candidate = `VAC${baseTs}${rnd}`;
    const q = await db.query(`SELECT 1 FROM personnel_data70 WHERE cid = ${sqlEsc(candidate)} LIMIT 1;`);
    if (!q.rows || q.rows.length === 0) return candidate;
  }
  return `VAC${String(Date.now()).slice(-10)}`;
}

async function findVacantPositionsInHospital(db, smlSeq, hname, positionName, personnelType = '') {
  const seq = Number(smlSeq || 0) || 0;
  const normHname = normalizeSpaces(hname || '');
  if (seq <= 0 && !normHname) return [];

  const rule = getPositionPrefixRule(positionName, personnelType);
  const hospCond = (seq > 0 && normHname)
    ? `(sml_seq = ${seq} OR TRIM(hname) COLLATE utf8_general_ci = ${sqlEsc(normHname)} COLLATE utf8_general_ci)`
    : (seq > 0 ? `sml_seq = ${seq}` : `TRIM(hname) COLLATE utf8_general_ci = ${sqlEsc(normHname)} COLLATE utf8_general_ci`);

  const q = await db.query(`
    SELECT cid, seq_no, sml_seq, sml_size, hname, fullname, current_position, current_level,
           work_group, position_no, personnel_type,
           COALESCE(position_history, '') AS position_history,
           COALESCE(employment_status, '') AS employment_status,
           COALESCE(employment_status_date, '') AS employment_status_date,
           COALESCE(employment_status_note, '') AS employment_status_note
    FROM personnel_data70
    WHERE ${hospCond}
      AND TRIM(COALESCE(position_no, '')) <> ''
      AND TRIM(COALESCE(position_no, '')) <> '-'
      AND TRIM(COALESCE(position_no, '')) <> 'รอเลขตำแหน่ง'
      AND (
        UPPER(TRIM(cid)) LIKE 'VAC%'
        OR TRIM(COALESCE(fullname, '')) = ''
        OR TRIM(COALESCE(fullname, '')) IN ('ว่าง', 'อัตราว่าง', 'ตำแหน่งว่าง')
        OR TRIM(COALESCE(fullname, '')) LIKE 'อัตราว่าง%'
        OR TRIM(COALESCE(fullname, '')) LIKE 'ตำแหน่งว่าง%'
        OR TRIM(COALESCE(employment_status, '')) IN ('เสียชีวิต', 'ย้ายไปต่างจังหวัด', 'เกษียณอายุ', 'ย้ายไปหน่วยงานอื่น')
      )
    ORDER BY position_no ASC, seq_no ASC;
  `);

  const rows = q.rows || [];
  if (!rule) return [];

  return rows.filter((r) => {
    const parts = extractPositionNoParts(r.position_no);
    if (parts.isEmpty) return false;
    // ตรวจสอบรหัส 9 หลักแรก (หรือ 0101 สำหรับลูกจ้างประจำ) ให้ตรงกัน
    if (parts.digits9 && rule.digits9 && parts.digits9 === rule.digits9) return true;
    // กรณีเลขตำแหน่งแบบเก่าที่ยังไม่มี 9 หลัก แต่ชื่อตำแหน่งตรงกัน
    const rowRule = getPositionPrefixRule(r.current_position, r.personnel_type);
    if (rowRule && rowRule.digits9 === rule.digits9 && !parts.digits9.startsWith('55106')) return true;
    return false;
  });
}

async function buildMaxRunningMapByDigits9(db) {
  const maxMap = new Map();
  const recordPosNo = (rawPosNo) => {
    const std = formatPositionNumber(rawPosNo || '');
    const p = extractPositionNoParts(std);
    if (!p.isEmpty && p.digits9 && p.runNum !== null && p.runNum >= 0 && p.runNum < 1000) {
      const prev = maxMap.get(p.digits9) || 0;
      if (p.runNum > prev) maxMap.set(p.digits9, p.runNum);
    }
  };

  // นับรวมทุก รพ.สต. ทั้งผู้มีตัวตนและสถานะ "อัตราว่าง" ใน personnel_data70
  const qD70 = await db.query(`
    SELECT position_no
    FROM personnel_data70
    WHERE TRIM(COALESCE(position_no, '')) <> ''
      AND TRIM(COALESCE(position_no, '')) <> '-'
      AND TRIM(COALESCE(position_no, '')) <> 'รอเลขตำแหน่ง';
  `);
  for (const r of (qD70.rows || [])) {
    recordPosNo(r.position_no);
  }

  // ตรวจสอบร่วมกับ manpower_framework เพื่อป้องกันเลขรันชนกันทั้งฐานข้อมูล
  try {
    await ensureManpowerFrameworkTable(db);
    const qMf = await db.query(`
      SELECT old_position_no, new_position_no
      FROM manpower_framework
      WHERE TRIM(COALESCE(old_position_no, '')) <> '' OR TRIM(COALESCE(new_position_no, '')) <> '';
    `);
    for (const r of (qMf.rows || [])) {
      recordPosNo(r.old_position_no);
      recordPosNo(r.new_position_no);
    }
  } catch (_) {}

  return maxMap;
}

async function computeNextPositionNoForRule(db, rule) {
  if (!rule) return { maxRun: 0, nextRun: 1, nextPositionNo: '' };
  const maxMap = await buildMaxRunningMapByDigits9(db);
  const maxRun = maxMap.get(rule.digits9) || 0;
  const minStart = Number(rule.minStart || 1);
  const nextRun = Math.max(maxRun + 1, minStart);
  return {
    maxRun,
    nextRun,
    nextPositionNo: formatStandardPositionNo(rule, nextRun)
  };
}

const DATA70_ALLOWED_FIRST_POSITIONS = [
  'เจ้าพนักงานการเงินและบัญชี',
  'เจ้าพนักงานทันตสาธารณสุข',
  'เจ้าพนักงานธุรการ',
  'เจ้าพนักงานเภสัชกรรม',
  'เจ้าพนักงานสาธารณสุขชุมชน',
  'เจ้าพนักงานสาธารณสุข',
  'นักกายภาพบำบัด',
  'นักวิชาการสาธารณสุข',
  'นักสาธารณสุข',
  'พยาบาลวิชาชีพ',
  'แพทย์แผนไทย',
  'เภสัชกร',
  'แพทย์',
  'ทันตแพทย์',
  'พยาบาลเทคนิค',
  'ลูกจ้างประจำ'
];
const DATA70_ALLOWED_FIRST_POS_SET = new Set(DATA70_ALLOWED_FIRST_POSITIONS);

const DATA70_ALLOWED_FIRST_LEVELS = [
  'ปฏิบัติการ',
  'ปฏิบัติงาน',
  'ชำนาญการ',
  'ชำนาญงาน',
  '2',
  '3',
  '4',
  'ไม่มี'
];
const DATA70_ALLOWED_FIRST_LVL_SET = new Set(DATA70_ALLOWED_FIRST_LEVELS);

function sanitizeData70FirstPosition(rawPos) {
  const pos = normalizeSpaces(rawPos || '');
  if (!pos) return '';
  return DATA70_ALLOWED_FIRST_POS_SET.has(pos) ? pos : '';
}

function sanitizeData70FirstLevel(rawLevel) {
  const lvl = normalizeSpaces(rawLevel || '').replace(/ปฎิบัติ/g, 'ปฏิบัติ');
  if (!lvl) return '';
  return DATA70_ALLOWED_FIRST_LVL_SET.has(lvl) ? lvl : '';
}

const DATA70_ALLOWED_TRANSFER_TYPES = [
  'พรบ.กระจายอำนาจฯ ฉบับที่ 2',
  'ระเบียบ ก.พ.',
  'สอบคัดเลือก'
];
const DATA70_ALLOWED_TRANSFER_TYPE_SET = new Set(DATA70_ALLOWED_TRANSFER_TYPES);

function sanitizeData70TransferType(rawVal) {
  const s = normalizeSpaces(rawVal || '');
  if (!s || s === '-' || s === 'ไม่มี') return '';
  if (DATA70_ALLOWED_TRANSFER_TYPE_SET.has(s)) return s;
  if (/กระจายอำนาจ|พรบ\.?\s*กระจาย|พ\.?ร\.?บ\.?\s*กระจาย|ภารกิจ/i.test(s)) return 'พรบ.กระจายอำนาจฯ ฉบับที่ 2';
  if (/ระเบียบ\s*ก\.?พ\.?|ก\.?พ\.?/i.test(s)) return 'ระเบียบ ก.พ.';
  if (/สอบคัดเลือก|สอบบรรจุ|สอบแข่งขัน|คัดเลือก|สรรหา/i.test(s)) return 'สอบคัดเลือก';
  return '';
}

const DATA70_ALLOWED_CHANGE_POSITIONS_1_7 = [
  'เจ้าพนักงานการเงินและบัญชี',
  'เจ้าพนักงานทันตสาธารณสุข',
  'เจ้าพนักงานธุรการ',
  'เจ้าพนักงานเภสัชกรรม',
  'เจ้าพนักงานสาธารณสุขชุมชน',
  'เจ้าพนักงานสาธารณสุข',
  'เจ้าหน้าที่บริหารงานสาธารณสุข',
  'นักกายภาพบำบัด',
  'นักวิชาการสาธารณสุข',
  'นักสาธารณสุข',
  'พยาบาลวิชาชีพ',
  'แพทย์แผนไทย',
  'เภสัชกร',
  'แพทย์',
  'ทันตแพทย์',
  'พยาบาลเทคนิค',
  'ลูกจ้างประจำ'
];
const DATA70_ALLOWED_CHANGE_POS_1_7_SET = new Set(DATA70_ALLOWED_CHANGE_POSITIONS_1_7);

const DATA70_ALLOWED_CHANGE_LEVELS_1_7 = [
  'ปฏิบัติการ',
  'ปฏิบัติงาน',
  'ชำนาญการ',
  'ชำนาญงาน',
  'ชำนาญการพิเศษ',
  'อาวุโส',
  'เชี่ยวชาญ',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  'ไม่มี'
];
const DATA70_ALLOWED_CHANGE_LVL_1_7_SET = new Set(DATA70_ALLOWED_CHANGE_LEVELS_1_7);

function sanitizeData70ChangePos1To7(rawPos) {
  const pos = normalizeSpaces(rawPos || '');
  if (!pos) return '';
  return DATA70_ALLOWED_CHANGE_POS_1_7_SET.has(pos) ? pos : '';
}

function sanitizeData70ChangeLevel1To7(rawLevel) {
  const lvl = normalizeSpaces(rawLevel || '').replace(/ปฎิบัติ/g, 'ปฏิบัติ');
  if (!lvl) return '';
  return DATA70_ALLOWED_CHANGE_LVL_1_7_SET.has(lvl) ? lvl : '';
}

const DATA70_ALLOWED_CHANGE_POSITIONS_8_14 = [
  'เจ้าพนักงานการเงินและบัญชี',
  'เจ้าพนักงานทันตสาธารณสุข',
  'เจ้าพนักงานธุรการ',
  'เจ้าพนักงานเภสัชกรรม',
  'เจ้าพนักงานสาธารณสุข',
  'นักกายภาพบำบัด',
  'นักวิชาการสาธารณสุข',
  'นักสาธารณสุข',
  'พยาบาลวิชาชีพ',
  'แพทย์แผนไทย',
  'เภสัชกร',
  'แพทย์',
  'ทันตแพทย์',
  'พยาบาลเทคนิค',
  'ลูกจ้างประจำ'
];
const DATA70_ALLOWED_CHANGE_POS_8_14_SET = new Set(DATA70_ALLOWED_CHANGE_POSITIONS_8_14);

const DATA70_ALLOWED_CHANGE_LEVELS_8_14 = [
  'ปฏิบัติการ',
  'ปฏิบัติงาน',
  'ชำนาญการ',
  'ชำนาญงาน',
  'ชำนาญการพิเศษ',
  'อาวุโส',
  'เชี่ยวชาญ',
  'ไม่มี'
];
const DATA70_ALLOWED_CHANGE_LVL_8_14_SET = new Set(DATA70_ALLOWED_CHANGE_LEVELS_8_14);

function sanitizeData70ChangePos8To14(rawPos) {
  const pos = normalizeSpaces(rawPos || '');
  if (!pos) return '';
  return DATA70_ALLOWED_CHANGE_POS_8_14_SET.has(pos) ? pos : '';
}

function sanitizeData70ChangeLevel8To14(rawLevel) {
  const lvl = normalizeSpaces(rawLevel || '').replace(/ปฎิบัติ/g, 'ปฏิบัติ');
  if (!lvl) return '';
  return DATA70_ALLOWED_CHANGE_LVL_8_14_SET.has(lvl) ? lvl : '';
}

const DATA70_ALLOWED_EDU_MAJORS = [
  'ทันตแพทยศาสตรบัณฑิต (ท.บ.)',
  'เทคโนโลยีบัณฑิต (เทคโนโลยีสารสนเทศธรกิจ) (ทล.บ.)',
  'บัญชีบัณฑิต (บช.บ.)',
  'บริหารธุรกิจบัณฑิต (บธ.บ.)',
  'ประกาศนียบัตรพนักงานอนามัย',
  'ประกาศนียบัตรวิชาพยาบาลศาสตร์และผดุงครรภ์ชั้นสูง (ป.พ.ส.)',
  'ประกาศนียบัตรวิชาพยาบาลศาสตร์ (ป.พย.)',
  'ประกาศนียบัตรทันตาภิบาล',
  'ประกาศนียบัตรครูเทคนิคขั้นสูง (ปท.ส.)',
  'พยาบาลศาสตรบัณฑิต (พย.บ.)',
  'พยาบาลศาสตรมหาบัณฑิต',
  'แพทยศาสตรบัณฑิต (พ.บ.)',
  'แพทย์แผนไทยประยุกต์บัณฑิต',
  'การแพทย์แผนไทยบัณฑิต',
  'เภสัชศาสตรบัณฑิต (ภ.บ.)',
  'รัฐประศาสนศาสตรบัณฑิต (รป.บ.)',
  'รัฐศาสตรบัณฑิต (ร.บ.)',
  'วิทยาศาสตรบัณฑิต (วท.บ.)',
  'วิทยาศาสตรบัณฑิต (พยาบาลสาธารณสุข)',
  'วิทยาศาสตรบัณฑิต (พยาบาลและผดุงครรภ์)',
  'วิทยาศาสตรบัณฑิต (การสาธารณสุข)',
  'วิทยาศาสตรมหาบัณฑิต',
  'สัตวแพทยศาสตรบัณฑิต (สพ.บ.)',
  'สาธารณสุขศาสตรบัณฑิต (ส.บ.)',
  'สาธารณสุขศาสตรมหาบัณฑิต',
  'การศึกษาบัณฑิต (กศ.บ.)',
  'ครุศาสตรบัณฑิต (ค.บ.)',
  'ครุศาสตรบัณฑิต (พยาบาลศึกษา)',
  'นิติศาสตรบัณฑิต (น.บ.)',
  'ศิลปศาสตรบัณฑิต (ศศ.บ.)',
  'ศิลปศาสตรบัณฑิต (พยาบาล)',
  'ศิลปศาสตรบัณฑิต (รัฐศาสตร์)',
  'ศึกษาศาสตรบัณฑิต (ศษ.บ.)',
  'เศรษฐศาสตรบัณฑิต (ศ.บ.)',
  'สังคมสงเคราะห์ศาสตรบัณฑิต (สส.บ.)',
  'วุฒิอื่น นอกเหนือจากนี้'
];
const DATA70_ALLOWED_EDU_MAJOR_SET = new Set(DATA70_ALLOWED_EDU_MAJORS);

function sanitizeData70EduMajor(rawMajor) {
  const maj = normalizeSpaces(rawMajor || '').replace(/ศาตรมหาบัณฑิต/g, 'ศาสตรมหาบัณฑิต');
  if (!maj) return '';
  return DATA70_ALLOWED_EDU_MAJOR_SET.has(maj) ? maj : '';
}

function sanitizeData70CurrentLevel(rawLevel) {
  const lvl = normalizeSpaces(rawLevel || '').replace(/ปฎิบัติ/g, 'ปฏิบัติ');
  if (!lvl) return '';
  return DATA70_ALLOWED_CURRENT_LVL_SET.has(lvl) ? lvl : '';
}

function sanitizeData70CurrentPosition(rawPos, rawLevel, rawPersonnelType, rawWagePayType) {
  let pos = normalizeSpaces(rawPos || '').replace(/พนักงานบริบาลท้องถิ่น/g, 'พนักงานบริบารท้องถิ่น');
  const ptype = normalizePersonnelType(rawPersonnelType, pos);
  let lvl = sanitizeData70CurrentLevel(rawLevel || '');

  if (ptype === 'ลูกจ้างประจำ' || pos === 'ลูกจ้างประจำ') {
    return { pos: 'ลูกจ้างประจำ', level: 'ลูกจ้างประจำ' };
  }
  if (ptype === 'พนักงานกระทรวงสาธารณสุข(พ.ก.ส)') {
    const cleanTempPos = DATA70_TEMP_MAINT_POS_SET.has(pos) ? pos : '';
    return { pos: cleanTempPos, level: 'พนักงานกระทรวงสาธารณสุข (สัญญา 4 ปี)' };
  }
  if (ptype === 'ลูกจ้างชั่วคราวเงินบำรุง(รายวัน/รายคาบ/รายเดือน)') {
    const cleanTempPos = DATA70_TEMP_MAINT_POS_SET.has(pos) ? pos : '';
    const wType = normalizeWagePayType(rawWagePayType, ptype) || 'รายเดือน';
    return { pos: cleanTempPos, level: `ลูกจ้างชั่วคราวเงินบำรุง (${wType})` };
  }

  if (!pos) return { pos: '', level: lvl };
  if (DATA70_ALLOWED_CURRENT_POS_SET.has(pos)) {
    return { pos, level: lvl };
  }
  const lvlPatterns = [
    'ชำนาญการพิเศษ', 'ชำนาญการ', 'ปฏิบัติการ', 'ปฎิบัติการ',
    'เชี่ยวชาญ', 'ทักษะพิเศษ', 'อาวุโส', 'ชำนาญงาน', 'ปฏิบัติงาน', 'ปฎิบัติงาน'
  ];
  for (const lp of lvlPatterns) {
    if (pos.endsWith(lp)) {
      const base = pos.slice(0, pos.length - lp.length).trim();
      if (DATA70_ALLOWED_CURRENT_POS_SET.has(base)) {
        const cleanLvl = sanitizeData70CurrentLevel(lp);
        return { pos: base, level: lvl || cleanLvl };
      }
    }
  }
  // ไม่อยู่ใน 15 ตำแหน่งที่อนุญาต -> ปรับเป็นค่าว่างเพื่อให้สมาชิกเข้ามาแก้ไข
  return { pos: '', level: lvl };
}

async function ensureData70NullableSchema(db, force = false) {
  if (_ensuredTablesCache.data70Nullable && !force) return { migrated: false };
  try {
    const qChk = await db.query("SHOW COLUMNS FROM personnel_data70 LIKE 'allowance';");
    const col = qChk.rows && qChk.rows[0] ? qChk.rows[0] : null;
    if (!force && col && String(col.Null || '').toUpperCase() === 'YES' && col.Default === null) {
      _ensuredTablesCache.data70Nullable = true;
      return { migrated: false };
    }
  } catch (_) {}

  const changeModClauses = [];
  for (let i = 1; i <= 14; i++) {
    changeModClauses.push(
      `MODIFY COLUMN change_date_${i} VARCHAR(40) NULL DEFAULT NULL`,
      `MODIFY COLUMN change_pos_${i} VARCHAR(150) NULL DEFAULT NULL`,
      `MODIFY COLUMN change_level_${i} VARCHAR(100) NULL DEFAULT NULL`
    );
  }
  await db.query(`
    ALTER TABLE personnel_data70
      MODIFY COLUMN position_no VARCHAR(100) NULL DEFAULT NULL,
      MODIFY COLUMN allowance DECIMAL(12,2) NULL DEFAULT NULL,
      MODIFY COLUMN position_allowance DECIMAL(12,2) NULL DEFAULT NULL,
      MODIFY COLUMN psr_allowance DECIMAL(12,2) NULL DEFAULT NULL,
      MODIFY COLUMN house_rent DECIMAL(12,2) NULL DEFAULT NULL,
      MODIFY COLUMN child_tuition DECIMAL(12,2) NULL DEFAULT NULL,
      MODIFY COLUMN gpf_member VARCHAR(50) NULL DEFAULT NULL,
      MODIFY COLUMN gpf_amount DECIMAL(12,2) NULL DEFAULT NULL,
      MODIFY COLUMN first_level VARCHAR(100) NULL DEFAULT NULL,
      MODIFY COLUMN transfer_type VARCHAR(100) NULL DEFAULT NULL,
      MODIFY COLUMN child1_school_type VARCHAR(100) NULL DEFAULT NULL,
      MODIFY COLUMN child1_grade VARCHAR(100) NULL DEFAULT NULL,
      MODIFY COLUMN child1_tuition DECIMAL(12,2) NULL DEFAULT NULL,
      MODIFY COLUMN child2_school_type VARCHAR(100) NULL DEFAULT NULL,
      MODIFY COLUMN child2_grade VARCHAR(100) NULL DEFAULT NULL,
      MODIFY COLUMN child2_tuition DECIMAL(12,2) NULL DEFAULT NULL,
      MODIFY COLUMN child3_school_type VARCHAR(100) NULL DEFAULT NULL,
      MODIFY COLUMN child3_grade VARCHAR(100) NULL DEFAULT NULL,
      MODIFY COLUMN child3_tuition DECIMAL(12,2) NULL DEFAULT NULL,
      ${changeModClauses.join(',\n      ')};
  `);
  try {
    await ensureTempMaintenanceTable(db);
    await db.query(`
      ALTER TABLE temp_maintenance_personnel
        MODIFY COLUMN position_no VARCHAR(100) NULL DEFAULT NULL,
        MODIFY COLUMN allowance DECIMAL(12,2) NULL DEFAULT NULL;
    `);
  } catch (_) {}
  _ensuredTablesCache.data70Nullable = true;
  return { migrated: true };
}

// สร้าง Index บนคอลัมน์ค้นหา/กรองหลักของ personnel_data70 ครั้งเดียวต่อ Isolate (#082)
async function ensureData70Indexes(db) {
  if (_ensuredTablesCache.data70Indexes) return;
  try {
    const qIdx = await db.query("SHOW INDEX FROM personnel_data70;");
    const existingIdx = new Set((qIdx.rows || []).map((r) => String(r.Key_name || '').toLowerCase()));
    const needed = [
      { name: 'idx_d70_sml_seq', sql: 'CREATE INDEX idx_d70_sml_seq ON personnel_data70 (sml_seq, seq_no);' },
      { name: 'idx_d70_ptype', sql: 'CREATE INDEX idx_d70_ptype ON personnel_data70 (personnel_type);' },
      { name: 'idx_d70_work_group', sql: 'CREATE INDEX idx_d70_work_group ON personnel_data70 (work_group);' },
      { name: 'idx_d70_pos_no', sql: 'CREATE INDEX idx_d70_pos_no ON personnel_data70 (position_no);' }
    ];
    for (const idx of needed) {
      if (!existingIdx.has(idx.name)) {
        try { await db.query(idx.sql); } catch (_) {}
      }
    }
    _ensuredTablesCache.data70Indexes = true;
  } catch (_) {}
}

async function ensureData70Table(db) {
  if (_ensuredTablesCache.data70) return;

  // Fast-Path 1: ตรวจสอบคอลัมน์ล่าสุด (resign_date) เพียง 1 query — หากครบแล้วข้าม Migration/CREATE INDEX ทันที (#083, #088, #098)
  try {
    const qFastLatest = await db.query("SHOW COLUMNS FROM personnel_data70 LIKE 'resign_date';");
    if (qFastLatest.rows && qFastLatest.rows.length > 0) {
      await ensureData70NullableSchema(db, false);
      await ensureTempMaintenanceTable(db);
      _ensuredTablesCache.data70 = true;
      return;
    }
  } catch (_) {}

  // Fast-Path 1b: หากมี transfer_type หรือ position_history แล้ว เติมเฉพาะคอลัมน์ใหม่ (transfer_type, contract_status, contract_end_reason, resign_date)
  try {
    const qFastPosHist = await db.query("SHOW COLUMNS FROM personnel_data70 LIKE 'position_history';");
    if (qFastPosHist.rows && qFastPosHist.rows.length > 0) {
      const qCols = await db.query("SHOW COLUMNS FROM personnel_data70;");
      const colNames = new Set((qCols.rows || []).map((r) => String(r.Field || '').toLowerCase()));
      if (!colNames.has('transfer_type')) {
        try { await db.query("ALTER TABLE personnel_data70 ADD COLUMN transfer_type VARCHAR(100) NULL DEFAULT NULL AFTER first_level;"); } catch (_) {}
      }
      if (!colNames.has('contract_status')) {
        try { await db.query("ALTER TABLE personnel_data70 ADD COLUMN contract_status VARCHAR(60) DEFAULT 'ยังอยู่ในสัญญา (ปกติ)' AFTER contract_end_date;"); } catch (_) {}
      }
      if (!colNames.has('contract_end_reason')) {
        try { await db.query("ALTER TABLE personnel_data70 ADD COLUMN contract_end_reason VARCHAR(255) DEFAULT '' AFTER contract_status;"); } catch (_) {}
      }
      if (!colNames.has('resign_date')) {
        try { await db.query("ALTER TABLE personnel_data70 ADD COLUMN resign_date VARCHAR(40) DEFAULT '' AFTER contract_end_reason;"); } catch (_) {}
      }
      await ensureTempMaintenanceTable(db);
      try {
        const qTmpCols = await db.query("SHOW COLUMNS FROM temp_maintenance_personnel;");
        const tmpColNames = new Set((qTmpCols.rows || []).map((r) => String(r.Field || '').toLowerCase()));
        if (!tmpColNames.has('contract_status')) await db.query("ALTER TABLE temp_maintenance_personnel ADD COLUMN contract_status VARCHAR(60) DEFAULT 'ยังอยู่ในสัญญา (ปกติ)' AFTER contract_end_date;");
        if (!tmpColNames.has('contract_end_reason')) await db.query("ALTER TABLE temp_maintenance_personnel ADD COLUMN contract_end_reason VARCHAR(255) DEFAULT '' AFTER contract_status;");
        if (!tmpColNames.has('resign_date')) await db.query("ALTER TABLE temp_maintenance_personnel ADD COLUMN resign_date VARCHAR(40) DEFAULT '' AFTER contract_end_reason;");
      } catch (_) {}
      await ensureData70NullableSchema(db, false);
      _ensuredTablesCache.data70 = true;
      return;
    }
  } catch (_) {}

  // Fast-Path 2: หากมี contract_end_date แล้ว เติมเฉพาะคอลัมน์ใหม่ (facility_size, position_history, transfer_type) อย่างรวดเร็วไม่ให้ Timeout
  try {
    const qFastPrev = await db.query("SHOW COLUMNS FROM personnel_data70 LIKE 'contract_end_date';");
    if (qFastPrev.rows && qFastPrev.rows.length > 0) {
      const qCols = await db.query("SHOW COLUMNS FROM personnel_data70;");
      const colNames = new Set((qCols.rows || []).map((r) => String(r.Field || '').toLowerCase()));
      if (!colNames.has('facility_size')) {
        await db.query("ALTER TABLE personnel_data70 ADD COLUMN facility_size VARCHAR(10) DEFAULT '' AFTER sml_size;");
      }
      if (!colNames.has('position_history')) {
        await db.query("ALTER TABLE personnel_data70 ADD COLUMN position_history TEXT AFTER position_no;");
      }
      if (!colNames.has('transfer_type')) {
        await db.query("ALTER TABLE personnel_data70 ADD COLUMN transfer_type VARCHAR(100) NULL DEFAULT NULL AFTER first_level;");
      }
      try {
        await db.query("UPDATE personnel_data70 SET facility_size = UPPER(TRIM(sml_size)) WHERE TRIM(COALESCE(facility_size, '')) = '' AND TRIM(COALESCE(sml_size, '')) <> '';");
      } catch (_) {}
      await ensureData70NullableSchema(db, false);
      await ensureTempMaintenanceTable(db);
      _ensuredTablesCache.data70 = true;
      return;
    }
  } catch (_) {}

  await db.query(`
    CREATE TABLE IF NOT EXISTS personnel_data70 (
      seq_no INT DEFAULT 0,
      sml_seq INT DEFAULT 0,
      hname VARCHAR(255) DEFAULT '',
      sml_size VARCHAR(10) DEFAULT '',
      cid VARCHAR(13) NOT NULL,
      bank_account VARCHAR(50) DEFAULT '',
      fullname VARCHAR(255) DEFAULT '',
      birth_date VARCHAR(40) DEFAULT '',
      transfer_date VARCHAR(40) DEFAULT '',
      current_position VARCHAR(150) DEFAULT '',
      current_level VARCHAR(100) DEFAULT '',
      work_group VARCHAR(100) DEFAULT '',
      position_no VARCHAR(100) NULL DEFAULT NULL,
      edu_degree VARCHAR(150) DEFAULT '',
      edu_major VARCHAR(255) DEFAULT '',
      salary DECIMAL(12,2) DEFAULT 0,
      allowance DECIMAL(12,2) NULL DEFAULT NULL,
      position_allowance DECIMAL(12,2) NULL DEFAULT NULL,
      pts_allowance DECIMAL(12,2) DEFAULT 0,
      psr_allowance DECIMAL(12,2) NULL DEFAULT NULL,
      house_rent DECIMAL(12,2) NULL DEFAULT NULL,
      child_tuition DECIMAL(12,2) NULL DEFAULT NULL,
      gpf_member VARCHAR(50) NULL DEFAULT NULL,
      gpf_amount DECIMAL(12,2) NULL DEFAULT NULL,
      ch11_allowance DECIMAL(12,2) DEFAULT 0,
      total_income DECIMAL(12,2) DEFAULT 0,
      coop_member VARCHAR(255) DEFAULT 'ไม่ได้เป็นสมาชิกสหกรณ์',
      first_appoint_date VARCHAR(40) DEFAULT '',
      first_position VARCHAR(150) DEFAULT '',
      first_level VARCHAR(100) NULL DEFAULT NULL,
      transfer_type VARCHAR(100) NULL DEFAULT NULL,
      ${DATA70_CHANGE_COLS_DDL},
      phone VARCHAR(50) DEFAULT '',
      email VARCHAR(150) DEFAULT '',
      child1_school_type VARCHAR(100) NULL DEFAULT NULL,
      child1_grade VARCHAR(100) NULL DEFAULT NULL,
      child1_tuition DECIMAL(12,2) NULL DEFAULT NULL,
      child2_school_type VARCHAR(100) NULL DEFAULT NULL,
      child2_grade VARCHAR(100) NULL DEFAULT NULL,
      child2_tuition DECIMAL(12,2) NULL DEFAULT NULL,
      child3_school_type VARCHAR(100) NULL DEFAULT NULL,
      child3_grade VARCHAR(100) NULL DEFAULT NULL,
      child3_tuition DECIMAL(12,2) NULL DEFAULT NULL,
      employment_status VARCHAR(80) DEFAULT '',
      employment_status_date VARCHAR(40) DEFAULT '',
      employment_status_note VARCHAR(255) DEFAULT '',
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (cid)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_general_ci;
  `);

  // Auto-Migration: เพิ่มคอลัมน์ work_group, ค่าเล่าเรียนบุตรคนที่ 1-3 และสถานะการดำรงตำแหน่ง (employment_status*) หากตารางเดิมยังไม่มี
  const qAllCols = await db.query("SHOW COLUMNS FROM personnel_data70;");
  const existingCols = new Set((qAllCols.rows || []).map(r => String(r.Field || '').toLowerCase()));
  if (!existingCols.has('work_group')) {
    await db.query("ALTER TABLE personnel_data70 ADD COLUMN work_group VARCHAR(100) DEFAULT '' AFTER current_level;");
    existingCols.add('work_group');
  }
  const childMigrationCols = [
    { name: 'child1_school_type', ddl: "VARCHAR(100) DEFAULT ''", after: 'email' },
    { name: 'child1_grade', ddl: "VARCHAR(100) DEFAULT ''", after: 'child1_school_type' },
    { name: 'child1_tuition', ddl: 'DECIMAL(12,2) DEFAULT 0', after: 'child1_grade' },
    { name: 'child2_school_type', ddl: "VARCHAR(100) DEFAULT ''", after: 'child1_tuition' },
    { name: 'child2_grade', ddl: "VARCHAR(100) DEFAULT ''", after: 'child2_school_type' },
    { name: 'child2_tuition', ddl: 'DECIMAL(12,2) DEFAULT 0', after: 'child2_grade' },
    { name: 'child3_school_type', ddl: "VARCHAR(100) DEFAULT ''", after: 'child2_tuition' },
    { name: 'child3_grade', ddl: "VARCHAR(100) DEFAULT ''", after: 'child3_school_type' },
    { name: 'child3_tuition', ddl: 'DECIMAL(12,2) DEFAULT 0', after: 'child3_grade' },
    { name: 'employment_status', ddl: "VARCHAR(80) DEFAULT ''", after: 'child3_tuition' },
    { name: 'employment_status_date', ddl: "VARCHAR(40) DEFAULT ''", after: 'employment_status' },
    { name: 'employment_status_note', ddl: "VARCHAR(255) DEFAULT ''", after: 'employment_status_date' },
    { name: 'personnel_type', ddl: "VARCHAR(100) DEFAULT 'ข้าราชการ'", after: 'fullname' },
    { name: 'contract_type', ddl: "VARCHAR(80) DEFAULT ''", after: 'personnel_type' },
    { name: 'wage_pay_type', ddl: "VARCHAR(40) DEFAULT ''", after: 'contract_type' },
    { name: 'contract_start_date', ddl: "VARCHAR(40) DEFAULT ''", after: 'wage_pay_type' },
    { name: 'contract_end_date', ddl: "VARCHAR(40) DEFAULT ''", after: 'contract_start_date' },
    { name: 'transfer_type', ddl: 'VARCHAR(100) NULL DEFAULT NULL', after: 'first_level' }
  ];
  for (const col of childMigrationCols) {
    if (!existingCols.has(col.name)) {
      await db.query(`ALTER TABLE personnel_data70 ADD COLUMN ${col.name} ${col.ddl} AFTER ${col.after};`);
      existingCols.add(col.name);
    }
  }
  await db.query("UPDATE personnel_data70 SET personnel_type = 'ลูกจ้างประจำ' WHERE TRIM(current_position) = 'ลูกจ้างประจำ' AND (personnel_type IS NULL OR TRIM(personnel_type) = '' OR TRIM(personnel_type) = 'ข้าราชการ');");
  await db.query("UPDATE personnel_data70 SET personnel_type = 'ข้าราชการ' WHERE personnel_type IS NULL OR TRIM(personnel_type) = '';");
  await ensureTempMaintenanceTable(db);

  // Seed default example row (นายธนโชติ ดวงตะวัน) if not exists
  await db.query(`
    INSERT IGNORE INTO personnel_data70 (
      seq_no, sml_seq, hname, sml_size, cid, bank_account, fullname, birth_date, transfer_date,
      current_position, current_level, work_group, position_no, edu_degree, edu_major,
      salary, allowance, position_allowance, pts_allowance, psr_allowance, house_rent, child_tuition,
      gpf_member, gpf_amount, ch11_allowance, total_income, coop_member,
      first_appoint_date, first_position, first_level,
      change_date_1, change_pos_1, change_level_1,
      change_date_2, change_pos_2, change_level_2,
      change_date_3, change_pos_3, change_level_3,
      change_date_4, change_pos_4, change_level_4,
      change_date_5, change_pos_5, change_level_5,
      change_date_6, change_pos_6, change_level_6,
      change_date_7, change_pos_7, change_level_7,
      change_date_8, change_pos_8, change_level_8,
      change_date_9, change_pos_9, change_level_9,
      change_date_10, change_pos_10, change_level_10,
      change_date_11, change_pos_11, change_level_11,
      change_date_12, change_pos_12, change_level_12,
      change_date_13, change_pos_13, change_level_13,
      change_date_14, change_pos_14, change_level_14,
      phone, email
    ) VALUES (
      1, 16, 'รพ.สต.บ้านหนองคู ต.จาน อ.เมืองศรีสะเกษ', 'M', '3330100466968', '3110728796', 'นายธนโชติ ดวงตะวัน', '2518-03-11', '2565-10-02',
      'นักสาธารณสุข', 'ชำนาญการ', 'ผอ.รพ.สต.', '5-5106-3617-123 (ถ)', 'ปริญญาตรี', 'ปริญญาตรี',
      61460, 3500, 0, 1000, 0, 0, 0,
      'เป็น', 1850, 2800, 70610, 'สหกรณ์ สสจ.ศรีสะเกษ',
      '2538-06-01', 'เจ้าพนักงานสาธารณสุขชุมชน', '2',
      '2541-06-01', 'เจ้าพนักงานสาธารณสุขชุมชน', '3',
      '2544-04-01', 'เจ้าพนักงานสาธารณสุขชุมชน', '4',
      '2546-04-01', 'เจ้าพนักงานสาธารณสุขชุมชน', '5',
      '2548-04-01', 'เจ้าพนักงานสาธารณสุขชุมชน', '6',
      '2550-05-18', 'เจ้าหน้าที่บริหารงานสาธารณสุข', '6',
      '2551-12-11', 'นักวิชาการสาธารณสุข', 'ชำนาญการ',
      '2568-01-02', 'นักสาธารณสุข', 'ชำนาญการ',
      '', 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง', 'ยังไม่ได้ปรับระดับ',
      '', 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง', 'ยังไม่ได้ปรับระดับ',
      '', 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง', 'ยังไม่ได้ปรับระดับ',
      '', 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง', 'ยังไม่ได้ปรับระดับ',
      '', 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง', 'ยังไม่ได้ปรับระดับ',
      '', 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง', 'ยังไม่ได้ปรับระดับ',
      '', 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง', 'ยังไม่ได้ปรับระดับ',
      '086-461-3387', 'tnt203ssk@gmail.com'
    );
  `);

  // อัปเดตค่าเริ่มต้นกลุ่มงานของ 3330100466968 หากยังว่างอยู่
  await db.query("UPDATE personnel_data70 SET work_group = 'ผอ.รพ.สต.' WHERE cid = '3330100466968' AND (work_group IS NULL OR work_group = '');");

  // ปรับมาตรฐานค่าคอลัมน์ gpf_member เดิม ('มี'/'ไม่มี'/'-00'/'0'/ค่าว่าง) เป็น ('เป็น'/'ไม่เป็น') อัตโนมัติ
  await db.query("UPDATE personnel_data70 SET gpf_member = 'เป็น' WHERE TRIM(gpf_member) = 'มี';");
  await db.query("UPDATE personnel_data70 SET gpf_member = 'ไม่เป็น' WHERE gpf_member IS NULL OR TRIM(gpf_member) NOT IN ('เป็น', 'ไม่เป็น');");

  // ยึดรายละเอียดค่าเล่าเรียนบุตร (คนที่ 1-3) เป็นหลักเสมอ และปรับยอด child_tuition + total_income กรณีไม่ตรงกันอัตโนมัติ
  await db.query(`
    UPDATE personnel_data70
    SET child_tuition = (COALESCE(child1_tuition, 0) + COALESCE(child2_tuition, 0) + COALESCE(child3_tuition, 0)),
        total_income = COALESCE(salary, 0) + COALESCE(allowance, 0) + COALESCE(position_allowance, 0)
          + COALESCE(pts_allowance, 0) + COALESCE(psr_allowance, 0) + COALESCE(house_rent, 0)
          + (COALESCE(child1_tuition, 0) + COALESCE(child2_tuition, 0) + COALESCE(child3_tuition, 0))
          + COALESCE(gpf_amount, 0) + COALESCE(ch11_allowance, 0)
    WHERE ABS(COALESCE(child_tuition, 0) - (COALESCE(child1_tuition, 0) + COALESCE(child2_tuition, 0) + COALESCE(child3_tuition, 0))) > 0.001;
  `);

  // ตรวจสอบตำแหน่งปัจจุบัน (current_position) ให้ตรงตาม 15 ตำแหน่งข้าราชการ หรือ 21 ตำแหน่งลูกจ้างชั่วคราวเงินบำรุง/พ.ก.ส.
  const allValidPos = Array.from(new Set([...DATA70_ALLOWED_CURRENT_POSITIONS, ...DATA70_TEMP_MAINT_POSITIONS]));
  const allowedInSql = allValidPos.map((p) => sqlEsc(p)).join(', ');
  const qInvalidPos = await db.query(`
    SELECT cid, current_position, current_level, personnel_type, wage_pay_type
    FROM personnel_data70
    WHERE TRIM(COALESCE(current_position, '')) <> ''
      AND TRIM(current_position) NOT IN (${allowedInSql});
  `);
  for (const invRow of (qInvalidPos.rows || [])) {
    const sanitized = sanitizeData70CurrentPosition(invRow.current_position, invRow.current_level, invRow.personnel_type, invRow.wage_pay_type);
    await db.query(`
      UPDATE personnel_data70
      SET current_position = ${sqlEsc(sanitized.pos)},
          current_level = ${sqlEsc(sanitized.level)}
      WHERE cid = ${sqlEsc(invRow.cid)};
    `);
  }

  // ตรวจสอบระดับปัจจุบัน (current_level) ให้ตรงตาม 8 ระดับที่อนุญาต (รวม ลูกจ้างประจำ) และบังคับกฎ ตำแหน่งปัจจุบัน=ลูกจ้างประจำ -> ระดับปัจจุบัน=ลูกจ้างประจำ อัตโนมัติ
  await db.query("UPDATE personnel_data70 SET current_level = 'ปฏิบัติการ' WHERE TRIM(current_level) = 'ปฎิบัติการ';");
  await db.query("UPDATE personnel_data70 SET current_level = 'ปฏิบัติงาน' WHERE TRIM(current_level) = 'ปฎิบัติงาน';");
  await db.query("UPDATE personnel_data70 SET current_level = 'ลูกจ้างประจำ' WHERE TRIM(current_position) = 'ลูกจ้างประจำ' AND TRIM(COALESCE(current_level, '')) <> 'ลูกจ้างประจำ';");
  const allowedLvlInSql = DATA70_ALLOWED_CURRENT_LEVELS.map((l) => sqlEsc(l)).join(', ');
  await db.query(`
    UPDATE personnel_data70
    SET current_level = ''
    WHERE TRIM(COALESCE(current_level, '')) <> ''
      AND TRIM(current_level) NOT IN (${allowedLvlInSql});
  `);

  // ตรวจสอบตำแหน่งและระดับที่บรรจุรับราชการครั้งแรก (first_position / first_level) ให้ตรงตามตัวเลือกที่กำหนดเท่านั้น
  // ปรับ ปฎิบัติ -> ปฏิบัติ และปรับค่าที่อยู่นอกรายการเป็นค่าว่างรอสมาชิกแก้ไข
  await db.query("UPDATE personnel_data70 SET first_level = 'ปฏิบัติการ' WHERE TRIM(first_level) = 'ปฎิบัติการ';");
  await db.query("UPDATE personnel_data70 SET first_level = 'ปฏิบัติงาน' WHERE TRIM(first_level) = 'ปฎิบัติงาน';");
  const allowedFirstPosSql = DATA70_ALLOWED_FIRST_POSITIONS.map((p) => sqlEsc(p)).join(', ');
  await db.query(`
    UPDATE personnel_data70
    SET first_position = ''
    WHERE TRIM(COALESCE(first_position, '')) <> ''
      AND TRIM(first_position) NOT IN (${allowedFirstPosSql});
  `);
  const allowedFirstLvlSql = DATA70_ALLOWED_FIRST_LEVELS.map((l) => sqlEsc(l)).join(', ');
  await db.query(`
    UPDATE personnel_data70
    SET first_level = ''
    WHERE TRIM(COALESCE(first_level, '')) <> ''
      AND TRIM(first_level) NOT IN (${allowedFirstLvlSql});
  `);

  // ตรวจสอบชื่อวุฒิการศึกษาปัจจุบัน / สาขา (edu_major) ให้ตรงตาม 34 รายการที่กำหนดเท่านั้น หากไม่ถูกต้องให้ปรับเป็นค่าว่างรอสมาชิกแก้ไข
  const allowedEduMajorSql = DATA70_ALLOWED_EDU_MAJORS.map((m) => sqlEsc(m)).join(', ');
  await db.query(`
    UPDATE personnel_data70
    SET edu_major = ''
    WHERE TRIM(COALESCE(edu_major, '')) <> ''
      AND TRIM(edu_major) NOT IN (${allowedEduMajorSql});
  `);

  // ตรวจสอบประวัติการเปลี่ยนตำแหน่งและระดับ ครั้งที่ 1-7 (16 ตำแหน่ง / 14 ระดับ) และ ครั้งที่ 8-14 (15 ตำแหน่ง / 8 ระดับ)
  // (ปรับ ปฎิบัติ -> ปฏิบัติ อัตโนมัติ และปรับค่าที่อยู่นอกรายการเป็นค่าว่างรอสมาชิกแก้ไขใน 1 คำสั่งเดียว)
  const allowedChgPos1To7Sql = DATA70_ALLOWED_CHANGE_POSITIONS_1_7.map((p) => sqlEsc(p)).join(', ');
  const allowedChgLvl1To7Sql = DATA70_ALLOWED_CHANGE_LEVELS_1_7.map((l) => sqlEsc(l)).join(', ');
  const allowedChgPos8To14Sql = DATA70_ALLOWED_CHANGE_POSITIONS_8_14.map((p) => sqlEsc(p)).join(', ');
  const allowedChgLvl8To14Sql = DATA70_ALLOWED_CHANGE_LEVELS_8_14.map((l) => sqlEsc(l)).join(', ');
  const chgSetClauses = [];
  const chgWhereClauses = [];
  for (let ci = 1; ci <= 14; ci++) {
    const posInSql = ci <= 7 ? allowedChgPos1To7Sql : allowedChgPos8To14Sql;
    const lvlInSql = ci <= 7 ? allowedChgLvl1To7Sql : allowedChgLvl8To14Sql;
    chgSetClauses.push(
      `change_pos_${ci} = CASE WHEN TRIM(COALESCE(change_pos_${ci}, '')) IN (${posInSql}) THEN TRIM(change_pos_${ci}) ELSE '' END`,
      `change_level_${ci} = CASE WHEN REPLACE(TRIM(COALESCE(change_level_${ci}, '')), 'ปฎิบัติ', 'ปฏิบัติ') IN (${lvlInSql}) THEN REPLACE(TRIM(COALESCE(change_level_${ci}, '')), 'ปฎิบัติ', 'ปฏิบัติ') ELSE '' END`
    );
    chgWhereClauses.push(
      `(TRIM(COALESCE(change_pos_${ci}, '')) <> '' AND TRIM(change_pos_${ci}) NOT IN (${posInSql}))`,
      `(TRIM(COALESCE(change_level_${ci}, '')) <> '' AND TRIM(change_level_${ci}) NOT IN (${lvlInSql}))`
    );
  }
  await db.query(`
    UPDATE personnel_data70
    SET ${chgSetClauses.join(', ')}
    WHERE ${chgWhereClauses.join(' OR ')};
  `);
  _ensuredTablesCache.data70 = true;
}

// Helper กรองและจัดรูปแบบเบอร์โทรศัพท์ที่ใช้งานได้จริง (ปฏิเสธค่าว่าง, NULL, '0', '-', หรือตัวเลขน้อยกว่า 9 หลัก)
function sanitizePhoneCandidate(raw) {
  if (raw === null || raw === undefined) return '';
  const text = String(raw).trim();
  if (!text) return '';
  const lower = text.toLowerCase();
  if (lower === '0' || lower === '-' || lower === '--' || lower === 'ไม่มี' || lower === 'ไม่ระบุ' || lower === 'null' || lower === 'undefined') {
    return '';
  }

  const normalizeDigits = (val) => {
    let d = String(val || '').replace(/[^0-9]/g, '');
    if (!d || /^0+$/.test(d)) return '';
    if (d.length === 11 && d.startsWith('66')) d = '0' + d.slice(2);
    else if (d.length === 10 && d.startsWith('66')) d = '0' + d.slice(2);
    else if (d.length === 9 && !d.startsWith('0')) d = '0' + d;
    if (d.length >= 9 && d.length <= 10 && !/^0+$/.test(d)) return d;
    return '';
  };

  // รองรับกรณีกรอกหลายเบอร์คั่นด้วย / , ; | เช่น "086-461-3387 / 081-234-5678"
  const parts = text.split(/[/,;|]+/);
  for (const part of parts) {
    const clean = normalizeDigits(part);
    if (clean) return clean;
  }

  return normalizeDigits(text);
}

function formatThaiPhoneDisplay(digits) {
  const clean = sanitizePhoneCandidate(digits);
  if (!clean) return '';
  if (clean.length === 10) {
    return `${clean.slice(0, 3)}-${clean.slice(3, 6)}-${clean.slice(6)}`;
  }
  if (clean.length === 9) {
    return `${clean.slice(0, 3)}-${clean.slice(3, 6)}-${clean.slice(6)}`;
  }
  return clean;
}

// เลือกเบอร์โทรศัพท์ติดต่อที่ใช้งานได้จริงตามลำดับความสำคัญ:
// 1) personnel_data70.phone -> 2) tbmain.mbphone -> 3) person.mbphone
function resolveContactPhone(d70Phone, tbmainPhone, personPhone) {
  const sources = [
    { val: d70Phone, source: 'personnel_data70' },
    { val: tbmainPhone, source: 'tbmain' },
    { val: personPhone, source: 'person' }
  ];
  for (const item of sources) {
    const digits = sanitizePhoneCandidate(item.val);
    if (digits) {
      return {
        valid: true,
        digits,
        formatted: formatThaiPhoneDisplay(digits),
        source: item.source
      };
    }
  }
  return { valid: false, digits: '', formatted: '', source: '' };
}

function formatData70Position(rawPos, rawLevel) {
  const pos = normalizeSpaces(rawPos || '');
  const lvl = normalizeSpaces(rawLevel || '');
  if (!pos) return '';
  if (
    lvl &&
    !['ยังไม่ได้เลื่อนระดับ', 'ยังไม่ได้ปรับระดับ', 'ไม่มี', '-'].includes(lvl) &&
    !pos.replace(/ฏิ/g, 'ฎิ').includes(lvl.replace(/ฏิ/g, 'ฎิ'))
  ) {
    return `${pos} ${lvl}`;
  }
  return pos;
}

function sanitizeEmailCandidate(raw) {
  if (raw === null || raw === undefined) return '';
  const text = String(raw).trim();
  if (!text) return '';
  const lower = text.toLowerCase();
  if (['0', '-', '--', 'ไม่มี', 'ไม่ระบุ', 'null', 'undefined'].includes(lower)) return '';
  if (!text.includes('@')) return '';
  return text;
}

function collectValidPhones(...rawValues) {
  const seen = new Set();
  const list = [];
  for (const raw of rawValues) {
    if (raw === null || raw === undefined) continue;
    const text = String(raw).trim();
    if (!text) continue;
    const parts = text.split(/[/,;|]+/);
    for (const part of parts) {
      const digits = sanitizePhoneCandidate(part);
      if (digits && !seen.has(digits)) {
        seen.add(digits);
        list.push(digits);
      }
    }
    const whole = sanitizePhoneCandidate(text);
    if (whole && !seen.has(whole)) {
      seen.add(whole);
      list.push(whole);
    }
  }
  return list;
}

function collectValidEmails(...rawValues) {
  const seen = new Set();
  const list = [];
  for (const raw of rawValues) {
    const clean = sanitizeEmailCandidate(raw);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      list.push(clean);
    }
  }
  return list;
}

// สร้างหรืออัปเดตแถวสมาชิกในตาราง tbmain อัตโนมัติจากข้อมูล personnel_data70 (ป้องกัน Error ไม่พบใน tbmain ซ้ำ)
async function ensureTbmainRowFromData70(db, d70Row, opts = {}) {
  const cid = cleanCid13(d70Row?.cid || opts.cid || '');
  if (cid.length !== 13) return { synced: false, inserted: false, idno: cid };

  const qExist = await db.query(`
    SELECT noman, idno
    FROM tbmain
    WHERE REPLACE(TRIM(idno), '-', '') = ${sqlEsc(cid)}
    LIMIT 1;
  `);

  const cleanPhone = sanitizePhoneCandidate(opts.mbphone || d70Row?.phone || '');
  const cleanEmail = sanitizeEmailCandidate(opts.email || d70Row?.email || '');
  const passcVal = String(opts.password || '#123456#').trim().slice(0, 30) || '#123456#';

  if (qExist.rows.length > 0) {
    const updates = [];
    if (opts.password) {
      updates.push(`passc = ${sqlEsc(passcVal)}`);
      updates.push(`dayup = NOW()`);
      updates.push(`chn = ${opts.markChanged ? 1 : 0}`);
    }
    if (cleanPhone) updates.push(`mbphone = ${sqlEsc(cleanPhone)}`);
    if (cleanEmail) updates.push(`email = ${sqlEsc(cleanEmail)}`);
    if (updates.length > 0) {
      await db.query(`
        UPDATE tbmain
        SET ${updates.join(', ')}
        WHERE REPLACE(TRIM(idno), '-', '') = ${sqlEsc(cid)};
      `);
    }
    return { synced: true, inserted: false, idno: cid };
  }

  const nname = normalizeSpaces(d70Row?.fullname || opts.fullname || '') || cid;
  const nobank = String(d70Row?.bank_account || '').replace(/[^0-9]/g, '').slice(0, 15);
  const nposit = formatData70Position(d70Row?.current_position || opts.position || '', d70Row?.current_level || '');
  const chnVal = opts.markChanged ? 1 : 0;

  await db.query(`
    INSERT INTO tbmain (nname, nobank, idno, nposit, noffice, passc, cbank, mbphone, email, dayup, chn)
    VALUES (
      ${sqlEsc(nname.slice(0, 250))},
      ${sqlEsc(nobank)},
      ${sqlEsc(cid)},
      ${sqlEsc(nposit.slice(0, 250))},
      21,
      ${sqlEsc(passcVal)},
      '0311',
      ${sqlEsc(cleanPhone.slice(0, 20))},
      ${sqlEsc(cleanEmail.slice(0, 150))},
      NOW(),
      ${chnVal}
    );
  `);

  return { synced: true, inserted: true, idno: cid };
}

// ค้นหาสมาชิกจาก tbmain ก่อน และ Fallback ไปยัง personnel_data70 + Auto-Sync เข้า tbmain อัตโนมัติ
async function findOrSyncMemberForAuth(db, rawIdno, opts = {}) {
  const autoSyncToTbmain = opts.autoSyncToTbmain !== false;
  const cid = cleanCid13(rawIdno);
  if (cid.length !== 13) return null;

  await ensureData70Table(db);

  // 1. ค้นหาใน tbmain พร้อมเชื่อม personnel_data70 และ person เพื่อดึงเบอร์โทร/อีเมลครบทุกตาราง
  const qTb = await db.query(`
    SELECT m.noman, m.nname, m.nobank, m.idno, m.nposit,
           m.mbphone AS tbmain_phone, m.email AS tbmain_email,
           p.mbphone AS person_phone, p.email AS person_email,
           d70.cid AS d70_cid, d70.fullname AS d70_fullname, d70.phone AS d70_phone,
           d70.email AS d70_email, d70.hname AS d70_hname,
           d70.current_position AS d70_position, d70.current_level AS d70_level,
           d70.bank_account AS d70_bank_account
    FROM tbmain m
    LEFT JOIN person p ON REPLACE(TRIM(m.idno), '-', '') COLLATE utf8_general_ci = REPLACE(TRIM(p.idno), '-', '') COLLATE utf8_general_ci
    LEFT JOIN personnel_data70 d70 ON REPLACE(TRIM(m.idno), '-', '') COLLATE utf8_general_ci = REPLACE(TRIM(d70.cid), '-', '') COLLATE utf8_general_ci
    WHERE REPLACE(TRIM(m.idno), '-', '') = ${sqlEsc(cid)}
    LIMIT 1;
  `);

  if (qTb.rows.length > 0) {
    const row = qTb.rows[0];
    const phones = collectValidPhones(row.d70_phone, row.tbmain_phone, row.person_phone);
    const emails = collectValidEmails(row.d70_email, row.tbmain_email, row.person_email);
    const d70Pos = formatData70Position(row.d70_position, row.d70_level);
    return {
      idno: cid,
      noman: row.noman,
      nname: normalizeSpaces(row.d70_fullname || row.nname || '') || cid,
      nposit: d70Pos || normalizeSpaces(row.nposit || ''),
      hname: normalizeSpaces(row.d70_hname || ''),
      nobank: String(row.d70_bank_account || row.nobank || '').trim(),
      phones,
      emails,
      primaryPhone: phones[0] || '',
      primaryEmail: emails[0] || '',
      source: 'tbmain',
      autoSyncedToTbmain: false,
      inTbmain: true,
      inData70: Boolean(row.d70_cid)
    };
  }

  // 2. Fallback: ไม่พบใน tbmain -> ค้นหาใน personnel_data70
  const qD70 = await db.query(`
    SELECT d70.cid, d70.fullname, d70.phone AS d70_phone, d70.email AS d70_email,
           d70.hname, d70.current_position, d70.current_level, d70.bank_account,
           p.mbphone AS person_phone, p.email AS person_email
    FROM personnel_data70 d70
    LEFT JOIN person p ON REPLACE(TRIM(d70.cid), '-', '') COLLATE utf8_general_ci = REPLACE(TRIM(p.idno), '-', '') COLLATE utf8_general_ci
    WHERE REPLACE(TRIM(d70.cid), '-', '') = ${sqlEsc(cid)}
    LIMIT 1;
  `);

  if (qD70.rows.length === 0) {
    return null;
  }

  const d70 = qD70.rows[0];
  const phones = collectValidPhones(d70.d70_phone, d70.person_phone);
  const emails = collectValidEmails(d70.d70_email, d70.person_email);
  let syncedInserted = false;

  if (autoSyncToTbmain) {
    const syncRes = await ensureTbmainRowFromData70(db, d70, {
      cid,
      password: '#123456#',
      mbphone: phones[0] || '',
      email: emails[0] || '',
      markChanged: false
    });
    syncedInserted = Boolean(syncRes.inserted);
  }

  return {
    idno: cid,
    noman: null,
    nname: normalizeSpaces(d70.fullname || '') || cid,
    nposit: formatData70Position(d70.current_position, d70.current_level),
    hname: normalizeSpaces(d70.hname || ''),
    nobank: String(d70.bank_account || '').trim(),
    phones,
    emails,
    primaryPhone: phones[0] || '',
    primaryEmail: emails[0] || '',
    source: 'personnel_data70',
    autoSyncedToTbmain: syncedInserted,
    inTbmain: autoSyncToTbmain,
    inData70: true
  };
}

// บันทึกรหัสผ่านใหม่ลง tbmain (UPDATE และหาก affectedRows === 0 / ยังไม่มีแถวใน tbmain ให้ดึงจาก personnel_data70 มา INSERT ทันที)
async function upsertMemberPasswordInTbmain(db, rawIdno, newPass, opts = {}) {
  const cid = cleanCid13(rawIdno);
  const cleanPhone = opts.mbphone ? sanitizePhoneCandidate(opts.mbphone) : '';
  const cleanEmail = opts.email !== null && opts.email !== undefined ? sanitizeEmailCandidate(opts.email) : '';

  let extraSet = '';
  if (cleanPhone) extraSet += `, mbphone = ${sqlEsc(cleanPhone)}`;
  if (opts.email !== null && opts.email !== undefined && cleanEmail) extraSet += `, email = ${sqlEsc(cleanEmail)}`;

  const qCheck = await db.query(`
    SELECT noman
    FROM tbmain
    WHERE REPLACE(TRIM(idno), '-', '') = ${sqlEsc(cid)}
    LIMIT 1;
  `);

  let insertedNewRow = false;
  if (qCheck.rows.length > 0) {
    const updRes = await db.query(`
      UPDATE tbmain
      SET passc = ${sqlEsc(newPass)}, dayup = NOW(), chn = 1${extraSet}
      WHERE REPLACE(TRIM(idno), '-', '') = ${sqlEsc(cid)};
    `);
    if (Number(updRes.affectedRows || 0) === 0) {
      // เผื่อกรณีแถวถูกลบระหว่างดำเนินการ ให้ตรวจสอบอีกครั้งและ INSERT จาก personnel_data70
      const qRecheck = await db.query(`SELECT noman FROM tbmain WHERE REPLACE(TRIM(idno), '-', '') = ${sqlEsc(cid)} LIMIT 1;`);
      if (qRecheck.rows.length === 0) {
        await ensureData70Table(db);
        const qD70 = await db.query(`SELECT cid, fullname, phone, email, hname, current_position, current_level, bank_account FROM personnel_data70 WHERE REPLACE(TRIM(cid), '-', '') = ${sqlEsc(cid)} LIMIT 1;`);
        const syncRes = await ensureTbmainRowFromData70(db, qD70.rows[0] || { cid }, {
          cid,
          password: newPass,
          mbphone: cleanPhone,
          email: cleanEmail,
          markChanged: true
        });
        insertedNewRow = Boolean(syncRes.inserted);
      }
    }
  } else {
    // ยังไม่มีแถวใน tbmain -> ดึงข้อมูลจาก personnel_data70 แล้ว INSERT พร้อมรหัสผ่านใหม่ทันที
    await ensureData70Table(db);
    const qD70 = await db.query(`
      SELECT cid, fullname, phone, email, hname, current_position, current_level, bank_account
      FROM personnel_data70
      WHERE REPLACE(TRIM(cid), '-', '') = ${sqlEsc(cid)}
      LIMIT 1;
    `);
    const syncRes = await ensureTbmainRowFromData70(db, qD70.rows[0] || { cid }, {
      cid,
      password: newPass,
      mbphone: cleanPhone,
      email: cleanEmail,
      markChanged: true
    });
    insertedNewRow = Boolean(syncRes.inserted);
  }

  // ซิงก์เบอร์โทรและอีเมลให้ตรงกันทั้งตาราง person และ personnel_data70
  if (cleanPhone || cleanEmail) {
    const pSet = [];
    const d70Set = [];
    if (cleanPhone) {
      pSet.push(`mbphone = ${sqlEsc(cleanPhone)}`);
      d70Set.push(`phone = ${sqlEsc(cleanPhone)}`);
    }
    if (cleanEmail) {
      pSet.push(`email = ${sqlEsc(cleanEmail)}`);
      d70Set.push(`email = ${sqlEsc(cleanEmail)}`);
    }
    if (pSet.length > 0) {
      try {
        await db.query(`UPDATE person SET ${pSet.join(', ')} WHERE REPLACE(TRIM(idno), '-', '') = ${sqlEsc(cid)};`);
      } catch {}
    }
    if (d70Set.length > 0) {
      try {
        await db.query(`UPDATE personnel_data70 SET ${d70Set.join(', ')} WHERE REPLACE(TRIM(cid), '-', '') = ${sqlEsc(cid)};`);
      } catch {}
    }
  }

  return { idno: cid, insertedNewRow };
}

function enrichDuplicateRecord(row) {
  if (!row) return null;
  const phoneInfo = resolveContactPhone(row.d70_phone ?? row.phone, row.tbmain_phone ?? row.mbphone, row.person_phone);
  const tbmainClean = sanitizePhoneCandidate(row.tbmain_phone ?? row.mbphone);
  const rawEmail = String(row.email || '').trim();
  const cleanEmail = (rawEmail && rawEmail !== '-' && rawEmail !== '0') ? rawEmail : '';
  return {
    cid: row.cid || '',
    fullname: row.fullname || '',
    hname: row.hname || '',
    current_position: row.current_position || '',
    current_level: row.current_level || '',
    work_group: row.work_group || '',
    position_no: row.position_no || '',
    phone: phoneInfo.formatted,
    phone_raw: phoneInfo.digits,
    phone_source: phoneInfo.source,
    tbmain_phone: tbmainClean ? formatThaiPhoneDisplay(tbmainClean) : '',
    email: cleanEmail
  };
}

async function checkData70Duplicates(db, cid, fullname, positionNo, originalCid, checkCidConflict, assumeVacantCid = '') {
  const cleanCid = String(cid || '').replace(/[^0-9]/g, '').trim();
  const cleanOrigCid = String(originalCid || '').replace(/[^0-9]/g, '').trim();
  const cleanAssumeVacCid = String(assumeVacantCid || '').trim();
  const normName = normalizeSpaces(fullname);
  const normPosNo = normalizeSpaces(positionNo);
  const isVacantNameInput = !normName || /^(ว่าง|อัตราว่าง|ตำแหน่งว่าง)(\s|$|\(|\[|-)/i.test(normName);
  const posNoParts = extractPositionNoParts(normPosNo);

  let duplicateCid = null;
  let duplicateName = null;
  let duplicatePosNo = null;
  let autoHealPlaceholderCid = '';

  const selectCols = `
    d.cid, d.fullname, d.hname, d.sml_seq, d.current_position, d.current_level, d.work_group, d.position_no,
    d.employment_status,
    d.phone AS d70_phone,
    m.mbphone AS tbmain_phone,
    p.mbphone AS person_phone,
    COALESCE(NULLIF(NULLIF(TRIM(d.email), ''), '-'), NULLIF(NULLIF(TRIM(m.email), ''), '-'), '') AS email
  `;
  const joinTables = `
    FROM personnel_data70 d
    LEFT JOIN tbmain m ON REPLACE(TRIM(d.cid), '-', '') COLLATE utf8_general_ci = REPLACE(TRIM(m.idno), '-', '') COLLATE utf8_general_ci
    LEFT JOIN person p ON REPLACE(TRIM(d.cid), '-', '') COLLATE utf8_general_ci = REPLACE(TRIM(p.idno), '-', '') COLLATE utf8_general_ci
  `;

  // 1. ตรวจสอบเลข 13 หลักซ้ำกัน (กรณีเพิ่มรายการใหม่ หรือเปลี่ยนเลข 13 หลักไปซ้ำกับคนที่มีอยู่แล้วในระบบ)
  if (cleanCid.length === 13 && (checkCidConflict || (cleanOrigCid && cleanOrigCid !== cleanCid))) {
    const qDupCid = await db.query(`
      SELECT ${selectCols}
      ${joinTables}
      WHERE REPLACE(TRIM(d.cid), '-', '') = ${sqlEsc(cleanCid)}
      LIMIT 1;
    `);
    if (qDupCid.rows && qDupCid.rows.length > 0) {
      const existing = enrichDuplicateRecord(qDupCid.rows[0]);
      const existingNormName = normalizeSpaces(existing.fullname);
      // แจ้งเตือนหากเป็นการเพิ่มใหม่ หรือชื่อ-สกุลที่กรอกไม่ตรงกับเจ้าของเลข 13 หลักเดิม
      if ((cleanOrigCid !== cleanCid) || (normName && existingNormName && normName !== existingNormName)) {
        duplicateCid = existing;
      }
    }
  }

  // 2. ตรวจสอบ ชื่อ-สกุล ซ้ำกับเลข 13 หลักอื่น (ยกเว้นคำว่า "อัตราว่าง" / "ว่าง" ซึ่งมีได้หลายแถว)
  if (normName && !isVacantNameInput) {
    const qDupName = await db.query(`
      SELECT ${selectCols}
      ${joinTables}
      WHERE REPLACE(TRIM(d.cid), '-', '') <> ${sqlEsc(cleanCid)}
        AND UPPER(TRIM(d.cid)) NOT LIKE 'VAC%'
        AND TRIM(REPLACE(REPLACE(REPLACE(d.fullname, '   ', ' '), '  ', ' '), '  ', ' ')) = ${sqlEsc(normName)}
      LIMIT 1;
    `);
    if (qDupName.rows && qDupName.rows.length > 0) {
      const foundDup = enrichDuplicateRecord(qDupName.rows[0]);
      // หากเจ้าของที่กำลังบันทึกมีเลข 13 หลักจริงที่ถูกต้องตาม Checksum แต่แถวเดิมใน personnel_data70 เป็นเลขปลอม/ผิด Checksum -> ไม่บล็อกคนจริง แต่ส่งสัญญาณ Auto-Heal เพื่อโอนแถวเดิมมาเป็นเลขจริง
      if (isValidThaiCid(cleanCid) && !isValidThaiCid(foundDup.cid)) {
        autoHealPlaceholderCid = cleanCid13(foundDup.cid);
      } else {
        duplicateName = foundDup;
      }
    }
  }

  // 3. ตรวจสอบ เลขตำแหน่งปัจจุบัน ซ้ำกับแถวอื่น (ยกเว้นค่าว่าง / "-" / "รอเลขตำแหน่ง" และยกเว้นแถวอัตราว่างที่กำลังสวมตำแหน่ง)
  if (!posNoParts.isEmpty && posNoParts.compareKey) {
    const compactSqlExpr = "LOWER(REPLACE(REPLACE(TRIM(d.position_no), '-', ''), ' ', ''))";
    const targetCompact = normPosNo.replace(/[\s-]+/g, '').toLowerCase();
    const qDupPos = await db.query(`
      SELECT ${selectCols}
      ${joinTables}
      WHERE REPLACE(TRIM(d.cid), '-', '') <> ${sqlEsc(cleanCid)}
        AND (${compactSqlExpr} = ${sqlEsc(targetCompact)} OR TRIM(d.position_no) = ${sqlEsc(normPosNo)})
      LIMIT 5;
    `);
    for (const rawRow of (qDupPos.rows || [])) {
      const rowCidTrim = String(rawRow.cid || '').trim();
      if (cleanAssumeVacCid && rowCidTrim === cleanAssumeVacCid) continue;
      const foundPosDup = enrichDuplicateRecord(rawRow);
      if (autoHealPlaceholderCid && cleanCid13(foundPosDup.cid) === autoHealPlaceholderCid) continue;
      duplicatePosNo = foundPosDup;
      break;
    }
  }

  return { duplicateCid, duplicateName, duplicatePosNo, autoHealPlaceholderCid };
}

// Helper จัดรูปแบบตำแหน่ง+ระดับ และแยกชื่อ รพ.สต. ตำบล อำเภอ เพื่อซิงก์ลง tbmain, person, tbdetail
function buildFullPosition(pos, lvl) {
  const p = normalizeSpaces(pos);
  const l = normalizeSpaces(lvl);
  if (!p) return l;
  if (!l || l === 'ยังไม่ได้เลื่อนระดับ' || l === 'ยังไม่ได้ปรับระดับ' || l === 'ไม่มี') return p;
  const pNorm = p.replace(/ฏิ/g, 'ฎิ');
  const lNorm = l.replace(/ฏิ/g, 'ฎิ');
  if (pNorm.endsWith(lNorm)) return p;
  return `${p} ${l}`;
}

function splitHnameParts(hname) {
  const full = normalizeSpaces(hname);
  if (!full) return { hosp1: '', tam1: '', amp1: '' };
  const m = full.match(/^(.*?)\s+(ต\.\S+|ตำบล\S+)\s+(อ\.\S+|อำเภอ\S+)$/);
  if (m) {
    return {
      hosp1: m[1].trim(),
      tam1: m[2].trim(),
      amp1: m[3].trim()
    };
  }
  return { hosp1: full, tam1: '', amp1: '' };
}

const SISAKET_DIST_CODE_TO_NAME = (() => {
  const out = {};
  for (const [name, code] of Object.entries(SISAKET_DIST_NAME_TO_CODE || {})) {
    if (!out[code] || name.length > out[code].length) {
      out[code] = name;
    }
  }
  return out;
})();

function resolveLegacyHospitalInfo(rec) {
  const hname = normalizeSpaces((rec && (rec.hname || rec.hospname || rec.hosp1)) || '');
  const parts = splitHnameParts(hname);
  let hosp1 = parts.hosp1 || '';
  let tam1 = parts.tam1 || '';
  let amp1 = parts.amp1 || '';

  const resolved = resolveHoscodeFromChospital({
    hoscode: (rec && rec.hoscode) || '',
    hosp1,
    hname,
    tam1,
    amp1
  });
  const hoscode = String((resolved && resolved.hoscode) || '').trim();

  if (!tam1 && resolved && resolved.hosname) {
    const mTam = String(resolved.hosname).match(/(?:ตำบล|ต\.)\s*([^\s,]+)/);
    if (mTam && mTam[1]) tam1 = `ต.${mTam[1].trim()}`;
  }
  if (!amp1 && resolved && resolved.distcode && SISAKET_DIST_CODE_TO_NAME[resolved.distcode]) {
    amp1 = `อ.${SISAKET_DIST_CODE_TO_NAME[resolved.distcode]}`;
  }
  if (tam1 && !/^(ต\.|ตำบล)/.test(tam1)) tam1 = `ต.${tam1}`;
  if (amp1 && !/^(อ\.|อำเภอ)/.test(amp1)) amp1 = `อ.${amp1}`;
  if (tam1.startsWith('ตำบล')) tam1 = 'ต.' + tam1.slice(4).trim();
  if (amp1.startsWith('อำเภอ')) amp1 = 'อ.' + amp1.slice(5).trim();

  return {
    hosp1,
    tam1,
    amp1,
    provine1: 'จ.ศรีสะเกษ',
    hoscode: /^\d{5}$/.test(hoscode) ? hoscode : ''
  };
}

async function syncData70ToLegacyTables(db, rec, normP) {
  const cid = String(rec.cid || '').replace(/[^0-9]/g, '').trim();
  if (cid.length !== 13) return false;

  const normFullname = normalizeSpaces(rec.fullname || '');
  const fullPos = buildFullPosition(rec.current_position, rec.current_level);
  const bankAcc = String(rec.bank_account || '').trim();
  const rawEmail = String(rec.email || '').trim();
  const phoneClean = normP && normP.length >= 9 ? normP : '';
  const { hosp1, tam1, amp1, provine1, hoscode } = resolveLegacyHospitalInfo(rec);

  // 1. อัปเดตตาราง tbmain (เทียบเลข 13 หลัก REPLACE(TRIM(idno), '-', '') = cid)
  const tbMainSets = [];
  if (normFullname) tbMainSets.push(`nname = ${sqlEsc(normFullname)}`);
  if (fullPos) tbMainSets.push(`nposit = ${sqlEsc(fullPos)}`);
  if (bankAcc) tbMainSets.push(`nobank = ${sqlEsc(bankAcc)}`);
  if (phoneClean) tbMainSets.push(`mbphone = ${sqlEsc(phoneClean)}`);
  if (rawEmail) tbMainSets.push(`email = ${sqlEsc(rawEmail)}`);

  let existsInTbmain = false;
  if (tbMainSets.length > 0) {
    tbMainSets.push('dayup = NOW()');
    await db.query(`
      UPDATE tbmain
      SET ${tbMainSets.join(', ')}
      WHERE REPLACE(TRIM(idno), '-', '') COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci;
    `);
  }
  try {
    const qM = await db.query(`SELECT 1 AS ok FROM tbmain WHERE REPLACE(TRIM(idno), '-', '') COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci LIMIT 1;`);
    existsInTbmain = Boolean(qM.rows && qM.rows.length > 0);
  } catch {}

  // 2. อัปเดตหรือเพิ่มแถวในตาราง person (ชื่อ-สกุล, ตำแหน่ง, สังกัด รพ.สต. hosp1, tam1, amp1, provine1, hoscode 5 หลักจาก chospital_sisaket, เบอร์โทร, อีเมล)
  const personSets = [];
  if (normFullname) personSets.push(`nname = ${sqlEsc(normFullname)}`);
  if (fullPos) personSets.push(`nposit = ${sqlEsc(fullPos)}`);
  if (bankAcc) personSets.push(`nobank = ${sqlEsc(bankAcc)}`);
  if (hosp1) personSets.push(`hosp1 = ${sqlEsc(hosp1)}`);
  if (tam1) personSets.push(`tam1 = ${sqlEsc(tam1)}`);
  if (amp1) personSets.push(`amp1 = ${sqlEsc(amp1)}`);
  if (hosp1 || tam1 || amp1) personSets.push(`provine1 = ${sqlEsc(provine1)}`);
  if (hoscode) personSets.push(`hoscode = ${sqlEsc(hoscode)}`);
  if (phoneClean) personSets.push(`mbphone = ${sqlEsc(phoneClean)}`);
  if (rawEmail) personSets.push(`email = ${sqlEsc(rawEmail)}`);

  if (personSets.length > 0) {
    try {
      const qP = await db.query(`SELECT 1 AS ok FROM person WHERE REPLACE(TRIM(idno), '-', '') COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci LIMIT 1;`);
      if (qP.rows && qP.rows.length > 0) {
        await db.query(`
          UPDATE person
          SET ${personSets.join(', ')}
          WHERE REPLACE(TRIM(idno), '-', '') COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci;
        `);
      } else if (existsInTbmain && (hosp1 || normFullname)) {
        await db.query(`
          INSERT INTO person (idno, nname, nobank, nposit, hosp1, tam1, amp1, provine1, hoscode, mbphone, email)
          VALUES (
            ${sqlEsc(cid)}, ${sqlEsc(normFullname)}, ${sqlEsc(bankAcc)}, ${sqlEsc(fullPos)},
            ${sqlEsc(hosp1)}, ${sqlEsc(tam1)}, ${sqlEsc(amp1)}, ${sqlEsc(provine1)},
            ${sqlEsc(hoscode)}, ${sqlEsc(phoneClean)}, ${sqlEsc(rawEmail)}
          );
        `);
      }
    } catch {}
  }

  // 3. อัปเดตเลขที่บัญชีในตาราง tbdetail ของเลข 13 หลักนั้น
  if (bankAcc) {
    try {
      await db.query(`
        UPDATE tbdetail
        SET nobank = ${sqlEsc(bankAcc)}
        WHERE REPLACE(TRIM(idno), '-', '') COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci;
      `);
    } catch {}
  }

  return true;
}

export async function onRequest(context) {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Content-Type': 'application/json; charset=utf-8'
  };

  const reqMethod = (context.request.method || 'GET').toUpperCase();
  if (reqMethod === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const url = new URL(context.request.url);
  const clientIp = extractClientIp(context.request);
  const bearerAuth = await verifyBearerFromRequest(context.request, context.env);
  let body = {};
  if (reqMethod === 'POST' || reqMethod === 'PUT' || reqMethod === 'DELETE') {
    try {
      const ct = context.request.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        body = await context.request.json();
      } else {
        const fd = await context.request.formData();
        for (const [k, v] of fd.entries()) body[k] = v;
      }
    } catch {}
  }
  if (bearerAuth && bearerAuth.cid) {
    body._token_cid = bearerAuth.cid;
    body._token_role = bearerAuth.role;
  }

  const action = body.action || url.searchParams.get('action') || 'stats';
  const db = new MySqlDriver({
    host: context.env?.DB_HOST || '183.88.214.9',
    port: Number(context.env?.DB_PORT || 3306),
    user: context.env?.DB_USER || 'jojo204',
    password: context.env?.DB_PASS || 'jo11032518jo',
    database: context.env?.DB_NAME || 'slip'
  });

  try {
    await db.connect();

    // 1. Public login page stats + Website Visit Counter (ห้ามส่ง IP Address หรือชื่อฐานข้อมูลออกสู่สาธารณะ)
    if (action === 'stats') {
      const rTotal = await db.query("SELECT COUNT(*) AS cnt FROM tbmain;");
      const rChanged = await db.query("SELECT COUNT(*) AS cnt FROM tbmain WHERE chn > 0 OR passc <> '#123456#';");

      // ระบบนับสถิติการเข้าชมเว็บไซต์ (1 แถวต่อวัน ตามเวลาประเทศไทย UTC+7)
      let visitStats = { today: 0, month: 0, total: 0 };
      try {
        if (!_ensuredTablesCache.siteVisits) {
          await db.query(`
            CREATE TABLE IF NOT EXISTS tb_site_visits (
              visit_date DATE NOT NULL,
              visit_count INT UNSIGNED NOT NULL DEFAULT 0,
              updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
              PRIMARY KEY (visit_date)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8;
          `);
          _ensuredTablesCache.siteVisits = true;
        }
        const countParam = String(body.count_visit ?? url.searchParams.get('count_visit') ?? '1').trim();
        if (countParam !== '0' && countParam.toLowerCase() !== 'false') {
          await db.query(`
            INSERT INTO tb_site_visits (visit_date, visit_count)
            VALUES (DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 HOUR)), 1)
            ON DUPLICATE KEY UPDATE visit_count = visit_count + 1;
          `);
        }
        const qVisits = await db.query(`
          SELECT
            COALESCE(SUM(CASE WHEN visit_date = DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 HOUR)) THEN visit_count ELSE 0 END), 0) AS today_visits,
            COALESCE(SUM(CASE WHEN DATE_FORMAT(visit_date, '%Y-%m') = DATE_FORMAT(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 HOUR), '%Y-%m') THEN visit_count ELSE 0 END), 0) AS month_visits,
            COALESCE(SUM(visit_count), 0) AS total_visits
          FROM tb_site_visits;
        `);
        if (qVisits.rows && qVisits.rows.length > 0) {
          visitStats = {
            today: Number(qVisits.rows[0].today_visits || 0),
            month: Number(qVisits.rows[0].month_visits || 0),
            total: Number(qVisits.rows[0].total_visits || 0)
          };
        }
      } catch (vErr) {
        console.error('[api/slip] Visit counter error:', vErr?.message || String(vErr));
      }

      db.close();
      return new Response(JSON.stringify({
        success: true,
        total_members: Number(rTotal.rows[0]?.cnt || 751),
        changed_members: Number(rChanged.rows[0]?.cnt || 628),
        visit_stats: visitStats
      }), { headers: corsHeaders });
    }

    // 1.5 Admin-Only Technical Server Status (ตรวจสอบ Signed Session Token ฝั่ง Server เฉพาะระดับ admin / super_admin เท่านั้น)
    if (action === 'admin_system_status') {
      if (!bearerAuth || !bearerAuth.cid) {
        db.close();
        return new Response(JSON.stringify({
          success: false,
          code: 'UNAUTHORIZED',
          message: '⛔ กรุณาเข้าสู่ระบบด้วยสิทธิ์ผู้ดูแลระบบก่อนเข้าถึงข้อมูลส่วนนี้'
        }), { status: 401, headers: corsHeaders });
      }
      const adminStatus = await getAdminStatus(db, bearerAuth.cid);
      const verifiedRole = String(adminStatus?.role || 'user').toLowerCase();
      if (!adminStatus.isAdmin || (verifiedRole !== 'admin' && verifiedRole !== 'super_admin')) {
        db.close();
        return new Response(JSON.stringify({
          success: false,
          code: 'FORBIDDEN',
          message: '⛔ ไม่มีสิทธิ์เข้าถึงข้อมูลเชิงเทคนิคของระบบ เฉพาะระดับ admin และ super_admin เท่านั้น'
        }), { status: 403, headers: corsHeaders });
      }
      const rTotal = await db.query("SELECT COUNT(*) AS cnt FROM tbmain;");
      db.close();
      return new Response(JSON.stringify({
        success: true,
        role: verifiedRole,
        db_host: db.host,
        db_port: db.port,
        db_name: db.database,
        total_members: Number(rTotal.rows[0]?.cnt || 0)
      }), { headers: corsHeaders });
    }

    // 2. Member / Admin Login
    if (action === 'login') {
      const rawLoginId = String(body.idno || body.usnm || '').trim();
      const pass = String(body.password || body.pswd || '').trim();
      if (!rawLoginId || !pass) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'กรุณากรอกเลขประจำตัวประชาชน 13 หลัก และรหัสผ่าน' }), { headers: corsHeaders });
      }

      let isAdminLogin = false;
      let idno = rawLoginId;
      if (rawLoginId.toLowerCase() === 'admin' && (pass === 'admpasw' || pass === 'jo11032518jo')) {
        idno = '3330100466968';
        isAdminLogin = true;
      } else {
        const cleanedId = cleanCid13(rawLoginId);
        if (cleanedId.length === 13) idno = cleanedId;
      }

      const buildLoginQuery = () => {
        const whereSql = isAdminLogin
          ? `REPLACE(TRIM(m.idno), '-', '') = ${sqlEsc(idno)}`
          : `REPLACE(TRIM(m.idno), '-', '') = ${sqlEsc(idno)} AND m.passc = ${sqlEsc(pass)}`;
        return `
        SELECT m.noman,
               COALESCE(NULLIF(TRIM(d70.fullname), ''), m.nname) AS nname,
               COALESCE(NULLIF(TRIM(d70.bank_account), ''), m.nobank) AS nobank,
               m.idno,
               CASE
                 WHEN d70.current_position IS NOT NULL AND TRIM(d70.current_position) <> ''
                 THEN CASE
                   WHEN d70.current_level IS NOT NULL AND TRIM(d70.current_level) <> ''
                        AND TRIM(d70.current_level) NOT IN ('ยังไม่ได้เลื่อนระดับ', 'ยังไม่ได้ปรับระดับ', 'ไม่มี')
                        AND REPLACE(TRIM(d70.current_position), 'ฏิ', 'ฎิ') NOT LIKE CONCAT('%', REPLACE(TRIM(d70.current_level), 'ฏิ', 'ฎิ'))
                   THEN CONCAT(TRIM(d70.current_position), ' ', TRIM(d70.current_level))
                   ELSE TRIM(d70.current_position)
                 END
                 ELSE m.nposit
               END AS nposit,
               m.noffice, m.passc, m.cbank,
               d70.phone AS d70_phone,
               m.mbphone AS tbmain_phone,
               p.mbphone AS person_phone,
               d70.email AS d70_email,
               m.email AS tbmain_email,
               p.email AS person_email,
               m.chn,
               COALESCE(o.noffice, 'องค์การบริหารส่วนจังหวัดศรีสะเกษ') AS office_name,
               COALESCE(b.namebank, 'ธนาคารกรุงไทย จำกัด(มหาชน)') AS bank_name,
               COALESCE(b.sakhabank, 'สาขาศรีสะเกษ') AS bank_branch,
               COALESCE(NULLIF(TRIM(d70.hname), ''), '') AS d70_hname,
               COALESCE(NULLIF(TRIM(d70.work_group), ''), '') AS work_group,
               COALESCE(NULLIF(TRIM(d70.position_no), ''), '') AS position_no,
               COALESCE(p.hosp1, '') AS hosp1,
               COALESCE(p.tam1, '') AS tam1,
               COALESCE(p.amp1, '') AS amp1
        FROM tbmain m
        LEFT JOIN tboffice o ON m.noffice = o.coff
        LEFT JOIN tbbank b ON LPAD(TRIM(m.cbank), 4, '0') = LPAD(TRIM(b.cbank), 4, '0')
        LEFT JOIN person p ON REPLACE(TRIM(m.idno), '-', '') COLLATE utf8_general_ci = REPLACE(TRIM(p.idno), '-', '') COLLATE utf8_general_ci
        LEFT JOIN personnel_data70 d70 ON REPLACE(TRIM(m.idno), '-', '') COLLATE utf8_general_ci = REPLACE(TRIM(d70.cid), '-', '') COLLATE utf8_general_ci
        WHERE ${whereSql}
        LIMIT 1;
      `;
      };

      // Zero-DDL Login Hot Path (#083): ยิง SELECT ตรงทันที ห้ามรัน ensureData70Table / ensureAdminUsersTable DDL ตอนล็อกอิน (รันเฉพาะเมื่อตารางยังไม่มี)
      let qMember;
      try {
        qMember = await db.query(buildLoginQuery());
      } catch (loginQueryErr) {
        if (/doesn't exist|no such table/i.test(String(loginQueryErr && loginQueryErr.message || ''))) {
          await ensureData70Table(db);
          await ensureAdminUsersTable(db);
          qMember = await db.query(buildLoginQuery());
        } else {
          throw loginQueryErr;
        }
      }

      // Fallback: หากยังไม่พบใน tbmain แต่มีข้อมูลใน personnel_data70 และใช้รหัสผ่านเริ่มต้น #123456# (หรือ Admin Login)
      // ให้ Auto-Sync สร้างแถวใน tbmain อัตโนมัติแล้วเข้าสู่ระบบได้ทันที
      if (qMember.rows.length === 0 && idno.length === 13 && (isAdminLogin || pass === '#123456#')) {
        const qExistMain = await db.query(`SELECT noman FROM tbmain WHERE REPLACE(TRIM(idno), '-', '') = ${sqlEsc(idno)} LIMIT 1;`);
        if (qExistMain.rows.length === 0) {
          const synced = await findOrSyncMemberForAuth(db, idno, { autoSyncToTbmain: true });
          if (synced) {
            qMember = await db.query(buildLoginQuery());
          }
        }
      }

      if (qMember.rows.length === 0) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'เลขประจำตัวประชาชน หรือ รหัสผ่าน ไม่ถูกต้อง!' }), { headers: corsHeaders });
      }

      const member = qMember.rows[0];
      const resolvedMemberPhone = resolveContactPhone(member.d70_phone, member.tbmain_phone, member.person_phone);
      const resolvedEmails = collectValidEmails(member.d70_email, member.tbmain_email, member.person_email);
      member.mbphone = resolvedMemberPhone.digits;
      member.email = resolvedEmails[0] || '';
      delete member.d70_phone;
      delete member.tbmain_phone;
      delete member.person_phone;
      delete member.d70_email;
      delete member.tbmain_email;
      delete member.person_email;
      const adminStatus = await getAdminStatus(db, member.idno);
      member.cid = cleanCid13(member.idno);
      member.idno = member.cid || String(member.idno || '').trim();
      member.is_super_admin = Boolean(member.cid === SUPER_ADMIN_CID);
      member.is_admin = Boolean(member.is_super_admin || adminStatus.isAdmin);
      member.admin_role = member.is_super_admin ? 'super_admin' : (member.is_admin ? 'admin' : 'user');
      member.role = member.admin_role;
      const directorScope = await getDirectorScope(db, member.cid);
      member.is_director = Boolean(directorScope.isDirector);
      member.is_acting_director = Boolean(directorScope.isActing);
      member.director_role_label = directorScope.roleLabel || '';
      member.director_scope = directorScope.isDirector ? {
        is_director: true,
        is_acting: directorScope.isActing,
        role_label: directorScope.roleLabel,
        sml_seq: directorScope.smlSeq,
        hname: directorScope.hname,
        hosp1: directorScope.hosp1
      } : null;
      const authToken = await createAuthToken(member.cid, member.role, context.env);
      member.token = authToken;

      // Fetch all salary months for this member from tbdetail
      const qMonths = await db.query(`
        SELECT d.nauto, d.yy, d.mm, COALESCE(mt.nmonth, '') AS month_name,
               d.daypay, d.notes, d.sumget, d.sumpay, d.sumnet
        FROM tbdetail d
        LEFT JOIN tbmonth mt ON d.mm = mt.mm
        WHERE REPLACE(TRIM(d.idno), '-', '') = ${sqlEsc(member.cid || idno)}
        ORDER BY CAST(d.yy AS UNSIGNED) DESC, CAST(d.mm AS UNSIGNED) DESC;
      `);

      db.close();
      return new Response(JSON.stringify({
        success: true,
        token: authToken,
        role: member.role,
        member,
        months: qMonths.rows
      }), { headers: corsHeaders });
    }

    // 3. Get Single PaySlip Detail (by nauto or yy+mm+idno)
    if (action === 'slip_detail') {
      const nauto = String(body.nauto || url.searchParams.get('nauto') || '').trim();
      const idno = String(body.idno || url.searchParams.get('idno') || '').trim();

      let whereClause = `d.nauto = ${Number(nauto) || 0}`;
      if (idno) {
        whereClause += ` AND d.idno = ${sqlEsc(idno)}`;
      }

      // Zero-DDL Read Hot Path (#083): ยิง SELECT ตรงทันที รัน ensureData70Table เฉพาะกรณีฐานข้อมูลใหม่ยังไม่มีตาราง
      const slipDetailSql = `
        SELECT d.*, COALESCE(mt.nmonth, '') AS month_name,
               COALESCE(NULLIF(TRIM(d70.fullname), ''), m.nname) AS nname,
               CASE
                 WHEN d70.current_position IS NOT NULL AND TRIM(d70.current_position) <> ''
                 THEN CASE
                   WHEN d70.current_level IS NOT NULL AND TRIM(d70.current_level) <> ''
                        AND TRIM(d70.current_level) NOT IN ('ยังไม่ได้เลื่อนระดับ', 'ยังไม่ได้ปรับระดับ', 'ไม่มี')
                        AND REPLACE(TRIM(d70.current_position), 'ฏิ', 'ฎิ') NOT LIKE CONCAT('%', REPLACE(TRIM(d70.current_level), 'ฏิ', 'ฎิ'))
                   THEN CONCAT(TRIM(d70.current_position), ' ', TRIM(d70.current_level))
                   ELSE TRIM(d70.current_position)
                 END
                 ELSE m.nposit
               END AS nposit,
               COALESCE(NULLIF(TRIM(d70.bank_account), ''), NULLIF(TRIM(m.nobank), ''), d.nobank) AS nobank,
               m.noffice, m.cbank,
               COALESCE(o.noffice, 'องค์การบริหารส่วนจังหวัดศรีสะเกษ') AS office_name,
               COALESCE(b.namebank, 'ธนาคารกรุงไทย จำกัด(มหาชน)') AS bank_name,
               COALESCE(b.sakhabank, 'สาขาศรีสะเกษ') AS bank_branch,
               COALESCE(NULLIF(TRIM(d70.hname), ''), '') AS d70_hname,
               COALESCE(NULLIF(TRIM(d70.work_group), ''), '') AS work_group,
               COALESCE(NULLIF(TRIM(d70.position_no), ''), '') AS position_no,
               COALESCE(p.hosp1, '') AS hosp1,
               COALESCE(p.tam1, '') AS tam1,
               COALESCE(p.amp1, '') AS amp1
        FROM tbdetail d
        LEFT JOIN tbmonth mt ON d.mm = mt.mm
        LEFT JOIN tbmain m ON d.idno = m.idno
        LEFT JOIN tboffice o ON m.noffice = o.coff
        LEFT JOIN tbbank b ON LPAD(TRIM(m.cbank), 4, '0') = LPAD(TRIM(b.cbank), 4, '0')
        LEFT JOIN person p ON TRIM(d.idno) COLLATE utf8_general_ci = TRIM(p.idno) COLLATE utf8_general_ci
        LEFT JOIN personnel_data70 d70 ON TRIM(d.idno) COLLATE utf8_general_ci = TRIM(d70.cid) COLLATE utf8_general_ci
        WHERE ${whereClause}
        LIMIT 1;
      `;
      let qDetail;
      try {
        qDetail = await db.query(slipDetailSql);
      } catch (detailErr) {
        if (/doesn't exist|no such table/i.test(String(detailErr && detailErr.message || ''))) {
          await ensureData70Table(db);
          qDetail = await db.query(slipDetailSql);
        } else {
          throw detailErr;
        }
      }

      db.close();
      if (qDetail.rows.length === 0) {
        return new Response(JSON.stringify({ success: false, message: 'ไม่พบข้อมูลใบรับรองการจ่ายเงินเดือนของเดือนที่เลือก' }), { headers: corsHeaders });
      }

      return new Response(JSON.stringify({
        success: true,
        slip: qDetail.rows[0]
      }), { headers: corsHeaders });
    }

    // Helper to normalize Thai mobile phone numbers (e.g. "065-242-4982" or "652424982" -> "0652424982")
    const normPhone = (val) => {
      let d = String(val || '').trim().replace(/[^0-9]/g, '');
      if (d === '0') return '';
      if (d.length === 9 && !d.startsWith('0')) d = '0' + d;
      if (d.length === 11 && d.startsWith('66')) d = '0' + d.slice(2);
      return d;
    };

    const maskPhoneStr = (clean) => {
      if (!clean || clean.length < 9) return 'ยังไม่ได้ลงทะเบียนเบอร์โทรศัพท์';
      if (clean.length === 10) return clean.slice(0, 3) + '-xxx-' + clean.slice(6);
      return clean.slice(0, 2) + 'x-xxx-' + clean.slice(-4);
    };

    const maskEmailStr = (rawEmail) => {
      const clean = String(rawEmail || '').trim();
      if (!clean || !clean.includes('@')) return 'ยังไม่ได้ลงทะเบียนอีเมล';
      const parts = clean.split('@');
      const namePart = parts[0];
      const domPart = parts[1] || '';
      return (namePart.length > 2 ? namePart.slice(0, 2) + '***' : namePart.slice(0, 1) + '***') + '@' + domPart;
    };

    // 3.9 Get Member Contact (ดึงเบอร์โทรศัพท์/อีเมลล่าสุดจากทั้ง tbmain และ personnel_data70 พร้อม Auto-Sync)
    if (action === 'get_member_contact') {
      const idno = cleanCid13(body.idno || body.cid || body.requester_cid || '');
      if (idno.length !== 13) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'กรุณาระบุเลขประจำตัวประชาชน 13 หลักให้ถูกต้อง' }), { headers: corsHeaders });
      }
      const member = await findOrSyncMemberForAuth(db, idno, { autoSyncToTbmain: true });
      db.close();
      if (!member) {
        return new Response(JSON.stringify({ success: false, message: 'ไม่พบเลขประจำตัวประชาชนนี้ในระบบทะเบียนสมาชิก (tbmain / personnel_data70)' }), { headers: corsHeaders });
      }
      return new Response(JSON.stringify({
        success: true,
        idno: member.idno,
        nname: member.nname,
        nposit: member.nposit,
        hname: member.hname,
        mbphone: member.primaryPhone,
        email: member.primaryEmail,
        masked_phone: maskPhoneStr(member.primaryPhone),
        masked_email: maskEmailStr(member.primaryEmail),
        has_phone: member.phones.length > 0,
        has_email: member.emails.length > 0,
        source: member.source,
        auto_synced_tbmain: Boolean(member.autoSyncedToTbmain)
      }), { headers: corsHeaders });
    }

    // 4. Change Password & Update Phone/Email (logged-in user - requires OTP verification via registered phone or email)
    if (action === 'change_password') {
      const idno = cleanCid13(body.idno || body.cid || '');
      const newPass = String(body.new_password || '').trim();
      const otpCode = String(body.otp_code || '').trim();
      const refCode = String(body.ref_code || '').trim();
      const mbphone = body.mbphone !== undefined ? normPhone(body.mbphone) : null;
      const email = body.email !== undefined ? String(body.email).trim() : null;

      if (!idno || idno.length !== 13 || !newPass || newPass.length < 4) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'กรุณากำหนดรหัสผ่านใหม่อย่างน้อย 4 ตัวอักษร' }), { headers: corsHeaders });
      }

      if (!otpCode) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'กรุณากดขอรหัส OTP และกรอกรหัส OTP 6 หลักเพื่อยืนยันตัวตนผ่านหมายเลขโทรศัพท์ก่อนเปลี่ยนรหัสผ่าน' }), { headers: corsHeaders });
      }

      const qOtp = await db.query(`
        SELECT id, expires_at < NOW() AS is_expired
        FROM tb_otp
        WHERE REPLACE(TRIM(idno), '-', '') = ${sqlEsc(idno)} AND otp_code = ${sqlEsc(otpCode)} AND ref_code = ${sqlEsc(refCode)} AND is_used = 0
        ORDER BY id DESC LIMIT 1;
      `);

      if (qOtp.rows.length === 0) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'รหัส OTP 6 หลักไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง' }), { headers: corsHeaders });
      }

      if (Number(qOtp.rows[0].is_expired) === 1) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'รหัส OTP นี้หมดอายุแล้ว (เกิน 5 นาที) กรุณากดขอรหัส OTP ใหม่' }), { headers: corsHeaders });
      }

      const otpId = qOtp.rows[0].id;
      const syncResult = await upsertMemberPasswordInTbmain(db, idno, newPass, { mbphone, email });
      await db.query(`UPDATE tb_otp SET is_used = 1 WHERE id = ${Number(otpId)};`);
      db.close();
      return new Response(JSON.stringify({
        success: true,
        auto_inserted_tbmain: Boolean(syncResult.insertedNewRow),
        message: 'ยืนยันรหัส OTP และบันทึกเปลี่ยนรหัสผ่านใหม่เรียบร้อยแล้ว!'
      }), { headers: corsHeaders });
    }

    // 5. Request OTP via Registered Phone Number OR Registered Email (ค้นหาทั้ง tbmain และ personnel_data70 พร้อม Auto-Sync)
    if (action === 'request_otp') {
      const idno = cleanCid13(body.idno || body.cid || '');
      const rawContact = String(body.contact || body.phone || body.email || '').trim();
      const reqChannel = String(body.channel || (rawContact.includes('@') ? 'email' : 'phone')).trim().toLowerCase();
      const inputPhone = normPhone(body.phone || (reqChannel === 'phone' ? rawContact : ''));
      const inputEmail = String(body.email || (reqChannel === 'email' ? rawContact : '')).trim().toLowerCase();
      const isLoggedIn = Boolean(body.logged_in);

      if (!idno || idno.length !== 13) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'กรุณากรอกเลขประจำตัวประชาชน 13 หลักให้ถูกต้อง' }), { headers: corsHeaders });
      }

      const member = await findOrSyncMemberForAuth(db, idno, { autoSyncToTbmain: true });
      if (!member) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'ไม่พบเลขประจำตัวประชาชนนี้ในระบบทะเบียนสมาชิก (tbmain / personnel_data70)' }), { headers: corsHeaders });
      }

      const regPhones = member.phones || [];
      const regEmails = member.emails || [];
      const regPhone = member.primaryPhone || '';
      const regEmail = member.primaryEmail || '';
      const hasPhone = regPhones.length > 0;
      const hasEmail = regEmails.length > 0;
      const maskedRegPhone = maskPhoneStr(regPhone);
      const maskedRegEmail = maskEmailStr(regEmail);

      let verifyChannel = reqChannel === 'email' ? 'email' : 'phone';
      let targetPhone = regPhone;
      let targetEmail = regEmail;

      if (verifyChannel === 'email') {
        if (hasEmail) {
          if (!inputEmail || !inputEmail.includes('@')) {
            db.close();
            return new Response(JSON.stringify({
              success: false,
              message: `กรุณากรอกอีเมลที่ลงทะเบียนไว้ (${maskedRegEmail}) เพื่อยืนยันตัวตนและรับรหัส OTP`
            }), { headers: corsHeaders });
          }
          const matchedEmail = regEmails.find((em) => em.toLowerCase() === inputEmail);
          if (!matchedEmail) {
            db.close();
            return new Response(JSON.stringify({
              success: false,
              message: `อีเมลที่กรอกไม่ตรงกับอีเมลที่ลงทะเบียนไว้ในระบบ (${maskedRegEmail})`
            }), { headers: corsHeaders });
          }
          targetEmail = matchedEmail;
        } else {
          if (!isLoggedIn) {
            db.close();
            const phoneHint = hasPhone ? ` (ท่านสามารถเลือกยืนยันตัวตนด้วยหมายเลขโทรศัพท์ ${maskedRegPhone} แทนได้ทันที)` : '';
            return new Response(JSON.stringify({
              success: false,
              message: `ไม่พบข้อมูลอีเมลที่ลงทะเบียนไว้สำหรับเลขประชาชนนี้ในระบบ${phoneHint} หรือติดต่อผู้ดูแลระบบเพื่อเพิ่มอีเมล`
            }), { headers: corsHeaders });
          }
          if (!inputEmail || !inputEmail.includes('@')) {
            db.close();
            return new Response(JSON.stringify({
              success: false,
              message: 'กรุณากรอกอีเมลของท่านให้ถูกต้อง (เช่น name@gmail.com) เพื่อลงทะเบียนและรับรหัส OTP'
            }), { headers: corsHeaders });
          }
          targetEmail = inputEmail;
        }
      } else {
        // verifyChannel === 'phone'
        if (hasPhone) {
          if (!inputPhone) {
            db.close();
            return new Response(JSON.stringify({
              success: false,
              message: `กรุณากรอกหมายเลขโทรศัพท์ที่ลงทะเบียนไว้ (${maskedRegPhone}) เพื่อยืนยันตัวตนและรับรหัส OTP`
            }), { headers: corsHeaders });
          }
          const matchedPhone = regPhones.find((ph) => ph === inputPhone);
          if (!matchedPhone) {
            db.close();
            return new Response(JSON.stringify({
              success: false,
              message: `หมายเลขโทรศัพท์ที่กรอกไม่ตรงกับหมายเลขที่ลงทะเบียนไว้ในระบบ (${maskedRegPhone})`
            }), { headers: corsHeaders });
          }
          targetPhone = matchedPhone;
        } else {
          if (!isLoggedIn) {
            db.close();
            const emailHint = hasEmail ? ` (ท่านสามารถเลือกยืนยันตัวตนด้วยอีเมล ${maskedRegEmail} แทนได้ทันที)` : '';
            return new Response(JSON.stringify({
              success: false,
              message: `ไม่พบหมายเลขโทรศัพท์ที่ลงทะเบียนไว้สำหรับเลขประชาชนนี้${emailHint} กรุณาติดต่อผู้ดูแลระบบเพื่อเพิ่มเบอร์โทรศัพท์ในระบบก่อน`
            }), { headers: corsHeaders });
          }
          if (!inputPhone || inputPhone.length < 9) {
            db.close();
            return new Response(JSON.stringify({
              success: false,
              message: 'กรุณากรอกหมายเลขโทรศัพท์มือถือ 10 หลักของท่านเพื่อลงทะเบียนและรับรหัส OTP'
            }), { headers: corsHeaders });
          }
          targetPhone = inputPhone;
        }
      }

      const otpCode = String(Math.floor(100000 + Math.random() * 900000));
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let refCode = '';
      for (let i = 0; i < 4; i++) refCode += chars[Math.floor(Math.random() * chars.length)];

      const otpTargetRecord = verifyChannel === 'email' ? targetEmail : targetPhone;
      await db.query(`
        INSERT INTO tb_otp (idno, mbphone, otp_code, ref_code, created_at, expires_at, is_used)
        VALUES (${sqlEsc(idno)}, ${sqlEsc(otpTargetRecord)}, ${sqlEsc(otpCode)}, ${sqlEsc(refCode)}, NOW(), DATE_ADD(NOW(), INTERVAL 5 MINUTE), 0);
      `);

      // Real SMS / Email Gateway integration
      let smsSent = false;
      let smsStatusDetail = '';
      const smsMsg = `รหัส OTP แก้ไขรหัสผ่านสลิปเงินเดือน อบจ.ศรีสะเกษ คือ ${otpCode} (Ref: ${refCode}) อายุ 5 นาที`;

      if (verifyChannel === 'email') {
        // ยืนยันตัวตนผ่านอีเมล (Email Verification) - ส่งอีเมล OTP จริงผ่าน Google Apps Script / Gmail SMTP / Brevo
        const emResult = await sendOtpEmailViaGateway(db, context, {
          toEmail: targetEmail,
          otpCode,
          refCode,
          memberName: member.nname
        });
        smsSent = emResult.sent;
        smsStatusDetail = emResult.detail;
      } else {
        smsStatusDetail = 'ยังไม่ได้ตั้งค่า SMS Gateway API Key (แสดงรหัส OTP บนหน้าจอแทน)';
        try {
          let provider = context.env?.SMS_PROVIDER || 'thaibulksms';
          let apiKey = context.env?.SMS_API_KEY || '';
          let apiSecret = context.env?.SMS_API_SECRET || '';
          let sender = context.env?.SMS_SENDER || 'SmartSMS';

          const qSmsCfg = await db.query("SELECT provider, api_key, api_secret, sender FROM tb_sms_config WHERE id = 1 LIMIT 1;");
          if (qSmsCfg.rows.length > 0 && qSmsCfg.rows[0].api_key) {
            provider = String(qSmsCfg.rows[0].provider || 'thaibulksms').trim().toLowerCase();
            apiKey = String(qSmsCfg.rows[0].api_key || '').trim();
            apiSecret = String(qSmsCfg.rows[0].api_secret || '').trim();
            sender = String(qSmsCfg.rows[0].sender || 'SmartSMS').trim();
          }

          if (apiKey) {
            if (provider === 'textbee') {
              // TextBee.dev Android SMS Gateway (Free using Android phone SIM)
              // รองรับการใส่หลาย API Key / Device ID คั่นด้วยคอมม่า (,) เพื่อสลับอัตโนมัติเมื่อครบโควตา 50 ข้อความ/วัน
              const intlPhone = targetPhone.startsWith('0') ? '+66' + targetPhone.slice(1) : targetPhone;
              const keyList = apiKey.split(',').map(s => s.trim()).filter(Boolean);
              const devList = apiSecret.split(',').map(s => s.trim()).filter(Boolean);
              let lastStatus = 0;
              for (let kIdx = 0; kIdx < keyList.length; kIdx++) {
                const curKey = keyList[kIdx];
                const curDev = devList[kIdx] || devList[0] || '';
                if (!curKey || !curDev) continue;
                const smsRes = await fetch(`https://api.textbee.dev/api/v1/gateway/devices/${curDev}/send-sms`, {
                  method: 'POST',
                  headers: {
                    'x-api-key': curKey,
                    'Content-Type': 'application/json'
                  },
                  body: JSON.stringify({
                    recipients: [intlPhone],
                    message: smsMsg
                  })
                });
                lastStatus = smsRes.status;
                if (smsRes.ok) {
                  smsSent = true;
                  break;
                }
              }
              if (smsSent) {
                smsStatusDetail = 'ส่ง SMS ผ่านมือถือ Android Gateway (TextBee) สำเร็จ';
              } else if (lastStatus === 429) {
                smsStatusDetail = 'โควตาส่ง SMS ฟรีรายวันของ TextBee ครบ 50 ข้อความ/วันแล้ว (HTTP 429) แสดงรหัส OTP บนหน้าจอแทน';
              } else {
                smsStatusDetail = 'ส่ง SMS ผ่าน TextBee ไม่สำเร็จ (' + lastStatus + ') แสดงรหัส OTP บนหน้าจอแทน';
              }
            } else if (provider === 'smsmkt') {
              // SMSMKT Thailand
              const smsRes = await fetch('https://portal-otp.smsmkt.com/api/send-message', {
                method: 'POST',
                headers: {
                  'api_key': apiKey,
                  'secret_key': apiSecret,
                  'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                  message: smsMsg,
                  phone: targetPhone,
                  sender: sender
                })
              });
              smsSent = smsRes.ok;
              smsStatusDetail = smsSent ? 'ส่ง SMS ผ่าน SMSMKT สำเร็จ' : 'ส่ง SMS ผ่าน SMSMKT ไม่สำเร็จ (' + smsRes.status + ')';
            } else {
              // Default: ThaiBulkSMS API v2
              const auth = btoa(`${apiKey}:${apiSecret}`);
              const smsRes = await fetch('https://api-v2.thaibulksms.com/sms', {
                method: 'POST',
                headers: {
                  'Authorization': `Basic ${auth}`,
                  'Content-Type': 'application/x-www-form-urlencoded'
                },
                body: new URLSearchParams({
                  msisdn: targetPhone,
                  message: smsMsg,
                  sender: sender || 'SmartSMS'
                }).toString()
              });
              smsSent = smsRes.ok;
              smsStatusDetail = smsSent ? 'ส่ง SMS ผ่าน ThaiBulkSMS สำเร็จ' : 'ส่ง SMS ผ่าน ThaiBulkSMS ไม่สำเร็จ (' + smsRes.status + ')';
            }
          }
        } catch (smsErr) {
          smsStatusDetail = 'เกิดข้อผิดพลาดในการส่ง SMS: ' + (smsErr?.message || String(smsErr));
        }
      }

      const maskedEmail = maskEmailStr(targetEmail);
      const maskedPhone = maskPhoneStr(targetPhone);
      const isAdminReq = Boolean(body.is_admin);
      db.close();
      return new Response(JSON.stringify({
        success: true,
        channel: verifyChannel,
        message: verifyChannel === 'email'
          ? `ระบบได้ตรวจสอบอีเมล ${maskedEmail} และสร้างรหัส OTP 6 หลักเรียบร้อยแล้ว กรุณานำรหัสมากรอกยืนยันภายใน 5 นาที`
          : `ระบบได้สร้างรหัส OTP 6 หลัก และส่งไปยังหมายเลขโทรศัพท์ ${maskedPhone} เรียบร้อยแล้ว กรุณานำรหัสมากรอกยืนยันภายใน 5 นาที`,
        ref_code: refCode,
        masked_phone: maskedPhone,
        masked_email: maskedEmail,
        masked_target: verifyChannel === 'email' ? maskedEmail : maskedPhone,
        has_phone: hasPhone,
        has_email: hasEmail,
        mbphone: targetPhone,
        email: targetEmail,
        member_name: member.nname,
        member_position: member.nposit,
        member_hname: member.hname || '',
        source: member.source || 'tbmain',
        auto_synced_tbmain: Boolean(member.autoSyncedToTbmain),
        expires_in_seconds: 300,
        sms_sent: smsSent,
        sms_status: smsStatusDetail,
        fallback_otp: otpCode,
        demo_otp: isAdminReq ? otpCode : undefined
      }), { headers: corsHeaders });
    }

    // 6. Verify OTP & Reset Password (อัปเดต tbmain และหากยังไม่มีแถวใน tbmain ให้ INSERT จาก personnel_data70 ทันที)
    if (action === 'reset_password_otp') {
      const idno = cleanCid13(body.idno || body.cid || '');
      const otpCode = String(body.otp_code || '').trim();
      const refCode = String(body.ref_code || '').trim();
      const newPass = String(body.new_password || '').trim();
      const mbphone = normPhone(body.mbphone);
      const email = String(body.email || '').trim();

      if (!idno || idno.length !== 13) {
        db.close();
        return new Response(JSON.stringify({
          success: false,
          message: 'กรุณากรอกเลขประจำตัวประชาชน 13 หลักให้ถูกต้อง'
        }), { headers: corsHeaders });
      }

      if (!newPass || newPass.length < 4) {
        db.close();
        return new Response(JSON.stringify({
          success: false,
          message: 'กรุณากำหนดรหัสผ่านใหม่อย่างน้อย 4 ตัวอักษร'
        }), { headers: corsHeaders });
      }

      const qOtp = await db.query(`
        SELECT id, expires_at < NOW() AS is_expired
        FROM tb_otp
        WHERE REPLACE(TRIM(idno), '-', '') = ${sqlEsc(idno)} AND otp_code = ${sqlEsc(otpCode)} AND ref_code = ${sqlEsc(refCode)} AND is_used = 0
        ORDER BY id DESC LIMIT 1;
      `);

      if (qOtp.rows.length === 0) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'รหัส OTP 6 หลักไม่ถูกต้อง กรุณาตรวจสอบรหัส OTP ที่ได้รับอีกครั้ง' }), { headers: corsHeaders });
      }

      if (Number(qOtp.rows[0].is_expired) === 1) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'รหัส OTP นี้หมดอายุแล้ว (เกิน 5 นาที) กรุณากดขอรหัส OTP ใหม่' }), { headers: corsHeaders });
      }

      const otpId = qOtp.rows[0].id;
      const syncResult = await upsertMemberPasswordInTbmain(db, idno, newPass, { mbphone, email });
      await db.query(`UPDATE tb_otp SET is_used = 1 WHERE id = ${Number(otpId)};`);

      db.close();
      return new Response(JSON.stringify({
        success: true,
        auto_inserted_tbmain: Boolean(syncResult.insertedNewRow),
        message: 'ยืนยันรหัส OTP และเปลี่ยนรหัสผ่านใหม่สำเร็จเรียบร้อยแล้ว!',
        new_password: newPass
      }), { headers: corsHeaders });
    }

    // 7. Get / Save Email Gateway Configuration (stored in tb_sms_config id = 2)
    if (action === 'get_email_config') {
      const qEm = await db.query("SELECT provider, api_key, api_secret, sender FROM tb_sms_config WHERE id = 2 LIMIT 1;");
      db.close();
      const row = qEm.rows.length > 0 ? qEm.rows[0] : { provider: 'gas', api_key: '', api_secret: '', sender: '' };
      return new Response(JSON.stringify({
        success: true,
        provider: row.provider || 'gas',
        api_key: row.api_key || '',
        api_secret: row.api_secret || '',
        sender: row.sender || ''
      }), { headers: corsHeaders });
    }

    if (action === 'save_email_config') {
      const provider = String(body.provider || 'gas').trim().toLowerCase();
      const apiKey = String(body.api_key || '').trim();
      const apiSecret = String(body.api_secret || '').trim();
      const sender = String(body.sender || 'GmailOTP').trim();
      const testEmail = String(body.test_email || '').trim();

      await db.query(`
        INSERT INTO tb_sms_config (id, provider, api_key, api_secret, sender, updated_at)
        VALUES (2, ${sqlEsc(provider)}, ${sqlEsc(apiKey)}, ${sqlEsc(apiSecret)}, ${sqlEsc(sender)}, NOW())
        ON DUPLICATE KEY UPDATE
          provider = VALUES(provider),
          api_key = VALUES(api_key),
          api_secret = VALUES(api_secret),
          sender = VALUES(sender),
          updated_at = NOW();
      `);

      let testRes = null;
      if (testEmail && testEmail.includes('@') && apiKey) {
        testRes = await sendOtpEmailViaGateway(db, context, {
          toEmail: testEmail,
          otpCode: '123456',
          refCode: 'TEST',
          memberName: 'ทดสอบระบบส่งอีเมล OTP'
        });
      }

      db.close();
      return new Response(JSON.stringify({
        success: true,
        message: testRes
          ? (testRes.sent
              ? `บันทึกตั้งค่าสำเร็จ และส่งอีเมลทดสอบไปยัง ${testEmail} เรียบร้อยแล้ว!`
              : `บันทึกตั้งค่าแล้ว แต่การส่งอีเมลทดสอบไม่สำเร็จ: ${testRes.detail}`)
          : 'บันทึกการตั้งค่าระบบส่งอีเมล (Email Gateway) ลงฐานข้อมูลเรียบร้อยแล้ว!',
        test_sent: testRes ? testRes.sent : undefined,
        test_detail: testRes ? testRes.detail : undefined
      }), { headers: corsHeaders });
    }

    // 8. Sync Phone & Email from table `sheet1` in database `slip` (UPDATE tbmain t SET t.mbphone = sheet1.tel2 WHERE t.idno = sheet1.cid)
    if (action === 'sync_from_sheet1') {
      const qCols = await db.query("SHOW COLUMNS FROM sheet1;");
      const colNames = qCols.rows.map(c => String(c.Field || '').toLowerCase());
      const hasEmailCol = colNames.includes('email');

      const qMatch = await db.query(`
        SELECT COUNT(*) AS cnt
        FROM tbmain t
        INNER JOIN sheet1 s ON TRIM(t.idno) COLLATE utf8_general_ci = TRIM(s.cid) COLLATE utf8_general_ci
        WHERE s.tel2 IS NOT NULL AND TRIM(s.tel2) != '';
      `);
      const matchedCount = qMatch.rows.length > 0 ? Number(qMatch.rows[0].cnt) : 0;

      const emailSetMain = hasEmailCol
        ? ", t.email = CASE WHEN s.email IS NOT NULL AND TRIM(s.email) != '' THEN TRIM(s.email) ELSE t.email END"
        : "";
      const emailSetPerson = hasEmailCol
        ? ", p.email = CASE WHEN s.email IS NOT NULL AND TRIM(s.email) != '' THEN TRIM(s.email) ELSE p.email END"
        : "";

      await db.query(`
        UPDATE tbmain t
        INNER JOIN sheet1 s ON TRIM(t.idno) COLLATE utf8_general_ci = TRIM(s.cid) COLLATE utf8_general_ci
        SET t.mbphone = TRIM(s.tel2)${emailSetMain}
        WHERE s.tel2 IS NOT NULL AND TRIM(s.tel2) != '';
      `);

      await db.query(`
        UPDATE person p
        INNER JOIN sheet1 s ON TRIM(p.idno) COLLATE utf8_general_ci = TRIM(s.cid) COLLATE utf8_general_ci
        SET p.mbphone = TRIM(s.tel2)${emailSetPerson}
        WHERE s.tel2 IS NOT NULL AND TRIM(s.tel2) != '';
      `);

      const qTotalPhone = await db.query("SELECT COUNT(*) AS cnt FROM tbmain WHERE mbphone IS NOT NULL AND TRIM(mbphone) != '' AND TRIM(mbphone) != '0';");
      const totalWithPhone = qTotalPhone.rows.length > 0 ? Number(qTotalPhone.rows[0].cnt) : 0;

      db.close();
      return new Response(JSON.stringify({
        success: true,
        matched_count: matchedCount,
        total_with_phone: totalWithPhone,
        message: `อัปเดตข้อมูลจากตาราง sheet1 ลงตาราง tbmain (และ person) สำเร็จ! พบเลข 13 หลักตรงกัน ${matchedCount} รายการ (ปัจจุบันมีเบอร์โทรใน tbmain รวม ${totalWithPhone} คน)`
      }), { headers: corsHeaders });
    }

    // 9. Batch Update Phone & Email in `tbmain` (and `person`) from Excel / CSV file by checking 13-digit ID (idno)
    if (action === 'sync_contacts_batch') {
      const items = Array.isArray(body.items) ? body.items : [];
      if (items.length === 0) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'ไม่พบข้อมูลรายการสำหรับอัปเดต' }), { headers: corsHeaders });
      }

      // Fetch existing idno set from tbmain for fast verification
      const qAllMain = await db.query("SELECT idno FROM tbmain;");
      const existingIdnos = new Set(qAllMain.rows.map(r => String(r.idno || '').trim()));

      let matchedCount = 0;
      let updatedPhoneCount = 0;
      let updatedEmailCount = 0;
      let notFoundCount = 0;

      for (const item of items) {
        const idno = String(item.idno || '').replace(/[^0-9]/g, '').trim();
        if (idno.length !== 13) continue;

        if (!existingIdnos.has(idno)) {
          notFoundCount++;
          continue;
        }

        matchedCount++;
        const cleanPhone = normPhone(item.mbphone || '');
        const cleanEmail = String(item.email || '').trim();

        const sets = [];
        const pSets = [];
        if (cleanPhone && cleanPhone.length >= 9) {
          sets.push(`mbphone = ${sqlEsc(cleanPhone)}`);
          pSets.push(`mbphone = ${sqlEsc(cleanPhone)}`);
          updatedPhoneCount++;
        }
        if (cleanEmail && cleanEmail.includes('@')) {
          sets.push(`email = ${sqlEsc(cleanEmail)}`);
          pSets.push(`email = ${sqlEsc(cleanEmail)}`);
          updatedEmailCount++;
        }

        if (sets.length > 0) {
          await db.query(`UPDATE tbmain SET ${sets.join(', ')} WHERE idno = ${sqlEsc(idno)};`);
          await db.query(`UPDATE person SET ${pSets.join(', ')} WHERE idno = ${sqlEsc(idno)};`);
        }
      }

      db.close();
      return new Response(JSON.stringify({
        success: true,
        matched_count: matchedCount,
        updated_phone: updatedPhoneCount,
        updated_email: updatedEmailCount,
        not_found: notFoundCount,
        message: `ตรวจสอบเลข 13 หลักและอัปเดตลง tbmain สำเร็จ!\n• ตรงกับฐาน tbmain: ${matchedCount} คน\n• อัปเดตเบอร์โทรศัพท์: ${updatedPhoneCount} คน\n• อัปเดตอีเมล: ${updatedEmailCount} คน\n• ไม่พบเลข 13 หลักใน tbmain: ${notFoundCount} รายการ`
      }), { headers: corsHeaders });
    }

    // ========================================================================
    // 10. ระบบฐานข้อมูลบุคลากร (personnel_data70 - 72/73 คอลัมน์ตามชีต data70)
    // ========================================================================
    if (action === 'get_data70') {
      await ensureData70Table(db);
      await ensureAdminUsersTable(db);
      const requestedCid = cleanCid13(body.cid || url.searchParams.get('cid') || '');
      const requesterCid = extractActorCid(body, url);

      if (requesterCid.length !== 13) {
        db.close();
        return new Response(JSON.stringify({
          success: false,
          code: 'FORBIDDEN',
          message: '⛔ ไม่พบข้อมูลยืนยันตัวตนผู้ใช้งาน (requester_cid) ไม่อนุญาตให้เข้าถึงข้อมูล'
        }), { status: 403, headers: corsHeaders });
      }

      const actorStatus = await getAdminStatus(db, requesterCid);
      // Strict Ownership Enforcement: ผู้ใช้ทั่วไปดูได้เฉพาะตนเอง / ผอ.รพ.สต.หรือรักษาการ ดูได้เฉพาะบุคลากรใน รพ.สต. ที่ตนสังกัด
      let allowedDirectorGet = false;
      if (!actorStatus.isAdmin && requestedCid && requestedCid !== requesterCid) {
        if (bearerAuth && bearerAuth.cid === requesterCid) {
          const dirScope = await getDirectorScope(db, requesterCid);
          if (dirScope.isDirector && await isStaffInDirectorScope(db, requestedCid, dirScope)) {
            allowedDirectorGet = true;
          }
        }
        if (!allowedDirectorGet) {
          db.close();
          return new Response(JSON.stringify({
            success: false,
            code: 'FORBIDDEN',
            message: '⛔ ไม่มีสิทธิ์เข้าถึงข้อมูลของบุคคลอื่น สามารถดูและแก้ไขได้เฉพาะข้อมูลของตนเองหรือบุคลากรใน รพ.สต. ที่ตนเองสังกัดเท่านั้น'
          }), { status: 403, headers: corsHeaders });
        }
      }

      const cid = (actorStatus.isAdmin || allowedDirectorGet) ? (requestedCid || requesterCid) : requesterCid;
      if (cid.length !== 13) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'กรุณาระบุเลขประจำตัวประชาชน 13 หลักให้ถูกต้อง' }), { headers: corsHeaders });
      }

      const qD70 = await db.query(`SELECT * FROM personnel_data70 WHERE cid = ${sqlEsc(cid)} LIMIT 1;`);
      const qMain = await db.query(`
        SELECT m.idno, m.nname, m.nobank, m.nposit,
               COALESCE(m.mbphone, '') AS mbphone, COALESCE(m.email, '') AS email,
               COALESCE(p.mbphone, '') AS person_mbphone,
               COALESCE(p.hosp1, '') AS hosp1, COALESCE(p.tam1, '') AS tam1, COALESCE(p.amp1, '') AS amp1
        FROM tbmain m
        LEFT JOIN person p ON TRIM(m.idno) COLLATE utf8_general_ci = TRIM(p.idno) COLLATE utf8_general_ci
        WHERE REPLACE(TRIM(m.idno), '-', '') = ${sqlEsc(cid)}
        LIMIT 1;
      `);
      const qSlip = await db.query(`
        SELECT money1, money2, money3, money5, money8, money10, money12, exp6
        FROM tbdetail
        WHERE idno = ${sqlEsc(cid)}
        ORDER BY CAST(yy AS UNSIGNED) DESC, CAST(mm AS UNSIGNED) DESC
        LIMIT 1;
      `);

      const fallbackMember = qMain.rows.length > 0 ? { ...qMain.rows[0] } : null;
      if (fallbackMember) {
        const fbPhoneInfo = resolveContactPhone(fallbackMember.mbphone, fallbackMember.person_mbphone, '');
        fallbackMember.mbphone = fbPhoneInfo.formatted;
        delete fallbackMember.person_mbphone;
      }

      let d70Record = null;
      if (qD70.rows.length > 0) {
        d70Record = standardizeData70RecordDates(qD70.rows[0]);
        d70Record.work_group = normalizeWorkGroupNullable(d70Record.work_group);
        d70Record.position_no = formatPositionNumber(d70Record.position_no);
        const mainPhoneRow = qMain.rows.length > 0 ? qMain.rows[0] : null;
        const resolvedD70Phone = resolveContactPhone(d70Record.phone, mainPhoneRow?.mbphone, mainPhoneRow?.person_mbphone);
        d70Record.phone = resolvedD70Phone.formatted;
      }

      db.close();
      return new Response(JSON.stringify({
        success: true,
        exists: qD70.rows.length > 0,
        record: d70Record,
        fallback_member: fallbackMember,
        fallback_slip: qSlip.rows.length > 0 ? qSlip.rows[0] : null
      }), { headers: corsHeaders });
    }

    if (action === 'check_data70_duplicate') {
      await ensureData70Table(db);
      await ensureAdminUsersTable(db);
      const requesterCid = extractActorCid(body, url);
      const cid = cleanCid13(body.cid || '');
      const originalCid = cleanCid13(body.original_cid || '');
      const checkCidConflict = Boolean(body.check_cid_conflict);
      const fullname = normalizeSpaces(body.fullname || '');
      const positionNo = normalizeSpaces(body.position_no || '');

      if (requesterCid.length !== 13) {
        db.close();
        return new Response(JSON.stringify({
          success: false,
          code: 'FORBIDDEN',
          message: '⛔ ไม่พบข้อมูลยืนยันตัวตนผู้ใช้งาน (requester_cid)'
        }), { status: 403, headers: corsHeaders });
      }
      const actorStatus = await getAdminStatus(db, requesterCid);
      if (!actorStatus.isAdmin && cid && cid !== requesterCid) {
        db.close();
        return new Response(JSON.stringify({
          success: false,
          code: 'FORBIDDEN',
          message: '⛔ ไม่มีสิทธิ์ตรวจสอบเลขประจำตัวประชาชนของบุคคลอื่น'
        }), { status: 403, headers: corsHeaders });
      }
      const effectiveCid = actorStatus.isAdmin ? cid : requesterCid;
      const effectiveOrigCid = actorStatus.isAdmin ? originalCid : requesterCid;
      const assumeVacantCid = String(body.assume_vacant_cid || '').trim();

      const { duplicateCid, duplicateName, duplicatePosNo } = await checkData70Duplicates(db, effectiveCid, fullname, positionNo, effectiveOrigCid, actorStatus.isAdmin ? checkCidConflict : false, assumeVacantCid);
      db.close();
      return new Response(JSON.stringify({
        success: true,
        duplicate_cid: duplicateCid,
        duplicate_name: duplicateName,
        duplicate_pos_no: duplicatePosNo
      }), { headers: corsHeaders });
    }

    // ========================================================================
    // ตรวจสอบวงจรเลขตำแหน่ง (หาอัตราว่างใน รพ.สต. เดียวกัน + ตำแหน่งเดียวกัน และคำนวณ MAX+1)
    // ========================================================================
    if (action === 'check_position_lifecycle' || action === 'generate_next_position_no') {
      await ensureData70Table(db);
      await ensureAdminUsersTable(db);
      const requesterCid = extractActorCid(body, url);
      if (requesterCid.length !== 13) {
        db.close();
        return new Response(JSON.stringify({ success: false, code: 'FORBIDDEN', message: '⛔ ไม่พบข้อมูลยืนยันตัวตนผู้ใช้งาน' }), { status: 403, headers: corsHeaders });
      }
      const actorStatus = await getAdminStatus(db, requesterCid);
      const dirScope = !actorStatus.isAdmin ? await getDirectorScope(db, requesterCid) : null;
      const isPrivileged = Boolean(actorStatus.isAdmin || (dirScope && dirScope.isDirector));
      if (action === 'generate_next_position_no' && !isPrivileged) {
        db.close();
        return new Response(JSON.stringify({ success: false, code: 'FORBIDDEN', message: '⛔ เฉพาะผู้ดูแลระบบหรือ ผอ.รพ.สต. เท่านั้น' }), { status: 403, headers: corsHeaders });
      }

      let smlSeq = Number(body.sml_seq || url.searchParams.get('sml_seq') || 0) || 0;
      let hname = normalizeSpaces(body.hname || url.searchParams.get('hname') || '');
      if (!isPrivileged) {
        // ผู้ใช้ทั่วไป (User): อนุญาตให้ตรวจสอบอัตราว่างได้เฉพาะภายใน รพ.สต. ที่ตนเองสังกัดเท่านั้น (ห้ามดูข้าม รพ.สต.)
        const qSelf = await db.query(`SELECT sml_seq, hname FROM personnel_data70 WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(requesterCid)} COLLATE utf8_general_ci LIMIT 1;`);
        if (qSelf.rows && qSelf.rows.length > 0) {
          const selfSeq = Number(qSelf.rows[0].sml_seq || 0) || 0;
          const selfHname = normalizeSpaces(qSelf.rows[0].hname || '');
          if (selfSeq > 0) smlSeq = selfSeq;
          if (selfHname) hname = selfHname;
        } else {
          const qValidM = await db.query(`SELECT 1 AS ok FROM tbmain WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(requesterCid)} COLLATE utf8_general_ci LIMIT 1;`);
          if (!qValidM.rows || qValidM.rows.length === 0) {
            db.close();
            return new Response(JSON.stringify({ success: false, code: 'FORBIDDEN', message: '⛔ ไม่พบสิทธิ์ผู้ใช้งานในระบบสมาชิก' }), { status: 403, headers: corsHeaders });
          }
        }
      }
      const currentPosition = normalizeSpaces(body.current_position || url.searchParams.get('current_position') || '');
      const personnelType = normalizePersonnelType(body.personnel_type || url.searchParams.get('personnel_type') || '', currentPosition);

      const rule = getPositionPrefixRule(currentPosition, personnelType);
      if (!rule) {
        db.close();
        return new Response(JSON.stringify({
          success: true,
          rule: null,
          vacant_matches: [],
          max_running_no: 0,
          next_position_no: '',
          recommendation: 'none',
          message: currentPosition ? `ตำแหน่ง "${currentPosition}" ยังไม่มีรหัส 9 หลักมาตรฐานในตารางถ่ายโอน` : 'กรุณาเลือกตำแหน่งปัจจุบันก่อน'
        }), { headers: corsHeaders });
      }

      const vacantMatches = (smlSeq > 0 || hname)
        ? await findVacantPositionsInHospital(db, smlSeq, hname, currentPosition, personnelType)
        : [];
      const nextInfo = await computeNextPositionNoForRule(db, rule);

      db.close();
      return new Response(JSON.stringify({
        success: true,
        rule,
        vacant_matches: vacantMatches.map((v) => ({
          cid: v.cid,
          seq_no: Number(v.seq_no || 0),
          sml_seq: Number(v.sml_seq || 0),
          hname: v.hname || '',
          work_group: v.work_group || '',
          current_position: v.current_position || '',
          current_level: v.current_level || '',
          position_no: formatPositionNumber(v.position_no || ''),
          employment_status: v.employment_status || '',
          employment_status_date: v.employment_status_date || '',
          employment_status_note: v.employment_status_note || ''
        })),
        max_running_no: nextInfo.maxRun,
        next_running_no: nextInfo.nextRun,
        next_position_no: nextInfo.nextPositionNo,
        recommendation: vacantMatches.length > 0 ? 'assume_vacant' : 'wait_position_no'
      }), { headers: corsHeaders });
    }

    // ========================================================================
    // ออกเลขตำแหน่งแบบกลุ่ม (Sequential MAX+1 / สวมเลขว่างใน รพ.สต. เดียวกันก่อนเสมอ)
    // สำหรับกลุ่มที่ยังไม่มีเลขตำแหน่ง หรือ รพ.สต. ถ่ายโอนมาใหม่ (รองรับ dry_run Preview ก่อนบันทึกจริง)
    // ========================================================================
    if (action === 'batch_assign_position_numbers') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const dryRun = body.dry_run !== false;
      const filterHname = normalizeSpaces(body.hname || url.searchParams.get('hname') || '');
      const filterSmlSeq = Number(body.sml_seq || url.searchParams.get('sml_seq') || 0) || 0;

      const conds = [
        `UPPER(TRIM(cid)) NOT LIKE 'VAC%'`,
        `TRIM(COALESCE(fullname, '')) NOT IN ('', '-', 'ว่าง', 'อัตราว่าง', 'ตำแหน่งว่าง')`,
        `TRIM(COALESCE(fullname, '')) NOT LIKE 'อัตราว่าง%'`,
        `TRIM(COALESCE(fullname, '')) NOT LIKE 'ตำแหน่งว่าง%'`,
        `TRIM(COALESCE(employment_status, '')) NOT IN ('เสียชีวิต', 'ย้ายไปต่างจังหวัด', 'ย้ายไปหน่วยงานอื่น', 'เกษียณอายุ')`,
        `TRIM(COALESCE(personnel_type, 'ข้าราชการ')) IN ('', 'ข้าราชการ', 'ลูกจ้างประจำ')`,
        `TRIM(COALESCE(position_no, '')) IN ('', '-', 'ไม่มี', 'รอเลขตำแหน่ง', 'รอเลขที่ตำแหน่ง')`
      ];
      if (filterSmlSeq > 0) {
        conds.push(`sml_seq = ${filterSmlSeq}`);
      } else if (filterHname) {
        conds.push(`TRIM(hname) COLLATE utf8_general_ci = ${sqlEsc(filterHname)} COLLATE utf8_general_ci`);
      }

      const qWaiting = await db.query(`
        SELECT cid, seq_no, sml_seq, sml_size, hname, fullname,
               current_position, current_level, work_group, position_no, personnel_type
        FROM personnel_data70
        WHERE ${conds.join(' AND ')};
      `);

      // เรียงลำดับตามมาตรฐานกลาง: ชื่อ/รหัส รพ.สต. -> ผอ.รพ.สต. ขึ้นลำดับแรก -> กลุ่มงาน
      const waitingSorted = sortPersonnelForReport(qWaiting.rows || []);

      // โหลดรายการ "อัตราว่าง" ทั้งหมดในระบบ (เฉพาะข้าราชการ/ลูกจ้างประจำ เพื่อใช้สวมเลขว่างเฉพาะ รพ.สต. เดียวกันและตำแหน่งเดียวกันก่อนเสมอ)
      const qAllVacant = await db.query(`
        SELECT cid, sml_seq, hname, fullname, current_position, current_level, work_group, position_no, personnel_type, employment_status
        FROM personnel_data70
        WHERE TRIM(COALESCE(position_no, '')) <> ''
          AND TRIM(COALESCE(position_no, '')) <> '-'
          AND TRIM(COALESCE(position_no, '')) <> 'รอเลขตำแหน่ง'
          AND TRIM(COALESCE(personnel_type, 'ข้าราชการ')) IN ('', 'ข้าราชการ', 'ลูกจ้างประจำ')
          AND (
            UPPER(TRIM(cid)) LIKE 'VAC%'
            OR TRIM(COALESCE(fullname, '')) IN ('', '-', 'ว่าง', 'อัตราว่าง', 'ตำแหน่งว่าง')
            OR TRIM(COALESCE(fullname, '')) LIKE 'อัตราว่าง%'
            OR TRIM(COALESCE(fullname, '')) LIKE 'ตำแหน่งว่าง%'
            OR TRIM(COALESCE(employment_status, '')) IN ('เสียชีวิต', 'ย้ายไปต่างจังหวัด', 'เกษียณอายุ', 'ย้ายไปหน่วยงานอื่น')
          )
        ORDER BY position_no ASC;
      `);

      const vacantPool = (qAllVacant.rows || []).filter((v) => !isTempMaintenanceType(normalizePersonnelType(v.personnel_type, v.current_position))).map((v) => {
        const stdNo = formatPositionNumber(v.position_no || '');
        const parts = extractPositionNoParts(stdNo);
        const vRule = getPositionPrefixRule(v.current_position, v.personnel_type);
        return {
          ...v,
          std_position_no: stdNo,
          digits9: parts.digits9 || (vRule ? vRule.digits9 : ''),
          consumed: false
        };
      });

      // แผนที่เลขรันสูงสุด (MAX) ของแต่ละรหัส 9 หลักทั่วทั้งระบบ (นับรวมทั้งผู้มีตัวตนและอัตราว่าง)
      const maxMap = await buildMaxRunningMapByDigits9(db);

      const items = [];
      const skipped = [];
      let assumeVacantCount = 0;
      let maxPlus1Count = 0;
      let skippedTempPksCount = 0;

      // นับจำนวนบุคลากรประเภท 3 (พ.ก.ส.) และประเภท 4 (ลูกจ้างชั่วคราวเงินบำรุง) ที่ถูกข้ามตามกฎ Bulk Safeguard
      try {
        const qTempCnt = await db.query(`
          SELECT COUNT(*) AS cnt FROM personnel_data70
          WHERE (personnel_type LIKE '%พนักงานกระทรวง%' OR personnel_type LIKE '%พ.ก.ส%' OR personnel_type LIKE '%ลูกจ้างชั่วคราว%' OR personnel_type LIKE '%เงินบำรุง%')
          ${filterSmlSeq > 0 ? `AND sml_seq = ${filterSmlSeq}` : (filterHname ? `AND TRIM(hname) COLLATE utf8_general_ci = ${sqlEsc(filterHname)} COLLATE utf8_general_ci` : '')};
        `);
        skippedTempPksCount = Number(qTempCnt.rows?.[0]?.cnt || 0);
      } catch (_) {}

      for (const person of waitingSorted) {
        const ptype = normalizePersonnelType(person.personnel_type, person.current_position);
        // กฎป้องกัน (Bulk Position Numbering Safeguard): ข้ามบุคลากรประเภท 3 (พ.ก.ส.) และประเภท 4 (ลูกจ้างชั่วคราวเงินบำรุง) เสมอ
        if (isTempMaintenanceType(ptype)) {
          skippedTempPksCount++;
          continue;
        }
        const rule = getPositionPrefixRule(person.current_position, ptype);
        if (!rule) {
          skipped.push({
            cid: cleanCid13(person.cid),
            sml_seq: Number(person.sml_seq || 0),
            hname: normalizeSpaces(person.hname || ''),
            work_group: normalizeSpaces(person.work_group || ''),
            fullname: normalizeSpaces(person.fullname || ''),
            current_position: normalizeSpaces(person.current_position || ''),
            reason: person.current_position ? `ตำแหน่ง "${person.current_position}" ไม่มีรหัส 9 หลักในตารางมาตรฐานถ่ายโอน` : 'ยังไม่ได้ระบุตำแหน่งปัจจุบัน'
          });
          continue;
        }

        const pSml = Number(person.sml_seq || 0) || 0;
        const pHname = normalizeSpaces(person.hname || '');

        // กฎข้อ 3: ตรวจสอบอัตราว่างใน รพ.สต. เดียวกันและตำแหน่งเดียวกันก่อนเสมอ (ห้ามข้าม รพ.สต.)
        const matchVac = vacantPool.find((v) => {
          if (v.consumed) return false;
          const sameHosp = (pSml > 0 && Number(v.sml_seq || 0) === pSml)
            || (pHname && normalizeSpaces(v.hname || '') === pHname);
          if (!sameHosp) return false;
          return v.digits9 && v.digits9 === rule.digits9;
        });

        if (matchVac) {
          matchVac.consumed = true;
          assumeVacantCount++;
          items.push({
            cid: cleanCid13(person.cid),
            sml_seq: pSml,
            hname: pHname,
            work_group: normalizeSpaces(person.work_group || ''),
            fullname: normalizeSpaces(person.fullname || ''),
            current_position: normalizeSpaces(person.current_position || ''),
            current_level: normalizeSpaces(person.current_level || ''),
            prefix: rule.prefix,
            mode: 'ASSUME_VACANT',
            mode_label: 'สวมเลขว่างเดิม (รพ.สต. เดียวกัน)',
            assumed_vacant_cid: matchVac.cid,
            assigned_position_no: matchVac.std_position_no
          });
        } else {
          const prevMax = maxMap.get(rule.digits9) || 0;
          const nextRun = prevMax + 1;
          maxMap.set(rule.digits9, nextRun);
          const newPosNo = formatStandardPositionNo(rule, nextRun);
          maxPlus1Count++;
          items.push({
            cid: cleanCid13(person.cid),
            sml_seq: pSml,
            hname: pHname,
            work_group: normalizeSpaces(person.work_group || ''),
            fullname: normalizeSpaces(person.fullname || ''),
            current_position: normalizeSpaces(person.current_position || ''),
            current_level: normalizeSpaces(person.current_level || ''),
            prefix: rule.prefix,
            mode: 'MAX_PLUS_1',
            mode_label: `ออกเลขใหม่ต่อเนื่อง (MAX+1 = ${String(nextRun).padStart(3, '0')})`,
            assumed_vacant_cid: '',
            assigned_position_no: newPosNo
          });
        }
      }

      if (!dryRun && items.length > 0) {
        const nowThBatch = new Date(Date.now() + (7 * 60 * 60 * 1000));
        const batchBeDate = `${nowThBatch.getUTCFullYear() + 543}-${String(nowThBatch.getUTCMonth() + 1).padStart(2, '0')}-${String(nowThBatch.getUTCDate()).padStart(2, '0')}`;
        for (const it of items) {
          let histEntry = `[${batchBeDate}] ออกเลขใหม่ (ขยายกรอบ/ถ่ายโอนใหม่): ${it.assigned_position_no}`;
          if (it.mode === 'ASSUME_VACANT' && it.assumed_vacant_cid && it.assumed_vacant_cid !== it.cid) {
            histEntry = `[${batchBeDate}] สวมเลขว่างใน รพ.สต. เดียวกัน (${it.assigned_position_no})`;
            await db.query(`DELETE FROM personnel_data70 WHERE cid = ${sqlEsc(it.assumed_vacant_cid)};`);
          }
          await db.query(`
            UPDATE personnel_data70
            SET position_no = ${sqlEsc(it.assigned_position_no)},
                position_history = CASE
                  WHEN TRIM(COALESCE(position_history, '')) = '' THEN ${sqlEsc(histEntry)}
                  ELSE CONCAT(position_history, ' | ', ${sqlEsc(histEntry)})
                END
            WHERE cid = ${sqlEsc(it.cid)};
          `);
        }

        const actorDisplayName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
        const sampleSummary = items.slice(0, 8).map((it) => `${it.fullname} -> ${it.assigned_position_no} (${it.mode})`).join(' ; ');
        await writeAuditLog(db, {
          actorCid: auth.adminCid,
          actorName: actorDisplayName,
          actorRole: auth.status?.role || 'admin',
          actionType: 'BATCH_ASSIGN_POSITION_NO',
          targetCid: 'BATCH',
          targetName: filterHname || 'ทุก รพ.สต. ที่รอเลขตำแหน่ง',
          changedFields: `ออกเลขตำแหน่งแบบกลุ่มรวม ${items.length} ราย (สวมเลขว่างเดิม ${assumeVacantCount} ราย | ออกเลขใหม่ MAX+1 จำนวน ${maxPlus1Count} ราย | ข้าม ${skipped.length} ราย) | ตัวอย่าง: ${sampleSummary}`.slice(0, 1000),
          ipAddress: clientIp
        });
      }

      db.close();
      return new Response(JSON.stringify({
        success: true,
        dry_run: dryRun,
        filter_hname: filterHname,
        total_waiting: waitingSorted.length,
        assigned_count: items.length,
        assume_vacant_count: assumeVacantCount,
        max_plus_1_count: maxPlus1Count,
        skipped_count: skipped.length,
        skipped_temp_pks_count: skippedTempPksCount,
        items,
        skipped,
        message: dryRun
          ? `ตรวจสอบพบผู้รอเลขตำแหน่ง ${waitingSorted.length} ราย (พร้อมออกเลข ${items.length} ราย: สวมเลขว่าง ${assumeVacantCount} + ออกเลขใหม่ MAX+1 ${maxPlus1Count} | ข้าม ${skipped.length} ราย | ข้าม พ.ก.ส./ลูกจ้างชั่วคราว ${skippedTempPksCount} ราย)`
          : `ออกเลขตำแหน่งแบบกลุ่มสำเร็จ ${items.length} ราย (สวมเลขว่างเดิม ${assumeVacantCount} ราย + ออกเลขใหม่ต่อเนื่อง MAX+1 จำนวน ${maxPlus1Count} ราย | ข้าม พ.ก.ส./ลูกจ้างชั่วคราว ${skippedTempPksCount} ราย)`
      }), { headers: corsHeaders });
    }

    // ========================================================================
    // รันเลขตำแหน่งใหม่ "เจ้าพนักงานการเงินและบัญชี" เริ่มต้นที่ 55-1-06-4201-012(ถ) ต่อเนื่อง +1
    // และออกเลขตำแหน่งอัตโนมัติให้อัตราว่างที่ยังไม่มีเลขตำแหน่งทั่วทั้ง 145+ รพ.สต. (#066)
    // รองรับ phase = 'renumber_4201' และ phase = 'assign_blank_vacants' (แบ่งช่วง seq_from..seq_to)
    // ========================================================================
    if (action === 'renumber_4201_and_assign_vacant_numbers') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureManpowerFrameworkTable(db);
      await ensureManpowerReplacedPositionsTable(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const dryRun = body.dry_run !== false;
      const phase = String(body.phase || 'renumber_4201').trim();
      const seqFrom = Number(body.seq_from || 1) || 1;
      const seqTo = Number(body.seq_to || 999) || 999;
      const startAt4201 = Math.max(12, Number(body.start_at || 12) || 12);
      const todayBe = getTodayBeIsoStr();

      // โหลดชุด VAC CID ที่มีอยู่แล้ว + max seq_no + ขนาด S/M/L ต่อ รพ.สต.
      const qMeta = await db.query(`
        SELECT MAX(seq_no) AS max_seq FROM personnel_data70;
      `);
      let nextSeqNo = Number(qMeta.rows?.[0]?.max_seq || 0) + 1;

      const qSizes = await db.query(`
        SELECT sml_seq, COUNT(*) AS cnt
        FROM manpower_framework
        WHERE sml_seq >= 1
        GROUP BY sml_seq;
      `);
      const sizeBySeq = new Map();
      for (const r of (qSizes.rows || [])) {
        const c = Number(r.cnt || 0);
        sizeBySeq.set(Number(r.sml_seq), c >= 14 ? 'L' : (c >= 12 ? 'M' : 'S'));
      }

      const qExistVacCids = await db.query(`SELECT cid FROM personnel_data70 WHERE UPPER(TRIM(cid)) LIKE 'VAC%';`);
      const usedVacCidSet = new Set((qExistVacCids.rows || []).map((r) => String(r.cid || '').trim()));
      const tsBase = String(Date.now()).slice(-6);
      let vacGenCounter = 1;
      const allocVacCid = () => {
        while (vacGenCounter < 99999) {
          const cand = `VAC${tsBase}${String(vacGenCounter++).padStart(4, '0')}`;
          if (!usedVacCidSet.has(cand)) {
            usedVacCidSet.add(cand);
            return cand;
          }
        }
        return `VAC${String(Date.now()).slice(-10)}`;
      };

      if (phase === 'restore_positions') {
        const items = Array.isArray(body.items) ? body.items : [];
        if (items.length === 0) {
          db.close();
          return new Response(JSON.stringify({ success: false, message: 'ไม่มีรายการ items สำหรับคืนค่าเลขตำแหน่ง' }), { status: 400, headers: corsHeaders });
        }
        await db.query('START TRANSACTION;');
        try {
          for (const it of items) {
            const c = cleanCid13(it.cid || '');
            const pno = formatPositionNumber(it.position_no || '');
            if (c.length !== 13 || !pno) continue;
            const qCur = await db.query(`SELECT position_history FROM personnel_data70 WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(c)} COLLATE utf8_general_ci LIMIT 1;`);
            const rawHist = String(qCur.rows?.[0]?.position_history || '');
            const cleanedHist = rawHist
              .split('\n')
              .filter((ln) => !ln.includes('รันเลขตำแหน่งเจ้าพนักงานการเงินและบัญชีใหม่ต่อเนื่องจาก 55-1-06-4201-012(ถ)'))
              .join('\n')
              .trim();
            await db.query(`
              UPDATE personnel_data70
              SET position_no = ${sqlEsc(pno)},
                  position_history = ${sqlEsc(cleanedHist)}
              WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(c)} COLLATE utf8_general_ci;
            `);
            await db.query(`
              UPDATE manpower_framework
              SET new_position_no = ${sqlEsc(pno)},
                  old_position_no = ${sqlEsc(pno)}
              WHERE TRIM(assigned_cid) COLLATE utf8_general_ci = ${sqlEsc(c)} COLLATE utf8_general_ci;
            `);
          }
          await db.query('COMMIT;');
        } catch (txErr) {
          try { await db.query('ROLLBACK;'); } catch (_) {}
          db.close();
          return new Response(JSON.stringify({ success: false, message: 'คืนค่าเลขตำแหน่งไม่สำเร็จ: ' + txErr.message }), { status: 500, headers: corsHeaders });
        }
        db.close();
        return new Response(JSON.stringify({ success: true, phase: 'restore_positions', restored_count: items.length }), { headers: corsHeaders });
      }

      if (phase === 'renumber_4201') {
        const qMf4201 = await db.query(`
          SELECT id, sml_seq, hname, work_group, slot_order,
                 old_position_no, new_position_no, framework_position, framework_level,
                 assigned_cid, acting_note, remark
          FROM manpower_framework
          WHERE sml_seq >= 1
            AND framework_position LIKE '%การเงินและบัญชี%'
          ORDER BY sml_seq ASC, slot_order ASC, id ASC;
        `);
        const mfRows = qMf4201.rows || [];

        const qD70Fin = await db.query(`
          SELECT cid, sml_seq, hname, fullname, current_position, current_level, work_group, position_no, position_history, personnel_type
          FROM personnel_data70
          WHERE current_position LIKE '%การเงินและบัญชี%'
             OR position_no LIKE '%4201%';
        `);
        const d70FinRows = qD70Fin.rows || [];
        const d70ByCid = new Map();
        const d70VacBySeq = new Map();
        for (const r of d70FinRows) {
          const rawCid = String(r.cid || '').trim();
          const c13 = cleanCid13(rawCid);
          if (c13.length === 13 && !isVacantPersonnelRow(r)) {
            d70ByCid.set(c13, r);
          } else if (rawCid.toUpperCase().startsWith('VAC') || isVacantPersonnelRow(r)) {
            const s = Number(r.sml_seq || 0);
            if (!d70VacBySeq.has(s)) d70VacBySeq.set(s, []);
            d70VacBySeq.get(s).push({ ...r, raw_cid: rawCid, _consumed: false });
          }
        }

        const rule4201 = POSITION_PREFIX_RULES.find((r) => r.digits9 === '551064201');
        let runNum = startAt4201;
        const planItems = [];
        const mfUpdates = [];
        const d70OccUpdates = [];
        const d70VacUpdates = [];
        const d70VacInserts = [];

        for (const sl of mfRows) {
          const newPosNo = formatStandardPositionNo(rule4201, runNum++);
          const prevPosNo = formatPositionNumber(sl.new_position_no || sl.old_position_no || '');
          const assignedCid = cleanCid13(sl.assigned_cid || '');
          const seq = Number(sl.sml_seq || 0);
          const sz = sizeBySeq.get(seq) || 'S';
          const isOcc = assignedCid.length === 13;

          mfUpdates.push({
            id: Number(sl.id),
            newPosNo,
            oldPosNo: prevPosNo || newPosNo
          });

          if (isOcc) {
            const pRow = d70ByCid.get(assignedCid);
            const oldNoReal = formatPositionNumber((pRow && pRow.position_no) || prevPosNo || '');
            const histNote = `[${todayBe}] รันเลขตำแหน่งเจ้าพนักงานการเงินและบัญชีใหม่ต่อเนื่องจาก 55-1-06-4201-012(ถ): เดิม ${oldNoReal || '-'} → ใหม่ ${newPosNo}`;
            const nextHist = appendPositionHistoryText(pRow ? pRow.position_history : '', histNote);
            d70OccUpdates.push({
              cid: assignedCid,
              fullname: normalizeSpaces((pRow && pRow.fullname) || ''),
              oldPosNo: oldNoReal,
              newPosNo,
              nextHist
            });
            planItems.push({ sml_seq: seq, hname: sl.hname, type: 'OCCUPIED', fullname: normalizeSpaces((pRow && pRow.fullname) || assignedCid), old_pos: oldNoReal, new_pos: newPosNo });
          } else {
            const pool = d70VacBySeq.get(seq) || [];
            const prevKey = normalizePositionNoKey(prevPosNo);
            let matchVac = pool.find((v) => !v._consumed && prevKey && normalizePositionNoKey(v.position_no) === prevKey);
            if (!matchVac) matchVac = pool.find((v) => !v._consumed);
            if (matchVac) {
              matchVac._consumed = true;
              const histNote = `[${todayBe}] รันเลขตำแหน่งเจ้าพนักงานการเงินและบัญชีใหม่ต่อเนื่องจาก 55-1-06-4201-012(ถ): เดิม ${formatPositionNumber(matchVac.position_no || '') || '-'} → ใหม่ ${newPosNo} (คงเลขไว้จนกว่าจะมีผู้ครองตำแหน่ง)`;
              d70VacUpdates.push({
                cid: matchVac.raw_cid,
                newPosNo,
                work_group: sl.work_group || 'กลุ่มบริหารสาธารณสุข',
                sml_size: sz,
                nextHist: appendPositionHistoryText(matchVac.position_history, histNote)
              });
            } else {
              const newVacCid = allocVacCid();
              const histNote = `[${todayBe}] ออกเลขตำแหน่งเจ้าพนักงานการเงินและบัญชีต่อเนื่องจาก 55-1-06-4201-012(ถ) → ${newPosNo} (คงเลขไว้จนกว่าจะมีผู้ครองตำแหน่ง)`;
              d70VacInserts.push({
                seq_no: nextSeqNo++,
                sml_seq: seq,
                hname: normalizeSpaces(sl.hname || ''),
                sml_size: sz,
                cid: newVacCid,
                work_group: sl.work_group || 'กลุ่มบริหารสาธารณสุข',
                current_position: 'เจ้าพนักงานการเงินและบัญชี',
                current_level: normalizeSpaces(sl.framework_level || 'ปง./ชง.'),
                position_no: newPosNo,
                position_history: histNote,
                remark: 'อัตราว่างตามกรอบโครงสร้าง 2570 (คงเลขตำแหน่งไว้จนกว่าจะมีผู้ครองตำแหน่ง)'
              });
            }
            planItems.push({ sml_seq: seq, hname: sl.hname, type: 'VACANT', fullname: 'อัตราว่าง', old_pos: prevPosNo || '-', new_pos: newPosNo });
          }
        }

        // แถว VAC... ของ 4201 ที่ซ้ำซ้อน/ไม่ถูกใช้งานใน personnel_data70 -> ล้างออกให้สะอาด
        const staleVacCidsToDelete = [];
        for (const pool of d70VacBySeq.values()) {
          for (const v of pool) {
            if (!v._consumed && v.raw_cid.toUpperCase().startsWith('VAC')) {
              staleVacCidsToDelete.push(v.raw_cid);
            }
          }
        }

        if (!dryRun) {
          await db.query('START TRANSACTION;');
          try {
            // 1. Batch UPDATE manpower_framework ด้วย CASE WHEN id
            for (let i = 0; i < mfUpdates.length; i += 60) {
              const chunk = mfUpdates.slice(i, i + 60);
              const ids = chunk.map((u) => u.id).join(',');
              const newCase = chunk.map((u) => `WHEN ${u.id} THEN ${sqlEsc(u.newPosNo)}`).join(' ');
              const oldCase = chunk.map((u) => `WHEN ${u.id} THEN ${sqlEsc(u.oldPosNo)}`).join(' ');
              await db.query(`
                UPDATE manpower_framework
                SET new_position_no = CASE id ${newCase} END,
                    old_position_no = CASE id ${oldCase} END
                WHERE id IN (${ids});
              `);
            }
            // 2. UPDATE บุคลากรที่มีตัวตนจริงใน personnel_data70 (เช่น 119. บ้านหัวเหล่า, 124. บ้านแก)
            for (const ou of d70OccUpdates) {
              await db.query(`
                UPDATE personnel_data70
                SET position_no = ${sqlEsc(ou.newPosNo)},
                    position_history = ${sqlEsc(ou.nextHist)}
                WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(ou.cid)} COLLATE utf8_general_ci;
              `);
            }
            // 3. Batch UPDATE แถว VAC... เดิมใน personnel_data70
            for (let i = 0; i < d70VacUpdates.length; i += 50) {
              const chunk = d70VacUpdates.slice(i, i + 50);
              const cids = chunk.map((u) => sqlEsc(u.cid)).join(',');
              const posCase = chunk.map((u) => `WHEN ${sqlEsc(u.cid)} THEN ${sqlEsc(u.newPosNo)}`).join(' ');
              const wgCase = chunk.map((u) => `WHEN ${sqlEsc(u.cid)} THEN ${sqlEsc(u.work_group)}`).join(' ');
              const szCase = chunk.map((u) => `WHEN ${sqlEsc(u.cid)} THEN ${sqlEsc(u.sml_size)}`).join(' ');
              const histCase = chunk.map((u) => `WHEN ${sqlEsc(u.cid)} THEN ${sqlEsc(u.nextHist)}`).join(' ');
              await db.query(`
                UPDATE personnel_data70
                SET position_no = CASE cid ${posCase} END,
                    current_position = 'เจ้าพนักงานการเงินและบัญชี',
                    work_group = CASE cid ${wgCase} END,
                    sml_size = CASE cid ${szCase} END,
                    facility_size = CASE cid ${szCase} END,
                    position_history = CASE cid ${histCase} END
                WHERE cid IN (${cids});
              `);
            }
            // 4. Multi-Row INSERT แถว VAC... ใหม่ของ 4201 ลง personnel_data70 เพื่อคงเลขไว้จนกว่าจะมีผู้ครองตำแหน่ง
            for (let i = 0; i < d70VacInserts.length; i += 40) {
              const vals = d70VacInserts.slice(i, i + 40).map((ins) => `(
                ${ins.seq_no}, ${ins.sml_seq}, ${sqlEsc(ins.hname)}, ${sqlEsc(ins.sml_size)}, ${sqlEsc(ins.sml_size)},
                ${sqlEsc(ins.cid)}, '', 'อัตราว่าง', '', '',
                ${sqlEsc(ins.current_position)}, ${sqlEsc(ins.current_level)}, ${sqlEsc(ins.work_group)},
                ${sqlEsc(ins.position_no)}, ${sqlEsc(ins.position_history)}, '', '',
                0, 0, 0, 0, 0, 0, 0,
                'ไม่เป็น', 0, 0, 0, 'ไม่ได้เป็นสมาชิกสหกรณ์',
                '', '', '', '', '',
                '', ${sqlEsc(todayBe)}, ${sqlEsc(ins.remark)},
                'ข้าราชการ', '', '', '', ''
              )`).join(',');
              await db.query(`
                INSERT INTO personnel_data70 (
                  seq_no, sml_seq, hname, sml_size, facility_size, cid, bank_account, fullname, birth_date, transfer_date,
                  current_position, current_level, work_group, position_no, position_history, edu_degree, edu_major,
                  salary, allowance, position_allowance, pts_allowance, psr_allowance, house_rent, child_tuition,
                  gpf_member, gpf_amount, ch11_allowance, total_income, coop_member,
                  first_appoint_date, first_position, first_level,
                  phone, email,
                  employment_status, employment_status_date, employment_status_note,
                  personnel_type, contract_type, wage_pay_type, contract_start_date, contract_end_date
                ) VALUES ${vals};
              `);
            }
            // 5. ล้างแถว VAC... 4201 ซ้ำซ้อนที่ไม่ถูกใช้งาน
            if (staleVacCidsToDelete.length > 0) {
              for (let i = 0; i < staleVacCidsToDelete.length; i += 50) {
                const delList = staleVacCidsToDelete.slice(i, i + 50).map((c) => sqlEsc(c)).join(',');
                await db.query(`DELETE FROM personnel_data70 WHERE cid IN (${delList});`);
              }
            }
            await db.query('COMMIT;');
          } catch (txErr) {
            try { await db.query('ROLLBACK;'); } catch (_) {}
            db.close();
            return new Response(JSON.stringify({ success: false, message: 'รันเลข 4201 ไม่สำเร็จ (Rollback แล้ว): ' + txErr.message }), { status: 500, headers: corsHeaders });
          }

          const actorDisplayName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
          await writeAuditLog(db, {
            actorCid: auth.adminCid,
            actorName: actorDisplayName,
            actorRole: auth.status?.role || 'admin',
            actionType: 'RENUMBER_4201_SEQUENTIAL',
            targetCid: 'ALL_4201',
            targetName: `รันเลขเจ้าพนักงานการเงินและบัญชีใหม่ ${mfUpdates.length} อัตรา (55-1-06-4201-${String(startAt4201).padStart(3, '0')}(ถ) ถึง ${formatStandardPositionNo(rule4201, runNum - 1)})`,
            changedFields: d70OccUpdates.map((o) => `${o.fullname}: ${o.oldPosNo}->${o.newPosNo}`).join(' | ').slice(0, 1000),
            ipAddress: clientIp
          });
        }

        db.close();
        return new Response(JSON.stringify({
          success: true,
          phase: 'renumber_4201',
          dry_run: dryRun,
          total_4201_slots: mfUpdates.length,
          range_start: formatStandardPositionNo(rule4201, startAt4201),
          range_end: mfUpdates.length > 0 ? formatStandardPositionNo(rule4201, runNum - 1) : '',
          occupied_updated: d70OccUpdates,
          vacant_updated_count: d70VacUpdates.length,
          vacant_inserted_count: d70VacInserts.length,
          stale_vacant_deleted_count: staleVacCidsToDelete.length,
          sample_items: planItems.slice(0, 15)
        }), { headers: corsHeaders });
      }

      if (phase === 'assign_blank_vacants') {
        // สร้าง maxMap จากทั้ง personnel_data70 + manpower_framework + manpower_replaced_positions (ป้องกันชนเลขเก่าที่พักไว้!)
        const maxMap = await buildMaxRunningMapByDigits9(db);
        try {
          const qArch = await db.query(`SELECT old_position_no FROM manpower_replaced_positions WHERE TRIM(COALESCE(old_position_no, '')) <> '';`);
          for (const r of (qArch.rows || [])) {
            const p = extractPositionNoParts(formatPositionNumber(r.old_position_no || ''));
            if (!p.isEmpty && p.digits9 && p.runNum !== null && p.runNum >= 0 && p.runNum < 1000) {
              const prev = maxMap.get(p.digits9) || 0;
              if (p.runNum > prev) maxMap.set(p.digits9, p.runNum);
            }
          }
        } catch (_) {}

        const qBlankMf = await db.query(`
          SELECT id, sml_seq, hname, work_group, slot_order,
                 old_position_no, new_position_no, framework_position, framework_level,
                 assigned_cid, acting_note, remark
          FROM manpower_framework
          WHERE sml_seq BETWEEN ${seqFrom} AND ${seqTo}
            AND TRIM(COALESCE(assigned_cid, '')) = ''
          ORDER BY sml_seq ASC, slot_order ASC, id ASC;
        `);
        const blankRows = (qBlankMf.rows || []).filter((r) => !isValidOfficialPositionNo(r.new_position_no || ''));

        const defaultDirectorRule = POSITION_PREFIX_RULES.find((r) => r.digits9 === '551063617');
        const mfUpdates = [];
        const d70VacInserts = [];
        const assignedItems = [];
        const skippedItems = [];

        for (const sl of blankRows) {
          const posName = normalizeSpaces(sl.framework_position || '');
          let rule = getPositionPrefixRule(posName, 'ข้าราชการ');
          if (!rule && (/ผู้อำนวยการ|ผอ\./.test(posName) || normalizeFrameworkWorkGroup(sl.work_group || '') === 'ผอ.รพ.สต.')) {
            rule = defaultDirectorRule;
          }
          if (!rule) {
            skippedItems.push({ sml_seq: sl.sml_seq, id: sl.id, framework_position: posName });
            continue;
          }
          const curMax = maxMap.get(rule.digits9) || 0;
          const nextRun = Math.max(curMax + 1, Number(rule.minStart || 1));
          maxMap.set(rule.digits9, nextRun);
          const newPosNo = formatStandardPositionNo(rule, nextRun);
          const seq = Number(sl.sml_seq || 0);
          const sz = sizeBySeq.get(seq) || 'S';

          mfUpdates.push({
            id: Number(sl.id),
            newPosNo,
            remark: 'อัตราว่างตามกรอบโครงสร้าง 2570 (ออกเลขตำแหน่งอัตโนมัติ — คงเลขไว้จนกว่าจะมีผู้ครองตำแหน่ง)'
          });

          const newVacCid = allocVacCid();
          const histNote = `[${todayBe}] ออกเลขตำแหน่งอัตโนมัติให้อัตราว่างตามกรอบ 2570 (${rule.prefix} MAX+1 → ${newPosNo}) — คงเลขไว้จนกว่าจะมีผู้ครองตำแหน่ง`;
          d70VacInserts.push({
            seq_no: nextSeqNo++,
            sml_seq: seq,
            hname: normalizeSpaces(sl.hname || ''),
            sml_size: sz,
            cid: newVacCid,
            work_group: normalizeFrameworkWorkGroup(sl.work_group || '') || inferDefaultWorkGroupFromPosition(posName),
            current_position: posName || rule.position,
            current_level: normalizeSpaces(sl.framework_level || 'ปก./ชก.'),
            position_no: newPosNo,
            position_history: histNote,
            remark: 'อัตราว่างตามกรอบโครงสร้าง 2570 (ออกเลขตำแหน่งอัตโนมัติ)'
          });
          assignedItems.push({ sml_seq: seq, hname: sl.hname, slot_order: sl.slot_order, work_group: sl.work_group, position: posName, new_pos: newPosNo });
        }

        if (!dryRun && mfUpdates.length > 0) {
          await db.query('START TRANSACTION;');
          try {
            for (let i = 0; i < mfUpdates.length; i += 60) {
              const chunk = mfUpdates.slice(i, i + 60);
              const ids = chunk.map((u) => u.id).join(',');
              const posCase = chunk.map((u) => `WHEN ${u.id} THEN ${sqlEsc(u.newPosNo)}`).join(' ');
              const remCase = chunk.map((u) => `WHEN ${u.id} THEN ${sqlEsc(u.remark)}`).join(' ');
              await db.query(`
                UPDATE manpower_framework
                SET new_position_no = CASE id ${posCase} END,
                    old_position_no = CASE id ${posCase} END,
                    remark = CASE id ${remCase} END
                WHERE id IN (${ids});
              `);
            }
            for (let i = 0; i < d70VacInserts.length; i += 40) {
              const vals = d70VacInserts.slice(i, i + 40).map((ins) => `(
                ${ins.seq_no}, ${ins.sml_seq}, ${sqlEsc(ins.hname)}, ${sqlEsc(ins.sml_size)}, ${sqlEsc(ins.sml_size)},
                ${sqlEsc(ins.cid)}, '', 'อัตราว่าง', '', '',
                ${sqlEsc(ins.current_position)}, ${sqlEsc(ins.current_level)}, ${sqlEsc(ins.work_group)},
                ${sqlEsc(ins.position_no)}, ${sqlEsc(ins.position_history)}, '', '',
                0, 0, 0, 0, 0, 0, 0,
                'ไม่เป็น', 0, 0, 0, 'ไม่ได้เป็นสมาชิกสหกรณ์',
                '', '', '', '', '',
                '', ${sqlEsc(todayBe)}, ${sqlEsc(ins.remark)},
                'ข้าราชการ', '', '', '', ''
              )`).join(',');
              await db.query(`
                INSERT INTO personnel_data70 (
                  seq_no, sml_seq, hname, sml_size, facility_size, cid, bank_account, fullname, birth_date, transfer_date,
                  current_position, current_level, work_group, position_no, position_history, edu_degree, edu_major,
                  salary, allowance, position_allowance, pts_allowance, psr_allowance, house_rent, child_tuition,
                  gpf_member, gpf_amount, ch11_allowance, total_income, coop_member,
                  first_appoint_date, first_position, first_level,
                  phone, email,
                  employment_status, employment_status_date, employment_status_note,
                  personnel_type, contract_type, wage_pay_type, contract_start_date, contract_end_date
                ) VALUES ${vals};
              `);
            }
            await db.query('COMMIT;');
          } catch (txErr) {
            try { await db.query('ROLLBACK;'); } catch (_) {}
            db.close();
            return new Response(JSON.stringify({ success: false, message: 'ออกเลขตำแหน่งให้อัตราว่างไม่สำเร็จ (Rollback แล้ว): ' + txErr.message }), { status: 500, headers: corsHeaders });
          }

          const actorDisplayName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
          await writeAuditLog(db, {
            actorCid: auth.adminCid,
            actorName: actorDisplayName,
            actorRole: auth.status?.role || 'admin',
            actionType: 'ASSIGN_BLANK_VACANT_POSNO',
            targetCid: `SEQ_${seqFrom}_${seqTo}`,
            targetName: `ออกเลขตำแหน่งอัตโนมัติให้อัตราว่าง ${mfUpdates.length} ช่อง (รพ.สต.ลำดับ ${seqFrom}-${seqTo})`,
            changedFields: assignedItems.slice(0, 20).map((a) => `[${a.sml_seq}] ${a.position}: ${a.new_pos}`).join(' ; ').slice(0, 1000),
            ipAddress: clientIp
          });
        }

        db.close();
        return new Response(JSON.stringify({
          success: true,
          phase: 'assign_blank_vacants',
          dry_run: dryRun,
          seq_from: seqFrom,
          seq_to: seqTo,
          assigned_count: mfUpdates.length,
          skipped_count: skippedItems.length,
          sample_items: assignedItems.slice(0, 15),
          skipped_items: skippedItems
        }), { headers: corsHeaders });
      }

      db.close();
      return new Response(JSON.stringify({ success: false, message: 'ไม่รู้จัก phase: ' + phase }), { status: 400, headers: corsHeaders });
    }

    // ========================================================================
    // ปรับมาตรฐานเลขตำแหน่งเดิมทั้งระบบ (Normalize Existing Position Numbers)
    // แปลง 551063601031(ถ) / 551063601031 -> 55-1-06-3601-031(ถ) และ 01-0-1(-ถ)-XXX
    // รองรับ dry_run Preview ก่อนบันทึกจริง + แยกรายการรูปแบบผิดปกติแจ้งเตือนแอดมินโดยไม่บังคับแก้
    // ========================================================================
    if (action === 'normalize_all_position_numbers') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const dryRun = body.dry_run !== false;

      const classifyPositionNoForNorm = (rawVal, personnelType) => {
        const trimmed = String(rawVal ?? '').replace(/\s+/g, ' ').trim();
        if (!trimmed || trimmed === '-' || trimmed === 'ไม่มี' || trimmed === 'รอเลขตำแหน่ง' || trimmed === 'รอเลขที่ตำแหน่ง' || /^รอเลข/.test(trimmed)) {
          return { status: 'SKIP_WAITING', normalized: trimmed, group: '' };
        }

        // 1. กลุ่มลูกจ้างประจำ: 01-0-1(-ถ)-XXX (เติมเลข 0 ด้านหน้าให้ครบ 3 หลักหากมีเลขรัน)
        const mPermStrict = trimmed.match(/^01[\s-]*0[\s-]*1\s*\(\s*-?\s*ถ\s*\)[\s-]*(\d{1,3})?$/i);
        const mPermLoose = (personnelType === 'ลูกจ้างประจำ')
          ? trimmed.match(/^01[\s-]*0[\s-]*1[\s-]*(?:\(\s*-?\s*ถ\s*\))?[\s-]*(\d{1,3})?$/i)
          : null;
        const mPerm = mPermStrict || mPermLoose;
        if (mPerm) {
          const runDigits = mPerm[1] ? parseInt(mPerm[1], 10) : 0;
          const normalized = (mPerm[1] && Number.isFinite(runDigits) && runDigits > 0)
            ? `01-0-1(-ถ)-${String(runDigits).padStart(3, '0')}`
            : '01-0-1(-ถ)-';
          return {
            status: trimmed === normalized ? 'ALREADY_STANDARD' : 'NEEDS_UPDATE',
            normalized,
            group: 'ลูกจ้างประจำ'
          };
        }

        // 2. กลุ่มข้าราชการถ่ายโอน: ตัวเลข 12 หลัก (พร้อมหรือไม่มี (ถ)/(อ)) -> XX-X-XX-XXXX-XXX(ถ)
        const allowedCharsOnly = /^[0-9\s\-()ถอ]+$/.test(trimmed);
        const digitsOnly = trimmed.replace(/[^0-9]/g, '');
        if (allowedCharsOnly && digitsOnly && !/^0+$/.test(digitsOnly)) {
          if (digitsOnly.length === 12 && (digitsOnly.startsWith('55106') || trimmed.includes('ถ') || trimmed.includes('(อ)') || /^\d{12}$/.test(trimmed))) {
            const suffix = trimmed.includes('(อ)') ? '(อ)' : '(ถ)';
            const normalized = `${digitsOnly.slice(0, 2)}-${digitsOnly.slice(2, 3)}-${digitsOnly.slice(3, 5)}-${digitsOnly.slice(5, 9)}-${digitsOnly.slice(9, 12)}${suffix}`;
            return {
              status: trimmed === normalized ? 'ALREADY_STANDARD' : 'NEEDS_UPDATE',
              normalized,
              group: 'ข้าราชการถ่ายโอน'
            };
          }
          // กรณีมีขีดคั่นครบ 55-1-06-XXXX-N(ถ) แต่เลขท้ายยังไม่ครบ 3 หลัก (1-2 หลัก)
          const mDashShort = trimmed.match(/^55[\s-]*1[\s-]*06[\s-]*(\d{4})[\s-]*(\d{1,3})\s*(?:\((ถ|อ)\))?$/);
          if (mDashShort) {
            const runVal = parseInt(mDashShort[2], 10);
            if (Number.isFinite(runVal) && runVal > 0 && runVal < 1000) {
              const suffix = mDashShort[3] === 'อ' ? '(อ)' : '(ถ)';
              const normalized = `55-1-06-${mDashShort[1]}-${String(runVal).padStart(3, '0')}${suffix}`;
              return {
                status: trimmed === normalized ? 'ALREADY_STANDARD' : 'NEEDS_UPDATE',
                normalized,
                group: 'ข้าราชการถ่ายโอน'
              };
            }
          }
        }

        // 3. รายการรูปแบบผิดปกติ (ไม่เข้าพวก) -> ไม่บังคับแก้ แต่เก็บรายงานแจ้งเตือนแอดมิน
        let reason = 'รูปแบบไม่ตรงโครงสร้างข้าราชการถ่ายโอน 12 หลัก (XX-X-XX-XXXX-XXX(ถ)) หรือลูกจ้างประจำ (01-0-1(-ถ)-XXX)';
        if (/^0+$/.test(digitsOnly)) {
          reason = 'เป็นเลขศูนย์ทั้งหมด (ข้อมูลไม่ถูกต้อง)';
        } else if (digitsOnly.length > 0 && digitsOnly.length <= 7) {
          reason = `เป็นเลขตำแหน่งเดิม ${digitsOnly.length} หลัก (ไม่ใช่รหัสถ่ายโอน 12 หลัก)`;
        } else if (digitsOnly.length >= 8 && digitsOnly.length !== 12) {
          reason = `จำนวนตัวเลข ${digitsOnly.length} หลัก (ขาด/เกินจาก 12 หลัก — ควรตรวจสอบตัวเลขที่ตกหล่น)`;
        }
        return { status: 'ANOMALOUS', normalized: trimmed, group: 'ผิดปกติ', reason };
      };

      const qAll = await db.query(`
        SELECT cid, seq_no, sml_seq, sml_size, hname, fullname,
               current_position, current_level, work_group, position_no, personnel_type,
               COALESCE(position_history, '') AS position_history,
               COALESCE(employment_status, '') AS employment_status
        FROM personnel_data70;
      `);

      const allRows = sortPersonnelForReport(qAll.rows || []);
      const normMaxRunMap = await buildMaxRunningMapByDigits9(db);
      const normBeToday = getTodayBeIsoStr();
      const updates = [];
      const anomalies = [];
      let alreadyStandardCount = 0;
      let skippedWaitingCount = 0;
      let skippedTempPksCount = 0;
      let legacyMophAutoCount = 0;

      for (const r of allRows) {
        const rawPos = String(r.position_no ?? '');
        const ptype = normalizePersonnelType(r.personnel_type, r.current_position);
        // กฎป้องกัน (Bulk Position Numbering Safeguard): ข้ามบุคลากรประเภท 3 (พ.ก.ส.) และประเภท 4 (ลูกจ้างชั่วคราวเงินบำรุง) เสมอ
        if (isTempMaintenanceType(ptype)) {
          skippedTempPksCount++;
          continue;
        }
        const cls = classifyPositionNoForNorm(rawPos, ptype);

        if (cls.status === 'SKIP_WAITING') {
          skippedWaitingCount++;
        } else if (cls.status === 'ALREADY_STANDARD') {
          alreadyStandardCount++;
        } else if (cls.status === 'NEEDS_UPDATE') {
          updates.push({
            cid: String(r.cid || '').trim(),
            sml_seq: Number(r.sml_seq || 0),
            hname: normalizeSpaces(r.hname || ''),
            work_group: normalizeSpaces(r.work_group || ''),
            fullname: isVacantPersonnelRow(r) ? 'อัตราว่าง' : normalizeSpaces(r.fullname || ''),
            current_position: normalizeSpaces(r.current_position || ''),
            group_label: cls.group,
            old_position_no: rawPos.trim(),
            new_position_no: cls.normalized,
            is_legacy_moph: false,
            new_position_history: null
          });
        } else if (ptype === 'ข้าราชการ' && !isVacantPersonnelRow(r) && isLegacyMophPositionNo(rawPos)) {
          // ข้าราชการถ่ายโอนมาใหม่ที่มีเลขตำแหน่งเดิมจาก สธ. (เช่น 75230 หรือไม่มี (ถ)):
          // เก็บเลขเดิมไว้ใน position_history แล้วออกเลขมาตรฐาน MAX+1 ที่มี (ถ) ชั่วคราวอัตโนมัติ (รอแอดมินตรวจสอบ/แก้ไข)
          const mophRule = getPositionPrefixRule(r.current_position, 'ข้าราชการ');
          if (mophRule) {
            const nextRun = (normMaxRunMap.get(mophRule.digits9) || 0) + 1;
            normMaxRunMap.set(mophRule.digits9, nextRun);
            const autoNewPos = formatStandardPositionNo(mophRule, nextRun);
            const cleanLegacy = rawPos.trim();
            const nextHist = appendPositionHistoryText(r.position_history, buildLegacyMophHistoryEntry(normBeToday, cleanLegacy));
            legacyMophAutoCount++;
            updates.push({
              cid: String(r.cid || '').trim(),
              sml_seq: Number(r.sml_seq || 0),
              hname: normalizeSpaces(r.hname || ''),
              work_group: normalizeSpaces(r.work_group || ''),
              fullname: normalizeSpaces(r.fullname || ''),
              current_position: normalizeSpaces(r.current_position || ''),
              group_label: 'ถ่ายโอน สธ. → ออกเลขอัตโนมัติ (รอแอดมินแก้ไข)',
              old_position_no: cleanLegacy,
              new_position_no: autoNewPos,
              is_legacy_moph: true,
              new_position_history: nextHist
            });
          } else {
            anomalies.push({
              cid: String(r.cid || '').trim(),
              sml_seq: Number(r.sml_seq || 0),
              hname: normalizeSpaces(r.hname || ''),
              work_group: normalizeSpaces(r.work_group || ''),
              fullname: normalizeSpaces(r.fullname || ''),
              current_position: normalizeSpaces(r.current_position || ''),
              old_position_no: rawPos.trim(),
              reason: `${cls.reason} (ไม่พบสายงาน "${normalizeSpaces(r.current_position || '-')}" ในตาราง 11 สายงานมาตรฐาน)`
            });
          }
        } else {
          anomalies.push({
            cid: String(r.cid || '').trim(),
            sml_seq: Number(r.sml_seq || 0),
            hname: normalizeSpaces(r.hname || ''),
            work_group: normalizeSpaces(r.work_group || ''),
            fullname: isVacantPersonnelRow(r) ? 'อัตราว่าง' : normalizeSpaces(r.fullname || ''),
            current_position: normalizeSpaces(r.current_position || ''),
            old_position_no: rawPos.trim(),
            reason: cls.reason
          });
        }
      }

      // อัปเดตจริงแบบแบ่งชุดละ 100 แถวต่อ 1 คำสั่ง SQL (CASE WHEN) เพื่อความเร็วสูงสุดและไม่เกิด Timeout
      if (!dryRun && updates.length > 0) {
        const CHUNK_SIZE = 100;
        for (let i = 0; i < updates.length; i += CHUNK_SIZE) {
          const chunk = updates.slice(i, i + CHUNK_SIZE);
          const caseLines = chunk.map((u) => `WHEN ${sqlEsc(u.cid)} THEN ${sqlEsc(u.new_position_no)}`).join(' ');
          const histUpdates = chunk.filter((u) => u.new_position_history !== null);
          const histSetSql = histUpdates.length > 0
            ? `, position_history = CASE cid ${histUpdates.map((u) => `WHEN ${sqlEsc(u.cid)} THEN ${sqlEsc(u.new_position_history)}`).join(' ')} ELSE position_history END`
            : '';
          const inList = chunk.map((u) => sqlEsc(u.cid)).join(', ');
          await db.query(`
            UPDATE personnel_data70
            SET position_no = CASE cid ${caseLines} ELSE position_no END${histSetSql}
            WHERE cid IN (${inList});
          `);
        }

        const actorDisplayName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
        const sampleText = updates.slice(0, 6).map((u) => `${u.old_position_no} -> ${u.new_position_no}`).join(' , ');
        await writeAuditLog(db, {
          actorCid: auth.adminCid,
          actorName: actorDisplayName,
          actorRole: auth.status?.role || 'admin',
          actionType: 'NORMALIZE_POSITION_NUMBERS',
          targetCid: 'BATCH',
          targetName: 'personnel_data70 (ทั้งระบบ)',
          changedFields: `ปรับมาตรฐานเลขตำแหน่งสำเร็จ ${updates.length} รายการ (ออกเลขอัตโนมัติจากเลขเดิม สธ. ${legacyMophAutoCount} รายการ) | เป็นมาตรฐานเดิมอยู่แล้ว ${alreadyStandardCount} รายการ | ข้ามรอเลขตำแหน่ง ${skippedWaitingCount} รายการ | รูปแบบไม่ตรงเงื่อนไข ${anomalies.length} รายการ | ตัวอย่าง: ${sampleText}`.slice(0, 1000),
          ipAddress: clientIp
        });
      }

      const summaryMessage = dryRun
        ? `พบรายการที่ต้องปรับรูปแบบ ${updates.length} รายการ (รวมออกเลขอัตโนมัติจากเลขเดิม สธ. ${legacyMophAutoCount} รายการ) / เป็นมาตรฐานอยู่แล้ว ${alreadyStandardCount} รายการ / ข้ามรอเลขตำแหน่ง ${skippedWaitingCount} รายการ / ข้าม พ.ก.ส.และลูกจ้างชั่วคราว ${skippedTempPksCount} รายการ / รูปแบบไม่ตรงเงื่อนไข ${anomalies.length} รายการ`
        : `ปรับมาตรฐานเลขตำแหน่งสำเร็จทั้งหมด ${updates.length} รายการ (รวมออกเลขอัตโนมัติจากเลขเดิม สธ. ${legacyMophAutoCount} รายการ — รอแอดมินตรวจสอบ) / ข้ามรอเลขตำแหน่ง ${skippedWaitingCount} รายการ / ข้าม พ.ก.ส.และลูกจ้างชั่วคราว ${skippedTempPksCount} รายการ / รูปแบบไม่ตรงเงื่อนไข ${anomalies.length} รายการ`;

      db.close();
      return new Response(JSON.stringify({
        success: true,
        dry_run: dryRun,
        total_rows: allRows.length,
        update_count: updates.length,
        legacy_moph_auto_count: legacyMophAutoCount,
        already_standard_count: alreadyStandardCount,
        skipped_waiting_count: skippedWaitingCount,
        skipped_temp_pks_count: skippedTempPksCount,
        anomaly_count: anomalies.length,
        updates,
        anomalies,
        message: summaryMessage
      }), { headers: corsHeaders });
    }

    // ========================================================================
    // Admin Audit Tool 1: ตรวจสอบเลขตำแหน่งซ้ำ (Duplicate Audit)
    // สแกนทั้งผู้มีตัวตนและรายการ "อัตราว่าง" หลังจัดรูปแบบมีขีดคั่นมาตรฐาน (ข้ามค่าว่าง/รอเลขตำแหน่ง)
    // ========================================================================
    if (action === 'audit_duplicate_position_numbers') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const qAll = await db.query(`
        SELECT cid, seq_no, sml_seq, sml_size, hname, fullname,
               current_position, current_level, work_group, position_no, personnel_type,
               COALESCE(employment_status, '') AS employment_status,
               COALESCE(employment_status_date, '') AS employment_status_date,
               COALESCE(employment_status_note, '') AS employment_status_note
        FROM personnel_data70;
      `);

      const allRows = qAll.rows || [];
      const groupMap = new Map();
      let totalNumbered = 0;

      for (const r of allRows) {
        const rawPos = String(r.position_no ?? '').trim();
        const stdPos = formatPositionNumber(rawPos);
        if (isEmptyPositionNoValue(stdPos)) continue;
        const key = normalizePositionNoKey(stdPos);
        if (!key) continue;
        totalNumbered++;
        if (!groupMap.has(key)) {
          groupMap.set(key, { stdPos, rows: [] });
        }
        groupMap.get(key).rows.push({
          cid: String(r.cid || '').trim(),
          is_vacant: isVacantPersonnelRow(r),
          sml_seq: Number(r.sml_seq || 0),
          sml_size: String(r.sml_size || '').trim().toUpperCase(),
          hname: normalizeSpaces(r.hname || ''),
          work_group: normalizeSpaces(r.work_group || ''),
          fullname: isVacantPersonnelRow(r) ? 'อัตราว่าง' : normalizeSpaces(r.fullname || ''),
          current_position: normalizeSpaces(r.current_position || ''),
          current_level: normalizeSpaces(r.current_level || ''),
          raw_position_no: rawPos,
          position_no: stdPos,
          employment_status: normalizeSpaces(r.employment_status || ''),
          employment_status_date: formatThaiDateISO(r.employment_status_date || ''),
          employment_status_note: normalizeSpaces(r.employment_status_note || '')
        });
      }

      const dupGroups = [];
      let duplicateRowCount = 0;
      for (const grp of groupMap.values()) {
        if (grp.rows.length > 1) {
          const sortedItems = sortPersonnelForReport(grp.rows);
          duplicateRowCount += sortedItems.length;
          dupGroups.push({
            position_no: grp.stdPos,
            count: sortedItems.length,
            rows: sortedItems
          });
        }
      }
      dupGroups.sort((a, b) => comparePositionNumbers(a.position_no, b.position_no));

      db.close();
      return new Response(JSON.stringify({
        success: true,
        total_scanned: allRows.length,
        total_numbered: totalNumbered,
        duplicate_group_count: dupGroups.length,
        duplicate_row_count: duplicateRowCount,
        groups: dupGroups,
        message: dupGroups.length === 0
          ? 'ตรวจสอบเรียบร้อย: ไม่พบเลขที่ตำแหน่งซ้ำซ้อนในฐานข้อมูล (พร้อมสำหรับการรันเลขใหม่)'
          : `พบเลขที่ตำแหน่งซ้ำซ้อนจำนวน ${dupGroups.length} เลขตำแหน่ง (รวม ${duplicateRowCount} รายการ) กรุณาตรวจสอบและแก้ไข`
      }), { headers: corsHeaders });
    }

    // ========================================================================
    // Admin Audit Tool 2: ข้อมูลสำหรับส่งออกรายงานตรวจสอบภาพรวม (Master Audit Report)
    // เฉพาะ Admin / Super Admin — รวมครบทั้ง 3 กลุ่ม (มีเลขตำแหน่ง + รอเลขตำแหน่ง + อัตราว่าง)
    // ========================================================================
    if (action === 'export_master_audit_report_data') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const qRows = await db.query(`
        SELECT d.seq_no, d.sml_seq, d.sml_size, COALESCE(NULLIF(TRIM(d.facility_size), ''), d.sml_size, '') AS facility_size,
               d.hname, d.cid, d.bank_account, d.fullname,
               d.current_position, d.current_level, d.work_group, d.position_no,
               COALESCE(d.position_history, '') AS position_history,
               d.personnel_type, d.salary, d.total_income, d.phone, d.email,
               COALESCE(d.employment_status, '') AS employment_status,
               COALESCE(d.employment_status_date, '') AS employment_status_date,
               COALESCE(d.employment_status_note, '') AS employment_status_note,
               COALESCE(m.mbphone, '') AS _tbmain_phone,
               COALESCE(p.mbphone, '') AS _person_phone
        FROM personnel_data70 d
        LEFT JOIN tbmain m ON REPLACE(TRIM(d.cid), '-', '') COLLATE utf8_general_ci = REPLACE(TRIM(m.idno), '-', '') COLLATE utf8_general_ci
        LEFT JOIN person p ON REPLACE(TRIM(d.cid), '-', '') COLLATE utf8_general_ci = REPLACE(TRIM(p.idno), '-', '') COLLATE utf8_general_ci
        WHERE TRIM(COALESCE(d.personnel_type, 'ข้าราชการ')) IN ('', 'ข้าราชการ', 'ลูกจ้างประจำ');
      `);

      const effectiveMaskCidAudit = resolveEffectiveMaskCid(auth, body, url);
      let hasPosNoCount = 0;
      let waitingPosNoCount = 0;
      let vacantCount = 0;

      const mapped = (qRows.rows || []).map((r) => {
        const isVac = isVacantPersonnelRow(r) || isSeparatedStatusValue(r.employment_status);
        const stdPosNo = formatPositionNumber(r.position_no || '');
        const isWait = !isVac && isEmptyPositionNoValue(stdPosNo);
        const auditStatus = isVac ? 'อัตราว่าง' : (isWait ? 'รอเลขตำแหน่ง' : 'มีเลขตำแหน่ง');
        if (isVac) vacantCount++;
        else if (isWait) waitingPosNoCount++;
        else hasPosNoCount++;

        const phoneRes = resolveContactPhone(r.phone, r._tbmain_phone, r._person_phone);
        const dirInfo = getDirectorRankInfo(r);
        const effSize = String(r.facility_size || r.sml_size || '').trim().toUpperCase();
        const autoHistFallback = String(r.position_history || '').trim()
          || (isVac && r.employment_status_note ? r.employment_status_note : (isVac && r.employment_status ? `ว่างจากการ${r.employment_status}` : ''));
        return {
          sml_seq: Number(r.sml_seq || 0),
          sml_size: effSize,
          facility_size: effSize,
          hname: normalizeSpaces(r.hname || ''),
          work_group: normalizeSpaces(r.work_group || ''),
          is_director: dirInfo.isDirector,
          is_acting_director: dirInfo.isDirector && dirInfo.directorSubRank === 1,
          is_vacant: isVac,
          audit_status: auditStatus,
          cid: isVac ? '' : (effectiveMaskCidAudit ? maskCidPdpa(r.cid) : cleanCid13(r.cid)),
          fullname: isVac ? 'อัตราว่าง' : normalizeSpaces(r.fullname || ''),
          current_position: normalizeSpaces(r.current_position || ''),
          current_level: normalizeSpaces(r.current_level || ''),
          position_no: isWait ? 'รอเลขตำแหน่ง' : stdPosNo,
          position_history: autoHistFallback,
          personnel_type: normalizePersonnelType(r.personnel_type, r.current_position),
          salary: isVac ? 0 : Number(r.salary || 0),
          total_income: isVac ? 0 : Number(r.total_income || 0),
          phone: isVac ? '' : (phoneRes.formatted || ''),
          employment_status: normalizeSpaces(r.employment_status || ''),
          employment_status_note: normalizeSpaces(r.employment_status_note || '')
        };
      });

      // จัดเรียงตามกฎมาตรฐานกลาง: รพ.สต. -> ผอ.รพ.สต./ผู้รักษาการ ลำดับที่ 1 -> กลุ่มงาน -> มีเลขตำแหน่ง -> รอเลขตำแหน่ง -> อัตราว่าง
      const sortedRows = sortPersonnelForReport(mapped);

      const actorDisplayName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
      await writeAuditLog(db, {
        actorCid: auth.adminCid,
        actorName: actorDisplayName,
        actorRole: auth.status?.role || 'admin',
        actionType: 'EXPORT_MASTER_AUDIT_REPORT',
        targetCid: 'BATCH',
        targetName: 'Master_Audit_Report.xlsx',
        changedFields: `ส่งออกรายงานตรวจสอบภาพรวม (Master Audit Report) รวม ${sortedRows.length} รายการ (มีเลขตำแหน่ง ${hasPosNoCount} | รอเลขตำแหน่ง ${waitingPosNoCount} | อัตราว่าง ${vacantCount})`,
        ipAddress: clientIp
      });

      db.close();
      return new Response(JSON.stringify({
        success: true,
        total_rows: sortedRows.length,
        counts: {
          has_pos_no: hasPosNoCount,
          waiting_pos_no: waitingPosNoCount,
          vacant: vacantCount
        },
        rows: sortedRows
      }), { headers: corsHeaders });
    }

    // ========================================================================
    // ระบบวิเคราะห์กรอบอัตรากำลังตามหนังสือสำนักงาน ก.จ. ที่ มท 0809.2/ว 42
    // (S = 7 อัตรา, M = 12 อัตรา, L = 14 อัตรา) + คำขอเสนอปรับตำแหน่ง ว 42
    // ========================================================================
    if (
      action === 'get_v42_framework_analysis' ||
      action === 'submit_v42_proposal' ||
      action === 'review_v42_proposal'
    ) {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureAdminAuditLogTable(db);

      if (!_ensuredTablesCache.v42Proposals) {
        await db.query(`
          CREATE TABLE IF NOT EXISTS v42_position_proposals (
            id INT AUTO_INCREMENT PRIMARY KEY,
            sml_seq INT DEFAULT 0,
            hname VARCHAR(255) DEFAULT '',
            facility_size VARCHAR(10) DEFAULT 'M',
            work_group VARCHAR(100) DEFAULT '',
            target_cid VARCHAR(13) DEFAULT '',
            position_no VARCHAR(60) DEFAULT '',
            current_position VARCHAR(150) DEFAULT '',
            current_level VARCHAR(100) DEFAULT '',
            proposed_position VARCHAR(150) DEFAULT '',
            proposed_level VARCHAR(100) DEFAULT '',
            v42_rule_ref VARCHAR(255) DEFAULT '',
            reason TEXT,
            status VARCHAR(30) DEFAULT 'PENDING',
            submitted_by_cid VARCHAR(13) DEFAULT '',
            submitted_by_name VARCHAR(255) DEFAULT '',
            reviewed_by_cid VARCHAR(13) DEFAULT '',
            reviewed_by_name VARCHAR(255) DEFAULT '',
            review_note VARCHAR(255) DEFAULT '',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_v42_sml (sml_seq),
            INDEX idx_v42_status (status)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_general_ci;
        `);
        _ensuredTablesCache.v42Proposals = true;
      }

      const requesterCid = extractActorCid(body, url);
      if (requesterCid.length !== 13) {
        db.close();
        return new Response(JSON.stringify({ success: false, code: 'FORBIDDEN', message: '⛔ ไม่พบข้อมูลยืนยันตัวตนผู้ใช้งาน' }), { status: 403, headers: corsHeaders });
      }
      const actorStatus = await getAdminStatus(db, requesterCid);
      const dirScope = !actorStatus.isAdmin ? await getDirectorScope(db, requesterCid) : null;
      const canAccessV42 = actorStatus.isAdmin || Boolean(dirScope && dirScope.isDirector);
      if (!canAccessV42) {
        db.close();
        return new Response(JSON.stringify({ success: false, code: 'FORBIDDEN', message: '⛔ เฉพาะผู้ดูแลระบบ (Admin/Super Admin) หรือ ผอ.รพ.สต./รักษาการ ผอ.รพ.สต. เท่านั้น' }), { status: 403, headers: corsHeaders });
      }

      const V42_QUOTAS = {
        S: { total: 7, 'ผอ.รพ.สต.': 1, 'กลุ่มบริหารสาธารณสุข': 2, 'กลุ่มส่งเสริมป้องกันควบคุมโรค': 2, 'กลุ่มเวชปฏิบัติครอบครัว': 2 },
        M: { total: 12, 'ผอ.รพ.สต.': 1, 'กลุ่มบริหารสาธารณสุข': 3, 'กลุ่มส่งเสริมป้องกันควบคุมโรค': 3, 'กลุ่มเวชปฏิบัติครอบครัว': 5 },
        L: { total: 14, 'ผอ.รพ.สต.': 1, 'กลุ่มบริหารสาธารณสุข': 3, 'กลุ่มส่งเสริมป้องกันควบคุมโรค': 4, 'กลุ่มเวชปฏิบัติครอบครัว': 6 }
      };
      const getQuotaBySize = (sz) => {
        const u = String(sz || 'M').trim().toUpperCase();
        return V42_QUOTAS[u] || V42_QUOTAS.M;
      };
      const isGeneralCategoryDirectorVacant = (row) => {
        const dirInfo = getDirectorRankInfo(row);
        if (!dirInfo.isDirector) return false;
        const isVac = isVacantPersonnelRow(row) || isSeparatedStatusValue(row.employment_status);
        if (!isVac) return false;
        const pos = normalizeSpaces(row.current_position || '');
        const lvl = normalizeSpaces(row.current_level || '');
        const pParts = extractPositionNoParts(row.position_no || '');
        return pos.includes('เจ้าพนักงานสาธารณสุข')
          || /ปฏิบัติงาน|ชำนาญงาน|อาวุโส/.test(lvl)
          || pParts.digits9 === '551064601';
      };

      if (action === 'submit_v42_proposal') {
        const reqSmlSeq = actorStatus.isAdmin ? (Number(body.sml_seq || 0) || 0) : Number(dirScope.smlSeq || 0);
        const reqHname = actorStatus.isAdmin ? normalizeSpaces(body.hname || '') : normalizeSpaces(dirScope.hname || body.hname || '');
        const reqSize = String(body.facility_size || 'M').trim().toUpperCase();
        const workGroup = normalizeWorkGroupNullable(body.work_group);
        const targetCid = String(body.target_cid || '').trim();
        const posNo = formatPositionNumber(body.position_no || '');
        const curPos = normalizeSpaces(body.current_position || '');
        const curLvl = normalizeSpaces(body.current_level || '');
        const propPos = normalizeSpaces(body.proposed_position || '');
        const propLvl = normalizeSpaces(body.proposed_level || '');
        const v42RuleRef = normalizeSpaces(body.v42_rule_ref || 'หนังสือ ก.จ. ที่ มท 0809.2/ว 42');
        const reason = normalizeSpaces(body.reason || '');

        if (!reqHname || !propPos) {
          db.close();
          return new Response(JSON.stringify({ success: false, message: 'กรุณาเลือก รพ.สต. และตำแหน่งที่ต้องการเสนอปรับตามกรอบ ว 42' }), { headers: corsHeaders });
        }
        const submitterName = actorStatus.fullname || await resolvePersonNameByCid(db, requesterCid, requesterCid);
        await db.query(`
          INSERT INTO v42_position_proposals (
            sml_seq, hname, facility_size, work_group, target_cid, position_no,
            current_position, current_level, proposed_position, proposed_level,
            v42_rule_ref, reason, status, submitted_by_cid, submitted_by_name
          ) VALUES (
            ${reqSmlSeq}, ${sqlEsc(reqHname)}, ${sqlEsc(['S','M','L'].includes(reqSize) ? reqSize : 'M')},
            ${sqlEsc(workGroup)}, ${sqlEsc(targetCid)}, ${sqlEsc(posNo)},
            ${sqlEsc(curPos)}, ${sqlEsc(curLvl)}, ${sqlEsc(propPos)}, ${sqlEsc(propLvl)},
            ${sqlEsc(v42RuleRef)}, ${sqlEsc(reason)}, 'PENDING',
            ${sqlEsc(requesterCid)}, ${sqlEsc(submitterName)}
          );
        `);
        await writeAuditLog(db, {
          actorCid: requesterCid,
          actorName: submitterName,
          actorRole: actorStatus.isAdmin ? (actorStatus.role || 'admin') : 'director',
          actionType: 'SUBMIT_V42_PROPOSAL',
          targetCid: targetCid || `SML_${reqSmlSeq}`,
          targetName: reqHname,
          changedFields: `เสนอปรับตำแหน่งตามกรอบ ว 42 (${workGroup}): ${curPos || '(ตำแหน่งว่าง)'} ${posNo ? '[' + posNo + ']' : ''} → ${propPos} ${propLvl} | เหตุผล: ${reason || '-'}`.slice(0, 1000),
          ipAddress: clientIp
        });
        db.close();
        return new Response(JSON.stringify({ success: true, message: 'ส่งคำขอเสนอปรับตำแหน่งตามกรอบ ว 42 ให้แอดมิน อบจ. ตรวจสอบเรียบร้อยแล้ว' }), { headers: corsHeaders });
      }

      if (action === 'review_v42_proposal') {
        if (!actorStatus.isAdmin) {
          db.close();
          return new Response(JSON.stringify({ success: false, code: 'FORBIDDEN', message: '⛔ เฉพาะ Admin/Super Admin อบจ. เท่านั้นที่อนุมัติคำขอ ว 42 ได้' }), { status: 403, headers: corsHeaders });
        }
        const propId = Number(body.proposal_id || 0) || 0;
        const decision = String(body.decision || '').trim().toUpperCase();
        const reviewNote = normalizeSpaces(body.review_note || '').slice(0, 255);
        if (propId <= 0 || !['APPROVED', 'REJECTED'].includes(decision)) {
          db.close();
          return new Response(JSON.stringify({ success: false, message: 'ระบุรหัสคำขอและผลการพิจารณา (APPROVED / REJECTED) ไม่ถูกต้อง' }), { headers: corsHeaders });
        }
        const qProp = await db.query(`SELECT * FROM v42_position_proposals WHERE id = ${propId} LIMIT 1;`);
        const prop = qProp.rows && qProp.rows[0];
        if (!prop) {
          db.close();
          return new Response(JSON.stringify({ success: false, message: 'ไม่พบคำขอที่ระบุ' }), { headers: corsHeaders });
        }
        const reviewerName = actorStatus.fullname || await resolvePersonNameByCid(db, requesterCid, requesterCid);
        const nowThRev = new Date(Date.now() + (7 * 60 * 60 * 1000));
        const revBeDate = `${nowThRev.getUTCFullYear() + 543}-${String(nowThRev.getUTCMonth() + 1).padStart(2, '0')}-${String(nowThRev.getUTCDate()).padStart(2, '0')}`;

        let updatedPosNo = formatPositionNumber(prop.position_no || '');
        if (decision === 'APPROVED' && prop.target_cid) {
          const qT = await db.query(`SELECT * FROM personnel_data70 WHERE cid = ${sqlEsc(prop.target_cid)} LIMIT 1;`);
          const tRow = qT.rows && qT.rows[0];
          if (tRow) {
            const newRule = getPositionPrefixRule(prop.proposed_position, tRow.personnel_type);
            const oldParts = extractPositionNoParts(tRow.position_no);
            if (newRule && oldParts.digits9 && oldParts.digits9 !== newRule.digits9) {
              const gen = await computeNextPositionNoForRule(db, newRule);
              if (gen.nextPositionNo) updatedPosNo = gen.nextPositionNo;
            }
            const histEntry = `[${revBeDate}] ปรับปรุงตำแหน่งตาม ว 42: ${prop.current_position || '-'} → ${prop.proposed_position} ${prop.proposed_level || ''}${updatedPosNo && updatedPosNo !== formatPositionNumber(tRow.position_no) ? ' (เลขใหม่: ' + updatedPosNo + ')' : ''}`.trim();
            await db.query(`
              UPDATE personnel_data70
              SET current_position = ${sqlEsc(prop.proposed_position)},
                  current_level = ${sqlEsc(prop.proposed_level || '')},
                  work_group = ${sqlEsc(prop.work_group || tRow.work_group || '')},
                  position_no = ${sqlEsc(updatedPosNo || formatPositionNumber(tRow.position_no || ''))},
                  position_history = CASE
                    WHEN TRIM(COALESCE(position_history, '')) = '' THEN ${sqlEsc(histEntry)}
                    ELSE CONCAT(position_history, ' | ', ${sqlEsc(histEntry)})
                  END
              WHERE cid = ${sqlEsc(prop.target_cid)};
            `);
          }
        }

        await db.query(`
          UPDATE v42_position_proposals
          SET status = ${sqlEsc(decision)},
              reviewed_by_cid = ${sqlEsc(requesterCid)},
              reviewed_by_name = ${sqlEsc(reviewerName)},
              review_note = ${sqlEsc(reviewNote)},
              position_no = ${sqlEsc(updatedPosNo || prop.position_no || '')}
          WHERE id = ${propId};
        `);

        await writeAuditLog(db, {
          actorCid: requesterCid,
          actorName: reviewerName,
          actorRole: actorStatus.role || 'admin',
          actionType: decision === 'APPROVED' ? 'APPROVE_V42_PROPOSAL' : 'REJECT_V42_PROPOSAL',
          targetCid: prop.target_cid || `PROP_${propId}`,
          targetName: prop.hname || '',
          changedFields: `${decision === 'APPROVED' ? 'อนุมัติปรับปรุงตำแหน่งตาม ว 42' : 'ไม่อนุมัติคำขอ ว 42'} (#${propId}): ${prop.current_position} → ${prop.proposed_position} ${prop.proposed_level} | เลขตำแหน่ง: ${updatedPosNo || '-'} | หมายเหตุ: ${reviewNote || '-'}`.slice(0, 1000),
          ipAddress: clientIp
        });

        db.close();
        return new Response(JSON.stringify({
          success: true,
          status: decision,
          updated_position_no: updatedPosNo,
          message: decision === 'APPROVED'
            ? `อนุมัติและปรับปรุงตำแหน่งตามเกณฑ์ ว 42 เรียบร้อยแล้ว${updatedPosNo ? ' (เลขตำแหน่ง: ' + updatedPosNo + ')' : ''}`
            : 'บันทึกผลไม่อนุมัติคำขอเรียบร้อยแล้ว'
        }), { headers: corsHeaders });
      }

      // action === 'get_v42_framework_analysis'
      const reqSmlSeq = actorStatus.isAdmin ? (Number(body.sml_seq || url.searchParams.get('sml_seq') || 0) || 0) : Number(dirScope.smlSeq || 0);
      const reqHname = actorStatus.isAdmin ? normalizeSpaces(body.hname || url.searchParams.get('hname') || '') : normalizeSpaces(dirScope.hname || '');

      const whereConds = [`TRIM(COALESCE(personnel_type, 'ข้าราชการ')) IN ('', 'ข้าราชการ', 'ลูกจ้างประจำ')`];
      if (reqSmlSeq > 0) {
        whereConds.push(`sml_seq = ${reqSmlSeq}`);
      } else if (reqHname) {
        whereConds.push(`TRIM(hname) COLLATE utf8_general_ci = ${sqlEsc(reqHname)} COLLATE utf8_general_ci`);
      }

      const qStaff = await db.query(`
        SELECT cid, seq_no, sml_seq, sml_size, COALESCE(NULLIF(TRIM(facility_size), ''), sml_size, '') AS facility_size,
               hname, fullname, current_position, current_level, work_group, position_no,
               COALESCE(position_history, '') AS position_history,
               personnel_type,
               COALESCE(employment_status, '') AS employment_status,
               COALESCE(employment_status_date, '') AS employment_status_date,
               COALESCE(employment_status_note, '') AS employment_status_note
        FROM personnel_data70
        WHERE ${whereConds.join(' AND ')};
      `);

      const staffRows = sortPersonnelForReport((qStaff.rows || []).map((r) => {
        const isVac = isVacantPersonnelRow(r) || isSeparatedStatusValue(r.employment_status);
        const stdPos = formatPositionNumber(r.position_no || '');
        const isWait = !isVac && isEmptyPositionNoValue(stdPos);
        const effSize = String(r.facility_size || r.sml_size || 'M').trim().toUpperCase();
        const dirInfo = getDirectorRankInfo(r);
        const wgCanon = dirInfo.isDirector ? 'ผอ.รพ.สต.' : (getCanonicalWorkGroupOrder(r.work_group).label || 'กลุ่มเวชปฏิบัติครอบครัว');
        const histText = String(r.position_history || '').trim()
          || (isVac && r.employment_status_note ? r.employment_status_note : (isVac && r.employment_status ? `ว่างจากการ${r.employment_status}` : ''));
        return {
          cid: String(r.cid || '').trim(),
          sml_seq: Number(r.sml_seq || 0),
          facility_size: ['S', 'M', 'L'].includes(effSize) ? effSize : 'M',
          hname: normalizeSpaces(r.hname || ''),
          work_group: wgCanon,
          raw_work_group: normalizeSpaces(r.work_group || ''),
          fullname: isVac ? 'อัตราว่าง' : normalizeSpaces(r.fullname || ''),
          current_position: normalizeSpaces(r.current_position || ''),
          current_level: normalizeSpaces(r.current_level || ''),
          position_no: isWait ? 'รอเลขตำแหน่ง' : stdPos,
          position_history: histText,
          is_vacant: isVac,
          is_waiting_posno: isWait,
          is_director: dirInfo.isDirector,
          is_acting_director: dirInfo.isDirector && dirInfo.directorSubRank === 1,
          v42_director_upgrade_alert: isGeneralCategoryDirectorVacant(r),
          employment_status: normalizeSpaces(r.employment_status || ''),
          employment_status_note: normalizeSpaces(r.employment_status_note || '')
        };
      }));

      const propWhere = (!actorStatus.isAdmin && reqSmlSeq > 0)
        ? `WHERE sml_seq = ${reqSmlSeq}`
        : (reqSmlSeq > 0 ? `WHERE sml_seq = ${reqSmlSeq}` : '');
      const qProps = await db.query(`
        SELECT id, sml_seq, hname, facility_size, work_group, target_cid, position_no,
               current_position, current_level, proposed_position, proposed_level,
               v42_rule_ref, reason, status, submitted_by_cid, submitted_by_name,
               reviewed_by_cid, reviewed_by_name, review_note,
               DATE_FORMAT(created_at, '%Y-%m-%d %H:%i') AS created_at
        FROM v42_position_proposals
        ${propWhere}
        ORDER BY FIELD(status, 'PENDING', 'APPROVED', 'REJECTED'), id DESC
        LIMIT 200;
      `);

      // ชุดที่ 2 (ว 42): ดึงข้อมูล พ.ก.ส. (ประเภท 3) และลูกจ้างชั่วคราวเงินบำรุง (ประเภท 4) เพื่อใช้ประกอบการพิจารณาปรับเกลี่ยอัตรากำลัง
      const effectiveMaskCidV42 = resolveEffectiveMaskCid({ status: actorStatus }, body, url);
      const tempWhereScope = (!actorStatus.isAdmin && reqSmlSeq > 0) ? `AND sml_seq = ${reqSmlSeq}` : '';
      const qAllTempV42 = await db.query(`
        SELECT cid, seq_no, sml_seq, sml_size, COALESCE(NULLIF(TRIM(facility_size), ''), sml_size, 'M') AS facility_size,
               hname, bank_account, fullname, current_position, current_level, work_group, position_no,
               personnel_type, contract_type, wage_pay_type, contract_start_date, contract_end_date,
               edu_degree, edu_major, salary, pts_allowance, ch11_allowance, total_income, phone, email,
               COALESCE(employment_status, '') AS employment_status
        FROM personnel_data70
        WHERE (
          personnel_type LIKE '%พนักงานกระทรวง%'
          OR personnel_type LIKE '%พ.ก.ส%'
          OR personnel_type LIKE '%ลูกจ้างชั่วคราว%'
          OR personnel_type LIKE '%เงินบำรุง%'
        )
        AND TRIM(COALESCE(employment_status, '')) NOT IN ('เสียชีวิต', 'ย้ายไปต่างจังหวัด', 'ย้ายไปหน่วยงานอื่น', 'เกษียณอายุ')
        ${tempWhereScope}
        ORDER BY CASE WHEN sml_seq > 0 THEN sml_seq ELSE 999999 END ASC, fullname ASC;
      `);

      const mapTempV42 = (r) => {
        const effSize = String(r.facility_size || r.sml_size || 'M').trim().toUpperCase();
        const wgCanon = getCanonicalWorkGroupOrder(r.work_group).label || 'กลุ่มเวชปฏิบัติครอบครัว';
        const pnoClean = formatPositionNumber(r.position_no || '');
        const sal = Number(r.salary || 0) || 0;
        const pts = Number(r.pts_allowance || 0) || 0;
        const ch11 = Number(r.ch11_allowance || 0) || 0;
        const sso = sal > 0 ? Math.min(750, Math.round(sal * 0.05)) : 0;
        return {
          cid: effectiveMaskCidV42 ? maskCidPdpa(r.cid) : cleanCid13(r.cid),
          bank_account: String(r.bank_account || '').trim() || '-',
          sml_seq: Number(r.sml_seq || 0),
          facility_size: ['S', 'M', 'L'].includes(effSize) ? effSize : 'M',
          hname: normalizeSpaces(r.hname || '') || '-',
          work_group: wgCanon,
          raw_work_group: normalizeSpaces(r.work_group || '') || '-',
          fullname: normalizeSpaces(r.fullname || '') || '-',
          personnel_type: normalizePersonnelType(r.personnel_type, r.current_position),
          contract_type: normalizeSpaces(r.contract_type || '') || '-',
          wage_pay_type: normalizeSpaces(r.wage_pay_type || '') || '-',
          contract_start_date: formatThaiDateISO(r.contract_start_date || '') || '-',
          contract_end_date: formatThaiDateISO(r.contract_end_date || '') || '-',
          current_position: normalizeSpaces(r.current_position || '') || '-',
          current_level: normalizeSpaces(r.current_level || '') || '-',
          position_no: pnoClean || '-',
          edu_degree: normalizeSpaces(r.edu_degree || '') || '-',
          edu_major: normalizeSpaces(r.edu_major || '') || '-',
          salary: sal,
          pts_allowance: pts,
          ch11_allowance: ch11,
          sso_amount: sso,
          total_income: sal + pts + ch11,
          phone: normalizeSpaces(r.phone || '') || '-',
          email: normalizeSpaces(r.email || '') || '-'
        };
      };

      const allTempRowsV42 = (qAllTempV42.rows || []).map(mapTempV42);
      const unitTempRowsV42 = reqSmlSeq > 0
        ? allTempRowsV42.filter((r) => r.sml_seq === reqSmlSeq)
        : (reqHname ? allTempRowsV42.filter((r) => r.hname === reqHname) : allTempRowsV42);

      db.close();
      return new Response(JSON.stringify({
        success: true,
        is_admin: actorStatus.isAdmin,
        director_scope: dirScope ? { sml_seq: dirScope.smlSeq, hname: dirScope.hname } : null,
        quotas: V42_QUOTAS,
        rows: staffRows,
        temp_rows: unitTempRowsV42,
        all_temp_rows: allTempRowsV42,
        proposals: qProps.rows || []
      }), { headers: corsHeaders });
    }

    if (action === 'save_data70') {
      await ensureData70Table(db);
      await ensureAdminUsersTable(db);
      const rec = body.record || body || {};
      const targetCid = cleanCid13(rec.cid || '');
      const rawOriginalCid = cleanCid13(rec.original_cid || targetCid);
      const requesterCid = extractActorCid(body, url);

      if (requesterCid.length !== 13) {
        db.close();
        return new Response(JSON.stringify({
          success: false,
          code: 'FORBIDDEN',
          message: '⛔ ไม่พบข้อมูลยืนยันตัวตนผู้ใช้งาน (requester_cid) ไม่อนุญาตให้บันทึกข้อมูล'
        }), { status: 403, headers: corsHeaders });
      }

      const actorStatus = await getAdminStatus(db, requesterCid);
      // Strict Ownership Enforcement: ผู้ใช้ทั่วไปแก้ได้เฉพาะตนเอง / ผอ.รพ.สต.หรือรักษาการ แก้ได้เฉพาะบุคลากรใน รพ.สต. ตนเอง (ห้ามเปลี่ยนเลข 13 หลัก)
      if (!actorStatus.isAdmin) {
        const isEditingOther = Boolean((targetCid && targetCid !== requesterCid) || (rawOriginalCid && rawOriginalCid !== requesterCid));
        if (isEditingOther) {
          let allowedDirectorSave = false;
          if (bearerAuth && bearerAuth.cid === requesterCid && targetCid && targetCid === rawOriginalCid) {
            const dirScope = await getDirectorScope(db, requesterCid);
            if (dirScope.isDirector && await isStaffInDirectorScope(db, targetCid, dirScope)) {
              allowedDirectorSave = true;
              // ล็อกหน่วยบริการให้คงอยู่ใน รพ.สต. ของ ผอ. เสมอ ป้องกันย้ายข้าม รพ.สต. โดยไม่มีสิทธิ์แอดมิน
              if (dirScope.smlSeq > 0) rec.sml_seq = dirScope.smlSeq;
              if (dirScope.hname) rec.hname = dirScope.hname;
            }
          }
          if (!allowedDirectorSave) {
            db.close();
            return new Response(JSON.stringify({
              success: false,
              code: 'FORBIDDEN',
              message: '⛔ ไม่มีสิทธิ์เพิ่มหรือแก้ไขข้อมูลของบุคคลอื่น สามารถแก้ไขได้เฉพาะข้อมูลของตนเองหรือบุคลากรใน รพ.สต. ที่ตนเองสังกัดเท่านั้น'
            }), { status: 403, headers: corsHeaders });
          }
        }
        // ยืนยันว่า requester_cid เป็นสมาชิกจริงในระบบ (tbmain หรือ personnel_data70)
        const qValidMember = await db.query(`
          SELECT 1 AS ok FROM tbmain WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(requesterCid)} COLLATE utf8_general_ci
          UNION ALL
          SELECT 1 AS ok FROM personnel_data70 WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(requesterCid)} COLLATE utf8_general_ci
          LIMIT 1;
        `);
        if (!qValidMember.rows || qValidMember.rows.length === 0) {
          db.close();
          return new Response(JSON.stringify({
            success: false,
            code: 'FORBIDDEN',
            message: '⛔ ไม่พบสิทธิ์ผู้ใช้งานในระบบสมาชิก ไม่อนุญาตให้บันทึกข้อมูล'
          }), { status: 403, headers: corsHeaders });
        }
      }

      const cid = actorStatus.isAdmin ? targetCid : requesterCid;
      const originalCid = actorStatus.isAdmin ? (rawOriginalCid || cid) : requesterCid;
      const isNewRecord = actorStatus.isAdmin ? Boolean(rec.is_new_record) : false;
      const requestedAssumeVacantCid = String(rec.assume_vacant_cid || body.assume_vacant_cid || '').trim();
      const autoGeneratePositionNo = Boolean(rec.auto_generate_position_no || body.auto_generate_position_no);
      const allowAutoAssumeVacant = rec.auto_assume_vacant !== false;

      if (cid.length !== 13 || (!isValidThaiCid(cid) && isNewRecord)) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: '❌ เลขประจำตัวประชาชน 13 หลักไม่ถูกต้องตามหลักตรวจสอบ (Checksum ผิด หรือเป็นเลขชั่วคราว) กรุณาตรวจสอบตัวเลขอีกครั้ง' }), { headers: corsHeaders });
      }

      const normFullname = normalizeSpaces(rec.fullname || '');
      let normPositionNo = formatPositionNumber(rec.position_no || '');

      // ดึงข้อมูลเดิมก่อนบันทึก (เพื่อตรวจสอบว่าเป็น ADD หรือ EDIT และตรวจสอบวงจรเลขตำแหน่ง)
      const qPrevData70 = await db.query(`SELECT * FROM personnel_data70 WHERE cid = ${sqlEsc(cid)} LIMIT 1;`);
      const prevData70Row = qPrevData70.rows && qPrevData70.rows.length > 0 ? qPrevData70.rows[0] : null;

      // กฎส่วนที่ 3: ตรวจสอบการสวมเลขตำแหน่งว่าง (ระดับ รพ.สต. เดียวกันและตำแหน่งเดียวกันเท่านั้น — ห้ามข้าม รพ.สต. เด็ดขาด)
      const prePersonnelType = normalizePersonnelType(rec.personnel_type, rec.current_position);
      const isTempRestrictedType = isTempMaintenanceType(prePersonnelType);
      const prevPersonnelType = prevData70Row
        ? normalizePersonnelType(prevData70Row.personnel_type, prevData70Row.current_position)
        : '';
      const prevPosNoFormatted = prevData70Row ? formatPositionNumber(prevData70Row.position_no || '') : '';
      const isSwitchingCivilToTemp = Boolean(prevData70Row && !isTempMaintenanceType(prevPersonnelType) && isTempRestrictedType);
      const isSwitchingTempToCivil = Boolean(prevData70Row && isTempMaintenanceType(prevPersonnelType) && prePersonnelType === 'ข้าราชการ');
      const prevHasValidPosNoForVacancy = Boolean(
        prevData70Row &&
        !isEmptyPositionNoValue(prevPosNoFormatted) &&
        isStandardCivilOrPermanentPositionNo(prevPosNoFormatted)
      );
      const hasMismatchedCivilPosOnTemp = Boolean(
        isTempRestrictedType &&
        prevHasValidPosNoForVacancy &&
        (!normPositionNo || isEmptyPositionNoValue(normPositionNo) || normalizePositionNoKey(normPositionNo) === normalizePositionNoKey(prevPosNoFormatted))
      );

      let shouldPreserveOldPosOnTypeChange = false;
      let oldPosNoForTypeChange = '';

      // กฎอัตโนมัติ (ครอบคลุมทุกสิทธิ์ทั้ง User / Director / Admin / Super Admin):
      // 1) เมื่อเปลี่ยนประเภทบุคลากรจาก 1 (ข้าราชการ) หรือ 2 (ลูกจ้างประจำ) -> 3 (พ.ก.ส.) หรือ 4 (ลูกจ้างชั่วคราวเงินบำรุง):
      //    ล้าง position_no ของบุคลากรเป็น NULL ทันที และเก็บเลขตำแหน่งเดิมเป็น "อัตราว่าง" ใน รพ.สต. และกลุ่มงานเดิม
      // 2) หากเดิมเป็น 3 หรือ 4 แต่ยังมีเลขข้าราชการ/ลูกจ้างประจำค้างอยู่ ก็ล้างออกเป็น NULL และแยกเป็นอัตราว่างเช่นกัน
      // 3) หากไม่ได้เปลี่ยนจาก 1/2 -> 3/4 และ Admin/Super Admin กรอกเลขตำแหน่งเอง (ที่ไม่ใช่รูปแบบเลขข้าราชการ/ลูกจ้างประจำเดิมที่ค้างอยู่) ยังคงอนุญาตให้เว้นว่างหรือบันทึกได้ตามกฎข้อ 8
      if (isTempRestrictedType) {
        if (isSwitchingCivilToTemp || hasMismatchedCivilPosOnTemp) {
          normPositionNo = null;
          if (prevHasValidPosNoForVacancy) {
            shouldPreserveOldPosOnTypeChange = true;
            oldPosNoForTypeChange = prevPosNoFormatted;
          }
        } else if (!actorStatus.isAdmin) {
          normPositionNo = null;
        } else {
          const cleanAdminTempPos = normalizeSpaces(normPositionNo || '');
          normPositionNo = (!cleanAdminTempPos || cleanAdminTempPos === '-' || cleanAdminTempPos === 'รอเลขตำแหน่ง') ? null : cleanAdminTempPos;
        }
      }
      const preAllowedEmp = new Set(['เสียชีวิต', 'ย้ายไปต่างจังหวัด', 'เกษียณอายุ', 'ย้ายไปหน่วยงานอื่น', 'ไม่ต่อสัญญา', 'ลาออก']);
      const preEmpStatus = preAllowedEmp.has(normalizeSpaces(rec.employment_status !== undefined ? rec.employment_status : (prevData70Row ? prevData70Row.employment_status : '')))
        ? normalizeSpaces(rec.employment_status !== undefined ? rec.employment_status : (prevData70Row ? prevData70Row.employment_status : ''))
        : '';
      const preSmlSeq = Number(rec.sml_seq || 0) || 0;
      const preHname = normalizeSpaces(rec.hname || '');
      const preRule = getPositionPrefixRule(rec.current_position, prePersonnelType);

      // กฎตรวจสอบบังคับก่อนบันทึก (#073 / #076): บล็อกตำแหน่งกลุ่มงาน ผอ.รพ.สต. ที่ไม่ใช่ 4 ตำแหน่งมาตรฐาน, บล็อกตำแหน่งที่ไม่ตรงกลุ่มงาน S/M/L และควบคุมตำแหน่งนอกกรอบ/ลูกจ้างประจำ (เฉพาะ M/L + โควตาไม่เกิน 12/14 + ลงแทนเฉพาะช่องเจ้าพนักงาน)
      const preSmlSize = String(rec.facility_size || rec.sml_size || (prevData70Row ? (prevData70Row.facility_size || prevData70Row.sml_size) : '') || '').trim().toUpperCase();
      const posWgCheck = validatePersonWorkgroupAndPosition2570({
        position: rec.current_position || '',
        work_group: rec.work_group || '',
        sml_size: preSmlSize,
        personnel_type: prePersonnelType,
        position_no: normPositionNo || '',
        is_vacant: false
      });
      if (!posWgCheck.ok) {
        db.close();
        return new Response(JSON.stringify({
          success: false,
          code: posWgCheck.code || 'STANDARD_VALIDATION_FAILED',
          message: posWgCheck.message
        }), { status: 400, headers: corsHeaders });
      }
      if (!preEmpStatus && posWgCheck.is_out_of_framework && (preSmlSize === 'M' || preSmlSize === 'L') && preSmlSeq > 0) {
        const quotaCheck = await checkOutOfFrameworkQuotaInDb(db, {
          smlSeq: preSmlSeq,
          smlSize: preSmlSize,
          targetCid: cid,
          workGroup: rec.work_group || ''
        });
        if (!quotaCheck.ok) {
          db.close();
          return new Response(JSON.stringify({
            success: false,
            code: quotaCheck.code || 'OUT_OF_FRAMEWORK_QUOTA_FULL',
            message: quotaCheck.message
          }), { status: 400, headers: corsHeaders });
        }
      }

      let assumedVacantRow = null;
      let lifecycleEventNote = '';
      let previousPositionNoOnChange = '';
      let positionChangedAutoReassigned = false;
      let shouldPreserveOldPosAsVacant = false;
      let legacyMophAutoOldPos = '';
      let adminConfirmedAutoTempPos = false;
      const requestedConfirmAutoTemp = Boolean(rec.confirm_auto_temp_pos || body.confirm_auto_temp_pos);

      if (!preEmpStatus && !isTempMaintenanceType(prePersonnelType) && preRule) {
        // กรณีข้าราชการถ่ายโอนมาใหม่ที่มีเลขตำแหน่งเดิมจาก สธ. (เช่น 75230 หรือไม่มี (ถ)):
        // เก็บเลขเดิมไว้ใน position_history แล้วออกเลขมาตรฐาน MAX+1 ที่มี (ถ) ชั่วคราวให้อัตโนมัติ (รอแอดมินตรวจสอบ/แก้ไข)
        if (prePersonnelType === 'ข้าราชการ' && !requestedAssumeVacantCid && isLegacyMophPositionNo(normPositionNo)) {
          legacyMophAutoOldPos = normalizeSpaces(rec.position_no || normPositionNo);
          const genMophInfo = await computeNextPositionNoForRule(db, preRule);
          if (genMophInfo.nextPositionNo) {
            normPositionNo = genMophInfo.nextPositionNo;
            lifecycleEventNote = `ถ่ายโอนมาใหม่ (เลขตำแหน่งเดิม สธ.: ${legacyMophAutoOldPos}) → ระบบออกเลขชั่วคราว ${normPositionNo} อัตโนมัติ (รอแอดมินตรวจสอบ/แก้ไข)`;
          }
        }
        // กรณีแอดมินแก้ไขเลขตำแหน่งชั่วคราวเป็นเลขคำสั่งจริง หรือกดยืนยันความถูกต้อง -> ปลดป้ายรอแอดมินแก้ไข
        if (!legacyMophAutoOldPos && actorStatus.isAdmin && prevData70Row) {
          const prevAutoSt = parseAutoTempPosStatus(prevData70Row.position_history);
          if (prevAutoSt.isPendingAdminReview && !isEmptyPositionNoValue(normPositionNo) && !isLegacyMophPositionNo(normPositionNo)) {
            const posWasEditedByAdmin = normalizePositionNoKey(normPositionNo) !== normalizePositionNoKey(prevData70Row.position_no || '');
            if (posWasEditedByAdmin || requestedConfirmAutoTemp) {
              adminConfirmedAutoTempPos = true;
              lifecycleEventNote = lifecycleEventNote || `แอดมินตรวจสอบและยืนยันเลขตำแหน่งแล้ว (${normPositionNo})`;
            }
          }
        }
        // กรณีที่ 2 (Sequential MAX+1 + คงเลขตำแหน่งเก่าไว้เป็น "อัตราว่าง" เมื่อแอดมินแก้ไข/เปลี่ยนตำแหน่งรายบุคคลในระบบ):
        // ตรวจสอบว่ารหัส 9 หลักแรกเปลี่ยนจากเดิมหรือไม่ และผู้ใช้ยังไม่ได้กรอกเลขใหม่ที่ตรงรหัสตำแหน่งใหม่
        const prevPosRule = prevData70Row ? getPositionPrefixRule(prevData70Row.current_position, prevData70Row.personnel_type) : null;
        const prevPosParts = prevData70Row ? extractPositionNoParts(prevData70Row.position_no) : { isEmpty: true, digits9: '' };
        const inputPosParts = extractPositionNoParts(normPositionNo);
        const prevDigits9 = prevPosParts.digits9 || (prevPosRule ? prevPosRule.digits9 : '');
        const positionPrefixChanged = Boolean(
          prevData70Row &&
          !isSwitchingTempToCivil &&
          actorStatus.isAdmin &&
          prevDigits9 &&
          preRule.digits9 &&
          prevDigits9 !== preRule.digits9
        );
        const inputAlreadyMatchesNewPrefix = Boolean(!inputPosParts.isEmpty && inputPosParts.digits9 === preRule.digits9);

        if (positionPrefixChanged && !isEmptyPositionNoValue(prevData70Row.position_no)) {
          previousPositionNoOnChange = formatPositionNumber(prevData70Row.position_no || '');
          shouldPreserveOldPosAsVacant = true;
        }

        if (requestedAssumeVacantCid) {
          // ตรวจสอบเข้มงวดฝั่ง Server: แถวที่ขอสวมต้องเป็นอัตราว่างใน รพ.สต. เดียวกันและตำแหน่งเดียวกันเท่านั้น
          const qVacTarget = await db.query(`SELECT * FROM personnel_data70 WHERE cid = ${sqlEsc(requestedAssumeVacantCid)} LIMIT 1;`);
          const vacRow = qVacTarget.rows && qVacTarget.rows.length > 0 ? qVacTarget.rows[0] : null;
          if (!vacRow) {
            db.close();
            return new Response(JSON.stringify({ success: false, message: '❌ ไม่พบรายการอัตราว่างที่เลือกไว้ (อาจมีผู้สวมใช้ไปแล้ว) กรุณารีเฟรชและตรวจสอบใหม่' }), { headers: corsHeaders });
          }
          const vacIsActuallyVacant = isVacantPersonnelRow(vacRow) || isSeparatedStatusValue(vacRow.employment_status);
          if (!vacIsActuallyVacant) {
            db.close();
            return new Response(JSON.stringify({ success: false, message: `⛔ เลขตำแหน่ง "${vacRow.position_no}" มีผู้ครองตำแหน่งอยู่แล้ว ไม่สามารถสวมทับได้` }), { headers: corsHeaders });
          }
          const sameHospital = (preSmlSeq > 0 && Number(vacRow.sml_seq || 0) === preSmlSeq)
            || (preHname && normalizeSpaces(vacRow.hname || '') === preHname);
          if (!sameHospital) {
            db.close();
            return new Response(JSON.stringify({
              success: false,
              message: `⛔ ห้ามดึงเลขตำแหน่งว่างข้ามมาจาก รพ.สต. อื่นโดยเด็ดขาด!\n• เลขตำแหน่ง "${vacRow.position_no}" อยู่ที่: ${vacRow.hname || '-'}\n• บุคลากรสังกัด: ${preHname || '-'}`
            }), { headers: corsHeaders });
          }
          const vacParts = extractPositionNoParts(vacRow.position_no);
          const vacRule = getPositionPrefixRule(vacRow.current_position, vacRow.personnel_type);
          const samePos = (vacParts.digits9 && vacParts.digits9 === preRule.digits9)
            || (vacRule && vacRule.digits9 === preRule.digits9);
          if (!samePos) {
            db.close();
            return new Response(JSON.stringify({
              success: false,
              message: `⛔ ตำแหน่งไม่ตรงกัน! เลขว่าง "${vacRow.position_no}" (${vacRow.current_position || '-'}) ไม่สามารถสวมให้ตำแหน่ง "${rec.current_position || '-'}" ได้`
            }), { headers: corsHeaders });
          }
          assumedVacantRow = vacRow;
          normPositionNo = formatPositionNumber(vacRow.position_no || normPositionNo);
          if (isSwitchingTempToCivil) {
            lifecycleEventNote = `บรรจุข้าราชการ (จาก พ.ก.ส./ลูกจ้าง) สวมเลขว่างเดิม (${normPositionNo}) ใน รพ.สต. เดียวกันและลบแถวอัตราว่างเดิมแล้ว`;
          } else if (positionPrefixChanged) {
            previousPositionNoOnChange = formatPositionNumber(prevData70Row.position_no || '');
            positionChangedAutoReassigned = true;
            lifecycleEventNote = `เปลี่ยนตำแหน่ง ${normalizeSpaces(prevData70Row.current_position || '-')} (${previousPositionNoOnChange || '-'}) → ${normalizeSpaces(rec.current_position || '-')} | สวมเลขตำแหน่งว่างเดิมใน รพ.สต. เดียวกัน: ${normPositionNo}`;
          } else {
            lifecycleEventNote = `สวมเลขตำแหน่งว่างเดิมของ รพ.สต. เดียวกัน (${normPositionNo})`;
          }
        } else if (positionPrefixChanged && !inputAlreadyMatchesNewPrefix) {
          // แอดมินเปลี่ยนชื่อตำแหน่งให้บุคลากรจนรหัส 9 หลักแรกเปลี่ยน:
          // กฎข้อ 3: ตรวจหาอัตราว่างตำแหน่งใหม่ใน รพ.สต. เดียวกันก่อนเสมอ -> หากไม่มี รันเลขใหม่ MAX+1 ต่อเนื่องทันที
          previousPositionNoOnChange = formatPositionNumber(prevData70Row.position_no || '');
          const oldPosName = normalizeSpaces(prevData70Row.current_position || '-');
          const newPosName = normalizeSpaces(rec.current_position || '-');
          const sameHospVacants = allowAutoAssumeVacant
            ? await findVacantPositionsInHospital(db, preSmlSeq, preHname, rec.current_position, prePersonnelType)
            : [];
          if (sameHospVacants.length > 0) {
            assumedVacantRow = sameHospVacants[0];
            normPositionNo = formatPositionNumber(assumedVacantRow.position_no);
            positionChangedAutoReassigned = true;
            lifecycleEventNote = `เปลี่ยนตำแหน่ง ${oldPosName} (เลขเดิม: ${previousPositionNoOnChange || '-'}) → ${newPosName} | สวมเลขตำแหน่งว่างเดิมใน รพ.สต. เดียวกัน: ${normPositionNo}`;
          } else {
            const genInfo = await computeNextPositionNoForRule(db, preRule);
            if (genInfo.nextPositionNo) {
              normPositionNo = genInfo.nextPositionNo;
              positionChangedAutoReassigned = true;
              lifecycleEventNote = `เปลี่ยนตำแหน่ง ${oldPosName} (เลขเดิม: ${previousPositionNoOnChange || '-'}) → ${newPosName} | รันเลขตำแหน่งใหม่ต่อเนื่อง MAX+1: ${normPositionNo}`;
            }
          }
        } else if (isEmptyPositionNoValue(normPositionNo)) {
          // ไม่มีเลขตำแหน่งที่กรอก: ค้นหาอัตราว่างใน รพ.สต. เดียวกันและตำแหน่งเดียวกันก่อนเสมอ
          const sameHospVacants = allowAutoAssumeVacant
            ? await findVacantPositionsInHospital(db, preSmlSeq, preHname, rec.current_position, prePersonnelType)
            : [];
          if (sameHospVacants.length > 0 && (isSwitchingTempToCivil || !prevData70Row || isEmptyPositionNoValue(prevData70Row.position_no))) {
            assumedVacantRow = sameHospVacants[0];
            normPositionNo = formatPositionNumber(assumedVacantRow.position_no);
            lifecycleEventNote = isSwitchingTempToCivil
              ? `บรรจุข้าราชการ (จาก พ.ก.ส./ลูกจ้าง) สวมเลขว่างเดิม (${normPositionNo}) ใน รพ.สต. เดียวกันและลบแถวอัตราว่างเดิมแล้ว`
              : `สวมเลขตำแหน่งว่างเดิมใน รพ.สต. เดียวกันอัตโนมัติ (${normPositionNo})`;
          } else if (autoGeneratePositionNo) {
            const genInfo = await computeNextPositionNoForRule(db, preRule);
            if (genInfo.nextPositionNo) {
              normPositionNo = genInfo.nextPositionNo;
              lifecycleEventNote = `ออกเลขตำแหน่งใหม่อัตโนมัติ MAX+1 (${normPositionNo})`;
            }
          } else if (!normPositionNo || normPositionNo === '-') {
            // ไม่พบอัตราว่างใน รพ.สต. นี้ -> บันทึกไว้ในสถานะ "รอเลขตำแหน่ง" (จัดเรียงอยู่กลุ่มย่อยที่ 2)
            normPositionNo = 'รอเลขตำแหน่ง';
            if (isSwitchingTempToCivil) {
              lifecycleEventNote = `บรรจุข้าราชการ (จาก พ.ก.ส./ลูกจ้าง) — ไม่พบอัตราว่างในตำแหน่งนี้ของ รพ.สต. (บันทึกในสถานะรอเลขตำแหน่งต่อท้ายกลุ่มงาน)`;
            }
          }
        }
      }

      // ตรวจสอบ เลข 13 หลัก, ชื่อ-สกุล และ เลขตำแหน่งปัจจุบัน ห้ามซ้ำกับคนอื่น พร้อมแจ้งข้อมูลติดต่อของคู่กรณี
      const { duplicateCid, duplicateName, duplicatePosNo, autoHealPlaceholderCid } = await checkData70Duplicates(
        db,
        cid,
        normFullname,
        normPositionNo,
        originalCid,
        isNewRecord,
        assumedVacantRow ? assumedVacantRow.cid : ''
      );
      if (duplicateCid || duplicateName || duplicatePosNo) {
        db.close();
        const fmtOwner = (d) => `ชื่อ-สกุล: ${d.fullname || '-'} | เลข 13 หลัก: ${d.cid || '-'} | สังกัด: ${d.hname || '-'} | ตำแหน่ง: ${d.current_position || ''} ${d.current_level || ''} | เลขตำแหน่ง: ${d.position_no || '-'} | 📞 เบอร์โทรติดต่อ: ${d.phone || 'ไม่พบเบอร์โทรในระบบ'} | อีเมล: ${d.email || '-'}`;
        const errMsgs = [];
        if (duplicateCid) {
          errMsgs.push(`⚠️ เลขประจำตัวประชาชน 13 หลัก "${cid}" ซ้ำกับข้อมูลของ:\n👉 ${fmtOwner(duplicateCid)}`);
        }
        if (duplicateName) {
          errMsgs.push(`⚠️ ชื่อ-สกุล "${normFullname}" ซ้ำกับข้อมูลของ:\n👉 ${fmtOwner(duplicateName)}`);
        }
        if (duplicatePosNo) {
          errMsgs.push(`⚠️ เลขตำแหน่งปัจจุบัน "${normPositionNo}" ซ้ำกับข้อมูลของ:\n👉 ${fmtOwner(duplicatePosNo)}`);
        }
        errMsgs.push(`\n💡 กรุณาติดต่อประสานงานระหว่างทั้ง 2 ท่านตามเบอร์โทรศัพท์ข้างต้น เพื่อตรวจสอบและแก้ไขข้อมูลไปด้วยกัน`);
        return new Response(JSON.stringify({
          success: false,
          duplicate_cid: duplicateCid,
          duplicate_name: duplicateName,
          duplicate_pos_no: duplicatePosNo,
          message: errMsgs.join('\n\n')
        }), { headers: corsHeaders });
      }

      // Auto-Heal: หากพบแถวเดิมชื่อเดียวกันที่ใช้เลขปลอม/ผิด Checksum ให้โอนมาใช้เลข 13 หลักจริงของผู้ใช้อัตโนมัติ
      if (autoHealPlaceholderCid && isValidThaiCid(cid) && autoHealPlaceholderCid !== cid) {
        try {
          const qExistsReal = await db.query(`SELECT 1 FROM personnel_data70 WHERE TRIM(cid) = ${sqlEsc(cid)} LIMIT 1;`);
          if (!qExistsReal.rows || qExistsReal.rows.length === 0) {
            await db.query(`UPDATE personnel_data70 SET cid = ${sqlEsc(cid)} WHERE TRIM(cid) = ${sqlEsc(autoHealPlaceholderCid)};`);
          } else {
            await db.query(`DELETE FROM personnel_data70 WHERE TRIM(cid) = ${sqlEsc(autoHealPlaceholderCid)};`);
          }
        } catch (healErr) {
          console.error('Auto-heal placeholder CID failed:', healErr);
        }
      }

      let seqNo = Number(rec.seq_no || 0);
      if (!seqNo || seqNo <= 0) {
        if (assumedVacantRow && Number(assumedVacantRow.seq_no) > 0) {
          seqNo = Number(assumedVacantRow.seq_no);
        } else if (prevData70Row && Number(prevData70Row.seq_no) > 0) {
          seqNo = Number(prevData70Row.seq_no);
        } else {
          const qMax = await db.query("SELECT COALESCE(MAX(seq_no), 0) + 1 AS next_seq FROM personnel_data70;");
          seqNo = Number(qMax.rows[0]?.next_seq || 1);
        }
      }

      const smlSeq = Number(rec.sml_seq || 0) || 0;
      const personnelType = normalizePersonnelType(rec.personnel_type, rec.current_position);
      const isTempRestricted = isTempMaintenanceType(personnelType);
      const salary = Number(String(rec.salary || 0).replace(/,/g, '')) || 0;
      const ptsAllowance = Number(String(rec.pts_allowance || 0).replace(/,/g, '')) || 0;
      const ch11Allowance = Number(String(rec.ch11_allowance || 0).replace(/,/g, '')) || 0;

      // กฎการตรวจสอบฝั่ง Backend สำหรับประเภท 3 (พ.ก.ส.) และประเภท 4 (ลูกจ้างชั่วคราวเงินบำรุง):
      // บังคับเซ็ตฟิลด์เฉพาะข้าราชการ/ลูกจ้างประจำทั้งหมดเป็น NULL เสมอ และไม่บันทึกค่าเล่าเรียนบุตร 1-3 / ประวัติเปลี่ยนตำแหน่ง 1-14
      const allowance = isTempRestricted ? null : (Number(String(rec.allowance || 0).replace(/,/g, '')) || 0);
      const posAllowance = isTempRestricted ? null : (Number(String(rec.position_allowance || 0).replace(/,/g, '')) || 0);
      const psrAllowance = isTempRestricted ? null : (Number(String(rec.psr_allowance || 0).replace(/,/g, '')) || 0);
      const houseRent = isTempRestricted ? null : (Number(String(rec.house_rent || 0).replace(/,/g, '')) || 0);
      const child1SchoolType = isTempRestricted ? null : String(rec.child1_school_type || '').trim();
      const child1Grade = isTempRestricted ? null : String(rec.child1_grade || '').trim();
      const child1Tuition = isTempRestricted ? null : (Number(String(rec.child1_tuition || 0).replace(/,/g, '')) || 0);
      const child2SchoolType = isTempRestricted ? null : String(rec.child2_school_type || '').trim();
      const child2Grade = isTempRestricted ? null : String(rec.child2_grade || '').trim();
      const child2Tuition = isTempRestricted ? null : (Number(String(rec.child2_tuition || 0).replace(/,/g, '')) || 0);
      const child3SchoolType = isTempRestricted ? null : String(rec.child3_school_type || '').trim();
      const child3Grade = isTempRestricted ? null : String(rec.child3_grade || '').trim();
      const child3Tuition = isTempRestricted ? null : (Number(String(rec.child3_tuition || 0).replace(/,/g, '')) || 0);
      const childrenTuitionSum = isTempRestricted ? 0 : ((child1Tuition || 0) + (child2Tuition || 0) + (child3Tuition || 0));
      // ยึดผลรวมจากรายละเอียดค่าเล่าเรียนบุตร (คนที่ 1-3) เป็นหลักเสมอ (ห้ามกรอกช่องหลักแยก)
      const childTuition = isTempRestricted ? null : childrenTuitionSum;
      const gpfMemberVal = isTempRestricted ? null : normalizeGpfMemberValue(rec.gpf_member);
      const gpfAmount = isTempRestricted ? null : (Number(String(rec.gpf_amount || 0).replace(/,/g, '')) || 0);
      const calcTotal = isTempRestricted
        ? (salary + ptsAllowance + ch11Allowance)
        : (salary + allowance + posAllowance + ptsAllowance + psrAllowance + houseRent + childTuition + gpfAmount + ch11Allowance);
      const totalIncome = calcTotal;

      const changeCols = [];
      const changeVals = [];
      const changeUpds = [];
      for (let i = 1; i <= 14; i++) {
        const cDate = isTempRestricted ? null : formatThaiDateISO(rec[`change_date_${i}`] || '');
        const cPos = isTempRestricted
          ? null
          : (i <= 7 ? sanitizeData70ChangePos1To7(rec[`change_pos_${i}`]) : sanitizeData70ChangePos8To14(rec[`change_pos_${i}`]));
        const cLvl = isTempRestricted
          ? null
          : (i <= 7 ? sanitizeData70ChangeLevel1To7(rec[`change_level_${i}`]) : sanitizeData70ChangeLevel8To14(rec[`change_level_${i}`]));
        rec[`change_date_${i}`] = cDate;
        rec[`change_pos_${i}`] = cPos;
        rec[`change_level_${i}`] = cLvl;
        changeCols.push(`change_date_${i}`, `change_pos_${i}`, `change_level_${i}`);
        changeVals.push(sqlEscNullable(cDate), sqlEscNullable(cPos), sqlEscNullable(cLvl));
        changeUpds.push(
          `change_date_${i} = VALUES(change_date_${i})`,
          `change_pos_${i} = VALUES(change_pos_${i})`,
          `change_level_${i} = VALUES(change_level_${i})`
        );
      }

      const cleanSavedPhone = sanitizePhoneCandidate(rec.phone);
      const rawPhone = cleanSavedPhone ? formatThaiPhoneDisplay(cleanSavedPhone) : '';
      const rawEmail = sanitizeImportEmail(rec.email);
      const contractType = normalizeContractType(rec.contract_type, personnelType);
      const wagePayType = normalizeWagePayType(rec.wage_pay_type, personnelType);
      let contractStartDate = isTempRestricted ? formatThaiDateISO(rec.contract_start_date || '') : '';
      let contractEndDate = isTempRestricted ? formatThaiDateISO(rec.contract_end_date || '') : '';
      const rawContractStatus = isTempRestricted ? normalizeSpaces(rec.contract_status || 'ยังอยู่ในสัญญา (ปกติ)') : '';
      let contractStatus = isTempRestricted ? (rawContractStatus || 'ยังอยู่ในสัญญา (ปกติ)') : '';
      let contractEndReason = isTempRestricted ? normalizeSpaces(rec.contract_end_reason || '').slice(0, 255) : '';
      let resignDate = isTempRestricted ? formatThaiDateISO(rec.resign_date || '') : '';
      const renewStartDate = isTempRestricted ? formatThaiDateISO(rec.renew_start_date || '') : '';
      const renewEndDate = isTempRestricted ? formatThaiDateISO(rec.renew_end_date || '') : '';
      const renewOrderNo = isTempRestricted ? normalizeSpaces(rec.renew_order_no || '') : '';
      let pendingContractOrderToLog = null;

      const sanitizedCurPos = sanitizeData70CurrentPosition(rec.current_position, rec.current_level, personnelType, wagePayType);
      rec.current_position = sanitizedCurPos.pos;
      rec.current_level = sanitizedCurPos.level;
      rec.work_group = normalizeWorkGroupNullable(rec.work_group);
      rec.personnel_type = personnelType;
      rec.contract_type = contractType;
      rec.wage_pay_type = wagePayType;
      rec.first_position = sanitizeData70FirstPosition(rec.first_position);
      rec.first_level = isTempRestricted ? null : sanitizeData70FirstLevel(rec.first_level);
      rec.transfer_type = isTempRestricted ? null : sanitizeData70TransferType(rec.transfer_type);
      rec.edu_major = sanitizeData70EduMajor(rec.edu_major);

      // สถานะการดำรงตำแหน่งรายบุคคล (รองรับ เสียชีวิต / ย้ายไปต่างจังหวัด / เกษียณอายุ / ย้ายไปหน่วยงานอื่น / ไม่ต่อสัญญา / ลาออก หรือค่าว่าง=ปฏิบัติงานปกติ)
      const ALLOWED_EMP_STATUSES = new Set(['เสียชีวิต', 'ย้ายไปต่างจังหวัด', 'เกษียณอายุ', 'ย้ายไปหน่วยงานอื่น', 'ไม่ต่อสัญญา', 'ลาออก']);
      const rawEmpStatus = normalizeSpaces(rec.employment_status !== undefined ? rec.employment_status : (prevData70Row ? prevData70Row.employment_status : ''));
      let empStatus = ALLOWED_EMP_STATUSES.has(rawEmpStatus) ? rawEmpStatus : '';
      const nowThEmp = new Date(Date.now() + (7 * 60 * 60 * 1000));
      const defaultBeToday = `${nowThEmp.getUTCFullYear() + 543}-${String(nowThEmp.getUTCMonth() + 1).padStart(2, '0')}-${String(nowThEmp.getUTCDate()).padStart(2, '0')}`;
      let empStatusDate = empStatus
        ? (formatThaiDateISO(rec.employment_status_date !== undefined ? rec.employment_status_date : (prevData70Row ? prevData70Row.employment_status_date : '')) || defaultBeToday)
        : '';
      let empStatusNote = empStatus
        ? normalizeSpaces(rec.employment_status_note !== undefined ? rec.employment_status_note : (prevData70Row ? prevData70Row.employment_status_note : '')).slice(0, 255)
        : '';

      // กลไกจัดการสถานะเมื่อครบกำหนดสัญญาจ้าง (ลูกจ้างชั่วคราวเงินบำรุง / พ.ก.ส. #098)
      if (isTempRestricted) {
        if (contractStatus.includes('ต่อสัญญา') && !contractStatus.includes('ไม่ต่อสัญญา')) {
          const oldStart = contractStartDate || formatThaiDateISO(prevData70Row?.contract_start_date || '');
          const oldEnd = contractEndDate || formatThaiDateISO(prevData70Row?.contract_end_date || '');
          if (renewStartDate && renewEndDate) {
            contractStartDate = renewStartDate;
            contractEndDate = renewEndDate;
            contractStatus = 'ยังอยู่ในสัญญา (ปกติ)';
            contractEndReason = '';
            resignDate = '';
            if (empStatus === 'ไม่ต่อสัญญา' || empStatus === 'ลาออก') {
              empStatus = '';
              empStatusDate = '';
              empStatusNote = '';
            }
            const yearTag = renewStartDate.slice(0, 4) || defaultBeToday.slice(0, 4);
            pendingContractOrderToLog = {
              order_type: 'ต่อสัญญาจ้าง',
              order_no: renewOrderNo || `ต่อสัญญา/${yearTag}`,
              order_date: defaultBeToday,
              effective_date: renewStartDate,
              remark: `ต่อสัญญาจ้าง (${contractType || personnelType}) | เดิม: ${oldStart || '-'} ถึง ${oldEnd || '-'} → ใหม่: ${renewStartDate} ถึง ${renewEndDate}`
            };
          }
        } else if (contractStatus.includes('ไม่ต่อสัญญา') || contractStatus.includes('ลาออก')) {
          const termType = contractStatus.includes('ไม่ต่อสัญญา') ? 'ไม่ต่อสัญญา' : 'ลาออก';
          const effTermDate = resignDate || contractEndDate || defaultBeToday;
          resignDate = effTermDate;
          empStatus = termType;
          empStatusDate = effTermDate;
          empStatusNote = contractEndReason || `${termType} (สิ้นสุดสัญญา ${contractEndDate || effTermDate})`;
          const yearTag = effTermDate.slice(0, 4) || defaultBeToday.slice(0, 4);
          pendingContractOrderToLog = {
            order_type: termType,
            order_no: `${termType}/${yearTag}`,
            order_date: defaultBeToday,
            effective_date: effTermDate,
            remark: contractEndReason || `${termType} (${contractType || personnelType} สิ้นสุดสัญญา ${contractEndDate || effTermDate})`
          };
        }
      }
      rec.contract_start_date = contractStartDate;
      rec.contract_end_date = contractEndDate;
      rec.contract_status = contractStatus;
      rec.contract_end_reason = contractEndReason;
      rec.resign_date = resignDate;

      // สถานะพ้นจากตำแหน่ง (เสียชีวิต / ย้ายไปต่างจังหวัด / เกษียณอายุ) ถูกเก็บในคอลัมน์ employment_status / employment_status_date / employment_status_note โดยตรง
      // ไม่เขียนข้อความนอกมาตรฐานลงใน change_pos_1..14 เพื่อรักษาความถูกต้องของตัวเลือกตำแหน่งมาตรฐานทั้ง 14 ครั้ง
      const autoHistSlotUsed = 0;

      const stdBirthDate = formatThaiDateISO(rec.birth_date || '');
      const stdTransferDate = formatThaiDateISO(rec.transfer_date || '');
      const stdFirstAppointDate = formatThaiDateISO(rec.first_appoint_date || '');

      // กฎส่วนที่ 3.1 (คงเลขตำแหน่งเดิมเป็น "อัตราว่าง" เมื่อพ้นจากตำแหน่ง: เกษียณอายุ / ย้ายไปต่างจังหวัด / เสียชีวิต)
      const keepPositionNo = formatPositionNumber(normPositionNo || prevData70Row?.position_no || '');
      const effectiveFacilitySize = String(rec.facility_size || rec.sml_size || prevData70Row?.facility_size || prevData70Row?.sml_size || '').trim().toUpperCase();
      const appendHist = (oldHist, entry) => {
        const prev = String(oldHist || '').trim();
        const add = String(entry || '').trim();
        if (!add) return prev;
        return prev ? `${prev} | ${add}` : add;
      };
      let convertedToVacantCid = '';
      let savedPosHistoryForResp = String(prevData70Row?.position_history || '').trim();
      const isPermOrOutOfFwNow = isOutOfFrameworkOrPermanentPosition2570(
        rec.current_position || prevData70Row?.current_position || '',
        personnelType,
        keepPositionNo
      );
      const prevWasPermOrOutOfFw = Boolean(prevData70Row && isOutOfFrameworkOrPermanentPosition2570(
        prevData70Row.current_position || '',
        prevData70Row.personnel_type || '',
        prevData70Row.position_no || ''
      ));
      let permRestoredOnDepart = null;
      if (empStatus && (isPermOrOutOfFwNow || prevWasPermOrOutOfFw)) {
        // ขาออก (#077): เมื่อลูกจ้างประจำพ้นสภาพ/เกษียณ/ย้ายออก -> ดึงเลขข้าราชการเดิมที่พักไว้กลับคืนเป็น [อัตราว่าง] ในช่องเดิมอัตโนมัติ
        permRestoredOnDepart = await restoreParkedCivilPositionForPermanentEmployee(db, {
          permCid: cid,
          prevSmlSeq: Number(prevData70Row?.sml_seq || smlSeq || 0),
          prevHname: prevData70Row?.hname || rec.hname || '',
          prevSmlSize: effectiveFacilitySize,
          permFullname: normFullname || prevData70Row?.fullname || cid,
          departureReason: empStatus,
          defaultBeToday: empStatusDate || defaultBeToday,
          clearFrameworkIfUnparked: true
        });
      }
      if (empStatus && permRestoredOnDepart && permRestoredOnDepart.restored.length > 0) {
        if (prevData70Row) {
          await db.query(`DELETE FROM personnel_data70 WHERE cid = ${sqlEsc(cid)};`);
        }
        convertedToVacantCid = permRestoredOnDepart.restored[0].vacantCid || 'RESTORED_CIVIL_VACANT';
        lifecycleEventNote = `♻️ ${permRestoredOnDepart.summaryText}`;
      } else if (empStatus && !isEmptyPositionNoValue(keepPositionNo) && !isTempMaintenanceType(personnelType)) {
        const vacCid = await generateUniqueVacantCid(db);
        const vacNoteText = `อัตราว่าง (เดิม: ${normFullname || cid} | ${empStatus} วันที่ ${empStatusDate}${empStatusNote ? ' | ' + empStatusNote : ''})`.slice(0, 255);
        const vacHistText = appendHist(prevData70Row?.position_history, `[${empStatusDate || defaultBeToday}] ว่างจากการ${empStatus}ของ ${normFullname || cid}`);
        // แปลงแถวเดิมเป็นแถว "อัตราว่าง" โดยคง seq_no, รพ.สต., กลุ่มงาน, ตำแหน่ง และเลขตำแหน่งเดิมไว้ครบถ้วน (ห้ามลบเลขตำแหน่ง)
        if (prevData70Row) {
          await db.query(`DELETE FROM personnel_data70 WHERE cid = ${sqlEsc(cid)};`);
        }
        await db.query(`
          INSERT INTO personnel_data70 (
            seq_no, sml_seq, hname, sml_size, facility_size, cid, bank_account, fullname, birth_date, transfer_date,
            current_position, current_level, work_group, position_no, position_history, edu_degree, edu_major,
            salary, allowance, position_allowance, pts_allowance, psr_allowance, house_rent, child_tuition,
            gpf_member, gpf_amount, ch11_allowance, total_income, coop_member,
            first_appoint_date, first_position, first_level,
            phone, email,
            employment_status, employment_status_date, employment_status_note,
            personnel_type, contract_type, wage_pay_type, contract_start_date, contract_end_date
          ) VALUES (
            ${seqNo},
            ${smlSeq},
            ${sqlEsc(String(rec.hname || prevData70Row?.hname || '').trim())},
            ${sqlEsc(effectiveFacilitySize)},
            ${sqlEsc(effectiveFacilitySize)},
            ${sqlEsc(vacCid)},
            '',
            'อัตราว่าง',
            '',
            '',
            ${sqlEsc(String(rec.current_position || prevData70Row?.current_position || '').trim())},
            ${sqlEsc(String(rec.current_level || prevData70Row?.current_level || '').trim())},
            ${sqlEsc(normalizeWorkGroupNullable(rec.work_group || prevData70Row?.work_group || ''))},
            ${sqlEsc(keepPositionNo)},
            ${sqlEsc(vacHistText)},
            '',
            '',
            0, 0, 0, 0, 0, 0, 0,
            'ไม่เป็น', 0, 0, 0, 'ไม่ได้เป็นสมาชิกสหกรณ์',
            '', '', '',
            '', '',
            ${sqlEsc(empStatus)},
            ${sqlEsc(empStatusDate)},
            ${sqlEsc(vacNoteText)},
            ${sqlEsc(personnelType)},
            '', '', '', ''
          );
        `);
        convertedToVacantCid = vacCid;
        lifecycleEventNote = `คงเลขตำแหน่ง "${keepPositionNo}" ไว้ใน ${String(rec.hname || prevData70Row?.hname || '').trim()} (${String(rec.work_group || prevData70Row?.work_group || '').trim()}) และเปลี่ยนชื่อ-สกุลเป็น "อัตราว่าง" อัตโนมัติ`;
      } else {
        // สร้างประวัติที่มาของเลขตำแหน่ง (position_history) อัตโนมัติตามเหตุการณ์ที่เกิดขึ้น
        let nextPosHistory = String(prevData70Row?.position_history || '').trim();
        if (legacyMophAutoOldPos) {
          nextPosHistory = appendHist(nextPosHistory, buildLegacyMophHistoryEntry(defaultBeToday, legacyMophAutoOldPos));
        } else if (adminConfirmedAutoTempPos) {
          nextPosHistory = appendHist(nextPosHistory, buildAdminConfirmedPosHistoryEntry(defaultBeToday, normPositionNo));
        } else if (assumedVacantRow) {
          if (isSwitchingTempToCivil) {
            nextPosHistory = appendHist(assumedVacantRow.position_history || nextPosHistory, `[${defaultBeToday}] บรรจุข้าราชการ (จาก พ.ก.ส./ลูกจ้าง) สวมเลขว่างเดิม (${normPositionNo})`);
          } else {
            const prevVacDesc = normalizeSpaces(assumedVacantRow.employment_status_note || assumedVacantRow.position_history || 'อัตราว่างเดิม');
            nextPosHistory = appendHist(assumedVacantRow.position_history || nextPosHistory, `[${defaultBeToday}] สวมเลขว่าง (${normPositionNo}) แทน [${prevVacDesc.slice(0, 80)}]`);
          }
        } else if (isSwitchingTempToCivil) {
          nextPosHistory = appendHist(nextPosHistory, `[${defaultBeToday}] บรรจุข้าราชการ (จาก พ.ก.ส./ลูกจ้าง) — ${isEmptyPositionNoValue(normPositionNo) ? 'ไม่พบอัตราว่างใน รพ.สต. (รอเลขตำแหน่ง)' : `กำหนดเลขตำแหน่ง ${normPositionNo}`}`);
        } else if (shouldPreserveOldPosOnTypeChange) {
          nextPosHistory = appendHist(nextPosHistory, `[${defaultBeToday}] ล้างเลขตำแหน่งเดิม (${oldPosNoForTypeChange}) อัตโนมัติจากการเปลี่ยนประเภทบุคลากรเป็น ${personnelType} (แยกเก็บเป็นอัตราว่างใน รพ.สต. เดิม)`);
        } else if (positionChangedAutoReassigned) {
          nextPosHistory = appendHist(nextPosHistory, `[${defaultBeToday}] ออกเลขใหม่จากการเปลี่ยนตำแหน่ง (${normalizeSpaces(prevData70Row?.current_position || '-')} → ${normalizeSpaces(rec.current_position || '-')}) เลขใหม่: ${normPositionNo}`);
        } else if (autoGeneratePositionNo && !isEmptyPositionNoValue(normPositionNo)) {
          nextPosHistory = appendHist(nextPosHistory, `[${defaultBeToday}] ออกเลขใหม่ (ขยายกรอบ/ถ่ายโอนใหม่): ${normPositionNo}`);
        } else if (!prevData70Row && !isEmptyPositionNoValue(normPositionNo)) {
          nextPosHistory = appendHist(nextPosHistory, `[${defaultBeToday}] บันทึกเลขตำแหน่งใหม่: ${normPositionNo}`);
        }
        savedPosHistoryForResp = nextPosHistory;

        // กรณีสวมเลขตำแหน่งว่างเดิม: ลบแถวอัตราว่างต้นทางออกแล้วบันทึกทับด้วยผู้มาใหม่ (ไม่สร้างแถวซ้ำซ้อนและไม่เปลี่ยนเลขตำแหน่ง)
        if (assumedVacantRow && assumedVacantRow.cid && assumedVacantRow.cid !== cid) {
          await db.query(`DELETE FROM personnel_data70 WHERE cid = ${sqlEsc(assumedVacantRow.cid)};`);
        }

        await db.query(`
        INSERT INTO personnel_data70 (
          seq_no, sml_seq, hname, sml_size, facility_size, cid, bank_account, fullname, birth_date, transfer_date,
          current_position, current_level, work_group, position_no, position_history, edu_degree, edu_major,
          salary, allowance, position_allowance, pts_allowance, psr_allowance, house_rent, child_tuition,
          gpf_member, gpf_amount, ch11_allowance, total_income, coop_member,
          first_appoint_date, first_position, first_level, transfer_type,
          ${changeCols.join(', ')},
          phone, email,
          child1_school_type, child1_grade, child1_tuition,
          child2_school_type, child2_grade, child2_tuition,
          child3_school_type, child3_grade, child3_tuition,
          employment_status, employment_status_date, employment_status_note,
          personnel_type, contract_type, wage_pay_type, contract_start_date, contract_end_date,
          contract_status, contract_end_reason, resign_date
        ) VALUES (
          ${seqNo},
          ${smlSeq},
          ${sqlEsc(normalizeHospitalShortPrefix(rec.hname || ''))},
          ${sqlEsc(effectiveFacilitySize)},
          ${sqlEsc(effectiveFacilitySize)},
          ${sqlEsc(cid)},
          ${sqlEsc(String(rec.bank_account || '').trim())},
          ${sqlEsc(normFullname)},
          ${sqlEsc(stdBirthDate)},
          ${sqlEsc(stdTransferDate)},
          ${sqlEsc(String(rec.current_position || '').trim())},
          ${sqlEsc(String(rec.current_level || '').trim())},
          ${sqlEsc(String(rec.work_group || '').trim())},
          ${sqlEscNullable(normPositionNo)},
          ${sqlEsc(nextPosHistory)},
          ${sqlEsc(String(rec.edu_degree || '').trim())},
          ${sqlEsc(String(rec.edu_major || '').trim())},
          ${sqlNum(salary)},
          ${sqlNumNullable(allowance)},
          ${sqlNumNullable(posAllowance)},
          ${sqlNum(ptsAllowance)},
          ${sqlNumNullable(psrAllowance)},
          ${sqlNumNullable(houseRent)},
          ${sqlNumNullable(childTuition)},
          ${sqlEscNullable(gpfMemberVal)},
          ${sqlNumNullable(gpfAmount)},
          ${sqlNum(ch11Allowance)},
          ${sqlNum(totalIncome)},
          ${sqlEsc(String(rec.coop_member || 'ไม่ได้เป็นสมาชิกสหกรณ์').trim())},
          ${sqlEsc(stdFirstAppointDate)},
          ${sqlEsc(String(rec.first_position || '').trim())},
          ${sqlEscNullable(rec.first_level)},
          ${sqlEscNullable(rec.transfer_type)},
          ${changeVals.join(', ')},
          ${sqlEsc(rawPhone)},
          ${sqlEsc(rawEmail)},
          ${sqlEscNullable(child1SchoolType)},
          ${sqlEscNullable(child1Grade)},
          ${sqlNumNullable(child1Tuition)},
          ${sqlEscNullable(child2SchoolType)},
          ${sqlEscNullable(child2Grade)},
          ${sqlNumNullable(child2Tuition)},
          ${sqlEscNullable(child3SchoolType)},
          ${sqlEscNullable(child3Grade)},
          ${sqlNumNullable(child3Tuition)},
          ${sqlEsc(empStatus)},
          ${sqlEsc(empStatusDate)},
          ${sqlEsc(empStatusNote)},
          ${sqlEsc(personnelType)},
          ${sqlEsc(contractType)},
          ${sqlEsc(wagePayType)},
          ${sqlEsc(contractStartDate)},
          ${sqlEsc(contractEndDate)},
          ${sqlEsc(contractStatus)},
          ${sqlEsc(contractEndReason)},
          ${sqlEsc(resignDate)}
        )
        ON DUPLICATE KEY UPDATE
          seq_no = VALUES(seq_no),
          sml_seq = VALUES(sml_seq),
          hname = VALUES(hname),
          sml_size = VALUES(sml_size),
          facility_size = VALUES(facility_size),
          bank_account = VALUES(bank_account),
          fullname = VALUES(fullname),
          birth_date = VALUES(birth_date),
          transfer_date = VALUES(transfer_date),
          current_position = VALUES(current_position),
          current_level = VALUES(current_level),
          work_group = VALUES(work_group),
          position_no = VALUES(position_no),
          position_history = VALUES(position_history),
          edu_degree = VALUES(edu_degree),
          edu_major = VALUES(edu_major),
          salary = VALUES(salary),
          allowance = VALUES(allowance),
          position_allowance = VALUES(position_allowance),
          pts_allowance = VALUES(pts_allowance),
          psr_allowance = VALUES(psr_allowance),
          house_rent = VALUES(house_rent),
          child_tuition = VALUES(child_tuition),
          gpf_member = VALUES(gpf_member),
          gpf_amount = VALUES(gpf_amount),
          ch11_allowance = VALUES(ch11_allowance),
          total_income = VALUES(total_income),
          coop_member = VALUES(coop_member),
          first_appoint_date = VALUES(first_appoint_date),
          first_position = VALUES(first_position),
          first_level = VALUES(first_level),
          transfer_type = VALUES(transfer_type),
          ${changeUpds.join(', ')},
          phone = VALUES(phone),
          email = VALUES(email),
          child1_school_type = VALUES(child1_school_type),
          child1_grade = VALUES(child1_grade),
          child1_tuition = VALUES(child1_tuition),
          child2_school_type = VALUES(child2_school_type),
          child2_grade = VALUES(child2_grade),
          child2_tuition = VALUES(child2_tuition),
          child3_school_type = VALUES(child3_school_type),
          child3_grade = VALUES(child3_grade),
          child3_tuition = VALUES(child3_tuition),
          employment_status = VALUES(employment_status),
          employment_status_date = VALUES(employment_status_date),
          employment_status_note = VALUES(employment_status_note),
          personnel_type = VALUES(personnel_type),
          contract_type = VALUES(contract_type),
          wage_pay_type = VALUES(wage_pay_type),
          contract_start_date = VALUES(contract_start_date),
          contract_end_date = VALUES(contract_end_date),
          contract_status = VALUES(contract_status),
          contract_end_reason = VALUES(contract_end_reason),
          resign_date = VALUES(resign_date);
      `);
      }

      // วงจรขาออก/ขาเข้าสำหรับลูกจ้างประจำ (ประเภท 2) และตำแหน่งนอกกรอบ (#077):
      // - หากย้ายออกจาก รพ.สต. เดิม หรือเปลี่ยนประเภทออกจากลูกจ้างประจำ -> ดึงเลขข้าราชการเดิมของ รพ.สต. เดิมคืนเป็น [อัตราว่าง]
      if (!empStatus && prevWasPermOrOutOfFw) {
        const prevSeqNum = Number(prevData70Row?.sml_seq || 0);
        const movedHospital = prevSeqNum > 0 && smlSeq > 0 && prevSeqNum !== smlSeq;
        const leftPermType = !isPermOrOutOfFwNow;
        if (movedHospital || leftPermType) {
          const outRes = await restoreParkedCivilPositionForPermanentEmployee(db, {
            permCid: cid,
            prevSmlSeq: prevSeqNum,
            prevHname: prevData70Row?.hname || '',
            prevSmlSize: String(prevData70Row?.facility_size || prevData70Row?.sml_size || '').trim().toUpperCase(),
            permFullname: normFullname || prevData70Row?.fullname || cid,
            departureReason: movedHospital ? 'ย้ายไป รพ.สต. อื่น' : 'เปลี่ยนประเภทบุคลากร',
            defaultBeToday,
            clearFrameworkIfUnparked: true
          });
          if (outRes.summaryText) {
            lifecycleEventNote = lifecycleEventNote ? `${lifecycleEventNote} | ♻️ ${outRes.summaryText}` : `♻️ ${outRes.summaryText}`;
          }
        }
      }
      // - ขาเข้า: หากเป็นลูกจ้างประจำ/นอกกรอบที่ปฏิบัติงานปกติใน Size M หรือ L -> ลงแทนช่องว่างกลุ่มเจ้าพนักงานและพักเลขข้าราชการเดิมลงกล่องพักอัตโนมัติ
      if (!empStatus && isPermOrOutOfFwNow && (effectiveFacilitySize === 'M' || effectiveFacilitySize === 'L') && smlSeq > 0) {
        const inRes = await syncPermanentEmployeeInboundSlotReplacement(db, {
          smlSeq,
          hname: normalizeHospitalShortPrefix(rec.hname || ''),
          smlSize: effectiveFacilitySize,
          permCid: cid,
          permFullname: normFullname,
          permPosition: String(rec.current_position || 'ลูกจ้างประจำ').trim(),
          permLevel: String(rec.current_level || 'ลูกจ้างประจำ').trim(),
          permPosNo: normPositionNo || '',
          workGroup: rec.work_group || '',
          defaultBeToday
        });
        if (inRes.parked && inRes.parked.parked) {
          const parkMsg = `📦 ${inRes.parked.reasonText} (เลขข้าราชการเดิม ${inRes.parked.oldPosNo} ถูกย้ายลงกล่องพักด้านล่างของผังแล้ว)`;
          lifecycleEventNote = lifecycleEventNote ? `${lifecycleEventNote} | ${parkMsg}` : parkMsg;
        }
      }

      // ขั้นตอนที่ 1 (คงเลขตำแหน่งเก่าไว้เป็น "อัตราว่าง" เมื่อแอดมินเปลี่ยนตำแหน่งให้บุคลากรที่มีเลขตำแหน่งเดิมอยู่แล้ว)
      let preservedOldVacantCid = '';
      let preservedOldPositionNo = '';
      if (shouldPreserveOldPosOnTypeChange && !convertedToVacantCid && oldPosNoForTypeChange) {
        const oldHolderName = normalizeSpaces(prevData70Row?.fullname || normFullname || cid);
        const typeVacReason = `ว่างจากการเปลี่ยนประเภทบุคลากรของ ${oldHolderName}`;
        const vacRes = await preserveVacantRowForPositionNo(db, {
          prevRow: prevData70Row,
          oldPositionNo: oldPosNoForTypeChange,
          reasonText: typeVacReason,
          defaultBeToday,
          excludeCid: cid,
          fallbackSmlSeq: smlSeq,
          fallbackHname: rec.hname || '',
          fallbackSmlSize: rec.sml_size || '',
          fallbackWorkGroup: rec.work_group || '',
          fallbackHolderName: oldHolderName
        });
        if (vacRes.created) {
          preservedOldVacantCid = vacRes.vacantCid;
          preservedOldPositionNo = vacRes.positionNo;
          const preserveMsg = `เปลี่ยนประเภทบุคลากรเป็น "${personnelType}" → ล้างเลขตำแหน่งออกจากตัวบุคคล (NULL) และคงเลขตำแหน่งเดิม ${vacRes.positionNo} (${vacRes.positionName || '-'}) ไว้เป็น "อัตราว่าง" ใน ${vacRes.hname} (${vacRes.workGroup || '-'})`;
          lifecycleEventNote = lifecycleEventNote ? `${lifecycleEventNote} | ${preserveMsg}` : preserveMsg;
        } else {
          const clearedMsg = `เปลี่ยนประเภทบุคลากรเป็น "${personnelType}" → ล้างเลขตำแหน่งเดิม ${oldPosNoForTypeChange} ออกจากตัวบุคคล (NULL) อัตโนมัติ`;
          lifecycleEventNote = lifecycleEventNote ? `${lifecycleEventNote} | ${clearedMsg}` : clearedMsg;
        }
      } else if (
        shouldPreserveOldPosAsVacant &&
        !convertedToVacantCid &&
        previousPositionNoOnChange &&
        normalizePositionNoKey(previousPositionNoOnChange) !== normalizePositionNoKey(normPositionNo)
      ) {
        const oldCompact = previousPositionNoOnChange.replace(/[\s-]+/g, '').toLowerCase();
        const qCheckOld = await db.query(`
          SELECT cid FROM personnel_data70
          WHERE LOWER(REPLACE(REPLACE(TRIM(position_no), '-', ''), ' ', '')) = ${sqlEsc(oldCompact)}
          LIMIT 1;
        `);
        if (!qCheckOld.rows || qCheckOld.rows.length === 0) {
          const oldVacCid = await generateUniqueVacantCid(db);
          const oldHolderName = normalizeSpaces(prevData70Row?.fullname || normFullname || cid);
          const oldVacNote = `ว่างจากการเปลี่ยนตำแหน่งของ ${oldHolderName}`.slice(0, 255);
          const oldVacHist = appendHist(prevData70Row?.position_history, `[${defaultBeToday}] ว่างจากการเปลี่ยนตำแหน่งของ ${oldHolderName}`);
          const oldSmlSeq = Number(prevData70Row?.sml_seq || smlSeq || 0) || 0;
          const oldHname = normalizeSpaces(prevData70Row?.hname || rec.hname || '');
          const oldSmlSize = String(prevData70Row?.facility_size || prevData70Row?.sml_size || rec.sml_size || '').trim().toUpperCase();
          const oldWorkGroup = normalizeSpaces(prevData70Row?.work_group || rec.work_group || '');
          const oldPosName = normalizeSpaces(prevData70Row?.current_position || '');
          const oldPosLevel = normalizeSpaces(prevData70Row?.current_level || '');
          const oldPtype = normalizePersonnelType(prevData70Row?.personnel_type, oldPosName);
          const qNextVacSeq = await db.query("SELECT COALESCE(MAX(seq_no), 0) + 1 AS next_seq FROM personnel_data70;");
          const vacSeqNo = Number(qNextVacSeq.rows[0]?.next_seq || (seqNo + 1));

          await db.query(`
            INSERT INTO personnel_data70 (
              seq_no, sml_seq, hname, sml_size, facility_size, cid, bank_account, fullname, birth_date, transfer_date,
              current_position, current_level, work_group, position_no, position_history, edu_degree, edu_major,
              salary, allowance, position_allowance, pts_allowance, psr_allowance, house_rent, child_tuition,
              gpf_member, gpf_amount, ch11_allowance, total_income, coop_member,
              first_appoint_date, first_position, first_level,
              phone, email,
              employment_status, employment_status_date, employment_status_note,
              personnel_type, contract_type, wage_pay_type, contract_start_date, contract_end_date
            ) VALUES (
              ${vacSeqNo},
              ${oldSmlSeq},
              ${sqlEsc(oldHname)},
              ${sqlEsc(oldSmlSize)},
              ${sqlEsc(oldSmlSize)},
              ${sqlEsc(oldVacCid)},
              '',
              'อัตราว่าง',
              '',
              '',
              ${sqlEsc(oldPosName)},
              ${sqlEsc(oldPosLevel)},
              ${sqlEsc(oldWorkGroup)},
              ${sqlEsc(previousPositionNoOnChange)},
              ${sqlEsc(oldVacHist)},
              '',
              '',
              0, 0, 0, 0, 0, 0, 0,
              'ไม่เป็น', 0, 0, 0, 'ไม่ได้เป็นสมาชิกสหกรณ์',
              '', '', '',
              '', '',
              '',
              ${sqlEsc(defaultBeToday)},
              ${sqlEsc(oldVacNote)},
              ${sqlEsc(oldPtype)},
              '', '', '', ''
            );
          `);
          preservedOldVacantCid = oldVacCid;
          preservedOldPositionNo = previousPositionNoOnChange;
          const preserveMsg = `คงเลขตำแหน่งเก่า ${previousPositionNoOnChange} (${oldPosName}) ไว้เป็น "อัตราว่าง" ใน ${oldHname} (${oldWorkGroup})`;
          lifecycleEventNote = lifecycleEventNote ? `${lifecycleEventNote} | ${preserveMsg}` : preserveMsg;
        }
      }

      // ซิงก์ข้อมูลประเภท 3 (พ.ก.ส. สัญญา 4 ปี) และประเภท 4 (ลูกจ้างชั่วคราวเงินบำรุง สัญญา 1 ปี) ลงตารางฐานข้อมูลเฉพาะ temp_maintenance_personnel อัตโนมัติ
      await syncTempMaintenanceTable(db, {
        cid,
        sml_seq: smlSeq,
        hname: String(rec.hname || '').trim(),
        sml_size: String(rec.sml_size || '').trim().toUpperCase(),
        personnel_type: personnelType,
        contract_type: contractType,
        wage_pay_type: wagePayType,
        contract_start_date: contractStartDate,
        contract_end_date: contractEndDate,
        contract_status: contractStatus,
        contract_end_reason: contractEndReason,
        resign_date: resignDate,
        fullname: normFullname,
        birth_date: stdBirthDate,
        phone: rawPhone,
        email: rawEmail,
        bank_account: String(rec.bank_account || '').trim(),
        current_position: String(rec.current_position || '').trim(),
        current_level: String(rec.current_level || '').trim(),
        work_group: String(rec.work_group || '').trim(),
        position_no: normPositionNo,
        edu_degree: String(rec.edu_degree || '').trim(),
        edu_major: String(rec.edu_major || '').trim(),
        salary,
        allowance,
        ch11_allowance: ch11Allowance,
        total_income: totalIncome,
        employment_status: empStatus
      });

      // บันทึกประวัติการต่อสัญญาจ้าง / ไม่ต่อสัญญา / ลาออก ลงตาราง personnel_orders (#098)
      if (pendingContractOrderToLog) {
        try {
          const hInfoC = resolveLegacyHospitalInfo({ hname: rec.hname || '' });
          await upsertPersonnelOrderRecord(db, {
            cid,
            fullname: normFullname,
            order_type: pendingContractOrderToLog.order_type,
            order_no: pendingContractOrderToLog.order_no,
            order_date: pendingContractOrderToLog.order_date,
            effective_date: pendingContractOrderToLog.effective_date,
            old_hospname: normalizeSpaces(rec.hname || ''),
            old_hoscode: hInfoC.hoscode || '',
            old_workgroup: normalizeSpaces(rec.work_group || ''),
            old_position: normalizeSpaces(rec.current_position || ''),
            old_level: normalizeSpaces(rec.current_level || ''),
            old_position_no: normPositionNo || '',
            new_hospname: normalizeSpaces(rec.hname || ''),
            new_hoscode: hInfoC.hoscode || '',
            new_workgroup: normalizeSpaces(rec.work_group || ''),
            new_position: normalizeSpaces(rec.current_position || ''),
            new_level: normalizeSpaces(rec.current_level || ''),
            new_position_no: normPositionNo || '',
            salary,
            remark: pendingContractOrderToLog.remark
          });
        } catch (_) {}
      }

      // ซิงก์ข้อมูลบุคลากร (ชื่อ-สกุล, ตำแหน่ง+ระดับ, ชื่อ รพ.สต., เลขบัญชี, เบอร์โทร, อีเมล) กลับไปยัง tbmain, person, tbdetail โดยเทียบเลข 13 หลัก
      const normP = normPhone(rawPhone);
      const cleanBasePosForSync = String(rec.current_position || '').replace(/\s*\[(เสียชีวิต|ย้ายไปต่างจังหวัด|ย้ายไปหน่วยงานอื่น|เกษียณอายุ)\]\s*/g, '').trim();
      const posForLegacySync = empStatus
        ? (cleanBasePosForSync ? `${cleanBasePosForSync} [${empStatus}]` : `[${empStatus}]`)
        : cleanBasePosForSync;
      await syncData70ToLegacyTables(db, {
        ...rec,
        cid,
        fullname: normFullname,
        current_position: posForLegacySync,
        position_no: normPositionNo
      }, normP);

      // ซิงก์กับเมนู วางแผนเปลี่ยนกรอบอัตรากำลัง (manpower_framework - 133 รพ.สต.) อัตโนมัติ
      let frameworkVacatedCount = 0;
      try {
        await ensureManpowerFrameworkTable(db);
        if (empStatus) {
          // กรณีพ้นจากตำแหน่ง (เสียชีวิต / ย้ายไปต่างจังหวัด / เกษียณอายุ / ย้ายไปหน่วยงานอื่น):
          // ปลดออกจากทุกช่องใน manpower_framework ทั่วทั้ง 133 รพ.สต. ให้เป็น [อัตราว่าง] พร้อมบันทึกหมายเหตุสาเหตุการว่าง
          const qBound = await db.query(`
            SELECT id, sml_seq, hname, slot_order, framework_position
            FROM manpower_framework
            WHERE TRIM(assigned_cid) COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci;
          `);
          frameworkVacatedCount = (qBound.rows || []).length;
          const vacRemark = `ว่าง (${normFullname || cid} ${empStatus} วันที่ ${empStatusDate}${empStatusNote ? ' - ' + empStatusNote : ''})`.slice(0, 255);
          if (frameworkVacatedCount > 0) {
            await db.query(`
              UPDATE manpower_framework
              SET assigned_cid = '',
                  remark = ${sqlEsc(vacRemark)}
              WHERE TRIM(assigned_cid) COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci;
            `);
          }
        } else if (isTempRestrictedType) {
          // บุคลากรประเภท 3 (พ.ก.ส.) หรือ 4 (ลูกจ้างชั่วคราวเงินบำรุง) ไม่ถือครองตำแหน่งในกรอบอัตรากำลังข้าราชการ/ลูกจ้างประจำ:
          // ปลดออกจาก manpower_framework ทุกแห่งเป็น [อัตราว่าง] พร้อมบันทึกเหตุผล
          const qBoundTemp = await db.query(`
            SELECT id FROM manpower_framework
            WHERE TRIM(assigned_cid) COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci;
          `);
          frameworkVacatedCount = (qBoundTemp.rows || []).length;
          if (frameworkVacatedCount > 0) {
            const vacRemark = `ว่างจากการเปลี่ยนประเภทบุคลากรของ ${normFullname || cid} (${personnelType})`.slice(0, 255);
            await db.query(`
              UPDATE manpower_framework
              SET assigned_cid = '',
                  remark = ${sqlEsc(vacRemark)}
              WHERE TRIM(assigned_cid) COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci;
            `);
          }
        } else if (smlSeq >= 1 && smlSeq <= 999) {
          // กรณีปฏิบัติงานปกติและมีการเปลี่ยนสังกัด รพ.สต. (sml_seq) ให้ปลดการผูกค้างใน รพ.สต. เดิมอัตโนมัติ
          await db.query(`
            UPDATE manpower_framework
            SET assigned_cid = ''
            WHERE TRIM(assigned_cid) COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci
              AND sml_seq <> ${smlSeq};
          `);
          // กรณีสวมเลขตำแหน่งว่างเดิม (รวมบรรจุข้าราชการจาก พ.ก.ส./ลูกจ้าง): ผูกเข้าช่องว่างที่เลขตำแหน่งตรงกันใน manpower_framework อัตโนมัติ
          if (assumedVacantRow && !isEmptyPositionNoValue(normPositionNo)) {
            const compactPosKey = String(normPositionNo).replace(/[\s-]+/g, '').toLowerCase();
            await db.query(`
              UPDATE manpower_framework
              SET assigned_cid = ${sqlEsc(cid)},
                  remark = CASE WHEN TRIM(IFNULL(remark, '')) LIKE 'ว่าง%' THEN '' ELSE remark END
              WHERE sml_seq = ${smlSeq}
                AND TRIM(IFNULL(assigned_cid, '')) = ''
                AND (
                  LOWER(REPLACE(REPLACE(TRIM(IFNULL(new_position_no, '')), '-', ''), ' ', '')) = ${sqlEsc(compactPosKey)}
                  OR LOWER(REPLACE(REPLACE(TRIM(IFNULL(old_position_no, '')), '-', ''), ' ', '')) = ${sqlEsc(compactPosKey)}
                )
              LIMIT 1;
            `);
          }
        }
      } catch {}

      // บันทึกประวัติการเปลี่ยนแปลงลงตาราง admin_audit_log อัตโนมัติ (ทั้งกรณี Admin แก้ให้ผู้อื่น และผู้ใช้แก้ข้อมูลตนเอง)
      const newRowSnapshot = {
        seq_no: seqNo,
        sml_seq: smlSeq,
        hname: String(rec.hname || '').trim(),
        sml_size: String(rec.sml_size || '').trim().toUpperCase(),
        cid,
        bank_account: String(rec.bank_account || '').trim(),
        fullname: normFullname,
        birth_date: stdBirthDate,
        transfer_date: stdTransferDate,
        current_position: String(rec.current_position || '').trim(),
        current_level: String(rec.current_level || '').trim(),
        work_group: String(rec.work_group || '').trim(),
        position_no: normPositionNo,
        edu_degree: String(rec.edu_degree || '').trim(),
        edu_major: String(rec.edu_major || '').trim(),
        salary,
        allowance,
        position_allowance: posAllowance,
        pts_allowance: ptsAllowance,
        psr_allowance: psrAllowance,
        house_rent: houseRent,
        child_tuition: childTuition,
        gpf_member: normalizeGpfMemberValue(rec.gpf_member),
        gpf_amount: gpfAmount,
        ch11_allowance: ch11Allowance,
        total_income: totalIncome,
        coop_member: String(rec.coop_member || 'ไม่ได้เป็นสมาชิกสหกรณ์').trim(),
        first_appoint_date: stdFirstAppointDate,
        first_position: String(rec.first_position || '').trim(),
        first_level: String(rec.first_level || '').trim(),
        transfer_type: String(rec.transfer_type || '').trim(),
        phone: rawPhone,
        email: rawEmail,
        child1_school_type: child1SchoolType,
        child1_grade: child1Grade,
        child1_tuition: child1Tuition,
        child2_school_type: child2SchoolType,
        child2_grade: child2Grade,
        child2_tuition: child2Tuition,
        child3_school_type: child3SchoolType,
        child3_grade: child3Grade,
        child3_tuition: child3Tuition,
        employment_status: empStatus,
        employment_status_date: empStatusDate,
        employment_status_note: empStatusNote
      };
      for (let i = 1; i <= 14; i++) {
        newRowSnapshot[`change_date_${i}`] = formatThaiDateISO(rec[`change_date_${i}`] || '');
        newRowSnapshot[`change_pos_${i}`] = String(rec[`change_pos_${i}`] || 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง').trim() || 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง';
        newRowSnapshot[`change_level_${i}`] = String(rec[`change_level_${i}`] || 'ยังไม่ได้ปรับระดับ').trim() || 'ยังไม่ได้ปรับระดับ';
      }
      const auditActionType = legacyMophAutoOldPos
        ? 'LEGACY_MOPH_AUTO_POSNO'
        : (shouldPreserveOldPosOnTypeChange
          ? 'TYPE_CHANGE_VACATE_POS'
          : (isSwitchingTempToCivil
            ? (assumedVacantRow ? 'TEMP_TO_CIVIL_ASSUME_VACANT' : 'TEMP_TO_CIVIL_WAIT_POSNO')
            : (positionChangedAutoReassigned
              ? 'POSITION_CHANGE_AUTO_NO'
              : (convertedToVacantCid ? 'VACATE_POSITION_KEEP_NO' : (prevData70Row ? 'EDIT_PERSONNEL' : 'ADD_PERSONNEL')))));
      const baseAuditDiffText = prevData70Row
        ? buildData70DiffSummary(prevData70Row, newRowSnapshot)
        : buildData70AddSummary(newRowSnapshot);
      const auditDiffText = lifecycleEventNote
        ? `[วงจรเลขตำแหน่ง] ${lifecycleEventNote} | ${baseAuditDiffText}`
        : baseAuditDiffText;
      await writeAuditLog(db, {
        actorCid: requesterCid,
        actorName: actorStatus.fullname || '',
        actorRole: actorStatus.role || 'user',
        actionType: auditActionType,
        targetCid: cid,
        targetName: normFullname || (prevData70Row ? prevData70Row.fullname : '') || cid,
        changedFields: auditDiffText,
        ipAddress: clientIp
      });

      const syncedFullPos = buildFullPosition(rec.current_position, rec.current_level);

      const statusMsgExtra = empStatus
        ? (convertedToVacantCid
          ? ` และคงเลขตำแหน่ง "${keepPositionNo}" ไว้ใน รพ.สต. และกลุ่มงานเดิมโดยเปลี่ยนชื่อ-สกุลเป็น "อัตราว่าง" อัตโนมัติ (สถานะ: ${empStatus}) พร้อมปลดกรอบอัตรากำลัง 133 รพ.สต. เรียบร้อยแล้ว!`
          : ` และปรับสถานะพ้นจากตำแหน่ง "${empStatus}" พร้อมซิงก์ปลดช่องเดิมในกรอบอัตรากำลัง (Manpower Framework - 133 รพ.สต.) เป็น [อัตราว่าง] เรียบร้อยแล้ว!`)
        : (lifecycleEventNote ? ` (${lifecycleEventNote}) เรียบร้อยแล้ว!` : '');

      db.close();
      return new Response(JSON.stringify({
        success: true,
        cid: convertedToVacantCid || cid,
        original_person_cid: cid,
        converted_to_vacant: Boolean(convertedToVacantCid),
        assumed_vacant_cid: assumedVacantRow ? assumedVacantRow.cid : '',
        position_no: convertedToVacantCid ? keepPositionNo : normPositionNo,
        position_history: convertedToVacantCid ? '' : savedPosHistoryForResp,
        legacy_moph_auto_old_pos: legacyMophAutoOldPos,
        admin_confirmed_auto_temp_pos: adminConfirmedAutoTempPos,
        previous_position_no: previousPositionNoOnChange,
        preserved_old_vacant_cid: preservedOldVacantCid,
        preserved_old_position_no: preservedOldPositionNo,
        position_changed_auto_reassigned: positionChangedAutoReassigned,
        lifecycle_note: lifecycleEventNote,
        seq_no: seqNo,
        total_income: totalIncome,
        employment_status: empStatus,
        employment_status_date: empStatusDate,
        employment_status_note: empStatusNote,
        framework_vacated_count: frameworkVacatedCount,
        auto_hist_slot_used: autoHistSlotUsed,
        synced_member: {
          idno: cid,
          nname: normFullname,
          nposit: syncedFullPos,
          d70_hname: normalizeSpaces(rec.hname || ''),
          nobank: String(rec.bank_account || '').trim(),
          mbphone: normP || rawPhone,
          email: rawEmail,
          work_group: String(rec.work_group || '').trim(),
          position_no: convertedToVacantCid ? keepPositionNo : normPositionNo
        },
        message: 'บันทึกข้อมูลบุคลากร (data70) และซิงก์ชื่อ-สกุล ตำแหน่ง รพ.สต. เลขบัญชี เบอร์โทร/อีเมล กับตารางใบแจ้งเงินเดือน (tbmain / tbdetail)' + (statusMsgExtra || ' เรียบร้อยแล้ว!')
      }), { headers: corsHeaders });
    }

    // Fast Read-Only GET / List Endpoint สำหรับหน้าจัดการฐานข้อมูลบุคลากร data70 (#065, #082):
    // - รองรับ Light Table Columns (mode='light'/'list' หรือ light=1) ดึงเฉพาะ 21 คอลัมน์แสดงผลหลัก ลดขนาดและ CPU > 85%
    // - รองรับแบ่งชุดดึงข้อมูล (limit/offset) และ client_sort=1 ลด CPU Time บน Cloudflare Worker ป้องกัน HTTP 503 ถาวร
    // - ห้ามรัน CREATE/ALTER/UPDATE/INSERT/DELETE, Auto-Heal หรือ Double Unindexed LEFT JOIN ในจังหวะอ่านข้อมูล
    if (action === 'list_data70') {
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const hname = String(body.hname || url.searchParams.get('hname') || '').trim();
      const filterSmlSeq = Number(body.sml_seq || url.searchParams.get('sml_seq') || 0) || 0;
      const workGroup = String(body.work_group || url.searchParams.get('work_group') || '').trim();
      const personnelTypeFilter = String(body.personnel_type || url.searchParams.get('personnel_type') || '').trim();
      const search = String(body.search || url.searchParams.get('search') || '').trim();
      const rawMode = String(body.mode || url.searchParams.get('mode') || '').trim().toLowerCase();
      const lightFlag = body.light === true || body.light === 1 || body.light === '1' || url.searchParams.get('light') === '1';
      const isLightMode = lightFlag || rawMode === 'light' || rawMode === 'list';
      const clientSort = body.client_sort === true || body.client_sort === 1 || body.client_sort === '1' || url.searchParams.get('client_sort') === '1';
      const rawLimit = Number(body.limit || url.searchParams.get('limit') || 0) || 0;
      const rawOffset = Math.max(0, Number(body.offset || url.searchParams.get('offset') || 0) || 0);
      const isPaginated = rawLimit > 0;
      const pageLimit = isPaginated ? Math.min(1000, Math.max(10, Math.floor(rawLimit))) : 0;

      const conds = [];
      if (filterSmlSeq > 0) {
        conds.push(`d.sml_seq = ${filterSmlSeq}`);
      } else if (hname) {
        conds.push(`TRIM(REPLACE(REPLACE(d.hname, '   ', ' '), '  ', ' ')) = ${sqlEsc(normalizeSpaces(hname))}`);
      }
      if (workGroup) {
        const normFilterWg = normalizeWorkGroupNullable(workGroup);
        if (normFilterWg === 'กลุ่มเวชปฏิบัติครอบครัว') {
          conds.push(`TRIM(COALESCE(d.work_group, '')) IN ('กลุ่มเวชปฏิบัติครอบครัว', 'กลุ่มเวชปฏิบัติ')`);
        } else {
          conds.push(`d.work_group = ${sqlEsc(normFilterWg || workGroup)}`);
        }
      }
      if (personnelTypeFilter === 'TEMP_ALL') {
        conds.push(`TRIM(COALESCE(d.personnel_type, '')) IN ('พนักงานกระทรวงสาธารณสุข(พ.ก.ส)', 'ลูกจ้างชั่วคราวเงินบำรุง(รายวัน/รายคาบ/รายเดือน)')`);
      } else if (personnelTypeFilter === 'VACANT_ONLY') {
        conds.push(`(UPPER(TRIM(d.cid)) LIKE 'VAC%' OR TRIM(COALESCE(d.fullname, '')) IN ('', 'ว่าง', 'อัตราว่าง', 'ตำแหน่งว่าง') OR TRIM(COALESCE(d.fullname, '')) LIKE 'อัตราว่าง%' OR TRIM(COALESCE(d.employment_status, '')) IN ('เสียชีวิต', 'ย้ายไปต่างจังหวัด', 'เกษียณอายุ', 'ย้ายไปหน่วยงานอื่น'))`);
      } else if (personnelTypeFilter === 'WAITING_POSNO') {
        conds.push(`(UPPER(TRIM(d.cid)) NOT LIKE 'VAC%' AND TRIM(COALESCE(d.fullname, '')) NOT IN ('', 'ว่าง', 'อัตราว่าง', 'ตำแหน่งว่าง') AND TRIM(COALESCE(d.fullname, '')) NOT LIKE 'อัตราว่าง%' AND (TRIM(COALESCE(d.position_no, '')) IN ('', '-', 'ไม่มี', 'รอเลขตำแหน่ง', 'รอเลขที่ตำแหน่ง')))`);
      } else if (personnelTypeFilter === 'AUTO_TEMP_PENDING') {
        conds.push(`d.position_history LIKE '%รอแอดมินตรวจสอบ/แก้ไข%'`);
      } else if (personnelTypeFilter) {
        conds.push(`TRIM(COALESCE(d.personnel_type, 'ข้าราชการ')) = ${sqlEsc(personnelTypeFilter)}`);
      }
      if (search) {
        const sLike = sqlEsc(`%${search}%`);
        conds.push(`(d.cid LIKE ${sLike} OR d.fullname LIKE ${sLike} OR d.hname LIKE ${sLike} OR d.current_position LIKE ${sLike} OR d.work_group LIKE ${sLike} OR d.position_no LIKE ${sLike})`);
      }
      const whereSql = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';
      const selectColsSql = isLightMode
        ? `d.seq_no, d.sml_seq, d.sml_size, d.facility_size, d.hname,
           d.cid, d.fullname, d.current_position, d.current_level, d.work_group,
           d.position_no, d.position_history, d.salary, d.total_income, d.phone,
           d.transfer_date, d.first_appoint_date, d.transfer_type,
           d.personnel_type, d.contract_type, d.wage_pay_type,
           d.contract_start_date, d.contract_end_date, d.contract_status, d.contract_end_reason, d.resign_date,
           d.employment_status, d.employment_status_date, d.employment_status_note`
        : 'd.*';
      // ดึงเกิน 1 แถว (pageLimit + 1) เพื่อรู้ has_more ทันทีโดยไม่ต้องยิง COUNT(*) เพิ่มทุกชุด
      const limitSql = isPaginated ? `LIMIT ${pageLimit + 1} OFFSET ${rawOffset}` : '';
      const mainListSql = `
        SELECT ${selectColsSql}
        FROM personnel_data70 d
        ${whereSql}
        ORDER BY d.sml_seq ASC, CASE WHEN d.seq_no > 0 THEN d.seq_no ELSE 999999 END ASC, d.cid ASC
        ${limitSql};
      `;

      // Single-Table Pure Read-Only SELECT (Zero JOIN, Zero N+1 Query, Zero DDL/Write)
      let qRows;
      try {
        qRows = await db.query(mainListSql);
        _ensuredTablesCache.data70 = true;
      } catch (readErr) {
        if (/doesn't exist|no such table|Unknown column/i.test(String(readErr && readErr.message || ''))) {
          _ensuredTablesCache.data70 = false;
          await ensureData70Table(db);
          qRows = await db.query(mainListSql);
        } else {
          throw readErr;
        }
      }

      const fetchedRows = qRows.rows || [];
      const hasMore = isPaginated && fetchedRows.length > pageLimit;
      const rawRows = hasMore ? fetchedRows.slice(0, pageLimit) : fetchedRows;
      const nowMs = Date.now();
      const tbmainCacheFresh = _data70CountsCache.tbmainCount !== null && (nowMs - _data70CountsCache.tbmainTs) < 300000;
      const d70CacheFresh = _data70CountsCache.d70Count !== null && (nowMs - _data70CountsCache.d70Ts) < 120000;
      let totalData70 = isPaginated ? (_data70CountsCache.d70Count || rawRows.length) : rawRows.length;
      let totalTbmain = tbmainCacheFresh ? _data70CountsCache.tbmainCount : 0;

      // คำนวณสถิติรวมเฉพาะชุดแรก (offset === 0) เท่านั้น เพื่อให้ชุดถัดไปยิงแค่ 1 Query เดียว
      if (rawOffset === 0) {
        const needD70Count = (whereSql !== '' || isPaginated) && !d70CacheFresh;
        const needTbmainCount = !tbmainCacheFresh;
        try {
          if (needD70Count && needTbmainCount) {
            const qCnt = await db.query(`SELECT (SELECT COUNT(*) FROM personnel_data70) AS cnt_d70, (SELECT COUNT(*) FROM tbmain) AS cnt_main;`);
            totalData70 = Number(qCnt.rows?.[0]?.cnt_d70 || rawRows.length);
            totalTbmain = Number(qCnt.rows?.[0]?.cnt_main || 0);
            _data70CountsCache.d70Count = totalData70;
            _data70CountsCache.d70Ts = nowMs;
            _data70CountsCache.tbmainCount = totalTbmain;
            _data70CountsCache.tbmainTs = nowMs;
          } else if (needD70Count) {
            const qCntD70 = await db.query("SELECT COUNT(*) AS cnt FROM personnel_data70;");
            totalData70 = Number(qCntD70.rows?.[0]?.cnt || rawRows.length);
            _data70CountsCache.d70Count = totalData70;
            _data70CountsCache.d70Ts = nowMs;
          } else if (needTbmainCount) {
            const qCntMain = await db.query("SELECT COUNT(*) AS cnt FROM tbmain;");
            totalTbmain = Number(qCntMain.rows?.[0]?.cnt || 0);
            _data70CountsCache.tbmainCount = totalTbmain;
            _data70CountsCache.tbmainTs = nowMs;
          } else if (!isPaginated && whereSql === '') {
            totalData70 = rawRows.length;
            _data70CountsCache.d70Count = totalData70;
            _data70CountsCache.d70Ts = nowMs;
          }
        } catch (_) {}
      }

      const mappedRows = rawRows.map((r) => {
        const cleanRow = isLightMode ? { ...r } : standardizeData70RecordDates(r);
        cleanRow.hname = normalizeSpaces(cleanRow.hname || '');
        cleanRow.work_group = normalizeWorkGroupNullable(cleanRow.work_group);
        cleanRow.position_no = formatPositionNumber(cleanRow.position_no);
        const resolvedPhone = resolveContactPhone(cleanRow.phone, '', '');
        cleanRow.phone = resolvedPhone.formatted;
        return cleanRow;
      }).filter((r) => personnelTypeFilter !== 'AUTO_TEMP_PENDING' || parseAutoTempPosStatus(r.position_history).isPendingAdminReview);

      const formattedRows = clientSort ? mappedRows : sortPersonnelForReport(mappedRows);

      db.close();
      return new Response(JSON.stringify({
        success: true,
        fast_read_only: true,
        light_mode: isLightMode,
        paginated: isPaginated,
        offset: rawOffset,
        limit: pageLimit,
        has_more: hasMore,
        next_offset: hasMore ? (rawOffset + rawRows.length) : null,
        total_data70: totalData70,
        total_tbmain: totalTbmain,
        rows: formattedRows
      }), { headers: corsHeaders });
    }

    // ========================================================================
    // ปรับมาตรฐานชื่อ รพ.สต. ที่สะกดต่างกัน + ลบช่องว่างซ้ำ (เฉพาะ Super Admin)
    // รพ.สต.บ้านตะดอบ -> รพ.สต.ตะดอบ | รพ.สต.เก็บงา -> รพ.สต.บ้านเก็บงา | รพ.สต.ธาต -> รพ.สต.ธาตุ
    // ========================================================================
    if (action === 'standardize_hospital_names_145') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireSuperAdminAuth(db, body, url, corsHeaders, '⛔ เฉพาะ Super Admin เท่านั้น');
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const fixes = [
        // 1. รพ.สต.บ้านตะดอบ -> รพ.สต.ตะดอบ (sml_seq = 17)
        {
          label: 'รพ.สต.บ้านตะดอบ -> รพ.สต.ตะดอบ (sml_seq=17)',
          d70Sql: `UPDATE personnel_data70 SET hname = 'รพ.สต.ตะดอบ ต.ตะดอบ อ.เมืองศรีสะเกษ' WHERE sml_seq = 17 OR TRIM(hname) LIKE 'รพ.สต.บ้านตะดอบ%';`,
          personSql: `UPDATE person SET hosp1 = 'รพ.สต.ตะดอบ' WHERE TRIM(hosp1) = 'รพ.สต.บ้านตะดอบ';`,
          mfSql: `UPDATE manpower_framework SET hname = 'รพ.สต.ตะดอบ ต.ตะดอบ อ.เมืองศรีสะเกษ' WHERE sml_seq = 17 OR TRIM(hname) LIKE 'รพ.สต.บ้านตะดอบ%';`
        },
        // 2. รพ.สต.เก็บงา -> รพ.สต.บ้านเก็บงา (sml_seq = 80)
        {
          label: 'รพ.สต.เก็บงา -> รพ.สต.บ้านเก็บงา (sml_seq=80)',
          d70Sql: `UPDATE personnel_data70 SET hname = 'รพ.สต.บ้านเก็บงา ต.เมืองจันทร์ อ.เมืองจันทร์' WHERE sml_seq = 80 OR TRIM(hname) LIKE 'รพ.สต.เก็บงา%';`,
          personSql: `UPDATE person SET hosp1 = 'รพ.สต.บ้านเก็บงา' WHERE TRIM(hosp1) = 'รพ.สต.เก็บงา';`,
          mfSql: `UPDATE manpower_framework SET hname = 'รพ.สต.บ้านเก็บงา ต.เมืองจันทร์ อ.เมืองจันทร์' WHERE sml_seq = 80 OR TRIM(hname) LIKE 'รพ.สต.เก็บงา%';`
        },
        // 3. รพ.สต.ธาต -> รพ.สต.ธาตุ (sml_seq = 82)
        {
          label: 'รพ.สต.ธาต -> รพ.สต.ธาตุ (sml_seq=82)',
          d70Sql: `UPDATE personnel_data70 SET hname = 'รพ.สต.ธาตุ ต.ธาตุ อ.วังหิน' WHERE sml_seq = 82 OR TRIM(hname) LIKE 'รพ.สต.ธาต %';`,
          personSql: `UPDATE person SET hosp1 = 'รพ.สต.ธาตุ', tam1 = CASE WHEN TRIM(tam1) = 'ต.ธาต' THEN 'ต.ธาตุ' ELSE tam1 END WHERE TRIM(hosp1) = 'รพ.สต.ธาต' OR TRIM(tam1) = 'ต.ธาต';`,
          mfSql: `UPDATE manpower_framework SET hname = 'รพ.สต.ธาตุ ต.ธาตุ อ.วังหิน' WHERE sml_seq = 82 OR TRIM(hname) LIKE 'รพ.สต.ธาต %';`
        },
        // 4. โรงพยาบาลส่งเสริมสุขภาพตำบลบ้านกราม -> รพ.สต.บ้านกราม (sml_seq = 131) และปรับคำนำหน้าเต็มทุกแห่งเป็น รพ.สต.
        {
          label: 'โรงพยาบาลส่งเสริมสุขภาพตำบลบ้านกราม -> รพ.สต.บ้านกราม (sml_seq=131)',
          d70Sql: `UPDATE personnel_data70 SET hname = REPLACE(hname, 'โรงพยาบาลส่งเสริมสุขภาพตำบล', 'รพ.สต.') WHERE hname LIKE 'โรงพยาบาลส่งเสริมสุขภาพตำบล%';`,
          personSql: `UPDATE person SET hosp1 = REPLACE(hosp1, 'โรงพยาบาลส่งเสริมสุขภาพตำบล', 'รพ.สต.') WHERE hosp1 LIKE 'โรงพยาบาลส่งเสริมสุขภาพตำบล%';`,
          mfSql: `UPDATE manpower_framework SET hname = REPLACE(hname, 'โรงพยาบาลส่งเสริมสุขภาพตำบล', 'รพ.สต.') WHERE hname LIKE 'โรงพยาบาลส่งเสริมสุขภาพตำบล%';`
        },
        // 5. รพ.สต.บ้านกระแชง -> รพ.สต.กระแชง (sml_seq = 123)
        {
          label: 'รพ.สต.บ้านกระแชง -> รพ.สต.กระแชง (sml_seq=123)',
          d70Sql: `UPDATE personnel_data70 SET hname = 'รพ.สต.กระแชง ต.กระแชง อ.กันทรลักษ์' WHERE sml_seq = 123 OR TRIM(hname) LIKE 'รพ.สต.บ้านกระแชง%';`,
          personSql: `UPDATE person SET hosp1 = 'รพ.สต.กระแชง' WHERE TRIM(hosp1) = 'รพ.สต.บ้านกระแชง';`,
          mfSql: `UPDATE manpower_framework SET hname = 'รพ.สต.กระแชง ต.กระแชง อ.กันทรลักษ์' WHERE sml_seq = 123 OR TRIM(hname) LIKE 'รพ.สต.บ้านกระแชง%';`
        },
        // 6. รพ.สต.บ้านเสลานาก๊อก -> รพ.สต.บ้านนาก๊อก (sml_seq = 57)
        {
          label: 'รพ.สต.บ้านเสลานาก๊อก -> รพ.สต.บ้านนาก๊อก (sml_seq=57)',
          d70Sql: `UPDATE personnel_data70 SET hname = 'รพ.สต.บ้านนาก๊อก ต.ห้วยสำราญ อ.ขุขันธ์' WHERE sml_seq = 57 OR TRIM(hname) LIKE 'รพ.สต.บ้านเสลานาก๊อก%';`,
          personSql: `UPDATE person SET hosp1 = 'รพ.สต.บ้านนาก๊อก' WHERE TRIM(hosp1) = 'รพ.สต.บ้านเสลานาก๊อก';`,
          mfSql: `UPDATE manpower_framework SET hname = 'รพ.สต.บ้านนาก๊อก ต.ห้วยสำราญ อ.ขุขันธ์' WHERE sml_seq = 57 OR TRIM(hname) LIKE 'รพ.สต.บ้านเสลานาก๊อก%';`
        }
      ];

      for (const fx of fixes) {
        await db.query(fx.d70Sql);
        try { await db.query(fx.personSql); } catch (_) {}
        try { await ensureManpowerFrameworkTable(db); await db.query(fx.mfSql); } catch (_) {}
      }
      // ลบช่องว่างซ้ำ (และ non-breaking space) ในชื่อ รพ.สต. ทุกตารางที่เกี่ยวข้อง (รวม รพ.สต.บ้านก้านเหลือง / รพ.สต.บ้านหนองไฮ)
      const normColSql = (col) => `TRIM(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(${col}, CHAR(194,160 USING utf8mb4), ' '), '\t', ' '), '    ', ' '), '   ', ' '), '  ', ' '))`;
      await db.query(`UPDATE personnel_data70 SET hname = ${normColSql('hname')} WHERE hname LIKE '%  %' OR hname LIKE '%\t%' OR hname LIKE CONCAT('%', CHAR(194,160 USING utf8mb4), '%');`);
      try { await db.query(`UPDATE person SET hosp1 = ${normColSql('hosp1')}, tam1 = ${normColSql('tam1')}, amp1 = ${normColSql('amp1')} WHERE hosp1 LIKE '%  %' OR tam1 LIKE '%  %' OR amp1 LIKE '%  %';`); } catch (_) {}
      try { await db.query(`UPDATE manpower_framework SET hname = ${normColSql('hname')} WHERE hname LIKE '%  %' OR hname LIKE '%\t%';`); } catch (_) {}
      try { await db.query(`UPDATE temp_maintenance_personnel SET hname = 'รพ.สต.บ้านนาก๊อก ต.ห้วยสำราญ อ.ขุขันธ์' WHERE sml_seq = 57 OR TRIM(hname) LIKE 'รพ.สต.บ้านเสลานาก๊อก%';`); } catch (_) {}
      try { await db.query(`UPDATE tb_hospital_profile SET hname = 'รพ.สต.บ้านนาก๊อก ต.ห้วยสำราญ อ.ขุขันธ์', hosp_short_name = 'รพ.สต.บ้านนาก๊อก' WHERE sml_seq = 57 OR TRIM(hosp_short_name) = 'รพ.สต.บ้านเสลานาก๊อก';`); } catch (_) {}
      try { await db.query(`UPDATE temp_maintenance_personnel SET hname = 'รพ.สต.กระแชง ต.กระแชง อ.กันทรลักษ์' WHERE sml_seq = 123 OR TRIM(hname) LIKE 'รพ.สต.บ้านกระแชง%';`); } catch (_) {}
      try { await db.query(`UPDATE tb_hospital_profile SET hname = 'รพ.สต.กระแชง ต.กระแชง อ.กันทรลักษ์', hosp_short_name = 'รพ.สต.กระแชง' WHERE sml_seq = 123 OR TRIM(hosp_short_name) = 'รพ.สต.บ้านกระแชง';`); } catch (_) {}
      try { await db.query(`UPDATE temp_maintenance_personnel SET hname = REPLACE(hname, 'โรงพยาบาลส่งเสริมสุขภาพตำบล', 'รพ.สต.') WHERE hname LIKE 'โรงพยาบาลส่งเสริมสุขภาพตำบล%';`); } catch (_) {}
      try { await db.query(`UPDATE tb_hospital_profile SET hname = REPLACE(hname, 'โรงพยาบาลส่งเสริมสุขภาพตำบล', 'รพ.สต.'), hosp_short_name = REPLACE(hosp_short_name, 'โรงพยาบาลส่งเสริมสุขภาพตำบล', 'รพ.สต.') WHERE hname LIKE 'โรงพยาบาลส่งเสริมสุขภาพตำบล%' OR hosp_short_name LIKE 'โรงพยาบาลส่งเสริมสุขภาพตำบล%';`); } catch (_) {}
      try { await db.query(`UPDATE temp_maintenance_personnel SET hname = ${normColSql('hname')} WHERE hname LIKE '%  %' OR hname LIKE '%\t%';`); } catch (_) {}
      try { await db.query(`UPDATE namelist SET hosp1 = ${normColSql('hosp1')} WHERE hosp1 LIKE '%  %';`); } catch (_) {}
      try {
        await ensureHospitalProfileTable(db);
        await db.query(`UPDATE tb_hospital_profile SET hname = 'รพ.สต.ตะดอบ ต.ตะดอบ อ.เมืองศรีสะเกษ', hosp_short_name = 'รพ.สต.ตะดอบ' WHERE sml_seq = 17;`);
        await db.query(`UPDATE tb_hospital_profile SET hname = 'รพ.สต.บ้านเก็บงา ต.เมืองจันทร์ อ.เมืองจันทร์', hosp_short_name = 'รพ.สต.บ้านเก็บงา' WHERE sml_seq = 80;`);
        await db.query(`UPDATE tb_hospital_profile SET hname = 'รพ.สต.ธาตุ ต.ธาตุ อ.วังหิน', hosp_short_name = 'รพ.สต.ธาตุ', tam1 = 'ต.ธาตุ' WHERE sml_seq = 82;`);
        await db.query(`UPDATE tb_hospital_profile SET hname = ${normColSql('hname')}, hosp_short_name = ${normColSql('hosp_short_name')} WHERE hname LIKE '%  %' OR hosp_short_name LIKE '%  %';`);
      } catch (_) {}

      await writeAuditLog(db, {
        actorCid: auth.adminCid,
        actorName: auth.status?.fullname || '',
        actorRole: 'super_admin',
        actionType: 'STANDARDIZE_HOSPITAL_NAMES',
        targetCid: 'BATCH',
        targetName: 'ปรับมาตรฐานชื่อ รพ.สต. 145 แห่ง',
        changedFields: fixes.map((f) => f.label).join(' | ') + ' + ลบช่องว่างซ้อนใน hname',
        ipAddress: clientIp
      });

      db.close();
      return new Response(JSON.stringify({
        success: true,
        applied: fixes.map((f) => f.label),
        message: 'ปรับมาตรฐานชื่อ รพ.สต. ทั้ง 3 แห่ง (รพ.สต.ตะดอบ, รพ.สต.บ้านเก็บงา, รพ.สต.ธาตุ) และลบช่องว่างซ้อนเรียบร้อยแล้ว'
      }), { headers: corsHeaders });
    }

    // Super Admin Action: แยกเลขตำแหน่งข้าราชการ/ลูกจ้างประจำที่ค้างอยู่บนบุคลากรประเภท 3 (พ.ก.ส.) / 4 (ลูกจ้างชั่วคราวเงินบำรุง)
    // ไปสร้างเป็นแถว "อัตราว่าง" ใน รพ.สต. และกลุ่มงานเดิม แล้วล้างเลขตำแหน่งของบุคลากรประเภท 3/4 ให้เป็น NULL
    if (action === 'fix_type34_mismatched_positions') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) { db.close(); return auth.response; }
      if (!auth.status?.isSuperAdmin) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: '⛔ สงวนสิทธิ์เฉพาะ Super Admin เท่านั้น' }), { status: 403, headers: corsHeaders });
      }
      await ensureData70NullableSchema(db, false);
      const dryRun = body.dry_run === true;
      const defaultBeToday = getTodayBeIsoStr();
      const whereTemp34WithPos = `(
        personnel_type LIKE '%พนักงานกระทรวง%'
        OR personnel_type LIKE '%พ.ก.ส%'
        OR personnel_type LIKE '%ลูกจ้างชั่วคราว%'
        OR personnel_type LIKE '%เงินบำรุง%'
      ) AND position_no IS NOT NULL
        AND TRIM(position_no) <> ''
        AND TRIM(position_no) NOT IN ('-', 'ไม่มี', 'รอเลขตำแหน่ง', 'รอเลขที่ตำแหน่ง')`;

      const qMis = await db.query(`SELECT * FROM personnel_data70 WHERE ${whereTemp34WithPos} ORDER BY sml_seq ASC, fullname ASC;`);
      const misRows = qMis.rows || [];
      const fixedItems = [];

      for (const r of misRows) {
        const cidStr = cleanCid13(r.cid || '');
        const oldPosNo = formatPositionNumber(r.position_no || '');
        const isCivilPos = isStandardCivilOrPermanentPositionNo(oldPosNo);
        const holderName = normalizeSpaces(r.fullname || cidStr);
        const inferred = inferOriginalPositionFromPosNo(oldPosNo, r.first_position || r.current_position, r.current_level, 'ข้าราชการ');

        if (dryRun) {
          fixedItems.push({
            cid: cidStr,
            fullname: holderName,
            personnel_type: normalizeSpaces(r.personnel_type || ''),
            sml_seq: Number(r.sml_seq || 0),
            hname: normalizeSpaces(r.hname || ''),
            work_group: normalizeSpaces(r.work_group || ''),
            old_position_no: oldPosNo,
            will_create_vacant: isCivilPos,
            vacant_position: inferred.position,
            vacant_level: inferred.level,
            vacant_personnel_type: inferred.personnelType
          });
          continue;
        }

        // ขั้นตอนที่ 1: ล้าง position_no ออกจากบุคลากรประเภท 3/4 ให้เป็น NULL
        const updatedPersonHist = appendPositionHistoryText(
          r.position_history,
          `[${defaultBeToday}] ล้างเลขตำแหน่งเดิม (${oldPosNo}) อัตโนมัติเนื่องจากเป็นประเภทบุคลากร ${normalizeSpaces(r.personnel_type || '')} (แยกเลขไปเป็นอัตราว่างใน รพ.สต. เดิม)`
        );
        await db.query(`
          UPDATE personnel_data70
          SET position_no = NULL,
              position_history = ${sqlEsc(updatedPersonHist)}
          WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(cidStr)} COLLATE utf8_general_ci;
        `);
        try {
          await db.query(`
            UPDATE temp_maintenance_personnel
            SET position_no = NULL
            WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(cidStr)} COLLATE utf8_general_ci;
          `);
        } catch (_) {}

        // ปลดออกจาก manpower_framework หากยังผูกค้างอยู่
        try {
          await ensureManpowerFrameworkTable(db);
          await db.query(`
            UPDATE manpower_framework
            SET assigned_cid = '',
                remark = ${sqlEsc(`ว่างจากการเปลี่ยนประเภทบุคลากรของ ${holderName}`.slice(0, 255))}
            WHERE TRIM(assigned_cid) COLLATE utf8_general_ci = ${sqlEsc(cidStr)} COLLATE utf8_general_ci;
          `);
        } catch (_) {}

        // ขั้นตอนที่ 2: สร้างแถว "อัตราว่าง" คงเลขตำแหน่งเดิมใน รพ.สต. และกลุ่มงานเดิม
        let vacRes = { created: false };
        if (isCivilPos) {
          vacRes = await preserveVacantRowForPositionNo(db, {
            prevRow: r,
            oldPositionNo: oldPosNo,
            reasonText: `ว่างจากการเปลี่ยนประเภทบุคลากรของ ${holderName}`,
            defaultBeToday,
            excludeCid: cidStr
          });
        }

        fixedItems.push({
          cid: cidStr,
          fullname: holderName,
          personnel_type: normalizeSpaces(r.personnel_type || ''),
          sml_seq: Number(r.sml_seq || 0),
          hname: normalizeSpaces(r.hname || ''),
          work_group: normalizeSpaces(r.work_group || ''),
          old_position_no: oldPosNo,
          cleared_to_null: true,
          vacant_created: Boolean(vacRes.created),
          vacant_cid: vacRes.vacantCid || '',
          vacant_position: vacRes.positionName || inferred.position,
          vacant_level: vacRes.positionLevel || inferred.level,
          vacant_personnel_type: vacRes.personnelType || inferred.personnelType
        });
      }

      if (!dryRun && fixedItems.length > 0) {
        const actorName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
        await writeAuditLog(db, {
          actorCid: auth.adminCid,
          actorName,
          actorRole: 'super_admin',
          actionType: 'FIX_TYPE34_MISMATCHED_POSITIONS',
          targetCid: 'BATCH_TYPE34_POS',
          targetName: `แยกเลขตำแหน่งค้าง พ.ก.ส./ลูกจ้างชั่วคราว เป็นอัตราว่าง (${fixedItems.length} ราย)`,
          changedFields: fixedItems.map((x) => `${x.fullname} (${x.cid}): ล้าง ${x.old_position_no} -> NULL` + (x.vacant_created ? ` + สร้างอัตราว่าง ${x.vacant_cid} (${x.vacant_position}) ใน ${x.hname}` : '')).join(' ; ').slice(0, 1000),
          ipAddress: clientIp
        });
      }

      db.close();
      return new Response(JSON.stringify({
        success: true,
        dry_run: dryRun,
        matched_count: misRows.length,
        fixed_items: fixedItems,
        message: dryRun
          ? `Dry-Run: พบข้อมูลประเภท 3/4 ที่มีเลขตำแหน่งค้างอยู่ ${misRows.length} ราย`
          : `แก้ไขข้อมูลเลขตำแหน่งค้างในประเภท 3/4 สำเร็จ ${fixedItems.length} ราย (ล้างเป็น NULL และแยกสร้างแถวอัตราว่างเรียบร้อยแล้ว)`
      }), { headers: corsHeaders });
    }

    // Super Admin Action: ล้างข้อมูลต้องห้ามเดิมทั้งหมด (รวม position_no) เป็น SQL NULL สำหรับบุคลากรประเภท 3 (พ.ก.ส.) และประเภท 4 (ลูกจ้างชั่วคราวเงินบำรุง)
    // พร้อมสร้าง SQL Backup Script (.sql) ก่อนอัปเดตจริง และบันทึกประวัติลง Admin Audit Log
    if (action === 'cleanup_type34_restricted_data') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) { db.close(); return auth.response; }
      if (!auth.status?.isSuperAdmin) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: '⛔ สงวนสิทธิ์เฉพาะ Super Admin เท่านั้น' }), { status: 403, headers: corsHeaders });
      }
      await ensureData70NullableSchema(db, false);
      const dryRun = body.dry_run === true;
      const whereTemp34 = `(
        personnel_type LIKE '%พนักงานกระทรวง%'
        OR personnel_type LIKE '%พ.ก.ส%'
        OR personnel_type LIKE '%ลูกจ้างชั่วคราว%'
        OR personnel_type LIKE '%เงินบำรุง%'
      )`;

      const qTargetD70 = await db.query(`SELECT * FROM personnel_data70 WHERE ${whereTemp34} ORDER BY sml_seq ASC, fullname ASC;`);
      const targetD70Rows = qTargetD70.rows || [];
      let targetTempRows = [];
      try {
        await ensureTempMaintenanceTable(db);
        const qTargetTmp = await db.query(`SELECT * FROM temp_maintenance_personnel ORDER BY sml_seq ASC, fullname ASC;`);
        targetTempRows = qTargetTmp.rows || [];
      } catch (_) {}

      // สร้างสคริปต์สำรองข้อมูล (.sql) อัตโนมัติก่อนรันคำสั่งอัปเดต
      const sqlLiteral = (v) => {
        if (v === null || v === undefined) return 'NULL';
        if (typeof v === 'number' && Number.isFinite(v)) return String(v);
        if (v instanceof Date) return sqlEsc(v.toISOString().slice(0, 19).replace('T', ' '));
        return sqlEsc(String(v));
      };
      const buildBackupInserts = (tableName, rows) => {
        if (!rows || rows.length === 0) return `-- (${tableName}: 0 rows)\n`;
        const lines = [`-- Backup table: ${tableName} (${rows.length} rows)`];
        for (const r of rows) {
          const cols = Object.keys(r);
          const colList = cols.map((c) => `\`${c}\``).join(', ');
          const valList = cols.map((c) => sqlLiteral(r[c])).join(', ');
          const updList = cols.filter((c) => c !== 'cid').map((c) => `\`${c}\` = VALUES(\`${c}\`)`).join(', ');
          lines.push(`INSERT INTO \`${tableName}\` (${colList}) VALUES (${valList}) ON DUPLICATE KEY UPDATE ${updList};`);
        }
        return lines.join('\n') + '\n';
      };
      const nowIso = new Date(Date.now() + (7 * 60 * 60 * 1000)).toISOString().replace('T', ' ').slice(0, 19);
      const backupSql = [
        `-- ============================================================================`,
        `-- Auto-Backup Before cleanup_type34_restricted_data`,
        `-- Generated: ${nowIso} (+07:00) | Actor: ${auth.adminCid}`,
        `-- personnel_data70 rows: ${targetD70Rows.length} | temp_maintenance_personnel rows: ${targetTempRows.length}`,
        `-- ============================================================================`,
        `SET NAMES utf8mb4;`,
        ``,
        buildBackupInserts('personnel_data70', targetD70Rows),
        ``,
        buildBackupInserts('temp_maintenance_personnel', targetTempRows)
      ].join('\n');

      const rowsSummary = targetD70Rows.map((r) => ({
        cid: String(r.cid || '').trim(),
        sml_seq: Number(r.sml_seq || 0),
        hname: normalizeSpaces(r.hname || ''),
        fullname: normalizeSpaces(r.fullname || ''),
        personnel_type: normalizeSpaces(r.personnel_type || ''),
        old_position_no: r.position_no ?? null,
        old_allowance: r.allowance ?? null,
        old_gpf_member: r.gpf_member ?? null,
        old_first_level: r.first_level ?? null
      }));

      if (!dryRun && targetD70Rows.length > 0) {
        const nullifyChgClauses = [];
        for (let i = 1; i <= 14; i++) {
          nullifyChgClauses.push(`change_date_${i} = NULL`, `change_pos_${i} = NULL`, `change_level_${i} = NULL`);
        }
        await db.query(`
          UPDATE personnel_data70 SET
            position_no = NULL,
            allowance = NULL,
            position_allowance = NULL,
            psr_allowance = NULL,
            house_rent = NULL,
            child_tuition = NULL,
            gpf_member = NULL,
            gpf_amount = NULL,
            first_level = NULL,
            transfer_type = NULL,
            child1_school_type = NULL, child1_grade = NULL, child1_tuition = NULL,
            child2_school_type = NULL, child2_grade = NULL, child2_tuition = NULL,
            child3_school_type = NULL, child3_grade = NULL, child3_tuition = NULL,
            ${nullifyChgClauses.join(', ')},
            total_income = COALESCE(salary, 0) + COALESCE(pts_allowance, 0) + COALESCE(ch11_allowance, 0)
          WHERE ${whereTemp34};
        `);
        try {
          await db.query(`
            UPDATE temp_maintenance_personnel SET
              position_no = NULL,
              allowance = NULL,
              total_income = COALESCE(salary, 0) + COALESCE(ch11_allowance, 0);
          `);
        } catch (_) {}

        const actorName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
        await writeAuditLog(db, {
          actorCid: auth.adminCid,
          actorName,
          actorRole: 'super_admin',
          actionType: 'CLEANUP_TYPE34_RESTRICTED_DATA',
          targetCid: 'BATCH_TYPE34',
          targetName: `ล้างข้อมูลต้องห้าม พ.ก.ส./ลูกจ้างชั่วคราว (${targetD70Rows.length} ราย)`,
          changedFields: `SET position_no=NULL + allowance/position_allowance/psr_allowance/house_rent/child_tuition/gpf_member/gpf_amount/first_level/child1..3/change1..14=NULL ใน personnel_data70 (${targetD70Rows.length} ราย) และ temp_maintenance_personnel (${targetTempRows.length} ราย) | CIDs: ${rowsSummary.map((x) => x.cid).join(', ')}`.slice(0, 1000),
          ipAddress: clientIp
        });
      }

      db.close();
      return new Response(JSON.stringify({
        success: true,
        dry_run: dryRun,
        affected_data70: targetD70Rows.length,
        affected_temp: targetTempRows.length,
        rows_summary: rowsSummary,
        backup_sql: backupSql,
        message: dryRun
          ? `Dry-Run: พบข้อมูลประเภท 3 และ 4 ที่ต้องล้าง ${targetD70Rows.length} รายใน personnel_data70 (และ ${targetTempRows.length} รายใน temp_maintenance_personnel) พร้อมสร้างสคริปต์สำรองข้อมูล (.sql) แล้ว`
          : `ล้างข้อมูลต้องห้าม (รวม position_no) เป็น NULL สำเร็จ ${targetD70Rows.length} รายใน personnel_data70 และ ${targetTempRows.length} รายใน temp_maintenance_personnel พร้อมบันทึก Audit Log แล้ว`
      }), { headers: corsHeaders });
    }

    // Super Admin Action: ปรับ Database Schema คอลัมน์เลขตำแหน่งและฟิลด์เฉพาะข้าราชการ/ลูกจ้างประจำให้รองรับ NULL + ล้างข้อมูลต้องห้ามในกลุ่ม พ.ก.ส./ลูกจ้างชั่วคราว
    if (action === 'migrate_data70_nullable_schema') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) { db.close(); return auth.response; }
      if (!auth.status?.isSuperAdmin) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: '⛔ สงวนสิทธิ์เฉพาะ Super Admin เท่านั้น' }), { status: 403, headers: corsHeaders });
      }
      await ensureData70NullableSchema(db, true);
      const nullifyChgClauses = [];
      for (let i = 1; i <= 14; i++) {
        nullifyChgClauses.push(`change_date_${i} = NULL`, `change_pos_${i} = NULL`, `change_level_${i} = NULL`);
      }
      await db.query(`
        UPDATE personnel_data70 SET
          allowance = NULL,
          position_allowance = NULL,
          psr_allowance = NULL,
          house_rent = NULL,
          child_tuition = NULL,
          gpf_member = NULL,
          gpf_amount = NULL,
          first_level = NULL,
          transfer_type = NULL,
          child1_school_type = NULL, child1_grade = NULL, child1_tuition = NULL,
          child2_school_type = NULL, child2_grade = NULL, child2_tuition = NULL,
          child3_school_type = NULL, child3_grade = NULL, child3_tuition = NULL,
          ${nullifyChgClauses.join(', ')},
          total_income = COALESCE(salary, 0) + COALESCE(pts_allowance, 0) + COALESCE(ch11_allowance, 0)
        WHERE personnel_type LIKE '%พนักงานกระทรวง%'
           OR personnel_type LIKE '%พ.ก.ส%'
           OR personnel_type LIKE '%ลูกจ้างชั่วคราว%'
           OR personnel_type LIKE '%เงินบำรุง%';
      `);
      try {
        await db.query(`UPDATE personnel_data70 SET position_no = NULL WHERE (personnel_type LIKE '%พนักงานกระทรวง%' OR personnel_type LIKE '%พ.ก.ส%' OR personnel_type LIKE '%ลูกจ้างชั่วคราว%' OR personnel_type LIKE '%เงินบำรุง%') AND TRIM(COALESCE(position_no, '')) IN ('', '-', 'รอเลขตำแหน่ง');`);
        await db.query(`UPDATE temp_maintenance_personnel SET allowance = NULL, position_no = CASE WHEN TRIM(COALESCE(position_no, '')) IN ('', '-', 'รอเลขตำแหน่ง') THEN NULL ELSE position_no END;`);
      } catch (_) {}

      const qVerifyCols = await db.query(`SHOW COLUMNS FROM personnel_data70 WHERE Field IN ('position_no','allowance','position_allowance','psr_allowance','house_rent','child_tuition','gpf_member','gpf_amount','first_level','child1_tuition','change_date_1','change_level_14');`);
      await writeAuditLog(db, {
        actorCid: auth.adminCid,
        actorName: auth.status?.fullname || '',
        actorRole: 'super_admin',
        actionType: 'MIGRATE_NULLABLE_SCHEMA_TEMP_PKS',
        targetCid: 'SCHEMA',
        targetName: 'personnel_data70 + temp_maintenance_personnel',
        changedFields: 'MODIFY position_no + civil-servant-only columns to NULL DEFAULT NULL & enforce NULL on Temp/PKS rows',
        ipAddress: clientIp
      });
      db.close();
      return new Response(JSON.stringify({
        success: true,
        columns: (qVerifyCols.rows || []).map((c) => ({ field: c.Field, type: c.Type, nullable: c.Null, default: c.Default })),
        message: 'ปรับโครงสร้างฐานข้อมูล (NULL DEFAULT NULL) และล้างฟิลด์ต้องห้ามสำหรับ พ.ก.ส./ลูกจ้างชั่วคราวเรียบร้อยแล้ว'
      }), { headers: corsHeaders });
    }

    if (action === 'delete_data70') {
      await ensureAdminUsersTable(db);
      // ตรวจสอบสิทธิ์อย่างเข้มงวด: อนุญาตเฉพาะ Super Admin (3330100466968) เท่านั้นในการลบข้อมูลบุคลากร
      const auth = await requireSuperAdminAuth(
        db,
        body,
        url,
        corsHeaders,
        '⛔ เฉพาะ Super Admin เท่านั้นที่มีสิทธิ์ลบข้อมูลบุคลากร'
      );
      if (!auth.ok) {
        db.close();
        return auth.response;
      }
      await ensureData70Table(db);
      const rawDelCid = String(body.cid || url.searchParams.get('cid') || '').trim();
      const cid = /^VAC[0-9]{6,10}$/i.test(rawDelCid) ? rawDelCid.toUpperCase() : cleanCid13(rawDelCid);
      if (cid.length !== 13 && !/^VAC[0-9]{6,10}$/i.test(cid)) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'เลข 13 หลักหรือรหัสอัตราว่างไม่ถูกต้อง' }), { headers: corsHeaders });
      }
      // ดึงข้อมูลเดิมก่อนลบ เพื่อเก็บชื่อ-สกุลและสังกัดเดิมไว้เป็นหลักฐานใน admin_audit_log และคืนเลขข้าราชการที่พักไว้หากเป็นลูกจ้างประจำ (#077)
      const qBeforeDel = await db.query(`
        SELECT sml_seq, sml_size, facility_size, fullname, hname, current_position, current_level, work_group, position_no, personnel_type, salary, total_income
        FROM personnel_data70
        WHERE cid = ${sqlEsc(cid)}
        LIMIT 1;
      `);
      const delRow = qBeforeDel.rows && qBeforeDel.rows.length > 0 ? qBeforeDel.rows[0] : null;
      const delFullname = normalizeSpaces(delRow?.fullname || '') || await resolvePersonNameByCid(db, cid, cid);
      const delHname = normalizeSpaces(delRow?.hname || '') || '-';
      const delPos = buildFullPosition(delRow?.current_position, delRow?.current_level) || '-';
      const delWorkGroup = normalizeSpaces(delRow?.work_group || '') || '-';
      const delPosNo = normalizeSpaces(delRow?.position_no || '') || '-';

      await db.query(`DELETE FROM personnel_data70 WHERE cid = ${sqlEsc(cid)};`);
      try { await db.query(`DELETE FROM temp_maintenance_personnel WHERE TRIM(cid) = ${sqlEsc(cid)};`); } catch (_) {}

      let delRestoredNote = '';
      if (cid.length === 13) {
        const delRestore = await restoreParkedCivilPositionForPermanentEmployee(db, {
          permCid: cid,
          prevSmlSeq: Number(delRow?.sml_seq || 0),
          prevHname: delRow?.hname || '',
          prevSmlSize: String(delRow?.facility_size || delRow?.sml_size || '').trim().toUpperCase(),
          permFullname: delFullname,
          departureReason: 'ถูกลบออกจากหน่วยบริการ',
          defaultBeToday: getTodayBeIsoStr(),
          clearFrameworkIfUnparked: true
        });
        if (delRestore.summaryText) {
          delRestoredNote = ` | ♻️ ${delRestore.summaryText}`;
        }
      }

      await writeAuditLog(db, {
        actorCid: auth.adminCid,
        actorName: auth.status?.fullname || '',
        actorRole: auth.status?.role || 'super_admin',
        actionType: 'DELETE_PERSONNEL',
        targetCid: cid,
        targetName: delFullname,
        changedFields: delRow
          ? `ลบข้อมูลบุคลากร | ชื่อ-สกุลเดิม: ${delFullname} | สังกัดเดิม: ${delHname} | ตำแหน่งเดิม: ${delPos} | กลุ่มงาน: ${delWorkGroup} | เลขตำแหน่ง: ${delPosNo} | เงินเดือนเดิม: ${formatAuditNum(delRow.salary)} | รวมรายรับเดิม: ${formatAuditNum(delRow.total_income)}${delRestoredNote}`
          : `สั่งลบข้อมูลบุคลากรเลข 13 หลัก ${cid} (ไม่พบข้อมูลเดิมในตาราง personnel_data70)${delRestoredNote}`,
        ipAddress: clientIp
      });

      db.close();
      return new Response(JSON.stringify({
        success: true,
        message: `ลบข้อมูลบุคลากรเลข 13 หลัก ${cid} ออกจากตาราง personnel_data70 เรียบร้อยแล้ว${delRestoredNote}`
      }), { headers: corsHeaders });
    }

    if (action === 'import_data70_batch') {
      await ensureAdminUsersTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }
      await ensureData70Table(db);
      const items = Array.isArray(body.items) ? body.items : [];
      if (items.length === 0) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'ไม่พบรายการข้อมูลสำหรับนำเข้า' }), { headers: corsHeaders });
      }

      // โหลดข้อมูลเดิมทั้งหมดพร้อมเบอร์โทรและอีเมล เพื่อตรวจสอบ เลข 13 หลัก, ชื่อ-สกุล และ เลขตำแหน่งปัจจุบัน ซ้ำกับคนอื่น
      const qExisting = await db.query(`
        SELECT d.cid, d.fullname, d.position_no, d.hname, d.current_position, d.current_level,
               COALESCE(d.position_history, '') AS position_history,
               d.phone AS d70_phone,
               m.mbphone AS tbmain_phone,
               p.mbphone AS person_phone,
               COALESCE(NULLIF(NULLIF(TRIM(d.email), ''), '-'), NULLIF(NULLIF(TRIM(m.email), ''), '-'), '') AS email
        FROM personnel_data70 d
        LEFT JOIN tbmain m ON REPLACE(TRIM(d.cid), '-', '') COLLATE utf8_general_ci = REPLACE(TRIM(m.idno), '-', '') COLLATE utf8_general_ci
        LEFT JOIN person p ON REPLACE(TRIM(d.cid), '-', '') COLLATE utf8_general_ci = REPLACE(TRIM(p.idno), '-', '') COLLATE utf8_general_ci;
      `);
      const cidToOwnerMap = new Map();
      const nameToCidMap = new Map();
      const posNoToCidMap = new Map();
      for (const r of (qExisting.rows || [])) {
        const eCid = String(r.cid || '').trim();
        const eName = normalizeSpaces(r.fullname);
        const ePosNo = normalizeSpaces(r.position_no);
        const resolvedPhone = resolveContactPhone(r.d70_phone, r.tbmain_phone, r.person_phone);
        const info = {
          cid: eCid,
          fullname: eName,
          hname: r.hname || '',
          position_no: ePosNo,
          position_history: String(r.position_history || ''),
          phone: resolvedPhone.formatted,
          email: r.email || ''
        };
        if (eCid) cidToOwnerMap.set(eCid, info);
        if (eName) nameToCidMap.set(eName, info);
        if (ePosNo && ePosNo !== '-' && ePosNo !== 'ไม่มี') {
          posNoToCidMap.set(ePosNo, info);
        }
      }

      const importMaxRunMap = await buildMaxRunningMapByDigits9(db);
      const importBeToday = getTodayBeIsoStr();
      const allowInvalidCidAdmin = Boolean(body.allow_invalid_cid_admin) && Boolean(auth.ok);
      let importedCount = 0;
      let syncedMainCount = 0;
      let legacyMophImportedCount = 0;
      let tempCidAdminCount = 0;
      const skippedDuplicates = [];
      const seenCidsInBatch = new Map();

      for (const rec of items) {
        const cid = String(rec.cid || '').replace(/[^0-9]/g, '').trim();
        const normFullname = normalizeSpaces(rec.fullname || '');
        const rawImportedPosNo = normalizeSpaces(rec.position_no || '');
        let normPositionNo = formatPositionNumber(rawImportedPosNo);
        const preImpPType = normalizePersonnelType(rec.personnel_type, rec.current_position);
        let impPositionHistory = String(cidToOwnerMap.get(cid)?.position_history || rec.position_history || '').trim();
        // ตรวจจับข้าราชการถ่ายโอนมาใหม่ที่มีเลขตำแหน่งเดิมจาก สธ. (เช่น 75230 หรือไม่มี (ถ))
        if (preImpPType === 'ข้าราชการ' && !isVacantPersonnelRow(rec) && isLegacyMophPositionNo(normPositionNo)) {
          const impMophRule = getPositionPrefixRule(rec.current_position, 'ข้าราชการ');
          if (impMophRule) {
            const nextRun = (importMaxRunMap.get(impMophRule.digits9) || 0) + 1;
            importMaxRunMap.set(impMophRule.digits9, nextRun);
            normPositionNo = formatStandardPositionNo(impMophRule, nextRun);
            impPositionHistory = appendPositionHistoryText(impPositionHistory, buildLegacyMophHistoryEntry(importBeToday, rawImportedPosNo));
            legacyMophImportedCount++;
          }
        }
        const isCid13Digits = /^\d{13}$/.test(cid);
        const isCidChecksumOk = isValidThaiCid(cid);
        if (!isCid13Digits || (!isCidChecksumOk && !allowInvalidCidAdmin)) {
          skippedDuplicates.push(
            `ข้าม ${cid || '(ว่าง)'} (${normFullname || '-'}): ` +
            (!isCid13Digits
              ? 'เลขประจำตัวประชาชนไม่ครบ 13 หลัก'
              : 'เลข 13 หลักไม่ถูกต้องตามหลักตรวจสอบ (Checksum ผิด หรือเป็นเลขชั่วคราว/ตัวอย่าง)')
          );
          continue;
        }
        if (!isCidChecksumOk && allowInvalidCidAdmin) {
          tempCidAdminCount++;
        }

        // 1. ตรวจสอบเลข 13 หลักซ้ำกันภายในไฟล์เดียวกันแต่คนละชื่อ
        if (seenCidsInBatch.has(cid)) {
          const prev = seenCidsInBatch.get(cid);
          skippedDuplicates.push(`ข้าม ${cid} (${normFullname}): เลข 13 หลักซ้ำกับ ${prev.fullname} (${prev.hname || '-'} | 📞 โทร: ${prev.phone || 'ไม่พบเบอร์โทรในระบบ'})`);
          continue;
        }

        // 2. ตรวจสอบชื่อ-สกุลซ้ำกับเลข 13 หลักอื่น (หากแถวเดิมเป็นเลขชั่วคราว/ผิด Checksum และแถวใหม่เป็นเลข 13 หลักจริง ให้โอนมาใช้เลขจริงอัตโนมัติ)
        if (normFullname && nameToCidMap.has(normFullname)) {
          const owner = nameToCidMap.get(normFullname);
          if (owner.cid !== cid) {
            if (isCidChecksumOk && !isValidThaiCid(owner.cid)) {
              try {
                await db.query(`DELETE FROM personnel_data70 WHERE TRIM(cid) = ${sqlEsc(owner.cid)};`);
              } catch (_) {}
            } else {
              skippedDuplicates.push(`ข้าม ${cid} (${normFullname}): ชื่อ-สกุลซ้ำกับ ${owner.fullname} (เลข 13 หลัก: ${owner.cid} | สังกัด: ${owner.hname || '-'} | 📞 โทร: ${owner.phone || 'ไม่พบเบอร์โทรในระบบ'})`);
              continue;
            }
          }
        }

        // 3. ตรวจสอบเลขตำแหน่งปัจจุบันซ้ำกับเลข 13 หลักอื่น
        if (normPositionNo && normPositionNo !== '-' && normPositionNo !== 'ไม่มี' && posNoToCidMap.has(normPositionNo)) {
          const owner = posNoToCidMap.get(normPositionNo);
          if (owner.cid !== cid) {
            skippedDuplicates.push(`ข้าม ${cid} (${normFullname}): เลขตำแหน่ง "${normPositionNo}" ซ้ำกับ ${owner.fullname} (เลข 13 หลัก: ${owner.cid} | สังกัด: ${owner.hname || '-'} | 📞 โทร: ${owner.phone || 'ไม่พบเบอร์โทรในระบบ'})`);
            continue;
          }
        }

        // บันทึกลง Map สำหรับเช็กรายการถัดไปใน Batch เดียวกัน
        const curResolvedPhone = resolveContactPhone(rec.phone, cidToOwnerMap.get(cid)?.phone, '');
        const curOwnerInfo = { cid, fullname: normFullname, hname: rec.hname || '', position_no: normPositionNo, phone: curResolvedPhone.formatted, email: rec.email || '' };
        seenCidsInBatch.set(cid, curOwnerInfo);
        cidToOwnerMap.set(cid, curOwnerInfo);
        if (normFullname) nameToCidMap.set(normFullname, curOwnerInfo);
        if (normPositionNo && normPositionNo !== '-' && normPositionNo !== 'ไม่มี') {
          posNoToCidMap.set(normPositionNo, curOwnerInfo);
        }

        const seqNo = Number(rec.seq_no || 0) || (importedCount + 1);
        const smlSeq = Number(rec.sml_seq || 0) || 0;
        const salary = Number(String(rec.salary || 0).replace(/,/g, '')) || 0;
        const allowance = Number(String(rec.allowance || 0).replace(/,/g, '')) || 0;
        const posAllowance = Number(String(rec.position_allowance || 0).replace(/,/g, '')) || 0;
        const ptsAllowance = Number(String(rec.pts_allowance || 0).replace(/,/g, '')) || 0;
        const psrAllowance = Number(String(rec.psr_allowance || 0).replace(/,/g, '')) || 0;
        const houseRent = Number(String(rec.house_rent || 0).replace(/,/g, '')) || 0;
        const impPType = normalizePersonnelType(rec.personnel_type, rec.current_position);
        const impIsTempRestricted = isTempMaintenanceType(impPType);
        // กรณีนำเข้า Excel (Admin-only): อนุญาตให้ position_no ของ พ.ก.ส./ลูกจ้างชั่วคราวเป็นค่าว่าง (NULL) หรือเลขที่แอดมินระบุได้
        const impPosNoVal = impIsTempRestricted
          ? ((!normPositionNo || normPositionNo === '-' || normPositionNo === 'รอเลขตำแหน่ง') ? null : normPositionNo)
          : normPositionNo;
        const impAllowance = impIsTempRestricted ? null : allowance;
        const impPosAllowance = impIsTempRestricted ? null : posAllowance;
        const impPsrAllowance = impIsTempRestricted ? null : psrAllowance;
        const impHouseRent = impIsTempRestricted ? null : houseRent;
        const child1SchoolType = impIsTempRestricted ? null : String(rec.child1_school_type || '').trim();
        const child1Grade = impIsTempRestricted ? null : String(rec.child1_grade || '').trim();
        const child1Tuition = impIsTempRestricted ? null : (Number(String(rec.child1_tuition || 0).replace(/,/g, '')) || 0);
        const child2SchoolType = impIsTempRestricted ? null : String(rec.child2_school_type || '').trim();
        const child2Grade = impIsTempRestricted ? null : String(rec.child2_grade || '').trim();
        const child2Tuition = impIsTempRestricted ? null : (Number(String(rec.child2_tuition || 0).replace(/,/g, '')) || 0);
        const child3SchoolType = impIsTempRestricted ? null : String(rec.child3_school_type || '').trim();
        const child3Grade = impIsTempRestricted ? null : String(rec.child3_grade || '').trim();
        const child3Tuition = impIsTempRestricted ? null : (Number(String(rec.child3_tuition || 0).replace(/,/g, '')) || 0);
        const childrenTuitionSum = impIsTempRestricted ? 0 : ((child1Tuition || 0) + (child2Tuition || 0) + (child3Tuition || 0));
        // ยึดผลรวมจากรายละเอียดค่าเล่าเรียนบุตร (คนที่ 1-3) เป็นหลักเสมอ
        const childTuition = impIsTempRestricted ? null : childrenTuitionSum;
        const impGpfMember = impIsTempRestricted ? null : normalizeGpfMemberValue(rec.gpf_member);
        const gpfAmount = impIsTempRestricted ? null : (Number(String(rec.gpf_amount || 0).replace(/,/g, '')) || 0);
        const ch11Allowance = Number(String(rec.ch11_allowance || 0).replace(/,/g, '')) || 0;
        const calcTotal = impIsTempRestricted
          ? (salary + ptsAllowance + ch11Allowance)
          : (salary + allowance + posAllowance + ptsAllowance + psrAllowance + houseRent + childTuition + gpfAmount + ch11Allowance);
        const totalIncome = calcTotal;

        const changeCols = [];
        const changeVals = [];
        const changeUpds = [];
        for (let i = 1; i <= 14; i++) {
          const cDate = impIsTempRestricted ? null : formatThaiDateISO(rec[`change_date_${i}`] || '');
          const cPos = impIsTempRestricted
            ? null
            : (i <= 7 ? sanitizeData70ChangePos1To7(rec[`change_pos_${i}`]) : sanitizeData70ChangePos8To14(rec[`change_pos_${i}`]));
          const cLvl = impIsTempRestricted
            ? null
            : (i <= 7 ? sanitizeData70ChangeLevel1To7(rec[`change_level_${i}`]) : sanitizeData70ChangeLevel8To14(rec[`change_level_${i}`]));
          changeCols.push(`change_date_${i}`, `change_pos_${i}`, `change_level_${i}`);
          changeVals.push(sqlEscNullable(cDate), sqlEscNullable(cPos), sqlEscNullable(cLvl));
          changeUpds.push(
            `change_date_${i} = VALUES(change_date_${i})`,
            `change_pos_${i} = VALUES(change_pos_${i})`,
            `change_level_${i} = VALUES(change_level_${i})`
          );
        }

        const cleanSavedPhone = sanitizePhoneCandidate(rec.phone);
        const rawPhone = cleanSavedPhone ? formatThaiPhoneDisplay(cleanSavedPhone) : '';
        const rawEmail = sanitizeImportEmail(rec.email);
        const impContractType = normalizeContractType(rec.contract_type, impPType);
        const impWageType = normalizeWagePayType(rec.wage_pay_type, impPType);
        const impContractStart = impIsTempRestricted ? formatThaiDateISO(rec.contract_start_date || '') : '';
        const impContractEnd = impIsTempRestricted ? formatThaiDateISO(rec.contract_end_date || '') : '';
        const sanitizedCurPos = sanitizeData70CurrentPosition(rec.current_position, rec.current_level, impPType, impWageType);
        rec.current_position = sanitizedCurPos.pos;
        rec.current_level = sanitizedCurPos.level;
        rec.work_group = normalizeWorkGroupNullable(rec.work_group);
        rec.first_position = sanitizeData70FirstPosition(rec.first_position);
        rec.first_level = impIsTempRestricted ? null : sanitizeData70FirstLevel(rec.first_level);
        rec.transfer_type = impIsTempRestricted ? null : sanitizeData70TransferType(rec.transfer_type);
        rec.edu_major = sanitizeData70EduMajor(rec.edu_major);

        const stdBirthDate = formatThaiDateISO(rec.birth_date || '');
        const stdTransferDate = formatThaiDateISO(rec.transfer_date || '');
        const stdFirstAppointDate = formatThaiDateISO(rec.first_appoint_date || '');

        await db.query(`
          INSERT INTO personnel_data70 (
            seq_no, sml_seq, hname, sml_size, cid, bank_account, fullname, birth_date, transfer_date,
            current_position, current_level, work_group, position_no, position_history, edu_degree, edu_major,
            salary, allowance, position_allowance, pts_allowance, psr_allowance, house_rent, child_tuition,
            gpf_member, gpf_amount, ch11_allowance, total_income, coop_member,
            first_appoint_date, first_position, first_level, transfer_type,
            ${changeCols.join(', ')},
            phone, email,
            child1_school_type, child1_grade, child1_tuition,
            child2_school_type, child2_grade, child2_tuition,
            child3_school_type, child3_grade, child3_tuition,
            personnel_type, contract_type, wage_pay_type, contract_start_date, contract_end_date
          ) VALUES (
            ${seqNo},
            ${smlSeq},
            ${sqlEsc(normalizeHospitalShortPrefix(rec.hname || ''))},
            ${sqlEsc(String(rec.sml_size || '').trim().toUpperCase())},
            ${sqlEsc(cid)},
            ${sqlEsc(String(rec.bank_account || '').trim())},
            ${sqlEsc(normFullname)},
            ${sqlEsc(stdBirthDate)},
            ${sqlEsc(stdTransferDate)},
            ${sqlEsc(String(rec.current_position || '').trim())},
            ${sqlEsc(String(rec.current_level || '').trim())},
            ${sqlEsc(String(rec.work_group || '').trim())},
            ${sqlEscNullable(impPosNoVal)},
            ${sqlEsc(impPositionHistory)},
            ${sqlEsc(String(rec.edu_degree || '').trim())},
            ${sqlEsc(String(rec.edu_major || '').trim())},
            ${sqlNum(salary)},
            ${sqlNumNullable(impAllowance)},
            ${sqlNumNullable(impPosAllowance)},
            ${sqlNum(ptsAllowance)},
            ${sqlNumNullable(impPsrAllowance)},
            ${sqlNumNullable(impHouseRent)},
            ${sqlNumNullable(childTuition)},
            ${sqlEscNullable(impGpfMember)},
            ${sqlNumNullable(gpfAmount)},
            ${sqlNum(ch11Allowance)},
            ${sqlNum(totalIncome)},
            ${sqlEsc(String(rec.coop_member || 'ไม่ได้เป็นสมาชิกสหกรณ์').trim())},
            ${sqlEsc(stdFirstAppointDate)},
            ${sqlEsc(String(rec.first_position || '').trim())},
            ${sqlEscNullable(rec.first_level)},
            ${sqlEscNullable(rec.transfer_type)},
            ${changeVals.join(', ')},
            ${sqlEsc(rawPhone)},
            ${sqlEsc(rawEmail)},
            ${sqlEscNullable(child1SchoolType)},
            ${sqlEscNullable(child1Grade)},
            ${sqlNumNullable(child1Tuition)},
            ${sqlEscNullable(child2SchoolType)},
            ${sqlEscNullable(child2Grade)},
            ${sqlNumNullable(child2Tuition)},
            ${sqlEscNullable(child3SchoolType)},
            ${sqlEscNullable(child3Grade)},
            ${sqlNumNullable(child3Tuition)},
            ${sqlEsc(impPType)},
            ${sqlEsc(impContractType)},
            ${sqlEsc(impWageType)},
            ${sqlEsc(impContractStart)},
            ${sqlEsc(impContractEnd)}
          )
          ON DUPLICATE KEY UPDATE
            seq_no = VALUES(seq_no),
            sml_seq = VALUES(sml_seq),
            hname = VALUES(hname),
            sml_size = VALUES(sml_size),
            bank_account = VALUES(bank_account),
            fullname = VALUES(fullname),
            birth_date = VALUES(birth_date),
            transfer_date = VALUES(transfer_date),
            current_position = VALUES(current_position),
            current_level = VALUES(current_level),
            work_group = VALUES(work_group),
            position_no = VALUES(position_no),
            position_history = CASE WHEN VALUES(position_history) <> '' THEN VALUES(position_history) ELSE position_history END,
            edu_degree = VALUES(edu_degree),
            edu_major = VALUES(edu_major),
            salary = VALUES(salary),
            allowance = VALUES(allowance),
            position_allowance = VALUES(position_allowance),
            pts_allowance = VALUES(pts_allowance),
            psr_allowance = VALUES(psr_allowance),
            house_rent = VALUES(house_rent),
            child_tuition = VALUES(child_tuition),
            gpf_member = VALUES(gpf_member),
            gpf_amount = VALUES(gpf_amount),
            ch11_allowance = VALUES(ch11_allowance),
            total_income = VALUES(total_income),
            coop_member = VALUES(coop_member),
            first_appoint_date = VALUES(first_appoint_date),
            first_position = VALUES(first_position),
            first_level = VALUES(first_level),
            transfer_type = VALUES(transfer_type),
            ${changeUpds.join(', ')},
            phone = VALUES(phone),
            email = VALUES(email),
            child1_school_type = VALUES(child1_school_type),
            child1_grade = VALUES(child1_grade),
            child1_tuition = VALUES(child1_tuition),
            child2_school_type = VALUES(child2_school_type),
            child2_grade = VALUES(child2_grade),
            child2_tuition = VALUES(child2_tuition),
            child3_school_type = VALUES(child3_school_type),
            child3_grade = VALUES(child3_grade),
            child3_tuition = VALUES(child3_tuition),
            personnel_type = VALUES(personnel_type),
            contract_type = VALUES(contract_type),
            wage_pay_type = VALUES(wage_pay_type),
            contract_start_date = VALUES(contract_start_date),
            contract_end_date = VALUES(contract_end_date);
        `);

        await syncTempMaintenanceTable(db, {
          cid,
          sml_seq: smlSeq,
          hname: String(rec.hname || '').trim(),
          sml_size: String(rec.sml_size || '').trim().toUpperCase(),
          personnel_type: impPType,
          contract_type: impContractType,
          wage_pay_type: impWageType,
          contract_start_date: impContractStart,
          contract_end_date: impContractEnd,
          fullname: normFullname,
          birth_date: stdBirthDate,
          phone: rawPhone,
          email: rawEmail,
          bank_account: String(rec.bank_account || '').trim(),
          current_position: String(rec.current_position || '').trim(),
          current_level: String(rec.current_level || '').trim(),
          work_group: String(rec.work_group || '').trim(),
          position_no: normPositionNo,
          edu_degree: String(rec.edu_degree || '').trim(),
          edu_major: String(rec.edu_major || '').trim(),
          salary,
          allowance,
          ch11_allowance: ch11Allowance,
          total_income: totalIncome,
          employment_status: ''
        });

        importedCount++;

        const normP = normPhone(rawPhone);
        const didSync = await syncData70ToLegacyTables(db, {
          ...rec,
          cid,
          fullname: normFullname,
          position_no: normPositionNo
        }, normP);
        if (didSync) syncedMainCount++;
      }

      // บันทึก Audit Log สำหรับการนำเข้าไฟล์ Excel/CSV (หากแบ่งส่งหลาย chunk ให้สรุปบันทึกครั้งเดียวที่ chunk สุดท้าย)
      const totalChunks = Number(body.total_chunks || 1);
      const chunkIndex = Number(body.chunk_index || 1);
      const shouldLogImport = totalChunks <= 1 || chunkIndex >= totalChunks;
      if (shouldLogImport) {
        const importFileName = normalizeSpaces(body.file_name || '') || 'ไฟล์ Excel/CSV (data70)';
        const loggedImported = Number(body.total_imported_so_far || 0) + importedCount;
        const loggedSynced = Number(body.total_synced_so_far || 0) + syncedMainCount;
        const loggedSkipped = Number(body.total_skipped_so_far || 0) + skippedDuplicates.length;
        const loggedTempCid = Number(body.total_temp_cid_so_far || 0) + tempCidAdminCount;
        await writeAuditLog(db, {
          actorCid: auth.adminCid,
          actorName: auth.status?.fullname || '',
          actorRole: auth.status?.role || 'admin',
          actionType: 'IMPORT_EXCEL',
          targetCid: 'BATCH',
          targetName: `นำเข้า ${loggedImported} รายการ (${importFileName})`,
          changedFields: `ไฟล์: ${importFileName} | นำเข้า/อัปเดตสำเร็จ: ${loggedImported} คน | ซิงก์ลง tbmain/tbdetail: ${loggedSynced} คน` +
            (loggedTempCid > 0 ? ` | 🔓 ข้อยกเว้นแอดมิน (เลข 13 หลักชั่วคราว/ผิด Checksum): ${loggedTempCid} คน` : '') +
            (loggedSkipped > 0 ? ` | ข้ามรายการซ้ำ: ${loggedSkipped} คน` : ''),
          ipAddress: clientIp
        });
      }

      db.close();
      return new Response(JSON.stringify({
        success: true,
        imported_count: importedCount,
        synced_main_count: syncedMainCount,
        temp_cid_imported_count: tempCidAdminCount,
        skipped_duplicates: skippedDuplicates,
        message: `นำเข้าข้อมูลบุคลากร (data70) สำเร็จ ${importedCount} รายการ และซิงก์ข้อมูลลงตารางใบแจ้งเงินเดือน (tbmain / person / tbdetail) ${syncedMainCount} รายการ` +
          (tempCidAdminCount > 0 ? `\n🔓 ข้อยกเว้นแอดมิน (เลข 13 หลักชั่วคราว/ผิด Checksum): ${tempCidAdminCount} รายการ` : '') +
          (skippedDuplicates.length > 0 ? `\n⚠️ ข้ามรายการที่ชื่อ-สกุลหรือเลขตำแหน่งซ้ำ ${skippedDuplicates.length} รายการ` : '')
      }), { headers: corsHeaders });
    }

    // Admin Action (#089): อัปเดตเฉพาะคอลัมน์ "ประเภทการถ่ายโอน (transfer_type)" แบบกลุ่ม จับคู่เลข 13 หลัก (สำรองด้วยชื่อ-สกุล) — จำกัด <= 40 รายการ/รอบ
    if (action === 'bulk_update_transfer_type') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const items = Array.isArray(body.items) ? body.items : [];
      if (items.length === 0) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'ไม่พบรายการข้อมูลสำหรับอัปเดตประเภทการถ่ายโอน' }), { status: 400, headers: corsHeaders });
      }
      if (items.length > 40) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'กรุณาแบ่งส่งข้อมูลไม่เกิน 40 รายการต่อรอบเพื่อป้องกัน Timeout' }), { status: 400, headers: corsHeaders });
      }

      const dryRun = Boolean(body.dry_run);
      const defaultTt = sanitizeData70TransferType(body.default_transfer_type || '');

      const stripThaiNameKey = (rawName) => {
        let s = normalizeSpaces(rawName || '');
        if (!s) return '';
        s = s
          .replace(/^ว่าที่\s*(?:ร้อยตรีหญิง|ร้อยตรี|ร\.?ต\.?หญิง|ร\.?ต\.?|รต\.?หญิง|รต\.?)\s*/i, '')
          .replace(/^(?:นางสาว|น\.ส\.|นาง|นาย|ดร\.|ทพ\.|ทพญ\.|ภก\.|ภญ\.|นพ\.|พญ\.)\s*/i, '')
          .replace(/\s+/g, '');
        return s;
      };

      const cleanedCids = Array.from(new Set(
        items.map((it) => String(it?.cid || '').replace(/[^0-9]/g, '').trim()).filter((c) => c.length === 13)
      ));

      const dbByCid = new Map();
      if (cleanedCids.length > 0) {
        const cidInSql = cleanedCids.map((c) => sqlEsc(c)).join(',');
        const qByCid = await db.query(`
          SELECT cid, fullname, hname, sml_seq, current_position, personnel_type, transfer_type
          FROM personnel_data70
          WHERE REPLACE(TRIM(cid), '-', '') IN (${cidInSql});
        `);
        for (const row of (qByCid.rows || [])) {
          const k = String(row.cid || '').replace(/[^0-9]/g, '').trim();
          if (k) dbByCid.set(k, row);
        }
      }

      // เตรียม Fallback จับคู่ด้วยชื่อ-สกุลเฉพาะกรณีมีรายการที่เลข 13 หลักไม่พบใน DB
      const needNameFallback = items.some((it) => {
        const c = String(it?.cid || '').replace(/[^0-9]/g, '').trim();
        const nm = normalizeSpaces(it?.fullname || '');
        return nm && (!c || !dbByCid.has(c));
      });
      const dbByExactName = new Map();
      const dbByCoreName = new Map();
      if (needNameFallback) {
        const qAllNames = await db.query(`
          SELECT cid, fullname, hname, sml_seq, current_position, personnel_type, transfer_type
          FROM personnel_data70
          WHERE UPPER(TRIM(cid)) NOT LIKE 'VAC%';
        `);
        for (const row of (qAllNames.rows || [])) {
          const normNm = normalizeSpaces(row.fullname || '').replace(/\s+/g, '');
          if (normNm) {
            if (!dbByExactName.has(normNm)) dbByExactName.set(normNm, []);
            dbByExactName.get(normNm).push(row);
          }
          const coreNm = stripThaiNameKey(row.fullname || '');
          if (coreNm) {
            if (!dbByCoreName.has(coreNm)) dbByCoreName.set(coreNm, []);
            dbByCoreName.get(coreNm).push(row);
          }
        }
      }

      const matchedList = [];
      const skippedType34List = [];
      const notFoundList = [];
      const invalidList = [];
      let matchedByCidCount = 0;
      let matchedByNameCount = 0;
      let updatedCount = 0;

      for (const it of items) {
        const inputCid = String(it?.cid || '').replace(/[^0-9]/g, '').trim();
        const inputName = normalizeSpaces(it?.fullname || '');
        const targetTt = sanitizeData70TransferType(it?.transfer_type || defaultTt);

        if (!targetTt) {
          invalidList.push({ cid: inputCid, fullname: inputName, raw_transfer_type: String(it?.transfer_type || ''), reason: 'ประเภทการถ่ายโอนไม่ถูกต้องตามมาตรฐาน 3 ตัวเลือก' });
          continue;
        }

        let targetRow = null;
        let matchedBy = '';
        if (inputCid.length === 13 && dbByCid.has(inputCid)) {
          targetRow = dbByCid.get(inputCid);
          matchedBy = 'cid';
        } else if (inputName) {
          const exactKey = inputName.replace(/\s+/g, '');
          const exactHits = dbByExactName.get(exactKey) || [];
          if (exactHits.length === 1) {
            targetRow = exactHits[0];
            matchedBy = 'fullname';
          } else {
            const coreKey = stripThaiNameKey(inputName);
            const coreHits = coreKey ? (dbByCoreName.get(coreKey) || []) : [];
            if (coreHits.length === 1) {
              targetRow = coreHits[0];
              matchedBy = 'fullname';
            }
          }
        }

        if (!targetRow) {
          notFoundList.push({ cid: inputCid || String(it?.cid || '').trim(), fullname: inputName, transfer_type: targetTt });
          continue;
        }

        const pType = normalizePersonnelType(targetRow.personnel_type, targetRow.current_position);
        if (isTempMaintenanceType(pType)) {
          skippedType34List.push({
            input_cid: inputCid,
            db_cid: targetRow.cid,
            fullname: normalizeSpaces(targetRow.fullname || inputName),
            hname: normalizeSpaces(targetRow.hname || ''),
            personnel_type: pType,
            matched_by: matchedBy,
            reason: 'ข้าม (พ.ก.ส./ลูกจ้างชั่วคราว ไม่รองรับประเภทการถ่ายโอนตามกฎข้อ 37)'
          });
          continue;
        }

        if (!dryRun) {
          await db.query(`
            UPDATE personnel_data70
            SET transfer_type = ${sqlEsc(targetTt)}
            WHERE cid = ${sqlEsc(targetRow.cid)};
          `);
          updatedCount++;
        }
        if (matchedBy === 'cid') matchedByCidCount++;
        else matchedByNameCount++;

        matchedList.push({
          input_cid: inputCid,
          db_cid: targetRow.cid,
          fullname: normalizeSpaces(targetRow.fullname || inputName),
          hname: normalizeSpaces(targetRow.hname || ''),
          sml_seq: Number(targetRow.sml_seq || 0),
          personnel_type: pType,
          old_transfer_type: normalizeSpaces(targetRow.transfer_type || ''),
          new_transfer_type: targetTt,
          matched_by: matchedBy
        });
      }

      if (!dryRun && (Number(body.total_chunks || 1) <= 1 || Number(body.chunk_index || 1) >= Number(body.total_chunks || 1))) {
        const srcLabel = normalizeSpaces(body.file_name || '') || 'Bulk Transfer-Type Updater';
        const totalUpdatedLog = Number(body.total_updated_so_far || 0) + updatedCount;
        const totalNotFoundLog = Number(body.total_not_found_so_far || 0) + notFoundList.length;
        await writeAuditLog(db, {
          actorCid: auth.adminCid,
          actorName: auth.status?.fullname || '',
          actorRole: auth.status?.role || 'admin',
          actionType: 'BULK_UPDATE_TRANSFER_TYPE',
          targetCid: 'BATCH_TRANSFER_TYPE',
          targetName: `อัปเดตประเภทการถ่ายโอน ${totalUpdatedLog} ราย (${srcLabel})`,
          changedFields: `แหล่งข้อมูล: ${srcLabel} | อัปเดต transfer_type สำเร็จ: ${totalUpdatedLog} ราย | ไม่พบในฐานข้อมูล: ${totalNotFoundLog} ราย | ข้ามประเภท 3/4: ${skippedType34List.length} ราย`,
          ipAddress: clientIp
        });
      }

      db.close();
      return new Response(JSON.stringify({
        success: true,
        dry_run: dryRun,
        total_input: items.length,
        matched_count: matchedList.length,
        updated_count: dryRun ? matchedList.length : updatedCount,
        matched_by_cid_count: matchedByCidCount,
        matched_by_name_count: matchedByNameCount,
        skipped_type34_count: skippedType34List.length,
        not_found_count: notFoundList.length,
        invalid_count: invalidList.length,
        matched_list: matchedList,
        skipped_type34_list: skippedType34List,
        not_found_list: notFoundList,
        invalid_list: invalidList
      }), { headers: corsHeaders });
    }

    // Admin Action (#094): นำเข้า/อัปเดตระดับจากคำสั่งเลื่อนระดับ (จับคู่เลขที่ตำแหน่ง / ชื่อ-สกุล) พร้อมซิงค์ manpower_framework & ประวัติการเลื่อนระดับ & tbmain
    if (action === 'bulk_update_promotion_order') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureManpowerFrameworkTable(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const items = Array.isArray(body.items) ? body.items : [];
      if (items.length === 0) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'ไม่พบรายการบุคลากรสำหรับอัปเดตคำสั่งเลื่อนระดับ' }), { status: 400, headers: corsHeaders });
      }
      if (items.length > 40) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'กรุณาแบ่งส่งข้อมูลไม่เกิน 40 รายการต่อรอบเพื่อป้องกัน Timeout' }), { status: 400, headers: corsHeaders });
      }

      const dryRun = Boolean(body.dry_run);
      const orderNo = normalizeSpaces(body.order_no || '2614/2569');
      const orderDate = formatThaiDateISO(body.order_date || '2569-11-26') || '2569-11-26';
      const defaultPos = normalizeSpaces(body.default_position || 'พยาบาลวิชาชีพ');
      const defaultLevel = normalizeSpaces(body.default_level || 'ชำนาญการพิเศษ');

      const stripTitleAndSpaces = (rawName) => {
        let s = normalizeSpaces(rawName || '');
        if (!s) return '';
        s = s
          .replace(/^ว่าที่\s*(?:ร้อยตรีหญิง|ร้อยตรี|ร\.?ต\.?หญิง|ร\.?ต\.?|รต\.?หญิง|รต\.?)\s*/i, '')
          .replace(/^(?:นางสาว|น\.ส\.|นาง|นาย|ดร\.|ทพ\.|ทพญ\.|ภก\.|ภญ\.|นพ\.|พญ\.)\s*/i, '')
          .replace(/\s+/g, '');
        return s;
      };
      const extractSurname = (rawName) => {
        const s = normalizeSpaces(rawName || '');
        const parts = s.split(' ').filter(Boolean);
        return parts.length >= 2 ? parts[parts.length - 1] : '';
      };
      const calcBigramSim = (a, b) => {
        const s1 = String(a || '');
        const s2 = String(b || '');
        if (!s1 || !s2) return 0;
        if (s1 === s2) return 1;
        if (s1.length < 2 || s2.length < 2) return s1 === s2 ? 1 : 0;
        const m1 = new Map();
        for (let i = 0; i < s1.length - 1; i++) {
          const bg = s1.slice(i, i + 2);
          m1.set(bg, (m1.get(bg) || 0) + 1);
        }
        let inter = 0;
        for (let i = 0; i < s2.length - 1; i++) {
          const bg = s2.slice(i, i + 2);
          const cnt = m1.get(bg) || 0;
          if (cnt > 0) { inter++; m1.set(bg, cnt - 1); }
        }
        return (2 * inter) / ((s1.length - 1) + (s2.length - 1));
      };
      const isSimilarThaiPersonName = (nameA, nameB) => {
        const ca = stripTitleAndSpaces(nameA);
        const cb = stripTitleAndSpaces(nameB);
        if (!ca || !cb) return false;
        if (ca === cb) return true;
        const sa = extractSurname(nameA);
        const sb = extractSurname(nameB);
        if (sa && sb && sa === sb) {
          const fa = ca.slice(0, Math.max(1, ca.length - sa.length));
          const fb = cb.slice(0, Math.max(1, cb.length - sb.length));
          if (calcBigramSim(fa, fb) >= 0.45) return true;
        }
        return calcBigramSim(ca, cb) >= 0.62;
      };

      // โหมดกู้คืนเฉพาะรายการที่จับคู่ผิดพลาดโดย Super Admin (Rollback safety)
      if (Array.isArray(body.revert_rows) && body.revert_rows.length > 0 && auth.status?.isSuperAdmin) {
        const reverted = [];
        for (const rv of body.revert_rows) {
          const rCid = cleanCid13(rv.cid || '');
          if (rCid.length !== 13) continue;
          const qCur = await db.query(`SELECT cid, salary, total_income, position_no, current_position, current_level, position_history FROM personnel_data70 WHERE cid = ${sqlEsc(rCid)} LIMIT 1;`);
          const cur = qCur.rows && qCur.rows[0];
          if (!cur) continue;
          const oldSal = Number(rv.old_salary || 0);
          const curSal = Number(cur.salary || 0);
          const curTot = Number(cur.total_income || 0);
          const fixedTot = oldSal > 0 && curSal !== oldSal ? Math.max(0, curTot - (curSal - oldSal)) : curTot;
          const oldLvl = rv.old_level !== undefined ? normalizeSpaces(rv.old_level || '') : normalizeSpaces(cur.current_level || '');
          const oldPos = rv.old_position !== undefined ? normalizeSpaces(rv.old_position || 'พยาบาลวิชาชีพ') : normalizeSpaces(cur.current_position || 'พยาบาลวิชาชีพ');
          const restorePosNo = rv.restore_position_no ? formatPositionNumber(rv.restore_position_no) : '';
          const rawParts = String(cur.position_history || '')
            .split('|')
            .map((p) => p.trim())
            .filter(Boolean);
          const cleanParts = [];
          let keptOrderOnce = false;
          for (const p of rawParts) {
            if (/^เงินเดือน\s+[\d,]+\s*บ\.?$/.test(p)) continue;
            if (/^เปลี่ยนเลขตำแหน่ง\s+/.test(p)) continue;
            if (p.includes(`ที่ ${orderNo}`)) {
              if (rv.keep_order_once && !keptOrderOnce) {
                keptOrderOnce = true;
                cleanParts.push(p);
              }
              continue;
            }
            cleanParts.push(p);
          }
          const cleanHist = cleanParts.join(' | ');
          const sets = [
            `current_level = ${sqlEsc(oldLvl)}`,
            `position_history = ${sqlEsc(cleanHist)}`
          ];
          if (restorePosNo) {
            sets.push(`position_no = ${sqlEsc(restorePosNo)}`);
          }
          if (oldSal > 0) {
            sets.push(`salary = ${sqlNum(oldSal)}`, `total_income = ${sqlNum(fixedTot)}`);
          }
          const hSlot = Number(rv.clear_history_slot || 0);
          if (hSlot >= 1 && hSlot <= 14) {
            sets.push(`change_date_${hSlot} = ''`, `change_pos_${hSlot} = 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง'`, `change_level_${hSlot} = 'ยังไม่ได้ปรับระดับ'`);
          }
          await db.query(`UPDATE personnel_data70 SET ${sets.join(', ')} WHERE cid = ${sqlEsc(rCid)};`);
          if (restorePosNo) {
            await db.query(`UPDATE manpower_framework SET framework_level = ${sqlEsc(oldLvl)}, new_position_no = ${sqlEsc(restorePosNo)} WHERE TRIM(assigned_cid) COLLATE utf8_general_ci = ${sqlEsc(rCid)} COLLATE utf8_general_ci;`);
          } else {
            await db.query(`UPDATE manpower_framework SET framework_level = ${sqlEsc(oldLvl)} WHERE TRIM(assigned_cid) COLLATE utf8_general_ci = ${sqlEsc(rCid)} COLLATE utf8_general_ci;`);
          }
          try {
            await db.query(`UPDATE tbmain SET nposit = ${sqlEsc(`${oldPos}${oldLvl}`)} WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(rCid)} COLLATE utf8_general_ci;`);
          } catch (_) {}
          reverted.push({ cid: rCid, restored_level: oldLvl, restored_salary: oldSal || curSal, restored_pos_no: restorePosNo || cur.position_no });
        }
        db.close();
        return new Response(JSON.stringify({ success: true, reverted_count: reverted.length, reverted }), { headers: corsHeaders });
      }

      // Phase 1: ดึงเฉพาะคอลัมน์น้ำหนักเบา (7 คอลัมน์) เพื่อลด CPU Decoding บน Cloudflare Worker (ป้องกัน HTTP 503 / Error 1102)
      const qAllActive = await db.query(`
        SELECT cid, sml_seq, hname, fullname, position_no, personnel_type,
               COALESCE(employment_status, '') AS employment_status
        FROM personnel_data70
        WHERE UPPER(TRIM(cid)) NOT LIKE 'VAC%';
      `);

      const allActiveList = [];
      const byPosKey = new Map();
      const byCoreName = new Map();
      const activePosKeyToCid = new Map();

      for (const r of (qAllActive.rows || [])) {
        const c13 = cleanCid13(r.cid || '');
        if (c13.length !== 13 || isVacantPersonnelRow(r)) continue;
        allActiveList.push(r);
        const pk = normalizePositionNoKey(r.position_no || '');
        if (pk) {
          if (!byPosKey.has(pk)) byPosKey.set(pk, []);
          byPosKey.get(pk).push(r);
          activePosKeyToCid.set(pk, r.cid);
        }
        const cn = stripTitleAndSpaces(r.fullname || '');
        if (cn) {
          if (!byCoreName.has(cn)) byCoreName.set(cn, []);
          byCoreName.get(cn).push(r);
        }
      }

      const matchedList = [];
      const notFoundList = [];
      const warnings = [];
      let matchedByPosNoCount = 0;
      let matchedByNameCount = 0;
      let updatedCount = 0;
      let salaryUpgradedCount = 0;
      let posNoChangedCount = 0;
      let downgradePreventedCount = 0;

      // จับคู่รายการทั้งหมดกับดัชนีน้ำหนักเบาก่อน
      const resolvedPairs = [];
      const matchedCidSet = new Set();
      for (const it of items) {
        const inputName = normalizeSpaces(it?.fullname || '');
        const inputHname = normalizeSpaces(it?.hname || '');
        const rawOldPos = normalizeSpaces(it?.old_position_no || '');
        const rawNewPos = normalizeSpaces(it?.new_position_no || it?.position_no || rawOldPos);
        const fmtOldPos = rawOldPos ? formatPositionNumber(rawOldPos) : '';
        const fmtNewPos = rawNewPos ? formatPositionNumber(rawNewPos) : '';
        const oldPk = normalizePositionNoKey(fmtOldPos);
        const newPk = normalizePositionNoKey(fmtNewPos);
        const targetPos = normalizeSpaces(it?.target_position || defaultPos) || 'พยาบาลวิชาชีพ';
        const targetLevel = normalizeSpaces(it?.target_level || defaultLevel) || 'ชำนาญการพิเศษ';
        const effectiveDate = formatThaiDateISO(it?.effective_date || '') || orderDate;
        const orderSalary = Number(String(it?.new_salary || 0).replace(/,/g, '')) || 0;

        let lightRow = null;
        let matchedBy = '';

        // 1) จับคู่ด้วยชื่อ-สกุลตรงกันก่อนเสมอ (Name-First Matching ป้องกันเลขตำแหน่งเก่าที่ย้ายไปเป็นของคนอื่นแล้ว!)
        if (inputName) {
          const cn = stripTitleAndSpaces(inputName);
          const hits = cn ? (byCoreName.get(cn) || []) : [];
          if (hits.length === 1) {
            lightRow = hits[0];
            matchedBy = 'fullname';
          } else if (hits.length > 1) {
            const posHit = hits.find((h) => {
              const hpk = normalizePositionNoKey(h.position_no || '');
              return (newPk && hpk === newPk) || (oldPk && hpk === oldPk);
            });
            const hospHint = inputHname.replace(/^รพ\.สต\.(?:บ้าน)?/, '').split(' ')[0];
            const hHit = hospHint ? hits.find((h) => String(h.hname || '').includes(hospHint)) : null;
            lightRow = posHit || hHit || hits[0];
            matchedBy = 'fullname';
          }
        }
        // 2) จับคู่ด้วยเลขที่ตำแหน่งเดิม/ใหม่ (ต้องผ่านการยืนยันความคล้ายคลึงชื่อ-สกุล ห้ามจับคู่ข้ามบุคคลเด็ดขาด!)
        if (!lightRow && newPk && byPosKey.has(newPk)) {
          const hit = byPosKey.get(newPk).find((h) => !inputName || isSimilarThaiPersonName(inputName, h.fullname));
          if (hit) { lightRow = hit; matchedBy = 'new_position_no'; }
        }
        if (!lightRow && oldPk && byPosKey.has(oldPk)) {
          const hit = byPosKey.get(oldPk).find((h) => !inputName || isSimilarThaiPersonName(inputName, h.fullname));
          if (hit) { lightRow = hit; matchedBy = 'old_position_no'; }
        }
        // 3) สำรอง: จับคู่ชื่อ-สกุลคล้ายกัน (สะกดเพี้ยน 1–2 ตัวอักษร เช่น ธนิดา/ธนิถา, สุมนา/สมุนา, คำภู่/คำกู่)
        if (!lightRow && inputName) {
          const simHits = allActiveList.filter((h) => isSimilarThaiPersonName(inputName, h.fullname));
          if (simHits.length === 1) {
            lightRow = simHits[0];
            matchedBy = 'fullname_fuzzy';
          } else if (simHits.length > 1 && inputHname) {
            const hospHint = inputHname.replace(/^รพ\.สต\.(?:บ้าน)?/, '').split(' ')[0];
            const hHit = hospHint ? simHits.find((h) => String(h.hname || '').includes(hospHint)) : null;
            if (hHit) { lightRow = hHit; matchedBy = 'fullname_fuzzy'; }
          }
        }

        if (!lightRow) {
          notFoundList.push({
            fullname: inputName,
            hname: inputHname,
            old_position_no: fmtOldPos,
            new_position_no: fmtNewPos,
            effective_date: effectiveDate,
            new_salary: orderSalary
          });
          continue;
        }
        matchedCidSet.add(lightRow.cid);
        resolvedPairs.push({
          cid: lightRow.cid,
          matchedBy,
          inputName,
          inputHname,
          fmtOldPos,
          fmtNewPos,
          oldPk,
          newPk,
          targetPos,
          targetLevel,
          effectiveDate,
          orderSalary
        });
      }

      // Phase 2: ดึงข้อมูลเต็ม (รวมคอลัมน์ประวัติ change_date_1..14) เฉพาะ CID ที่จับคู่สำเร็จเท่านั้น
      const fullRowByCid = new Map();
      if (matchedCidSet.size > 0) {
        const chgSelectCols = [];
        for (let i = 1; i <= 14; i++) {
          chgSelectCols.push(`change_date_${i}`, `change_pos_${i}`, `change_level_${i}`);
        }
        const cidInSql = Array.from(matchedCidSet).map((c) => sqlEsc(c)).join(', ');
        const qFull = await db.query(`
          SELECT cid, sml_seq, hname, fullname, current_position, current_level, work_group,
                 position_no, position_history, salary, total_income,
                 ${chgSelectCols.join(', ')}
          FROM personnel_data70
          WHERE cid IN (${cidInSql});
        `);
        for (const r of (qFull.rows || [])) {
          fullRowByCid.set(r.cid, r);
        }
      }

      for (const pair of resolvedPairs) {
        const targetRow = fullRowByCid.get(pair.cid);
        if (!targetRow) continue;
        const {
          matchedBy, inputName, fmtNewPos, oldPk, newPk,
          targetPos, targetLevel, effectiveDate, orderSalary
        } = pair;

        const prevPosNo = formatPositionNumber(targetRow.position_no || '');
        const prevPosKey = normalizePositionNoKey(prevPosNo);
        const prevLevel = normalizeSpaces(targetRow.current_level || '');
        const prevPos = normalizeSpaces(targetRow.current_position || '');
        const finalTargetPos = (prevPos.startsWith('ผอ.รพ.สต.') || prevPos.includes('ผู้อำนวยการ')) ? prevPos : targetPos;
        const oldSalary = Number(targetRow.salary || 0);
        const oldTotalIncome = Number(targetRow.total_income || 0);

        // Non-Downgrade Level Rule (#046): ห้ามลดระดับปัจจุบันที่สูงกว่า (เช่น ชำนาญการพิเศษ -> ชำนาญการ)
        const lvlCmp = comparePositionLevels(prevLevel, targetLevel);
        const levelDowngradePrevented = (lvlCmp.result === 'web_higher');
        const finalLevel = levelDowngradePrevented ? prevLevel : targetLevel;
        if (levelDowngradePrevented) {
          downgradePreventedCount++;
          warnings.push(`${targetRow.fullname}: คงระดับเดิม "${prevLevel}" (สูงกว่าระดับ "${targetLevel}" ในคำสั่ง — Non-Downgrade Rule)`);
        }

        // เปลี่ยนเลขตำแหน่งเฉพาะกรณีในคำสั่งระบุการเปลี่ยนเลขตำแหน่งจริง (oldPk != newPk) หรือในระบบยังไม่มีเลขตำแหน่ง
        // ห้ามเขียนทับเลขตำแหน่งใหม่กว่าในฐานข้อมูล (เช่น เลขตำแหน่งกรอบ 2570 ของ ผอ.รพ.สต.) กลับเป็นเลขเก่าในคำสั่ง!
        const orderChangedPosNo = Boolean(oldPk && newPk && oldPk !== newPk);
        let finalPosNo = prevPosNo;
        let didPosNoChange = false;
        if (orderChangedPosNo && fmtNewPos && newPk !== prevPosKey) {
          const existingOwnerCid = activePosKeyToCid.get(newPk);
          if (existingOwnerCid && existingOwnerCid !== targetRow.cid) {
            warnings.push(`${targetRow.fullname}: เลขตำแหน่งใหม่ ${fmtNewPos} ซ้ำกับผู้ครองอื่น (${existingOwnerCid}) — คงเลขเดิม ${prevPosNo}`);
          } else {
            finalPosNo = fmtNewPos;
            didPosNoChange = true;
          }
        } else if (!prevPosNo && fmtNewPos) {
          finalPosNo = fmtNewPos;
          didPosNoChange = true;
        }

        // Non-Downgrade Salary: อัปเดตเงินเดือนเฉพาะเมื่อสูงกว่าเงินเดือนเดิมในระบบ
        const shouldUpgradeSalary = orderSalary > oldSalary;
        const nextSalary = shouldUpgradeSalary ? orderSalary : oldSalary;
        const nextTotalIncome = shouldUpgradeSalary ? (oldTotalIncome + (orderSalary - oldSalary)) : oldTotalIncome;

        // หาช่องประวัติการเปลี่ยนตำแหน่ง/ระดับครั้งที่ 1..14 ที่ว่าง (ป้องกันซ้ำหากบันทึกไว้แล้ว)
        let histAlreadyExists = false;
        let histSlotIdx = 0;
        for (let i = 1; i <= 14; i++) {
          const cd = formatThaiDateISO(targetRow[`change_date_${i}`] || '');
          const cp = normalizeSpaces(targetRow[`change_pos_${i}`] || '');
          const cl = normalizeSpaces(targetRow[`change_level_${i}`] || '');
          if (cd === effectiveDate && cl === targetLevel && (cp === targetPos || cp.includes(targetPos))) {
            histAlreadyExists = true;
            break;
          }
          if (!histSlotIdx && (!cd || !cp || cp === 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง')) {
            histSlotIdx = i;
          }
        }

        const prevHistText = String(targetRow.position_history || '').trim();
        const histTag = `ที่ ${orderNo}`;
        const histEntry = `[${orderDate}] เลื่อนระดับตามคำสั่ง อบจ.ศรีสะเกษ ที่ ${orderNo} ลว. ${orderDate} (มีผล ${effectiveDate}): ${finalTargetPos}${targetLevel}` +
          (didPosNoChange ? `, เปลี่ยนเลขตำแหน่ง ${prevPosNo || '-'} → ${finalPosNo}` : '') +
          (shouldUpgradeSalary ? `, เงินเดือน ${orderSalary.toLocaleString('en-US')} บ.` : '');
        const nextHistText = prevHistText.includes(histTag)
          ? prevHistText
          : (prevHistText ? `${prevHistText} | ${histEntry}` : histEntry);

        if (!dryRun) {
          const setClauses = [
            `current_position = ${sqlEsc(finalTargetPos)}`,
            `current_level = ${sqlEsc(finalLevel)}`,
            `position_no = ${sqlEsc(finalPosNo)}`,
            `position_history = ${sqlEsc(nextHistText)}`
          ];
          if (shouldUpgradeSalary) {
            setClauses.push(`salary = ${sqlNum(nextSalary)}`, `total_income = ${sqlNum(nextTotalIncome)}`);
          }
          if (!histAlreadyExists && histSlotIdx >= 1 && histSlotIdx <= 14) {
            setClauses.push(
              `change_date_${histSlotIdx} = ${sqlEsc(effectiveDate)}`,
              `change_pos_${histSlotIdx} = ${sqlEsc(targetPos)}`,
              `change_level_${histSlotIdx} = ${sqlEsc(targetLevel)}`
            );
          }

          await db.query(`UPDATE personnel_data70 SET ${setClauses.join(', ')} WHERE cid = ${sqlEsc(targetRow.cid)};`);

          // หากเลขตำแหน่งใหม่เดิมมีแถว VAC ค้างอยู่ใน รพ.สต. เดียวกัน ให้ลบ VAC นั้นออกเพื่อไม่ให้เลขตำแหน่งซ้ำ
          if (didPosNoChange && finalPosNo) {
            const cleanFinalKey = finalPosNo.replace(/[-\s]/g, '');
            try {
              await db.query(`
                DELETE FROM personnel_data70
                WHERE sml_seq = ${Number(targetRow.sml_seq || 0)}
                  AND UPPER(TRIM(cid)) LIKE 'VAC%'
                  AND REPLACE(TRIM(COALESCE(position_no, '')), '-', '') = ${sqlEsc(cleanFinalKey)};
              `);
            } catch (_) {}
          }

          // ซิงค์ไปยัง manpower_framework ทันทีเพื่อให้ Org Chart และไฟล์ Word แสดงระดับและเลขตำแหน่งตรงกัน 100%
          await db.query(`
            UPDATE manpower_framework
            SET framework_position = ${sqlEsc(finalTargetPos)},
                framework_level = ${sqlEsc(finalLevel)},
                new_position_no = ${sqlEsc(finalPosNo)},
                old_position_no = CASE WHEN TRIM(COALESCE(old_position_no, '')) = '' THEN ${sqlEsc(prevPosNo || finalPosNo)} ELSE old_position_no END
            WHERE TRIM(assigned_cid) COLLATE utf8_general_ci = ${sqlEsc(targetRow.cid)} COLLATE utf8_general_ci;
          `);
          if (didPosNoChange && finalPosNo) {
            try {
              await db.query(`
                DELETE FROM manpower_framework
                WHERE sml_seq = ${Number(targetRow.sml_seq || 0)}
                  AND TRIM(COALESCE(assigned_cid, '')) = ''
                  AND REPLACE(TRIM(COALESCE(new_position_no, '')), '-', '') = ${sqlEsc(finalPosNo.replace(/[-\s]/g, ''))};
              `);
            } catch (_) {}
          }

          // ซิงค์ตำแหน่งเต็มลง tbmain และ person (non-fatal)
          try {
            const fullPosPromo = `${finalTargetPos}${finalLevel}`;
            await db.query(`
              UPDATE tbmain
              SET nposit = ${sqlEsc(fullPosPromo)}, dayup = NOW()
              WHERE REPLACE(TRIM(idno), '-', '') COLLATE utf8_general_ci = ${sqlEsc(targetRow.cid)} COLLATE utf8_general_ci;
            `);
            await db.query(`
              UPDATE person
              SET nposit = ${sqlEsc(fullPosPromo)}
              WHERE REPLACE(TRIM(idno), '-', '') COLLATE utf8_general_ci = ${sqlEsc(targetRow.cid)} COLLATE utf8_general_ci;
            `);
          } catch (_) {}

          // บันทึกประวัติคำสั่งเลื่อนระดับลงตาราง personnel_orders อัตโนมัติ (#097)
          try {
            const hospInfoPromo = resolveLegacyHospitalInfo({ hname: targetRow.hname || '' });
            await upsertPersonnelOrderRecord(db, {
              cid: targetRow.cid,
              fullname: targetRow.fullname,
              order_type: 'เลื่อนระดับ',
              order_no: orderNo,
              order_date: orderDate,
              effective_date: effectiveDate,
              old_hospname: normalizeSpaces(targetRow.hname || ''),
              old_hoscode: hospInfoPromo.hoscode,
              old_workgroup: normalizeSpaces(targetRow.work_group || ''),
              old_position: prevPos,
              old_level: prevLevel,
              old_position_no: prevPosNo,
              new_hospname: normalizeSpaces(targetRow.hname || ''),
              new_hoscode: hospInfoPromo.hoscode,
              new_workgroup: normalizeSpaces(targetRow.work_group || ''),
              new_position: finalTargetPos,
              new_level: targetLevel,
              new_position_no: finalPosNo,
              salary: nextSalary,
              remark: levelDowngradePrevented ? `คงระดับเดิม ${prevLevel} (Non-Downgrade)` : `เลื่อนระดับตามคำสั่ง ที่ ${orderNo}`
            });
          } catch (_) {}

          updatedCount++;
        }

        if (matchedBy === 'old_position_no' || matchedBy === 'new_position_no') matchedByPosNoCount++;
        else matchedByNameCount++;
        if (shouldUpgradeSalary) salaryUpgradedCount++;
        if (didPosNoChange) posNoChangedCount++;

        matchedList.push({
          cid: targetRow.cid,
          sml_seq: Number(targetRow.sml_seq || 0),
          hname: normalizeSpaces(targetRow.hname || ''),
          input_fullname: inputName,
          db_fullname: normalizeSpaces(targetRow.fullname || ''),
          matched_by: matchedBy,
          old_position: prevPos,
          new_position: finalTargetPos,
          old_level: prevLevel,
          new_level: finalLevel,
          level_downgrade_prevented: levelDowngradePrevented,
          old_position_no: prevPosNo,
          new_position_no: finalPosNo,
          pos_no_changed: didPosNoChange,
          old_salary: oldSalary,
          new_salary: nextSalary,
          salary_upgraded: shouldUpgradeSalary,
          effective_date: effectiveDate,
          history_slot: histAlreadyExists ? 'exists' : (histSlotIdx || 'full')
        });
      }

      if (!dryRun && (Number(body.total_chunks || 1) <= 1 || Number(body.chunk_index || 1) >= Number(body.total_chunks || 1))) {
        const totalUpdLog = Number(body.total_updated_so_far || 0) + updatedCount;
        const totalNfLog = Number(body.total_not_found_so_far || 0) + notFoundList.length;
        await writeAuditLog(db, {
          actorCid: auth.adminCid,
          actorName: auth.status?.fullname || '',
          actorRole: auth.status?.role || 'admin',
          actionType: 'BULK_UPDATE_PROMOTION_ORDER',
          targetCid: 'BATCH_PROMOTION',
          targetName: `คำสั่งเลื่อนระดับ ที่ ${orderNo} ลว. ${orderDate} (${totalUpdLog} ราย)`,
          changedFields: `คำสั่งที่ ${orderNo} ลว. ${orderDate} | ปรับระดับ ${defaultLevel} สำเร็จ: ${totalUpdLog} ราย | คงระดับสูงกว่า (Non-Downgrade): ${downgradePreventedCount} ราย | เปลี่ยนเลขตำแหน่ง: ${posNoChangedCount} ราย | ปรับเงินเดือนขึ้น: ${salaryUpgradedCount} ราย | ไม่พบในฐานข้อมูล รพ.สต.: ${totalNfLog} ราย`,
          ipAddress: clientIp
        });
      }

      db.close();
      return new Response(JSON.stringify({
        success: true,
        dry_run: dryRun,
        order_no: orderNo,
        order_date: orderDate,
        total_input: items.length,
        matched_count: matchedList.length,
        updated_count: dryRun ? matchedList.length : updatedCount,
        matched_by_posno_count: matchedByPosNoCount,
        matched_by_name_count: matchedByNameCount,
        posno_changed_count: posNoChangedCount,
        salary_upgraded_count: salaryUpgradedCount,
        downgrade_prevented_count: downgradePreventedCount,
        not_found_count: notFoundList.length,
        matched_list: matchedList,
        not_found_list: notFoundList,
        warnings
      }), { headers: corsHeaders });
    }

    // ========================================================================
    // Admin Action (#097): Two-Pass Cross-Table Transfer Engine (ย้ายตำแหน่งเชื่อมโยงครบ 4 ตาราง)
    // 1) personnel_data70  2) manpower_framework  3) tbmain & person  4) personnel_orders
    // ========================================================================
    if (action === 'bulk_transfer_order') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureManpowerFrameworkTable(db);
      await ensureFacilityConfigTable(db);
      await ensurePersonnelOrdersTable(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const items = Array.isArray(body.items) ? body.items : [];
      if (items.length === 0) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'ไม่พบรายการบุคลากรสำหรับนำเข้าคำสั่งย้าย' }), { status: 400, headers: corsHeaders });
      }
      if (items.length > 35) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'กรุณาแบ่งส่งข้อมูลไม่เกิน 35 รายการต่อรอบ' }), { status: 400, headers: corsHeaders });
      }

      const dryRun = Boolean(body.dry_run);
      const orderNo = normalizeSpaces(body.order_no || '2524/2569');
      const orderDate = formatThaiDateISO(body.order_date || '2569-12-29') || '2569-12-29';
      const orderType = normalizeSpaces(body.order_type || 'ย้ายภายในสังกัด') || 'ย้ายภายในสังกัด';
      const defaultEffDate = formatThaiDateISO(body.effective_date || '2570-01-04') || '2570-01-04';

      const stripTitleAndSpaces = (rawName) => {
        let s = normalizeSpaces(rawName || '');
        if (!s) return '';
        s = s
          .replace(/^ว่าที่\s*(?:ร้อยตรีหญิง|ร้อยตรี|ร\.?ต\.?หญิง|ร\.?ต\.?|รต\.?หญิง|รต\.?)\s*/i, '')
          .replace(/^(?:นางสาว|น\.ส\.|นาง|นาย|ดร\.|ทพ\.|ทพญ\.|ภก\.|ภญ\.|นพ\.|พญ\.)\s*/i, '')
          .replace(/\s+/g, '');
        return s;
      };
      const extractSurname = (rawName) => {
        const s = normalizeSpaces(rawName || '');
        const parts = s.split(' ').filter(Boolean);
        return parts.length >= 2 ? parts[parts.length - 1] : '';
      };
      const calcBigramSim = (a, b) => {
        const s1 = String(a || '');
        const s2 = String(b || '');
        if (!s1 || !s2) return 0;
        if (s1 === s2) return 1;
        if (s1.length < 2 || s2.length < 2) return s1 === s2 ? 1 : 0;
        const m1 = new Map();
        for (let i = 0; i < s1.length - 1; i++) {
          const bg = s1.slice(i, i + 2);
          m1.set(bg, (m1.get(bg) || 0) + 1);
        }
        let inter = 0;
        for (let i = 0; i < s2.length - 1; i++) {
          const bg = s2.slice(i, i + 2);
          const cnt = m1.get(bg) || 0;
          if (cnt > 0) { inter++; m1.set(bg, cnt - 1); }
        }
        return (2 * inter) / ((s1.length - 1) + (s2.length - 1));
      };
      const isSimilarName = (a, b) => {
        const ca = stripTitleAndSpaces(a);
        const cb = stripTitleAndSpaces(b);
        if (!ca || !cb) return false;
        if (ca === cb) return true;
        const sa = extractSurname(a);
        const sb = extractSurname(b);
        if (sa && sb && sa === sb) {
          const fa = ca.slice(0, Math.max(1, ca.length - sa.length));
          const fb = cb.slice(0, Math.max(1, cb.length - sb.length));
          if (calcBigramSim(fa, fb) >= 0.45) return true;
        }
        return calcBigramSim(ca, cb) >= 0.62;
      };

      // Phase 1: ดึงดัชนีบุคลากรน้ำหนักเบา + ดัชนี รพ.สต. (sml_seq, hname, sml_size, hoscode)
      const qAllActive = await db.query(`
        SELECT cid, sml_seq, hname, sml_size, fullname, position_no, personnel_type,
               COALESCE(employment_status, '') AS employment_status
        FROM personnel_data70
        WHERE UPPER(TRIM(cid)) NOT LIKE 'VAC%';
      `);
      const qHospList = await db.query(`
        SELECT sml_seq, TRIM(hname) AS hname, MAX(UPPER(TRIM(COALESCE(sml_size, 'S')))) AS sml_size
        FROM personnel_data70
        WHERE sml_seq >= 1 AND TRIM(COALESCE(hname, '')) <> ''
        GROUP BY sml_seq, TRIM(hname);
      `);
      const fcOverrides = await loadFacilitySizeOverridesMap(db, []);

      const hospByCode = new Map();
      const hospEntries = [];
      for (const hr of (qHospList.rows || [])) {
        const seq = Number(hr.sml_seq || 0);
        const hn = normalizeSpaces(hr.hname || '');
        if (!seq || !hn) continue;
        const ov = fcOverrides.get(seq);
        const sz = (ov && ov.sml_size) || String(hr.sml_size || 'S').trim().toUpperCase();
        const leg = resolveLegacyHospitalInfo({ hname: hn });
        const entry = { sml_seq: seq, hname: hn, sml_size: sz, hoscode: leg.hoscode, hosp1: leg.hosp1, tam1: leg.tam1, amp1: leg.amp1 };
        hospEntries.push(entry);
        if (leg.hoscode && !hospByCode.has(leg.hoscode)) hospByCode.set(leg.hoscode, entry);
      }

      const resolveTargetHospital = (rawHospText) => {
        const txt = normalizeSpaces(rawHospText || '');
        if (!txt) return null;
        const leg = resolveLegacyHospitalInfo({ hname: txt });
        if (leg.hoscode && hospByCode.has(leg.hoscode)) {
          return { ...hospByCode.get(leg.hoscode), hoscode: leg.hoscode };
        }
        const core = txt.replace(/^รพ\.สต\.|^โรงพยาบาลส่งเสริมสุขภาพตำบล/, '').replace(/(?:ต\.|ตำบล|อ\.|อำเภอ)\S+/g, '').replace(/^บ้าน/, '').replace(/\s+/g, '');
        const ampMatch = txt.match(/(?:อ\.|อำเภอ)\s*([^\s]+)/);
        const ampHint = ampMatch ? ampMatch[1].trim() : '';
        let best = null;
        for (const e of hospEntries) {
          const eCore = e.hosp1.replace(/^รพ\.สต\.|^โรงพยาบาลส่งเสริมสุขภาพตำบล/, '').replace(/^บ้าน/, '').replace(/\s+/g, '');
          const ampOk = !ampHint || e.amp1.includes(ampHint) || e.hname.includes(ampHint);
          if (core && eCore && (eCore === core || eCore.includes(core) || core.includes(eCore)) && ampOk) {
            best = e;
            break;
          }
        }
        if (best) return best;
        return { sml_seq: 0, hname: txt, sml_size: 'S', hoscode: leg.hoscode || '', hosp1: leg.hosp1 || txt, tam1: leg.tam1 || '', amp1: leg.amp1 || '' };
      };

      const allActiveList = [];
      const byPosKey = new Map();
      const byCoreName = new Map();
      for (const r of (qAllActive.rows || [])) {
        const c13 = cleanCid13(r.cid || '');
        if (c13.length !== 13 || isVacantPersonnelRow(r)) continue;
        allActiveList.push(r);
        const pk = normalizePositionNoKey(r.position_no || '');
        if (pk) {
          if (!byPosKey.has(pk)) byPosKey.set(pk, []);
          byPosKey.get(pk).push(r);
        }
        const cn = stripTitleAndSpaces(r.fullname || '');
        if (cn) {
          if (!byCoreName.has(cn)) byCoreName.set(cn, []);
          byCoreName.get(cn).push(r);
        }
      }

      const resolvedPairs = [];
      const notFoundList = [];
      const warnings = [];
      const matchedCidSet = new Set();

      for (const it of items) {
        const inputName = normalizeSpaces(it?.fullname || '');
        const rawOldPosNo = normalizeSpaces(it?.old_position_no || '');
        const rawNewPosNo = normalizeSpaces(it?.new_position_no || it?.position_no || '');
        const fmtOldPosNo = rawOldPosNo ? formatPositionNumber(rawOldPosNo) : '';
        const fmtNewPosNo = rawNewPosNo ? formatPositionNumber(rawNewPosNo) : '';
        const oldPk = normalizePositionNoKey(fmtOldPosNo);
        const newPk = normalizePositionNoKey(fmtNewPosNo);

        let lightRow = null;
        let matchedBy = '';
        if (inputName) {
          const cn = stripTitleAndSpaces(inputName);
          const hits = cn ? (byCoreName.get(cn) || []) : [];
          if (hits.length === 1) { lightRow = hits[0]; matchedBy = 'fullname'; }
          else if (hits.length > 1) {
            const pHit = hits.find((h) => {
              const hpk = normalizePositionNoKey(h.position_no || '');
              return (oldPk && hpk === oldPk) || (newPk && hpk === newPk);
            });
            lightRow = pHit || hits[0];
            matchedBy = 'fullname';
          }
        }
        if (!lightRow && oldPk && byPosKey.has(oldPk)) {
          const hit = byPosKey.get(oldPk).find((h) => !inputName || isSimilarName(inputName, h.fullname));
          if (hit) { lightRow = hit; matchedBy = 'old_position_no'; }
        }
        if (!lightRow && newPk && byPosKey.has(newPk)) {
          const hit = byPosKey.get(newPk).find((h) => !inputName || isSimilarName(inputName, h.fullname));
          if (hit) { lightRow = hit; matchedBy = 'new_position_no'; }
        }
        if (!lightRow && inputName) {
          const simHits = allActiveList.filter((h) => isSimilarName(inputName, h.fullname));
          if (simHits.length === 1) { lightRow = simHits[0]; matchedBy = 'fullname_fuzzy'; }
        }

        if (!lightRow) {
          notFoundList.push({
            fullname: inputName,
            old_position_no: fmtOldPosNo,
            new_position_no: fmtNewPosNo,
            new_hospname: normalizeSpaces(it?.new_hospname || '')
          });
          continue;
        }

        const targetHosp = resolveTargetHospital(it?.new_hospname || '');
        matchedCidSet.add(lightRow.cid);
        resolvedPairs.push({
          cid: lightRow.cid,
          matchedBy,
          inputName,
          oldPosNameIn: normalizeSpaces(it?.old_position || ''),
          oldLevelIn: normalizeSpaces(it?.old_level || ''),
          oldPosNoIn: fmtOldPosNo,
          oldHospIn: normalizeSpaces(it?.old_hospname || ''),
          oldWgIn: normalizeWorkGroupNullable(it?.old_workgroup || '') || normalizeSpaces(it?.old_workgroup || ''),
          newPosName: normalizeSpaces(it?.new_position || ''),
          newLevel: normalizeSpaces(it?.new_level || ''),
          newPosNo: fmtNewPosNo,
          newWg: normalizeWorkGroupNullable(it?.new_workgroup || '') || normalizeSpaces(it?.new_workgroup || '') || 'กลุ่มเวชปฏิบัติครอบครัว',
          targetHosp,
          orderSalary: Number(String(it?.salary || it?.new_salary || 0).replace(/,/g, '')) || 0,
          effectiveDate: formatThaiDateISO(it?.effective_date || '') || defaultEffDate,
          remark: normalizeSpaces(it?.remark || '')
        });
      }

      // Phase 2: ดึงข้อมูลเต็มเฉพาะ CID ที่จับคู่ได้
      const fullByCid = new Map();
      if (matchedCidSet.size > 0) {
        const chgCols = [];
        for (let i = 1; i <= 14; i++) chgCols.push(`change_date_${i}`, `change_pos_${i}`, `change_level_${i}`);
        const inSql = Array.from(matchedCidSet).map((c) => sqlEsc(c)).join(', ');
        const qFull = await db.query(`
          SELECT cid, sml_seq, hname, sml_size, fullname, current_position, current_level, work_group,
                 position_no, position_history, salary, total_income, bank_account, phone, email,
                 ${chgCols.join(', ')}
          FROM personnel_data70
          WHERE cid IN (${inSql});
        `);
        for (const r of (qFull.rows || [])) fullByCid.set(r.cid, r);
      }

      // ========== PASS 1 (รอบที่ 1): ปลดตำแหน่งเดิมออกจาก manpower_framework ให้เป็น [ อัตราว่าง ] ==========
      let vacatedSlotsCount = 0;
      if (!dryRun && resolvedPairs.length > 0) {
        for (const pair of resolvedPairs) {
          const cur = fullByCid.get(pair.cid);
          if (!cur) continue;
          const vacRemark = `ว่าง (${normalizeSpaces(cur.fullname || pair.inputName)} ย้ายตามคำสั่ง ที่ ${orderNo} มีผล ${pair.effectiveDate})`.slice(0, 255);
          await db.query(`
            UPDATE manpower_framework
            SET assigned_cid = '',
                remark = ${sqlEsc(vacRemark)}
            WHERE REPLACE(TRIM(assigned_cid), '-', '') COLLATE utf8_general_ci = ${sqlEsc(pair.cid)} COLLATE utf8_general_ci;
          `);
          vacatedSlotsCount++;
        }
      }

      // ========== PASS 2 (รอบที่ 2): บรรจุตำแหน่งใหม่ + ซิงค์ครบ 4 ตาราง ==========
      const matchedList = [];
      let updatedCount = 0;
      for (const pair of resolvedPairs) {
        const cur = fullByCid.get(pair.cid);
        if (!cur) continue;

        const oldHnameDb = normalizeSpaces(cur.hname || '');
        const oldHospInfo = resolveLegacyHospitalInfo({ hname: pair.oldHospIn || oldHnameDb });
        const oldPosDb = normalizeSpaces(cur.current_position || '');
        const oldLvlDb = normalizeSpaces(cur.current_level || '');
        const oldWgDb = normalizeSpaces(cur.work_group || '');
        const oldPosNoDb = formatPositionNumber(cur.position_no || '');

        const finalHosp = pair.targetHosp || { sml_seq: Number(cur.sml_seq || 0), hname: oldHnameDb, sml_size: String(cur.sml_size || 'S'), hoscode: oldHospInfo.hoscode };
        const finalSmlSeq = Number(finalHosp.sml_seq || cur.sml_seq || 0);
        const finalHname = finalHosp.hname || oldHnameDb;
        const finalSmlSize = String(finalHosp.sml_size || cur.sml_size || 'S').trim().toUpperCase();
        const finalPos = pair.newPosName || oldPosDb;
        const finalLevel = pair.newLevel || oldLvlDb;
        const finalWg = pair.newWg || oldWgDb || 'กลุ่มเวชปฏิบัติครอบครัว';
        const finalPosNo = pair.newPosNo || oldPosNoDb;

        const oldSalary = Number(cur.salary || 0);
        const oldTotalIncome = Number(cur.total_income || 0);
        const shouldUpgradeSalary = pair.orderSalary > oldSalary;
        const nextSalary = shouldUpgradeSalary ? pair.orderSalary : oldSalary;
        const nextTotalIncome = shouldUpgradeSalary ? (oldTotalIncome + (pair.orderSalary - oldSalary)) : oldTotalIncome;

        // หาช่องประวัติ change_date_1..14 ที่ว่าง (กันซ้ำ)
        let histExists = false;
        let histSlotIdx = 0;
        for (let i = 1; i <= 14; i++) {
          const cd = formatThaiDateISO(cur[`change_date_${i}`] || '');
          const cp = normalizeSpaces(cur[`change_pos_${i}`] || '');
          const cl = normalizeSpaces(cur[`change_level_${i}`] || '');
          if (cd === pair.effectiveDate && cp === finalPos && cl === finalLevel) { histExists = true; break; }
          if (!histSlotIdx && (!cd || !cp || cp === 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง')) histSlotIdx = i;
        }

        const prevHistText = String(cur.position_history || '').trim();
        const histTag = `ที่ ${orderNo}`;
        const histEntry = `[${orderDate}] ย้ายตามคำสั่ง อบจ.ศรีสะเกษ ที่ ${orderNo} ลว. ${orderDate} (มีผล ${pair.effectiveDate}): ${pair.oldHospIn || oldHnameDb} (${pair.oldPosNoIn || oldPosNoDb}) → ${finalHname} [${finalWg}] ${finalPos}${finalLevel} เลขที่ ${finalPosNo}`;
        const nextHistText = prevHistText.includes(histTag)
          ? prevHistText
          : (prevHistText ? `${prevHistText} | ${histEntry}` : histEntry);

        if (!dryRun) {
          // 1) อัปเดตตาราง personnel_data70
          const sets = [
            `sml_seq = ${finalSmlSeq}`,
            `hname = ${sqlEsc(finalHname)}`,
            `sml_size = ${sqlEsc(finalSmlSize)}`,
            `facility_size = ${sqlEsc(finalSmlSize)}`,
            `current_position = ${sqlEsc(finalPos)}`,
            `current_level = ${sqlEsc(finalLevel)}`,
            `work_group = ${sqlEsc(finalWg)}`,
            `position_no = ${sqlEsc(finalPosNo)}`,
            `position_history = ${sqlEsc(nextHistText)}`
          ];
          if (shouldUpgradeSalary) {
            sets.push(`salary = ${sqlNum(nextSalary)}`, `total_income = ${sqlNum(nextTotalIncome)}`);
          }
          if (!histExists && histSlotIdx >= 1 && histSlotIdx <= 14) {
            sets.push(
              `change_date_${histSlotIdx} = ${sqlEsc(pair.effectiveDate)}`,
              `change_pos_${histSlotIdx} = ${sqlEsc(finalPos)}`,
              `change_level_${histSlotIdx} = ${sqlEsc(finalLevel)}`
            );
          }
          await db.query(`UPDATE personnel_data70 SET ${sets.join(', ')} WHERE cid = ${sqlEsc(cur.cid)};`);

          // ลบแถวอัตราว่าง VAC% ที่มีเลขตำแหน่งตรงกับเลขตำแหน่งใหม่ใน รพ.สต. ใหม่
          if (finalSmlSeq >= 1 && finalPosNo) {
            const cleanNewKey = finalPosNo.replace(/[-\s]/g, '');
            try {
              await db.query(`
                DELETE FROM personnel_data70
                WHERE sml_seq = ${finalSmlSeq}
                  AND UPPER(TRIM(cid)) LIKE 'VAC%'
                  AND REPLACE(TRIM(COALESCE(position_no, '')), '-', '') = ${sqlEsc(cleanNewKey)};
              `);
            } catch (_) {}
          }

          // 2) บรรจุเข้าช่องตำแหน่งใหม่ในตาราง manpower_framework ของ รพ.สต. ใหม่
          if (finalSmlSeq >= 1) {
            const cleanNewKey = finalPosNo ? finalPosNo.replace(/[-\s]/g, '').toLowerCase() : '';
            let boundSlotId = 0;
            if (cleanNewKey) {
              const qMatchSlot = await db.query(`
                SELECT id FROM manpower_framework
                WHERE sml_seq = ${finalSmlSeq}
                  AND (
                    LOWER(REPLACE(REPLACE(TRIM(COALESCE(new_position_no, '')), '-', ''), ' ', '')) = ${sqlEsc(cleanNewKey)}
                    OR LOWER(REPLACE(REPLACE(TRIM(COALESCE(old_position_no, '')), '-', ''), ' ', '')) = ${sqlEsc(cleanNewKey)}
                  )
                ORDER BY CASE WHEN TRIM(COALESCE(assigned_cid, '')) = '' THEN 0 ELSE 1 END, id ASC
                LIMIT 1;
              `);
              boundSlotId = Number((qMatchSlot.rows && qMatchSlot.rows[0] && qMatchSlot.rows[0].id) || 0);
            }
            if (!boundSlotId) {
              const qVacWg = await db.query(`
                SELECT id FROM manpower_framework
                WHERE sml_seq = ${finalSmlSeq}
                  AND TRIM(COALESCE(assigned_cid, '')) = ''
                  AND work_group = ${sqlEsc(finalWg)}
                ORDER BY CASE WHEN framework_position = ${sqlEsc(finalPos)} THEN 0 ELSE 1 END, slot_order ASC
                LIMIT 1;
              `);
              boundSlotId = Number((qVacWg.rows && qVacWg.rows[0] && qVacWg.rows[0].id) || 0);
            }
            if (boundSlotId > 0) {
              await db.query(`
                UPDATE manpower_framework
                SET assigned_cid = ${sqlEsc(cur.cid)},
                    work_group = ${sqlEsc(finalWg)},
                    framework_position = ${sqlEsc(finalPos)},
                    framework_level = ${sqlEsc(finalLevel)},
                    new_position_no = ${sqlEsc(finalPosNo)},
                    remark = ''
                WHERE id = ${boundSlotId};
              `);
            } else {
              const qMaxOrd = await db.query(`SELECT COALESCE(MAX(slot_order), 0) AS mx FROM manpower_framework WHERE sml_seq = ${finalSmlSeq};`);
              const nextOrd = Number((qMaxOrd.rows && qMaxOrd.rows[0] && qMaxOrd.rows[0].mx) || 0) + 1;
              await db.query(`
                INSERT INTO manpower_framework (sml_seq, hname, sml_size, slot_order, work_group, framework_position, framework_level, old_position_no, new_position_no, assigned_cid, remark)
                VALUES (
                  ${finalSmlSeq}, ${sqlEsc(finalHname)}, ${sqlEsc(finalSmlSize)}, ${nextOrd},
                  ${sqlEsc(finalWg)}, ${sqlEsc(finalPos)}, ${sqlEsc(finalLevel)},
                  ${sqlEsc(finalPosNo)}, ${sqlEsc(finalPosNo)}, ${sqlEsc(cur.cid)},
                  ${sqlEsc(`ย้ายเข้าตามคำสั่ง ที่ ${orderNo}`)}
                );
              `);
            }
          }

          // 3) ซิงค์ไปยัง tbmain และ person (พร้อม hoscode 5 หลัก, tam1, amp1 จาก chospital_sisaket)
          const normP = normPhone(cur.phone || '');
          await syncData70ToLegacyTables(db, {
            cid: cur.cid,
            fullname: cur.fullname,
            hname: finalHname,
            hoscode: finalHosp.hoscode || '',
            current_position: finalPos,
            current_level: finalLevel,
            bank_account: cur.bank_account || '',
            email: cur.email || ''
          }, normP);

          // 4) บันทึกประวัติลงตาราง personnel_orders (กันซ้ำด้วย cid + order_no + effective_date)
          await upsertPersonnelOrderRecord(db, {
            cid: cur.cid,
            fullname: cur.fullname,
            order_type: orderType,
            order_no: orderNo,
            order_date: orderDate,
            effective_date: pair.effectiveDate,
            old_hospname: pair.oldHospIn || oldHnameDb,
            old_hoscode: oldHospInfo.hoscode || '',
            old_workgroup: pair.oldWgIn || oldWgDb,
            old_position: pair.oldPosNameIn || oldPosDb,
            old_level: pair.oldLevelIn || oldLvlDb,
            old_position_no: pair.oldPosNoIn || oldPosNoDb,
            new_hospname: finalHname,
            new_hoscode: finalHosp.hoscode || '',
            new_workgroup: finalWg,
            new_position: finalPos,
            new_level: finalLevel,
            new_position_no: finalPosNo,
            salary: nextSalary,
            remark: pair.remark || `ย้ายตามคำสั่ง อบจ.ศรีสะเกษ ที่ ${orderNo}`
          });

          updatedCount++;
        }

        matchedList.push({
          cid: cur.cid,
          db_fullname: normalizeSpaces(cur.fullname || ''),
          input_fullname: pair.inputName,
          matched_by: pair.matchedBy,
          old_sml_seq: Number(cur.sml_seq || 0),
          old_hospname: pair.oldHospIn || oldHnameDb,
          old_position_no: pair.oldPosNoIn || oldPosNoDb,
          new_sml_seq: finalSmlSeq,
          new_hospname: finalHname,
          new_hoscode: finalHosp.hoscode || '',
          new_workgroup: finalWg,
          new_position: finalPos,
          new_level: finalLevel,
          new_position_no: finalPosNo,
          old_salary: oldSalary,
          new_salary: nextSalary,
          salary_upgraded: shouldUpgradeSalary,
          effective_date: pair.effectiveDate
        });
      }

      if (!dryRun && (Number(body.total_chunks || 1) <= 1 || Number(body.chunk_index || 1) >= Number(body.total_chunks || 1))) {
        const totalUpdLog = Number(body.total_updated_so_far || 0) + updatedCount;
        await writeAuditLog(db, {
          actorCid: auth.adminCid,
          actorName: auth.status?.fullname || '',
          actorRole: auth.status?.role || 'admin',
          actionType: 'BULK_TRANSFER_ORDER',
          targetCid: 'BATCH_TRANSFER',
          targetName: `คำสั่งย้าย ที่ ${orderNo} ลว. ${orderDate} (${totalUpdLog} ราย)`,
          changedFields: `Two-Pass Transfer เชื่อมโยง 4 ตาราง (personnel_data70, manpower_framework, tbmain/person, personnel_orders) สำเร็จ ${totalUpdLog} ราย | ปลดช่องเดิม ${vacatedSlotsCount} ช่อง`,
          ipAddress: clientIp
        });
      }

      db.close();
      return new Response(JSON.stringify({
        success: true,
        dry_run: dryRun,
        order_no: orderNo,
        order_date: orderDate,
        order_type: orderType,
        total_input: items.length,
        matched_count: matchedList.length,
        updated_count: dryRun ? matchedList.length : updatedCount,
        vacated_slots_count: vacatedSlotsCount,
        not_found_count: notFoundList.length,
        matched_list: matchedList,
        not_found_list: notFoundList,
        warnings
      }), { headers: corsHeaders });
    }

    // Read/List personnel_orders (รองรับดูรายบุคคลในแท็บ 2/4 และทะเบียนประวัติคำสั่งทั้งหมด)
    if (action === 'list_personnel_orders') {
      await ensurePersonnelOrdersTable(db);
      await ensureAdminUsersTable(db);
      const actorCid = extractActorCid(body, url);
      const targetCid = cleanCid13(body.cid || url.searchParams.get('cid') || '');
      const status = await getAdminStatus(db, actorCid);
      if (!status.isAdmin && (!targetCid || targetCid !== actorCid)) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: '⛔ ไม่มีสิทธิ์เข้าถึงทะเบียนประวัติคำสั่ง' }), { status: 403, headers: corsHeaders });
      }

      const conds = [];
      if (targetCid.length === 13) {
        conds.push(`cid = ${sqlEsc(targetCid)}`);
      }
      const orderType = normalizeSpaces(body.order_type || url.searchParams.get('order_type') || '');
      if (orderType && orderType !== 'ALL') {
        conds.push(`order_type = ${sqlEsc(orderType)}`);
      }
      const orderNoFilter = normalizeSpaces(body.order_no || url.searchParams.get('order_no') || '');
      if (orderNoFilter) {
        conds.push(`order_no LIKE ${sqlEsc(`%${orderNoFilter}%`)}`);
      }
      const kw = normalizeSpaces(body.keyword || url.searchParams.get('keyword') || '');
      if (kw) {
        const lk = sqlEsc(`%${kw}%`);
        conds.push(`(cid LIKE ${lk} OR fullname LIKE ${lk} OR order_no LIKE ${lk} OR old_hospname LIKE ${lk} OR new_hospname LIKE ${lk} OR old_position_no LIKE ${lk} OR new_position_no LIKE ${lk})`);
      }
      const limit = Math.min(500, Math.max(10, Number(body.limit || url.searchParams.get('limit') || 250)));
      const whereSql = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';
      const qRows = await db.query(`
        SELECT id, cid, fullname, order_type, order_no, order_date, effective_date,
               old_hospname, old_hoscode, old_workgroup, old_position, old_level, old_position_no,
               new_hospname, new_hoscode, new_workgroup, new_position, new_level, new_position_no,
               salary, remark, created_at
        FROM personnel_orders
        ${whereSql}
        ORDER BY effective_date DESC, order_date DESC, id DESC
        LIMIT ${limit};
      `);
      db.close();
      return new Response(JSON.stringify({
        success: true,
        count: (qRows.rows || []).length,
        rows: qRows.rows || []
      }), { headers: corsHeaders });
    }

    // Admin Action: เพิ่ม/แก้ไขประวัติคำสั่งรายบรรทัดใน personnel_orders
    if (action === 'save_personnel_order') {
      await ensureAdminUsersTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }
      const rec = body.record || body;
      const cid = cleanCid13(rec.cid || '');
      if (cid.length !== 13 || !normalizeSpaces(rec.order_no || '')) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'กรุณาระบุเลขประจำตัวประชาชน 13 หลัก และเลขที่คำสั่งให้ครบถ้วน' }), { status: 400, headers: corsHeaders });
      }
      await upsertPersonnelOrderRecord(db, rec);
      db.close();
      return new Response(JSON.stringify({ success: true, message: 'บันทึกประวัติคำสั่งลงตาราง personnel_orders สำเร็จ' }), { headers: corsHeaders });
    }

    // Admin Action: ลบประวัติคำสั่งรายบรรทัดใน personnel_orders
    if (action === 'delete_personnel_order') {
      await ensureAdminUsersTable(db);
      await ensurePersonnelOrdersTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }
      const id = Number(body.id || 0);
      if (!id) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'ไม่พบรหัสแถวประวัติคำสั่งที่ต้องการลบ' }), { status: 400, headers: corsHeaders });
      }
      await db.query(`DELETE FROM personnel_orders WHERE id = ${id};`);
      db.close();
      return new Response(JSON.stringify({ success: true, deleted_id: id, message: 'ลบรายการประวัติคำสั่งเรียบร้อยแล้ว' }), { headers: corsHeaders });
    }

    // Admin Action: ซิงค์ประวัติคำสั่งเลื่อนระดับ 2614/2569 และ 2540/2569 จาก personnel_data70.position_history เข้าตาราง personnel_orders
    if (action === 'backfill_promotion_orders_to_history') {
      await ensureAdminUsersTable(db);
      await ensurePersonnelOrdersTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }
      const qPromos = await db.query(`
        SELECT cid, fullname, hname, work_group, current_position, current_level, position_no, salary, position_history
        FROM personnel_data70
        WHERE UPPER(TRIM(cid)) NOT LIKE 'VAC%'
          AND (position_history LIKE '%2614/2569%' OR position_history LIKE '%2540/2569%');
      `);
      let synced2614 = 0;
      let synced2540 = 0;
      for (const r of (qPromos.rows || [])) {
        const hist = String(r.position_history || '');
        const hInfo = resolveLegacyHospitalInfo({ hname: r.hname || '' });
        for (const cfg of [
          { no: '2614/2569', date: '2569-11-26', lvl: 'ชำนาญการพิเศษ', defEff: '2569-10-01' },
          { no: '2540/2569', date: '2569-11-06', lvl: 'ชำนาญการ', defEff: '2569-09-09' }
        ]) {
          if (!hist.includes(cfg.no)) continue;
          const mEff = hist.match(new RegExp(`ที่\\s*${cfg.no.replace('/', '\\/')}[^|]*มีผล\\s*(\\d{4}-\\d{2}-\\d{2})`));
          const eff = (mEff && mEff[1]) ? mEff[1] : cfg.defEff;
          await upsertPersonnelOrderRecord(db, {
            cid: r.cid,
            fullname: r.fullname,
            order_type: 'เลื่อนระดับ',
            order_no: cfg.no,
            order_date: cfg.date,
            effective_date: eff,
            old_hospname: normalizeSpaces(r.hname || ''),
            old_hoscode: hInfo.hoscode || '',
            old_workgroup: normalizeSpaces(r.work_group || ''),
            old_position: normalizeSpaces(r.current_position || ''),
            old_level: cfg.lvl === 'ชำนาญการพิเศษ' ? 'ชำนาญการ' : 'ปฏิบัติการ',
            old_position_no: formatPositionNumber(r.position_no || ''),
            new_hospname: normalizeSpaces(r.hname || ''),
            new_hoscode: hInfo.hoscode || '',
            new_workgroup: normalizeSpaces(r.work_group || ''),
            new_position: normalizeSpaces(r.current_position || ''),
            new_level: cfg.lvl,
            new_position_no: formatPositionNumber(r.position_no || ''),
            salary: Number(r.salary || 0),
            remark: `เลื่อนระดับ${cfg.lvl} ตามคำสั่ง อบจ.ศรีสะเกษ ที่ ${cfg.no}`
          });
          if (cfg.no === '2614/2569') synced2614++;
          else synced2540++;
        }
      }
      db.close();
      return new Response(JSON.stringify({
        success: true,
        synced_2614: synced2614,
        synced_2540: synced2540,
        total_synced: synced2614 + synced2540
      }), { headers: corsHeaders });
    }

    if (action === 'sync_all_data70_to_tbmain') {
      await ensureAdminUsersTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }
      await ensureData70Table(db);

      const posExprSql = `CASE
        WHEN d.current_position IS NOT NULL AND TRIM(d.current_position) <> ''
        THEN CASE
          WHEN d.current_level IS NOT NULL AND TRIM(d.current_level) <> ''
               AND TRIM(d.current_level) NOT IN ('ยังไม่ได้เลื่อนระดับ', 'ยังไม่ได้ปรับระดับ', 'ไม่มี')
               AND REPLACE(TRIM(d.current_position), 'ฏิ', 'ฎิ') NOT LIKE CONCAT('%', REPLACE(TRIM(d.current_level), 'ฏิ', 'ฎิ'))
          THEN CONCAT(TRIM(d.current_position), ' ', TRIM(d.current_level))
          ELSE TRIM(d.current_position)
        END
        ELSE ''
      END`;

      // 1. ซิงก์ชื่อ-สกุล, ตำแหน่ง+ระดับ, เลขบัญชี, เบอร์โทร, อีเมล ลงตาราง tbmain (เทียบเลข 13 หลัก REPLACE(TRIM(idno), '-', '') = d.cid)
      await db.query(`
        UPDATE tbmain m
        INNER JOIN personnel_data70 d
          ON REPLACE(TRIM(m.idno), '-', '') COLLATE utf8_general_ci = d.cid COLLATE utf8_general_ci
        SET
          m.nname = CASE WHEN d.fullname IS NOT NULL AND TRIM(d.fullname) <> '' THEN TRIM(d.fullname) ELSE m.nname END,
          m.nposit = CASE WHEN (${posExprSql}) <> '' THEN (${posExprSql}) ELSE m.nposit END,
          m.nobank = CASE WHEN d.bank_account IS NOT NULL AND TRIM(d.bank_account) <> '' THEN TRIM(d.bank_account) ELSE m.nobank END,
          m.mbphone = CASE WHEN d.phone IS NOT NULL AND TRIM(d.phone) NOT IN ('', '0', '-') AND CHAR_LENGTH(REPLACE(REPLACE(TRIM(d.phone), '-', ''), ' ', '')) >= 9 THEN REPLACE(REPLACE(TRIM(d.phone), '-', ''), ' ', '') ELSE m.mbphone END,
          m.email = CASE WHEN d.email IS NOT NULL AND TRIM(d.email) <> '' THEN TRIM(d.email) ELSE m.email END,
          m.dayup = NOW()
        WHERE UPPER(TRIM(d.cid)) NOT LIKE 'VAC%';
      `);

      // 2. สร้างแถวในตาราง person ให้บุคลากรที่มีทั้งใน tbmain และ personnel_data70 แต่ยังไม่มีแถวใน person
      try {
        await db.query(`
          INSERT INTO person (idno, nname, nobank, nposit, hosp1, tam1, amp1, provine1, hoscode, mbphone, email)
          SELECT
            d.cid AS idno,
            COALESCE(NULLIF(TRIM(d.fullname), ''), m.nname, '') AS nname,
            COALESCE(NULLIF(TRIM(d.bank_account), ''), m.nobank, '') AS nobank,
            COALESCE(NULLIF((${posExprSql}), ''), m.nposit, '') AS nposit,
            '' AS hosp1,
            '' AS tam1,
            '' AS amp1,
            'จ.ศรีสะเกษ' AS provine1,
            '' AS hoscode,
            CASE WHEN d.phone IS NOT NULL AND TRIM(d.phone) NOT IN ('', '0', '-') AND CHAR_LENGTH(REPLACE(REPLACE(TRIM(d.phone), '-', ''), ' ', '')) >= 9 THEN REPLACE(REPLACE(TRIM(d.phone), '-', ''), ' ', '') ELSE COALESCE(m.mbphone, '') END AS mbphone,
            COALESCE(NULLIF(TRIM(d.email), ''), m.email, '') AS email
          FROM tbmain m
          INNER JOIN personnel_data70 d
            ON REPLACE(TRIM(m.idno), '-', '') COLLATE utf8_general_ci = d.cid COLLATE utf8_general_ci
          LEFT JOIN person p
            ON REPLACE(TRIM(p.idno), '-', '') COLLATE utf8_general_ci = d.cid COLLATE utf8_general_ci
          WHERE UPPER(TRIM(d.cid)) NOT LIKE 'VAC%'
            AND p.idno IS NULL;
        `);
      } catch (_) {}

      // 3. ดึงรายชื่อหน่วยบริการ (hname) ที่ไม่ซ้ำกัน (~145 แห่ง) มาแยก hosp1 / tam1 / amp1 / hoscode 5 หลักจาก chospital_sisaket
      const qDistHnames = await db.query(`
        SELECT DISTINCT TRIM(hname) AS hname
        FROM personnel_data70
        WHERE UPPER(TRIM(cid)) NOT LIKE 'VAC%'
          AND TRIM(COALESCE(hname, '')) <> '';
      `);

      const hmapSelects = [];
      let hospitalsMappedCount = 0;
      for (const row of (qDistHnames.rows || [])) {
        const rawHn = String(row.hname || '').trim();
        if (!rawHn) continue;
        const info = resolveLegacyHospitalInfo({ hname: rawHn });
        if (info.hoscode) hospitalsMappedCount++;
        hmapSelects.push(
          `SELECT ${sqlEsc(rawHn)} AS hn, ${sqlEsc(info.hosp1)} AS h1, ${sqlEsc(info.tam1)} AS t1, ${sqlEsc(info.amp1)} AS a1, ${sqlEsc(info.hoscode)} AS hc`
        );
      }

      // อัปเดตข้อมูลบุคคล + สังกัด รพ.สต. + รหัส 5 หลัก + ตำบล/อำเภอ ลงตาราง person ในคำสั่งเดียว
      if (hmapSelects.length > 0) {
        await db.query(`
          UPDATE person p
          INNER JOIN personnel_data70 d
            ON REPLACE(TRIM(p.idno), '-', '') COLLATE utf8_general_ci = d.cid COLLATE utf8_general_ci
          LEFT JOIN (${hmapSelects.join(' UNION ALL ')}) hmap
            ON TRIM(d.hname) COLLATE utf8_general_ci = hmap.hn COLLATE utf8_general_ci
          SET
            p.nname = CASE WHEN d.fullname IS NOT NULL AND TRIM(d.fullname) <> '' THEN TRIM(d.fullname) ELSE p.nname END,
            p.nposit = CASE WHEN (${posExprSql}) <> '' THEN (${posExprSql}) ELSE p.nposit END,
            p.nobank = CASE WHEN d.bank_account IS NOT NULL AND TRIM(d.bank_account) <> '' THEN TRIM(d.bank_account) ELSE p.nobank END,
            p.mbphone = CASE WHEN d.phone IS NOT NULL AND TRIM(d.phone) NOT IN ('', '0', '-') AND CHAR_LENGTH(REPLACE(REPLACE(TRIM(d.phone), '-', ''), ' ', '')) >= 9 THEN REPLACE(REPLACE(TRIM(d.phone), '-', ''), ' ', '') ELSE p.mbphone END,
            p.email = CASE WHEN d.email IS NOT NULL AND TRIM(d.email) <> '' THEN TRIM(d.email) ELSE p.email END,
            p.hosp1 = CASE WHEN hmap.h1 IS NOT NULL AND hmap.h1 <> '' THEN hmap.h1 ELSE p.hosp1 END,
            p.tam1 = CASE WHEN hmap.t1 IS NOT NULL AND hmap.t1 <> '' THEN hmap.t1 ELSE p.tam1 END,
            p.amp1 = CASE WHEN hmap.a1 IS NOT NULL AND hmap.a1 <> '' THEN hmap.a1 ELSE p.amp1 END,
            p.provine1 = 'จ.ศรีสะเกษ',
            p.hoscode = CASE WHEN hmap.hc IS NOT NULL AND hmap.hc <> '' THEN hmap.hc ELSE p.hoscode END
          WHERE UPPER(TRIM(d.cid)) NOT LIKE 'VAC%';
        `);
      }

      // 4. ซิงก์เลขที่บัญชีลงตาราง tbdetail เฉพาะแถวที่เลขบัญชีเปลี่ยน (ใช้ดัชนี idno ตรงๆ เพื่อไม่ให้ช้า/Timeout)
      if (!body.skip_tbdetail) {
        try {
          await db.query(`
            UPDATE tbdetail dt
            INNER JOIN personnel_data70 d
              ON dt.idno COLLATE utf8_general_ci = d.cid COLLATE utf8_general_ci
            SET dt.nobank = TRIM(d.bank_account)
            WHERE UPPER(TRIM(d.cid)) NOT LIKE 'VAC%'
              AND d.bank_account IS NOT NULL AND TRIM(d.bank_account) <> ''
              AND COALESCE(TRIM(dt.nobank), '') <> TRIM(d.bank_account);
          `);
        } catch (_) {}
      }

      const qMatched = await db.query(`
        SELECT
          (SELECT COUNT(*) FROM tbmain m INNER JOIN personnel_data70 d ON REPLACE(TRIM(m.idno), '-', '') COLLATE utf8_general_ci = d.cid COLLATE utf8_general_ci WHERE UPPER(TRIM(d.cid)) NOT LIKE 'VAC%') AS cnt_tbmain,
          (SELECT COUNT(*) FROM person p INNER JOIN personnel_data70 d ON REPLACE(TRIM(p.idno), '-', '') COLLATE utf8_general_ci = d.cid COLLATE utf8_general_ci WHERE UPPER(TRIM(d.cid)) NOT LIKE 'VAC%') AS cnt_person;
      `);
      const matchedCount = Number(qMatched.rows[0]?.cnt_tbmain || 0);
      const personSyncedCount = Number(qMatched.rows[0]?.cnt_person || 0);

      await writeAuditLog(db, {
        actorCid: auth.adminCid,
        actorName: auth.status?.fullname || '',
        actorRole: auth.status?.role || 'admin',
        actionType: 'SYNC_TBMAIN',
        targetCid: 'BATCH',
        targetName: `ซิงก์สังกัด/ตำแหน่งจาก data70 → tbmain & person (${matchedCount} คน)`,
        changedFields: `ซิงก์ข้อมูลครบทุกฟิลด์ (ชื่อ-สกุล, สังกัด รพ.สต., รหัส 5 หลัก chospital ${hospitalsMappedCount} แห่ง, ตำบล, อำเภอ, ตำแหน่ง+ระดับ, เลขบัญชี, เบอร์โทร, อีเมล) จาก personnel_data70 ลง tbmain (${matchedCount} คน), person (${personSyncedCount} คน) และ tbdetail`,
        ipAddress: clientIp
      });

      db.close();
      return new Response(JSON.stringify({
        success: true,
        matched_count: matchedCount,
        person_synced_count: personSyncedCount,
        hospitals_mapped_count: hospitalsMappedCount,
        message: `ซิงก์ข้อมูลสังกัด รพ.สต., รหัสสถานพยาบาล 5 หลัก (${hospitalsMappedCount} แห่ง), ตำบล, อำเภอ, ตำแหน่ง, เบอร์โทร และอีเมล จาก personnel_data70 ลงตาราง tbmain (${matchedCount} คน) และ person (${personSyncedCount} คน) สำเร็จครบถ้วน!`
      }), { headers: corsHeaders });
    }

    // ========================================================================
    // 11. ระบบจัดการสิทธิ์ผู้ดูแลระบบ (admin_users) สำหรับเมนู data70
    // ========================================================================
    if (action === 'check_admin_role') {
      await ensureAdminUsersTable(db);
      const cid = cleanCid13(body.cid || body.admin_cid || url.searchParams.get('cid') || '');
      const status = await getAdminStatus(db, cid);
      db.close();
      return new Response(JSON.stringify({
        success: true,
        cid: status.cid,
        is_admin: status.isAdmin,
        is_super_admin: status.isSuperAdmin,
        role: status.role
      }), { headers: corsHeaders });
    }

    if (action === 'list_admin_users') {
      await ensureData70Table(db);
      await ensureAdminUsersTable(db);
      const auth = await requireSuperAdminAuth(
        db,
        body,
        url,
        corsHeaders,
        '⛔ เฉพาะ Super Admin เท่านั้นที่มีสิทธิ์ดูและจัดการรายชื่อผู้ดูแลระบบ'
      );
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const qAdmins = await db.query(`
        SELECT a.cid,
               COALESCE(NULLIF(TRIM(d.fullname), ''), NULLIF(TRIM(m.nname), ''), NULLIF(TRIM(a.fullname), ''), '-') AS fullname,
               a.role,
               a.granted_by,
               COALESCE(NULLIF(TRIM(dg.fullname), ''), NULLIF(TRIM(mg.nname), ''), a.granted_by, '-') AS granted_by_name,
               DATE_FORMAT(a.created_at, '%Y-%m-%d %H:%i:%s') AS created_at,
               COALESCE(NULLIF(TRIM(d.hname), ''), '') AS hname,
               COALESCE(d.work_group, '') AS work_group,
               COALESCE(d.sml_seq, 0) AS sml_seq,
               COALESCE(d.sml_size, '') AS sml_size,
               COALESCE(NULLIF(TRIM(d.phone), ''), NULLIF(NULLIF(TRIM(m.mbphone), ''), '0'), '') AS phone,
               COALESCE(NULLIF(TRIM(d.email), ''), NULLIF(TRIM(m.email), ''), '') AS email,
               COALESCE(
                 NULLIF(TRIM(CASE WHEN TRIM(COALESCE(d.current_level, '')) IN ('', 'ไม่มี', 'ยังไม่ได้เลื่อนระดับ', 'ยังไม่ได้ปรับระดับ') THEN COALESCE(d.current_position, '') ELSE CONCAT(COALESCE(d.current_position, ''), ' ', COALESCE(d.current_level, '')) END), ''),
                 NULLIF(TRIM(m.nposit), ''),
                 ''
               ) AS position
        FROM admin_users a
        LEFT JOIN personnel_data70 d ON TRIM(a.cid) COLLATE utf8_general_ci = TRIM(d.cid) COLLATE utf8_general_ci
        LEFT JOIN tbmain m ON TRIM(a.cid) COLLATE utf8_general_ci = TRIM(m.idno) COLLATE utf8_general_ci
        LEFT JOIN personnel_data70 dg ON TRIM(a.granted_by) COLLATE utf8_general_ci = TRIM(dg.cid) COLLATE utf8_general_ci
        LEFT JOIN tbmain mg ON TRIM(a.granted_by) COLLATE utf8_general_ci = TRIM(mg.idno) COLLATE utf8_general_ci
        ORDER BY CASE WHEN TRIM(a.cid) = ${sqlEsc(SUPER_ADMIN_CID)} THEN 0 ELSE 1 END ASC, a.created_at ASC;
      `);

      const rows = (qAdmins.rows || []).map((r) => {
        const cleanR = cleanCid13(r.cid);
        const isRoot = cleanR === SUPER_ADMIN_CID;
        return {
          ...r,
          cid: cleanR,
          role: isRoot ? 'super_admin' : 'admin',
          is_root: isRoot
        };
      });

      db.close();
      return new Response(JSON.stringify({
        success: true,
        super_admin_cid: SUPER_ADMIN_CID,
        rows
      }), { headers: corsHeaders });
    }

    if (action === 'lookup_member_by_cid') {
      await ensureData70Table(db);
      await ensureAdminUsersTable(db);
      const auth = await requireSuperAdminAuth(
        db,
        body,
        url,
        corsHeaders,
        '⛔ เฉพาะ Super Admin เท่านั้นที่มีสิทธิ์จัดการสิทธิ์ผู้ดูแลระบบ'
      );
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const cid = cleanCid13(body.cid || url.searchParams.get('cid') || '');
      if (cid.length !== 13) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'กรุณากรอกเลขประจำตัวประชาชนให้ครบ 13 หลัก' }), { headers: corsHeaders });
      }

      const qLookup = await db.query(`
        SELECT
          ${sqlEsc(cid)} AS cid,
          COALESCE(NULLIF(TRIM(d.fullname), ''), NULLIF(TRIM(m.nname), ''), '') AS fullname,
          COALESCE(NULLIF(TRIM(d.hname), ''), '') AS hname,
          COALESCE(
            NULLIF(TRIM(CASE WHEN TRIM(COALESCE(d.current_level, '')) IN ('', 'ไม่มี', 'ยังไม่ได้เลื่อนระดับ', 'ยังไม่ได้ปรับระดับ') THEN COALESCE(d.current_position, '') ELSE CONCAT(COALESCE(d.current_position, ''), ' ', COALESCE(d.current_level, '')) END), ''),
            NULLIF(TRIM(m.nposit), ''),
            ''
          ) AS position,
          d.phone AS d70_phone,
          m.mbphone AS tbmain_phone,
          p.mbphone AS person_phone
        FROM (SELECT 1) dummy
        LEFT JOIN personnel_data70 d ON TRIM(d.cid) COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci
        LEFT JOIN tbmain m ON TRIM(m.idno) COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci
        LEFT JOIN person p ON TRIM(p.idno) COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci
        LIMIT 1;
      `);

      const row = qLookup.rows && qLookup.rows[0] ? qLookup.rows[0] : null;
      const found = Boolean(row && row.fullname && row.fullname.trim() !== '');
      const adminStatus = await getAdminStatus(db, cid);
      const lookupPhone = resolveContactPhone(row?.d70_phone, row?.tbmain_phone, row?.person_phone);

      db.close();
      return new Response(JSON.stringify({
        success: true,
        found,
        member: {
          cid,
          fullname: found ? normalizeSpaces(row.fullname) : '',
          hname: row?.hname || '',
          position: normalizeSpaces(row?.position || ''),
          phone: lookupPhone.formatted,
          is_already_admin: adminStatus.isAdmin,
          is_super_admin: adminStatus.isSuperAdmin,
          role: adminStatus.role
        }
      }), { headers: corsHeaders });
    }

    if (action === 'add_admin_user') {
      await ensureData70Table(db);
      await ensureAdminUsersTable(db);
      const auth = await requireSuperAdminAuth(
        db,
        body,
        url,
        corsHeaders,
        '⛔ เฉพาะ Super Admin เท่านั้นที่มีสิทธิ์เพิ่มสิทธิ์ผู้ดูแลระบบ'
      );
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const targetCid = cleanCid13(body.cid || '');
      if (targetCid.length !== 13) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'กรุณากรอกเลขประจำตัวประชาชน 13 หลักให้ถูกต้อง' }), { headers: corsHeaders });
      }

      if (targetCid === SUPER_ADMIN_CID) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: `เลขประจำตัวประชาชน ${SUPER_ADMIN_CID} เป็น Super Admin หลักของระบบอยู่แล้ว` }), { headers: corsHeaders });
      }

      let fullname = normalizeSpaces(body.fullname || '');
      if (!fullname) {
        const qName = await db.query(`
          SELECT COALESCE(
            (SELECT NULLIF(TRIM(fullname), '') FROM personnel_data70 WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(targetCid)} COLLATE utf8_general_ci LIMIT 1),
            (SELECT NULLIF(TRIM(nname), '') FROM tbmain WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(targetCid)} COLLATE utf8_general_ci LIMIT 1),
            ''
          ) AS fullname;
        `);
        fullname = normalizeSpaces(qName.rows[0]?.fullname || '');
      }

      if (!fullname) {
        db.close();
        return new Response(JSON.stringify({
          success: false,
          message: `ไม่พบเลขประจำตัวประชาชน ${targetCid} ในฐานข้อมูลบุคลากร (tbmain / personnel_data70) กรุณาตรวจสอบเลข 13 หลักหรือระบุชื่อ-สกุล`
        }), { headers: corsHeaders });
      }

      const role = 'admin';
      await db.query(`
        INSERT INTO admin_users (cid, fullname, role, granted_by)
        VALUES (${sqlEsc(targetCid)}, ${sqlEsc(fullname)}, ${sqlEsc(role)}, ${sqlEsc(auth.adminCid)})
        ON DUPLICATE KEY UPDATE
          fullname = VALUES(fullname),
          role = VALUES(role),
          granted_by = VALUES(granted_by);
      `);

      await writeAuditLog(db, {
        actorCid: auth.adminCid,
        actorName: auth.status?.fullname || '',
        actorRole: auth.status?.role || 'super_admin',
        actionType: 'GRANT_ADMIN',
        targetCid,
        targetName: fullname,
        changedFields: `มอบสิทธิ์ผู้ดูแลระบบ (Admin) ให้ ${fullname} (${targetCid}) | ระดับสิทธิ์: user -> admin`,
        ipAddress: clientIp
      });

      db.close();
      return new Response(JSON.stringify({
        success: true,
        cid: targetCid,
        fullname,
        role,
        granted_by: auth.adminCid,
        message: `เพิ่มสิทธิ์ผู้ดูแลระบบ (Admin) ให้ "${fullname}" (${targetCid}) เรียบร้อยแล้ว`
      }), { headers: corsHeaders });
    }

    if (action === 'remove_admin_user') {
      await ensureAdminUsersTable(db);
      const auth = await requireSuperAdminAuth(
        db,
        body,
        url,
        corsHeaders,
        '⛔ เฉพาะ Super Admin เท่านั้นที่มีสิทธิ์ถอดถอนสิทธิ์ผู้ดูแลระบบ'
      );
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const targetCid = cleanCid13(body.cid || '');
      if (targetCid.length !== 13) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'เลขประจำตัวประชาชน 13 หลักไม่ถูกต้อง' }), { headers: corsHeaders });
      }

      if (targetCid === SUPER_ADMIN_CID) {
        db.close();
        return new Response(JSON.stringify({
          success: false,
          message: `⛔ ไม่สามารถลบสิทธิ์ Super Admin หลัก (${SUPER_ADMIN_CID}) ออกจากระบบได้`
        }), { status: 403, headers: corsHeaders });
      }

      // เก็บชื่อเดิมก่อนลบสิทธิ์เพื่อบันทึกลง Audit Log
      const revokedName = await resolvePersonNameByCid(db, targetCid, targetCid);

      await db.query(`
        DELETE FROM admin_users
        WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(targetCid)} COLLATE utf8_general_ci
          AND TRIM(cid) COLLATE utf8_general_ci <> ${sqlEsc(SUPER_ADMIN_CID)} COLLATE utf8_general_ci;
      `);

      await writeAuditLog(db, {
        actorCid: auth.adminCid,
        actorName: auth.status?.fullname || '',
        actorRole: auth.status?.role || 'super_admin',
        actionType: 'REVOKE_ADMIN',
        targetCid,
        targetName: revokedName,
        changedFields: `ถอดถอนสิทธิ์ผู้ดูแลระบบ (Admin) ของ ${revokedName} (${targetCid}) | ระดับสิทธิ์: admin -> user`,
        ipAddress: clientIp
      });

      db.close();
      return new Response(JSON.stringify({
        success: true,
        cid: targetCid,
        message: `ลบสิทธิ์ผู้ดูแลระบบของเลขประชาชน ${targetCid} เรียบร้อยแล้ว`
      }), { headers: corsHeaders });
    }

    // ========================================================================
    // 12. ระบบดูบันทึกประวัติการใช้งานแอดมิน (admin_audit_log - Append-Only)
    //     อ่านได้อย่างเดียว (เฉพาะ Super Admin และ Admin) ไม่มี API ลบ/แก้ไข
    // ========================================================================
    if (action === 'list_audit_logs') {
      await ensureAdminUsersTable(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const search = String(body.search || url.searchParams.get('search') || '').trim();
      const actionType = String(body.action_type || url.searchParams.get('action_type') || '').trim();
      const exportAll = Boolean(body.export_all || url.searchParams.get('export_all') === '1');
      const rawPage = Number(body.page || url.searchParams.get('page') || 1);
      const rawPageSize = Number(body.page_size || url.searchParams.get('page_size') || 100);
      const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
      const pageSize = exportAll
        ? 5000
        : Math.min(Math.max(Number.isFinite(rawPageSize) ? Math.floor(rawPageSize) : 100, 10), 200);
      const offset = exportAll ? 0 : (page - 1) * pageSize;

      const conds = [];
      if (actionType) {
        conds.push(`action_type = ${sqlEsc(actionType)}`);
      }
      if (search) {
        const sLike = sqlEsc(`%${search}%`);
        conds.push(`(actor_cid LIKE ${sLike} OR actor_name LIKE ${sLike} OR target_cid LIKE ${sLike} OR target_name LIKE ${sLike} OR changed_fields LIKE ${sLike} OR ip_address LIKE ${sLike})`);
      }
      const whereSql = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';

      const qTotal = await db.query(`SELECT COUNT(*) AS cnt FROM admin_audit_log ${whereSql};`);
      const total = Number(qTotal.rows[0]?.cnt || 0);
      const totalPages = Math.max(1, Math.ceil(total / pageSize));

      const qLogs = await db.query(`
        SELECT id,
               DATE_FORMAT(action_time, '%Y-%m-%d %H:%i:%s') AS action_time,
               actor_cid,
               actor_name,
               actor_role,
               action_type,
               target_cid,
               target_name,
               changed_fields,
               ip_address
        FROM admin_audit_log
        ${whereSql}
        ORDER BY id DESC
        LIMIT ${pageSize} OFFSET ${offset};
      `);

      const rows = (qLogs.rows || []).map((r) => ({
        ...r,
        id: Number(r.id || 0),
        action_time_be: formatAuditTimeBE(r.action_time)
      }));

      db.close();
      return new Response(JSON.stringify({
        success: true,
        total,
        page: exportAll ? 1 : page,
        page_size: pageSize,
        total_pages: totalPages,
        rows
      }), { headers: corsHeaders });
    }

    // ========================================================================
    // 13. ระบบสำรองข้อมูลฐานข้อมูล (Database Backup - SQL & Full Excel)
    //     อนุญาตเฉพาะ Super Admin (3330100466968) และ Admin เท่านั้น
    // ========================================================================
    if (action === 'get_backup_status') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const qD70 = await db.query('SELECT COUNT(*) AS cnt FROM personnel_data70;');
      const qMain = await db.query('SELECT COUNT(*) AS cnt FROM tbmain;');
      const qAdm = await db.query('SELECT COUNT(*) AS cnt FROM admin_users;');
      const qLast = await db.query(`
        SELECT DATE_FORMAT(action_time, '%Y-%m-%d %H:%i:%s') AS action_time,
               actor_name, actor_cid, target_name
        FROM admin_audit_log
        WHERE action_type = 'BACKUP_DATABASE'
        ORDER BY id DESC
        LIMIT 1;
      `);
      const lastRow = qLast.rows && qLast.rows[0] ? qLast.rows[0] : null;

      db.close();
      return new Response(JSON.stringify({
        success: true,
        counts: {
          personnel_data70: Number(qD70.rows[0]?.cnt || 0),
          tbmain: Number(qMain.rows[0]?.cnt || 0),
          admin_users: Number(qAdm.rows[0]?.cnt || 0)
        },
        last_backup: lastRow ? {
          action_time: lastRow.action_time,
          action_time_be: formatAuditTimeBE(lastRow.action_time),
          actor_name: lastRow.actor_name || '',
          actor_cid: lastRow.actor_cid || '',
          filename: lastRow.target_name || ''
        } : null
      }), { headers: corsHeaders });
    }

    if (action === 'download_backup_sql') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const tsBe = formatBackupTimestampBE();
      const filename = `sisaket_payslip_backup_${tsBe}.sql`;
      const triggerNote = normalizeSpaces(body.trigger_reason || url.searchParams.get('trigger_reason') || '');
      const actorDisplayName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);

      const dumpD70 = await buildTableSqlDump(db, 'personnel_data70');
      const dumpMain = await buildTableSqlDump(db, 'tbmain');
      const dumpAdm = await buildTableSqlDump(db, 'admin_users');

      const sqlHeader = [
        '-- ============================================================================',
        '-- ระบบแจ้งเงินเดือนออนไลน์ องค์การบริหารส่วนจังหวัดศรีสะเกษ (Database Backup)',
        `-- ไฟล์สำรองข้อมูล: ${filename}`,
        `-- วันที่สำรองข้อมูล (พ.ศ.): ${tsBe.replace('_', ' ')} น. (UTC+7)`,
        `-- ผู้สำรองข้อมูล: ${actorDisplayName} (${auth.adminCid}) [${auth.status?.role || 'admin'}]`,
        `-- สรุปจำนวนข้อมูล: personnel_data70=${dumpD70.rowCount} แถว | tbmain=${dumpMain.rowCount} แถว | admin_users=${dumpAdm.rowCount} แถว`,
        '-- หมายเหตุ: สามารถ Import กู้คืนใน phpMyAdmin หรือ MySQL Workbench ได้ทันที',
        '-- ============================================================================',
        '',
        'SET NAMES utf8;',
        "SET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';",
        'SET FOREIGN_KEY_CHECKS = 0;',
        '',
      ].join('\n');

      const sqlContent = [
        sqlHeader,
        dumpD70.sql,
        dumpMain.sql,
        dumpAdm.sql,
        'SET FOREIGN_KEY_CHECKS = 1;',
        '-- End of Backup',
        ''
      ].join('\n');

      await writeAuditLog(db, {
        actorCid: auth.adminCid,
        actorName: actorDisplayName,
        actorRole: auth.status?.role || 'admin',
        actionType: 'BACKUP_DATABASE',
        targetCid: 'BATCH',
        targetName: filename,
        changedFields: `รูปแบบ: SQL Backup (.sql) | ไฟล์: ${filename} | personnel_data70: ${dumpD70.rowCount} แถว | tbmain: ${dumpMain.rowCount} แถว | admin_users: ${dumpAdm.rowCount} แถว` +
          (triggerNote ? ` | เหตุผล: ${triggerNote}` : ''),
        ipAddress: clientIp
      });

      db.close();
      const rawDownload = Boolean(body.raw || url.searchParams.get('raw') === '1');
      if (rawDownload) {
        return new Response(sqlContent, {
          status: 200,
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Content-Type': 'application/sql; charset=utf-8',
            'Content-Disposition': `attachment; filename="${filename}"`
          }
        });
      }

      return new Response(JSON.stringify({
        success: true,
        format: 'sql',
        filename,
        counts: {
          personnel_data70: dumpD70.rowCount,
          tbmain: dumpMain.rowCount,
          admin_users: dumpAdm.rowCount
        },
        sql_content: sqlContent
      }), { headers: corsHeaders });
    }

    if (action === 'download_backup_excel_data') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const tsBe = formatBackupTimestampBE();
      const effectiveMaskCid = resolveEffectiveMaskCid(auth, body, url);
      const maskCidOut = (v) => (effectiveMaskCid ? maskCidPdpa(v) : String(v ?? '').trim());
      const filename = `sisaket_payslip_full_backup_${tsBe}.xlsx`;
      const triggerNote = normalizeSpaces(body.trigger_reason || url.searchParams.get('trigger_reason') || '');
      const actorDisplayName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);

      const qD70 = await db.query(`
        SELECT d.*,
               m.mbphone AS _tbmain_phone,
               p.mbphone AS _person_phone
        FROM personnel_data70 d
        LEFT JOIN tbmain m ON REPLACE(TRIM(d.cid), '-', '') COLLATE utf8_general_ci = REPLACE(TRIM(m.idno), '-', '') COLLATE utf8_general_ci
        LEFT JOIN person p ON REPLACE(TRIM(d.cid), '-', '') COLLATE utf8_general_ci = REPLACE(TRIM(p.idno), '-', '') COLLATE utf8_general_ci
        ORDER BY CASE WHEN d.seq_no > 0 THEN d.seq_no ELSE 999999 END ASC, d.sml_seq ASC, d.cid ASC;
      `);
      const d70Rows = (qD70.rows || []).map((r) => {
        const cleanRow = standardizeData70RecordDates(r);
        const resolvedPhone = resolveContactPhone(cleanRow.phone, r._tbmain_phone, r._person_phone);
        cleanRow.phone = resolvedPhone.formatted;
        cleanRow.cid = maskCidOut(cleanRow.cid);
        delete cleanRow._tbmain_phone;
        delete cleanRow._person_phone;
        return cleanRow;
      });

      const qMain = await db.query(`
        SELECT noman, nname, nobank, idno, nposit, noffice, passc, cbank,
               COALESCE(mbphone, '') AS mbphone,
               COALESCE(email, '') AS email,
               DATE_FORMAT(dayup, '%Y-%m-%d %H:%i:%s') AS dayup,
               chn
        FROM tbmain
        ORDER BY noman ASC;
      `);
      const mainRows = (qMain.rows || []).map((r) => ({
        ...r,
        idno: maskCidOut(r.idno)
      }));

      const qAdm = await db.query(`
        SELECT cid, fullname, role, granted_by,
               DATE_FORMAT(created_at, '%Y-%m-%d %H:%i:%s') AS created_at
        FROM admin_users
        ORDER BY CASE WHEN TRIM(cid) = ${sqlEsc(SUPER_ADMIN_CID)} THEN 0 ELSE 1 END ASC, created_at ASC;
      `);
      const admRows = (qAdm.rows || []).map((r) => {
        const rawC = cleanCid13(r.cid);
        return {
          ...r,
          cid: maskCidOut(rawC),
          granted_by: maskCidOut(r.granted_by),
          role: rawC === SUPER_ADMIN_CID ? 'super_admin' : 'admin'
        };
      });

      await writeAuditLog(db, {
        actorCid: auth.adminCid,
        actorName: actorDisplayName,
        actorRole: auth.status?.role || 'admin',
        actionType: 'BACKUP_DATABASE',
        targetCid: 'BATCH',
        targetName: filename,
        changedFields: `รูปแบบ: Excel Full Backup (.xlsx) | เลข 13 หลัก: ${effectiveMaskCid ? 'ปิดบัง (PDPA)' : 'ไม่ปิดบัง (Super Admin)'} | ไฟล์: ${filename} | ชีต personnel_data70: ${d70Rows.length} แถว | ชีต tbmain: ${mainRows.length} แถว | ชีต admin_users: ${admRows.length} แถว` +
          (triggerNote ? ` | เหตุผล: ${triggerNote}` : ''),
        ipAddress: clientIp
      });

      db.close();
      return new Response(JSON.stringify({
        success: true,
        format: 'xlsx',
        cid_masked: effectiveMaskCid,
        filename,
        counts: {
          personnel_data70: d70Rows.length,
          tbmain: mainRows.length,
          admin_users: admRows.length
        },
        tables: {
          personnel_data70: d70Rows,
          tbmain: mainRows,
          admin_users: admRows
        }
      }), { headers: corsHeaders });
    }

    // ========================================================================
    // 14. ระบบส่งออกไฟล์ "คำนวณเงินเดือน(รพ.สต.)" (55 คอลัมน์ A–BC ข้อมูลจริง)
    //     ดึงจาก personnel_data70 เชื่อม tbmain เรียงตาม sml_seq และชื่อ-สกุล
    //     อนุญาตเฉพาะ Super Admin (3330100466968) และ Admin เท่านั้น
    // ========================================================================
    if (action === 'export_budget_salary_data') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const qRows = await db.query(`
        SELECT d.seq_no, d.sml_seq, d.sml_size, d.hname, d.cid, d.fullname,
               d.position_no, d.current_position, d.current_level, d.work_group,
               d.employment_status,
               d.first_appoint_date, d.transfer_date,
               d.salary, d.allowance, d.position_allowance, d.pts_allowance, d.psr_allowance,
               d.house_rent, d.child_tuition, d.gpf_member, d.gpf_amount, d.ch11_allowance,
               d.child1_school_type, d.child1_grade, d.child1_tuition,
               d.child2_school_type, d.child2_grade, d.child2_tuition,
               d.child3_school_type, d.child3_grade, d.child3_tuition,
               COALESCE(m.nname, '') AS tbmain_nname,
               COALESCE(m.nposit, '') AS tbmain_nposit,
               COALESCE(p.hosp1, '') AS person_hosp1,
               COALESCE(p.tam1, '') AS person_tam1,
               COALESCE(p.amp1, '') AS person_amp1
        FROM personnel_data70 d
        LEFT JOIN tbmain m ON REPLACE(TRIM(d.cid), '-', '') COLLATE utf8_general_ci = REPLACE(TRIM(m.idno), '-', '') COLLATE utf8_general_ci
        LEFT JOIN person p ON REPLACE(TRIM(d.cid), '-', '') COLLATE utf8_general_ci = REPLACE(TRIM(p.idno), '-', '') COLLATE utf8_general_ci
        WHERE TRIM(COALESCE(d.employment_status, '')) NOT IN ('เสียชีวิต', 'ย้ายไปต่างจังหวัด', 'ย้ายไปหน่วยงานอื่น', 'เกษียณอายุ')
          AND UPPER(TRIM(d.cid)) NOT LIKE 'VAC%'
          AND TRIM(COALESCE(d.fullname, '')) NOT IN ('', '-', 'ว่าง', 'อัตราว่าง', 'ตำแหน่งว่าง')
          AND TRIM(COALESCE(d.fullname, '')) NOT LIKE 'อัตราว่าง%'
          AND TRIM(COALESCE(d.fullname, '')) NOT LIKE 'ตำแหน่งว่าง%'
          AND TRIM(COALESCE(d.personnel_type, 'ข้าราชการ')) IN ('', 'ข้าราชการ', 'ลูกจ้างประจำ')
        ORDER BY CASE WHEN d.sml_seq > 0 THEN d.sml_seq ELSE 999999 END ASC,
                 TRIM(COALESCE(NULLIF(TRIM(d.fullname), ''), m.nname, '')) ASC,
                 d.cid ASC;
      `);

      const effectiveMaskCidBudget = resolveEffectiveMaskCid(auth, body, url);
      const rows = sortPersonnelForReport(filterActivePersonnelForExport((qRows.rows || []).map((r) => ({
        ...r,
        hname: normalizeHospitalShortPrefix(r.hname || ''),
        person_hosp1: normalizeHospitalShortPrefix(r.person_hosp1 || ''),
        cid: effectiveMaskCidBudget ? maskCidPdpa(r.cid) : cleanCid13(r.cid),
        fullname: normalizeSpaces(r.fullname || r.tbmain_nname || ''),
        position_no: formatPositionNumber(r.position_no || ''),
        sml_seq: Number(r.sml_seq || 0),
        first_appoint_date: formatThaiDateISO(r.first_appoint_date || ''),
        transfer_date: formatThaiDateISO(r.transfer_date || ''),
        salary: Number(r.salary || 0),
        allowance: Number(r.allowance || 0),
        position_allowance: Number(r.position_allowance || 0),
        pts_allowance: Number(r.pts_allowance || 0),
        psr_allowance: Number(r.psr_allowance || 0),
        house_rent: Number(r.house_rent || 0),
        child_tuition: Number(r.child_tuition || 0),
        gpf_member: normalizeGpfMemberValue(r.gpf_member),
        gpf_amount: Number(r.gpf_amount || 0),
        ch11_allowance: Number(r.ch11_allowance || 0),
        child1_tuition: Number(r.child1_tuition || 0),
        child2_tuition: Number(r.child2_tuition || 0),
        child3_tuition: Number(r.child3_tuition || 0)
      }))));

      const todayIso = new Date(Date.now() + (7 * 60 * 60 * 1000)).toISOString().slice(0, 10);
      const filenameCivil = `755VKรพสต_คำนวณเงินเดือน_${todayIso}_ข้าราชการ_ลูกจ้างประจำ.xlsx`;
      const filenameTemp = `755VKรพสต_คำนวณเงินเดือน_${todayIso}_พกส_ลูกจ้างชั่วคราว.xlsx`;

      // ดึงข้อมูลไฟล์ที่ 2: พ.ก.ส. (ประเภท 3) และลูกจ้างชั่วคราวเงินบำรุง (ประเภท 4) แยกออกชัดเจน
      const qTempBudget = await db.query(`
        SELECT d.seq_no, d.sml_seq, d.sml_size, COALESCE(NULLIF(TRIM(d.facility_size), ''), d.sml_size, 'M') AS facility_size,
               d.hname, d.cid, d.bank_account, d.fullname,
               d.personnel_type, d.contract_type, d.wage_pay_type, d.contract_start_date, d.contract_end_date,
               d.position_no, d.current_position, d.current_level, d.work_group,
               d.edu_degree, d.edu_major, d.salary, d.pts_allowance, d.ch11_allowance, d.total_income,
               d.phone, d.email, d.employment_status,
               COALESCE(m.nname, '') AS tbmain_nname,
               COALESCE(m.nobank, '') AS tbmain_nobank
        FROM personnel_data70 d
        LEFT JOIN tbmain m ON REPLACE(TRIM(d.cid), '-', '') COLLATE utf8_general_ci = REPLACE(TRIM(m.idno), '-', '') COLLATE utf8_general_ci
        WHERE TRIM(COALESCE(d.employment_status, '')) NOT IN ('เสียชีวิต', 'ย้ายไปต่างจังหวัด', 'ย้ายไปหน่วยงานอื่น', 'เกษียณอายุ')
          AND UPPER(TRIM(d.cid)) NOT LIKE 'VAC%'
          AND TRIM(COALESCE(d.fullname, '')) NOT IN ('', '-', 'ว่าง', 'อัตราว่าง', 'ตำแหน่งว่าง')
          AND (
            d.personnel_type LIKE '%พนักงานกระทรวง%'
            OR d.personnel_type LIKE '%พ.ก.ส%'
            OR d.personnel_type LIKE '%ลูกจ้างชั่วคราว%'
            OR d.personnel_type LIKE '%เงินบำรุง%'
          )
        ORDER BY CASE WHEN d.sml_seq > 0 THEN d.sml_seq ELSE 999999 END ASC,
                 TRIM(COALESCE(NULLIF(TRIM(d.fullname), ''), m.nname, '')) ASC,
                 d.cid ASC;
      `);

      const tempRows = (qTempBudget.rows || []).map((r) => {
        const sal = Number(r.salary || 0) || 0;
        const pts = Number(r.pts_allowance || 0) || 0;
        const ch11 = Number(r.ch11_allowance || 0) || 0;
        const sso = sal > 0 ? Math.min(750, Math.round(sal * 0.05)) : 0;
        const effSize = String(r.facility_size || r.sml_size || 'M').trim().toUpperCase();
        const pnoClean = formatPositionNumber(r.position_no || '');
        const bankRaw = String(r.bank_account || r.tbmain_nobank || '').trim();
        return {
          sml_seq: Number(r.sml_seq || 0),
          sml_size: ['S', 'M', 'L'].includes(effSize) ? effSize : 'M',
          hname: normalizeSpaces(r.hname || '') || '-',
          cid: effectiveMaskCidBudget ? maskCidPdpa(r.cid) : cleanCid13(r.cid),
          bank_account: bankRaw || '-',
          fullname: normalizeSpaces(r.fullname || r.tbmain_nname || '') || '-',
          personnel_type: normalizePersonnelType(r.personnel_type, r.current_position),
          contract_type: normalizeSpaces(r.contract_type || '') || '-',
          wage_pay_type: normalizeSpaces(r.wage_pay_type || '') || '-',
          contract_start_date: formatThaiDateISO(r.contract_start_date || '') || '-',
          contract_end_date: formatThaiDateISO(r.contract_end_date || '') || '-',
          current_position: normalizeSpaces(r.current_position || '') || '-',
          current_level: normalizeSpaces(r.current_level || '') || '-',
          work_group: normalizeSpaces(r.work_group || '') || '-',
          position_no: pnoClean || '-',
          edu_degree: normalizeSpaces(r.edu_degree || '') || '-',
          salary: sal,
          pts_allowance: pts,
          ch11_allowance: ch11,
          sso_amount: sso,
          total_income: sal + pts + ch11,
          phone: normalizeSpaces(r.phone || '') || '-',
          email: normalizeSpaces(r.email || '') || '-'
        };
      });

      const actorDisplayName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
      await writeAuditLog(db, {
        actorCid: auth.adminCid,
        actorName: actorDisplayName,
        actorRole: auth.status?.role || 'admin',
        actionType: 'BACKUP_DATABASE',
        targetCid: 'BATCH',
        targetName: filenameCivil,
        changedFields: `ส่งออกแบบฟอร์มคำนวณเงินเดือน (รพ.สต.) แยก 2 ประเภท | ข้าราชการ/ลูกจ้างประจำ: ${rows.length} คน | พ.ก.ส./ลูกจ้างชั่วคราว: ${tempRows.length} คน`,
        ipAddress: clientIp
      });

      db.close();
      return new Response(JSON.stringify({
        success: true,
        filename: filenameCivil,
        filename_civil: filenameCivil,
        filename_temp: filenameTemp,
        total_rows: rows.length,
        total_temp_rows: tempRows.length,
        rows,
        temp_rows: tempRows
      }), { headers: corsHeaders });
    }

    // ========================================================================
    // 15. ระบบวางแผนกรอบอัตรากำลังและจัดคนลงสู่ตำแหน่ง (manpower_framework)
    //     รองรับ 133 รพ.สต. เชื่อมโยง personnel_data70 & tbmain + Audit Log
    // ========================================================================
    if (action === 'get_manpower_framework') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureManpowerFrameworkTable(db);
      await ensureManpowerReplacedPositionsTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const smlSeq = Number(body.sml_seq || url.searchParams.get('sml_seq') || 1) || 1;
      const hnameParam = normalizeSpaces(body.hname || url.searchParams.get('hname') || '');
      const includePersonnel = Boolean(body.include_personnel);

      const qSlots = await db.query(`
        SELECT f.id, f.sml_seq, f.hname, f.work_group, f.slot_order,
               f.old_position_no, f.new_position_no, f.framework_position, f.framework_level,
               f.assigned_cid, f.acting_note, f.remark, COALESCE(f.is_custom_slot, 0) AS is_custom_slot,
               DATE_FORMAT(f.updated_at, '%Y-%m-%d %H:%i:%s') AS updated_at,
               COALESCE(d.fullname, '') AS person_fullname,
               COALESCE(d.current_position, '') AS person_position,
               COALESCE(d.current_level, '') AS person_level,
               COALESCE(d.edu_degree, '') AS person_edu_degree,
               COALESCE(d.salary, 0) AS person_salary,
               COALESCE(d.position_allowance, 0) AS person_position_allowance,
               COALESCE(d.allowance, 0) AS person_allowance,
               COALESCE(d.pts_allowance, 0) AS person_pts_allowance,
               COALESCE(d.psr_allowance, 0) AS person_psr_allowance,
               COALESCE(d.ch11_allowance, 0) AS person_ch11_allowance,
               COALESCE(d.total_income, 0) AS person_total_income,
               COALESCE(d.hname, '') AS person_hname,
               COALESCE(d.work_group, '') AS person_work_group,
               COALESCE(d.position_no, '') AS person_position_no,
               COALESCE(d.employment_status, '') AS person_employment_status,
               COALESCE(d.employment_status_date, '') AS person_employment_status_date,
               COALESCE(d.employment_status_note, '') AS person_employment_status_note
        FROM manpower_framework f
        LEFT JOIN personnel_data70 d
          ON TRIM(f.assigned_cid) COLLATE utf8_general_ci = TRIM(d.cid) COLLATE utf8_general_ci
          AND TRIM(f.assigned_cid) <> ''
        WHERE f.sml_seq = ${smlSeq}
        ORDER BY FIELD(f.work_group, 'ผอ.รพ.สต.', 'กลุ่มบริหารสาธารณสุข', 'กลุ่มส่งเสริมป้องกันควบคุมโรค', 'กลุ่มเวชปฏิบัติครอบครัว'),
                 f.slot_order ASC, f.id ASC;
      `);

      // ดึงรายการที่ถูกผูกไว้แล้วทั่วทั้ง 133 รพ.สต. เพื่อป้องกันผูกคนซ้ำ 2 ตำแหน่ง
      const qAllAssigned = await db.query(`
        SELECT f.assigned_cid AS cid, f.sml_seq, f.hname, f.work_group, f.slot_order,
               f.new_position_no, f.old_position_no, f.framework_position,
               COALESCE(d.fullname, '') AS fullname
        FROM manpower_framework f
        LEFT JOIN personnel_data70 d
          ON TRIM(f.assigned_cid) COLLATE utf8_general_ci = TRIM(d.cid) COLLATE utf8_general_ci
        WHERE f.assigned_cid IS NOT NULL AND TRIM(f.assigned_cid) <> '';
      `);

      // ดึงบุคลากรจริงของ รพ.สต. นี้จาก personnel_data70 (Web-First Single Source of Truth #057)
      const hospCond = hnameParam
        ? `(sml_seq = ${smlSeq} OR TRIM(hname) COLLATE utf8_general_ci = ${sqlEsc(hnameParam)} COLLATE utf8_general_ci)`
        : `sml_seq = ${smlSeq}`;
      const qLocalStaff = await db.query(`
        SELECT cid, sml_seq, sml_size, facility_size, hname, fullname, current_position, current_level,
               work_group, position_no, personnel_type, edu_degree, salary, position_allowance, allowance,
               pts_allowance, psr_allowance, ch11_allowance, total_income,
               COALESCE(employment_status, '') AS employment_status,
               COALESCE(employment_status_date, '') AS employment_status_date,
               COALESCE(employment_status_note, '') AS employment_status_note
        FROM personnel_data70
        WHERE ${hospCond}
        ORDER BY CASE WHEN work_group LIKE '%ผอ%' THEN 0 ELSE 1 END ASC, seq_no ASC, fullname ASC;
      `);

      let allPersonnel = undefined;
      if (includePersonnel) {
        const qAllP = await db.query(`
          SELECT cid, sml_seq, sml_size, facility_size, hname, fullname, current_position, current_level,
                 work_group, position_no, personnel_type, edu_degree, salary, position_allowance, allowance,
                 pts_allowance, psr_allowance, ch11_allowance, total_income,
                 COALESCE(employment_status, '') AS employment_status,
                 COALESCE(employment_status_date, '') AS employment_status_date,
                 COALESCE(employment_status_note, '') AS employment_status_note
          FROM personnel_data70
          ORDER BY CASE WHEN sml_seq > 0 THEN sml_seq ELSE 999999 END ASC, fullname ASC;
        `);
        allPersonnel = (qAllP.rows || []).map((p) => ({
          ...p,
          cid: cleanCid13(p.cid),
          sml_seq: Number(p.sml_seq || 0),
          salary: Number(p.salary || 0),
          position_allowance: Number(p.position_allowance || 0),
          allowance: Number(p.allowance || 0),
          pts_allowance: Number(p.pts_allowance || 0),
          psr_allowance: Number(p.psr_allowance || 0),
          ch11_allowance: Number(p.ch11_allowance || 0),
          total_income: Number(p.total_income || 0)
        }));
      }

      // ยึดข้อมูลตั้งต้นจากตาราง personnel_data70 เป็นหลัก 100% (Web-First Single Source of Truth #057)
      // ใช้ manpower_framework เป็นเพียงข้อมูลเสริม (กลุ่มงาน/รักษาการ/หมายเหตุ) ห้ามแสดงแถวอัตราว่างจำลอง 55-1-06-xxxx-xxx / รอออกเลขตำแหน่งใหม่
      const localStaffAll = (qLocalStaff.rows || []).map((p) => ({
        ...p,
        cid: cleanCid13(p.cid),
        raw_cid: String(p.cid || '').trim(),
        sml_seq: Number(p.sml_seq || 0),
        salary: Number(p.salary || 0),
        position_allowance: Number(p.position_allowance || 0),
        allowance: Number(p.allowance || 0),
        pts_allowance: Number(p.pts_allowance || 0),
        psr_allowance: Number(p.psr_allowance || 0),
        ch11_allowance: Number(p.ch11_allowance || 0),
        total_income: Number(p.total_income || 0)
      }));

      // ดึงขนาดหน่วยบริการที่กำหนดถาวรใน facility_config และจำนวนช่องที่แอดมินสั่งพัก/ลดกรอบ (manual_parked_slot) (#091)
      const fcMap = await loadFacilitySizeOverridesMap(db, [smlSeq]);
      const fcOverride = fcMap.get(smlSeq) || null;
      const qReplaced = await db.query(`
        SELECT id, sml_seq, hname, sml_size, work_group,
               old_position_no, old_position_name, old_level,
               replaced_by_position, replaced_by_slot_order, replaced_by_position_no,
               replaced_by_fullname, reason, source_file,
               DATE_FORMAT(updated_at, '%Y-%m-%d %H:%i:%s') AS updated_at
        FROM manpower_replaced_positions
        WHERE sml_seq = ${smlSeq}
        ORDER BY replaced_by_slot_order ASC, id ASC;
      `);
      const manualParkedByGroup = {};
      let manualParkedTotal = 0;
      for (const rp of (qReplaced.rows || [])) {
        if (String(rp.source_file || '').trim() === 'manual_parked_slot') {
          const rWg = normalizeFrameworkWorkGroup(rp.work_group || '');
          manualParkedByGroup[rWg] = (manualParkedByGroup[rWg] || 0) + 1;
          manualParkedTotal++;
        }
      }

      const rawMfRows = qSlots.rows || [];
      const webFirst = buildWebFirstSlotsForHospital(qLocalStaff.rows || [], rawMfRows, hnameParam, smlSeq, {
        overrideSize: fcOverride ? fcOverride.sml_size : '',
        manualParkedByGroup
      });
      const slots = webFirst.slots.map((sl) => {
        const out = { ...sl };
        delete out.d70_row;
        return out;
      });
      const customSlotsCount = slots.filter((s) => isCustomManpowerSlotRow(s)).length;

      const d70ActiveCount = webFirst.activePeople.length;
      const d70VacantCount = Math.max(0, webFirst.realVacantRows.length - (webFirst.excessVacCidsToDelete || []).length);
      const mfOccupiedCount = slots.filter((s) => s.assigned_cid && s.assigned_cid.length === 13).length;
      const mfVacantCount = slots.length - mfOccupiedCount;
      const dbMfHasDummy = rawMfRows.some((r) => {
        if (cleanCid13(r.assigned_cid || '') || isCustomManpowerSlotRow(r)) return false;
        const pno = String(r.new_position_no || r.old_position_no || '').trim();
        return pno !== '' && isDummyOrPendingPositionNo(pno);
      });
      const isSyncedWithData70 = (
        webFirst.dummyVacantRows.length === 0 &&
        (webFirst.excessVacCidsToDelete || []).length === 0 &&
        !dbMfHasDummy &&
        rawMfRows.length === slots.length &&
        mfOccupiedCount === d70ActiveCount
      );

      // ดึงทะเบียนเลขตำแหน่งเดิมที่ถูกปรับเปลี่ยน / พักไว้รอขอใช้ในอนาคต (กล่องพักข้อมูลด้านล่างสุดของผัง — #060/#064/#091)
      const replacedList = (qReplaced.rows || []).map((rp) => ({
        ...rp,
        id: Number(rp.id || 0),
        sml_seq: Number(rp.sml_seq || smlSeq),
        replaced_by_slot_order: Number(rp.replaced_by_slot_order || 0)
      }));
      const seenReplacedPosKeys = new Set(replacedList.map((rp) => normalizePositionNoKey(rp.old_position_no || '')));
      for (const av of (webFirst.archivedVacantSlots || [])) {
        const pk = normalizePositionNoKey(av.old_position_no || '');
        if (pk && !seenReplacedPosKeys.has(pk)) {
          seenReplacedPosKeys.add(pk);
          replacedList.push({ id: 0, ...av, updated_at: '' });
        }
      }

      db.close();
      return new Response(JSON.stringify({
        success: true,
        sml_seq: smlSeq,
        facility_size: webFirst.smlSize,
        is_size_overridden: Boolean(fcOverride),
        standard_quota: webFirst.expectedQuota,
        custom_slots_count: customSlotsCount,
        manual_parked_count: manualParkedTotal,
        web_first: true,
        is_saved: slots.length > 0,
        slots,
        replaced_positions: replacedList,
        sync_status: {
          d70_active_count: d70ActiveCount,
          d70_vacant_count: d70VacantCount,
          d70_total_count: d70ActiveCount + d70VacantCount,
          mf_total_count: slots.length,
          mf_expected_quota: webFirst.expectedQuota,
          mf_occupied_count: mfOccupiedCount,
          mf_vacant_count: mfVacantCount,
          mf_raw_db_count: rawMfRows.length,
          dummy_vacant_count_in_db: webFirst.dummyVacantRows.length + (webFirst.excessVacCidsToDelete || []).length + (dbMfHasDummy ? 1 : 0),
          deduped_vacant_count: webFirst.dedupedVacantCount || 0,
          filled_quota_slots_count: webFirst.filledQuotaSlotsCount || 0,
          is_synced: isSyncedWithData70
        },
        local_staff: localStaffAll.map((p) => ({
          ...p,
          work_group: normalizeFrameworkWorkGroup(p.work_group || '')
        })),
        all_assigned: (qAllAssigned.rows || []).map((a) => ({
          ...a,
          cid: cleanCid13(a.cid),
          sml_seq: Number(a.sml_seq || 0),
          slot_order: Number(a.slot_order || 0)
        })),
        all_personnel: allPersonnel
      }), { headers: corsHeaders });
    }

    // ดึงข้อมูลผังโครงสร้างองค์กรแบบแบ่งช่วงสำหรับส่งออกไฟล์ Microsoft Word (.docx) ภาพรวมทุก รพ.สต. (#062)
    // ใช้ buildWebFirstSlotsForHospital ให้ได้ลำดับ 1..6 / 1..11 / 1..13 ตรงตามหน้าเว็บ 100% (ไม่รวมรายการในกล่องพักทะเบียนเลขเดิม)
    if (action === 'align_manpower_standard') {
      const dryRun = body.dry_run === true || body.dry_run === '1' || body.dry_run === 1;
      // Preview Scan (dry_run = true): Pure Read-Only Light SELECT — ห้ามรัน DDL / ALTER TABLE / CREATE TABLE / Write ใดๆ (#081)
      if (!dryRun) {
        await ensureAdminUsersTable(db);
        await ensureData70Table(db);
        await ensureManpowerFrameworkTable(db);
        await ensureManpowerReplacedPositionsTable(db);
        await ensureAdminAuditLogTable(db);
      }
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const scope = String(body.scope || 'current').trim().toLowerCase(); // 'current' | 'all_size_s' | 'all_size_m' | 'all_size_l' | 'all_size_sm' | 'all_size_all'
      const singleSeq = Number(body.sml_seq || 0) || 0;
      const explicitSeqs = Array.isArray(body.sml_seqs)
        ? Array.from(new Set(body.sml_seqs.map((n) => Number(n || 0)).filter((n) => n >= 1 && n <= 999))).sort((a, b) => a - b)
        : [];
      const seqFrom = Number(body.seq_from || 1) || 1;
      const seqTo = Number(body.seq_to || 999) || 999;

      let targetSeqs = [];
      const targetSizeFilter = scope === 'all_size_s'
        ? ['S']
        : (scope === 'all_size_m'
          ? ['M']
          : (scope === 'all_size_l'
            ? ['L']
            : (scope === 'all_size_sm'
              ? ['S', 'M']
              : (scope === 'all_size_all' ? ['S', 'M', 'L'] : []))));
      if (explicitSeqs.length > 0) {
        targetSeqs = explicitSeqs;
      } else if (targetSizeFilter.length > 0) {
        if (scope === 'all_size_all') {
          const qSeqs = await db.query(`
            SELECT DISTINCT sml_seq
            FROM personnel_data70
            WHERE sml_seq BETWEEN ${seqFrom} AND ${seqTo}
            ORDER BY sml_seq ASC;
          `);
          targetSeqs = (qSeqs.rows || []).map((r) => Number(r.sml_seq || 0)).filter((n) => n >= 1 && n <= 999);
        } else {
          const sizeInSql = targetSizeFilter.map((sz) => sqlEsc(sz)).join(',');
          const qSeqs = await db.query(`
            SELECT DISTINCT sml_seq FROM personnel_data70
            WHERE sml_seq BETWEEN ${seqFrom} AND ${seqTo}
              AND UPPER(TRIM(COALESCE(NULLIF(TRIM(facility_size), ''), sml_size, ''))) IN (${sizeInSql})
            ORDER BY sml_seq ASC;
          `);
          targetSeqs = (qSeqs.rows || []).map((r) => Number(r.sml_seq || 0)).filter((n) => n >= 1 && n <= 999);
        }
      } else if (singleSeq >= 1 && singleSeq <= 999) {
        targetSeqs = [singleSeq];
      }

      if (targetSeqs.length === 0) {
        db.close();
        return new Response(JSON.stringify({
          success: true,
          dry_run: dryRun,
          read_only_light_scan: dryRun,
          scope,
          hospitals_count: 0,
          hospitals: [],
          summary: { hospitals_count: 0, reordered_total: 0, group_changed_total: 0, vacant_level_fixed_total: 0, archived_total: 0, warning_total: 0 },
          message: 'ไม่พบ รพ.สต. ที่ตรงเงื่อนไขในช่วงที่เลือก'
        }), { headers: corsHeaders });
      }

      // Pure Read-Only Light SELECT: ดึงเฉพาะคอลัมน์ที่จำเป็นต่อการจัดเรียง S/M/L (ห้าม SELECT * 83 คอลัมน์ #081)
      const seqInSql = targetSeqs.join(',');
      const qD70 = await db.query(`
        SELECT cid, seq_no, sml_seq, sml_size, facility_size, hname, fullname,
               current_position, current_level, work_group, position_no, personnel_type,
               COALESCE(employment_status, '') AS employment_status
        FROM personnel_data70
        WHERE sml_seq IN (${seqInSql})
        ORDER BY sml_seq ASC, seq_no ASC, fullname ASC;
      `);
      let qMf;
      const mfSelectSql = `
        SELECT id, sml_seq, hname, work_group, slot_order,
               old_position_no, new_position_no, framework_position, framework_level,
               assigned_cid, acting_note, remark, COALESCE(is_custom_slot, 0) AS is_custom_slot
        FROM manpower_framework
        WHERE sml_seq IN (${seqInSql})
        ORDER BY sml_seq ASC, slot_order ASC, id ASC;
      `;
      try {
        qMf = await db.query(mfSelectSql);
      } catch (mfErr) {
        if (/Unknown column.*is_custom_slot/i.test(String(mfErr && mfErr.message || ''))) {
          _ensuredTablesCache.manpower = false;
          await ensureManpowerFrameworkTable(db);
          qMf = await db.query(mfSelectSql);
        } else {
          throw mfErr;
        }
      }
      const fcAlignMap = await loadFacilitySizeOverridesMap(db, targetSeqs);

      const d70BySeq = new Map();
      const mfBySeq = new Map();
      for (const r of (qD70.rows || [])) {
        const s = Number(r.sml_seq || 0);
        if (!d70BySeq.has(s)) d70BySeq.set(s, []);
        d70BySeq.get(s).push(r);
      }
      for (const r of (qMf.rows || [])) {
        const s = Number(r.sml_seq || 0);
        if (!mfBySeq.has(s)) mfBySeq.set(s, []);
        mfBySeq.get(s).push(r);
      }

      const plans = [];
      const summary = {
        hospitals_count: 0,
        reordered_total: 0,
        group_changed_total: 0,
        vacant_level_fixed_total: 0,
        archived_total: 0,
        warning_total: 0
      };

      for (const seq of targetSeqs) {
        const fcOv = fcAlignMap.get(seq) || null;
        const plan = alignHospitalToStandardStructure(
          d70BySeq.get(seq) || [],
          mfBySeq.get(seq) || [],
          seq === singleSeq ? String(body.hname || '') : '',
          seq,
          { overrideSize: fcOv ? fcOv.sml_size : '' }
        );
        if (targetSizeFilter.length > 0 && !targetSizeFilter.includes(plan.sml_size)) continue;
        plans.push(plan);
        summary.hospitals_count++;
        summary.reordered_total += plan.stats.reordered_count;
        summary.group_changed_total += plan.stats.group_changed_count;
        summary.vacant_level_fixed_total += plan.stats.vacant_level_fixed_count;
        summary.archived_total += plan.stats.archived_count;
        summary.warning_total += plan.stats.warning_count;
      }

      if (!dryRun && plans.length > 0) {
        const committedSeqs = plans.map((p) => p.sml_seq);
        const STD_ALIGN_MAX_BATCH_SIZE = 40; // จำกัดไม่เกิน 40 รายการ/คำสั่งต่อ 1 ชุดย่อย ป้องกัน Parameter Limit / Packet Timeout (#078)
        const chunkArr40 = (arr) => {
          const out = [];
          for (let i = 0; i < arr.length; i += STD_ALIGN_MAX_BATCH_SIZE) {
            out.push(arr.slice(i, i + STD_ALIGN_MAX_BATCH_SIZE));
          }
          return out;
        };

        await db.query('START TRANSACTION;');
        try {
          // 1) เคลียร์โครงสร้างเดิมของ รพ.สต. ที่จะบันทึกใน manpower_framework ก่อนเสมอ เพื่อป้องกัน Unique Constraint ระหว่างสลับช่องตำแหน่ง
          for (const seqChunk of chunkArr40(committedSeqs)) {
            await db.query(`DELETE FROM manpower_framework WHERE sml_seq IN (${seqChunk.join(',')});`);
          }

          const mfInsertVals = [];
          const d70WgUpdateMap = new Map(); // cid -> wg (กัน cid ซ้ำใน CASE)
          const d70VacLvlUpdateMap = new Map(); // cid -> lvl (กัน cid ซ้ำใน CASE)
          const d70VacDeletes = new Set();
          const allArchived = [];

          for (const plan of plans) {
            for (const c of (plan.vac_cids_to_delete || [])) d70VacDeletes.add(c);
            for (const rp of (plan.archived_vacants || [])) allArchived.push(rp);
            for (const sl of plan.slots) {
              mfInsertVals.push(`(
                ${plan.sml_seq}, ${sqlEsc(plan.hname)}, ${sqlEsc(sl.work_group)}, ${sl.slot_order},
                ${sqlEsc(sl.old_position_no || '')}, ${sqlEsc(sl.new_position_no || '')},
                ${sqlEsc(sl.framework_position)}, ${sqlEsc(sl.framework_level)},
                ${sqlEsc(sl.assigned_cid || '')}, ${sqlEsc(sl.acting_note || '')}, ${sqlEsc(sl.remark || '')},
                ${isCustomManpowerSlotRow(sl) ? 1 : 0}
              )`);
              if (sl.d70_row && sl.d70_row.cid) {
                const rowCid = String(sl.d70_row.cid).trim();
                const origWg = normalizeSpaces(sl.d70_row.work_group || '');
                if (origWg !== sl.work_group) {
                  d70WgUpdateMap.set(rowCid, sl.work_group);
                }
                // ปรับ current_level เฉพาะแถวอัตราว่าง (คนครองตำแหน่งคงระดับจริงตาม Non-Downgrade Rule เสมอ!)
                if (sl.is_vacant && normalizeSpaces(sl.d70_row.current_level || '') !== sl.framework_level) {
                  d70VacLvlUpdateMap.set(rowCid, sl.framework_level);
                }
              }
            }
          }

          // INSERT โครงสร้างใหม่ลง manpower_framework แบ่งชุดย่อยไม่เกิน 40 แถวต่อ 1 Batch Call
          for (const valChunk of chunkArr40(mfInsertVals)) {
            await db.query(`
              INSERT INTO manpower_framework (
                sml_seq, hname, work_group, slot_order,
                old_position_no, new_position_no, framework_position, framework_level,
                assigned_cid, acting_note, remark, is_custom_slot
              ) VALUES ${valChunk.join(',')};
            `);
          }

          // 2) Batch UPDATE work_group ใน personnel_data70 แบ่งชุดย่อยไม่เกิน 40 รายการต่อรอบ
          const d70WgUpdates = Array.from(d70WgUpdateMap.entries()).map(([cid, wg]) => ({ cid, wg }));
          for (const wgChunk of chunkArr40(d70WgUpdates)) {
            const caseWg = wgChunk.map((u) => `WHEN ${sqlEsc(u.cid)} THEN ${sqlEsc(u.wg)}`).join(' ');
            const inCids = wgChunk.map((u) => sqlEsc(u.cid)).join(',');
            await db.query(`
              UPDATE personnel_data70
              SET work_group = CASE cid ${caseWg} ELSE work_group END
              WHERE cid IN (${inCids});
            `);
          }

          // 3) Batch UPDATE current_level เฉพาะแถวอัตราว่างใน personnel_data70 แบ่งชุดย่อยไม่เกิน 40 รายการต่อรอบ
          const d70VacLvlUpdates = Array.from(d70VacLvlUpdateMap.entries()).map(([cid, lvl]) => ({ cid, lvl }));
          for (const lvlChunk of chunkArr40(d70VacLvlUpdates)) {
            const caseLvl = lvlChunk.map((u) => `WHEN ${sqlEsc(u.cid)} THEN ${sqlEsc(u.lvl)}`).join(' ');
            const inCids = lvlChunk.map((u) => sqlEsc(u.cid)).join(',');
            await db.query(`
              UPDATE personnel_data70
              SET current_level = CASE cid ${caseLvl} ELSE current_level END
              WHERE cid IN (${inCids});
            `);
          }

          // 4) Batch DELETE แถวอัตราว่างส่วนเกิน/จำลองที่ถูกย้ายเข้ากล่องพักแล้ว (ห้ามลบคนจริง!) แบ่งชุดไม่เกิน 40 รายการ
          const safeVacDel = Array.from(d70VacDeletes).filter((c) => c.toUpperCase().startsWith('VAC'));
          for (const delChunk of chunkArr40(safeVacDel)) {
            await db.query(`
              DELETE FROM personnel_data70
              WHERE cid IN (${delChunk.map((c) => sqlEsc(c)).join(',')})
                AND sml_seq IN (${committedSeqs.join(',')});
            `);
          }

          // 5) Batch INSERT เลขตำแหน่งว่างที่ถูกพักลงกล่องพัก manpower_replaced_positions แบ่งชุดไม่เกิน 40 แถว
          if (allArchived.length > 0) {
            const qExArch = await db.query(`
              SELECT sml_seq, old_position_no FROM manpower_replaced_positions
              WHERE sml_seq IN (${committedSeqs.join(',')});
            `);
            const existingArchKeys = new Set(
              (qExArch.rows || []).map((r) => `${Number(r.sml_seq || 0)}::${normalizePositionNoKey(r.old_position_no || '')}`)
            );
            const archVals = [];
            for (const rp of allArchived) {
              const k = `${rp.sml_seq}::${normalizePositionNoKey(rp.old_position_no || '')}`;
              if (existingArchKeys.has(k)) continue;
              existingArchKeys.add(k);
              archVals.push(`(
                ${rp.sml_seq}, ${sqlEsc(rp.hname)}, ${sqlEsc(rp.sml_size)}, ${sqlEsc(rp.work_group)},
                ${sqlEsc(rp.old_position_no)}, ${sqlEsc(rp.old_position_name)}, ${sqlEsc(rp.old_level)},
                ${sqlEsc(rp.replaced_by_position)}, ${Number(rp.replaced_by_slot_order || 0)},
                ${sqlEsc(rp.replaced_by_position_no)}, ${sqlEsc(rp.replaced_by_fullname)},
                ${sqlEsc(rp.reason)}, ${sqlEsc(rp.source_file || 'standard_align_size_s')}
              )`);
            }
            for (const archChunk of chunkArr40(archVals)) {
              await db.query(`
                INSERT INTO manpower_replaced_positions (
                  sml_seq, hname, sml_size, work_group,
                  old_position_no, old_position_name, old_level,
                  replaced_by_position, replaced_by_slot_order, replaced_by_position_no,
                  replaced_by_fullname, reason, source_file
                ) VALUES ${archChunk.join(',')};
              `);
            }
          }

          await db.query('COMMIT;');
        } catch (txErr) {
          try { await db.query('ROLLBACK;'); } catch (_) {}
          const realErrMsg = String(txErr?.message || txErr || 'Unknown database error').slice(0, 400);
          console.error('[align_manpower_standard] TX Error:', realErrMsg);
          db.close();
          return new Response(JSON.stringify({
            success: false,
            code: 'ALIGN_STANDARD_DB_ERROR',
            db_error: realErrMsg,
            failed_seqs: committedSeqs,
            message: `บันทึกจัดเรียงมาตรฐานไม่สำเร็จ (รพ.สต. ลำดับ ${committedSeqs.join(', ')}): ${realErrMsg}`
          }), { status: 500, headers: corsHeaders });
        }

        try {
          const actorName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
          await writeAuditLog(db, {
            actorCid: auth.adminCid,
            actorName,
            actorRole: auth.status?.role || 'admin',
            actionType: scope === 'all_size_l'
              ? 'ALIGN_MANPOWER_STANDARD_SIZE_L'
              : (scope === 'all_size_all'
                ? 'ALIGN_MANPOWER_STANDARD_ALL_SML'
                : (scope === 'all_size_m'
                  ? 'ALIGN_MANPOWER_STANDARD_SIZE_M'
                  : (scope === 'all_size_sm' ? 'ALIGN_MANPOWER_STANDARD_SIZE_SM' : 'ALIGN_MANPOWER_STANDARD_SIZE_S'))),
            targetCid: explicitSeqs.length > 0
              ? `SEQ_${explicitSeqs.join('_')}`.slice(0, 50)
              : (targetSizeFilter.length > 0 ? `${scope.toUpperCase()}_${seqFrom}_${seqTo}` : `SEQ_${singleSeq}`),
            targetName: `ตรวจสอบและจัดเรียงตำแหน่งตามเกณฑ์มาตรฐาน (${plans.length} รพ.สต.)`,
            changedFields: `scope=${scope} | จัดเรียง/เปลี่ยนกลุ่ม=${summary.reordered_total} | ปรับระดับอัตราว่าง(ปง./ชง.,ปก./ชก.)=${summary.vacant_level_fixed_total} | พักเลขว่างส่วนเกิน=${summary.archived_total} | คำเตือนนอกเกณฑ์=${summary.warning_total} | รพ.สต.=${plans.map((p) => p.sml_seq).join(',')}`.slice(0, 1000),
            ipAddress: clientIp
          });
        } catch (auditErr) {
          console.error('[align_manpower_standard] Audit log warning:', auditErr?.message || String(auditErr));
        }
      }

      db.close();
      return new Response(JSON.stringify({
        success: true,
        dry_run: dryRun,
        read_only_light_scan: dryRun,
        scope,
        hospitals_count: plans.length,
        summary,
        hospitals: plans.map((p) => ({
          sml_seq: p.sml_seq,
          hname: p.hname,
          sml_size: p.sml_size,
          is_size_s: p.is_size_s,
          expected_quota: p.expected_quota,
          stats: p.stats,
          warnings: p.warnings,
          archived_vacants: p.archived_vacants,
          slots: p.slots.map((sl) => ({
            slot_order: sl.slot_order,
            work_group: sl.work_group,
            framework_position: sl.framework_position,
            framework_level: sl.framework_level,
            new_position_no: sl.new_position_no,
            assigned_cid: sl.assigned_cid,
            person_fullname: sl.person_fullname,
            is_vacant: Boolean(sl.is_vacant),
            in_spec: sl._in_spec !== false,
            prev_order: sl._prev_order || null,
            prev_work_group: sl._prev_work_group || '',
            prev_level: sl._prev_level || '',
            level_changed: Boolean(sl._level_changed),
            group_changed: Boolean(sl._group_changed),
            order_changed: Boolean(sl._order_changed)
          }))
        })),
        message: dryRun
          ? `ตรวจสอบเสร็จสิ้น ${plans.length} รพ.สต. (จัดเรียงใหม่ ${summary.reordered_total} ช่อง | ปรับระดับอัตราว่าง ${summary.vacant_level_fixed_total} ช่อง | พักเลขว่างส่วนเกิน ${summary.archived_total} รายการ | คำเตือน ${summary.warning_total} รายการ)`
          : `บันทึกการจัดเรียงตามเกณฑ์มาตรฐานสำเร็จ ${plans.length} รพ.สต. ทั้งใน manpower_framework และ personnel_data70 เรียบร้อยแล้ว!`
      }), { headers: corsHeaders });
    }

    // Pure Read-Only Light Chunked Endpoint สำหรับรายงาน "บัญชีรายชื่อบุคลากรและกรอบอัตรากำลัง สอน./รพ.สต. แยกรายหน่วยบริการตามขนาด S / M / L (แบบสำรวจ 21 คอลัมน์)" (#084)
    // - ห้ามรัน DDL / ensure*Table / Write ใน Endpoint อ่านข้อมูลนี้ และดึงเฉพาะคอลัมน์จำเป็น (~19 คอลัมน์) ผ่าน sml_seqs แบบแบ่งชุด
    if (action === 'get_sml_survey_21col_chunk') {
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const explicitSeqs = Array.isArray(body.sml_seqs)
        ? Array.from(new Set(body.sml_seqs.map((n) => Number(n || 0)).filter((n) => n >= 1 && n <= 999))).sort((a, b) => a - b)
        : [];
      const seqFrom = Number(body.seq_from || 1) || 1;
      const seqTo = Number(body.seq_to || 999) || 999;
      const whereSeqSql = explicitSeqs.length > 0
        ? `sml_seq IN (${explicitSeqs.join(',')})`
        : `sml_seq BETWEEN ${seqFrom} AND ${seqTo}`;

      // Pure Read-Only Light SELECT (Zero DDL, Zero SELECT * 83 คอลัมน์; lazy-migrate once if transfer_type column missing)
      const surveyD70Sql = `
        SELECT cid, seq_no, sml_seq, sml_size, facility_size, hname, fullname,
               current_position, current_level, work_group, position_no, position_history,
               personnel_type, contract_type, wage_pay_type, transfer_date, first_appoint_date, transfer_type,
               COALESCE(employment_status, '') AS employment_status,
               COALESCE(employment_status_note, '') AS employment_status_note
        FROM personnel_data70
        WHERE ${whereSeqSql}
        ORDER BY sml_seq ASC, seq_no ASC, fullname ASC;
      `;
      let qD70;
      try {
        qD70 = await db.query(surveyD70Sql);
      } catch (surveyErr) {
        if (/Unknown column.*transfer_type/i.test(String(surveyErr && surveyErr.message || ''))) {
          _ensuredTablesCache.data70 = false;
          await ensureData70Table(db);
          qD70 = await db.query(surveyD70Sql);
        } else {
          throw surveyErr;
        }
      }
      let mfRows = [];
      const surveyMfSql = `
        SELECT id, sml_seq, hname, work_group, slot_order,
               old_position_no, new_position_no, framework_position, framework_level,
               assigned_cid, acting_note, remark, COALESCE(is_custom_slot, 0) AS is_custom_slot
        FROM manpower_framework
        WHERE ${whereSeqSql}
        ORDER BY sml_seq ASC, slot_order ASC, id ASC;
      `;
      try {
        const qMf = await db.query(surveyMfSql);
        mfRows = qMf.rows || [];
      } catch (mfErr) {
        if (/Unknown column.*is_custom_slot/i.test(String(mfErr && mfErr.message || ''))) {
          try {
            _ensuredTablesCache.manpower = false;
            await ensureManpowerFrameworkTable(db);
            const qMfRetry = await db.query(surveyMfSql);
            mfRows = qMfRetry.rows || [];
          } catch (_) {}
        }
      }
      const fcSurveyMap = await loadFacilitySizeOverridesMap(db, explicitSeqs.length > 0 ? explicitSeqs : []);

      const parkedKeysBySeq = new Map();
      const manualParkedBySeqGroup = new Map();
      try {
        const qParked = await db.query(`
          SELECT sml_seq, work_group, old_position_no, source_file
          FROM manpower_replaced_positions
          WHERE ${whereSeqSql};
        `);
        for (const pr of (qParked.rows || [])) {
          const s = Number(pr.sml_seq || 0);
          if (!s) continue;
          const pk = normalizePositionNoKey(pr.old_position_no || '');
          if (pk) {
            if (!parkedKeysBySeq.has(s)) parkedKeysBySeq.set(s, new Set());
            parkedKeysBySeq.get(s).add(pk);
          }
          if (String(pr.source_file || '').trim() === 'manual_parked_slot') {
            if (!manualParkedBySeqGroup.has(s)) manualParkedBySeqGroup.set(s, {});
            const wgP = normalizeFrameworkWorkGroup(pr.work_group || '');
            manualParkedBySeqGroup.get(s)[wgP] = (manualParkedBySeqGroup.get(s)[wgP] || 0) + 1;
          }
        }
      } catch (_) {}

      const d70BySeq = new Map();
      const mfBySeq = new Map();
      const seqSet = new Set(explicitSeqs);
      for (const r of (qD70.rows || [])) {
        const s = Number(r.sml_seq || 0);
        if (s < 1 || s > 999) continue;
        seqSet.add(s);
        if (!d70BySeq.has(s)) d70BySeq.set(s, []);
        d70BySeq.get(s).push(r);
      }
      for (const r of mfRows) {
        const s = Number(r.sml_seq || 0);
        if (s < 1 || s > 999) continue;
        seqSet.add(s);
        if (!mfBySeq.has(s)) mfBySeq.set(s, []);
        mfBySeq.get(s).push(r);
      }

      const sortedSeqs = Array.from(seqSet).sort((a, b) => a - b);
      const hospitalsOut = [];

      for (const seq of sortedSeqs) {
        const dList = d70BySeq.get(seq) || [];
        const mList = mfBySeq.get(seq) || [];
        if (dList.length === 0 && mList.length === 0) continue;

        const dByCid = new Map();
        const extraTempStaff = [];
        for (const r of dList) {
          const c13 = cleanCid13(r.cid || '');
          if (c13.length === 13) dByCid.set(c13, r);
          const pType = normalizePersonnelType(r.personnel_type, r.current_position);
          if (isTempMaintenanceType(pType) && !isSeparatedStatusValue(r.employment_status) && !isVacantPersonnelRow(r)) {
            extraTempStaff.push({
              cid: c13,
              fullname: normalizeSpaces(r.fullname || ''),
              personnel_type: pType,
              contract_type: normalizeSpaces(r.contract_type || ''),
              wage_pay_type: normalizeSpaces(r.wage_pay_type || ''),
              current_position: normalizeSpaces(r.current_position || ''),
              current_level: normalizeSpaces(r.current_level || ''),
              work_group: normalizeWorkGroupNullable(r.work_group) || '',
              position_no: formatPositionNumber(r.position_no || ''),
              transfer_date: formatThaiDateISO(r.transfer_date || ''),
              first_appoint_date: formatThaiDateISO(r.first_appoint_date || ''),
              position_history: String(r.position_history || ''),
              employment_status_note: normalizeSpaces(r.employment_status_note || '')
            });
          }
        }

        const fcSurvey = fcSurveyMap.get(seq) || null;
        const wf = buildWebFirstSlotsForHospital(dList, mList, '', seq, {
          overrideSize: fcSurvey ? fcSurvey.sml_size : '',
          manualParkedByGroup: manualParkedBySeqGroup.get(seq) || {}
        });
        const parkedSet = parkedKeysBySeq.get(seq) || new Set();
        const filteredSlots = (wf.slots || []).filter((sl) => {
          const isVac = !(sl.assigned_cid && cleanCid13(sl.assigned_cid).length === 13);
          if (!isVac) return true;
          const pk = normalizePositionNoKey(sl.new_position_no || sl.old_position_no || '');
          return !(pk && parkedSet.has(pk));
        });

        const enrichedSlots = filteredSlots.map((sl, idx) => {
          const c13 = cleanCid13(sl.assigned_cid || '');
          const isVac = c13.length !== 13;
          const dr = (!isVac && dByCid.has(c13)) ? dByCid.get(c13) : (sl.d70_row || null);
          const pType = isVac ? '' : normalizePersonnelType(dr ? dr.personnel_type : '', sl.framework_position);
          return {
            slot_order: Number(sl.slot_order || (idx + 1)),
            work_group: normalizeWorkGroupNullable(sl.work_group) || sl.work_group || '',
            is_vacant: isVac,
            assigned_cid: isVac ? '' : c13,
            fullname: isVac ? '' : normalizeSpaces((dr && dr.fullname) || sl.person_fullname || ''),
            personnel_type: pType,
            framework_position: normalizeSpaces((!isVac && dr && dr.current_position) ? dr.current_position : (sl.framework_position || '')),
            framework_level: normalizeSpaces((!isVac && dr && dr.current_level) ? dr.current_level : (sl.framework_level || '')),
            position_no: formatPositionNumber(sl.new_position_no || sl.old_position_no || (dr ? dr.position_no : '') || ''),
            transfer_date: isVac ? '' : formatThaiDateISO((dr && dr.transfer_date) || ''),
            first_appoint_date: isVac ? '' : formatThaiDateISO((dr && dr.first_appoint_date) || ''),
            transfer_type: isVac ? '' : sanitizeData70TransferType((dr && dr.transfer_type) || ''),
            position_history: isVac ? '' : String((dr && dr.position_history) || ''),
            acting_note: normalizeSpaces(sl.acting_note || ''),
            remark: normalizeSpaces(sl.remark || (dr && dr.employment_status_note) || '')
          };
        });

        const hcResolved = resolveHoscodeFromChospital({ hname: wf.hname });
        hospitalsOut.push({
          sml_seq: seq,
          hoscode: (hcResolved && hcResolved.matched && hcResolved.hoscode) ? hcResolved.hoscode : '',
          hname: wf.hname,
          sml_size: wf.smlSize,
          expected_quota: wf.expectedQuota || (wf.smlSize === 'L' ? 14 : (wf.smlSize === 'M' ? 12 : 7)),
          slots: enrichedSlots,
          extra_temp_staff: extraTempStaff
        });
      }

      db.close();
      return new Response(JSON.stringify({
        success: true,
        read_only_light_scan: true,
        hospitals_count: hospitalsOut.length,
        hospitals: hospitalsOut
      }), { headers: corsHeaders });
    }

    // ดึงข้อมูลผังโครงสร้างองค์กรแบบแบ่งช่วงสำหรับส่งออกไฟล์ Microsoft Word (.docx) ภาพรวมทุก รพ.สต. (#062)
    // ใช้ buildWebFirstSlotsForHospital ให้ได้ลำดับ 1..6 / 1..11 / 1..13 ตรงตามหน้าเว็บ 100% (ไม่รวมรายการในกล่องพักทะเบียนเลขเดิม)
    if (action === 'get_all_manpower_org_charts') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureManpowerFrameworkTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const seqFrom = Number(body.seq_from || 1) || 1;
      const seqTo = Number(body.seq_to || 999) || 999;
      const qD70Range = await db.query(`
        SELECT cid, seq_no, sml_seq, sml_size, facility_size, hname, fullname,
               current_position, current_level, work_group, position_no, personnel_type,
               COALESCE(employment_status, '') AS employment_status,
               COALESCE(employment_status_note, '') AS employment_status_note
        FROM personnel_data70
        WHERE sml_seq BETWEEN ${seqFrom} AND ${seqTo}
        ORDER BY sml_seq ASC, seq_no ASC, fullname ASC;
      `);
      const qMfRange = await db.query(`
        SELECT id, sml_seq, hname, work_group, slot_order,
               old_position_no, new_position_no, framework_position, framework_level,
               assigned_cid, acting_note, remark, COALESCE(is_custom_slot, 0) AS is_custom_slot
        FROM manpower_framework
        WHERE sml_seq BETWEEN ${seqFrom} AND ${seqTo}
        ORDER BY sml_seq ASC, slot_order ASC, id ASC;
      `);
      const fcDocxMap = await loadFacilitySizeOverridesMap(db, []);

      const d70BySeq = new Map();
      const mfBySeq = new Map();
      const seqSet = new Set();
      for (const r of (qD70Range.rows || [])) {
        const s = Number(r.sml_seq || 0);
        if (s < 1 || s > 999) continue;
        seqSet.add(s);
        if (!d70BySeq.has(s)) d70BySeq.set(s, []);
        d70BySeq.get(s).push(r);
      }
      for (const r of (qMfRange.rows || [])) {
        const s = Number(r.sml_seq || 0);
        if (s < 1 || s > 999) continue;
        seqSet.add(s);
        if (!mfBySeq.has(s)) mfBySeq.set(s, []);
        mfBySeq.get(s).push(r);
      }

      const sortedSeqs = Array.from(seqSet).sort((a, b) => a - b);
      // ดึงเลขตำแหน่งที่ถูกพักไว้ในกล่องพักด้านล่าง เพื่อยืนยันว่าจะไม่นำไปแสดงซ้อนในผังหลักของไฟล์ Word (.docx) (#077)
      await ensureManpowerReplacedPositionsTable(db);
      const qParkedRange = await db.query(`
        SELECT sml_seq, work_group, old_position_no, source_file
        FROM manpower_replaced_positions
        WHERE sml_seq BETWEEN ${seqFrom} AND ${seqTo};
      `);
      const parkedKeysBySeq = new Map();
      const manualParkedDocxBySeq = new Map();
      for (const pr of (qParkedRange.rows || [])) {
        const s = Number(pr.sml_seq || 0);
        if (!s) continue;
        const pk = normalizePositionNoKey(pr.old_position_no || '');
        if (pk) {
          if (!parkedKeysBySeq.has(s)) parkedKeysBySeq.set(s, new Set());
          parkedKeysBySeq.get(s).add(pk);
        }
        if (String(pr.source_file || '').trim() === 'manual_parked_slot') {
          if (!manualParkedDocxBySeq.has(s)) manualParkedDocxBySeq.set(s, {});
          const wgP = normalizeFrameworkWorkGroup(pr.work_group || '');
          manualParkedDocxBySeq.get(s)[wgP] = (manualParkedDocxBySeq.get(s)[wgP] || 0) + 1;
        }
      }

      const hospitalsOut = [];
      for (const seq of sortedSeqs) {
        const fcDocx = fcDocxMap.get(seq) || null;
        const wf = buildWebFirstSlotsForHospital(d70BySeq.get(seq) || [], mfBySeq.get(seq) || [], '', seq, {
          overrideSize: fcDocx ? fcDocx.sml_size : '',
          manualParkedByGroup: manualParkedDocxBySeq.get(seq) || {}
        });
        const parkedSet = parkedKeysBySeq.get(seq) || new Set();
        const filteredSlots = (wf.slots || []).filter((sl) => {
          const isVac = !(sl.assigned_cid && cleanCid13(sl.assigned_cid).length === 13);
          if (!isVac || isCustomManpowerSlotRow(sl)) return true;
          const pk = normalizePositionNoKey(sl.new_position_no || sl.old_position_no || '');
          return !(pk && parkedSet.has(pk));
        });
        const customCnt = filteredSlots.filter((sl) => isCustomManpowerSlotRow(sl)).length;
        hospitalsOut.push({
          sml_seq: seq,
          hname: wf.hname,
          sml_size: wf.smlSize,
          standard_quota: wf.expectedQuota,
          custom_slots_count: customCnt,
          total_slots: filteredSlots.length,
          slots: filteredSlots.map((sl) => ({
            slot_order: sl.slot_order,
            work_group: sl.work_group,
            framework_position: sl.framework_position,
            framework_level: sl.framework_level,
            new_position_no: sl.new_position_no,
            old_position_no: sl.old_position_no,
            assigned_cid: sl.assigned_cid,
            person_fullname: sl.person_fullname,
            acting_note: sl.acting_note,
            remark: sl.remark,
            is_custom_slot: isCustomManpowerSlotRow(sl) ? 1 : 0
          }))
        });
      }

      db.close();
      return new Response(JSON.stringify({
        success: true,
        seq_from: seqFrom,
        seq_to: seqTo,
        count: hospitalsOut.length,
        hospitals: hospitalsOut
      }), { headers: corsHeaders });
    }

    // ซิงค์โครงสร้างระหว่าง personnel_data70 -> manpower_framework แบบ Web-First 100% (#057)
    // ยึดรายการจริงใน personnel_data70 (ประเภท 1 ข้าราชการ + ประเภท 2 ลูกจ้างประจำ + แถวอัตราว่างที่มีเลขตำแหน่งจริง) เท่านั้น
    // ล้างแถวอัตราว่างจำลอง (55-1-06-xxxx-xxx / รอออกเลขตำแหน่งใหม่ / ว่าง) ออกจากทั้ง 2 ตาราง ห้ามสร้างแถวสมมติเพิ่ม
    if (action === 'sync_manpower_from_data70' || action === 'cleanup_dummy_vacant_all') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureManpowerFrameworkTable(db);
      await ensureManpowerReplacedPositionsTable(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const isGlobalCleanup = (action === 'cleanup_dummy_vacant_all') || Boolean(body.cleanup_all_dummy || body.sync_all);
      const reqSeqs = Array.isArray(body.sml_seqs)
        ? body.sml_seqs.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n >= 1 && n <= 999)
        : [];
      const singleSeq = Number(body.sml_seq || 0) || 0;
      const seqFrom = Number(body.seq_from || 0) || 0;
      const seqTo = Number(body.seq_to || 0) || 0;

      let targetSeqs = [];
      if (isGlobalCleanup) {
        const rangeCond = (seqFrom >= 1 && seqTo >= seqFrom)
          ? `WHERE sml_seq BETWEEN ${seqFrom} AND ${seqTo}`
          : `WHERE sml_seq >= 1`;
        const qSeqs = await db.query(`
          SELECT DISTINCT sml_seq FROM (
            SELECT sml_seq FROM personnel_data70 ${rangeCond}
            UNION
            SELECT sml_seq FROM manpower_framework ${rangeCond}
          ) t
          WHERE sml_seq >= 1 AND sml_seq <= 999
          ORDER BY sml_seq ASC;
        `);
        targetSeqs = (qSeqs.rows || []).map((r) => Number(r.sml_seq || 0)).filter((n) => n >= 1 && n <= 999);
      } else {
        targetSeqs = Array.from(new Set(reqSeqs.length > 0 ? reqSeqs : (singleSeq >= 1 && singleSeq <= 999 ? [singleSeq] : [])));
      }

      if (targetSeqs.length === 0) {
        db.close();
        return new Response(JSON.stringify({
          success: true,
          synced_count: 0,
          removed_dummy_d70_total: 0,
          removed_dummy_mf_total: 0,
          summaries: [],
          message: 'ไม่พบ รพ.สต. ในช่วงที่ระบุสำหรับซิงค์ข้อมูล'
        }), { headers: corsHeaders });
      }

      const hnameBySeqParam = (body.hname_by_seq && typeof body.hname_by_seq === 'object') ? body.hname_by_seq : {};
      const qD70All = await db.query(`
        SELECT * FROM personnel_data70
        WHERE sml_seq IN (${targetSeqs.join(',')})
        ORDER BY sml_seq ASC, seq_no ASC, fullname ASC;
      `);
      const qMfAll = await db.query(`
        SELECT * FROM manpower_framework
        WHERE sml_seq IN (${targetSeqs.join(',')})
        ORDER BY sml_seq ASC, slot_order ASC, id ASC;
      `);

      const d70BySeq = new Map();
      for (const r of (qD70All.rows || [])) {
        const s = Number(r.sml_seq || 0);
        if (!d70BySeq.has(s)) d70BySeq.set(s, []);
        d70BySeq.get(s).push(r);
      }
      const mfBySeq = new Map();
      for (const r of (qMfAll.rows || [])) {
        const s = Number(r.sml_seq || 0);
        if (!mfBySeq.has(s)) mfBySeq.set(s, []);
        mfBySeq.get(s).push(r);
      }

      const syncSummaries = [];
      let totalRemovedDummyD70 = 0;
      let totalRemovedDummyMf = 0;
      let totalDedupedVacant = 0;
      let totalArchivedReplacedSync = 0;
      let totalFilledQuotaSlots = 0;
      let totalSlotsAll = 0;
      let totalOccupiedAll = 0;
      let totalVacantAll = 0;

      await db.query('START TRANSACTION;');
      try {
        // กรณีสั่ง cleanup_dummy_vacant_all โดยไม่จำกัดช่วง ให้ล้างแถวจำลองเลขหลอกที่อาจหลุด sml_seq = 0 ออกด้วย
        if (isGlobalCleanup && !(seqFrom >= 1 && seqTo >= seqFrom)) {
          await db.query(`
            DELETE FROM manpower_framework
            WHERE TRIM(IFNULL(assigned_cid, '')) = ''
              AND (
                sml_seq <= 0
                OR TRIM(IFNULL(new_position_no, '')) IN ('รอออกเลขตำแหน่งใหม่', 'รอเลขตำแหน่ง')
                OR LOWER(IFNULL(new_position_no, '')) LIKE '%xx%'
                OR LOWER(IFNULL(old_position_no, '')) LIKE '%xx%'
              );
          `);
        }

        const deleteDummyD70Cids = [];
        const insertMfValues = [];
        const allArchivedToSave = [];

        for (const seq of targetSeqs) {
          const dRows = d70BySeq.get(seq) || [];
          const mRows = mfBySeq.get(seq) || [];
          const fallbackHname = hnameBySeqParam[String(seq)] || (targetSeqs.length === 1 ? (body.hname || '') : '');
          const webFirst = buildWebFirstSlotsForHospital(dRows, mRows, fallbackHname, seq);

          // นับแถวจำลองเลขหลอกใน manpower_framework เดิมก่อนลบ
          const dummyMfInSeq = mRows.filter((mr) => {
            if (cleanCid13(mr.assigned_cid || '')) return false;
            const pno = String(mr.new_position_no || mr.old_position_no || '').trim();
            return pno !== '' && isDummyOrPendingPositionNo(pno);
          }).length;
          totalRemovedDummyMf += dummyMfInSeq;

          // 1. รวบรวมแถวอัตราว่างจำลอง/เลขหลอก/อัตราว่างที่ซ้อนกับคนครองตำแหน่งจริงใน personnel_data70 เพื่อลบทิ้ง (ห้ามแตะคนมีตัวตนจริง!)
          let removedDummyD70InSeq = 0;
          const seenDelCidInSeq = new Set();
          for (const dvr of webFirst.dummyVacantRows) {
            const oCid = String(dvr.cid || '').trim();
            if (oCid && !seenDelCidInSeq.has(oCid) && (oCid.toUpperCase().startsWith('VAC') || cleanCid13(oCid).length !== 13)) {
              seenDelCidInSeq.add(oCid);
              deleteDummyD70Cids.push(oCid);
              removedDummyD70InSeq++;
            }
          }
          for (const exCid of (webFirst.excessVacCidsToDelete || [])) {
            const oCid = String(exCid || '').trim();
            if (oCid && !seenDelCidInSeq.has(oCid) && (oCid.toUpperCase().startsWith('VAC') || cleanCid13(oCid).length !== 13)) {
              seenDelCidInSeq.add(oCid);
              deleteDummyD70Cids.push(oCid);
              removedDummyD70InSeq++;
            }
          }
          totalRemovedDummyD70 += removedDummyD70InSeq;
          totalDedupedVacant += Number(webFirst.dedupedVacantCount || 0);
          totalFilledQuotaSlots += Number(webFirst.filledQuotaSlotsCount || 0);

          for (const av of (webFirst.archivedVacantSlots || [])) {
            allArchivedToSave.push(av);
          }

          // 2. อัปเดตเฉพาะ work_group ที่เปลี่ยนจากการเกลี่ยกลุ่มงานบน personnel_data70 (ไม่เพิ่มแถวปลอมลง personnel_data70)
          for (const sl of webFirst.slots) {
            const origRow = sl.d70_row;
            if (origRow && normalizeSpaces(origRow.work_group || '') !== sl.work_group) {
              await db.query(`
                UPDATE personnel_data70
                SET work_group = ${sqlEsc(sl.work_group)}
                WHERE cid = ${sqlEsc(origRow.cid)};
              `);
            }
            insertMfValues.push(`(
              ${seq}, ${sqlEsc(webFirst.hname)}, ${sqlEsc(sl.work_group)}, ${sl.slot_order},
              ${sqlEsc(sl.old_position_no || '')}, ${sqlEsc(sl.new_position_no || '')},
              ${sqlEsc(sl.framework_position)}, ${sqlEsc(sl.framework_level)},
              ${sqlEsc(sl.assigned_cid || '')}, ${sqlEsc(sl.acting_note || '')}, ${sqlEsc(sl.remark || '')}
            )`);
          }

          const occCnt = webFirst.activePeople.length;
          const vacCnt = webFirst.slots.length - occCnt;
          totalSlotsAll += webFirst.slots.length;
          totalOccupiedAll += occCnt;
          totalVacantAll += vacCnt;
          syncSummaries.push({
            sml_seq: seq,
            hname: webFirst.hname,
            sml_size: webFirst.smlSize,
            expected_quota: webFirst.expectedQuota,
            total_slots: webFirst.slots.length,
            occupied_count: occCnt,
            vacant_count: vacCnt,
            deduped_vacant: Number(webFirst.dedupedVacantCount || 0),
            archived_replaced: (webFirst.archivedVacantSlots || []).length,
            filled_quota_slots: Number(webFirst.filledQuotaSlotsCount || 0),
            removed_dummy_d70: removedDummyD70InSeq,
            removed_dummy_mf: dummyMfInSeq
          });
        }

        // บันทึกเลขตำแหน่งว่างส่วนเกิน/ซ้อนทับลงกล่องพัก manpower_replaced_positions (ป้องกันซ้ำตาม sml_seq + old_position_no)
        if (allArchivedToSave.length > 0) {
          const qExArch = await db.query(`
            SELECT sml_seq, old_position_no FROM manpower_replaced_positions
            WHERE sml_seq IN (${targetSeqs.join(',')});
          `);
          const existingArchKeys = new Set(
            (qExArch.rows || []).map((r) => `${Number(r.sml_seq || 0)}::${normalizePositionNoKey(r.old_position_no || '')}`)
          );
          const archInsertVals = [];
          for (const rp of allArchivedToSave) {
            const k = `${rp.sml_seq}::${normalizePositionNoKey(rp.old_position_no || '')}`;
            if (existingArchKeys.has(k)) continue;
            existingArchKeys.add(k);
            totalArchivedReplacedSync++;
            archInsertVals.push(`(
              ${rp.sml_seq}, ${sqlEsc(rp.hname)}, ${sqlEsc(rp.sml_size)}, ${sqlEsc(rp.work_group)},
              ${sqlEsc(rp.old_position_no)}, ${sqlEsc(rp.old_position_name)}, ${sqlEsc(rp.old_level)},
              ${sqlEsc(rp.replaced_by_position)}, ${Number(rp.replaced_by_slot_order || 0)},
              ${sqlEsc(rp.replaced_by_position_no)}, ${sqlEsc(rp.replaced_by_fullname)},
              ${sqlEsc(rp.reason)}, ${sqlEsc(rp.source_file || 'sync_quota_dedupe')}
            )`);
          }
          for (let i = 0; i < archInsertVals.length; i += 100) {
            await db.query(`
              INSERT INTO manpower_replaced_positions (
                sml_seq, hname, sml_size, work_group,
                old_position_no, old_position_name, old_level,
                replaced_by_position, replaced_by_slot_order, replaced_by_position_no,
                replaced_by_fullname, reason, source_file
              ) VALUES ${archInsertVals.slice(i, i + 100).join(',')};
            `);
          }
        }

        // ลบแถวอัตราว่างจำลอง/เลขหลอกใน personnel_data70 แบบ Batch
        if (deleteDummyD70Cids.length > 0) {
          for (let i = 0; i < deleteDummyD70Cids.length; i += 100) {
            const batch = deleteDummyD70Cids.slice(i, i + 100).map((c) => sqlEsc(c)).join(',');
            await db.query(`DELETE FROM personnel_data70 WHERE cid IN (${batch});`);
          }
        }

        // สร้าง manpower_framework ใหม่ให้ตรงกับ personnel_data70 แบบ 1-ต่อ-1 (Zero Dummy Slots)
        await db.query(`DELETE FROM manpower_framework WHERE sml_seq IN (${targetSeqs.join(',')});`);
        if (insertMfValues.length > 0) {
          for (let i = 0; i < insertMfValues.length; i += 100) {
            const batchVals = insertMfValues.slice(i, i + 100).join(',');
            await db.query(`
              INSERT INTO manpower_framework (
                sml_seq, hname, work_group, slot_order,
                old_position_no, new_position_no, framework_position, framework_level,
                assigned_cid, acting_note, remark
              ) VALUES ${batchVals};
            `);
          }
        }

        await db.query('COMMIT;');
      } catch (syncErr) {
        try { await db.query('ROLLBACK;'); } catch (_) {}
        console.error('[sync_manpower_from_data70] failed:', syncErr);
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'ซิงค์ข้อมูลไม่สำเร็จ (Rollback แล้ว): ' + syncErr.message }), { status: 500, headers: corsHeaders });
      }

      const actorDisplayName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
      await writeAuditLog(db, {
        actorCid: auth.adminCid,
        actorName: actorDisplayName,
        actorRole: auth.status?.role || 'admin',
        actionType: isGlobalCleanup ? 'CLEANUP_DUMMY_VACANT_ALL' : 'SYNC_MANPOWER_FROM_DATA70',
        targetCid: targetSeqs.length === 1 ? `SML_${targetSeqs[0]}` : `SYNC_WEB_FIRST_${targetSeqs.length}`,
        targetName: `ซิงค์ Web-First จาก data70 (${syncSummaries.length} รพ.สต. | ล้างเลขจำลอง data70=${totalRemovedDummyD70}, mf=${totalRemovedDummyMf})`,
        changedFields: syncSummaries.slice(0, 20).map((s) => `${s.sml_seq}.${s.hname} (รวม ${s.total_slots} | ครอง ${s.occupied_count} | ว่างจริง ${s.vacant_count} | ล้างจำลอง ${s.removed_dummy_d70}/${s.removed_dummy_mf})`).join(' ; ').slice(0, 1000),
        ipAddress: clientIp
      });

      db.close();
      return new Response(JSON.stringify({
        success: true,
        web_first: true,
        synced_count: syncSummaries.length,
        total_slots: totalSlotsAll,
        occupied_count: totalOccupiedAll,
        vacant_count: totalVacantAll,
        deduped_vacant_total: totalDedupedVacant,
        archived_replaced_total: totalArchivedReplacedSync,
        filled_quota_slots_total: totalFilledQuotaSlots,
        removed_dummy_d70_total: totalRemovedDummyD70,
        removed_dummy_mf_total: totalRemovedDummyMf,
        summaries: syncSummaries,
        message: syncSummaries.length === 1
          ? `ซิงค์ข้อมูลและปรับกรอบมาตรฐานของ ${syncSummaries[0].hname} สำเร็จ: รวม ${syncSummaries[0].total_slots}/${syncSummaries[0].expected_quota} อัตรา (ครอง ${syncSummaries[0].occupied_count} | อัตราว่าง ${syncSummaries[0].vacant_count}${totalDedupedVacant > 0 ? ` | ยุบรวมซ้อน ${totalDedupedVacant} ช่อง` : ''}${totalFilledQuotaSlots > 0 ? ` | เติมช่องกรอบมาตรฐาน ${totalFilledQuotaSlots} ช่อง` : ''})`
          : `ซิงค์และปรับกรอบมาตรฐาน S/M/L ครบ ${syncSummaries.length} รพ.สต. สำเร็จ (รวม ${totalSlotsAll} อัตรา | ครอง ${totalOccupiedAll} | อัตราว่าง ${totalVacantAll} | ยุบรวมซ้อน ${totalDedupedVacant} | พักเลขเดิม ${totalArchivedReplacedSync} | เติมช่องขาด ${totalFilledQuotaSlots})`
      }), { headers: corsHeaders });
    }

    if (action === 'save_manpower_framework') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureManpowerFrameworkTable(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const smlSeq = Number(body.sml_seq || 0);
      const hname = normalizeSpaces(body.hname || '');
      const smlSize = String(body.sml_size || '').trim().toUpperCase();
      const rawSlots = Array.isArray(body.slots) ? body.slots : [];
      const syncToData70 = Boolean(body.sync_to_data70);
      const nowTh = new Date(Date.now() + (7 * 60 * 60 * 1000));
      const defaultBeDate = `${nowTh.getUTCFullYear() + 543}-${String(nowTh.getUTCMonth() + 1).padStart(2, '0')}-${String(nowTh.getUTCDate()).padStart(2, '0')}`;
      const changeDateBe = formatThaiDateISO(body.change_date || '') || defaultBeDate;

      if (!smlSeq || smlSeq < 1 || smlSeq > 999 || !hname) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'กรุณาระบุ รพ.สต. (sml_seq) และชื่อ รพ.สต. ให้ถูกต้อง' }), { headers: corsHeaders });
      }

      // ตรวจสอบห้ามผูกคนเดียวซ้ำ 2 ตำแหน่ง (ทั้งภายใน รพ.สต. เดียวกัน และข้าม รพ.สต. อื่น)
      const normalizedSlots = [];
      const seenCidInReq = new Map();
      for (let i = 0; i < rawSlots.length; i++) {
        const s = rawSlots[i] || {};
        const cid = cleanCid13(s.assigned_cid || '');
        const wg = normalizeFrameworkWorkGroup(s.work_group || '');
        const slotOrder = Number(s.slot_order || (i + 1)) || (i + 1);
        const oldPosNoRaw = normalizeSpaces(s.old_position_no || '');
        const newPosNoRaw = normalizeSpaces(s.new_position_no || '');
        const oldPosNo = isDummyOrPendingPositionNo(oldPosNoRaw) ? '' : formatPositionNumber(oldPosNoRaw);
        const newPosNo = isDummyOrPendingPositionNo(newPosNoRaw) ? '' : formatPositionNumber(newPosNoRaw);
        const fwPos = normalizeSpaces(s.framework_position || '');
        const fwLvl = normalizeSpaces(s.framework_level || '');
        const actingNote = normalizeSpaces(s.acting_note || '');
        const isCustomSlot = isCustomManpowerSlotRow(s) ? 1 : 0;
        const remark = normalizeSpaces(s.remark || (isCustomSlot ? '[กรอบอนุมัติเพิ่ม]' : ''));
        // ป้องกันการบันทึกแถวอัตราว่างจำลองที่ไม่มีเลขตำแหน่งจริงและไม่มีผู้ครอง (ยกเว้นช่องกรอบอนุมัติเพิ่มพิเศษ is_custom_slot = 1 #057/#091)
        if (!isCustomSlot && cid.length !== 13 && !newPosNo && !oldPosNo) {
          continue;
        }

        if (cid.length === 13) {
          if (seenCidInReq.has(cid)) {
            const prev = seenCidInReq.get(cid);
            const dupName = await resolvePersonNameByCid(db, cid, cid);
            db.close();
            return new Response(JSON.stringify({
              success: false,
              message: `⚠️ ไม่สามารถผูกบุคลากรซ้ำ 2 ตำแหน่งได้: "${dupName}" (${cid}) ถูกผูกไว้แล้วในลำดับที่ ${prev.slot_order} (${prev.framework_position || prev.work_group})`
            }), { headers: corsHeaders });
          }
          seenCidInReq.set(cid, { slot_order: slotOrder, work_group: wg, framework_position: fwPos });
        }

        normalizedSlots.push({
          sml_seq: smlSeq,
          hname,
          work_group: wg,
          slot_order: slotOrder,
          old_position_no: oldPosNo,
          new_position_no: newPosNo,
          framework_position: fwPos,
          framework_level: fwLvl,
          assigned_cid: cid.length === 13 ? cid : '',
          acting_note: actingNote,
          remark,
          is_custom_slot: isCustomSlot,
          _displaced_civil_slot: s._displaced_civil_slot || s.displaced_civil_slot || null
        });
      }

      // กฎตรวจสอบบังคับก่อนบันทึกกรอบอัตรากำลัง (#073 / #076): ตรวจตำแหน่ง ผอ.รพ.สต. (4 ตำแหน่ง), ลำดับช่อง + กลุ่มงานตามเกณฑ์ S/M/L, และกฎตำแหน่งนอกกรอบ/ลูกจ้างประจำ (เฉพาะ M/L + โควตา <= 12/14 + ช่องกลุ่มเจ้าพนักงานเท่านั้น)
      const cidsToCheck = Array.from(seenCidInReq.keys());
      const mfPersonInfoMap = new Map();
      if (cidsToCheck.length > 0) {
        try {
          const inListPt = cidsToCheck.map((c) => sqlEsc(c)).join(', ');
          const qPt = await db.query(`
            SELECT TRIM(cid) AS cid, TRIM(COALESCE(personnel_type,'')) AS personnel_type,
                   TRIM(COALESCE(current_position,'')) AS current_position
            FROM personnel_data70
            WHERE TRIM(cid) COLLATE utf8_general_ci IN (${inListPt});
          `);
          for (const pr of (qPt.rows || [])) {
            const pc = cleanCid13(pr.cid || '');
            if (pc.length === 13) mfPersonInfoMap.set(pc, pr);
          }
        } catch (_) {}
      }
      const mfStdCheck = validateManpowerFrameworkSlotsStandard2570(normalizedSlots, smlSize, mfPersonInfoMap);
      if (!mfStdCheck.ok) {
        db.close();
        return new Response(JSON.stringify({
          success: false,
          code: 'STANDARD_VALIDATION_FAILED',
          errors: mfStdCheck.errors,
          message: mfStdCheck.message
        }), { status: 400, headers: corsHeaders });
      }

      // ตรวจสอบว่ามีเลข 13 หลักใดถูกผูกอยู่ใน รพ.สต. อื่นแล้วหรือไม่
      if (cidsToCheck.length > 0) {
        const inList = cidsToCheck.map((c) => sqlEsc(c)).join(', ');
        const qCross = await db.query(`
          SELECT f.assigned_cid, f.sml_seq, f.hname, f.work_group, f.new_position_no, f.framework_position,
                 COALESCE(d.fullname, '') AS fullname
          FROM manpower_framework f
          LEFT JOIN personnel_data70 d
            ON TRIM(f.assigned_cid) COLLATE utf8_general_ci = TRIM(d.cid) COLLATE utf8_general_ci
          WHERE f.sml_seq <> ${smlSeq}
            AND TRIM(f.assigned_cid) COLLATE utf8_general_ci IN (${inList})
          LIMIT 5;
        `);
        if (qCross.rows && qCross.rows.length > 0) {
          const conflictLines = qCross.rows.map((c) =>
            `• ${c.fullname || c.assigned_cid} (${c.assigned_cid}) ครองตำแหน่งอยู่ที่ลำดับ ${c.sml_seq} ${c.hname} (${c.framework_position || c.work_group} เลขตำแหน่ง ${c.new_position_no || '-'})`
          );
          db.close();
          return new Response(JSON.stringify({
            success: false,
            message: `⚠️ พบการผูกบุคลากรซ้ำกับ รพ.สต. อื่น กรุณาปลดออกจาก รพ.สต. เดิมก่อน:\n${conflictLines.join('\n')}`
          }), { headers: corsHeaders });
        }
      }

      // Snapshot ช่องเดิมก่อนลบเพื่อตรวจจับการลงแทนของลูกจ้างประจำ (ขาเข้า -> พักเลขข้าราชการ) และการปลดออก (ขาออก -> คืนเลขข้าราชการ) (#077)
      const qPrevMfForPark = await db.query(`
        SELECT slot_order, work_group, old_position_no, new_position_no, framework_position, framework_level, assigned_cid
        FROM manpower_framework
        WHERE sml_seq = ${smlSeq};
      `);
      const prevMfByOrder = new Map();
      const prevAssignedCids = new Map();
      for (const pm of (qPrevMfForPark.rows || [])) {
        const ord = Number(pm.slot_order || 0);
        if (ord > 0) prevMfByOrder.set(ord, pm);
        const pc = cleanCid13(pm.assigned_cid || '');
        if (pc.length === 13) prevAssignedCids.set(pc, pm);
      }

      // บันทึกกรอบอัตรากำลังของ รพ.สต. นี้ลงตาราง manpower_framework
      await db.query(`DELETE FROM manpower_framework WHERE sml_seq = ${smlSeq};`);

      // ขาเข้า (#077): เมื่อลูกจ้างประจำ/ตำแหน่งนอกกรอบลงแทนช่องว่างข้าราชการ -> ย้ายเลขข้าราชการเดิมไปพักใน manpower_replaced_positions
      const parkedNotesInSave = [];
      const newAssignedCidSet = new Set(normalizedSlots.map((s) => cleanCid13(s.assigned_cid || '')).filter((c) => c.length === 13));
      if (smlSize === 'M' || smlSize === 'L') {
        for (let idx = 0; idx < normalizedSlots.length; idx++) {
          const sl = normalizedSlots[idx];
          if (!sl.assigned_cid || sl.assigned_cid.length !== 13) continue;
          const pInfo = mfPersonInfoMap.get(sl.assigned_cid) || null;
          const slotPType = normalizePersonnelType(pInfo?.personnel_type || '', sl.framework_position || pInfo?.current_position || '');
          if (!isOutOfFrameworkOrPermanentPosition2570(sl.framework_position || pInfo?.current_position || '', slotPType, sl.new_position_no || '')) continue;

          const displacedReq = sl._displaced_civil_slot || null;
          const prevSlot = prevMfByOrder.get(sl.slot_order) || null;
          const candidateOldPos = formatPositionNumber(
            (displacedReq && displacedReq.old_position_no) ||
            (prevSlot && cleanCid13(prevSlot.assigned_cid || '') !== sl.assigned_cid ? (prevSlot.new_position_no || prevSlot.old_position_no) : '') ||
            (sl.old_position_no && normalizePositionNoKey(sl.old_position_no) !== normalizePositionNoKey(sl.new_position_no) ? sl.old_position_no : '')
          );
          if (isCivilServicePositionNo2570(candidateOldPos)) {
            const pName = await resolvePersonNameByCid(db, sl.assigned_cid, sl.assigned_cid);
            const pkRes = await parkCivilPositionForPermanentEmployee(db, {
              smlSeq,
              hname,
              smlSize,
              workGroup: sl.work_group,
              slotOrder: sl.slot_order,
              oldPosNo: candidateOldPos,
              oldPosName: (displacedReq && displacedReq.old_position_name) || (prevSlot && prevSlot.framework_position) || '',
              oldLevel: (displacedReq && displacedReq.old_level) || (prevSlot && prevSlot.framework_level) || '',
              permCid: sl.assigned_cid,
              permFullname: pName,
              permPosition: sl.framework_position || pInfo?.current_position || 'ลูกจ้างประจำ',
              permPosNo: sl.new_position_no || ''
            });
            if (pkRes.parked) {
              parkedNotesInSave.push(`📦 ${pkRes.reasonText} (เลขเดิม ${pkRes.oldPosNo})`);
            }
          }
        }
      }

      // ขาออก (#077): หากลูกจ้างประจำที่เคยครองช่องถูกปลดออกเป็นอัตราว่างในรอบบันทึกนี้ -> คืนเลขตำแหน่งข้าราชการเดิมจากกล่องพักกลับเข้าช่องทันที
      const restoredNotesInSave = [];
      for (const [prevCid, prevRow] of prevAssignedCids.entries()) {
        if (newAssignedCidSet.has(prevCid)) continue;
        const prevOrd = Number(prevRow.slot_order || 0);
        const matchingNewSlot = normalizedSlots.find((s) => s.slot_order === prevOrd && !s.assigned_cid);
        if (!matchingNewSlot) continue;
        const restRes = await restoreParkedCivilPositionForPermanentEmployee(db, {
          permCid: prevCid,
          prevSmlSeq: smlSeq,
          slotOrder: prevOrd,
          prevHname: hname,
          prevSmlSize: smlSize,
          permFullname: await resolvePersonNameByCid(db, prevCid, prevCid),
          departureReason: 'ปลดออกจากช่องกรอบอัตรากำลัง',
          defaultBeToday: defaultBeDate
        });
        if (restRes.restored.length > 0) {
          const r0 = restRes.restored[0];
          matchingNewSlot.work_group = r0.workGroup;
          matchingNewSlot.framework_position = r0.oldPosName;
          matchingNewSlot.framework_level = r0.restoredLvl;
          matchingNewSlot.old_position_no = r0.oldPosNo;
          matchingNewSlot.new_position_no = r0.oldPosNo;
          matchingNewSlot.remark = `คืนสภาพอัตราว่างข้าราชการเดิมอัตโนมัติ (${r0.oldPosNo})`;
          restoredNotesInSave.push(`♻️ ${restRes.summaryText}`);
        }
      }

      for (const sl of normalizedSlots) {
        await db.query(`
          INSERT INTO manpower_framework (
            sml_seq, hname, work_group, slot_order,
            old_position_no, new_position_no, framework_position, framework_level,
            assigned_cid, acting_note, remark, is_custom_slot
          ) VALUES (
            ${sl.sml_seq},
            ${sqlEsc(sl.hname)},
            ${sqlEsc(sl.work_group)},
            ${sl.slot_order},
            ${sqlEsc(sl.old_position_no)},
            ${sqlEsc(sl.new_position_no)},
            ${sqlEsc(sl.framework_position)},
            ${sqlEsc(sl.framework_level)},
            ${sqlEsc(sl.assigned_cid)},
            ${sqlEsc(sl.acting_note)},
            ${sqlEsc(sl.remark)},
            ${sl.is_custom_slot ? 1 : 0}
          );
        `);
      }

      // กรณีสั่งซิงก์ลงฐานข้อมูลจริง (personnel_data70 และ tbmain)
      let syncedCount = 0;
      const syncedDetails = [];
      if (syncToData70) {
        // Snapshot ช่องเดิมก่อนลบเพื่อตรวจจับการลงแทนของลูกจ้างประจำ (ขาเข้า -> พักเลขข้าราชการ) และการปลดออก (ขาออก -> คืนเลขข้าราชการ) (#077)
      const qPrevMfForPark = await db.query(`
        SELECT slot_order, work_group, old_position_no, new_position_no, framework_position, framework_level, assigned_cid
        FROM manpower_framework
        WHERE sml_seq = ${smlSeq};
      `);
      const prevMfByOrder = new Map();
      const prevAssignedCids = new Map();
      for (const pm of (qPrevMfForPark.rows || [])) {
        const ord = Number(pm.slot_order || 0);
        if (ord > 0) prevMfByOrder.set(ord, pm);
        const pc = cleanCid13(pm.assigned_cid || '');
        if (pc.length === 13) prevAssignedCids.set(pc, pm);
      }

      // ขาเข้า (#077): เมื่อลูกจ้างประจำ/ตำแหน่งนอกกรอบลงแทนช่องว่างข้าราชการ -> ย้ายเลขข้าราชการเดิมไปพักใน manpower_replaced_positions
      const parkedNotesInSave = [];
      const newAssignedCidSet = new Set(normalizedSlots.map((s) => cleanCid13(s.assigned_cid || '')).filter((c) => c.length === 13));
      if (smlSize === 'M' || smlSize === 'L') {
        for (let idx = 0; idx < normalizedSlots.length; idx++) {
          const sl = normalizedSlots[idx];
          const rawSlot = rawSlots[idx] || {};
          if (!sl.assigned_cid || sl.assigned_cid.length !== 13) continue;
          const pInfo = mfPersonInfoMap.get(sl.assigned_cid) || null;
          const slotPType = normalizePersonnelType(pInfo?.personnel_type || '', sl.framework_position || pInfo?.current_position || '');
          if (!isOutOfFrameworkOrPermanentPosition2570(sl.framework_position || pInfo?.current_position || '', slotPType, sl.new_position_no || '')) continue;

          const displacedReq = rawSlot._displaced_civil_slot || rawSlot.displaced_civil_slot || null;
          const prevSlot = prevMfByOrder.get(sl.slot_order) || null;
          const candidateOldPos = formatPositionNumber(
            (displacedReq && displacedReq.old_position_no) ||
            (prevSlot && cleanCid13(prevSlot.assigned_cid || '') !== sl.assigned_cid ? (prevSlot.new_position_no || prevSlot.old_position_no) : '') ||
            (sl.old_position_no && normalizePositionNoKey(sl.old_position_no) !== normalizePositionNoKey(sl.new_position_no) ? sl.old_position_no : '')
          );
          if (isCivilServicePositionNo2570(candidateOldPos)) {
            const pName = await resolvePersonNameByCid(db, sl.assigned_cid, sl.assigned_cid);
            const pkRes = await parkCivilPositionForPermanentEmployee(db, {
              smlSeq,
              hname,
              smlSize,
              workGroup: sl.work_group,
              slotOrder: sl.slot_order,
              oldPosNo: candidateOldPos,
              oldPosName: (displacedReq && displacedReq.old_position_name) || (prevSlot && prevSlot.framework_position) || '',
              oldLevel: (displacedReq && displacedReq.old_level) || (prevSlot && prevSlot.framework_level) || '',
              permCid: sl.assigned_cid,
              permFullname: pName,
              permPosition: sl.framework_position || pInfo?.current_position || 'ลูกจ้างประจำ',
              permPosNo: sl.new_position_no || ''
            });
            if (pkRes.parked) {
              parkedNotesInSave.push(`📦 ${pkRes.reasonText} (เลขเดิม ${pkRes.oldPosNo})`);
            }
          }
        }
      }

      // ขาออก (#077): หากลูกจ้างประจำที่เคยครองช่องถูกปลดออกเป็นอัตราว่างในรอบบันทึกนี้ -> คืนเลขตำแหน่งข้าราชการเดิมจากกล่องพักกลับเข้าช่องทันที
      const restoredNotesInSave = [];
      for (const [prevCid, prevRow] of prevAssignedCids.entries()) {
        if (newAssignedCidSet.has(prevCid)) continue;
        const prevOrd = Number(prevRow.slot_order || 0);
        const matchingNewSlot = normalizedSlots.find((s) => s.slot_order === prevOrd && !s.assigned_cid);
        if (!matchingNewSlot) continue;
        const restRes = await restoreParkedCivilPositionForPermanentEmployee(db, {
          permCid: prevCid,
          prevSmlSeq: smlSeq,
          slotOrder: prevOrd,
          prevHname: hname,
          prevSmlSize: smlSize,
          permFullname: await resolvePersonNameByCid(db, prevCid, prevCid),
          departureReason: 'ปลดออกจากช่องกรอบอัตรากำลัง',
          defaultBeToday: defaultBeDate
        });
        if (restRes.restored.length > 0) {
          const r0 = restRes.restored[0];
          matchingNewSlot.work_group = r0.workGroup;
          matchingNewSlot.framework_position = r0.oldPosName;
          matchingNewSlot.framework_level = r0.restoredLvl;
          matchingNewSlot.old_position_no = r0.oldPosNo;
          matchingNewSlot.new_position_no = r0.oldPosNo;
          matchingNewSlot.remark = `คืนสภาพอัตราว่างข้าราชการเดิมอัตโนมัติ (${r0.oldPosNo})`;
          restoredNotesInSave.push(`♻️ ${restRes.summaryText}`);
        }
      }

      for (const sl of normalizedSlots) {
          if (!sl.assigned_cid || sl.assigned_cid.length !== 13) continue;
          const qP = await db.query(`SELECT * FROM personnel_data70 WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(sl.assigned_cid)} COLLATE utf8_general_ci LIMIT 1;`);
          if (!qP.rows || qP.rows.length === 0) continue;
          const pRow = qP.rows[0];
          // ป้องกันไม่ให้กรอบอัตรากำลังข้าราชการ/ลูกจ้างประจำ (145 รพ.สต.) เขียนเลขตำแหน่งลงบนบุคลากรประเภท 3 (พ.ก.ส.) หรือ 4 (ลูกจ้างชั่วคราวเงินบำรุง)
          if (isTempMaintenanceType(pRow.personnel_type || '')) {
            await db.query(`
              UPDATE manpower_framework
              SET assigned_cid = '',
                  remark = ${sqlEsc(`ปลดอัตโนมัติ: ${normalizeSpaces(pRow.fullname || sl.assigned_cid)} เป็น ${normalizeSpaces(pRow.personnel_type || 'พ.ก.ส./ลูกจ้างชั่วคราวฯ')}`.slice(0, 255))}
              WHERE sml_seq = ${smlSeq} AND slot_order = ${sl.slot_order};
            `);
            const oldTempCivilPos = formatPositionNumber(pRow.position_no || '');
            if (!isEmptyPositionNoValue(oldTempCivilPos) && isStandardCivilOrPermanentPositionNo(oldTempCivilPos)) {
              await db.query(`UPDATE personnel_data70 SET position_no = NULL WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(sl.assigned_cid)} COLLATE utf8_general_ci;`);
              await preserveVacantRowForPositionNo(db, {
                prevRow: pRow,
                oldPositionNo: oldTempCivilPos,
                reasonText: `ว่างจากการเปลี่ยนประเภทบุคลากรของ ${normalizeSpaces(pRow.fullname || sl.assigned_cid)}`,
                defaultBeToday: defaultBeDate,
                excludeCid: sl.assigned_cid
              });
            }
            syncedDetails.push(`${pRow.fullname || sl.assigned_cid} (${sl.assigned_cid}): ข้ามการใส่เลขตำแหน่ง (เป็น ${pRow.personnel_type}) และปลดช่องกรอบเป็นอัตราว่างอัตโนมัติ`);
            continue;
          }
          const targetPosNo = sl.new_position_no || sl.old_position_no || pRow.position_no || '';
          const targetWorkGroup = sl.work_group || pRow.work_group || '';
          const targetSmlSize = smlSize || pRow.sml_size || '';

          // หาคอลัมน์ประวัติการเปลี่ยนตำแหน่ง/ระดับครั้งถัดไปที่ยังว่างอยู่ (change_date_1..14)
          let nextHistSlot = 0;
          for (let hIdx = 1; hIdx <= 14; hIdx++) {
            const hd = String(pRow[`change_date_${hIdx}`] || '').trim();
            const hp = String(pRow[`change_pos_${hIdx}`] || '').trim();
            if (!hd && (!hp || hp === 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง')) {
              nextHistSlot = hIdx;
              break;
            }
          }

          const histPosLabel = sl.acting_note
            ? `${sl.framework_position || pRow.current_position || ''} (${sl.acting_note})`.trim()
            : (sl.framework_position || pRow.current_position || 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง');
          const histLvlLabel = sl.framework_level || pRow.current_level || 'ยังไม่ได้ปรับระดับ';

          const setParts = [
            `position_no = ${sqlEsc(targetPosNo)}`,
            `work_group = ${sqlEsc(targetWorkGroup)}`,
            `hname = ${sqlEsc(hname)}`,
            `sml_seq = ${smlSeq}`,
            `sml_size = ${sqlEsc(targetSmlSize)}`,
            `employment_status = ''`
          ];
          if (nextHistSlot >= 1 && nextHistSlot <= 14) {
            setParts.push(
              `change_date_${nextHistSlot} = ${sqlEsc(changeDateBe)}`,
              `change_pos_${nextHistSlot} = ${sqlEsc(histPosLabel.slice(0, 150))}`,
              `change_level_${nextHistSlot} = ${sqlEsc(histLvlLabel.slice(0, 100))}`
            );
          }

          await db.query(`
            UPDATE personnel_data70
            SET ${setParts.join(', ')}
            WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(sl.assigned_cid)} COLLATE utf8_general_ci;
          `);

          // ซิงก์สังกัดและตำแหน่งไปยัง tbmain / person
          await syncData70ToLegacyTables(db, {
            cid: sl.assigned_cid,
            fullname: pRow.fullname || '',
            current_position: pRow.current_position || sl.framework_position || '',
            current_level: pRow.current_level || sl.framework_level || '',
            hname,
            bank_account: pRow.bank_account || '',
            email: pRow.email || ''
          }, normPhone(pRow.phone || ''));

          syncedCount++;
          const oldP = normalizeSpaces(pRow.position_no || '') || '-';
          const histTag = nextHistSlot > 0 ? ` [ประวัติครั้งที่ ${nextHistSlot}: ${changeDateBe}]` : '';
          syncedDetails.push(`${pRow.fullname || sl.assigned_cid} (${sl.assigned_cid}): เลขตำแหน่ง ${oldP} -> ${targetPosNo} | กลุ่มงาน: ${targetWorkGroup}${histTag}`);
        }
      }

      const occupiedCount = normalizedSlots.filter((s) => s.assigned_cid.length === 13).length;
      const vacantCount = normalizedSlots.length - occupiedCount;
      const actingCount = normalizedSlots.filter((s) => s.acting_note).length;
      const actorDisplayName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);

      const extraParkRestoreNotes = [...parkedNotesInSave, ...restoredNotesInSave];
      const extraNoteSuffix = extraParkRestoreNotes.length > 0 ? `\n${extraParkRestoreNotes.join('\n')}` : '';

      await writeAuditLog(db, {
        actorCid: auth.adminCid,
        actorName: actorDisplayName,
        actorRole: auth.status?.role || 'admin',
        actionType: 'UPDATE_FRAMEWORK',
        targetCid: 'BATCH',
        targetName: `รพ.สต.ลำดับ ${smlSeq}: ${hname}`,
        changedFields: (syncToData70
          ? `บันทึกกรอบและซิงก์ลง data70 & tbmain (${syncedCount} คน) | กรอบทั้งหมด: ${normalizedSlots.length} อัตรา (ครอง ${occupiedCount} / ว่าง ${vacantCount} / รักษาการ ${actingCount})`
          : `บันทึกแผนกรอบอัตรากำลัง (Draft) | กรอบทั้งหมด: ${normalizedSlots.length} อัตรา (ครอง ${occupiedCount} / ว่าง ${vacantCount} / รักษาการ ${actingCount})`) +
          (syncedDetails.length > 0 ? ` | รายละเอียด: ${syncedDetails.join(' ; ')}` : '') +
          (extraParkRestoreNotes.length > 0 ? ` | พัก/คืนเลขข้าราชการ: ${extraParkRestoreNotes.join(' ; ')}` : ''),
        ipAddress: clientIp
      });

      db.close();
      return new Response(JSON.stringify({
        success: true,
        sml_seq: smlSeq,
        total_slots: normalizedSlots.length,
        occupied_count: occupiedCount,
        vacant_count: vacantCount,
        acting_count: actingCount,
        synced_count: syncedCount,
        parked_civil_notes: parkedNotesInSave,
        restored_civil_notes: restoredNotesInSave,
        message: (syncToData70
          ? `บันทึกกรอบอัตรากำลัง รพ.สต.ลำดับ ${smlSeq} (${normalizedSlots.length} อัตรา) และอัปเดตข้อมูลบุคลากรลง personnel_data70 + tbmain เรียบร้อยแล้ว จำนวน ${syncedCount} คน!`
          : `บันทึกแผนกรอบอัตรากำลัง รพ.สต.ลำดับ ${smlSeq} (${normalizedSlots.length} อัตรา) เรียบร้อยแล้ว!`) + extraNoteSuffix
      }), { headers: corsHeaders });
    }

    // Admin Action (#091, #092): เปลี่ยนขนาดหน่วยบริการถาวร (S <-> M <-> L) ลงตาราง facility_config + ปรับกรอบอัตรากำลังอัตโนมัติ
    if (action === 'update_facility_size' || action === 'change_facility_size') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureManpowerFrameworkTable(db);
      await ensureManpowerReplacedPositionsTable(db);
      await ensureFacilityConfigTable(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      // Normalize พารามิเตอร์ทุกชื่อ Key ที่เป็นไปได้ (hoscode / hname / sml_seq / size / new_size / "ขนาด M (12 อัตรา)" #092)
      const rawHoscode = String(body.hoscode || body.hos_code || body.hospcode || url.searchParams.get('hoscode') || '').trim();
      let hname = normalizeSpaces(body.hname || body.hospname || body.hospital_name || url.searchParams.get('hname') || '');
      const rawSizeInput = body.size || body.new_size || body.sml_size || body.facility_size || url.searchParams.get('size') || url.searchParams.get('new_size') || '';
      const newSize = normalizeFacilitySizeCode(rawSizeInput);
      let smlSeq = Number(body.sml_seq || body.seq || url.searchParams.get('sml_seq') || 0) || 0;

      // Fallback ค้นหา sml_seq จาก hoscode หรือชื่อ รพ.สต. ในฐานข้อมูลหากไม่ได้ส่ง sml_seq มาตรงๆ
      if ((!smlSeq || smlSeq < 1 || smlSeq > 999) && rawHoscode) {
        try {
          const qFc = await db.query(`SELECT sml_seq, hname FROM facility_config WHERE TRIM(hoscode) = ${sqlEsc(rawHoscode)} LIMIT 1;`);
          if (qFc.rows && qFc.rows[0]) {
            smlSeq = Number(qFc.rows[0].sml_seq || 0);
            if (!hname) hname = normalizeSpaces(qFc.rows[0].hname || '');
          }
        } catch (_) {}
      }
      if ((!smlSeq || smlSeq < 1 || smlSeq > 999) && hname) {
        try {
          const qByName = await db.query(`SELECT sml_seq, hname FROM personnel_data70 WHERE TRIM(hname) COLLATE utf8_general_ci = ${sqlEsc(hname)} COLLATE utf8_general_ci AND sml_seq > 0 LIMIT 1;`);
          if (qByName.rows && qByName.rows[0]) {
            smlSeq = Number(qByName.rows[0].sml_seq || 0);
          }
        } catch (_) {}
      }
      if ((!smlSeq || smlSeq < 1 || smlSeq > 999) && rawHoscode) {
        const resolvedByCode = resolveHoscodeFromChospital({ hoscode: rawHoscode });
        if (resolvedByCode && resolvedByCode.matched && resolvedByCode.hname) {
          if (!hname) hname = normalizeSpaces(resolvedByCode.hname);
          const qByCodeName = await db.query(`SELECT sml_seq FROM personnel_data70 WHERE hname LIKE ${sqlEsc(`%${resolvedByCode.hname.replace(/^รพ\.สต\./, '')}%`)} AND sml_seq > 0 LIMIT 1;`);
          if (qByCodeName.rows && qByCodeName.rows[0]) smlSeq = Number(qByCodeName.rows[0].sml_seq || 0);
        }
      }

      if (!smlSeq || smlSeq < 1 || smlSeq > 999 || !['S', 'M', 'L'].includes(newSize)) {
        db.close();
        return new Response(JSON.stringify({
          success: false,
          message: 'กรุณาระบุ รพ.สต. และขนาดใหม่ (S / M / L) ให้ถูกต้อง',
          debug_received: { sml_seq: smlSeq, hoscode: rawHoscode, hname, raw_size: String(rawSizeInput || ''), parsed_size: newSize }
        }), { status: 400, headers: corsHeaders });
      }

      const newQuota = newSize === 'L' ? 14 : (newSize === 'M' ? 12 : 7);
      const qD70 = await db.query(`
        SELECT cid, seq_no, sml_seq, sml_size, facility_size, hname, fullname,
               current_position, current_level, work_group, position_no, personnel_type,
               COALESCE(employment_status, '') AS employment_status,
               COALESCE(employment_status_note, '') AS employment_status_note
        FROM personnel_data70
        WHERE sml_seq = ${smlSeq}
        ORDER BY seq_no ASC, fullname ASC;
      `);
      const qMf = await db.query(`
        SELECT id, sml_seq, hname, work_group, slot_order,
               old_position_no, new_position_no, framework_position, framework_level,
               assigned_cid, acting_note, remark, COALESCE(is_custom_slot, 0) AS is_custom_slot
        FROM manpower_framework
        WHERE sml_seq = ${smlSeq}
        ORDER BY slot_order ASC, id ASC;
      `);

      const dRows = qD70.rows || [];
      const mRows = qMf.rows || [];
      const fcBeforeMap = await loadFacilitySizeOverridesMap(db, [smlSeq]);
      const oldSize = (fcBeforeMap.get(smlSeq)?.sml_size)
        || (dRows.find((r) => ['S', 'M', 'L'].includes(String(r.facility_size || r.sml_size || '').trim().toUpperCase()))?.facility_size)
        || (dRows.find((r) => ['S', 'M', 'L'].includes(String(r.sml_size || '').trim().toUpperCase()))?.sml_size)
        || 'S';

      // ตรวจสอบจำนวนบุคลากรตัวจริงที่ครองตำแหน่ง (ประเภท 1 และ 2 ที่ยังไม่พ้นสภาพ) กรณีลดขนาด
      const activeOccupied = [];
      const seenActive = new Set();
      for (const r of dRows) {
        if (isSeparatedStatusValue(r.employment_status) || isTempMaintenanceType(r.personnel_type || '')) continue;
        const c13 = cleanCid13(r.cid || '');
        if (isVacantPersonnelRow(r) || c13.length !== 13 || seenActive.has(c13)) continue;
        seenActive.add(c13);
        activeOccupied.push({
          cid: c13,
          fullname: normalizeSpaces(r.fullname || ''),
          current_position: normalizeSpaces(r.current_position || ''),
          work_group: normalizeFrameworkWorkGroup(r.work_group || ''),
          position_no: formatPositionNumber(r.position_no || '')
        });
      }

      const customActiveCount = mRows.filter((mr) => isCustomManpowerSlotRow(mr) && cleanCid13(mr.assigned_cid || '').length === 13).length;
      const effectiveMaxAllowed = newQuota + customActiveCount;
      if (activeOccupied.length > effectiveMaxAllowed) {
        db.close();
        return new Response(JSON.stringify({
          success: false,
          code: 'OCCUPIED_EXCEEDS_NEW_SIZE',
          old_size: oldSize,
          new_size: newSize,
          new_quota: newQuota,
          occupied_count: activeOccupied.length,
          excess_count: activeOccupied.length - effectiveMaxAllowed,
          occupied_list: activeOccupied,
          message: `ไม่สามารถลดขนาดเป็น ${newSize} (${newQuota} อัตรา) ได้ เนื่องจากปัจจุบันมีบุคลากรตัวจริงครองตำแหน่งอยู่ ${activeOccupied.length} คน (เกินโควตา ${activeOccupied.length - effectiveMaxAllowed} คน) กรุณาย้ายบุคลากรส่วนเกินออกก่อน`
        }), { status: 400, headers: corsHeaders });
      }

      const hcObj = resolveHoscodeFromChospital({ hname, hoscode: rawHoscode });
      const hoscode = rawHoscode || ((hcObj && hcObj.matched && hcObj.hoscode) ? hcObj.hoscode : '');
      const oldQuota = oldSize === 'L' ? 14 : (oldSize === 'M' ? 12 : 7);
      const isShrinking = newQuota < oldQuota;
      const plan = alignHospitalToStandardStructure(dRows, mRows, hname, smlSeq, {
        overrideSize: newSize,
        archiveAllExcessVacantsOnShrink: isShrinking
      });

      await db.query('START TRANSACTION;');
      try {
        // เคลียร์ manual_parked_slot เดิมเมื่อเปลี่ยนขนาด เพื่อให้กรอบใหม่เริ่มตามขนาดมาตรฐานที่เลือกอย่างถูกต้อง (#092)
        await db.query(`DELETE FROM manpower_replaced_positions WHERE sml_seq = ${smlSeq} AND source_file = 'manual_parked_slot';`);
        await db.query(`
          INSERT INTO facility_config (sml_seq, hoscode, hname, sml_size, updated_by)
          VALUES (${smlSeq}, ${sqlEsc(hoscode)}, ${sqlEsc(plan.hname)}, ${sqlEsc(newSize)}, ${sqlEsc(auth.adminCid)})
          ON DUPLICATE KEY UPDATE
            hoscode = VALUES(hoscode),
            hname = VALUES(hname),
            sml_size = VALUES(sml_size),
            updated_by = VALUES(updated_by);
        `);
        await db.query(`
          UPDATE personnel_data70
          SET sml_size = ${sqlEsc(newSize)}, facility_size = ${sqlEsc(newSize)}
          WHERE sml_seq = ${smlSeq};
        `);

        // ล้างรายการ manual_parked_slot เดิมเมื่อเปลี่ยนขนาดเพื่อให้โครงสร้างใหม่สอดคล้องกับขนาดที่เลือก
        await db.query(`DELETE FROM manpower_framework WHERE sml_seq = ${smlSeq};`);
        if (plan.slots.length > 0) {
          const vals = plan.slots.map((sl) => `(
            ${smlSeq}, ${sqlEsc(plan.hname)}, ${sqlEsc(sl.work_group)}, ${sl.slot_order},
            ${sqlEsc(sl.old_position_no || '')}, ${sqlEsc(sl.new_position_no || '')},
            ${sqlEsc(sl.framework_position)}, ${sqlEsc(sl.framework_level)},
            ${sqlEsc(sl.assigned_cid || '')}, ${sqlEsc(sl.acting_note || '')}, ${sqlEsc(sl.remark || '')},
            ${isCustomManpowerSlotRow(sl) ? 1 : 0}
          )`);
          await db.query(`
            INSERT INTO manpower_framework (
              sml_seq, hname, work_group, slot_order,
              old_position_no, new_position_no, framework_position, framework_level,
              assigned_cid, acting_note, remark, is_custom_slot
            ) VALUES ${vals.join(',')};
          `);
        }

        // อัปเดต work_group ของคนจริงตามผังใหม่
        for (const sl of plan.slots) {
          if (sl.d70_row && sl.d70_row.cid && !sl.is_vacant) {
            const origWg = normalizeSpaces(sl.d70_row.work_group || '');
            if (origWg !== sl.work_group) {
              await db.query(`UPDATE personnel_data70 SET work_group = ${sqlEsc(sl.work_group)} WHERE cid = ${sqlEsc(sl.d70_row.cid)};`);
            }
          }
        }

        // ลบ VAC ส่วนเกินที่ถูกย้ายเข้ากล่องพัก
        const safeVacDels = (plan.vac_cids_to_delete || []).filter((c) => String(c).toUpperCase().startsWith('VAC'));
        if (safeVacDels.length > 0) {
          await db.query(`DELETE FROM personnel_data70 WHERE sml_seq = ${smlSeq} AND cid IN (${safeVacDels.map((c) => sqlEsc(c)).join(',')});`);
        }

        // บันทึกอัตราว่างส่วนเกินจากการลดขนาดลงกล่องพัก manpower_replaced_positions
        let archivedCount = 0;
        if (plan.archived_vacants && plan.archived_vacants.length > 0) {
          const qExRp = await db.query(`SELECT old_position_no FROM manpower_replaced_positions WHERE sml_seq = ${smlSeq};`);
          const exKeys = new Set((qExRp.rows || []).map((r) => normalizePositionNoKey(r.old_position_no || '')));
          for (const av of plan.archived_vacants) {
            const pk = normalizePositionNoKey(av.old_position_no || '');
            if (pk && exKeys.has(pk)) continue;
            if (pk) exKeys.add(pk);
            await db.query(`
              INSERT INTO manpower_replaced_positions (
                sml_seq, hname, sml_size, work_group, old_position_no, old_position_name, old_level,
                replaced_by_position, replaced_by_slot_order, replaced_by_position_no, replaced_by_fullname,
                reason, source_file
              ) VALUES (
                ${smlSeq}, ${sqlEsc(plan.hname)}, ${sqlEsc(newSize)}, ${sqlEsc(av.work_group || '')},
                ${sqlEsc(av.old_position_no || '')}, ${sqlEsc(av.old_position_name || '')}, ${sqlEsc(av.old_level || '')},
                ${sqlEsc(`ปรับลดขนาดเป็น ${newSize} (${newQuota} อัตรา)`)}, 0, '', '',
                ${sqlEsc(`ปรับเปลี่ยนขนาด รพ.สต. จาก ${oldSize} เป็น ${newSize} — ย้ายอัตราว่างส่วนเกิน (${av.old_position_name || '-'} ${av.old_position_no || '-'}) มาพักไว้รอขอใช้ในอนาคต`)},
                'size_change_shrink'
              );
            `);
            archivedCount++;
          }
        }

        await db.query('COMMIT;');
        const actorName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
        await writeAuditLog(db, {
          actorCid: auth.adminCid,
          actorName,
          actorRole: auth.status?.role || 'admin',
          actionType: 'UPDATE_FACILITY_SIZE',
          targetCid: `HOSP_${smlSeq}`,
          targetName: `${smlSeq}. ${plan.hname}`,
          changedFields: `เปลี่ยนขนาดหน่วยบริการ ${oldSize} → ${newSize} (${newQuota} อัตรา) | hoscode=${hoscode || '-'} | ช่องทั้งหมดหลังปรับ=${plan.slots.length} | พักอัตราว่างส่วนเกิน=${archivedCount}`,
          ipAddress: clientIp
        });

        db.close();
        return new Response(JSON.stringify({
          success: true,
          sml_seq: smlSeq,
          hoscode,
          old_size: oldSize,
          new_size: newSize,
          facility_size: newSize,
          quota: getStandardGroupQuotaBySize(newSize),
          expected_quota: newQuota,
          slots_count: plan.slots.length,
          archived_count: archivedCount,
          message: `เปลี่ยนขนาด "${plan.hname}" จาก ${oldSize} เป็นขนาด ${newSize} (${newQuota} อัตรา) ลงฐานข้อมูลถาวรเรียบร้อยแล้ว!` +
            (archivedCount > 0 ? `\n📦 ย้ายอัตราว่างส่วนเกินจำนวน ${archivedCount} ช่องไปเก็บในกล่องพักทะเบียนเลขตำแหน่งเดิมด้านล่างสุดแล้ว` : '')
        }), { headers: corsHeaders });
      } catch (txErr) {
        try { await db.query('ROLLBACK;'); } catch (_) {}
        throw txErr;
      }
    }

    // Admin Action (#091): เพิ่มกรอบตำแหน่งพิเศษรายกลุ่มงาน (is_custom_slot = 1)
    if (action === 'add_custom_manpower_slot') {
      await ensureAdminUsersTable(db);
      await ensureManpowerFrameworkTable(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const smlSeq = Number(body.sml_seq || 0);
      const hname = normalizeSpaces(body.hname || '');
      const workGroup = normalizeFrameworkWorkGroup(body.work_group || '');
      const fwPos = normalizeSpaces(body.framework_position || '');
      const fwLvl = normalizeSpaces(body.framework_level || 'ปก./ชก.');
      const rawPosNo = normalizeSpaces(body.new_position_no || '');
      const posNo = isDummyOrPendingPositionNo(rawPosNo) ? '' : formatPositionNumber(rawPosNo);
      const rawRemark = normalizeSpaces(body.remark || '');
      const remark = rawRemark.includes('[กรอบอนุมัติเพิ่ม]') ? rawRemark : `[กรอบอนุมัติเพิ่ม]${rawRemark ? ' ' + rawRemark : ' ขยายกรอบพิเศษเฉพาะรายแห่ง'}`;

      if (!smlSeq || !hname || !fwPos || workGroup === 'ผอ.รพ.สต.') {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'กรุณาระบุ รพ.สต., กลุ่มงาน (บริหารฯ/ส่งเสริมฯ/เวชปฏิบัติฯ) และชื่อตำแหน่งให้ครบถ้วน' }), { status: 400, headers: corsHeaders });
      }

      const qMaxOrd = await db.query(`SELECT COALESCE(MAX(slot_order), 0) AS max_ord FROM manpower_framework WHERE sml_seq = ${smlSeq};`);
      const nextOrd = Number(qMaxOrd.rows?.[0]?.max_ord || 0) + 1;

      await db.query(`
        INSERT INTO manpower_framework (
          sml_seq, hname, work_group, slot_order,
          old_position_no, new_position_no, framework_position, framework_level,
          assigned_cid, acting_note, remark, is_custom_slot
        ) VALUES (
          ${smlSeq}, ${sqlEsc(hname)}, ${sqlEsc(workGroup)}, ${nextOrd},
          ${sqlEsc(posNo)}, ${sqlEsc(posNo)}, ${sqlEsc(fwPos)}, ${sqlEsc(fwLvl)},
          '', '', ${sqlEsc(remark)}, 1
        );
      `);

      const actorName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
      await writeAuditLog(db, {
        actorCid: auth.adminCid,
        actorName,
        actorRole: auth.status?.role || 'admin',
        actionType: 'ADD_CUSTOM_MANPOWER_SLOT',
        targetCid: `HOSP_${smlSeq}`,
        targetName: `${smlSeq}. ${hname}`,
        changedFields: `เพิ่มกรอบอนุมัติพิเศษ (is_custom_slot=1): ${fwPos} (${fwLvl}) ใน${workGroup} | เลขตำแหน่ง: ${posNo || 'รอเลขตำแหน่ง'}`,
        ipAddress: clientIp
      });

      db.close();
      return new Response(JSON.stringify({
        success: true,
        sml_seq: smlSeq,
        slot_order: nextOrd,
        message: `เพิ่มกรอบตำแหน่งพิเศษ "${fwPos} ${fwLvl}" ใน${workGroup} เรียบร้อยแล้ว (ติดแท็กกรอบอนุมัติเพิ่ม — ปุ่มตรวจสอบมาตรฐาน S/M/L จะไม่ลบช่องนี้ทิ้ง)`
      }), { headers: corsHeaders });
    }

    // Admin Action (#091): พัก/ลดกรอบตำแหน่งว่างรายช่องลงกล่องพัก manpower_replaced_positions (source_file = 'manual_parked_slot')
    if (action === 'park_manpower_slot') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureManpowerFrameworkTable(db);
      await ensureManpowerReplacedPositionsTable(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const smlSeq = Number(body.sml_seq || 0);
      const hname = normalizeSpaces(body.hname || '');
      const smlSize = String(body.sml_size || 'S').trim().toUpperCase();
      const slotId = Number(body.slot_id || 0);
      const slotOrder = Number(body.slot_order || 0);
      const workGroup = normalizeFrameworkWorkGroup(body.work_group || '');
      const fwPos = normalizeSpaces(body.framework_position || 'ตำแหน่งเดิม');
      const fwLvl = normalizeSpaces(body.framework_level || '');
      const rawPosNo = normalizeSpaces(body.position_no || '');
      const posNo = isDummyOrPendingPositionNo(rawPosNo) ? '' : formatPositionNumber(rawPosNo);
      const isCustomSlot = Number(body.is_custom_slot || 0) === 1;
      const reasonInput = normalizeSpaces(body.reason || '');

      if (!smlSeq || !hname || !workGroup) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'ข้อมูลช่องตำแหน่งไม่ครบถ้วน' }), { status: 400, headers: corsHeaders });
      }
      if (workGroup === 'ผอ.รพ.สต.') {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'ไม่สามารถพัก/ลดกรอบตำแหน่ง ผอ.รพ.สต. ได้' }), { status: 400, headers: corsHeaders });
      }

      // ตรวจสอบหากช่องมี id ใน manpower_framework ว่าไม่มีผู้ครองตำแหน่งตัวจริง
      if (slotId > 0) {
        const qChk = await db.query(`SELECT id, assigned_cid FROM manpower_framework WHERE id = ${slotId} AND sml_seq = ${smlSeq} LIMIT 1;`);
        const row = qChk.rows && qChk.rows[0];
        if (row && cleanCid13(row.assigned_cid || '').length === 13) {
          db.close();
          return new Response(JSON.stringify({ success: false, message: 'ไม่สามารถพัก/ลดกรอบตำแหน่งที่มีผู้ครองตัวจริงอยู่ได้ กรุณาปลดผู้ครองตำแหน่งออกก่อน' }), { status: 400, headers: corsHeaders });
        }
      }

      await db.query('START TRANSACTION;');
      try {
        if (slotId > 0) {
          await db.query(`DELETE FROM manpower_framework WHERE id = ${slotId} AND sml_seq = ${smlSeq};`);
        } else if (posNo) {
          await db.query(`DELETE FROM manpower_framework WHERE sml_seq = ${smlSeq} AND (TRIM(new_position_no) = ${sqlEsc(posNo)} OR TRIM(old_position_no) = ${sqlEsc(posNo)}) AND TRIM(COALESCE(assigned_cid, '')) = '' LIMIT 1;`);
        } else if (slotOrder > 0) {
          await db.query(`DELETE FROM manpower_framework WHERE sml_seq = ${smlSeq} AND slot_order = ${slotOrder} AND TRIM(COALESCE(assigned_cid, '')) = '' LIMIT 1;`);
        }

        // หากมีแถว VAC ใน personnel_data70 ที่ตรงกับเลขตำแหน่งนี้ ให้ลบออกเพื่อไม่ให้กลับมาแสดงซ้ำในผังหลัก (เก็บเลขไว้ในกล่องพักด้านล่างแทน)
        if (posNo) {
          await db.query(`
            DELETE FROM personnel_data70
            WHERE sml_seq = ${smlSeq}
              AND UPPER(TRIM(cid)) LIKE 'VAC%'
              AND REPLACE(TRIM(COALESCE(position_no, '')), '-', '') = ${sqlEsc(posNo.replace(/[-\s]/g, ''))};
          `);
        }

        const parkSource = isCustomSlot ? 'manual_parked_custom_slot' : 'manual_parked_slot';
        const parkReason = reasonInput || (isCustomSlot
          ? `พัก/ลดกรอบตำแหน่งอนุมัติเพิ่มพิเศษ (${fwPos}) ลงกล่องพักโดยแอดมิน (สามารถกดกู้คืนกลับขึ้นผังได้ตลอดเวลา)`
          : `พัก/ลดกรอบตำแหน่งว่าง (${fwPos}) ลงกล่องพักโดยแอดมิน (ลดกรอบรวมลง 1 อัตรา — สามารถกดกู้คืนกลับขึ้นผังได้ตลอดเวลา)`);

        await db.query(`
          INSERT INTO manpower_replaced_positions (
            sml_seq, hname, sml_size, work_group, old_position_no, old_position_name, old_level,
            replaced_by_position, replaced_by_slot_order, replaced_by_position_no, replaced_by_fullname,
            reason, source_file
          ) VALUES (
            ${smlSeq}, ${sqlEsc(hname)}, ${sqlEsc(smlSize)}, ${sqlEsc(workGroup)},
            ${sqlEsc(posNo || '(รอเลขตำแหน่ง)')}, ${sqlEsc(fwPos)}, ${sqlEsc(fwLvl)},
            ${sqlEsc(isCustomSlot ? 'พักกรอบอนุมัติเพิ่ม' : 'พัก/ลดกรอบรายช่อง')}, ${slotOrder}, '', '',
            ${sqlEsc(parkReason)}, ${sqlEsc(parkSource)}
          );
        `);

        await db.query('COMMIT;');
        const actorName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
        await writeAuditLog(db, {
          actorCid: auth.adminCid,
          actorName,
          actorRole: auth.status?.role || 'admin',
          actionType: 'PARK_MANPOWER_SLOT',
          targetCid: `HOSP_${smlSeq}`,
          targetName: `${smlSeq}. ${hname}`,
          changedFields: `พัก/ลดกรอบ: ${fwPos} (${fwLvl}) ใน${workGroup} | เลขตำแหน่ง: ${posNo || '(รอเลขตำแหน่ง)'}`,
          ipAddress: clientIp
        });

        db.close();
        return new Response(JSON.stringify({
          success: true,
          message: `พัก/ลดกรอบตำแหน่ง "${fwPos}" (${posNo || 'รอเลขตำแหน่ง'}) ลงกล่องพักด้านล่างสุดเรียบร้อยแล้ว (สามารถกดกู้คืนกลับขึ้นผังได้ตลอดเวลา)`
        }), { headers: corsHeaders });
      } catch (txErr) {
        try { await db.query('ROLLBACK;'); } catch (_) {}
        throw txErr;
      }
    }

    // Admin Action (#091): กู้คืนตำแหน่งจากกล่องพัก manpower_replaced_positions กลับขึ้นผังโครงสร้าง
    if (action === 'restore_parked_manpower_slot') {
      await ensureAdminUsersTable(db);
      await ensureManpowerFrameworkTable(db);
      await ensureManpowerReplacedPositionsTable(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const smlSeq = Number(body.sml_seq || 0);
      const parkedId = Number(body.parked_id || 0);
      if (!smlSeq || !parkedId) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'ไม่พบรหัสรายการพักตำแหน่งที่ต้องการกู้คืน' }), { status: 400, headers: corsHeaders });
      }

      const qRp = await db.query(`SELECT * FROM manpower_replaced_positions WHERE id = ${parkedId} AND sml_seq = ${smlSeq} LIMIT 1;`);
      const rp = qRp.rows && qRp.rows[0];
      if (!rp) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'ไม่พบรายการพักตำแหน่งนี้ในฐานข้อมูล (อาจถูกกู้คืนไปแล้ว)' }), { status: 404, headers: corsHeaders });
      }

      const wg = normalizeFrameworkWorkGroup(rp.work_group || 'กลุ่มเวชปฏิบัติครอบครัว');
      const posName = normalizeSpaces(rp.old_position_name || 'นักวิชาการสาธารณสุข');
      const posLvl = normalizeSpaces(rp.old_level || 'ปก./ชก.');
      const rawOldNo = normalizeSpaces(rp.old_position_no || '');
      const posNo = isDummyOrPendingPositionNo(rawOldNo) || rawOldNo === '(รอเลขตำแหน่ง)' ? '' : formatPositionNumber(rawOldNo);
      const wasManualStdPark = String(rp.source_file || '').trim() === 'manual_parked_slot';
      const restoreAsCustom = wasManualStdPark ? 0 : 1;

      await db.query('START TRANSACTION;');
      try {
        await db.query(`DELETE FROM manpower_replaced_positions WHERE id = ${parkedId};`);
        const qMaxOrd = await db.query(`SELECT COALESCE(MAX(slot_order), 0) AS max_ord FROM manpower_framework WHERE sml_seq = ${smlSeq};`);
        const nextOrd = Number(qMaxOrd.rows?.[0]?.max_ord || 0) + 1;
        const remarkStr = restoreAsCustom
          ? `[กรอบอนุมัติเพิ่ม] กู้คืนจากกล่องพัก (${posNo || 'รอเลขตำแหน่ง'})`
          : `กู้คืนอัตราว่างจากกล่องพัก (${posNo || 'รอเลขตำแหน่ง'})`;

        await db.query(`
          INSERT INTO manpower_framework (
            sml_seq, hname, work_group, slot_order,
            old_position_no, new_position_no, framework_position, framework_level,
            assigned_cid, acting_note, remark, is_custom_slot
          ) VALUES (
            ${smlSeq}, ${sqlEsc(rp.hname || '')}, ${sqlEsc(wg)}, ${nextOrd},
            ${sqlEsc(posNo)}, ${sqlEsc(posNo)}, ${sqlEsc(posName)}, ${sqlEsc(posLvl)},
            '', '', ${sqlEsc(remarkStr)}, ${restoreAsCustom}
          );
        `);

        await db.query('COMMIT;');
        const actorName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
        await writeAuditLog(db, {
          actorCid: auth.adminCid,
          actorName,
          actorRole: auth.status?.role || 'admin',
          actionType: 'RESTORE_PARKED_MANPOWER_SLOT',
          targetCid: `HOSP_${smlSeq}`,
          targetName: `${smlSeq}. ${rp.hname || ''}`,
          changedFields: `กู้คืนตำแหน่งจากกล่องพักกลับขึ้นผัง: ${posName} (${posLvl}) ใน${wg} | เลขตำแหน่ง: ${posNo || '-'} | custom=${restoreAsCustom}`,
          ipAddress: clientIp
        });

        db.close();
        return new Response(JSON.stringify({
          success: true,
          message: `กู้คืนตำแหน่ง "${posName}" (${posNo || 'รอเลขตำแหน่ง'}) กลับขึ้นผังโครงสร้างใน${wg} เรียบร้อยแล้ว!`
        }), { headers: corsHeaders });
      } catch (txErr) {
        try { await db.query('ROLLBACK;'); } catch (_) {}
        throw txErr;
      }
    }

    if (action === 'process_manpower_unassign') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureManpowerFrameworkTable(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const cid = cleanCid13(body.cid || '');
      const reasonCode = String(body.reason_code || '').trim();
      const sourceSmlSeq = Number(body.source_sml_seq || 0);
      const sourceHname = normalizeSpaces(body.source_hname || '');
      const sourceSmlSize = String(body.source_sml_size || '').trim().toUpperCase();
      const sourceSlotOrder = Number(body.source_slot_order || 0);
      const rawSourceSlots = Array.isArray(body.source_slots) ? body.source_slots : null;

      const targetSmlSeq = Number(body.target_sml_seq || (reasonCode === 'move_same_hosp' ? sourceSmlSeq : 0));
      const targetHname = normalizeSpaces(body.target_hname || (reasonCode === 'move_same_hosp' ? sourceHname : ''));
      const targetSmlSize = String(body.target_sml_size || (reasonCode === 'move_same_hosp' ? sourceSmlSize : '')).trim().toUpperCase();
      const targetMode = String(body.target_mode || 'existing_slot').trim(); // 'existing_slot' | 'new_slot'
      const targetSlotOrder = Number(body.target_slot_order || 0);
      const targetSlotId = Number(body.target_slot_id || 0);
      const rawTargetSlots = Array.isArray(body.target_slots) ? body.target_slots : null;
      const newSlotReq = (body.new_slot && typeof body.new_slot === 'object') ? body.new_slot : null;

      const nowTh = new Date(Date.now() + (7 * 60 * 60 * 1000));
      const defaultBeDate = `${nowTh.getUTCFullYear() + 543}-${String(nowTh.getUTCMonth() + 1).padStart(2, '0')}-${String(nowTh.getUTCDate()).padStart(2, '0')}`;
      const effectiveDate = formatThaiDateISO(body.effective_date || '') || defaultBeDate;
      const note = normalizeSpaces(body.note || '');
      const autoRemarkSource = body.auto_remark_source !== false;
      const syncToData70 = body.sync_to_data70 !== false;

      const REASON_LABEL_MAP = {
        move_same_hosp: 'ย้ายตำแหน่งภายใน รพ.สต.',
        move_other_hosp: 'ย้ายไป รพ.สต.อื่น',
        deceased: 'เสียชีวิต',
        transfer_other_province: 'ย้ายไปต่างจังหวัด',
        transfer_other_agency: 'ย้ายไปหน่วยงานอื่น',
        retired: 'เกษียณอายุ'
      };
      const SEPARATION_CODES = new Set(['deceased', 'transfer_other_province', 'transfer_other_agency', 'retired']);

      if (cid.length !== 13) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'กรุณาระบุเลขประจำตัวประชาชน 13 หลักของผู้ครองตำแหน่งให้ถูกต้อง' }), { headers: corsHeaders });
      }
      if (!REASON_LABEL_MAP[reasonCode]) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'กรุณาเลือกเหตุผลการปลดออก / ย้ายตำแหน่ง (6 ทางเลือก) ให้ถูกต้อง' }), { headers: corsHeaders });
      }
      if (!sourceSmlSeq || sourceSmlSeq < 1 || sourceSmlSeq > 133 || !sourceHname) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'ข้อมูล รพ.สต. ต้นทางไม่ถูกต้อง' }), { headers: corsHeaders });
      }

      const reasonLabel = REASON_LABEL_MAP[reasonCode];
      const isMove = (reasonCode === 'move_same_hosp' || reasonCode === 'move_other_hosp');
      const isSeparation = SEPARATION_CODES.has(reasonCode);

      if (reasonCode === 'move_other_hosp') {
        if (!targetSmlSeq || targetSmlSeq < 1 || targetSmlSeq > 133 || !targetHname) {
          db.close();
          return new Response(JSON.stringify({ success: false, message: 'กรุณาเลือก รพ.สต. ปลายทางให้ถูกต้อง' }), { headers: corsHeaders });
        }
        if (targetSmlSeq === sourceSmlSeq) {
          db.close();
          return new Response(JSON.stringify({ success: false, message: 'รพ.สต. ปลายทางซ้ำกับ รพ.สต. ต้นทาง กรุณาเลือกข้อ 1 (ย้ายภายใน รพ.สต.ตัวเอง)' }), { headers: corsHeaders });
        }
      }

      const qPerson = await db.query(`SELECT * FROM personnel_data70 WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci LIMIT 1;`);
      const pRow = (qPerson.rows && qPerson.rows.length > 0) ? qPerson.rows[0] : null;
      const personName = (pRow && normalizeSpaces(pRow.fullname)) || await resolvePersonNameByCid(db, cid, cid);

      const wgOrder = {
        'ผอ.รพ.สต.': 0,
        'กลุ่มบริหารสาธารณสุข': 1,
        'กลุ่มส่งเสริมป้องกันควบคุมโรค': 2,
        'กลุ่มเวชปฏิบัติครอบครัว': 3
      };
      const sortAndResequence = (arr) => {
        arr.sort((a, b) => {
          const ga = Object.prototype.hasOwnProperty.call(wgOrder, a.work_group) ? wgOrder[a.work_group] : 99;
          const gb = Object.prototype.hasOwnProperty.call(wgOrder, b.work_group) ? wgOrder[b.work_group] : 99;
          if (ga !== gb) return ga - gb;
          return Number(a.slot_order || 0) - Number(b.slot_order || 0);
        });
        arr.forEach((s, idx) => { s.slot_order = idx + 1; });
        return arr;
      };
      const normalizeSlotObj = (s, smlSeqVal, hnameVal, fallbackOrder) => ({
        id: Number(s.id || 0),
        sml_seq: smlSeqVal,
        hname: hnameVal,
        work_group: normalizeFrameworkWorkGroup(s.work_group || ''),
        slot_order: Number(s.slot_order || fallbackOrder) || fallbackOrder,
        old_position_no: normalizeSpaces(s.old_position_no || ''),
        new_position_no: normalizeSpaces(s.new_position_no || ''),
        framework_position: normalizeSpaces(s.framework_position || ''),
        framework_level: normalizeSpaces(s.framework_level || ''),
        assigned_cid: cleanCid13(s.assigned_cid || ''),
        acting_note: normalizeSpaces(s.acting_note || ''),
        remark: normalizeSpaces(s.remark || '')
      });

      const buildNewSlotPayload = (destSeq, destName, nextOrder) => {
        const wg = normalizeFrameworkWorkGroup(newSlotReq?.work_group || pRow?.work_group || 'กลุ่มเวชปฏิบัติครอบครัว');
        const fwPos = normalizeSpaces(newSlotReq?.framework_position || '') ||
          (wg === 'ผอ.รพ.สต.' ? 'ผู้อำนวยการโรงพยาบาลส่งเสริมสุขภาพตำบล' : (pRow?.current_position || 'นักสาธารณสุข'));
        const fwLvl = normalizeSpaces(newSlotReq?.framework_level || '') || (pRow?.current_level || 'ปก./ชก.');
        const newPos = normalizeSpaces(newSlotReq?.new_position_no || '');
        const oldPos = normalizeSpaces(newSlotReq?.old_position_no || newPos || '');
        return {
          sml_seq: destSeq,
          hname: destName,
          work_group: wg,
          slot_order: nextOrder,
          old_position_no: oldPos,
          new_position_no: newPos,
          framework_position: fwPos,
          framework_level: fwLvl,
          assigned_cid: cid,
          acting_note: normalizeSpaces(newSlotReq?.acting_note || ''),
          remark: normalizeSpaces(newSlotReq?.remark || `ย้ายมาลงตำแหน่งใหม่ วันที่ ${effectiveDate}${note ? ' - ' + note : ''}`).slice(0, 255)
        };
      };

      // ตรวจสอบช่องปลายทางล่วงหน้าก่อนแก้ไขฐานข้อมูล (ป้องกันผูกซ้ำหรือทับตำแหน่งที่มีผู้ครองอยู่แล้ว)
      let destSlotSummary = null;
      let preparedSourceSlots = null;
      let preparedTargetSlots = null;
      let targetUseExistingDbRows = false;
      let targetDbRowToUpdate = null;
      let targetNewSlotToInsert = null;

      if (rawSourceSlots && rawSourceSlots.length > 0) {
        preparedSourceSlots = rawSourceSlots.map((s, idx) => normalizeSlotObj(s, sourceSmlSeq, sourceHname, idx + 1));
      } else {
        const qSrcDb = await db.query(`SELECT * FROM manpower_framework WHERE sml_seq = ${sourceSmlSeq} ORDER BY slot_order ASC, id ASC;`);
        preparedSourceSlots = (qSrcDb.rows || []).map((s, idx) => normalizeSlotObj(s, sourceSmlSeq, sourceHname, idx + 1));
      }

      // หาช่องต้นทางที่จะปลดออก
      let srcIdx = preparedSourceSlots.findIndex((s) => s.assigned_cid === cid && (!sourceSlotOrder || s.slot_order === sourceSlotOrder));
      if (srcIdx === -1) {
        srcIdx = preparedSourceSlots.findIndex((s) => s.assigned_cid === cid);
      }
      const srcSlotMeta = srcIdx >= 0 ? { ...preparedSourceSlots[srcIdx] } : {
        slot_order: sourceSlotOrder || 0,
        work_group: pRow?.work_group || '',
        framework_position: pRow?.current_position || '',
        new_position_no: pRow?.position_no || ''
      };

      // ตรวจสอบและเตรียมข้อมูลปลายทาง (ข้อ 1 และ ข้อ 2)
      if (reasonCode === 'move_same_hosp') {
        if (targetMode === 'existing_slot') {
          const tIdx = preparedSourceSlots.findIndex((s, i) => i !== srcIdx && s.slot_order === targetSlotOrder);
          if (tIdx === -1) {
            db.close();
            return new Response(JSON.stringify({ success: false, message: 'ไม่พบช่องว่างปลายทางที่เลือกใน รพ.สต. ปัจจุบัน' }), { headers: corsHeaders });
          }
          if (preparedSourceSlots[tIdx].assigned_cid && preparedSourceSlots[tIdx].assigned_cid !== cid) {
            const occName = await resolvePersonNameByCid(db, preparedSourceSlots[tIdx].assigned_cid, preparedSourceSlots[tIdx].assigned_cid);
            db.close();
            return new Response(JSON.stringify({ success: false, message: `⚠️ ช่องปลายทางลำดับที่ ${targetSlotOrder} มีผู้ครองตำแหน่งอยู่แล้ว (${occName})` }), { headers: corsHeaders });
          }
          destSlotSummary = { ...preparedSourceSlots[tIdx], sml_seq: sourceSmlSeq, hname: sourceHname };
        } else if (targetMode === 'new_slot') {
          const ns = buildNewSlotPayload(sourceSmlSeq, sourceHname, preparedSourceSlots.length + 1);
          destSlotSummary = { ...ns };
        } else {
          db.close();
          return new Response(JSON.stringify({ success: false, message: 'รูปแบบช่องปลายทางไม่ถูกต้อง' }), { headers: corsHeaders });
        }
      } else if (reasonCode === 'move_other_hosp') {
        const qTgtDb = await db.query(`SELECT * FROM manpower_framework WHERE sml_seq = ${targetSmlSeq} ORDER BY slot_order ASC, id ASC;`);
        const tgtDbRows = (qTgtDb.rows || []).map((s, idx) => normalizeSlotObj(s, targetSmlSeq, targetHname, idx + 1));

        if (tgtDbRows.length > 0) {
          targetUseExistingDbRows = true;
          if (targetMode === 'existing_slot') {
            let matchRow = null;
            if (targetSlotId > 0) {
              matchRow = tgtDbRows.find((r) => r.id === targetSlotId);
            }
            if (!matchRow && targetSlotOrder > 0) {
              matchRow = tgtDbRows.find((r) => r.slot_order === targetSlotOrder);
            }
            if (!matchRow) {
              db.close();
              return new Response(JSON.stringify({ success: false, message: `ไม่พบช่องว่างปลายทางที่เลือกใน ${targetHname}` }), { headers: corsHeaders });
            }
            if (matchRow.assigned_cid && matchRow.assigned_cid !== cid) {
              const occName = await resolvePersonNameByCid(db, matchRow.assigned_cid, matchRow.assigned_cid);
              db.close();
              return new Response(JSON.stringify({ success: false, message: `⚠️ ช่องปลายทางลำดับที่ ${matchRow.slot_order} ของ ${targetHname} มีผู้ครองตำแหน่งแล้ว (${occName})` }), { headers: corsHeaders });
            }
            targetDbRowToUpdate = matchRow;
            destSlotSummary = { ...matchRow, sml_seq: targetSmlSeq, hname: targetHname };
          } else if (targetMode === 'new_slot') {
            const maxOrder = tgtDbRows.reduce((m, r) => Math.max(m, r.slot_order), 0);
            targetNewSlotToInsert = buildNewSlotPayload(targetSmlSeq, targetHname, maxOrder + 1);
            destSlotSummary = { ...targetNewSlotToInsert };
          }
        } else {
          // รพ.สต. ปลายทางยังไม่เคยบันทึกกรอบใน DB -> ใช้ target_slots (ร่างอัตโนมัติ) จากฝั่ง Frontend
          if (rawTargetSlots && rawTargetSlots.length > 0) {
            preparedTargetSlots = rawTargetSlots.map((s, idx) => normalizeSlotObj(s, targetSmlSeq, targetHname, idx + 1));
          } else {
            preparedTargetSlots = [];
          }
          if (targetMode === 'existing_slot') {
            const tIdx = preparedTargetSlots.findIndex((s) => s.slot_order === targetSlotOrder);
            if (tIdx === -1) {
              db.close();
              return new Response(JSON.stringify({ success: false, message: `ไม่พบช่องว่างปลายทางลำดับที่ ${targetSlotOrder} ของ ${targetHname}` }), { headers: corsHeaders });
            }
            if (preparedTargetSlots[tIdx].assigned_cid && preparedTargetSlots[tIdx].assigned_cid !== cid) {
              const occName = await resolvePersonNameByCid(db, preparedTargetSlots[tIdx].assigned_cid, preparedTargetSlots[tIdx].assigned_cid);
              db.close();
              return new Response(JSON.stringify({ success: false, message: `⚠️ ช่องปลายทางลำดับที่ ${targetSlotOrder} ของ ${targetHname} มีผู้ครองตำแหน่งแล้ว (${occName})` }), { headers: corsHeaders });
            }
            preparedTargetSlots[tIdx].assigned_cid = cid;
            destSlotSummary = { ...preparedTargetSlots[tIdx], sml_seq: targetSmlSeq, hname: targetHname };
          } else if (targetMode === 'new_slot') {
            const ns = buildNewSlotPayload(targetSmlSeq, targetHname, preparedTargetSlots.length + 1);
            preparedTargetSlots.push(ns);
            sortAndResequence(preparedTargetSlots);
            destSlotSummary = { ...ns };
          }
        }
      }

      // สร้างข้อความหมายเหตุสาเหตุการว่างสำหรับช่องเดิม
      let sourceVacancyRemark = '';
      if (autoRemarkSource) {
        const destDesc = reasonCode === 'move_same_hosp'
          ? `ย้ายไปช่อง ${destSlotSummary?.framework_position || destSlotSummary?.work_group || 'ใหม่'} ใน รพ.สต.เดียวกัน`
          : reasonCode === 'move_other_hosp'
            ? `ย้ายไป ${targetHname} (${destSlotSummary?.framework_position || destSlotSummary?.work_group || ''})`
            : reasonLabel;
        sourceVacancyRemark = `ว่าง (${personName} ${destDesc} วันที่ ${effectiveDate}${note ? ' - ' + note : ''})`.slice(0, 255);
      }

      // 1) ป้องกันการผูกคนซ้ำ 2 ตำแหน่งทั่วทั้งจังหวัด: ปลด cid ออกจากทุกแถวใน manpower_framework ก่อน
      await db.query(`
        UPDATE manpower_framework
        SET assigned_cid = ''
        WHERE TRIM(assigned_cid) COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci;
      `);

      // 2) ปรับช่องต้นทางใน preparedSourceSlots ให้ว่าง (และย้ายลงช่องใหม่หากเป็นข้อ 1)
      if (preparedSourceSlots.length > 0) {
        preparedSourceSlots.forEach((s, i) => {
          if (s.assigned_cid === cid) {
            s.assigned_cid = '';
            if (autoRemarkSource && sourceVacancyRemark && (i === srcIdx || srcIdx === -1)) {
              s.remark = sourceVacancyRemark;
            }
          }
        });

        if (reasonCode === 'move_same_hosp') {
          if (targetMode === 'existing_slot') {
            const tIdx = preparedSourceSlots.findIndex((s, i) => i !== srcIdx && s.slot_order === targetSlotOrder);
            if (tIdx >= 0) {
              preparedSourceSlots[tIdx].assigned_cid = cid;
              if (note) {
                preparedSourceSlots[tIdx].remark = normalizeSpaces(
                  preparedSourceSlots[tIdx].remark
                    ? `${preparedSourceSlots[tIdx].remark} | ย้ายลงตำแหน่ง ${effectiveDate}: ${note}`
                    : `ย้ายลงตำแหน่ง ${effectiveDate}: ${note}`
                ).slice(0, 255);
              }
              destSlotSummary = { ...preparedSourceSlots[tIdx] };
            }
          } else if (targetMode === 'new_slot') {
            const ns = buildNewSlotPayload(sourceSmlSeq, sourceHname, preparedSourceSlots.length + 1);
            preparedSourceSlots.push(ns);
            sortAndResequence(preparedSourceSlots);
            destSlotSummary = { ...ns };
          }
        }

        sortAndResequence(preparedSourceSlots);
        await db.query(`DELETE FROM manpower_framework WHERE sml_seq = ${sourceSmlSeq};`);
        for (const sl of preparedSourceSlots) {
          await db.query(`
            INSERT INTO manpower_framework (
              sml_seq, hname, work_group, slot_order,
              old_position_no, new_position_no, framework_position, framework_level,
              assigned_cid, acting_note, remark
            ) VALUES (
              ${sl.sml_seq},
              ${sqlEsc(sl.hname)},
              ${sqlEsc(sl.work_group)},
              ${sl.slot_order},
              ${sqlEsc(sl.old_position_no)},
              ${sqlEsc(sl.new_position_no)},
              ${sqlEsc(sl.framework_position)},
              ${sqlEsc(sl.framework_level)},
              ${sqlEsc(sl.assigned_cid)},
              ${sqlEsc(sl.acting_note)},
              ${sqlEsc(sl.remark)}
            );
          `);
        }
      }

      // 3) บันทึกช่องปลายทางสำหรับข้อ 2 (ย้ายไป รพ.สต.อื่น)
      if (reasonCode === 'move_other_hosp') {
        if (targetUseExistingDbRows) {
          if (targetMode === 'existing_slot' && targetDbRowToUpdate) {
            const moveRemark = normalizeSpaces(
              targetDbRowToUpdate.remark
                ? `${targetDbRowToUpdate.remark} | ย้ายมาจาก ${sourceHname} (${effectiveDate})${note ? ' - ' + note : ''}`
                : `ย้ายมาจาก ${sourceHname} (${effectiveDate})${note ? ' - ' + note : ''}`
            ).slice(0, 255);
            await db.query(`
              UPDATE manpower_framework
              SET assigned_cid = ${sqlEsc(cid)},
                  remark = ${sqlEsc(moveRemark)}
              WHERE id = ${targetDbRowToUpdate.id};
            `);
          } else if (targetMode === 'new_slot' && targetNewSlotToInsert) {
            const ns = targetNewSlotToInsert;
            await db.query(`
              INSERT INTO manpower_framework (
                sml_seq, hname, work_group, slot_order,
                old_position_no, new_position_no, framework_position, framework_level,
                assigned_cid, acting_note, remark
              ) VALUES (
                ${ns.sml_seq},
                ${sqlEsc(ns.hname)},
                ${sqlEsc(ns.work_group)},
                ${ns.slot_order},
                ${sqlEsc(ns.old_position_no)},
                ${sqlEsc(ns.new_position_no)},
                ${sqlEsc(ns.framework_position)},
                ${sqlEsc(ns.framework_level)},
                ${sqlEsc(ns.assigned_cid)},
                ${sqlEsc(ns.acting_note)},
                ${sqlEsc(ns.remark)}
              );
            `);
          }
        } else if (preparedTargetSlots && preparedTargetSlots.length > 0) {
          // ตรวจสอบไม่ให้คนอื่นในร่างปลายทางซ้ำกับ cid ที่เพิ่งย้ายมา และลบกรณี cid โผล่ซ้ำ
          preparedTargetSlots.forEach((s) => {
            if (s.assigned_cid === cid && s !== destSlotSummary && s.slot_order !== destSlotSummary?.slot_order) {
              s.assigned_cid = '';
            }
          });
          // ตรวจสอบคนอื่นในร่างปลายทางว่าไม่มีใครถูกผูกไว้ใน รพ.สต. อื่นอยู่แล้ว
          const otherDraftCids = preparedTargetSlots
            .map((s) => s.assigned_cid)
            .filter((c) => c.length === 13 && c !== cid);
          if (otherDraftCids.length > 0) {
            const inList = otherDraftCids.map((c) => sqlEsc(c)).join(', ');
            const qAssignedElsewhere = await db.query(`
              SELECT TRIM(assigned_cid) AS cid
              FROM manpower_framework
              WHERE sml_seq <> ${targetSmlSeq}
                AND TRIM(assigned_cid) COLLATE utf8_general_ci IN (${inList});
            `);
            const busyElsewhere = new Set((qAssignedElsewhere.rows || []).map((r) => cleanCid13(r.cid)));
            preparedTargetSlots.forEach((s) => {
              if (s.assigned_cid !== cid && busyElsewhere.has(s.assigned_cid)) {
                s.assigned_cid = '';
              }
            });
          }

          sortAndResequence(preparedTargetSlots);
          await db.query(`DELETE FROM manpower_framework WHERE sml_seq = ${targetSmlSeq};`);
          for (const sl of preparedTargetSlots) {
            await db.query(`
              INSERT INTO manpower_framework (
                sml_seq, hname, work_group, slot_order,
                old_position_no, new_position_no, framework_position, framework_level,
                assigned_cid, acting_note, remark
              ) VALUES (
                ${sl.sml_seq},
                ${sqlEsc(sl.hname)},
                ${sqlEsc(sl.work_group)},
                ${sl.slot_order},
                ${sqlEsc(sl.old_position_no)},
                ${sqlEsc(sl.new_position_no)},
                ${sqlEsc(sl.framework_position)},
                ${sqlEsc(sl.framework_level)},
                ${sqlEsc(sl.assigned_cid)},
                ${sqlEsc(sl.acting_note)},
                ${sqlEsc(sl.remark)}
              );
            `);
          }
        }
      }

      // 4) อัปเดตฐานข้อมูลจริง personnel_data70 + ประวัติ change_date_X + ซิงก์ tbmain
      let syncedData70 = false;
      let histSlotUsed = 0;
      if (syncToData70 && pRow) {
        // บันทึกประวัติย้าย/พ้นจากตำแหน่งลงช่องครั้งที่ 8-14 เพื่อไม่ทับครั้งที่ 1-7 ที่จำกัดเฉพาะ 16 ตำแหน่งมาตรฐาน
        for (let hIdx = 8; hIdx <= 14; hIdx++) {
          const hd = String(pRow[`change_date_${hIdx}`] || '').trim();
          const hp = String(pRow[`change_pos_${hIdx}`] || '').trim();
          if (!hd && (!hp || hp === 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง')) {
            histSlotUsed = hIdx;
            break;
          }
        }

        if (isMove && destSlotSummary) {
          const destSeq = reasonCode === 'move_other_hosp' ? targetSmlSeq : sourceSmlSeq;
          const destName = reasonCode === 'move_other_hosp' ? targetHname : sourceHname;
          const destSize = (reasonCode === 'move_other_hosp' ? targetSmlSize : sourceSmlSize) || pRow.sml_size || '';
          const destWg = destSlotSummary.work_group || pRow.work_group || '';
          const destPosNo = destSlotSummary.new_position_no || destSlotSummary.old_position_no || pRow.position_no || '';
          const histPosLabel = sanitizeData70ChangePos8To14(destSlotSummary.framework_position || pRow.current_position || '');
          const histLvlLabel = sanitizeData70ChangeLevel8To14(destSlotSummary.framework_level || pRow.current_level || '');

          const setParts = [
            `sml_seq = ${destSeq}`,
            `hname = ${sqlEsc(destName)}`,
            `sml_size = ${sqlEsc(destSize)}`,
            `work_group = ${sqlEsc(destWg)}`,
            `position_no = ${sqlEsc(destPosNo)}`,
            `employment_status = ''`,
            `employment_status_date = ${sqlEsc(effectiveDate)}`,
            `employment_status_note = ${sqlEsc(note || `${reasonLabel} -> ${destName}`)}`
          ];
          if (histSlotUsed >= 8 && histSlotUsed <= 14 && (histPosLabel || histLvlLabel)) {
            setParts.push(
              `change_date_${histSlotUsed} = ${sqlEsc(effectiveDate)}`,
              `change_pos_${histSlotUsed} = ${sqlEsc(histPosLabel.slice(0, 150))}`,
              `change_level_${histSlotUsed} = ${sqlEsc(histLvlLabel.slice(0, 100))}`
            );
          }

          await db.query(`
            UPDATE personnel_data70
            SET ${setParts.join(', ')}
            WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci;
          `);

          // ขาออก (#077): หากลูกจ้างประจำย้ายไป รพ.สต. อื่น ให้ดึงเลขตำแหน่งข้าราชการเดิมของ รพ.สต. ต้นทางคืนเป็น [อัตราว่าง] อัตโนมัติ
          if (reasonCode === 'move_other_hosp' && isOutOfFrameworkOrPermanentPosition2570(pRow.current_position || '', pRow.personnel_type || '', pRow.position_no || '')) {
            await restoreParkedCivilPositionForPermanentEmployee(db, {
              permCid: cid,
              prevSmlSeq: sourceSmlSeq,
              slotOrder: srcSlotMeta.slot_order || 0,
              prevHname: sourceHname,
              prevSmlSize: sourceSmlSize,
              permFullname: pRow.fullname || cid,
              departureReason: `ย้ายไป ${destName}`,
              defaultBeToday: effectiveDate
            });
          }

          await syncData70ToLegacyTables(db, {
            cid,
            fullname: pRow.fullname || '',
            current_position: pRow.current_position || destSlotSummary.framework_position || '',
            current_level: pRow.current_level || destSlotSummary.framework_level || '',
            hname: destName,
            bank_account: pRow.bank_account || '',
            email: pRow.email || ''
          }, normPhone(pRow.phone || ''));
          syncedData70 = true;
        } else if (isSeparation) {
          const setParts = [
            `employment_status = ${sqlEsc(reasonLabel)}`,
            `employment_status_date = ${sqlEsc(effectiveDate)}`,
            `employment_status_note = ${sqlEsc(note)}`
          ];
          histSlotUsed = 0;

          await db.query(`
            UPDATE personnel_data70
            SET ${setParts.join(', ')}
            WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(cid)} COLLATE utf8_general_ci;
          `);

          // ขาออก (#077): หากผู้ที่พ้นสภาพเป็นลูกจ้างประจำ/ตำแหน่งนอกกรอบ ให้ดึงเลขตำแหน่งข้าราชการเดิมจากกล่องพักคืนเป็น [อัตราว่าง] ในช่องเดิมทันที
          if (isOutOfFrameworkOrPermanentPosition2570(pRow.current_position || '', pRow.personnel_type || '', pRow.position_no || '')) {
            await restoreParkedCivilPositionForPermanentEmployee(db, {
              permCid: cid,
              prevSmlSeq: sourceSmlSeq,
              slotOrder: srcSlotMeta.slot_order || 0,
              prevHname: sourceHname,
              prevSmlSize: sourceSmlSize,
              permFullname: pRow.fullname || cid,
              departureReason: reasonLabel,
              defaultBeToday: effectiveDate
            });
          }

          // ซิงก์สถานะพ้นจากตำแหน่งไปยัง tbmain โดยไม่ทำลายเลขบัตรหรือชื่อ-สกุลเดิม
          const cleanBasePos = String(pRow.current_position || '').replace(/\s*\[(เสียชีวิต|ย้ายไปต่างจังหวัด|ย้ายไปหน่วยงานอื่น|เกษียณอายุ)\]\s*/g, '').trim();
          await syncData70ToLegacyTables(db, {
            cid,
            fullname: pRow.fullname || '',
            current_position: cleanBasePos ? `${cleanBasePos} [${reasonLabel}]` : `[${reasonLabel}]`,
            current_level: pRow.current_level || '',
            hname: pRow.hname || sourceHname,
            bank_account: pRow.bank_account || '',
            email: pRow.email || ''
          }, normPhone(pRow.phone || ''));
          syncedData70 = true;
        }
      }

      // 5) บันทึก Admin Audit Log (UPDATE_FRAMEWORK)
      const actorDisplayName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
      const srcDesc = `รพ.สต.ลำดับ ${sourceSmlSeq} ${sourceHname} (ช่อง ${srcSlotMeta.slot_order || '-'} ${srcSlotMeta.framework_position || srcSlotMeta.work_group || ''})`;
      let auditDetail = '';
      if (reasonCode === 'move_same_hosp') {
        auditDetail = `ปลดออกและย้ายภายใน รพ.สต.เดียวกัน: ${srcDesc} -> ช่อง ${destSlotSummary?.slot_order || '-'} (${destSlotSummary?.framework_position || ''} / ${destSlotSummary?.work_group || ''} เลขตำแหน่ง ${destSlotSummary?.new_position_no || '-'})`;
      } else if (reasonCode === 'move_other_hosp') {
        auditDetail = `ปลดออกและย้ายข้าม รพ.สต.: ${srcDesc} -> รพ.สต.ลำดับ ${targetSmlSeq} ${targetHname} (ช่อง ${destSlotSummary?.slot_order || '-'} ${destSlotSummary?.framework_position || ''} เลขตำแหน่ง ${destSlotSummary?.new_position_no || '-'})`;
      } else {
        auditDetail = `ปลดผู้ครองตำแหน่ง (${reasonLabel}): ${srcDesc} -> ช่องเดิมปรับเป็น [อัตราว่าง]`;
      }
      auditDetail += ` | วันที่มีผล: ${effectiveDate}`;
      if (note) auditDetail += ` | หมายเหตุ: ${note}`;
      if (syncedData70) auditDetail += ` | ซิงก์ data70 + tbmain${histSlotUsed > 0 ? ` (ประวัติครั้งที่ ${histSlotUsed})` : ''}`;

      await writeAuditLog(db, {
        actorCid: auth.adminCid,
        actorName: actorDisplayName,
        actorRole: auth.status?.role || 'admin',
        actionType: 'UPDATE_FRAMEWORK',
        targetCid: cid,
        targetName: personName,
        changedFields: auditDetail,
        ipAddress: clientIp
      });

      const successMsg = reasonCode === 'move_same_hosp'
        ? `ย้าย "${personName}" ไปลงตำแหน่ง "${destSlotSummary?.framework_position || ''}" (${destSlotSummary?.work_group || ''}) ใน ${sourceHname} และปรับช่องเดิมเป็น [อัตราว่าง] เรียบร้อยแล้ว!`
        : reasonCode === 'move_other_hosp'
          ? `ย้าย "${personName}" ไปลงตำแหน่ง "${destSlotSummary?.framework_position || ''}" ที่ ${targetHname} และปรับช่องเดิมเป็น [อัตราว่าง] เรียบร้อยแล้ว!`
          : `ปลด "${personName}" ออกจากตำแหน่ง (เหตุผล: ${reasonLabel}) และปรับช่องเดิมเป็น [อัตราว่าง] เรียบร้อยแล้ว!`;

      db.close();
      return new Response(JSON.stringify({
        success: true,
        reason_code: reasonCode,
        reason_label: reasonLabel,
        cid,
        person_name: personName,
        source_sml_seq: sourceSmlSeq,
        target_sml_seq: isMove ? (reasonCode === 'move_other_hosp' ? targetSmlSeq : sourceSmlSeq) : 0,
        effective_date: effectiveDate,
        synced_data70: syncedData70,
        hist_slot_used: histSlotUsed,
        message: successMsg
      }), { headers: corsHeaders });
    }

    if (action === 'import_manpower_framework_batch') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureManpowerFrameworkTable(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const items = Array.isArray(body.items) ? body.items : [];
      const fileName = normalizeSpaces(body.file_name || '') || 'framework_import.xlsx';
      if (items.length === 0) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'ไม่พบรายการกรอบอัตรากำลังสำหรับนำเข้า' }), { headers: corsHeaders });
      }

      // โหลดแผนที่ชื่อ-สกุล -> cid จาก personnel_data70 + tbmain + person (Fallback กรณีไฟล์ไม่ได้แคชค่าสูตร Excel ในช่อง K)
      const cleanMfCalc = (v) => {
        const s = normalizeSpaces(v || '');
        if (!s || s.startsWith('=') || /^#(N\/A|REF!|VALUE!|NAME\?|DIV\/0!|NUM!|NULL!)$/i.test(s)) return '';
        return s;
      };
      const nameToCid = new Map();
      const qAllP = await db.query('SELECT cid, fullname FROM personnel_data70;');
      for (const p of (qAllP.rows || [])) {
        const nm = normalizeSpaces(p.fullname || '');
        const c13 = cleanCid13(p.cid);
        if (nm && c13.length === 13) nameToCid.set(nm, c13);
      }
      try {
        const qTb = await db.query('SELECT idno, nname FROM tbmain WHERE idno IS NOT NULL AND nname IS NOT NULL;');
        for (const p of (qTb.rows || [])) {
          const nm = normalizeSpaces(p.nname || '');
          const c13 = cleanCid13(p.idno);
          if (nm && c13.length === 13 && !nameToCid.has(nm)) nameToCid.set(nm, c13);
        }
      } catch (_) {}
      try {
        const qPs = await db.query('SELECT idno, nname FROM person WHERE idno IS NOT NULL AND nname IS NOT NULL;');
        for (const p of (qPs.rows || [])) {
          const nm = normalizeSpaces(p.nname || '');
          const c13 = cleanCid13(p.idno);
          if (nm && c13.length === 13 && !nameToCid.has(nm)) nameToCid.set(nm, c13);
        }
      } catch (_) {}

      // จัดกลุ่มตาม sml_seq
      const bySml = new Map();
      const seenCidGlobal = new Set();
      let duplicateCidsSkipped = 0;

      for (const raw of items) {
        const smlSeq = Number(raw.sml_seq || 0);
        const hname = cleanMfCalc(raw.hname);
        if (!smlSeq || smlSeq < 1 || smlSeq > 999 || !hname) continue;

        let cid = cleanCid13(cleanMfCalc(raw.assigned_cid));
        if (cid.length !== 13 && raw.fullname) {
          const cleanNm = cleanMfCalc(raw.fullname);
          if (cleanNm && cleanNm !== 'ว่าง' && !cleanNm.includes('อัตราว่าง')) {
            cid = nameToCid.get(cleanNm) || '';
          }
        }
        if (cid.length === 13) {
          if (seenCidGlobal.has(cid)) {
            cid = '';
            duplicateCidsSkipped++;
          } else {
            seenCidGlobal.add(cid);
          }
        }

        if (!bySml.has(smlSeq)) bySml.set(smlSeq, []);
        const list = bySml.get(smlSeq);
        const oldPosNo = cleanMfCalc(raw.old_position_no);
        const newPosNo = cleanMfCalc(raw.new_position_no) || oldPosNo;
        list.push({
          sml_seq: smlSeq,
          hname,
          work_group: normalizeFrameworkWorkGroup(cleanMfCalc(raw.work_group)),
          slot_order: Number(raw.slot_order || (list.length + 1)) || (list.length + 1),
          old_position_no: oldPosNo,
          new_position_no: newPosNo,
          framework_position: cleanMfCalc(raw.framework_position),
          framework_level: cleanMfCalc(raw.framework_level),
          assigned_cid: cid,
          acting_note: cleanMfCalc(raw.acting_note),
          remark: cleanMfCalc(raw.remark)
        });
      }

      const isDryRun = Boolean(body.dry_run === true || body.dry_run === '1' || body.dry_run === 1);

      // แปลงรายการเข้าสู่แผนการ Upsert (อัปเดตตำแหน่งเดิมตาม position_no / slot_order และเพิ่มรายการใหม่โดยไม่ซ้ำซ้อน)
      const upsertPlan = []; // [{ smlSeq, ops: [{ mode: 'update'|'insert', existingId, sl }] }]
      let totalSlots = 0;
      let updateCount = 0;
      let insertCount = 0;
      let occupiedCount = 0;
      let vacantCount = 0;
      let actingCount = 0;
      let dedupedSlots = 0;

      for (const [smlSeq, rawList] of bySml.entries()) {
        // 1. กรองแถวตำแหน่งซ้ำซ้อนภายในไฟล์นำเข้า (ยึดแถวล่าสุดตามเลขที่ตำแหน่งหรือลำดับที่)
        const dedupMap = new Map();
        for (const sl of rawList) {
          const posKey = (sl.new_position_no || sl.old_position_no || '').replace(/\s+/g, '').toLowerCase();
          const key = posKey ? `pos:${posKey}` : `slot:${sl.slot_order}`;
          if (dedupMap.has(key)) dedupedSlots++;
          dedupMap.set(key, sl);
        }
        const cleanList = Array.from(dedupMap.values());

        // 2. ดึงตำแหน่งที่มีอยู่เดิมในฐานข้อมูลของ รพ.สต. นี้ เพื่อจับคู่ Upsert
        const qEx = await db.query(`
          SELECT id, slot_order, old_position_no, new_position_no
          FROM manpower_framework
          WHERE sml_seq = ${smlSeq}
          ORDER BY slot_order ASC, id ASC;
        `);
        const exRows = qEx.rows || [];
        const usedExIds = new Set();

        const findExistingMatch = (sl) => {
          const normP = (s) => String(s || '').replace(/\s+/g, '').toLowerCase();
          const nKey = normP(sl.new_position_no);
          const oKey = normP(sl.old_position_no);
          if (nKey) {
            const hit = exRows.find((r) => !usedExIds.has(Number(r.id)) && (normP(r.new_position_no) === nKey || normP(r.old_position_no) === nKey));
            if (hit) return hit;
          }
          if (oKey) {
            const hit = exRows.find((r) => !usedExIds.has(Number(r.id)) && (normP(r.old_position_no) === oKey || normP(r.new_position_no) === oKey));
            if (hit) return hit;
          }
          const bySlot = exRows.find((r) => !usedExIds.has(Number(r.id)) && Number(r.slot_order) === Number(sl.slot_order));
          return bySlot || null;
        };

        const ops = [];
        for (const sl of cleanList) {
          totalSlots++;
          if (sl.assigned_cid && sl.assigned_cid.length === 13) occupiedCount++;
          else vacantCount++;
          if (sl.acting_note) actingCount++;

          const hit = findExistingMatch(sl);
          if (hit) {
            const exId = Number(hit.id);
            usedExIds.add(exId);
            updateCount++;
            ops.push({ mode: 'update', existingId: exId, sl });
          } else {
            insertCount++;
            ops.push({ mode: 'insert', existingId: 0, sl });
          }
        }
        upsertPlan.push({ smlSeq, ops });
      }

      if (isDryRun) {
        db.close();
        return new Response(JSON.stringify({
          success: true,
          dry_run: true,
          hospitals_count: bySml.size,
          total_slots: totalSlots,
          update_count: updateCount,
          insert_count: insertCount,
          occupied_count: occupiedCount,
          vacant_count: vacantCount,
          acting_count: actingCount,
          duplicate_cids_skipped: duplicateCidsSkipped,
          deduped_slots: dedupedSlots
        }), { headers: corsHeaders });
      }

      // ดำเนินการ Upsert ภายใต้ Database Transaction เพื่อให้ปลอดภัย 100%
      let importedSlots = 0;
      await db.query('START TRANSACTION;');
      try {
        for (const plan of upsertPlan) {
          for (const op of plan.ops) {
            const sl = op.sl;
            if (sl.assigned_cid && sl.assigned_cid.length === 13) {
              // ป้องกันการครองตำแหน่งหลักซ้ำข้าม รพ.สต. (ย้ายผู้ครองออกจากตำแหน่งเดิมก่อน)
              await db.query(`
                UPDATE manpower_framework
                SET assigned_cid = ''
                WHERE TRIM(assigned_cid) COLLATE utf8_general_ci = ${sqlEsc(sl.assigned_cid)} COLLATE utf8_general_ci
                  ${op.mode === 'update' ? `AND id <> ${op.existingId}` : ''};
              `);
            }
            if (op.mode === 'update') {
              await db.query(`
                UPDATE manpower_framework SET
                  hname = ${sqlEsc(sl.hname)},
                  work_group = ${sqlEsc(sl.work_group)},
                  slot_order = ${sl.slot_order},
                  old_position_no = ${sqlEsc(sl.old_position_no)},
                  new_position_no = ${sqlEsc(sl.new_position_no)},
                  framework_position = ${sqlEsc(sl.framework_position)},
                  framework_level = ${sqlEsc(sl.framework_level)},
                  assigned_cid = ${sqlEsc(sl.assigned_cid)},
                  acting_note = ${sqlEsc(sl.acting_note)},
                  remark = ${sqlEsc(sl.remark)}
                WHERE id = ${op.existingId};
              `);
            } else {
              await db.query(`
                INSERT INTO manpower_framework (
                  sml_seq, hname, work_group, slot_order,
                  old_position_no, new_position_no, framework_position, framework_level,
                  assigned_cid, acting_note, remark
                ) VALUES (
                  ${sl.sml_seq}, ${sqlEsc(sl.hname)}, ${sqlEsc(sl.work_group)}, ${sl.slot_order},
                  ${sqlEsc(sl.old_position_no)}, ${sqlEsc(sl.new_position_no)}, ${sqlEsc(sl.framework_position)}, ${sqlEsc(sl.framework_level)},
                  ${sqlEsc(sl.assigned_cid)}, ${sqlEsc(sl.acting_note)}, ${sqlEsc(sl.remark)}
                );
              `);
            }
            importedSlots++;
          }
        }
        await db.query('COMMIT;');
      } catch (txErr) {
        try { await db.query('ROLLBACK;'); } catch (_) {}
        console.error('import_manpower_framework_batch transaction failed:', txErr);
        db.close();
        return new Response(JSON.stringify({
          success: false,
          message: 'เกิดข้อผิดพลาดระหว่างบันทึกข้อมูลกรอบอัตรากำลัง ระบบได้ยกเลิกการเปลี่ยนแปลงทั้งหมด (Rollback) เรียบร้อยแล้ว'
        }), { status: 500, headers: corsHeaders });
      }

      const actorDisplayName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
      await writeAuditLog(db, {
        actorCid: auth.adminCid,
        actorName: actorDisplayName,
        actorRole: auth.status?.role || 'admin',
        actionType: 'UPDATE_FRAMEWORK',
        targetCid: 'BATCH',
        targetName: `นำเข้ากรอบอัตรากำลัง ${bySml.size} รพ.สต. (${importedSlots} อัตรา)`,
        changedFields: `นำเข้าแบบ Upsert (Transaction) จากไฟล์: ${fileName} | รพ.สต.: ${bySml.size} แห่ง | อัปเดตเดิม: ${updateCount} | เพิ่มใหม่: ${insertCount} | อัตราว่าง: ${vacantCount}` +
          (duplicateCidsSkipped > 0 ? ` | ตัดผู้ครองซ้ำ: ${duplicateCidsSkipped}` : ''),
        ipAddress: clientIp
      });

      db.close();
      return new Response(JSON.stringify({
        success: true,
        hospitals_count: bySml.size,
        imported_slots: importedSlots,
        update_count: updateCount,
        insert_count: insertCount,
        occupied_count: occupiedCount,
        vacant_count: vacantCount,
        acting_count: actingCount,
        duplicate_cids_skipped: duplicateCidsSkipped,
        message: `นำเข้ากรอบอัตรากำลังสำเร็จ ${bySml.size} รพ.สต. (รวม ${importedSlots} อัตรา | อัปเดต ${updateCount}, เพิ่มใหม่ ${insertCount}, อัตราว่าง ${vacantCount})` +
          (duplicateCidsSkipped > 0 ? ` | ข้ามเลข 13 หลักซ้ำ ${duplicateCidsSkipped} รายการ` : '')
      }), { headers: corsHeaders });
    }

    // ========================================================================
    // นำเข้า "กรอบโครงสร้างอัตรากำลังปีงบประมาณ 2570" (145 รพ.สต. | Size S/M/L)
    // รองรับ Preview เปรียบเทียบกรอบเก่า vs ใหม่, ปรับเกลี่ยตำแหน่ง (Reclassification),
    // ปรับเลข ผอ.รพ.สต. ตรงสายงาน (ไม่สร้างอัตราว่างซ้ำ), ตรวจจับเลขพิมพ์ผิด + แปลงเลขไทยอัตโนมัติ
    // ========================================================================
    if (action === 'import_manpower_2570') {
      const rawHospitals = Array.isArray(body.hospitals) ? body.hospitals : [];
      const isDryRun = Boolean(body.dry_run === true || body.dry_run === '1' || body.dry_run === 1);
      const syncPersonnelData70 = body.sync_personnel_data70 !== false;
      const fileName = normalizeSpaces(body.file_name || '') || 'manpower_2570_import';
      const batchId = normalizeSpaces(body.batch_id || '');
      const chunkIndex = Number(body.chunk_index || 0) || 0;
      const chunkTotal = Number(body.chunk_total || 0) || 0;
      const totalHospitalsInBatch = Number(body.total_hospitals_in_batch || 0) || 0;
      const todayBe = getTodayBeIsoStr();

      // ใช้ In-Isolate Schema Cache (_ensuredTablesCache) ข้าม DDL ซ้ำซ้อนทุกชุด (และข้าม auditLog DDL ตอน Dry-Run)
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureManpowerFrameworkTable(db);
      await ensureManpowerReplacedPositionsTable(db);
      if (!isDryRun) await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      if (rawHospitals.length === 0) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'ไม่พบข้อมูล รพ.สต. สำหรับนำเข้ากรอบโครงสร้าง 2570' }), { headers: corsHeaders });
      }
      if (rawHospitals.length > 25 && !isDryRun) {
        db.close();
        return new Response(JSON.stringify({
          success: false,
          message: 'เพื่อป้องกัน Timeout กรุณาส่งบันทึกแบบแบ่งชุด (Chunked Save) ไม่เกิน 25 รพ.สต. ต่อ 1 คำขอ (แนะนำ 3 รพ.สต./ชุด)'
        }), { status: 400, headers: corsHeaders });
      }

      // ขั้นตอนที่ 1: เตรียมรายการ รพ.สต. ในชุดนี้ (เช่น 3 แห่ง) พร้อมรวบรวม sml_seq, hoscode, cid, ชื่อ และเลขตำแหน่ง เพื่อดึง DB แบบ Batch Query ครั้งเดียว (แก้ N+1 Query)
      const preparedHospitals = [];
      const skippedInvalidHospitals = [];
      const seenSeqInChunk = new Set();
      const chunkSeqs = [];
      const chunkHoscodesSet = new Set();
      const chunkCidsSet = new Set();
      const chunkNamesSet = new Set();
      const chunkCompactPosSet = new Set();
      let totalHoscodeResolved = 0;

      for (const hRaw of rawHospitals) {
        const smlSeq = Number(thaiToArabicDigits(hRaw.sml_seq || 0)) || 0;
        const hname = normalizeHospitalShortPrefix(thaiToArabicDigits(hRaw.hname || ''));
        const sourceFile = normalizeSpaces(hRaw.source_file || '');
        if (!smlSeq || smlSeq < 1 || smlSeq > 999 || !hname) {
          skippedInvalidHospitals.push({
            source_file: sourceFile || fileName,
            hname: hname || '(ไม่ระบุชื่อ รพ.สต.)',
            sml_seq: smlSeq,
            reason: !smlSeq ? 'ไม่สามารถจับคู่ลำดับ รพ.สต. (sml_seq) ได้' : 'ไม่พบชื่อ รพ.สต.'
          });
          continue;
        }
        if (seenSeqInChunk.has(smlSeq)) continue;
        seenSeqInChunk.add(smlSeq);
        chunkSeqs.push(smlSeq);

        let hoscode = String(thaiToArabicDigits(hRaw.hoscode || '')).replace(/[^0-9]/g, '');
        if (hoscode.length === 4) hoscode = hoscode.padStart(5, '0');
        if (hoscode.length !== 5 || hoscode === '00000') {
          const resolvedHc = resolveHoscodeFromChospital(hname, hRaw.tam || '', hRaw.amp || '', '');
          if (resolvedHc && resolvedHc.hoscode) {
            hoscode = resolvedHc.hoscode;
            totalHoscodeResolved++;
          } else {
            hoscode = '';
          }
        }
        if (hoscode.length === 5 && hoscode !== '00000') chunkHoscodesSet.add(hoscode);

        const rawSlots = Array.isArray(hRaw.slots) ? hRaw.slots : [];
        let smlSize = String(thaiToArabicDigits(hRaw.sml_size || '')).trim().toUpperCase();
        if (!['S', 'M', 'L'].includes(smlSize)) {
          smlSize = rawSlots.length <= 7 ? 'S' : (rawSlots.length <= 12 ? 'M' : 'L');
        }
        const expectedQuota = smlSize === 'S' ? 7 : (smlSize === 'M' ? 12 : 14);

        for (const s of rawSlots) {
          if (!s) continue;
          const sc = cleanCid13(thaiToArabicDigits(s.assigned_cid || ''));
          if (sc.length === 13) chunkCidsSet.add(sc);
          const sNm = normalizeSpaces(thaiToArabicDigits(s.fullname || ''));
          if (sNm && !/^[-–—\s]*ว่าง[-–—\s]*$/.test(sNm) && sNm !== '-' && !sNm.includes('อัตราว่าง')) {
            chunkNamesSet.add(sNm);
          }
          const posCands = [s.new_position_no, s.old_position_no, s.reclass_old_position_no];
          const remStr = normalizeSpaces(thaiToArabicDigits(s.remark || ''));
          const mRemPos = remStr.match(/(?:55[\s-]*0?1[\s-]*06[\s-]*\d{3,4}[\s-]*\d{1,3}|01[\s-]*0[\s-]*1\s*\(\s*-?\s*ถ\s*\)[\s-]*\d{1,3})\s*(?:\([ถอ]\))?/g);
          if (mRemPos) posCands.push(...mRemPos);
          for (const pc of posCands) {
            const pcClean = normalizeSpaces(thaiToArabicDigits(pc || '')).replace(/[…\.]{2,}/g, '').trim();
            const healedPc = autoHealMalformed2570PositionNo(pcClean, s.framework_position || '');
            const fp = healedPc.wasHealed ? healedPc.healed : formatPositionNumber(pcClean);
            const pk = normalizePositionNoKey(fp);
            if (pk) chunkCompactPosSet.add(pk);
          }
        }

        preparedHospitals.push({ smlSeq, hname, sourceFile, hoscode, rawSlots, smlSize, expectedQuota });
      }

      // ขั้นตอนที่ 2: Batch SELECT ข้อมูลบุคลากรจาก personnel_data70 เฉพาะชุด รพ.สต. ที่นำเข้า (Web-First #057: 1 Query เดียว -> In-Memory Map)
      const d70ByCid = new Map();
      const d70ByPosKey = new Map();
      const d70AllRowsBySeq = new Map();
      const d70VacantBySeqPosKey = new Map();
      const d70VacantRowsBySeq = new Map();
      const d70DirectorBySeq = new Map();
      const nameToCid = new Map();
      const existingMfBySeq = new Map();

      if (chunkSeqs.length > 0) {
        const d70Conds = [`sml_seq IN (${chunkSeqs.join(',')})`];
        const cidsArr = Array.from(chunkCidsSet);
        if (cidsArr.length > 0) {
          d70Conds.push(`TRIM(cid) IN (${cidsArr.map((c) => sqlEsc(c)).join(',')})`);
        }
        const namesArr = Array.from(chunkNamesSet);
        if (namesArr.length > 0) {
          d70Conds.push(`TRIM(fullname) IN (${namesArr.map((n) => sqlEsc(n)).join(',')})`);
        }
        const posKeysArr = Array.from(chunkCompactPosSet);
        if (posKeysArr.length > 0) {
          d70Conds.push(`LOWER(REPLACE(REPLACE(TRIM(IFNULL(position_no, '')), '-', ''), ' ', '')) IN (${posKeysArr.map((p) => sqlEsc(p)).join(',')})`);
        }

        const qScopedD70 = await db.query(`
          SELECT cid, seq_no, sml_seq, sml_size, facility_size, hname, fullname,
                 current_position, current_level, work_group, position_no, position_history,
                 personnel_type, edu_degree, salary, position_allowance, allowance,
                 pts_allowance, psr_allowance, ch11_allowance, total_income,
                 COALESCE(employment_status, '') AS employment_status,
                 COALESCE(employment_status_date, '') AS employment_status_date,
                 COALESCE(employment_status_note, '') AS employment_status_note
          FROM personnel_data70
          WHERE ${d70Conds.join(' OR ')};
        `);
        for (const r of (qScopedD70.rows || [])) {
          const c = String(r.cid || '').trim();
          const rSeq = Number(r.sml_seq || 0);
          if (rSeq >= 1) {
            if (!d70AllRowsBySeq.has(rSeq)) d70AllRowsBySeq.set(rSeq, []);
            d70AllRowsBySeq.get(rSeq).push(r);
          }
          if (c) d70ByCid.set(c, r);
          const pKey = normalizePositionNoKey(r.position_no || '');
          if (pKey) {
            const prev = d70ByPosKey.get(pKey);
            if (!prev || (isVacantPersonnelRow(prev) && !isVacantPersonnelRow(r))) {
              d70ByPosKey.set(pKey, r);
            }
            if (isVacantPersonnelRow(r)) {
              const vKey = `${rSeq}|${pKey}`;
              if (!d70VacantBySeqPosKey.has(vKey)) d70VacantBySeqPosKey.set(vKey, r);
            }
          }
          if (isVacantPersonnelRow(r) && !isSeparatedStatusValue(r.employment_status) && !isTempMaintenanceType(r.personnel_type || '')) {
            if (!d70VacantRowsBySeq.has(rSeq)) d70VacantRowsBySeq.set(rSeq, []);
            d70VacantRowsBySeq.get(rSeq).push(r);
          }
          const nm = normalizeSpaces(r.fullname || '');
          const c13 = cleanCid13(c);
          if (nm && c13.length === 13 && !isVacantPersonnelRow(r)) {
            nameToCid.set(nm, c13);
            if (!isSeparatedStatusValue(r.employment_status) && !isTempMaintenanceType(r.personnel_type || '')) {
              const rWg = normalizeFrameworkWorkGroup(r.work_group || '');
              if ((rWg === 'ผอ.รพ.สต.' || /ผู้อำนวยการ|ผอ\./.test(r.current_position || '')) && !d70DirectorBySeq.has(rSeq)) {
                d70DirectorBySeq.set(rSeq, r);
              }
            }
          }
        }

        // ดึงชื่อ-เลข 13 หลักเสริมจาก person (เฉพาะ WHERE hoscode IN (...) ของชุดนี้) และ tbmain เฉพาะชื่อที่ยังหาไม่เจอใน personnel_data70
        const unresolvedNames = namesArr.filter((nm) => !nameToCid.has(nm));
        if (unresolvedNames.length > 0) {
          const hoscodesArr = Array.from(chunkHoscodesSet);
          try {
            const psConds = [];
            if (hoscodesArr.length > 0) psConds.push(`TRIM(hoscode) IN (${hoscodesArr.map((h) => sqlEsc(h)).join(',')})`);
            psConds.push(`TRIM(nname) IN (${unresolvedNames.map((n) => sqlEsc(n)).join(',')})`);
            const qPs = await db.query(`SELECT idno, nname FROM person WHERE idno IS NOT NULL AND nname IS NOT NULL AND (${psConds.join(' OR ')});`);
            for (const p of (qPs.rows || [])) {
              const nm = normalizeSpaces(p.nname || '');
              const c13 = cleanCid13(p.idno);
              if (nm && c13.length === 13 && !nameToCid.has(nm)) nameToCid.set(nm, c13);
            }
          } catch (_) {}

          const stillUnresolved = unresolvedNames.filter((nm) => !nameToCid.has(nm));
          if (stillUnresolved.length > 0) {
            try {
              const qTb = await db.query(`SELECT idno, nname FROM tbmain WHERE idno IS NOT NULL AND nname IS NOT NULL AND TRIM(nname) IN (${stillUnresolved.map((n) => sqlEsc(n)).join(',')});`);
              for (const p of (qTb.rows || [])) {
                const nm = normalizeSpaces(p.nname || '');
                const c13 = cleanCid13(p.idno);
                if (nm && c13.length === 13 && !nameToCid.has(nm)) nameToCid.set(nm, c13);
              }
            } catch (_) {}
          }
        }

        // Batch SELECT กรอบอัตรากำลังเดิมจาก manpower_framework เฉพาะ 3 รพ.สต. ในชุดนี้เพียง 1 Query เดียว (แทนการ Query ในลูป)
        const qExMfBatch = await db.query(`
          SELECT * FROM manpower_framework
          WHERE sml_seq IN (${chunkSeqs.join(',')})
          ORDER BY sml_seq ASC, slot_order ASC, id ASC;
        `);
        for (const mfRow of (qExMfBatch.rows || [])) {
          const sKey = Number(mfRow.sml_seq || 0);
          if (!existingMfBySeq.has(sKey)) existingMfBySeq.set(sKey, []);
          existingMfBySeq.get(sKey).push(mfRow);
        }
      }

      const hospitalPlans = [];
      let totalSlots = 0;
      let totalOccupied = 0;
      let totalVacant = 0;
      let totalReclassified = 0;
      let totalDirectorAligned = 0;
      let totalTypoWarnings = 0;
      let totalPreservedWebHigher = 0;
      let totalUpgradedFromFile = 0;
      let totalPreservedOccupied = 0;
      let totalReclassOccupiedConflicts = 0;
      let totalIgnoredFileVacant = 0;
      let totalMatchedSupplementary = 0;
      let totalAddedRealVacantFromFile = 0;
      let totalAutoSlotMatched = 0;
      let totalArchivedReplaced = 0;

      for (const prep of preparedHospitals) {
        const { smlSeq, hname, sourceFile, hoscode, rawSlots, smlSize, expectedQuota } = prep;
        const existingMfRows = existingMfBySeq.get(smlSeq) || [];
        const localD70Rows = d70AllRowsBySeq.get(smlSeq) || [];

        // 1. สร้างฐานข้อมูลตั้งต้นแบบ Web-First 100% จาก personnel_data70 ของ รพ.สต. นี้ก่อนเสมอ (ยังไม่เติม placeholder เพื่อให้จับคู่ไฟล์ Word ตรงๆ)
        const webBaseline = buildWebFirstSlotsForHospital(localD70Rows, existingMfRows, hname, smlSeq, { enforceQuota: false });

        // 2. แปลงและจัดดัชนีข้อมูลเสริมจากไฟล์นำเข้า 2570 (Supplementary Data — ห้ามสร้างแถวใหม่หรือเพิ่มอัตราว่างสมมติ)
        const dedupedFileSlots = [];
        const seenSlotOrders = new Set();
        let hasDirectorSlot = false;
        for (let rawIdx = 0; rawIdx < rawSlots.length; rawIdx++) {
          const cand = rawSlots[rawIdx] || {};
          const rawOrd = cand.staff_order !== undefined && cand.staff_order !== null && cand.staff_order !== ''
            ? Number(thaiToArabicDigits(cand.staff_order))
            : rawIdx;
          const ordVal = Number.isFinite(rawOrd) ? rawOrd : rawIdx;
          const candPos = normalizeSpaces(thaiToArabicDigits(cand.framework_position || ''));
          const candIsDir = ordVal === 0 || /ผู้อำนวยการ|ผอ\./.test(candPos) || normalizeFrameworkWorkGroup(cand.work_group || '') === 'ผอ.รพ.สต.';
          if (candIsDir) {
            if (hasDirectorSlot) {
              const dirExisting = dedupedFileSlots.find((x) => x._isDir);
              if (dirExisting) {
                if (!dirExisting.new_position_no && cand.new_position_no) dirExisting.new_position_no = cand.new_position_no;
                if ((!dirExisting.fullname || dirExisting.fullname === '-ว่าง-') && cand.fullname && cand.fullname !== '-ว่าง-') dirExisting.fullname = cand.fullname;
              }
              continue;
            }
            hasDirectorSlot = true;
            dedupedFileSlots.push({ ...cand, staff_order: 0, _isDir: true });
            seenSlotOrders.add(0);
            continue;
          }
          if (ordVal >= 1 && seenSlotOrders.has(ordVal)) continue;
          seenSlotOrders.add(ordVal);
          dedupedFileSlots.push({ ...cand, staff_order: ordVal, _isDir: false });
        }
        dedupedFileSlots.sort((a, b) => Number(a.staff_order || 0) - Number(b.staff_order || 0));

        const parsedFileEntries = dedupedFileSlots.map((s, idx) => {
          const staffOrder = Number.isFinite(Number(s.staff_order)) ? Number(s.staff_order) : idx;
          const frameworkPos = normalizeSpaces(thaiToArabicDigits(s.framework_position || ''));
          const frameworkLvl = normalizeSpaces(thaiToArabicDigits(s.framework_level || ''));
          const isDirector = Boolean(s._isDir) || staffOrder === 0 || /ผู้อำนวยการ|ผอ\./.test(frameworkPos);
          const workGroup = isDirector
            ? 'ผอ.รพ.สต.'
            : (staffOrder >= 1 && staffOrder <= 13
              ? get2570WorkGroupBySizeAndOrder(smlSize, staffOrder, frameworkPos)
              : (normalizeFrameworkWorkGroup(thaiToArabicDigits(s.work_group || '')) || get2570WorkGroupBySizeAndOrder(smlSize, staffOrder, frameworkPos)));

          const rawFullname = normalizeSpaces(thaiToArabicDigits(s.fullname || ''));
          const isVacantName = !rawFullname || /^[-–—\s]*ว่าง[-–—\s]*$/.test(rawFullname) || rawFullname === '-' || rawFullname.includes('อัตราว่าง');
          let fileCid = cleanCid13(thaiToArabicDigits(s.assigned_cid || ''));
          if (!isVacantName && fileCid.length !== 13) fileCid = nameToCid.get(rawFullname) || '';
          if (isVacantName) fileCid = '';

          let rawNewPosNo = normalizeSpaces(thaiToArabicDigits(s.new_position_no || ''));
          let rawOldPosNo = normalizeSpaces(thaiToArabicDigits(s.old_position_no || s.reclass_old_position_no || ''));
          const actingNote = normalizeSpaces(thaiToArabicDigits(s.acting_note || ''));
          const remark = normalizeSpaces(thaiToArabicDigits(s.remark || ''));
          let reclassFromPos = normalizeSpaces(thaiToArabicDigits(s.reclass_from_position || ''));

          const mReclassNote = `${remark} ${rawNewPosNo} ${rawOldPosNo}`.match(/(?:ปรับเปลี่ยนจาก|เปลี่ยนจาก)\s*(.+?)(?=\s*(?:เลขที่ตำแหน่ง|เลขตำแหน่ง|เลขเดิม|เป็น|\(|[0-9]{2,}|$))(?:\s*(?:เลขที่ตำแหน่ง|เลขตำแหน่ง|เลขเดิม)?\s*[:：]?\s*([0-9\-\s()ถอ…\.]+))?/);
          if (mReclassNote) {
            if (!reclassFromPos && mReclassNote[1]) reclassFromPos = normalizeSpaces(mReclassNote[1]);
            if (!rawOldPosNo && mReclassNote[2]) rawOldPosNo = normalizeSpaces(mReclassNote[2]);
          }
          const isReclassified = Boolean(s.is_reclassified || reclassFromPos || /ปรับเปลี่ยนจาก|เปลี่ยนจาก|เปลี่ยนเป็น|ปรับเกลี่ยกรอบ/.test(remark));

          const rawNewCleanForHeal = rawNewPosNo.replace(/[…\.]{2,}/g, '').trim();
          const healNew = autoHealMalformed2570PositionNo(rawNewCleanForHeal, frameworkPos);
          const autoHealedFromPosNo = normalizeSpaces(thaiToArabicDigits(s.auto_healed_from_pos_no || '')) || (healNew.wasHealed ? rawNewCleanForHeal : '');
          const rawNewFormatted = healNew.wasHealed ? healNew.healed : formatPositionNumber(rawNewCleanForHeal);
          const rawOldFormatted = formatPositionNumber(rawOldPosNo.replace(/[…\.]{2,}/g, '').trim());
          const fileNewPosNo = isDummyOrPendingPositionNo(rawNewFormatted) ? '' : rawNewFormatted;
          const fileOldPosNo = isDummyOrPendingPositionNo(rawOldFormatted) ? '' : rawOldFormatted;

          return {
            _idx: idx,
            _used: false,
            staffOrder,
            frameworkPos,
            frameworkLvl,
            isDirector,
            workGroup,
            rawFullname,
            isVacantName,
            fileCid,
            fileNewPosNo,
            fileOldPosNo,
            autoHealedFromPosNo,
            actingNote,
            remark,
            reclassFromPos,
            isReclassified
          };
        });

        const extractThaiFirstName2570 = (fullName) => {
          const clean = normalizeSpaces(fullName || '').replace(/^(?:ว่าที่\s*ร\.ต\.หญิง|ว่าที่\s*ร\.ต\.|นางสาว|น\.ส\.|นาง|นาย|ดร\.|พ\.ต\.ท\.|ร\.ต\.อ\.)\s*/, '').trim();
          return (clean.split(/\s+/)[0] || '').trim();
        };
        const extractThaiLastName2570 = (fullName) => {
          const clean = normalizeSpaces(fullName || '').replace(/^(?:ว่าที่\s*ร\.ต\.หญิง|ว่าที่\s*ร\.ต\.|นางสาว|น\.ส\.|นาง|นาย|ดร\.|พ\.ต\.ท\.|ร\.ต\.อ\.)\s*/, '').trim();
          const parts = clean.split(/\s+/).filter(Boolean);
          return parts.length >= 2 ? parts[parts.length - 1].trim() : '';
        };

        // ตรวจหาเลขตำแหน่งที่ซ้ำกันเองในบุคลากรตัวจริงของ รพ.สต. นี้ (เช่น กรณีกรอกเลข ผอ. ซ้ำลงบนบุคลากรอื่น)
        const posKeyHolderCountInHosp = new Map();
        for (const bs of webBaseline.slots) {
          if (bs.is_vacant) continue;
          const pk = normalizePositionNoKey(bs.new_position_no || '');
          if (pk) posKeyHolderCountInHosp.set(pk, (posKeyHolderCountInHosp.get(pk) || 0) + 1);
        }

        const matchSupplementaryEntry = (baseSlot) => {
          const basePosKey = normalizePositionNoKey(baseSlot.new_position_no || '');
          const baseCid = cleanCid13(baseSlot.assigned_cid || '');
          const baseName = normalizeSpaces(baseSlot.person_fullname || '');
          const baseIsDirector = baseSlot.work_group === 'ผอ.รพ.สต.';
          const isDupPosInHosp = Boolean(basePosKey && (posKeyHolderCountInHosp.get(basePosKey) || 0) > 1);
          // 1. จับคู่ตามเลขตำแหน่ง (ห้ามแย่งช่องที่ระบุชื่อบุคคลอื่นชัดเจนเมื่อเลขตำแหน่งใน data70 ซ้ำกัน!)
          if (basePosKey) {
            const byPos = parsedFileEntries.find((fe) => {
              if (fe._used) return false;
              const matchPos = (fe.fileNewPosNo && normalizePositionNoKey(fe.fileNewPosNo) === basePosKey) ||
                (fe.fileOldPosNo && normalizePositionNoKey(fe.fileOldPosNo) === basePosKey);
              if (!matchPos) return false;
              // หากเลขตำแหน่งซ้ำกันใน รพ.สต. เดียวกัน และในไฟล์ระบุชื่อคนอื่นชัดเจน ห้ามให้คนผิดชื่อแย่งช่อง!
              if (isDupPosInHosp && !fe.isVacantName && baseName && fe.rawFullname && normalizeSpaces(fe.rawFullname) !== baseName) {
                return false;
              }
              return true;
            });
            if (byPos) return byPos;
          }
          // 2. หากบุคลากรในเว็บเป็น ผอ.รพ.สต. อยู่แล้ว ให้จับคู่กับช่อง ผอ.รพ.สต. เฉพาะเมื่อชื่อไม่ขัดกับคนอื่นในไฟล์
          if (baseIsDirector) {
            const byDir = parsedFileEntries.find((fe) =>
              !fe._used && fe.isDirector && (fe.isVacantName || !baseName || !fe.rawFullname || normalizeSpaces(fe.rawFullname) === baseName)
            );
            if (byDir) return byDir;
            return null;
          }
          // 3. จับคู่ตามเลข 13 หลัก หรือ ชื่อ-สกุล
          if (baseCid.length === 13) {
            const byCid = parsedFileEntries.find((fe) => !fe._used && fe.fileCid === baseCid);
            if (byCid) return byCid;
          }
          if (baseName) {
            const byName = parsedFileEntries.find((fe) => !fe._used && !fe.isVacantName && normalizeSpaces(fe.rawFullname) === baseName);
            if (byName) return byName;
          }
          return null;
        };

        // 3. ระบบจับคู่และเรียงลำดับตามแผนผัง Word 2570 + Tiered Name-First Matching + Surname-Change & Duplicate PosNo Auto-Repair + Dynamic Auto-Slot Matching (#060/#061)
        //    ใช้ตรรกะกลาง Dynamic เดียวกันทุก รพ.สต. ครบทุกขนาด (S=7, M=12, L=14) ห้าม Hardcode เฉพาะแห่ง
        const fileDirectorEntry = parsedFileEntries.find((fe) => fe.isDirector) || null;
        const fileDirectorPosKey = fileDirectorEntry ? normalizePositionNoKey(fileDirectorEntry.fileNewPosNo || fileDirectorEntry.fileOldPosNo || '') : '';
        const fileDirectorCid = fileDirectorEntry ? fileDirectorEntry.fileCid : '';
        const fileDirectorName = fileDirectorEntry ? normalizeSpaces(fileDirectorEntry.rawFullname || '') : '';

        // Pass 3A-1 (Exact Person Match FIRST — CID หรือ ชื่อ-สกุล ตรงเป๊ะ):
        // ป้องกันกรณี 2 คนใน data70 มีเลขตำแหน่งซ้ำกันแล้วคนอื่นมาแย่งช่อง ผอ.รพ.สต. ของตัวจริงที่มีชื่อตรงเป๊ะในไฟล์ Word! (#061)
        const exactMatchByBaseIdx = new Map();
        const duplicatePosRepairedBaseIdxMap = new Map(); // baseIdx -> { oldPosNo, newPosNo }
        for (let idx = 0; idx < webBaseline.slots.length; idx++) {
          const baseSl = webBaseline.slots[idx];
          if (baseSl.is_vacant) continue;
          const baseCid = cleanCid13(baseSl.assigned_cid || '');
          const baseName = normalizeSpaces(baseSl.person_fullname || '');
          let exactFe = null;
          if (baseCid.length === 13) {
            exactFe = parsedFileEntries.find((fe) => !fe._used && !fe.isVacantName && fe.fileCid === baseCid);
          }
          if (!exactFe && baseName) {
            exactFe = parsedFileEntries.find((fe) => !fe._used && !fe.isVacantName && normalizeSpaces(fe.rawFullname) === baseName);
          }
          if (exactFe) {
            exactFe._used = true;
            exactFe._matchedBaseIdx = idx;
            exactMatchByBaseIdx.set(idx, exactFe);
            totalMatchedSupplementary++;
            // หากเลขตำแหน่งใน data70 ซ้ำกับบุคคลอื่นใน รพ.สต. เดียวกัน (เช่น เคยถูก directorAligned เขียนทับเลข ผอ. #069)
            // และไฟล์ Word ของช่องที่ชื่อตรงเป๊ะระบุเลขตำแหน่งจริงที่ไม่ซ้ำกับคนอื่น -> ซ่อมเลขตำแหน่งคืนให้อัตโนมัติ!
            const basePosKey = normalizePositionNoKey(baseSl.new_position_no || '');
            const isDupPos = Boolean(basePosKey && (posKeyHolderCountInHosp.get(basePosKey) || 0) > 1);
            const filePosKey = normalizePositionNoKey(exactFe.fileNewPosNo || '');
            if (isDupPos && isValidOfficialPositionNo(exactFe.fileNewPosNo) && filePosKey && filePosKey !== basePosKey) {
              const filePosOwner = d70ByPosKey.get(filePosKey);
              const filePosOwnedByOtherReal = Boolean(filePosOwner && !isVacantPersonnelRow(filePosOwner) && cleanCid13(filePosOwner.cid || '') !== baseCid);
              if (!filePosOwnedByOtherReal) {
                duplicatePosRepairedBaseIdxMap.set(idx, {
                  oldPosNo: baseSl.new_position_no,
                  newPosNo: exactFe.fileNewPosNo
                });
              }
            }
          }
        }

        // Pass 3A-2 (First-Name + Job-Family Match สำหรับกรณีเปลี่ยนนามสกุล เช่น นางจริยา ชิณวงศ์ <-> นางจริยา ดวนใหญ่ #061):
        // หากชื่อตัวตรงกันและสายงานตำแหน่งตรงกันกับช่องที่มีชื่อในไฟล์ Word ให้จับคู่พร้อมซ่อมเลขตำแหน่งที่ซ้ำซ้อนใน data70 อัตโนมัติ!
        for (let idx = 0; idx < webBaseline.slots.length; idx++) {
          if (exactMatchByBaseIdx.has(idx)) continue;
          const baseSl = webBaseline.slots[idx];
          if (baseSl.is_vacant) continue;
          const firstNameWeb = extractThaiFirstName2570(baseSl.person_fullname || '');
          const pPos = normalizeSpaces(baseSl.framework_position || '');
          if (!firstNameWeb || firstNameWeb.length < 2) continue;
          const surnameChangeFe = parsedFileEntries.find((fe) => {
            if (fe._used || fe.isVacantName || !fe.rawFullname) return false;
            const firstNameFile = extractThaiFirstName2570(fe.rawFullname);
            return firstNameFile && firstNameFile === firstNameWeb && isSameJobFamilyPosition2570(pPos, fe.frameworkPos);
          });
          if (surnameChangeFe) {
            surnameChangeFe._used = true;
            surnameChangeFe._matchedBaseIdx = idx;
            exactMatchByBaseIdx.set(idx, surnameChangeFe);
            totalMatchedSupplementary++;
            // หากเลขตำแหน่งใน data70 ซ้ำกับบุคคลอื่นใน รพ.สต. เดียวกัน (เช่น ไปซ้ำกับเลข ผอ.) และในไฟล์ช่องนี้มีเลขจริงที่ต่างออกไป -> ซ่อมเลขตำแหน่งให้อัตโนมัติ!
            const basePosKey = normalizePositionNoKey(baseSl.new_position_no || '');
            const isDupPos = Boolean(basePosKey && (posKeyHolderCountInHosp.get(basePosKey) || 0) > 1);
            if (isDupPos && isValidOfficialPositionNo(surnameChangeFe.fileNewPosNo) && normalizePositionNoKey(surnameChangeFe.fileNewPosNo) !== basePosKey) {
              duplicatePosRepairedBaseIdxMap.set(idx, {
                oldPosNo: baseSl.new_position_no,
                newPosNo: surnameChangeFe.fileNewPosNo
              });
            }
          }
        }

        // Pass 3A-2b (Same Surname + Same Job-Family + Unique Match สำหรับกรณีคำนำหน้า/ชื่อตัวสะกดผิดในไฟล์ Word เช่น นางวางอรุณี ผาสิน <-> นางสาว อรุณนี ผาสิน #068):
        for (let idx = 0; idx < webBaseline.slots.length; idx++) {
          if (exactMatchByBaseIdx.has(idx)) continue;
          const baseSl = webBaseline.slots[idx];
          if (baseSl.is_vacant) continue;
          const lastNameWeb = extractThaiLastName2570(baseSl.person_fullname || '');
          const pPos = normalizeSpaces(baseSl.framework_position || '');
          if (!lastNameWeb || lastNameWeb.length < 2) continue;
          const cands = parsedFileEntries.filter((fe) => {
            if (fe._used || fe.isVacantName || !fe.rawFullname) return false;
            const lastNameFile = extractThaiLastName2570(fe.rawFullname);
            return lastNameFile && lastNameFile === lastNameWeb && isSameJobFamilyPosition2570(pPos, fe.frameworkPos);
          });
          if (cands.length === 1) {
            const typoFe = cands[0];
            // จับคู่เฉพาะเมื่อเลขตำแหน่งจริงของคนในเว็บไม่ได้ตรงกับช่องอื่นชัดเจนในไฟล์ (ป้องกันแย่งเลข)
            const basePosKey = normalizePositionNoKey(baseSl.new_position_no || '');
            const hasExactPosOther = Boolean(basePosKey && parsedFileEntries.some((fe) => !fe._used && fe !== typoFe && normalizePositionNoKey(fe.fileNewPosNo || '') === basePosKey));
            if (!hasExactPosOther) {
              typoFe._used = true;
              typoFe._matchedBaseIdx = idx;
              exactMatchByBaseIdx.set(idx, typoFe);
              totalMatchedSupplementary++;
            }
          }
        }

        // Pass 3A-3 (Position-No Match สำหรับแถวที่เหลือ — ทั้งคนครองตำแหน่งและแถวอัตราว่างจริง):
        for (let idx = 0; idx < webBaseline.slots.length; idx++) {
          if (exactMatchByBaseIdx.has(idx)) continue;
          const baseSl = webBaseline.slots[idx];
          const supp = matchSupplementaryEntry(baseSl);
          if (supp) {
            supp._used = true;
            supp._matchedBaseIdx = idx;
            exactMatchByBaseIdx.set(idx, supp);
            totalMatchedSupplementary++;
          }
        }

        // Pass 3B (Dynamic Auto-Slot Matching ทุกขนาด S/M/L):
        // สำหรับบุคลากรที่มีตัวตนจริงใน personnel_data70 ที่ยังไม่ถูกจับคู่ใน Pass 3A
        // ให้ค้นหาช่อง "-ว่าง-" หรือช่องที่ "ปรับเปลี่ยนสายงานใหม่" ในไฟล์ Word 2570 ที่มีสายงานเดียวกันมาลงครองช่องนั้นตามเลขลำดับข้อของไฟล์ Word ทันที
        const autoMatchedBaseIdxSet = new Set();
        const archivedReplacedPositions = [];
        const archivedPosKeysSet = new Set();
        const pushArchivedReplaced = (item) => {
          const oldNo = formatPositionNumber(item.old_position_no || '');
          if (!isValidOfficialPositionNo(oldNo)) return;
          const pk = normalizePositionNoKey(oldNo);
          if (!pk || archivedPosKeysSet.has(pk)) return;
          // ห้ามพักเลขตำแหน่งที่บุคลากรตัวจริงใน รพ.สต. นี้ยังคงถือครองอยู่
          const activeHolder = webBaseline.activePeople.find((ap) => normalizePositionNoKey(ap.formatted_position_no || '') === pk);
          if (activeHolder) return;
          archivedPosKeysSet.add(pk);
          archivedReplacedPositions.push({
            sml_seq: smlSeq,
            hname,
            sml_size: webBaseline.smlSize || smlSize,
            work_group: item.work_group || inferDefaultWorkGroupFromPosition(item.old_position_name || ''),
            old_position_no: oldNo,
            old_position_name: normalizeSpaces(item.old_position_name || 'ตำแหน่งเดิม'),
            old_level: normalizeSpaces(item.old_level || 'ปก./ชก.'),
            replaced_by_position: normalizeSpaces(item.replaced_by_position || ''),
            replaced_by_slot_order: Number(item.replaced_by_slot_order || 0),
            replaced_by_position_no: formatPositionNumber(item.replaced_by_position_no || ''),
            replaced_by_fullname: normalizeSpaces(item.replaced_by_fullname || ''),
            reason: normalizeSpaces(item.reason || 'เลขตำแหน่งเดิมที่ถูกปรับเปลี่ยนตามกรอบโครงสร้างอัตรากำลังปีงบประมาณ 2570 — พักไว้รอขอใช้ในอนาคต').slice(0, 500),
            source_file: sourceFile || fileName
          });
          totalArchivedReplaced++;
        };

        for (let idx = 0; idx < webBaseline.slots.length; idx++) {
          if (exactMatchByBaseIdx.has(idx)) continue;
          const baseSl = webBaseline.slots[idx];
          if (baseSl.is_vacant) continue; // จับคู่อัตโนมัติเฉพาะคนครองตำแหน่งตัวจริงก่อน
          const pPos = normalizeSpaces(baseSl.framework_position || '');
          const pWg = baseSl.work_group || '';
          const pRealPosNo = baseSl.new_position_no || '';

          // ลำดับความสำคัญ (#068): ยึด Exact Position Base Match (เช่น ทันตฯ===ทันตฯ, พยาบาล===พยาบาล, แพทย์แผนไทย===แพทย์แผนไทย) ก่อนเสมอ แล้วจึงเทียบ Job Family!
          let candFe = null;
          for (const matchFn of [isExactSamePositionBase2570, isSameJobFamilyPosition2570]) {
            candFe = parsedFileEntries.find((fe) =>
              !fe._used && !fe.isDirector && fe.isReclassified && matchFn(pPos, fe.frameworkPos)
            );
            if (candFe) break;
            candFe = parsedFileEntries.find((fe) =>
              !fe._used && !fe.isDirector && fe.isVacantName && fe.workGroup === pWg && matchFn(pPos, fe.frameworkPos)
            );
            if (candFe) break;
            candFe = parsedFileEntries.find((fe) =>
              !fe._used && !fe.isDirector && (fe.isVacantName || fe.isReclassified) && matchFn(pPos, fe.frameworkPos)
            );
            if (candFe) break;
          }
          if (!candFe) continue;

          candFe._used = true;
          candFe._matchedBaseIdx = idx;
          exactMatchByBaseIdx.set(idx, candFe);
          autoMatchedBaseIdxSet.add(idx);
          totalMatchedSupplementary++;
          totalAutoSlotMatched++;

          // หากช่อง Word ที่จับคู่ได้เป็นช่องปรับเปลี่ยนตำแหน่ง (มีเลขตำแหน่งเดิม เช่น 55-1-06-3617-124(ถ))
          // หรือมีเลขตำแหน่งช่องว่างที่ต่างจากเลขตำแหน่งจริงของบุคคลนั้น ให้แยกเลขเดิมไปเก็บในกล่องพักด้านล่างสุดทันที
          const oldReplacedNo = isValidOfficialPositionNo(candFe.fileOldPosNo)
            ? candFe.fileOldPosNo
            : (isValidOfficialPositionNo(candFe.fileNewPosNo) ? candFe.fileNewPosNo : '');
          if (oldReplacedNo && pRealPosNo && normalizePositionNoKey(oldReplacedNo) !== normalizePositionNoKey(pRealPosNo)) {
            pushArchivedReplaced({
              work_group: candFe.workGroup || pWg,
              old_position_no: oldReplacedNo,
              old_position_name: candFe.isReclassified ? (candFe.reclassFromPos || 'ตำแหน่งเดิม') : (candFe.frameworkPos || pPos),
              old_level: candFe.frameworkLvl || 'ปก./ชก.',
              replaced_by_position: candFe.frameworkPos || pPos,
              replaced_by_slot_order: candFe.staffOrder,
              replaced_by_position_no: pRealPosNo,
              replaced_by_fullname: baseSl.person_fullname || '',
              reason: candFe.isReclassified
                ? `ปรับเปลี่ยนจาก ${candFe.reclassFromPos || 'ตำแหน่งเดิม'} (${oldReplacedNo}) เป็น ${candFe.frameworkPos} (ลำดับ ${candFe.staffOrder}) — สวมครองโดย ${baseSl.person_fullname} เลขจริง ${pRealPosNo}`
                : `สวมบุคลากรตัวจริง (${baseSl.person_fullname} เลขจริง ${pRealPosNo}) ลงลำดับ ${candFe.staffOrder} แทนช่องว่างเดิม (${oldReplacedNo}) — พักเลขว่างเดิมไว้รอขอใช้ในอนาคต`
            });
          }
        }

        // Pass 3C: หากมีช่องปรับเปลี่ยนในไฟล์ Word ที่ยังไม่มีคนสวม และมีเลขเดิม (fileOldPosNo) ชนกับแถวว่างเก่าใน data70 ให้เก็บเลขเดิมเข้ากล่องพัก
        for (const fe of parsedFileEntries) {
          if (fe.isReclassified && isValidOfficialPositionNo(fe.fileOldPosNo)) {
            // หากไฟล์ระบุปรับเปลี่ยนตำแหน่งและมีช่องใหม่แยกต่างหาก (หรือเลขเดิมต่างจากเลขใหม่) ให้บันทึกเข้ากล่องพักเมื่อถูกแทนที่
            if (fe._used && fe._matchedBaseIdx !== undefined) {
              const matchedBase = webBaseline.slots[fe._matchedBaseIdx];
              if (matchedBase && !matchedBase.is_vacant && normalizePositionNoKey(matchedBase.new_position_no || '') !== normalizePositionNoKey(fe.fileOldPosNo)) {
                pushArchivedReplaced({
                  work_group: fe.workGroup,
                  old_position_no: fe.fileOldPosNo,
                  old_position_name: fe.reclassFromPos || 'ตำแหน่งเดิม',
                  old_level: fe.frameworkLvl || 'ปก./ชก.',
                  replaced_by_position: fe.frameworkPos,
                  replaced_by_slot_order: fe.staffOrder,
                  replaced_by_position_no: matchedBase.new_position_no || '',
                  replaced_by_fullname: matchedBase.person_fullname || '',
                  reason: `ปรับเปลี่ยนจาก ${fe.reclassFromPos || 'ตำแหน่งเดิม'} (${fe.fileOldPosNo}) เป็น ${fe.frameworkPos} ตามกรอบ 2570 (ลำดับ ${fe.staffOrder})`
                });
              }
            }
          }
        }

        let directorAssignedInPlan = false;
        const usedRealPosKeysInPlan = new Set();
        const releasedPosKeysFromDirectorAlign = new Set();
        const alignedDirectorNewPosKeys = new Set();
        const vacCidsToArchiveDelete = [];
        const processedSlots = [];
        for (let idx = 0; idx < webBaseline.slots.length; idx++) {
          const baseSl = webBaseline.slots[idx];
          const supp = exactMatchByBaseIdx.get(idx) || null;
          const isAutoMatched = autoMatchedBaseIdxSet.has(idx);

          const isRealVacantInWeb = Boolean(baseSl.is_vacant);
          const assignedCid = isRealVacantInWeb ? '' : cleanCid13(baseSl.assigned_cid || '');
          const webPos = normalizeSpaces(baseSl.framework_position || '');
          const webLvl = normalizeSpaces(baseSl.framework_level || '');
          const webPosNo = baseSl.new_position_no || '';
          const webPosKey = normalizePositionNoKey(webPosNo);

          // หากแถวอัตราว่างเดิมใน data70 ถูกย้ายเข้ากล่องพัก "เลขตำแหน่งที่ถูกปรับเปลี่ยน" แล้ว -> ห้ามนำมาแสดงเกินกรอบในผังหลัก!
          if (isRealVacantInWeb && webPosKey && archivedPosKeysSet.has(webPosKey)) {
            if (baseSl.d70_cid && String(baseSl.d70_cid).toUpperCase().startsWith('VAC')) {
              vacCidsToArchiveDelete.push(String(baseSl.d70_cid).trim());
            }
            continue;
          }

          const webCurrentPosLevel = `${webPos}${webLvl ? ' ' + webLvl : ''}`.trim();
          const baseNameNorm = normalizeSpaces(baseSl.person_fullname || '');

          const fileHasDifferentRealDirector = Boolean(
            fileDirectorEntry &&
            !fileDirectorEntry.isVacantName &&
            (
              isRealVacantInWeb ||
              (fileDirectorCid && assignedCid && fileDirectorCid !== assignedCid) ||
              (!fileDirectorCid && fileDirectorName && baseNameNorm && fileDirectorName !== baseNameNorm)
            )
          );

          // หน้าที่ 1 (จัดกลุ่มงานจากไฟล์เสริม — จำกัด ผอ.รพ.สต. ไม่เกิน 1 อัตรา และปกป้อง ผอ. ตัวจริงไม่ให้ถูกแย่งตำแหน่งจากเลขตำแหน่งซ้ำ #061)
          const dupRepair = duplicatePosRepairedBaseIdxMap.get(idx) || null;
          let workGroup = baseSl.work_group;
          const matchesFileDirector = Boolean(
            (supp && supp.isDirector) ||
            (!dupRepair && !supp && fileDirectorPosKey && webPosKey && fileDirectorPosKey === webPosKey && (!fileDirectorName || !baseNameNorm || fileDirectorName === baseNameNorm)) ||
            (fileDirectorCid && assignedCid && fileDirectorCid === assignedCid) ||
            (fileDirectorName && baseNameNorm && fileDirectorName === baseNameNorm)
          );
          if (matchesFileDirector && !directorAssignedInPlan) {
            workGroup = 'ผอ.รพ.สต.';
          } else if (supp && supp.workGroup) {
            if (supp.workGroup === 'ผอ.รพ.สต.') {
              if (!directorAssignedInPlan) {
                workGroup = 'ผอ.รพ.สต.';
              } else if (workGroup === 'ผอ.รพ.สต.') {
                workGroup = inferDefaultWorkGroupFromPosition(webPos);
                if (workGroup === 'ผอ.รพ.สต.') workGroup = 'กลุ่มบริหารสาธารณสุข';
              }
            } else if (baseSl.work_group === 'ผอ.รพ.สต.' && !fileHasDifferentRealDirector && !directorAssignedInPlan) {
              workGroup = 'ผอ.รพ.สต.';
            } else {
              workGroup = supp.workGroup;
            }
          }
          if (workGroup === 'ผอ.รพ.สต.') {
            if (directorAssignedInPlan) {
              workGroup = inferDefaultWorkGroupFromPosition(webPos);
              if (workGroup === 'ผอ.รพ.สต.') workGroup = 'กลุ่มบริหารสาธารณสุข';
            } else {
              directorAssignedInPlan = true;
            }
          }
          const isDirector = workGroup === 'ผอ.รพ.สต.';

          let effectiveFrameworkPos = webPos;
          let effectiveFrameworkLvl = webLvl;
          let finalNewPosNo = dupRepair ? dupRepair.newPosNo : webPosNo;
          let finalOldPosNo = dupRepair ? dupRepair.oldPosNo : (baseSl.old_position_no || webPosNo);
          const finalPosKeyUsed = normalizePositionNoKey(finalNewPosNo);
          if (finalPosKeyUsed) usedRealPosKeysInPlan.add(finalPosKeyUsed);
          let remark = dupRepair
            ? `ซ่อมเลขตำแหน่งซ้ำใน รพ.สต. ตามกรอบ 2570 (${dupRepair.oldPosNo} → ${dupRepair.newPosNo})`.slice(0, 255)
            : (baseSl.remark || '');
          // เมื่อจับคู่กับช่องในไฟล์ Word 2570 แล้ว ให้ใช้ acting_note จากไฟล์ Word ใหม่โดยตรง (ล้าง acting_note เก่าที่ค้างผิดช่องออกเสมอ #061)
          const actingNote = supp ? (supp.actingNote || '') : (isRealVacantInWeb ? '' : (baseSl.acting_note || ''));
          const wordOrderHint = isDirector ? 0 : (supp && Number.isFinite(Number(supp.staffOrder)) ? Number(supp.staffOrder) : (900 + idx));

          let preservedOccupiedFromWeb = false;
          let reclassOccupiedConflict = false;
          let reclassOccupiedWarning = '';
          let preservedWebIncumbentName = '';
          let preservedWebIncumbentPosLvl = '';
          let isReclassifiedApplied = false;
          let reclassFromPos = '';
          let reclassOldPosNo = '';
          let directorAligned = false;
          let directorOldDbPosNo = '';
          let rankDecision = 'NORMAL';
          let preservedWebHigher = false;
          let upgradedFromFile = false;
          let rankTargetCid = '';
          let rankWebPrevLevel = webLvl;
          const fileInputPosLevel = supp ? `${supp.frameworkPos}${supp.frameworkLvl ? ' ' + supp.frameworkLvl : ''}`.trim() : '';

          if (supp) {
            if (!isRealVacantInWeb && assignedCid.length === 13) {
              if (isAutoMatched) {
                // จับคู่บุคลากรจริงเข้าช่องว่าง/ช่องปรับเปลี่ยนสายงานในไฟล์ Word อัตโนมัติ (คงเลขจริงของบุคคลไว้ หรือสวมเลขช่องว่างหากยังไม่มีเลข)
                preservedOccupiedFromWeb = true;
                preservedWebIncumbentName = baseSl.person_fullname;
                preservedWebIncumbentPosLvl = webCurrentPosLevel;
                if (!finalNewPosNo && isValidOfficialPositionNo(supp.fileNewPosNo)) {
                  finalNewPosNo = supp.fileNewPosNo;
                  const adoptedKey = normalizePositionNoKey(finalNewPosNo);
                  if (adoptedKey) usedRealPosKeysInPlan.add(adoptedKey);
                }
                remark = supp.isReclassified
                  ? `จับคู่ครองตำแหน่งตามกรอบ 2570 (ลำดับ ${supp.staffOrder} ปรับเปลี่ยนจาก ${supp.reclassFromPos || 'ตำแหน่งเดิม'} ${supp.fileOldPosNo || ''})`.trim().slice(0, 255)
                  : `จับคู่ครองตำแหน่งตามกรอบ 2570 (ลำดับ ${supp.staffOrder})`.slice(0, 255);
                totalPreservedOccupied++;
              } else if (supp.isReclassified) {
                preservedOccupiedFromWeb = true;
                reclassOccupiedConflict = true;
                preservedWebIncumbentName = baseSl.person_fullname;
                preservedWebIncumbentPosLvl = webCurrentPosLevel;
                reclassOccupiedWarning = `พบผู้ครองตำแหน่งตัวจริงในเว็บ (${baseSl.person_fullname}) แต่ในไฟล์เสริมระบุปรับเปลี่ยนตำแหน่ง (${supp.reclassFromPos || 'ตำแหน่งเดิม'} → ${supp.frameworkPos}) — ระบบคงผู้ครองและข้อมูลในเว็บไว้ (อัปเดตเฉพาะกลุ่มงาน)`;
                remark = `⚠️ คงผู้ครองเดิม (${baseSl.person_fullname}) — ตรวจสอบปรับเกลี่ย: ${supp.reclassFromPos || '-'} → ${supp.frameworkPos}`.slice(0, 255);
                totalPreservedOccupied++;
                totalReclassOccupiedConflicts++;
              } else if (supp.isVacantName) {
                preservedOccupiedFromWeb = true;
                preservedWebIncumbentName = baseSl.person_fullname;
                preservedWebIncumbentPosLvl = webCurrentPosLevel;
                totalPreservedOccupied++;
              } else {
                // หน้าที่ 3 (Non-Downgrade Rule): คงระดับที่สูงกว่า/ชัดเจนกว่าจากเว็บเสมอ
                const webRule = getPositionPrefixRule(webPos, 'ข้าราชการ');
                const fileRule = getPositionPrefixRule(supp.frameworkPos, 'ข้าราชการ');
                const isSameJobFamily = Boolean(
                  isDirector ||
                  (webPos && supp.frameworkPos && webPos === supp.frameworkPos) ||
                  (webRule && fileRule && webRule.digits9 === fileRule.digits9)
                );
                if (isSameJobFamily && supp.frameworkLvl) {
                  const lvlCmp = comparePositionLevels(webLvl, supp.frameworkLvl);
                  if (lvlCmp.result === 'web_higher') {
                    effectiveFrameworkLvl = webLvl;
                    rankDecision = 'PRESERVE_WEB_HIGHER';
                    preservedWebHigher = true;
                    totalPreservedWebHigher++;
                  } else if (lvlCmp.result === 'file_higher') {
                    effectiveFrameworkLvl = lvlCmp.fileInfo.level || supp.frameworkLvl;
                    rankDecision = 'UPGRADE_FROM_FILE';
                    upgradedFromFile = true;
                    rankTargetCid = assignedCid;
                    totalUpgradedFromFile++;
                  }
                }
              }

              // ปรับเลข ผอ.รพ.สต. เฉพาะเมื่อไฟล์มีเลขตำแหน่งจริงที่ถูกต้อง ต่างจากในเว็บ และไม่ชนกับบุคลากรตัวจริงคนอื่น (#069)
              if (isDirector && supp.fileNewPosNo && !isDummyOrPendingPositionNo(supp.fileNewPosNo) && webPosNo && normalizePositionNoKey(webPosNo) !== normalizePositionNoKey(supp.fileNewPosNo)) {
                const oldDirKey = normalizePositionNoKey(webPosNo);
                const newDirKey = normalizePositionNoKey(supp.fileNewPosNo);
                const existingRealOwner = newDirKey ? d70ByPosKey.get(newDirKey) : null;
                const newDirOwnedByOtherReal = Boolean(
                  existingRealOwner &&
                  !isVacantPersonnelRow(existingRealOwner) &&
                  !isSeparatedStatusValue(existingRealOwner.employment_status) &&
                  cleanCid13(existingRealOwner.cid || '') !== assignedCid
                );
                const nameMatchesDirSlot = Boolean(
                  supp.isVacantName ||
                  !fileDirectorName ||
                  !baseNameNorm ||
                  fileDirectorName === baseNameNorm ||
                  (fileDirectorCid && assignedCid && fileDirectorCid === assignedCid)
                );
                if (!newDirOwnedByOtherReal && nameMatchesDirSlot) {
                  directorAligned = true;
                  directorOldDbPosNo = webPosNo;
                  finalOldPosNo = webPosNo;
                  finalNewPosNo = supp.fileNewPosNo;
                  if (oldDirKey) {
                    usedRealPosKeysInPlan.delete(oldDirKey);
                    releasedPosKeysFromDirectorAlign.add(oldDirKey);
                  }
                  if (newDirKey) {
                    usedRealPosKeysInPlan.add(newDirKey);
                    alignedDirectorNewPosKeys.add(newDirKey);
                  }
                  totalDirectorAligned++;
                }
              }
            } else if (isRealVacantInWeb) {
              // คงชื่อตำแหน่งตามแผนผังกรอบ 2570 ทุกช่อง (เช่น เจ้าพนักงานสาธารณสุข ปง./ชง. ไม่เปลี่ยนกลับเป็นชื่อเก่า)
              if (supp.isReclassified && supp.frameworkPos) {
                isReclassifiedApplied = true;
                reclassFromPos = supp.reclassFromPos || webPos;
                reclassOldPosNo = webPosNo;
                effectiveFrameworkPos = supp.frameworkPos;
                effectiveFrameworkLvl = supp.frameworkLvl || webLvl;
                finalNewPosNo = webPosNo;
                finalOldPosNo = webPosNo;
                remark = `ปรับเปลี่ยนจาก ${reclassFromPos} (เลขเดิม ${webPosNo}) เป็น ${effectiveFrameworkPos}`.slice(0, 255);
                totalReclassified++;
              } else {
                if (supp.frameworkPos) effectiveFrameworkPos = supp.frameworkPos;
                if (supp.frameworkLvl) {
                  const lvlCmp = comparePositionLevels(webLvl, supp.frameworkLvl);
                  if (lvlCmp.result === 'web_higher' && isSameJobFamilyPosition2570(webPos, supp.frameworkPos)) {
                    effectiveFrameworkLvl = webLvl;
                    rankDecision = 'PRESERVE_WEB_HIGHER';
                    preservedWebHigher = true;
                    totalPreservedWebHigher++;
                  } else {
                    effectiveFrameworkLvl = supp.frameworkLvl;
                  }
                }
              }
            }
          }

          const diag = analyze2570PositionNo(
            finalNewPosNo,
            effectiveFrameworkPos,
            isDirector,
            false,
            supp ? supp.autoHealedFromPosNo : ''
          );
          if (diag.hasWarning) totalTypoWarnings++;

          const matchOldMf = existingMfRows.find((ex) => {
            const exCid = cleanCid13(ex.assigned_cid || '');
            if (assignedCid && exCid === assignedCid) return true;
            const exKey = normalizePositionNoKey(ex.new_position_no || ex.old_position_no || '');
            const newKey = normalizePositionNoKey(finalNewPosNo || '');
            return Boolean(newKey && exKey && exKey === newKey);
          }) || null;

          const statusTag = reclassOccupiedConflict
            ? 'RECLASS_OCCUPIED_CONFLICT'
            : (isReclassifiedApplied
              ? 'RECLASSIFIED'
              : (preservedOccupiedFromWeb
                ? 'PRESERVED_OCCUPIED'
                : (directorAligned
                  ? 'DIRECTOR_ALIGNED'
                  : (preservedWebHigher
                    ? 'PRESERVED_WEB_HIGHER'
                    : (upgradedFromFile
                      ? 'UPGRADED_FROM_FILE'
                      : (assignedCid.length === 13 ? 'OCCUPIED' : 'VACANT'))))));

          if (assignedCid.length === 13) totalOccupied++;
          else totalVacant++;
          totalSlots++;

          processedSlots.push({
            slot_order: idx + 1,
            staff_order: wordOrderHint,
            _word_order: wordOrderHint,
            work_group: workGroup,
            framework_position: effectiveFrameworkPos,
            framework_level: effectiveFrameworkLvl,
            old_position_no: finalOldPosNo,
            new_position_no: finalNewPosNo,
            assigned_cid: assignedCid,
            d70_cid: baseSl.d70_cid,
            fullname: assignedCid.length === 13 ? baseSl.person_fullname : 'อัตราว่าง',
            acting_note: actingNote,
            remark,
            is_director: isDirector,
            is_vacant_web: isRealVacantInWeb,
            is_auto_matched: isAutoMatched,
            dup_pos_repaired: Boolean(dupRepair),
            dup_pos_old_no: dupRepair ? dupRepair.oldPosNo : '',
            matched_supplementary: Boolean(supp),
            is_reclassified: isReclassifiedApplied,
            reclass_from_position: reclassFromPos,
            reclass_old_position_no: reclassOldPosNo,
            preserved_occupied_from_web: preservedOccupiedFromWeb,
            preserved_web_incumbent_name: preservedWebIncumbentName,
            preserved_web_incumbent_pos_lvl: preservedWebIncumbentPosLvl,
            reclass_occupied_conflict: reclassOccupiedConflict,
            reclass_occupied_warning: reclassOccupiedWarning,
            director_aligned: directorAligned,
            director_old_db_pos_no: directorOldDbPosNo,
            rank_decision: rankDecision,
            preserved_web_higher: preservedWebHigher,
            upgraded_from_file: upgradedFromFile,
            web_current_pos_level: webCurrentPosLevel,
            file_input_pos_level: fileInputPosLevel,
            rank_target_cid: rankTargetCid,
            rank_web_prev_level: rankWebPrevLevel,
            status_tag: statusTag,
            has_warning: diag.hasWarning,
            warning_text: diag.warningText,
            suggested_fix: diag.suggestedFix,
            old_framework_summary: matchOldMf
              ? `${matchOldMf.framework_position || '-'} ${matchOldMf.framework_level || ''} (${formatPositionNumber(matchOldMf.new_position_no || matchOldMf.old_position_no || '-')})`.trim()
              : (baseSl.work_group ? `[data70] ${baseSl.work_group}` : '(ข้อมูลจาก data70)')
          });
        }

        // หาก ผอ.รพ.สต. ถูกปรับเลขตำแหน่งไปใช้เลขที่เคยอยู่บนแถวอัตราว่าง (เช่น 17. ตะดอบ: ผอ. สวม 4601-010 แล้วปล่อย 3601-071 ให้ช่อง 1 #068)
        // ให้ถอดแถวอัตราว่างเก่าที่ชนกับเลขใหม่ของ ผอ. ออกจาก processedSlots และลบ VAC เก่าทิ้งโดยไม่พักซ้ำ
        if (alignedDirectorNewPosKeys.size > 0) {
          for (let pi = processedSlots.length - 1; pi >= 0; pi--) {
            const psl = processedSlots[pi];
            if (!psl.is_vacant_web) continue;
            const pk = normalizePositionNoKey(psl.new_position_no || '');
            if (pk && alignedDirectorNewPosKeys.has(pk)) {
              processedSlots.splice(pi, 1);
              totalVacant = Math.max(0, totalVacant - 1);
              totalSlots = Math.max(0, totalSlots - 1);
              if (psl.d70_cid && String(psl.d70_cid).toUpperCase().startsWith('VAC')) {
                vacCidsToArchiveDelete.push(String(psl.d70_cid).trim());
              }
            }
          }
        }

        // 4. ซิงค์ "อัตราว่างที่มีเลขที่ตำแหน่งจริงตามมาตรฐาน อบจ." จากไฟล์กรอบ 2570 เข้าทั้ง data70 และ Manpower Framework
        //    (ห้ามสร้างแถวเลขหลอก 55-1-06-xxxx-xxx / รอออกเลขตำแหน่งใหม่ และห้ามเพิ่มเลขที่ถูกแยกพักเข้ากล่องพักแล้ว!)
        for (const fe of parsedFileEntries) {
          if (fe._used) continue;
          const candidateRealPosNo = isValidOfficialPositionNo(fe.fileNewPosNo)
            ? fe.fileNewPosNo
            : (isValidOfficialPositionNo(fe.fileOldPosNo) ? fe.fileOldPosNo : '');
          if (!candidateRealPosNo) continue;
          const candPosKey = normalizePositionNoKey(candidateRealPosNo);
          if (!candPosKey || usedRealPosKeysInPlan.has(candPosKey) || archivedPosKeysSet.has(candPosKey)) continue;
          const existingOwnerRow = d70ByPosKey.get(candPosKey);
          if (existingOwnerRow && !isVacantPersonnelRow(existingOwnerRow) && !isSeparatedStatusValue(existingOwnerRow.employment_status) && !releasedPosKeysFromDirectorAlign.has(candPosKey)) {
            continue;
          }
          let vacWg = fe.workGroup || inferDefaultWorkGroupFromPosition(fe.frameworkPos);
          if (vacWg === 'ผอ.รพ.สต.') {
            if (directorAssignedInPlan) continue;
            directorAssignedInPlan = true;
          }
          fe._used = true;
          usedRealPosKeysInPlan.add(candPosKey);
          totalVacant++;
          totalSlots++;
          totalAddedRealVacantFromFile++;

          const diagVac = analyze2570PositionNo(candidateRealPosNo, fe.frameworkPos, vacWg === 'ผอ.รพ.สต.', false, fe.autoHealedFromPosNo || '');
          if (diagVac.hasWarning) totalTypoWarnings++;

          processedSlots.push({
            slot_order: processedSlots.length + 1,
            staff_order: fe.staffOrder,
            _word_order: fe.isDirector ? 0 : fe.staffOrder,
            work_group: vacWg,
            framework_position: fe.frameworkPos || 'นักวิชาการสาธารณสุข',
            framework_level: fe.frameworkLvl || 'ปก./ชก.',
            old_position_no: candidateRealPosNo,
            new_position_no: candidateRealPosNo,
            assigned_cid: '',
            d70_cid: '',
            fullname: 'อัตราว่าง',
            acting_note: fe.actingNote || '',
            remark: (fe.remark || 'อัตราว่างตามกรอบโครงสร้างอัตรากำลังปีงบประมาณ 2570 (เลขตำแหน่งจริง)').slice(0, 255),
            is_director: vacWg === 'ผอ.รพ.สต.',
            is_vacant_web: true,
            is_new_real_vacant_from_file: true,
            matched_supplementary: true,
            is_reclassified: Boolean(fe.isReclassified),
            reclass_from_position: fe.reclassFromPos || '',
            reclass_old_position_no: fe.isReclassified ? candidateRealPosNo : '',
            preserved_occupied_from_web: false,
            preserved_web_incumbent_name: '',
            preserved_web_incumbent_pos_lvl: '',
            reclass_occupied_conflict: false,
            reclass_occupied_warning: '',
            director_aligned: false,
            director_old_db_pos_no: '',
            rank_decision: 'NORMAL',
            preserved_web_higher: false,
            upgraded_from_file: false,
            web_current_pos_level: '',
            file_input_pos_level: `${fe.frameworkPos}${fe.frameworkLvl ? ' ' + fe.frameworkLvl : ''}`.trim(),
            rank_target_cid: '',
            rank_web_prev_level: '',
            status_tag: 'VACANT',
            has_warning: diagVac.hasWarning,
            warning_text: diagVac.warningText,
            suggested_fix: diagVac.suggestedFix,
            old_framework_summary: '(อัตราว่างเลขจริงจากไฟล์ 2570 — ซิงค์ทั้ง 2 เมนู)'
          });
        }

        // 4B. ยุบรวมการ์ด "[อัตราว่าง]" ที่ซ้อนกับคนครองตำแหน่งตัวจริง + เกลี่ยกลุ่มงาน + บังคับยอดรวมตรงเกณฑ์ S=7/M=12/L=14 (#060/#064)
        const impQuotaSpec = getStandardGroupQuotaBySize(webBaseline.smlSize || smlSize);
        const impSubGroups = ['กลุ่มบริหารสาธารณสุข', 'กลุ่มส่งเสริมป้องกันควบคุมโรค', 'กลุ่มเวชปฏิบัติครอบครัว'];
        const countImpGroup = (wg) => processedSlots.filter((s) => s.work_group === wg).length;
        const removeVacantFromProcessed = (vIdx, occSlot, reasonMsg) => {
          const rm = processedSlots.splice(vIdx, 1)[0];
          totalVacant = Math.max(0, totalVacant - 1);
          totalSlots = Math.max(0, totalSlots - 1);
          if (rm.d70_cid && String(rm.d70_cid).toUpperCase().startsWith('VAC')) {
            vacCidsToArchiveDelete.push(String(rm.d70_cid).trim());
          }
          if (isValidOfficialPositionNo(rm.new_position_no)) {
            pushArchivedReplaced({
              work_group: rm.work_group,
              old_position_no: rm.new_position_no,
              old_position_name: rm.framework_position,
              old_level: rm.framework_level,
              replaced_by_position: occSlot ? occSlot.framework_position : '(เกินกรอบมาตรฐาน S/M/L)',
              replaced_by_slot_order: occSlot && Number.isFinite(Number(occSlot._word_order)) && Number(occSlot._word_order) < 900 ? Number(occSlot._word_order) : 0,
              replaced_by_position_no: occSlot ? occSlot.new_position_no : '',
              replaced_by_fullname: occSlot ? occSlot.fullname : '',
              reason: reasonMsg
            });
          }
          return rm;
        };

        // 4B-0 (#068): ย้ายสายเฉพาะทาง (แพทย์แผนไทย/ทันตฯ/เภสัชฯ/กายภาพฯ) ออกจากกลุ่มบริหารฯ และยุบรวมช่องว่างสายเฉพาะทางซ้อนทันที
        for (const sl of processedSlots) {
          if (!sl.is_vacant_web && sl.work_group === 'กลุ่มบริหารสาธารณสุข' && isClinicalSpecialistPosition2570(sl.framework_position)) {
            sl.work_group = 'กลุ่มเวชปฏิบัติครอบครัว';
          }
        }
        for (let oi = 0; oi < processedSlots.length; oi++) {
          const occ = processedSlots[oi];
          if (occ.is_vacant_web || !isClinicalSpecialistPosition2570(occ.framework_position)) continue;
          const dupVacIdx = processedSlots.findIndex((v) =>
            v.is_vacant_web && v.work_group !== 'ผอ.รพ.สต.' && isExactSamePositionBase2570(v.framework_position, occ.framework_position) &&
            !(/ปรับเปลี่ยนจาก/.test(v.remark || '') && processedSlots.length <= impQuotaSpec.total)
          );
          if (dupVacIdx !== -1) {
            const vTarget = processedSlots[dupVacIdx];
            const isAutoGenDup = /ออกเลขตำแหน่งอัตโนมัติ/.test(vTarget.remark || '');
            if (vTarget.work_group === 'กลุ่มเวชปฏิบัติครอบครัว' && occ.work_group !== 'กลุ่มเวชปฏิบัติครอบครัว') {
              occ.work_group = 'กลุ่มเวชปฏิบัติครอบครัว';
              if (Number.isFinite(Number(vTarget._word_order)) && Number(vTarget._word_order) < 900) {
                occ._word_order = Number(vTarget._word_order);
              }
            }
            if (isAutoGenDup) {
              const rmAuto = processedSlots.splice(dupVacIdx, 1)[0];
              totalVacant = Math.max(0, totalVacant - 1);
              totalSlots = Math.max(0, totalSlots - 1);
              if (rmAuto.d70_cid && String(rmAuto.d70_cid).toUpperCase().startsWith('VAC')) {
                vacCidsToArchiveDelete.push(String(rmAuto.d70_cid).trim());
              }
            } else {
              removeVacantFromProcessed(
                dupVacIdx,
                occ,
                `ยุบรวมอัตราว่างสายเฉพาะทางซ้อนกับบุคลากรตัวจริง (${occ.fullname} ${occ.framework_position} เลขจริง ${occ.new_position_no || '-'}) — พักเลขว่างเดิม (${vTarget.new_position_no || '-'}) ไว้รอขอใช้ในอนาคต`
              );
            }
          }
        }

        // 4B-0b (#069): หากมีแถวอัตราว่างชั่วคราวที่ระบบเคยออกเลขอัตโนมัติ (ไม่ได้จับคู่กับไฟล์ Word 2570 ใหม่) และยอดรวม/กลุ่มเกินโควตา
        // ให้ลบแถวชั่วคราวเหล่านั้นทิ้งก่อน (โดยไม่พักลงกล่องทะเบียนเลขเดิม) เพื่อเปิดทางให้เลขตำแหน่งว่างจริงจากไฟล์ Word 2570 เข้าแทนที่ 100%
        for (let i = processedSlots.length - 1; i >= 0; i--) {
          const s = processedSlots[i];
          if (!s.is_vacant_web || s.work_group === 'ผอ.รพ.สต.' || s.matched_supplementary) continue;
          if (!/ออกเลขตำแหน่งอัตโนมัติ/.test(s.remark || '')) continue;
          if (processedSlots.length > impQuotaSpec.total || countImpGroup(s.work_group) > impQuotaSpec.groups[s.work_group]) {
            const rmTmp = processedSlots.splice(i, 1)[0];
            totalVacant = Math.max(0, totalVacant - 1);
            totalSlots = Math.max(0, totalSlots - 1);
            if (rmTmp.d70_cid && String(rmTmp.d70_cid).toUpperCase().startsWith('VAC')) {
              vacCidsToArchiveDelete.push(String(rmTmp.d70_cid).trim());
            }
          }
        }

        // 4B-1 (#064/#068): ยุบรวมช่อง "[อัตราว่าง]" ที่ซ้อนทับกับคนครองตัวจริงในกลุ่มงานเดียวกัน (Exact Position Match ก่อน แล้วจึงเทียบ Job Family)
        for (const matchFn of [isExactSamePositionBase2570, isSameJobFamilyPosition2570]) {
          for (const wg of impSubGroups) {
            let gLoop = 0;
            while ((countImpGroup(wg) > impQuotaSpec.groups[wg] || processedSlots.length > impQuotaSpec.total) && gLoop++ < 30) {
              let vIdx = -1;
              let occMatch = null;
              for (let i = 0; i < processedSlots.length; i++) {
                const s = processedSlots[i];
                if (s.work_group !== wg || !s.is_vacant_web) continue;
                const o = processedSlots.find((cand) => cand.work_group === wg && !cand.is_vacant_web && matchFn(s.framework_position, cand.framework_position));
                if (o) { vIdx = i; occMatch = o; break; }
              }
              if (vIdx === -1 || !occMatch) break;
              const vOldNo = processedSlots[vIdx]?.new_position_no || '-';
              const rm = removeVacantFromProcessed(
                vIdx,
                occMatch,
                `ยุบรวมอัตราว่างซ้อนกับบุคลากรตัวจริงในสายงานเดียวกัน (${occMatch.fullname} ${occMatch.framework_position} เลขจริง ${occMatch.new_position_no || '-'}) — พักเลขว่างเดิม (${vOldNo}) ไว้รอขอใช้ในอนาคต`
              );
              if (Number.isFinite(Number(rm._word_order)) && Number(rm._word_order) < Number(occMatch._word_order || 999)) {
                occMatch._word_order = Number(rm._word_order);
              }
            }
          }
        }

        // 4B-2 (#064/#068): ยุบรวมช่อง "[อัตราว่าง]" ที่ซ้อนทับกับคนครองตัวจริงข้ามกลุ่มงาน (Exact Match ก่อน แล้วจึงเทียบ Job Family)
        for (const matchFn of [isExactSamePositionBase2570, isSameJobFamilyPosition2570]) {
          let gLoop2 = 0;
          while ((processedSlots.length > impQuotaSpec.total || impSubGroups.some((wg) => countImpGroup(wg) > impQuotaSpec.groups[wg])) && gLoop2++ < 30) {
            let merged = false;
            for (let i = processedSlots.length - 1; i >= 0; i--) {
              const s = processedSlots[i];
              if (!s.is_vacant_web || s.work_group === 'ผอ.รพ.สต.') continue;
              if (processedSlots.length <= impQuotaSpec.total && countImpGroup(s.work_group) <= impQuotaSpec.groups[s.work_group]) continue;
              const o = processedSlots.find((cand) => !cand.is_vacant_web && matchFn(s.framework_position, cand.framework_position));
              if (o) {
                removeVacantFromProcessed(
                  i,
                  o,
                  `ยุบรวมอัตราว่างซ้อนข้ามกลุ่มงานกับบุคลากรตัวจริง (${o.fullname} ${o.framework_position} เลขจริง ${o.new_position_no || '-'}) — พักเลขว่างเดิมไว้รอขอใช้ในอนาคต`
                );
                merged = true;
                break;
              }
            }
            if (!merged) break;
          }
        }

        // 4B-3: เกลี่ยกลุ่มงานที่เกินโควตาไปยังกลุ่มงานที่ยังขาดโควตา (S: 2/2/2, M: 3/3/5, L: 3/4/6)
        let gLoop3 = 0;
        while (gLoop3++ < 30) {
          const overWg = impSubGroups.find((wg) => countImpGroup(wg) > impQuotaSpec.groups[wg]);
          const underWg = impSubGroups.find((wg) => countImpGroup(wg) < impQuotaSpec.groups[wg]);
          if (!overWg || !underWg) break;
          let moveTarget = processedSlots.find((s) => s.work_group === overWg && inferDefaultWorkGroupFromPosition(s.framework_position) === underWg);
          if (!moveTarget) {
            const overVacs = processedSlots.filter((s) => s.work_group === overWg && s.is_vacant_web);
            moveTarget = overVacs.length > 0 ? overVacs[overVacs.length - 1] : processedSlots.filter((s) => s.work_group === overWg).slice(-1)[0];
          }
          if (!moveTarget) break;
          moveTarget.work_group = underWg;
        }

        // 4B-4: หากยังเกินกรอบมาตรฐาน ให้ย้ายเฉพาะช่องว่างส่วนเกินลงกล่องพักด้านล่างสุด (ห้ามลบคนครองตัวจริง!)
        let gLoop4 = 0;
        while ((processedSlots.length > impQuotaSpec.total || impSubGroups.some((wg) => countImpGroup(wg) > impQuotaSpec.groups[wg])) && gLoop4++ < 30) {
          let trimIdx = -1;
          for (let i = processedSlots.length - 1; i >= 0; i--) {
            const s = processedSlots[i];
            if (!s.is_vacant_web || s.work_group === 'ผอ.รพ.สต.') continue;
            if (countImpGroup(s.work_group) > impQuotaSpec.groups[s.work_group] && (s.is_reclassified || /ปรับเปลี่ยนจาก/.test(s.remark || ''))) {
              trimIdx = i; break;
            }
          }
          if (trimIdx === -1) {
            for (let i = processedSlots.length - 1; i >= 0; i--) {
              const s = processedSlots[i];
              if (!s.is_vacant_web || s.work_group === 'ผอ.รพ.สต.') continue;
              if (countImpGroup(s.work_group) > impQuotaSpec.groups[s.work_group] || processedSlots.length > impQuotaSpec.total) {
                trimIdx = i; break;
              }
            }
          }
          if (trimIdx === -1) break;
          const tSlot = processedSlots[trimIdx];
          removeVacantFromProcessed(
            trimIdx,
            null,
            `อัตราว่างเกินกรอบมาตรฐานขนาด ${impQuotaSpec.size} (${impQuotaSpec.total} อัตรา) หรือถูกปรับเปลี่ยนตำแหน่ง (${tSlot.framework_position} ${tSlot.new_position_no || '-'}) — พักไว้รอขอใช้ในอนาคต`
          );
        }

        // 4B-5: เติมช่องว่างมาตรฐานให้ครบโครงสร้าง S=7 (1+2+2+2), M=12 (1+3+3+5), L=14 (1+3+4+6) เฉพาะใน manpower_framework (ไม่สร้างแถวปลอมลง data70)
        for (const wg of ['ผอ.รพ.สต.', ...impSubGroups]) {
          while (countImpGroup(wg) < impQuotaSpec.groups[wg]) {
            const defTpl = pickDefaultVacantTemplateForGroup(wg, processedSlots.filter((s) => s.work_group === wg), processedSlots);
            totalVacant++;
            totalSlots++;
            processedSlots.push({
              slot_order: processedSlots.length + 1,
              staff_order: wg === 'ผอ.รพ.สต.' ? 0 : 950,
              _word_order: wg === 'ผอ.รพ.สต.' ? 0 : 950,
              work_group: wg,
              framework_position: defTpl.pos,
              framework_level: defTpl.lvl,
              old_position_no: '',
              new_position_no: '',
              assigned_cid: '',
              d70_cid: '',
              fullname: 'อัตราว่าง',
              acting_note: '',
              remark: `อัตราว่างตามกรอบมาตรฐานขนาด ${impQuotaSpec.size} (${impQuotaSpec.total} อัตรา)`,
              is_director: wg === 'ผอ.รพ.สต.',
              is_vacant_web: true,
              is_quota_placeholder: true,
              matched_supplementary: false,
              is_reclassified: false,
              reclass_from_position: '',
              reclass_old_position_no: '',
              preserved_occupied_from_web: false,
              preserved_web_incumbent_name: '',
              preserved_web_incumbent_pos_lvl: '',
              reclass_occupied_conflict: false,
              reclass_occupied_warning: '',
              director_aligned: false,
              director_old_db_pos_no: '',
              rank_decision: 'NORMAL',
              preserved_web_higher: false,
              upgraded_from_file: false,
              web_current_pos_level: '',
              file_input_pos_level: '',
              rank_target_cid: '',
              rank_web_prev_level: '',
              status_tag: 'VACANT',
              has_warning: false,
              warning_text: '',
              suggested_fix: '',
              old_framework_summary: `(เติมช่องว่างมาตรฐานขนาด ${impQuotaSpec.size} — ไม่สร้างเลขหลอกใน data70)`
            });
          }
        }

        // 5. เรียงลำดับ processedSlots ตาม 4 กลุ่มงานมาตรฐาน และยึดเลขลำดับข้อจากไฟล์ Word 2570 (_word_order) เป็นหลัก 100% (#060)
        //    ห้ามจัดคนครองแซงหน้าช่องอัตราว่างที่มาก่อนตามลำดับข้อในแผนผัง Word!
        const wgRankOrder = { 'ผอ.รพ.สต.': 0, 'กลุ่มบริหารสาธารณสุข': 1, 'กลุ่มส่งเสริมป้องกันควบคุมโรค': 2, 'กลุ่มเวชปฏิบัติครอบครัว': 3 };
        processedSlots.sort((a, b) => {
          const ga = wgRankOrder[a.work_group] ?? 9;
          const gb = wgRankOrder[b.work_group] ?? 9;
          if (ga !== gb) return ga - gb;
          const wa = Number.isFinite(Number(a._word_order)) ? Number(a._word_order) : 999;
          const wb = Number.isFinite(Number(b._word_order)) ? Number(b._word_order) : 999;
          if (wa !== wb) return wa - wb;
          return a.slot_order - b.slot_order;
        });
        processedSlots.forEach((sl, i) => {
          sl.slot_order = i + 1;
          sl.staff_order = sl.is_director ? 0 : (Number.isFinite(Number(sl._word_order)) && Number(sl._word_order) < 900 ? Number(sl._word_order) : i);
          delete sl._word_order;
        });

        // รวบรวมแถวในไฟล์เสริมที่ไม่มีเลขตำแหน่งจริง (เช่น 55-1-06-xxxx-xxx / รอออกเลขใหม่ / ว่าง) ไม่นำมาสร้างเป็นอัตราว่างจำลอง!
        const ignoredFileSlots = parsedFileEntries
          .filter((fe) => !fe._used)
          .map((fe) => ({
            work_group: fe.workGroup,
            framework_position: fe.frameworkPos,
            framework_level: fe.frameworkLvl,
            position_no: fe.fileNewPosNo || fe.fileOldPosNo || '(ไม่มีเลขตำแหน่งจริง)',
            fullname: fe.isVacantName ? '-ว่าง-' : fe.rawFullname,
            reason: 'ข้ามอัตโนมัติ (ไม่มีเลขตำแหน่งจริงตามมาตรฐาน 12 หลัก — ห้ามสร้างแถวอัตราว่างจำลอง 55-1-06-xxxx-xxx / รอออกเลขใหม่)'
          }));
        totalIgnoredFileVacant += ignoredFileSlots.length;

        hospitalPlans.push({
          sml_seq: smlSeq,
          hoscode,
          hoscode_missing: !(hoscode && hoscode.length === 5 && hoscode !== '00000'),
          source_file: sourceFile,
          hname,
          sml_size: webBaseline.smlSize || smlSize,
          expected_quota: expectedQuota,
          old_slot_count: existingMfRows.length,
          new_slot_count: processedSlots.length,
          quota_matched: processedSlots.length === expectedQuota,
          web_first_count: processedSlots.length,
          ignored_file_vacant_count: ignoredFileSlots.length,
          ignored_file_slots: ignoredFileSlots,
          archived_replaced_count: archivedReplacedPositions.length,
          archived_replaced_positions: archivedReplacedPositions,
          vac_cids_to_archive_delete: Array.from(new Set(vacCidsToArchiveDelete)),
          dummy_vacant_cids_to_clean: webBaseline.dummyVacantRows
            .map((v) => String(v.cid || '').trim())
            .filter((c) => c && (c.toUpperCase().startsWith('VAC') || cleanCid13(c).length !== 13)),
          slots: processedSlots
        });
      }

      if (isDryRun) {
        db.close();
        return new Response(JSON.stringify({
          success: true,
          dry_run: true,
          web_first: true,
          batch_id: batchId,
          chunk_index: chunkIndex,
          chunk_total: chunkTotal,
          hospitals_count: hospitalPlans.length,
          skipped_invalid_hospitals: skippedInvalidHospitals,
          total_slots: totalSlots,
          occupied_count: totalOccupied,
          vacant_count: totalVacant,
          reclassified_count: totalReclassified,
          director_aligned_count: totalDirectorAligned,
          preserved_web_higher_count: totalPreservedWebHigher,
          upgraded_from_file_count: totalUpgradedFromFile,
          preserved_occupied_count: totalPreservedOccupied,
          reclass_occupied_conflict_count: totalReclassOccupiedConflicts,
          typo_warning_count: totalTypoWarnings,
          hoscode_auto_resolved: totalHoscodeResolved,
          ignored_file_vacant_count: totalIgnoredFileVacant,
          matched_supplementary_count: totalMatchedSupplementary,
          auto_slot_matched_count: totalAutoSlotMatched,
          archived_replaced_count: totalArchivedReplaced,
          hospitals: hospitalPlans
        }), { headers: corsHeaders });
      }

      let committedSlots = 0;
      let directorUpdatedCount = 0;
      let reclassUpdatedCount = 0;
      let levelUpgradedCount = 0;
      let cleanedDummyCount = 0;
      const commitNotes = [];

      await db.query('START TRANSACTION;');
      try {
        const planSeqs = hospitalPlans.map((hp) => hp.sml_seq);
        if (planSeqs.length > 0) {
          // 1 Query เดียวลบกรอบเดิมเฉพาะ รพ.สต. ในชุดนี้แล้วสร้างใหม่ 1-ต่อ-1 ตาม personnel_data70 (Web-First #057)
          await db.query(`DELETE FROM manpower_framework WHERE sml_seq IN (${planSeqs.join(',')});`);

          const allAssignedCids = new Set();
          const insertValuesList = [];
          for (const hp of hospitalPlans) {
            for (const sl of hp.slots) {
              if (sl.assigned_cid && sl.assigned_cid.length === 13) {
                allAssignedCids.add(sl.assigned_cid);
              }
              insertValuesList.push(`(
                ${hp.sml_seq},
                ${sqlEsc(hp.hname)},
                ${sqlEsc(sl.work_group)},
                ${sl.slot_order},
                ${sqlEsc(sl.old_position_no || '')},
                ${sqlEsc(sl.new_position_no || '')},
                ${sqlEsc(sl.framework_position)},
                ${sqlEsc(sl.framework_level)},
                ${sqlEsc(sl.assigned_cid || '')},
                ${sqlEsc(sl.acting_note || '')},
                ${sqlEsc(sl.remark || '')}
              )`);
              committedSlots++;
            }
          }

          if (allAssignedCids.size > 0) {
            const cidsSql = Array.from(allAssignedCids).map((c) => sqlEsc(c)).join(',');
            await db.query(`
              UPDATE manpower_framework
              SET assigned_cid = ''
              WHERE TRIM(assigned_cid) COLLATE utf8_general_ci IN (${cidsSql})
                AND sml_seq NOT IN (${planSeqs.join(',')});
            `);
          }

          if (insertValuesList.length > 0) {
            await db.query(`
              INSERT INTO manpower_framework (
                sml_seq, hname, work_group, slot_order,
                old_position_no, new_position_no, framework_position, framework_level,
                assigned_cid, acting_note, remark
              ) VALUES ${insertValuesList.join(',')};
            `);
          }
        }

        // อัปเดตแถวที่มีอยู่จริงใน personnel_data70 + ซิงค์แถวอัตราว่างที่มีเลขตำแหน่งจริง (12 หลัก) จากไฟล์ 2570 (ห้ามสร้างเลขจำลอง xxxx-xxx เด็ดขาด!)
        let nextVacSeqNoReal = 0;
        if (syncPersonnelData70 && totalAddedRealVacantFromFile > 0) {
          const qNextSeqR = await db.query("SELECT COALESCE(MAX(seq_no), 0) + 1 AS next_seq FROM personnel_data70;");
          nextVacSeqNoReal = Number(qNextSeqR.rows[0]?.next_seq || 1);
        }

        for (const hp of hospitalPlans) {
          // บันทึกทะเบียนเลขตำแหน่งเดิมที่ถูกปรับเปลี่ยน / พักไว้รอขอใช้ในอนาคต ลงตาราง manpower_replaced_positions (#060)
          await db.query(`DELETE FROM manpower_replaced_positions WHERE sml_seq = ${hp.sml_seq};`);
          if (Array.isArray(hp.archived_replaced_positions) && hp.archived_replaced_positions.length > 0) {
            const rpVals = hp.archived_replaced_positions.map((rp) => `(
              ${hp.sml_seq},
              ${sqlEsc(hp.hname)},
              ${sqlEsc(hp.sml_size)},
              ${sqlEsc(rp.work_group || '')},
              ${sqlEsc(rp.old_position_no || '')},
              ${sqlEsc(rp.old_position_name || '')},
              ${sqlEsc(rp.old_level || '')},
              ${sqlEsc(rp.replaced_by_position || '')},
              ${Number(rp.replaced_by_slot_order || 0)},
              ${sqlEsc(rp.replaced_by_position_no || '')},
              ${sqlEsc(rp.replaced_by_fullname || '')},
              ${sqlEsc(rp.reason || '')},
              ${sqlEsc(rp.source_file || fileName)}
            )`).join(',');
            await db.query(`
              INSERT INTO manpower_replaced_positions (
                sml_seq, hname, sml_size, work_group,
                old_position_no, old_position_name, old_level,
                replaced_by_position, replaced_by_slot_order, replaced_by_position_no,
                replaced_by_fullname, reason, source_file
              ) VALUES ${rpVals};
            `);
          }

          // ล้างแถวอัตราว่างจำลอง/เลขหลอกเดิม และแถวอัตราว่างที่ถูกย้ายเข้ากล่องพักข้อมูลแล้ว ออกจาก personnel_data70 (ห้ามลบคนจริง!)
          const vacDelSet = new Set([
            ...(Array.isArray(hp.dummy_vacant_cids_to_clean) ? hp.dummy_vacant_cids_to_clean : []),
            ...(Array.isArray(hp.vac_cids_to_archive_delete) ? hp.vac_cids_to_archive_delete : [])
          ].filter((c) => String(c || '').trim().toUpperCase().startsWith('VAC')));
          if (vacDelSet.size > 0) {
            const delSql = Array.from(vacDelSet).map((c) => sqlEsc(c)).join(',');
            await db.query(`DELETE FROM personnel_data70 WHERE cid IN (${delSql}) AND sml_seq = ${hp.sml_seq};`);
            cleanedDummyCount += vacDelSet.size;
          }

          if (!syncPersonnelData70) continue;

          for (const sl of hp.slots) {
            if (!sl.is_vacant_web && sl.assigned_cid && sl.assigned_cid.length === 13) {
              if (sl.preserved_occupied_from_web) {
                // คงข้อมูลผู้ครองเดิม 100% อัปเดตกลุ่มงาน (และเติมเลขตำแหน่งหากเดิมยังว่าง)
                const posNoSetSql = (sl.is_auto_matched && sl.new_position_no && isValidOfficialPositionNo(sl.new_position_no))
                  ? `, position_no = CASE WHEN TRIM(IFNULL(position_no, '')) IN ('', '-', 'รอเลขตำแหน่ง', 'รอออกเลขตำแหน่งใหม่') THEN ${sqlEsc(sl.new_position_no)} ELSE position_no END`
                  : '';
                await db.query(`
                  UPDATE personnel_data70
                  SET work_group = ${sqlEsc(sl.work_group)},
                      facility_size = ${sqlEsc(hp.sml_size)},
                      sml_size = ${sqlEsc(hp.sml_size)}${posNoSetSql}
                  WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(sl.assigned_cid)} COLLATE utf8_general_ci;
                `);
                commitNotes.push(`คงผู้ครอง ${sl.fullname} (${hp.hname}): กลุ่มงาน -> ${sl.work_group}`);
              } else if (sl.director_aligned && sl.new_position_no) {
                const dirRow = d70ByCid.get(sl.assigned_cid);
                const dirHist = appendPositionHistoryText(
                  dirRow?.position_history,
                  `[${todayBe}] ปรับแก้เลขตำแหน่ง ผอ.รพ.สต. ให้ตรงสายงานในกรอบ 2570 (เลขเดิม: ${sl.director_old_db_pos_no} → เลขใหม่: ${sl.new_position_no})`
                );
                await db.query(`
                  UPDATE personnel_data70
                  SET position_no = ${sqlEsc(sl.new_position_no)},
                      work_group = 'ผอ.รพ.สต.',
                      facility_size = ${sqlEsc(hp.sml_size)},
                      sml_size = ${sqlEsc(hp.sml_size)},
                      position_history = ${sqlEsc(dirHist)}
                  WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(sl.assigned_cid)} COLLATE utf8_general_ci;
                `);
                directorUpdatedCount++;
                commitNotes.push(`ผอ. ${sl.fullname} (${hp.hname}): ${sl.director_old_db_pos_no} -> ${sl.new_position_no}`);
              } else if (sl.upgraded_from_file && sl.rank_target_cid && sl.framework_level) {
                const upRow = d70ByCid.get(sl.rank_target_cid);
                const upHist = appendPositionHistoryText(
                  upRow?.position_history,
                  `[${todayBe}] ปรับระดับตำแหน่งตามกรอบ 2570 (${sl.rank_web_prev_level || 'ไม่ระบุ'} → ${sl.framework_level})`
                );
                await db.query(`
                  UPDATE personnel_data70
                  SET current_level = ${sqlEsc(sl.framework_level)},
                      work_group = ${sqlEsc(sl.work_group)},
                      facility_size = ${sqlEsc(hp.sml_size)},
                      sml_size = ${sqlEsc(hp.sml_size)},
                      position_history = ${sqlEsc(upHist)}
                  WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(sl.rank_target_cid)} COLLATE utf8_general_ci;
                `);
                levelUpgradedCount++;
                commitNotes.push(`ปรับระดับขึ้น ${sl.fullname} (${hp.hname}): ${sl.rank_web_prev_level || '-'} -> ${sl.framework_level}`);
              } else if (sl.dup_pos_repaired && sl.new_position_no && isValidOfficialPositionNo(sl.new_position_no)) {
                // ซ่อมเลขตำแหน่งที่ซ้ำกันเองใน รพ.สต. เดียวกัน (เช่น ไปซ้ำกับเลข ผอ.) ให้กลับเป็นเลขตำแหน่งจริงตามกรอบ 2570 (#061)
                const dupRow = d70ByCid.get(sl.assigned_cid);
                const dupHist = appendPositionHistoryText(
                  dupRow?.position_history,
                  `[${todayBe}] ซ่อมเลขตำแหน่งซ้ำใน รพ.สต. ตามกรอบ 2570 (${sl.dup_pos_old_no || '-'} → ${sl.new_position_no})`
                );
                await db.query(`
                  UPDATE personnel_data70
                  SET position_no = ${sqlEsc(sl.new_position_no)},
                      work_group = ${sqlEsc(sl.work_group)},
                      facility_size = ${sqlEsc(hp.sml_size)},
                      sml_size = ${sqlEsc(hp.sml_size)},
                      position_history = ${sqlEsc(dupHist)}
                  WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(sl.assigned_cid)} COLLATE utf8_general_ci;
                `);
                commitNotes.push(`ซ่อมเลขซ้ำ ${sl.fullname} (${hp.hname}): ${sl.dup_pos_old_no} -> ${sl.new_position_no} (${sl.work_group})`);
              } else {
                // หน้าที่ 1: อัปเดตเฉพาะกลุ่มงานจากไฟล์เสริมให้คนปัจจุบันใน data70
                await db.query(`
                  UPDATE personnel_data70
                  SET work_group = ${sqlEsc(sl.work_group)},
                      facility_size = ${sqlEsc(hp.sml_size)},
                      sml_size = ${sqlEsc(hp.sml_size)}
                  WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(sl.assigned_cid)} COLLATE utf8_general_ci;
                `);
              }
            } else if (sl.is_vacant_web && sl.d70_cid) {
              // อัปเดตแถวอัตราว่างที่มีเลขตำแหน่งจริงใน personnel_data70 ให้คงชื่อตำแหน่ง/ระดับตรงตามแผนผังกรอบ 2570 ทุกช่อง (#060)
              const vacRow = d70ByCid.get(sl.d70_cid);
              if (sl.is_reclassified) {
                const rcHistEntry = `[${todayBe}] ปรับเปลี่ยนตำแหน่งตามข้อมูลเสริมกรอบ 2570: จาก ${sl.reclass_from_position || 'ตำแหน่งเดิม'} (เลขตำแหน่ง: ${sl.reclass_old_position_no || sl.new_position_no}) เป็น ${sl.framework_position}`;
                const nextRcHist = appendPositionHistoryText(vacRow?.position_history, rcHistEntry);
                await db.query(`
                  UPDATE personnel_data70
                  SET current_position = ${sqlEsc(sl.framework_position)},
                      current_level = ${sqlEsc(sl.framework_level)},
                      work_group = ${sqlEsc(sl.work_group)},
                      facility_size = ${sqlEsc(hp.sml_size)},
                      sml_size = ${sqlEsc(hp.sml_size)},
                      employment_status_note = ${sqlEsc(sl.remark.slice(0, 255))},
                      position_history = ${sqlEsc(nextRcHist)}
                  WHERE cid = ${sqlEsc(sl.d70_cid)};
                `);
                reclassUpdatedCount++;
                commitNotes.push(`ปรับตำแหน่งอัตราว่างจริง ${hp.hname} (${sl.new_position_no}): ${sl.reclass_from_position || '-'} -> ${sl.framework_position}`);
              } else {
                await db.query(`
                  UPDATE personnel_data70
                  SET current_position = ${sqlEsc(sl.framework_position)},
                      current_level = ${sqlEsc(sl.framework_level)},
                      work_group = ${sqlEsc(sl.work_group)},
                      facility_size = ${sqlEsc(hp.sml_size)},
                      sml_size = ${sqlEsc(hp.sml_size)}
                  WHERE cid = ${sqlEsc(sl.d70_cid)};
                `);
              }
            } else if (sl.is_vacant_web && sl.is_new_real_vacant_from_file && isValidOfficialPositionNo(sl.new_position_no)) {
              // ซิงค์แถวอัตราว่างที่มีเลขตำแหน่งจริง (12 หลัก) จากไฟล์กรอบ 2570 ลง personnel_data70 ให้ตรงกับ Manpower Framework 100%
              const newVacCid = await generateUniqueVacantCid(db);
              const vacHistEntry = `[${todayBe}] นำเข้าอัตราว่างที่มีเลขตำแหน่งจริงตามกรอบโครงสร้างอัตรากำลังปีงบประมาณ 2570 (${sl.work_group} | ${sl.new_position_no})`;
              await db.query(`
                INSERT INTO personnel_data70 (
                  seq_no, sml_seq, hname, sml_size, facility_size, cid, bank_account, fullname, birth_date, transfer_date,
                  current_position, current_level, work_group, position_no, position_history, edu_degree, edu_major,
                  salary, allowance, position_allowance, pts_allowance, psr_allowance, house_rent, child_tuition,
                  gpf_member, gpf_amount, ch11_allowance, total_income, coop_member,
                  first_appoint_date, first_position, first_level,
                  phone, email,
                  employment_status, employment_status_date, employment_status_note,
                  personnel_type, contract_type, wage_pay_type, contract_start_date, contract_end_date
                ) VALUES (
                  ${nextVacSeqNoReal++}, ${hp.sml_seq}, ${sqlEsc(hp.hname)}, ${sqlEsc(hp.sml_size)}, ${sqlEsc(hp.sml_size)},
                  ${sqlEsc(newVacCid)}, '', 'อัตราว่าง', '', '',
                  ${sqlEsc(sl.framework_position)}, ${sqlEsc(sl.framework_level)}, ${sqlEsc(sl.work_group)},
                  ${sqlEsc(sl.new_position_no)}, ${sqlEsc(vacHistEntry)}, '', '',
                  0, 0, 0, 0, 0, 0, 0,
                  'ไม่เป็น', 0, 0, 0, 'ไม่ได้เป็นสมาชิกสหกรณ์',
                  '', '', '', '', '',
                  '', ${sqlEsc(todayBe)}, ${sqlEsc(sl.remark.slice(0, 255))},
                  'ข้าราชการ', '', '', '', ''
                );
              `);
              commitNotes.push(`เพิ่มอัตราว่างเลขจริง ${hp.hname}: ${sl.framework_position} (${sl.new_position_no} | ${sl.work_group})`);
            }
          }
        }
        await db.query('COMMIT;');
      } catch (txErr) {
        try { await db.query('ROLLBACK;'); } catch (_) {}
        console.error('[import_manpower_2570] Transaction failed:', txErr);
        db.close();
        return new Response(JSON.stringify({
          success: false,
          message: 'เกิดข้อผิดพลาดระหว่างบันทึกข้อมูลเสริมกรอบ 2570 ระบบได้ยกเลิกการเปลี่ยนแปลงทั้งหมด (Rollback) แล้ว'
        }), { status: 500, headers: corsHeaders });
      }

      const actorDisplayName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
      const chunkLabel = (chunkIndex > 0 && chunkTotal > 0)
        ? ` [ชุดที่ ${chunkIndex}/${chunkTotal}${totalHospitalsInBatch ? ` รวม ${totalHospitalsInBatch} แห่ง` : ''}${batchId ? ` | ${batchId}` : ''}]`
        : '';
      await writeAuditLog(db, {
        actorCid: auth.adminCid,
        actorName: actorDisplayName,
        actorRole: auth.status?.role || 'admin',
        actionType: 'IMPORT_MANPOWER_2570',
        targetCid: batchId ? `BATCH_2570_${batchId}`.slice(0, 50) : 'BATCH_2570',
        targetName: `นำเข้าข้อมูลเสริมกรอบ 2570 (Web-First)${chunkLabel} (${hospitalPlans.length} รพ.สต. / ${committedSlots} อัตราจริง)`,
        changedFields: `ไฟล์/แหล่งข้อมูล: ${fileName}${chunkLabel} | โหมด Web-First ยึด data70 เป็นหลัก 100% | รพ.สต.: ${hospitalPlans.map((x) => x.sml_seq).join(',')} (${hospitalPlans.length} แห่ง) | อัตราจริงรวม: ${committedSlots} (ครอง ${totalOccupied} / ว่างจริง ${totalVacant} / ข้ามแถวว่างจากไฟล์ที่ไม่มีใน data70 ${totalIgnoredFileVacant} / ล้างแถวจำลอง ${cleanedDummyCount} / คงผู้ครอง ${totalPreservedOccupied} / คงระดับสูงกว่า ${totalPreservedWebHigher} / ปรับระดับขึ้น ${levelUpgradedCount} / ปรับตำแหน่งว่างจริง ${reclassUpdatedCount} / ผอ.ปรับเลข ${directorUpdatedCount})${commitNotes.length > 0 ? ' | ' + commitNotes.join(' ; ') : ''}`.slice(0, 1000),
        ipAddress: clientIp
      });

      db.close();
      return new Response(JSON.stringify({
        success: true,
        dry_run: false,
        web_first: true,
        batch_id: batchId,
        chunk_index: chunkIndex,
        chunk_total: chunkTotal,
        updated_sml_seqs: hospitalPlans.map((x) => x.sml_seq),
        hospitals_count: hospitalPlans.length,
        total_slots: committedSlots,
        occupied_count: totalOccupied,
        vacant_count: totalVacant,
        reclassified_count: reclassUpdatedCount,
        director_aligned_count: directorUpdatedCount,
        preserved_web_higher_count: totalPreservedWebHigher,
        upgraded_from_file_count: levelUpgradedCount,
        preserved_occupied_count: totalPreservedOccupied,
        reclass_occupied_conflict_count: totalReclassOccupiedConflicts,
        hoscode_auto_resolved: totalHoscodeResolved,
        ignored_file_vacant_count: totalIgnoredFileVacant,
        auto_slot_matched_count: totalAutoSlotMatched,
        archived_replaced_count: totalArchivedReplaced,
        cleaned_dummy_count: cleanedDummyCount,
        message: `นำเข้ากรอบโครงสร้างอัตรากำลัง 2570${chunkLabel} สำเร็จ ${hospitalPlans.length} รพ.สต. (รวม ${committedSlots} อัตรา | ครอง ${totalOccupied} | ว่างจริง ${totalVacant} | จับคู่ลงตำแหน่งอัตโนมัติ ${totalAutoSlotMatched} | พักเลขตำแหน่งเดิมที่ปรับเปลี่ยน ${totalArchivedReplaced} | คงระดับสูงกว่าจากเว็บ ${totalPreservedWebHigher})`
      }), { headers: corsHeaders });
    }

    // ดึงชุดข้อมูล พ.ก.ส. (ประเภท 3) และลูกจ้างชั่วคราวเงินบำรุง (ประเภท 4) สำหรับไฟล์ส่งออกแยกของเมนู กรอบอัตรากำลัง 145 รพ.สต. และ ว 42
    if (action === 'get_temp_pks_staff_dataset') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const rawSeqs = Array.isArray(body.sml_seqs)
        ? body.sml_seqs.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n >= 1 && n <= 999)
        : [];
      const singleSeq = Number(body.sml_seq || 0) || 0;
      const conds = [
        `(d.personnel_type LIKE '%พนักงานกระทรวง%' OR d.personnel_type LIKE '%พ.ก.ส%' OR d.personnel_type LIKE '%ลูกจ้างชั่วคราว%' OR d.personnel_type LIKE '%เงินบำรุง%')`,
        `TRIM(COALESCE(d.employment_status, '')) NOT IN ('เสียชีวิต', 'ย้ายไปต่างจังหวัด', 'ย้ายไปหน่วยงานอื่น', 'เกษียณอายุ')`,
        `UPPER(TRIM(d.cid)) NOT LIKE 'VAC%'`
      ];
      if (rawSeqs.length > 0) {
        conds.push(`d.sml_seq IN (${Array.from(new Set(rawSeqs)).join(',')})`);
      } else if (singleSeq >= 1 && singleSeq <= 999) {
        conds.push(`d.sml_seq = ${singleSeq}`);
      }

      const qTmp = await db.query(`
        SELECT d.sml_seq, d.sml_size, COALESCE(NULLIF(TRIM(d.facility_size), ''), d.sml_size, 'M') AS facility_size,
               d.hname, d.cid, d.bank_account, d.fullname,
               d.personnel_type, d.contract_type, d.wage_pay_type, d.contract_start_date, d.contract_end_date,
               d.current_position, d.current_level, d.work_group, d.position_no,
               d.edu_degree, d.edu_major, d.salary, d.pts_allowance, d.ch11_allowance, d.total_income,
               d.phone, d.email,
               COALESCE(m.nobank, '') AS tbmain_nobank
        FROM personnel_data70 d
        LEFT JOIN tbmain m ON REPLACE(TRIM(d.cid), '-', '') COLLATE utf8_general_ci = REPLACE(TRIM(m.idno), '-', '') COLLATE utf8_general_ci
        WHERE ${conds.join(' AND ')}
        ORDER BY CASE WHEN d.sml_seq > 0 THEN d.sml_seq ELSE 999999 END ASC, d.work_group ASC, d.fullname ASC;
      `);

      const effectiveMask = resolveEffectiveMaskCid(auth, body, url);
      const rows = (qTmp.rows || []).map((r) => {
        const effSize = String(r.facility_size || r.sml_size || 'M').trim().toUpperCase();
        const pnoClean = formatPositionNumber(r.position_no || '');
        const sal = Number(r.salary || 0) || 0;
        const pts = Number(r.pts_allowance || 0) || 0;
        const ch11 = Number(r.ch11_allowance || 0) || 0;
        const sso = sal > 0 ? Math.min(750, Math.round(sal * 0.05)) : 0;
        const bankRaw = String(r.bank_account || r.tbmain_nobank || '').trim();
        return {
          sml_seq: Number(r.sml_seq || 0),
          facility_size: ['S', 'M', 'L'].includes(effSize) ? effSize : 'M',
          hname: normalizeSpaces(r.hname || '') || '-',
          cid: effectiveMask ? maskCidPdpa(r.cid) : cleanCid13(r.cid),
          bank_account: bankRaw || '-',
          fullname: normalizeSpaces(r.fullname || '') || '-',
          personnel_type: normalizePersonnelType(r.personnel_type, r.current_position),
          contract_type: normalizeSpaces(r.contract_type || '') || '-',
          wage_pay_type: normalizeSpaces(r.wage_pay_type || '') || '-',
          contract_start_date: formatThaiDateISO(r.contract_start_date || '') || '-',
          contract_end_date: formatThaiDateISO(r.contract_end_date || '') || '-',
          current_position: normalizeSpaces(r.current_position || '') || '-',
          current_level: normalizeSpaces(r.current_level || '') || '-',
          work_group: getCanonicalWorkGroupOrder(r.work_group).label || normalizeSpaces(r.work_group || '') || '-',
          position_no: pnoClean || '-',
          edu_degree: normalizeSpaces(r.edu_degree || '') || '-',
          edu_major: normalizeSpaces(r.edu_major || '') || '-',
          salary: sal,
          pts_allowance: pts,
          ch11_allowance: ch11,
          sso_amount: sso,
          total_income: sal + pts + ch11,
          phone: normalizeSpaces(r.phone || '') || '-',
          email: normalizeSpaces(r.email || '') || '-'
        };
      });

      db.close();
      return new Response(JSON.stringify({
        success: true,
        total_rows: rows.length,
        rows
      }), { headers: corsHeaders });
    }

    if (action === 'export_manpower_editable_dataset') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureManpowerFrameworkTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const rawSeqs = Array.isArray(body.sml_seqs)
        ? body.sml_seqs.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n >= 1 && n <= 999)
        : [];
      const singleSeq = Number(body.sml_seq || 0) || 0;
      let whereSql = '';
      if (rawSeqs.length > 0) {
        whereSql = `WHERE f.sml_seq IN (${Array.from(new Set(rawSeqs)).join(',')})`;
      } else if (singleSeq >= 1 && singleSeq <= 999) {
        whereSql = `WHERE f.sml_seq = ${singleSeq}`;
      }

      const qRows = await db.query(`
        SELECT f.id, f.sml_seq, f.hname, f.work_group, f.slot_order,
               f.old_position_no, f.new_position_no, f.framework_position, f.framework_level,
               f.assigned_cid, f.acting_note, f.remark,
               COALESCE(d.fullname, '') AS d70_fullname
        FROM manpower_framework f
        LEFT JOIN personnel_data70 d
          ON TRIM(f.assigned_cid) COLLATE utf8_general_ci = TRIM(d.cid) COLLATE utf8_general_ci
          AND TRIM(f.assigned_cid) <> ''
        ${whereSql}
        ORDER BY f.sml_seq ASC, f.slot_order ASC, f.id ASC;
      `);

      // รวมรายชื่อบุคลากรจริงทั้งหมดในระบบจาก tbmain + person + personnel_data70 (ไม่ส่งออกรหัสผ่าน/เลขบัญชี/เบอร์โทร/IP)
      const staffByCid = new Map();
      try {
        const qTb = await db.query("SELECT TRIM(idno) AS cid, TRIM(IFNULL(nname,'')) AS fullname, TRIM(IFNULL(nposit,'')) AS nposit FROM tbmain WHERE idno IS NOT NULL AND TRIM(idno) <> '';");
        for (const r of (qTb.rows || [])) {
          const cid = cleanCid13(r.cid);
          const fn = normalizeSpaces(r.fullname || '');
          if (cid.length !== 13 || !fn || cid === '1111111111111' || /^(BOSS|ADMIN)$/i.test(fn)) continue;
          if (!staffByCid.has(cid)) staffByCid.set(cid, { cid, fullname: fn, nposit: normalizeSpaces(r.nposit || ''), hosp1: '' });
        }
      } catch (_) {}
      try {
        const qPs = await db.query("SELECT TRIM(idno) AS cid, TRIM(IFNULL(nname,'')) AS fullname, TRIM(IFNULL(nposit,'')) AS nposit, TRIM(IFNULL(hosp1,'')) AS hosp1 FROM person WHERE idno IS NOT NULL AND TRIM(idno) <> '';");
        for (const r of (qPs.rows || [])) {
          const cid = cleanCid13(r.cid);
          const fn = normalizeSpaces(r.fullname || '');
          const pos = normalizeSpaces(r.nposit || '');
          const hp = normalizeSpaces(r.hosp1 || '');
          if (cid.length !== 13 || cid === '1111111111111') continue;
          if (staffByCid.has(cid)) {
            const cur = staffByCid.get(cid);
            if (!cur.fullname && fn && !/^(BOSS|ADMIN)$/i.test(fn)) cur.fullname = fn;
            if (!cur.nposit && pos) cur.nposit = pos;
            if (hp) cur.hosp1 = hp;
          } else if (fn && !/^(BOSS|ADMIN)$/i.test(fn)) {
            staffByCid.set(cid, { cid, fullname: fn, nposit: pos, hosp1: hp });
          }
        }
      } catch (_) {}
      try {
        const qD70 = await db.query("SELECT TRIM(cid) AS cid, TRIM(IFNULL(fullname,'')) AS fullname, TRIM(IFNULL(current_position,'')) AS cpos, TRIM(IFNULL(current_level,'')) AS clvl, TRIM(IFNULL(work_place_name,'')) AS wp FROM personnel_data70 WHERE cid IS NOT NULL AND TRIM(cid) <> '';");
        for (const r of (qD70.rows || [])) {
          const cid = cleanCid13(r.cid);
          const fn = normalizeSpaces(r.fullname || '');
          const pos = normalizeSpaces((r.cpos || '') + (r.clvl || ''));
          const wp = normalizeSpaces(r.wp || '');
          if (cid.length !== 13 || !fn || cid === '1111111111111' || /^(BOSS|ADMIN)$/i.test(fn)) continue;
          if (staffByCid.has(cid)) {
            const cur = staffByCid.get(cid);
            cur.fullname = fn; // ใช้ชื่อ-สกุลล่าสุดจาก personnel_data70 เป็นหลัก
            if (pos) cur.nposit = pos;
            if (wp) cur.hosp1 = wp;
          } else {
            staffByCid.set(cid, { cid, fullname: fn, nposit: pos, hosp1: wp });
          }
        }
      } catch (_) {}

      // ดึงรายการอ้างอิง work_group / framework_position / framework_level ที่มีจริงในฐานข้อมูล
      const refWg = [];
      const refPos = [];
      const refLvl = [];
      try {
        const qWg = await db.query("SELECT DISTINCT TRIM(work_group) AS v FROM manpower_framework WHERE work_group IS NOT NULL AND TRIM(work_group) <> '';");
        for (const r of (qWg.rows || [])) if (r.v) refWg.push(normalizeSpaces(r.v));
      } catch (_) {}
      try {
        const qPos = await db.query("SELECT DISTINCT TRIM(framework_position) AS v FROM manpower_framework WHERE framework_position IS NOT NULL AND TRIM(framework_position) <> '';");
        for (const r of (qPos.rows || [])) if (r.v) refPos.push(normalizeSpaces(r.v));
      } catch (_) {}
      try {
        const qLvl = await db.query("SELECT DISTINCT TRIM(framework_level) AS v FROM manpower_framework WHERE framework_level IS NOT NULL AND TRIM(framework_level) <> '';");
        for (const r of (qLvl.rows || [])) if (r.v) refLvl.push(normalizeSpaces(r.v).replace(/ปฎิบัติ/g, 'ปฏิบัติ'));
      } catch (_) {}

      const effectiveMaskCidEdit = resolveEffectiveMaskCid(auth, body, url);
      const rowsOut = (qRows.rows || []).map((r) => {
        const cid = cleanCid13(r.assigned_cid || '');
        const st = cid ? staffByCid.get(cid) : null;
        const fullname = normalizeSpaces(r.d70_fullname || (st ? st.fullname : '') || '');
        return {
          sml_seq: Number(r.sml_seq || 0),
          hname: normalizeSpaces(r.hname || ''),
          work_group: normalizeFrameworkWorkGroup(r.work_group || ''),
          slot_order: Number(r.slot_order || 0),
          old_position_no: normalizeSpaces(r.old_position_no || ''),
          new_position_no: normalizeSpaces(r.new_position_no || ''),
          framework_position: normalizeSpaces(r.framework_position || ''),
          framework_level: normalizeSpaces(r.framework_level || ''),
          assigned_cid: effectiveMaskCidEdit ? maskCidPdpa(cid) : cid,
          fullname,
          acting_note: normalizeSpaces(r.acting_note || ''),
          remark: normalizeSpaces(r.remark || '')
        };
      });

      const staffOut = Array.from(staffByCid.values())
        .sort((a, b) => a.fullname.localeCompare(b.fullname, 'th'))
        .map((st) => ({
          ...st,
          cid: effectiveMaskCidEdit ? maskCidPdpa(st.cid) : st.cid
        }));
      db.close();
      return new Response(JSON.stringify({
        success: true,
        cid_masked: effectiveMaskCidEdit,
        rows: rowsOut,
        staff: staffOut,
        ref_work_groups: refWg,
        ref_positions: refPos,
        ref_levels: refLvl
      }), { headers: corsHeaders });
    }

    if (action === 'export_manpower_framework_all') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureManpowerFrameworkTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const smlSeq = Number(body.sml_seq || url.searchParams.get('sml_seq') || 0) || 0;
      const whereSql = smlSeq > 0 ? `WHERE f.sml_seq = ${smlSeq}` : '';
      const qExp = await db.query(`
        SELECT f.id, f.sml_seq, f.hname, f.work_group, f.slot_order,
               f.old_position_no, f.new_position_no, f.framework_position, f.framework_level,
               f.assigned_cid, f.acting_note, f.remark,
               COALESCE(d.fullname, '') AS person_fullname,
               COALESCE(d.edu_degree, '') AS person_edu_degree,
               COALESCE(d.current_position, '') AS person_position,
               COALESCE(d.current_level, '') AS person_level,
               COALESCE(d.salary, 0) AS person_salary,
               COALESCE(d.position_allowance, 0) AS person_position_allowance,
               COALESCE(d.allowance, 0) AS person_allowance,
               COALESCE(d.pts_allowance, 0) AS person_pts_allowance,
               COALESCE(d.psr_allowance, 0) AS person_psr_allowance,
               COALESCE(d.ch11_allowance, 0) AS person_ch11_allowance
        FROM manpower_framework f
        LEFT JOIN personnel_data70 d
          ON TRIM(f.assigned_cid) COLLATE utf8_general_ci = TRIM(d.cid) COLLATE utf8_general_ci
          AND TRIM(f.assigned_cid) <> ''
        ${whereSql}
        ORDER BY f.sml_seq ASC,
                 FIELD(f.work_group, 'ผอ.รพ.สต.', 'กลุ่มบริหารสาธารณสุข', 'กลุ่มส่งเสริมป้องกันควบคุมโรค', 'กลุ่มเวชปฏิบัติครอบครัว'),
                 f.slot_order ASC, f.id ASC;
      `);

      const effectiveMaskCidFw = resolveEffectiveMaskCid(auth, body, url);
      db.close();
      return new Response(JSON.stringify({
        success: true,
        cid_masked: effectiveMaskCidFw,
        rows: (qExp.rows || []).map((r) => ({
          ...r,
          sml_seq: Number(r.sml_seq || 0),
          slot_order: Number(r.slot_order || 0),
          assigned_cid: effectiveMaskCidFw ? maskCidPdpa(r.assigned_cid || '') : cleanCid13(r.assigned_cid || ''),
          person_salary: Number(r.person_salary || 0),
          person_position_allowance: Number(r.person_position_allowance || 0),
          person_allowance: Number(r.person_allowance || 0),
          person_pts_allowance: Number(r.person_pts_allowance || 0),
          person_psr_allowance: Number(r.person_psr_allowance || 0),
          person_ch11_allowance: Number(r.person_ch11_allowance || 0)
        }))
      }), { headers: corsHeaders });
    }

    // ========================================================================
    // 16. รายงานบุคลากร และสรุปอัตรากำลัง รพ.สต. (เชื่อมโยง personnel_data70 + manpower_framework)
    // ========================================================================
    if (action === 'get_personnel_report') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureManpowerFrameworkTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const normalizeBasePos = (rawPos, workGroup) => {
        const wg = String(workGroup || '').trim();
        let p = normalizeSpaces(rawPos || '');
        if (wg.includes('ผอ') || p.startsWith('ผู้อำนวยการ')) {
          return 'ผู้อำนวยการโรงพยาบาลส่งเสริมสุขภาพตำบล';
        }
        p = p.replace(/\s*(ปก\.\/ชก\.|ปง\.\/ชง\.|ปฏิบัติการ|ปฎิบัติการ|ชำนาญการพิเศษ|ชำนาญการ|ปฏิบัติงาน|ปฎิบัติงาน|ชำนาญงาน|อาวุโส|เชี่ยวชาญ).*$/i, '').trim();
        if (p === 'เจ้าพนักงานสาธารณสุขชุมชน') return 'เจ้าพนักงานสาธารณสุข';
        return p || 'ไม่ระบุตำแหน่ง';
      };

      const qD70 = await db.query(`
        SELECT cid, sml_seq, sml_size, hname, fullname, work_group, current_position, current_level, position_no,
               COALESCE(employment_status, '') AS employment_status
        FROM personnel_data70
        WHERE TRIM(COALESCE(employment_status, '')) NOT IN ('เสียชีวิต', 'ย้ายไปต่างจังหวัด', 'ย้ายไปหน่วยงานอื่น', 'เกษียณอายุ')
          AND TRIM(COALESCE(personnel_type, 'ข้าราชการ')) IN ('', 'ข้าราชการ', 'ลูกจ้างประจำ')
        ORDER BY CASE WHEN sml_seq > 0 THEN sml_seq ELSE 999999 END ASC, fullname ASC;
      `);

      const byPosMap = new Map();
      const byWgMap = new Map();
      const d70Rows = qD70.rows || [];
      for (const r of d70Rows) {
        const basePos = normalizeBasePos(r.current_position, r.work_group);
        byPosMap.set(basePos, (byPosMap.get(basePos) || 0) + 1);
        const wg = normalizeFrameworkWorkGroup(r.work_group || '');
        byWgMap.set(wg, (byWgMap.get(wg) || 0) + 1);
      }

      const qFw = await db.query(`
        SELECT f.sml_seq, f.hname, f.work_group, f.slot_order,
               f.new_position_no, f.old_position_no, f.framework_position, f.framework_level,
               f.assigned_cid, f.acting_note, f.remark,
               COALESCE(d.fullname, '') AS person_fullname
        FROM manpower_framework f
        LEFT JOIN personnel_data70 d
          ON TRIM(f.assigned_cid) COLLATE utf8_general_ci = TRIM(d.cid) COLLATE utf8_general_ci
          AND TRIM(f.assigned_cid) <> ''
        ORDER BY f.sml_seq ASC,
                 FIELD(f.work_group, 'ผอ.รพ.สต.', 'กลุ่มบริหารสาธารณสุข', 'กลุ่มส่งเสริมป้องกันควบคุมโรค', 'กลุ่มเวชปฏิบัติครอบครัว'),
                 f.slot_order ASC, f.id ASC;
      `);

      db.close();
      return new Response(JSON.stringify({
        success: true,
        data70_total: d70Rows.length,
        data70_by_position: Array.from(byPosMap.entries())
          .map(([position, count]) => ({ position, count }))
          .sort((a, b) => b.count - a.count),
        data70_by_work_group: Array.from(byWgMap.entries())
          .map(([work_group, count]) => ({ work_group, count })),
        framework_saved_rows: (qFw.rows || []).map((r) => ({
          sml_seq: Number(r.sml_seq || 0),
          hname: r.hname || '',
          work_group: normalizeFrameworkWorkGroup(r.work_group || ''),
          slot_order: Number(r.slot_order || 0),
          pos_no: r.new_position_no || r.old_position_no || '',
          framework_position: normalizeBasePos(r.framework_position, r.work_group),
          framework_level: r.framework_level || '',
          assigned_cid: cleanCid13(r.assigned_cid || ''),
          acting_note: r.acting_note || '',
          person_fullname: r.person_fullname || '',
          remark: r.remark || ''
        }))
      }), { headers: corsHeaders });
    }

    // ========================================================================
    // 17. รายงานบุคลากรแบบฟอร์ม dataแบบ1 (เชื่อม personnel_data70 + tbmain + person)
    //     รองรับ MySQL 5.7 เต็มรูปแบบ ส่งข้อมูลครบ 44 คอลัมน์ (A-AR) ให้จัดเรียง SML 1-133
    // ========================================================================
    if (action === 'get_report_data1') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureManpowerFrameworkTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const qStaff = await db.query(`
        SELECT d.*,
               COALESCE(m.nname, '') AS tbmain_nname,
               COALESCE(m.nobank, '') AS tbmain_nobank,
               COALESCE(m.nposit, '') AS tbmain_nposit,
               COALESCE(m.mbphone, '') AS tbmain_phone,
               COALESCE(m.email, '') AS tbmain_email,
               COALESCE(p.mbphone, '') AS person_phone,
               COALESCE(p.email, '') AS person_email
        FROM personnel_data70 d
        LEFT JOIN tbmain m
          ON REPLACE(TRIM(d.cid), '-', '') COLLATE utf8_general_ci = REPLACE(TRIM(m.idno), '-', '') COLLATE utf8_general_ci
        LEFT JOIN person p
          ON REPLACE(TRIM(d.cid), '-', '') COLLATE utf8_general_ci = REPLACE(TRIM(p.idno), '-', '') COLLATE utf8_general_ci
        WHERE TRIM(COALESCE(d.personnel_type, 'ข้าราชการ')) IN ('', 'ข้าราชการ', 'ลูกจ้างประจำ')
        ORDER BY CASE WHEN d.sml_seq > 0 THEN d.sml_seq ELSE 999999 END ASC,
                 CASE WHEN d.work_group LIKE '%ผอ%' THEN 0 ELSE 1 END ASC,
                 d.seq_no ASC, d.fullname ASC;
      `);

      const qFw = await db.query(`
        SELECT sml_seq, hname, work_group, slot_order,
               old_position_no, new_position_no, framework_position, framework_level,
               assigned_cid, acting_note, remark
        FROM manpower_framework
        ORDER BY sml_seq ASC,
                 FIELD(work_group, 'ผอ.รพ.สต.', 'กลุ่มบริหารสาธารณสุข', 'กลุ่มส่งเสริมป้องกันควบคุมโรค', 'กลุ่มเวชปฏิบัติครอบครัว'),
                 slot_order ASC, id ASC;
      `);

      const personnel = (qStaff.rows || []).map((r) => {
        const phoneRes = resolveContactPhone(r.phone, r.tbmain_phone, r.person_phone);
        const emails = collectValidEmails(r.email, r.tbmain_email, r.person_email);

        // หาประวัติเปลี่ยนตำแหน่งและระดับครั้งล่าสุด (ไล่จากครั้งที่ 14 ลงมา 1)
        let latestChangeDate = '';
        let latestChangePos = 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง';
        let latestChangeLevel = 'ยังไม่ได้ปรับระดับ';
        for (let i = 14; i >= 1; i--) {
          const cd = formatThaiDateISO(r[`change_date_${i}`] || '');
          const cp = normalizeSpaces(r[`change_pos_${i}`] || '');
          const cl = normalizeSpaces(r[`change_level_${i}`] || '');
          const hasPos = cp && cp !== 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง' && cp !== '-';
          const hasLvl = cl && cl !== 'ยังไม่ได้ปรับระดับ' && cl !== 'ยังไม่ได้เลื่อนระดับ' && cl !== '-';
          if (cd || hasPos || hasLvl) {
            latestChangeDate = cd;
            latestChangePos = hasPos ? cp : 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง';
            latestChangeLevel = hasLvl ? cl : 'ยังไม่ได้ปรับระดับ';
            break;
          }
        }

        const isVacRow = isVacantPersonnelRow(r);
        return {
          seq_no: Number(r.seq_no || 0),
          sml_seq: Number(r.sml_seq || 0),
          sml_size: String(r.sml_size || '').trim().toUpperCase(),
          hname: normalizeSpaces(r.hname || ''),
          is_vacant: isVacRow,
          cid: isVacRow ? String(r.cid || '').trim() : cleanCid13(r.cid || ''),
          bank_account: isVacRow ? '' : normalizeSpaces(r.bank_account || r.tbmain_nobank || ''),
          fullname: isVacRow ? 'อัตราว่าง' : normalizeSpaces(r.fullname || r.tbmain_nname || ''),
          birth_date: isVacRow ? '' : formatThaiDateISO(r.birth_date || ''),
          transfer_date: isVacRow ? '' : formatThaiDateISO(r.transfer_date || ''),
          current_position: normalizeSpaces(r.current_position || r.tbmain_nposit || ''),
          current_level: normalizeSpaces(r.current_level || ''),
          work_group: normalizeSpaces(r.work_group || ''),
          position_no: formatPositionNumber(r.position_no || ''),
          edu_degree: normalizeSpaces(r.edu_degree || ''),
          edu_major: normalizeSpaces(r.edu_major || ''),
          salary: Number(r.salary || 0),
          allowance: Number(r.allowance || 0),
          position_allowance: Number(r.position_allowance || 0),
          pts_allowance: Number(r.pts_allowance || 0),
          psr_allowance: Number(r.psr_allowance || 0),
          house_rent: Number(r.house_rent || 0),
          child_tuition: Number(r.child_tuition || 0),
          gpf_member: normalizeGpfMemberValue(r.gpf_member),
          gpf_amount: Number(r.gpf_amount || 0),
          ch11_allowance: Number(r.ch11_allowance || 0),
          coop_member: normalizeSpaces(r.coop_member || ''),
          first_appoint_date: formatThaiDateISO(r.first_appoint_date || ''),
          first_appoint_pos: normalizeSpaces(r.first_position || r.first_appoint_pos || ''),
          first_appoint_level: normalizeSpaces(r.first_level || r.first_appoint_level || ''),
          employment_status: normalizeSpaces(r.employment_status || ''),
          employment_status_date: formatThaiDateISO(r.employment_status_date || ''),
          employment_status_note: normalizeSpaces(r.employment_status_note || ''),
          latest_change_date: latestChangeDate,
          latest_change_pos: latestChangePos,
          latest_change_level: latestChangeLevel,
          phone: phoneRes.formatted || phoneRes.digits || '',
          email: emails[0] || '',
          child1_school_type: normalizeSpaces(r.child1_school_type || ''),
          child1_grade: normalizeSpaces(r.child1_grade || ''),
          child1_tuition: Number(r.child1_tuition || 0),
          child2_school_type: normalizeSpaces(r.child2_school_type || ''),
          child2_grade: normalizeSpaces(r.child2_grade || ''),
          child2_tuition: Number(r.child2_tuition || 0),
          child3_school_type: normalizeSpaces(r.child3_school_type || ''),
          child3_grade: normalizeSpaces(r.child3_grade || ''),
          child3_tuition: Number(r.child3_tuition || 0)
        };
      });
      const sortedPersonnel = sortPersonnelForReport(personnel);

      db.close();
      return new Response(JSON.stringify({
        success: true,
        fetched_at: new Date().toISOString(),
        total_personnel: sortedPersonnel.length,
        personnel: sortedPersonnel,
        framework_saved_rows: (qFw.rows || []).map((r) => ({
          sml_seq: Number(r.sml_seq || 0),
          hname: r.hname || '',
          work_group: normalizeFrameworkWorkGroup(r.work_group || ''),
          slot_order: Number(r.slot_order || 0),
          pos_no: r.new_position_no || r.old_position_no || '',
          framework_position: r.framework_position || '',
          framework_level: r.framework_level || '',
          assigned_cid: cleanCid13(r.assigned_cid || ''),
          acting_note: r.acting_note || '',
          remark: r.remark || ''
        }))
      }), { headers: { ...corsHeaders, 'Cache-Control': 'no-store, no-cache, must-revalidate' } });
    }

    // ========================================================================
    // 17. ระบบจัดการบุคลากร (person + tbmain) — รูปแบบเดียวกับ SalaryWebImporter.exe
    // ========================================================================
    if (action === 'tbmain_person_search') {
      await ensureAdminUsersTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const kw = normalizeSpaces(body.keyword || url.searchParams.get('keyword') || '');
      let whereClause = '';
      if (kw) {
        const likeVal = sqlEsc(`%${kw}%`);
        whereClause = `
          WHERE m.idno LIKE ${likeVal}
             OR m.nname LIKE ${likeVal}
             OR m.nposit LIKE ${likeVal}
             OR m.nobank LIKE ${likeVal}
             OR p.hosp1 LIKE ${likeVal}
             OR m.mbphone LIKE ${likeVal}
             OR m.email LIKE ${likeVal}
        `;
      }

      const qRows = await db.query(`
        SELECT
          m.noman,
          TRIM(m.idno) AS idno,
          COALESCE(m.nname, '') AS nname,
          COALESCE(m.nobank, '') AS nobank,
          COALESCE(m.nposit, '') AS nposit,
          COALESCE(m.noffice, 21) AS noffice,
          COALESCE(p.hosp1, '') AS hosp1,
          COALESCE(m.passc, '') AS passc,
          COALESCE(NULLIF(NULLIF(TRIM(m.mbphone), ''), '0'), p.mbphone, m.mbphone, '') AS mbphone,
          COALESCE(NULLIF(TRIM(m.email), ''), p.email, '') AS email,
          COALESCE(m.cbank, '0311') AS cbank,
          COALESCE(p.tam1, '') AS tam1,
          COALESCE(p.amp1, '') AS amp1,
          COALESCE(NULLIF(TRIM(p.provine1), ''), 'ศรีสะเกษ') AS provine1,
          COALESCE(p.hoscode, '') AS hoscode
        FROM tbmain m
        LEFT JOIN person p
          ON TRIM(m.idno) COLLATE utf8_general_ci = TRIM(p.idno) COLLATE utf8_general_ci
        ${whereClause}
        ORDER BY m.noman DESC
        LIMIT 300;
      `);

      const qCount = await db.query('SELECT COUNT(*) AS cnt FROM tbmain;');
      const totalTbmain = Number((qCount.rows && qCount.rows[0] && qCount.rows[0].cnt) || 0);

      db.close();
      return new Response(JSON.stringify({
        success: true,
        total_tbmain: totalTbmain,
        rows: (qRows.rows || []).map((r) => ({
          noman: Number(r.noman || 0),
          idno: String(r.idno || '').trim(),
          nname: String(r.nname || '').trim(),
          nobank: String(r.nobank || '').trim(),
          nposit: String(r.nposit || '').trim(),
          noffice: String(r.noffice ?? '21').trim(),
          hosp1: String(r.hosp1 || '').trim(),
          passc: String(r.passc || '').trim(),
          mbphone: String(r.mbphone || '').trim() === '0' ? '' : String(r.mbphone || '').trim(),
          email: String(r.email || '').trim(),
          cbank: String(r.cbank || '0311').trim(),
          tam1: String(r.tam1 || '').trim(),
          amp1: String(r.amp1 || '').trim(),
          provine1: String(r.provine1 || 'ศรีสะเกษ').trim(),
          hoscode: String(r.hoscode || '').trim()
        }))
      }), { headers: corsHeaders });
    }

    if (action === 'tbmain_person_save') {
      await ensureAdminUsersTable(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const idno = cleanCid13(body.idno || '');
      const nname = normalizeSpaces(body.nname || '');
      const nobank = String(body.nobank || '').trim();
      const nposit = normalizeSpaces(body.nposit || '');
      const officeParsed = parseInt(String(body.noffice || '21').trim(), 10);
      const noffice = Number.isFinite(officeParsed) ? officeParsed : 21;
      const cbank = String(body.cbank || '0311').trim() || '0311';
      let passc = String(body.passc || '').trim();
      const mbphone = String(body.mbphone || '').trim();
      const email = sanitizeImportEmail(body.email);
      const hosp1 = normalizeSpaces(body.hosp1 || '');
      const tam1 = normalizeSpaces(body.tam1 || '');
      const amp1 = normalizeSpaces(body.amp1 || '');
      const provine1 = normalizeSpaces(body.provine1 || '') || 'ศรีสะเกษ';
      const hcResSave = resolveHoscodeFromChospital({ hoscode: body.hoscode || '', hosp1, tam1, amp1 });
      const hoscode = hcResSave.hoscode || String(body.hoscode || '').trim();

      if (!isValidThaiCid(idno)) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: '❌ เลขบัตรประชาชน 13 หลักไม่ถูกต้องตามหลักตรวจสอบ (Checksum ผิด หรือเป็นเลขชั่วคราว/ตัวอย่าง) กรุณาตรวจสอบตัวเลขอีกครั้ง' }), { headers: corsHeaders });
      }
      if (!nname) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'กรุณากรอกคำนำหน้า ชื่อ-สกุล บุคลากร' }), { headers: corsHeaders });
      }
      // ตรวจสอบชื่อ-สกุลซ้ำกับเลข 13 หลักอื่นใน tbmain ป้องกัน 1 คนมี 2 เลขบัตร
      const qDupTbName = await db.query(`
        SELECT noman, TRIM(idno) AS idno, TRIM(nname) AS nname
        FROM tbmain
        WHERE TRIM(idno) COLLATE utf8_general_ci <> ${sqlEsc(idno)} COLLATE utf8_general_ci
          AND REPLACE(TRIM(nname), ' ', '') COLLATE utf8_general_ci = REPLACE(${sqlEsc(nname)}, ' ', '') COLLATE utf8_general_ci
        LIMIT 1;
      `);
      if (qDupTbName.rows && qDupTbName.rows.length > 0 && isValidThaiCid(qDupTbName.rows[0].idno)) {
        db.close();
        return new Response(JSON.stringify({
          success: false,
          message: `⚠️ ชื่อ-สกุล "${nname}" มีอยู่ในระบบ tbmain แล้วภายใต้เลข 13 หลัก ${qDupTbName.rows[0].idno} — กรุณาใช้เมนู "🛠️ แก้ไขข้อมูลหลัก & ซิงก์ทุกตาราง" หากต้องการเปลี่ยนเลข 13 หลัก`
        }), { headers: corsHeaders });
      }
      if (!passc) {
        passc = idno.slice(-4);
      }

      // 1. บันทึกหรืออัปเดตตาราง person
      const qPExists = await db.query(`SELECT COUNT(*) AS cnt FROM person WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(idno)} COLLATE utf8_general_ci;`);
      const pCount = Number((qPExists.rows && qPExists.rows[0] && qPExists.rows[0].cnt) || 0);
      if (pCount > 0) {
        await db.query(`
          UPDATE person SET
            nname = ${sqlEsc(nname)},
            nobank = ${sqlEsc(nobank)},
            nposit = ${sqlEsc(nposit)},
            hosp1 = ${sqlEsc(hosp1)},
            tam1 = ${sqlEsc(tam1)},
            amp1 = ${sqlEsc(amp1)},
            provine1 = ${sqlEsc(provine1)},
            hoscode = ${sqlEsc(hoscode)},
            mbphone = ${sqlEsc(mbphone)},
            email = ${sqlEsc(email)}
          WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(idno)} COLLATE utf8_general_ci;
        `);
      } else {
        await db.query(`
          INSERT INTO person (idno, nname, nobank, nposit, hosp1, tam1, amp1, provine1, hoscode, mbphone, email)
          VALUES (
            ${sqlEsc(idno)}, ${sqlEsc(nname)}, ${sqlEsc(nobank)}, ${sqlEsc(nposit)},
            ${sqlEsc(hosp1)}, ${sqlEsc(tam1)}, ${sqlEsc(amp1)}, ${sqlEsc(provine1)},
            ${sqlEsc(hoscode)}, ${sqlEsc(mbphone)}, ${sqlEsc(email)}
          );
        `);
      }

      // 2. บันทึกหรืออัปเดตตาราง tbmain
      const qMExists = await db.query(`SELECT noman FROM tbmain WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(idno)} COLLATE utf8_general_ci LIMIT 1;`);
      const isUpdate = Boolean(qMExists.rows && qMExists.rows.length > 0);
      if (isUpdate) {
        await db.query(`
          UPDATE tbmain SET
            nname = ${sqlEsc(nname)},
            nobank = ${sqlEsc(nobank)},
            nposit = ${sqlEsc(nposit)},
            noffice = ${noffice},
            cbank = ${sqlEsc(cbank)},
            passc = ${sqlEsc(passc)},
            mbphone = ${sqlEsc(mbphone)},
            email = ${sqlEsc(email)},
            dayup = NOW()
          WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(idno)} COLLATE utf8_general_ci;
        `);
      } else {
        await db.query(`
          INSERT INTO tbmain (nname, nobank, idno, nposit, noffice, cbank, passc, mbphone, email, dayup, chn)
          VALUES (
            ${sqlEsc(nname)}, ${sqlEsc(nobank)}, ${sqlEsc(idno)}, ${sqlEsc(nposit)},
            ${noffice}, ${sqlEsc(cbank)}, ${sqlEsc(passc)}, ${sqlEsc(mbphone)}, ${sqlEsc(email)},
            NOW(), 0
          );
        `);
      }

      // 3. ซิงก์เบอร์โทรศัพท์ อีเมล ชื่อ เลขบัญชี ไปที่ตาราง personnel_data70 (หากมีแถวอยู่แล้ว)
      try {
        await ensureData70Table(db);
        await db.query(`
          UPDATE personnel_data70 SET
            phone = CASE WHEN ${sqlEsc(mbphone)} <> '' THEN ${sqlEsc(mbphone)} ELSE phone END,
            email = CASE WHEN ${sqlEsc(email)} <> '' THEN ${sqlEsc(email)} ELSE email END,
            bank_account = CASE WHEN ${sqlEsc(nobank)} <> '' THEN ${sqlEsc(nobank)} ELSE bank_account END
          WHERE REPLACE(TRIM(cid), '-', '') COLLATE utf8_general_ci = ${sqlEsc(idno)} COLLATE utf8_general_ci;
        `);
      } catch {}

      const actorDisplayName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
      await writeAuditLog(db, {
        actorCid: auth.adminCid,
        actorName: actorDisplayName,
        actorRole: auth.status?.role || 'admin',
        actionType: isUpdate ? 'UPDATE_TBMAIN_PERSON' : 'INSERT_TBMAIN_PERSON',
        targetCid: idno,
        targetName: nname,
        changedFields: `${isUpdate ? 'แก้ไข' : 'เพิ่ม'}ข้อมูลบุคลากร (person + tbmain) | ตำแหน่ง: ${nposit || '-'} | บัญชี: ${nobank || '-'} | รพ.สต.: ${hosp1 || '-'} | โทร: ${mbphone || '-'} | อีเมล: ${email || '-'}`,
        ipAddress: clientIp
      });

      db.close();
      return new Response(JSON.stringify({
        success: true,
        mode: isUpdate ? 'update' : 'insert',
        idno,
        message: 'บันทึกข้อมูลบุคลากร (รวมถึงเบอร์โทรศัพท์และอีเมล) ลงตาราง person และ tbmain สำเร็จเรียบร้อย! สามารถเข้าใช้งานบน https://sisaket-payslip.pages.dev/ ได้ทันที'
      }), { headers: corsHeaders });
    }

    if (action === 'tbmain_person_delete') {
      await ensureAdminUsersTable(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const idno = cleanCid13(body.idno || '');
      if (idno.length !== 13) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'กรุณาเลือกบุคลากร (เลข 13 หลัก) ที่ต้องการลบก่อนครับ' }), { headers: corsHeaders });
      }
      if (idno === SUPER_ADMIN_CID) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: '⛔ ไม่อนุญาตให้ลบบัญชี Super Admin หลักออกจากระบบ' }), { headers: corsHeaders });
      }

      const targetName = normalizeSpaces(body.nname || '') || await resolvePersonNameByCid(db, idno, idno);
      await db.query(`DELETE FROM person WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(idno)} COLLATE utf8_general_ci;`);
      await db.query(`DELETE FROM tbmain WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(idno)} COLLATE utf8_general_ci;`);

      const actorDisplayName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
      await writeAuditLog(db, {
        actorCid: auth.adminCid,
        actorName: actorDisplayName,
        actorRole: auth.status?.role || 'admin',
        actionType: 'DELETE_TBMAIN_PERSON',
        targetCid: idno,
        targetName,
        changedFields: `ลบข้อมูลบุคลากร ${targetName} (${idno}) ออกจากตาราง person และ tbmain`,
        ipAddress: clientIp
      });

      db.close();
      return new Response(JSON.stringify({
        success: true,
        idno,
        message: `ลบข้อมูลบุคลากร "${targetName}" (${idno}) ออกจากตาราง person และ tbmain เรียบร้อยแล้ว!`
      }), { headers: corsHeaders });
    }

    if (action === 'tbmain_person_import_batch') {
      await ensureAdminUsersTable(db);
      await ensureAdminAuditLogTable(db);
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const rows = Array.isArray(body.rows) ? body.rows : [];
      const overwriteExisting = body.overwrite_existing !== false;
      const syncPerson = body.sync_person !== false;
      const onlyPhoneEmail = Boolean(body.only_phone_email);
      const allowInvalidCidAdmin = Boolean(body.allow_invalid_cid_admin) && Boolean(auth.ok);
      const logAudit = body.log_audit !== false;

      if (rows.length === 0) {
        db.close();
        return new Response(JSON.stringify({ success: false, message: 'ไม่พบรายการข้อมูลสำหรับนำเข้า' }), { headers: corsHeaders });
      }

      let insertedTbmain = 0;
      let updatedTbmain = 0;
      let skippedTbmain = 0;
      let syncedPerson = 0;
      let autoFilledHoscode = 0;
      let invalidCidSkipped = 0;
      let tempCidAdminCount = 0;

      for (const item of rows) {
        const idno = cleanCid13(item.idno || '');
        const isIdno13Digits = /^\d{13}$/.test(idno);
        const isIdnoChecksumOk = isValidThaiCid(idno);
        if (!isIdno13Digits || (!isIdnoChecksumOk && !allowInvalidCidAdmin)) {
          skippedTbmain++;
          invalidCidSkipped++;
          continue;
        }
        if (!isIdnoChecksumOk && allowInvalidCidAdmin) {
          tempCidAdminCount++;
        }
        const nname = normalizeSpaces(item.nname || '');
        const nobank = String(item.nobank || '').trim();
        const nposit = normalizeSpaces(item.nposit || '');
        const officeInt = parseInt(String(item.noffice || '21').trim(), 10);
        const noffice = Number.isFinite(officeInt) ? officeInt : 21;
        const passc = String(item.passc || '').trim() || idno.slice(-4);
        const cbank = String(item.cbank || '0311').trim() || '0311';
        const mbphone = String(item.mbphone || '').trim();
        const chnInt = parseInt(String(item.chn || '0').trim(), 10);
        const chn = Number.isFinite(chnInt) ? chnInt : 0;
        const email = sanitizeImportEmail(item.email);
        const cleanCalc = (v) => {
          const s = normalizeSpaces(v || '');
          if (!s || s.startsWith('=') || /^#(N\/A|REF!|VALUE!|NAME\?|DIV\/0!|NUM!|NULL!)$/i.test(s)) return '';
          return s;
        };
        const hosp1 = cleanCalc(item.hosp1);
        const tam1 = cleanCalc(item.tam1);
        const amp1 = cleanCalc(item.amp1);
        const provine1 = cleanCalc(item.provine1) || 'จ.ศรีสะเกษ';
        let hoscode = String(item.hoscode || '').replace(/[^0-9]/g, '').trim();
        if (hoscode.length === 4) hoscode = '0' + hoscode;
        if (!hoscode || hoscode === '00000' || hoscode.length < 5) {
          const hcLookup = resolveHoscodeFromChospital({ hoscode, hosp1, tam1, amp1 });
          if (hcLookup.matched && hcLookup.hoscode) {
            hoscode = hcLookup.hoscode;
            autoFilledHoscode++;
          }
        }

        const qEx = await db.query(`SELECT noman FROM tbmain WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(idno)} COLLATE utf8_general_ci LIMIT 1;`);
        const existingNoman = (qEx.rows && qEx.rows[0] && qEx.rows[0].noman) ? Number(qEx.rows[0].noman) : 0;

        if (existingNoman > 0) {
          if (onlyPhoneEmail) {
            await db.query(`
              UPDATE tbmain SET
                mbphone = CASE WHEN ${sqlEsc(mbphone)} <> '' THEN ${sqlEsc(mbphone)} ELSE mbphone END,
                email = CASE WHEN ${sqlEsc(email)} <> '' THEN ${sqlEsc(email)} ELSE email END
              WHERE noman = ${existingNoman};
            `);
            updatedTbmain++;
          } else if (overwriteExisting) {
            await db.query(`
              UPDATE tbmain SET
                nname = ${sqlEsc(nname)},
                nobank = ${sqlEsc(nobank)},
                nposit = ${sqlEsc(nposit)},
                noffice = ${noffice},
                passc = ${sqlEsc(passc)},
                cbank = ${sqlEsc(cbank)},
                mbphone = ${sqlEsc(mbphone)},
                email = ${sqlEsc(email)},
                dayup = NOW(),
                chn = ${chn}
              WHERE noman = ${existingNoman};
            `);
            updatedTbmain++;
          } else {
            skippedTbmain++;
          }
        } else {
          if (onlyPhoneEmail) {
            skippedTbmain++;
          } else {
            await db.query(`
              INSERT INTO tbmain (nname, nobank, idno, nposit, noffice, passc, cbank, mbphone, email, dayup, chn)
              VALUES (
                ${sqlEsc(nname)}, ${sqlEsc(nobank)}, ${sqlEsc(idno)}, ${sqlEsc(nposit)},
                ${noffice}, ${sqlEsc(passc)}, ${sqlEsc(cbank)}, ${sqlEsc(mbphone)}, ${sqlEsc(email)},
                NOW(), ${chn}
              );
            `);
            insertedTbmain++;
          }
        }

        if (syncPerson) {
          const qP = await db.query(`SELECT COUNT(*) AS cnt FROM person WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(idno)} COLLATE utf8_general_ci;`);
          const pCnt = Number((qP.rows && qP.rows[0] && qP.rows[0].cnt) || 0);
          if (pCnt > 0) {
            await db.query(`
              UPDATE person SET
                nname = CASE WHEN ${sqlEsc(nname)} <> '' THEN ${sqlEsc(nname)} ELSE nname END,
                nobank = CASE WHEN ${sqlEsc(nobank)} <> '' THEN ${sqlEsc(nobank)} ELSE nobank END,
                nposit = CASE WHEN ${sqlEsc(nposit)} <> '' THEN ${sqlEsc(nposit)} ELSE nposit END,
                hosp1 = CASE WHEN ${sqlEsc(hosp1)} <> '' THEN ${sqlEsc(hosp1)} ELSE hosp1 END,
                tam1 = CASE WHEN ${sqlEsc(tam1)} <> '' THEN ${sqlEsc(tam1)} ELSE tam1 END,
                amp1 = CASE WHEN ${sqlEsc(amp1)} <> '' THEN ${sqlEsc(amp1)} ELSE amp1 END,
                provine1 = CASE WHEN ${sqlEsc(provine1)} <> '' THEN ${sqlEsc(provine1)} ELSE provine1 END,
                hoscode = CASE WHEN ${sqlEsc(hoscode)} <> '' THEN ${sqlEsc(hoscode)} ELSE hoscode END,
                mbphone = CASE WHEN ${sqlEsc(mbphone)} <> '' THEN ${sqlEsc(mbphone)} ELSE mbphone END,
                email = CASE WHEN ${sqlEsc(email)} <> '' THEN ${sqlEsc(email)} ELSE email END
              WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(idno)} COLLATE utf8_general_ci;
            `);
          } else if (!onlyPhoneEmail) {
            await db.query(`
              INSERT INTO person (idno, nname, nobank, nposit, hosp1, tam1, amp1, provine1, hoscode, mbphone, email)
              VALUES (
                ${sqlEsc(idno)}, ${sqlEsc(nname)}, ${sqlEsc(nobank)}, ${sqlEsc(nposit)},
                ${sqlEsc(hosp1)}, ${sqlEsc(tam1)}, ${sqlEsc(amp1)}, ${sqlEsc(provine1)},
                ${sqlEsc(hoscode)}, ${sqlEsc(mbphone)}, ${sqlEsc(email)}
              );
            `);
          }
          syncedPerson++;
        }
      }

      if (logAudit) {
        const actorDisplayName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
        await writeAuditLog(db, {
          actorCid: auth.adminCid,
          actorName: actorDisplayName,
          actorRole: auth.status?.role || 'admin',
          actionType: 'IMPORT_TBMAIN_BATCH',
          targetCid: 'BATCH',
          targetName: `นำเข้าบุคลากร tbmain/person (${rows.length} รายการ)`,
          changedFields: `เพิ่มใหม่ tbmain: ${insertedTbmain} | อัปเดต tbmain: ${updatedTbmain} | ข้าม: ${skippedTbmain} | ซิงก์ person: ${syncedPerson}` +
            (tempCidAdminCount > 0 ? ` | 🔓 ข้อยกเว้นแอดมิน (เลข 13 หลักชั่วคราว/ผิด Checksum): ${tempCidAdminCount}` : '') +
            (autoFilledHoscode > 0 ? ` | เติมรหัส 5 หลักจาก chospital.sql: ${autoFilledHoscode}` : '') +
            `${onlyPhoneEmail ? ' (เฉพาะเบอร์โทร/อีเมล)' : ''}`,
          ipAddress: clientIp
        });
      }

      db.close();
      return new Response(JSON.stringify({
        success: true,
        inserted_tbmain: insertedTbmain,
        updated_tbmain: updatedTbmain,
        skipped_tbmain: skippedTbmain,
        invalid_cid_skipped: invalidCidSkipped,
        temp_cid_imported_count: tempCidAdminCount,
        synced_person: syncedPerson,
        auto_filled_hoscode: autoFilledHoscode
      }), { headers: corsHeaders });
    }

    // =========================================================================
    // MASTER CASCADE EDIT & SYNC (Admin / Super Admin Only)
    // แก้ไขชื่อ รพ.สต. / ตำบล / อำเภอ / ชื่อบุคคล / เลข 13 หลัก / บัญชีเงินฝาก
    // พร้อมลิ้งก์ซิงก์ข้อมูลอัตโนมัติไปยังทุกตารางที่เชื่อมกันภายใต้ Transaction
    // =========================================================================
    if (action === 'master_cascade_list' || action === 'master_cascade_update_person' || action === 'master_cascade_update_hospital') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureManpowerFrameworkTable(db);
      await ensureAdminAuditLogTable(db);

      if (!bearerAuth || !bearerAuth.cid) {
        db.close();
        return new Response(JSON.stringify({
          success: false,
          code: 'UNAUTHORIZED',
          message: '⛔ กรุณาเข้าสู่ระบบด้วยสิทธิ์ผู้ดูแลระบบ (Admin / Super Admin) ก่อนใช้งาน'
        }), { status: 401, headers: corsHeaders });
      }
      const auth = await requireAdminAuth(db, body, url, corsHeaders);
      if (!auth.ok) {
        db.close();
        return auth.response;
      }

      const safeCountQuery = async (sql) => {
        try {
          const q = await db.query(sql);
          return Number((q.rows && q.rows[0] && (q.rows[0].cnt ?? Object.values(q.rows[0])[0])) || 0);
        } catch (_) {
          return 0;
        }
      };

      const getMonthlyDataTables = async () => {
        const list = [];
        try {
          const q = await db.query("SHOW TABLES LIKE 'data%';");
          for (const r of (q.rows || [])) {
            const tbl = String(Object.values(r)[0] || '').trim();
            if (/^data\d{5,6}$/.test(tbl)) list.push(tbl);
          }
        } catch (_) {}
        return list.sort();
      };

      if (action === 'master_cascade_list') {
        const personMap = new Map();
        const ensureEntry = (cid) => {
          if (!personMap.has(cid)) {
            personMap.set(cid, {
              cid,
              fullname: '',
              nobank: '',
              nposit: '',
              hosp1: '',
              tam1: '',
              amp1: '',
              provine1: 'จ.ศรีสะเกษ',
              hoscode: '',
              hname_d70: '',
              sml_seq: 0,
              sources: []
            });
          }
          return personMap.get(cid);
        };

        try {
          const qTb = await db.query("SELECT TRIM(idno) AS idno, TRIM(IFNULL(nname,'')) AS nname, TRIM(IFNULL(nobank,'')) AS nobank, TRIM(IFNULL(nposit,'')) AS nposit FROM tbmain WHERE idno IS NOT NULL AND TRIM(idno) <> '';");
          for (const r of (qTb.rows || [])) {
            const cid = cleanCid13(r.idno);
            if (cid.length !== 13) continue;
            const e = ensureEntry(cid);
            if (r.nname) e.fullname = normalizeSpaces(r.nname);
            if (r.nobank) e.nobank = String(r.nobank).trim();
            if (r.nposit) e.nposit = normalizeSpaces(r.nposit);
            if (!e.sources.includes('tbmain')) e.sources.push('tbmain');
          }
        } catch (_) {}

        try {
          const qPs = await db.query("SELECT TRIM(idno) AS idno, TRIM(IFNULL(nname,'')) AS nname, TRIM(IFNULL(nobank,'')) AS nobank, TRIM(IFNULL(nposit,'')) AS nposit, TRIM(IFNULL(hosp1,'')) AS hosp1, TRIM(IFNULL(tam1,'')) AS tam1, TRIM(IFNULL(amp1,'')) AS amp1, TRIM(IFNULL(provine1,'')) AS provine1, TRIM(IFNULL(hoscode,'')) AS hoscode FROM person WHERE idno IS NOT NULL AND TRIM(idno) <> '';");
          for (const r of (qPs.rows || [])) {
            const cid = cleanCid13(r.idno);
            if (cid.length !== 13) continue;
            const e = ensureEntry(cid);
            if (!e.fullname && r.nname) e.fullname = normalizeSpaces(r.nname);
            if (!e.nobank && r.nobank) e.nobank = String(r.nobank).trim();
            if (!e.nposit && r.nposit) e.nposit = normalizeSpaces(r.nposit);
            if (r.hosp1) e.hosp1 = normalizeSpaces(r.hosp1);
            if (r.tam1) e.tam1 = normalizeSpaces(r.tam1);
            if (r.amp1) e.amp1 = normalizeSpaces(r.amp1);
            if (r.provine1) e.provine1 = normalizeSpaces(r.provine1);
            if (r.hoscode && r.hoscode !== '00000') e.hoscode = String(r.hoscode).trim();
            if (!e.sources.includes('person')) e.sources.push('person');
          }
        } catch (_) {}

        try {
          const qD70 = await db.query("SELECT TRIM(cid) AS cid, TRIM(IFNULL(fullname,'')) AS fullname, TRIM(IFNULL(bank_account,'')) AS bank_account, sml_seq, TRIM(IFNULL(hname,'')) AS hname, TRIM(IFNULL(current_position,'')) AS cpos, TRIM(IFNULL(current_level,'')) AS clvl FROM personnel_data70 WHERE cid IS NOT NULL AND TRIM(cid) <> '';");
          for (const r of (qD70.rows || [])) {
            const cid = cleanCid13(r.cid);
            if (cid.length !== 13) continue;
            const e = ensureEntry(cid);
            if (r.fullname) e.fullname = normalizeSpaces(r.fullname);
            if (!e.nobank && r.bank_account) e.nobank = String(r.bank_account).trim();
            if (r.hname) e.hname_d70 = normalizeSpaces(r.hname);
            if (Number(r.sml_seq) > 0) e.sml_seq = Number(r.sml_seq);
            if (!e.nposit && (r.cpos || r.clvl)) e.nposit = normalizeSpaces(`${r.cpos || ''}${r.clvl || ''}`);
            if (!e.sources.includes('data70')) e.sources.push('data70');
          }
        } catch (_) {}

        // รวบรวมสถิติหน่วยบริการจริงใน person / personnel_data70 / manpower_framework
        const hospStatsPerson = [];
        try {
          const qHp = await db.query(`
            SELECT TRIM(IFNULL(hosp1,'')) AS hosp1,
                   MAX(TRIM(IFNULL(tam1,''))) AS tam1,
                   MAX(TRIM(IFNULL(amp1,''))) AS amp1,
                   MAX(TRIM(IFNULL(provine1,''))) AS provine1,
                   MAX(CASE WHEN TRIM(IFNULL(hoscode,'')) NOT IN ('','00000') THEN TRIM(hoscode) ELSE '' END) AS hoscode,
                   COUNT(*) AS cnt
            FROM person
            WHERE hosp1 IS NOT NULL AND TRIM(hosp1) <> ''
            GROUP BY TRIM(hosp1)
            ORDER BY TRIM(hosp1) ASC;
          `);
          for (const r of (qHp.rows || [])) {
            hospStatsPerson.push({
              hosp1: normalizeSpaces(r.hosp1 || ''),
              tam1: normalizeSpaces(r.tam1 || ''),
              amp1: normalizeSpaces(r.amp1 || ''),
              provine1: normalizeSpaces(r.provine1 || '') || 'จ.ศรีสะเกษ',
              hoscode: String(r.hoscode || '').trim(),
              person_count: Number(r.cnt || 0)
            });
          }
        } catch (_) {}

        const hospStatsD70 = [];
        try {
          const qHd = await db.query(`
            SELECT sml_seq, TRIM(IFNULL(hname,'')) AS hname, COUNT(*) AS cnt
            FROM personnel_data70
            WHERE hname IS NOT NULL AND TRIM(hname) <> ''
            GROUP BY sml_seq, TRIM(hname)
            ORDER BY sml_seq ASC;
          `);
          for (const r of (qHd.rows || [])) {
            hospStatsD70.push({
              sml_seq: Number(r.sml_seq || 0),
              hname: normalizeSpaces(r.hname || ''),
              d70_count: Number(r.cnt || 0)
            });
          }
        } catch (_) {}

        const hospStatsMf = [];
        try {
          const qHm = await db.query(`
            SELECT sml_seq, TRIM(IFNULL(hname,'')) AS hname, COUNT(*) AS cnt
            FROM manpower_framework
            WHERE hname IS NOT NULL AND TRIM(hname) <> ''
            GROUP BY sml_seq, TRIM(hname)
            ORDER BY sml_seq ASC;
          `);
          for (const r of (qHm.rows || [])) {
            hospStatsMf.push({
              sml_seq: Number(r.sml_seq || 0),
              hname: normalizeSpaces(r.hname || ''),
              mf_count: Number(r.cnt || 0)
            });
          }
        } catch (_) {}

        const personnel = Array.from(personMap.values()).sort((a, b) => (a.fullname || a.cid).localeCompare(b.fullname || b.cid, 'th'));
        db.close();
        return new Response(JSON.stringify({
          success: true,
          role: auth.status?.role || 'admin',
          personnel,
          hosp_stats_person: hospStatsPerson,
          hosp_stats_d70: hospStatsD70,
          hosp_stats_mf: hospStatsMf
        }), { headers: corsHeaders });
      }

      if (action === 'master_cascade_update_person') {
        const oldCid = cleanCid13(body.old_cid || '');
        const newCid = cleanCid13(body.new_cid || oldCid);
        const oldFullname = normalizeSpaces(body.old_fullname || '');
        const newFullname = normalizeSpaces(body.new_fullname || '');
        const newNobank = String(body.new_nobank || '').replace(/[^0-9A-Za-z-]/g, '').trim();
        const newHosp1 = normalizeSpaces(body.new_hosp1 || '');
        const newTam1 = normalizeSpaces(body.new_tam1 || '');
        const newAmp1 = normalizeSpaces(body.new_amp1 || '');
        const newProv1 = normalizeSpaces(body.new_prov1 || '') || 'จ.ศรีสะเกษ';
        let newHoscode = String(body.new_hoscode || '').replace(/[^0-9]/g, '').trim();
        if (newHoscode.length === 4) newHoscode = '0' + newHoscode;
        if (!newHoscode || newHoscode === '00000' || newHoscode.length < 5) {
          const hcResP = resolveHoscodeFromChospital({ hoscode: newHoscode, hosp1: newHosp1, tam1: newTam1, amp1: newAmp1 });
          if (hcResP.matched && hcResP.hoscode) newHoscode = hcResP.hoscode;
        }
        const newSmlSeq = Number(body.new_sml_seq || 0) || 0;
        const explicitHname = normalizeSpaces(body.new_hname || '');
        const composedHname = explicitHname || (newHosp1 ? normalizeSpaces([newHosp1, newTam1, newAmp1].filter(Boolean).join(' ')) : '');
        const syncMonthly = body.sync_monthly_tables !== false;
        const isDryRun = Boolean(body.dry_run === true || body.dry_run === '1' || body.dry_run === 1);

        if (oldCid.length !== 13 || newCid.length !== 13) {
          db.close();
          return new Response(JSON.stringify({ success: false, message: 'กรุณาระบุเลขประจำตัวประชาชน 13 หลัก (เดิมและใหม่) ให้ครบถ้วนถูกต้อง' }), { headers: corsHeaders });
        }
        if (!newFullname) {
          db.close();
          return new Response(JSON.stringify({ success: false, message: 'กรุณาระบุคำนำหน้า ชื่อ-สกุล บุคลากร' }), { headers: corsHeaders });
        }
        if (oldCid !== newCid && oldCid === SUPER_ADMIN_CID && !auth.status?.isSuperAdmin) {
          db.close();
          return new Response(JSON.stringify({ success: false, message: '⛔ เฉพาะ Super Admin เท่านั้นที่สามารถแก้ไขเลข 13 หลักของบัญชี Super Admin ได้' }), { status: 403, headers: corsHeaders });
        }

        // หากมีการเปลี่ยนเลข 13 หลัก ตรวจสอบว่าเลขใหม่ไม่ซ้ำกับบุคคลอื่นในระบบ
        if (oldCid !== newCid) {
          const qDupTb = await db.query(`SELECT nname FROM tbmain WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(newCid)} COLLATE utf8_general_ci LIMIT 1;`);
          const qDupD70 = await db.query(`SELECT fullname FROM personnel_data70 WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(newCid)} COLLATE utf8_general_ci LIMIT 1;`);
          const qDupPs = await db.query(`SELECT nname FROM person WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(newCid)} COLLATE utf8_general_ci LIMIT 1;`);
          const dupName = (qDupTb.rows?.[0]?.nname) || (qDupD70.rows?.[0]?.fullname) || (qDupPs.rows?.[0]?.nname) || '';
          if ((qDupTb.rows && qDupTb.rows.length > 0) || (qDupD70.rows && qDupD70.rows.length > 0) || (qDupPs.rows && qDupPs.rows.length > 0)) {
            db.close();
            return new Response(JSON.stringify({
              success: false,
              message: `❌ ไม่สามารถเปลี่ยนเป็นเลข 13 หลัก ${newCid} ได้ เนื่องจากมีอยู่ในฐานข้อมูลแล้ว (${dupName || 'ไม่ระบุชื่อ'})`
            }), { headers: corsHeaders });
          }
        }

        const monthlyTables = syncMonthly ? await getMonthlyDataTables() : [];

        // นับผลกระทบในทุกตารางที่เชื่อมโยงกัน
        const impact = {
          tbmain: await safeCountQuery(`SELECT COUNT(*) AS cnt FROM tbmain WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;`),
          person: await safeCountQuery(`SELECT COUNT(*) AS cnt FROM person WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;`),
          personnel_data70: await safeCountQuery(`SELECT COUNT(*) AS cnt FROM personnel_data70 WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;`),
          manpower_framework: await safeCountQuery(`SELECT COUNT(*) AS cnt FROM manpower_framework WHERE TRIM(assigned_cid) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;`),
          tbdetail: (oldCid !== newCid || newNobank) ? await safeCountQuery(`SELECT COUNT(*) AS cnt FROM tbdetail WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;`) : 0,
          admin_users: await safeCountQuery(`SELECT COUNT(*) AS cnt FROM admin_users WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;`),
          tb_otp: (oldCid !== newCid) ? await safeCountQuery(`SELECT COUNT(*) AS cnt FROM tb_otp WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;`) : 0,
          namelist: await safeCountQuery(`SELECT COUNT(*) AS cnt FROM namelist WHERE TRIM(cid13) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;`),
          personslip: await safeCountQuery(`SELECT COUNT(*) AS cnt FROM personslip WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;`),
          dataall: await safeCountQuery(`SELECT COUNT(*) AS cnt FROM dataall WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;`),
          monthly_tables_matched: 0,
          monthly_rows: 0
        };

        const matchedMonthly = [];
        for (const tbl of monthlyTables) {
          const c = await safeCountQuery(`SELECT COUNT(*) AS cnt FROM \`${tbl}\` WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;`);
          if (c > 0) {
            matchedMonthly.push({ table: tbl, count: c });
            impact.monthly_tables_matched++;
            impact.monthly_rows += c;
          }
        }

        if (isDryRun) {
          db.close();
          return new Response(JSON.stringify({
            success: true,
            dry_run: true,
            old_cid: oldCid,
            new_cid: newCid,
            cid_changed: oldCid !== newCid,
            composed_hname: composedHname,
            impact
          }), { headers: corsHeaders });
        }

        // ดำเนินการ Cascade Update ทุกตารางภายใต้ Transaction เดียวกัน
        await db.query('START TRANSACTION;');
        try {
          // 1. tbmain
          if (impact.tbmain > 0) {
            await db.query(`
              UPDATE tbmain SET
                idno = ${sqlEsc(newCid)},
                nname = ${sqlEsc(newFullname)},
                nobank = CASE WHEN ${sqlEsc(newNobank)} <> '' THEN ${sqlEsc(newNobank)} ELSE nobank END
              WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;
            `);
          }

          // 2. person (อัปเดต หรือเพิ่มใหม่หากยังไม่มีแถวใน person แต่มีการกรอกข้อมูล รพ.สต./ตำบล/อำเภอ)
          if (impact.person > 0) {
            await db.query(`
              UPDATE person SET
                idno = ${sqlEsc(newCid)},
                nname = ${sqlEsc(newFullname)},
                nobank = CASE WHEN ${sqlEsc(newNobank)} <> '' THEN ${sqlEsc(newNobank)} ELSE nobank END,
                hosp1 = CASE WHEN ${sqlEsc(newHosp1)} <> '' THEN ${sqlEsc(newHosp1)} ELSE hosp1 END,
                tam1 = CASE WHEN ${sqlEsc(newTam1)} <> '' THEN ${sqlEsc(newTam1)} ELSE tam1 END,
                amp1 = CASE WHEN ${sqlEsc(newAmp1)} <> '' THEN ${sqlEsc(newAmp1)} ELSE amp1 END,
                provine1 = CASE WHEN ${sqlEsc(newProv1)} <> '' THEN ${sqlEsc(newProv1)} ELSE provine1 END,
                hoscode = CASE WHEN ${sqlEsc(newHoscode)} <> '' THEN ${sqlEsc(newHoscode)} ELSE hoscode END
              WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;
            `);
          } else if (newHosp1 || newTam1 || newAmp1) {
            await db.query(`
              INSERT INTO person (idno, nname, nobank, hosp1, tam1, amp1, provine1, hoscode)
              VALUES (${sqlEsc(newCid)}, ${sqlEsc(newFullname)}, ${sqlEsc(newNobank)}, ${sqlEsc(newHosp1)}, ${sqlEsc(newTam1)}, ${sqlEsc(newAmp1)}, ${sqlEsc(newProv1)}, ${sqlEsc(newHoscode)});
            `);
            impact.person = 1;
          }

          // 3. personnel_data70
          if (impact.personnel_data70 > 0) {
            await db.query(`
              UPDATE personnel_data70 SET
                cid = ${sqlEsc(newCid)},
                fullname = ${sqlEsc(newFullname)},
                bank_account = CASE WHEN ${sqlEsc(newNobank)} <> '' THEN ${sqlEsc(newNobank)} ELSE bank_account END,
                hname = CASE WHEN ${sqlEsc(composedHname)} <> '' THEN ${sqlEsc(composedHname)} ELSE hname END
                ${newSmlSeq >= 1 && newSmlSeq <= 999 ? `, sml_seq = ${newSmlSeq}` : ''}
              WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;
            `);
          }

          // 4. manpower_framework
          if (impact.manpower_framework > 0 && oldCid !== newCid) {
            await db.query(`
              UPDATE manpower_framework SET
                assigned_cid = ${sqlEsc(newCid)}
              WHERE TRIM(assigned_cid) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;
            `);
          }
          if (oldFullname && newFullname && oldFullname !== newFullname) {
            try {
              await db.query(`
                UPDATE manpower_framework
                SET acting_note = REPLACE(acting_note, ${sqlEsc(oldFullname)}, ${sqlEsc(newFullname)})
                WHERE acting_note LIKE ${sqlEsc('%' + oldFullname + '%')};
              `);
            } catch (_) {}
          }

          // 5. tbdetail (ตารางรายละเอียดสลิปเงินเดือนทุกงวด)
          if (impact.tbdetail > 0) {
            await db.query(`
              UPDATE tbdetail SET
                idno = ${sqlEsc(newCid)},
                nobank = CASE WHEN ${sqlEsc(newNobank)} <> '' THEN ${sqlEsc(newNobank)} ELSE nobank END
              WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;
            `);
          }

          // 6. admin_users
          if (impact.admin_users > 0) {
            await db.query(`
              UPDATE admin_users SET
                cid = ${sqlEsc(newCid)},
                fullname = ${sqlEsc(newFullname)}
              WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;
            `);
          }

          // 7. tb_otp
          if (impact.tb_otp > 0 && oldCid !== newCid) {
            await db.query(`
              UPDATE tb_otp SET
                idno = ${sqlEsc(newCid)}
              WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;
            `);
          }

          // 8. namelist
          if (impact.namelist > 0) {
            await db.query(`
              UPDATE namelist SET
                cid13 = ${sqlEsc(newCid)},
                namefull = ${sqlEsc(newFullname)},
                accno = CASE WHEN ${sqlEsc(newNobank)} <> '' THEN ${sqlEsc(newNobank)} ELSE accno END,
                hospital = CASE WHEN ${sqlEsc(newHosp1)} <> '' THEN ${sqlEsc(newHosp1)} ELSE hospital END
              WHERE TRIM(cid13) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;
            `);
          }

          // 9. personslip
          if (impact.personslip > 0) {
            await db.query(`
              UPDATE personslip SET
                idno = ${sqlEsc(newCid)},
                nname = ${sqlEsc(newFullname)},
                nobank = CASE WHEN ${sqlEsc(newNobank)} <> '' THEN ${sqlEsc(newNobank)} ELSE nobank END
              WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;
            `);
          }

          // 10. dataall
          if (impact.dataall > 0) {
            await db.query(`
              UPDATE dataall SET
                idno = ${sqlEsc(newCid)},
                fname = ${sqlEsc(newFullname)},
                nobank = CASE WHEN ${sqlEsc(newNobank)} <> '' THEN ${sqlEsc(newNobank)} ELSE nobank END
              WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;
            `);
          }

          // 11. Monthly dataMMYYYY tables
          for (const mt of matchedMonthly) {
            await db.query(`
              UPDATE \`${mt.table}\` SET
                idno = ${sqlEsc(newCid)},
                fname = ${sqlEsc(newFullname)},
                nobank = CASE WHEN ${sqlEsc(newNobank)} <> '' THEN ${sqlEsc(newNobank)} ELSE nobank END
              WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(oldCid)} COLLATE utf8_general_ci;
            `);
          }

          await db.query('COMMIT;');
        } catch (txErr) {
          try { await db.query('ROLLBACK;'); } catch (_) {}
          console.error('[master_cascade_update_person] Transaction failed:', txErr);
          db.close();
          return new Response(JSON.stringify({
            success: false,
            message: 'เกิดข้อผิดพลาดระหว่างซิงก์ข้อมูลทุกตาราง ระบบได้ยกเลิกการเปลี่ยนแปลงทั้งหมด (Rollback) เพื่อความปลอดภัยแล้ว'
          }), { status: 500, headers: corsHeaders });
        }

        const actorDisplayName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
        const summaryText = `CID: ${oldCid}→${newCid} | ชื่อ: ${newFullname} | บัญชี: ${newNobank || '-'} | รพ.สต.: ${newHosp1 || '-'} ${newTam1 || ''} ${newAmp1 || ''} | ซิงก์: tbmain(${impact.tbmain}), person(${impact.person}), data70(${impact.personnel_data70}), manpower(${impact.manpower_framework}), tbdetail(${impact.tbdetail}), admin(${impact.admin_users}), monthly(${impact.monthly_rows} แถว/${impact.monthly_tables_matched} ตาราง)`;
        await writeAuditLog(db, {
          actorCid: auth.adminCid,
          actorName: actorDisplayName,
          actorRole: auth.status?.role || 'admin',
          actionType: 'MASTER_CASCADE_PERSON',
          targetCid: newCid,
          targetName: newFullname,
          changedFields: summaryText,
          ipAddress: clientIp
        });

        db.close();
        return new Response(JSON.stringify({
          success: true,
          old_cid: oldCid,
          new_cid: newCid,
          impact,
          message: `✅ แก้ไขและซิงก์ข้อมูลบุคลากร "${newFullname}" ไปยังทุกตารางที่เชื่อมโยงสำเร็จ (tbmain: ${impact.tbmain}, person: ${impact.person}, data70: ${impact.personnel_data70}, manpower: ${impact.manpower_framework}, tbdetail: ${impact.tbdetail}, รายเดือน: ${impact.monthly_rows} แถว)`
        }), { headers: corsHeaders });
      }

      if (action === 'master_cascade_update_hospital') {
        const smlSeq = Number(body.sml_seq || 0) || 0;
        const oldHosp1 = normalizeSpaces(body.old_hosp1 || '');
        const oldHname = normalizeSpaces(body.old_hname || '');
        const newHosp1 = normalizeSpaces(body.new_hosp1 || '');
        const newTam1 = normalizeSpaces(body.new_tam1 || '');
        const newAmp1 = normalizeSpaces(body.new_amp1 || '');
        const newProv1 = normalizeSpaces(body.new_prov1 || '') || 'จ.ศรีสะเกษ';
        let newHoscode = String(body.new_hoscode || '').replace(/[^0-9]/g, '').trim();
        if (newHoscode.length === 4) newHoscode = '0' + newHoscode;
        const newHname = normalizeSpaces(body.new_hname || '') || normalizeSpaces([newHosp1, newTam1, newAmp1].filter(Boolean).join(' '));
        if (!newHoscode || newHoscode === '00000' || newHoscode.length < 5) {
          const hcResH = resolveHoscodeFromChospital({ hoscode: newHoscode, hosp1: newHosp1, hname: newHname, tam1: newTam1, amp1: newAmp1 });
          if (hcResH.matched && hcResH.hoscode) newHoscode = hcResH.hoscode;
        }
        const isDryRun = Boolean(body.dry_run === true || body.dry_run === '1' || body.dry_run === 1);

        if (!newHosp1) {
          db.close();
          return new Response(JSON.stringify({ success: false, message: 'กรุณาระบุชื่อ รพ.สต. / สถานพยาบาล ใหม่' }), { headers: corsHeaders });
        }
        if (!oldHosp1 && !oldHname && !(smlSeq >= 1 && smlSeq <= 999)) {
          db.close();
          return new Response(JSON.stringify({ success: false, message: 'กรุณาเลือก รพ.สต. ต้นทางที่ต้องการแก้ไขก่อน' }), { headers: corsHeaders });
        }

        // สร้างเงื่อนไข WHERE ที่ปลอดภัยสำหรับแต่ละตาราง
        const personConds = [];
        if (oldHosp1) personConds.push(`TRIM(hosp1) COLLATE utf8_general_ci = ${sqlEsc(oldHosp1)} COLLATE utf8_general_ci`);
        if (oldHname && oldHname !== oldHosp1) personConds.push(`TRIM(hosp1) COLLATE utf8_general_ci = ${sqlEsc(oldHname)} COLLATE utf8_general_ci`);
        if (smlSeq >= 1 && smlSeq <= 999) {
          personConds.push(`TRIM(idno) COLLATE utf8_general_ci IN (SELECT TRIM(cid) COLLATE utf8_general_ci FROM personnel_data70 WHERE sml_seq = ${smlSeq})`);
        }
        const wherePerson = personConds.length > 0 ? personConds.join(' OR ') : '1=0';

        const d70Conds = [];
        if (smlSeq >= 1 && smlSeq <= 999) d70Conds.push(`sml_seq = ${smlSeq}`);
        if (oldHname) d70Conds.push(`TRIM(hname) COLLATE utf8_general_ci = ${sqlEsc(oldHname)} COLLATE utf8_general_ci`);
        if (oldHosp1 && oldHosp1 !== oldHname) d70Conds.push(`TRIM(hname) COLLATE utf8_general_ci = ${sqlEsc(oldHosp1)} COLLATE utf8_general_ci`);
        const whereD70 = d70Conds.length > 0 ? d70Conds.join(' OR ') : '1=0';

        const nlConds = [];
        if (oldHosp1) nlConds.push(`TRIM(hospital) COLLATE utf8_general_ci = ${sqlEsc(oldHosp1)} COLLATE utf8_general_ci`);
        if (oldHname && oldHname !== oldHosp1) nlConds.push(`TRIM(hospital) COLLATE utf8_general_ci = ${sqlEsc(oldHname)} COLLATE utf8_general_ci`);
        const whereNamelist = nlConds.length > 0 ? nlConds.join(' OR ') : '1=0';

        const impact = {
          person: await safeCountQuery(`SELECT COUNT(*) AS cnt FROM person WHERE ${wherePerson};`),
          personnel_data70: await safeCountQuery(`SELECT COUNT(*) AS cnt FROM personnel_data70 WHERE ${whereD70};`),
          manpower_framework: await safeCountQuery(`SELECT COUNT(*) AS cnt FROM manpower_framework WHERE ${whereD70};`),
          namelist: await safeCountQuery(`SELECT COUNT(*) AS cnt FROM namelist WHERE ${whereNamelist};`)
        };

        if (isDryRun) {
          db.close();
          return new Response(JSON.stringify({
            success: true,
            dry_run: true,
            sml_seq: smlSeq,
            new_hosp1: newHosp1,
            new_tam1: newTam1,
            new_amp1: newAmp1,
            new_hname: newHname,
            impact
          }), { headers: corsHeaders });
        }

        await db.query('START TRANSACTION;');
        try {
          if (impact.person > 0) {
            await db.query(`
              UPDATE person SET
                hosp1 = ${sqlEsc(newHosp1)},
                tam1 = CASE WHEN ${sqlEsc(newTam1)} <> '' THEN ${sqlEsc(newTam1)} ELSE tam1 END,
                amp1 = CASE WHEN ${sqlEsc(newAmp1)} <> '' THEN ${sqlEsc(newAmp1)} ELSE amp1 END,
                provine1 = CASE WHEN ${sqlEsc(newProv1)} <> '' THEN ${sqlEsc(newProv1)} ELSE provine1 END,
                hoscode = CASE WHEN ${sqlEsc(newHoscode)} <> '' THEN ${sqlEsc(newHoscode)} ELSE hoscode END
              WHERE ${wherePerson};
            `);
          }
          if (impact.personnel_data70 > 0) {
            await db.query(`
              UPDATE personnel_data70 SET
                hname = ${sqlEsc(newHname)}
              WHERE ${whereD70};
            `);
          }
          if (impact.manpower_framework > 0) {
            await db.query(`
              UPDATE manpower_framework SET
                hname = ${sqlEsc(newHname)}
              WHERE ${whereD70};
            `);
          }
          if (impact.namelist > 0) {
            await db.query(`
              UPDATE namelist SET
                hospital = ${sqlEsc(newHosp1)}
              WHERE ${whereNamelist};
            `);
          }
          await db.query('COMMIT;');
        } catch (txErr) {
          try { await db.query('ROLLBACK;'); } catch (_) {}
          console.error('[master_cascade_update_hospital] Transaction failed:', txErr);
          db.close();
          return new Response(JSON.stringify({
            success: false,
            message: 'เกิดข้อผิดพลาดระหว่างอัปเดตชื่อหน่วยบริการทุกตาราง ระบบได้ยกเลิกการเปลี่ยนแปลงทั้งหมด (Rollback) แล้ว'
          }), { status: 500, headers: corsHeaders });
        }

        const savedOverride = await upsertFacilityOverride(db, {
          hoscode: newHoscode,
          sml_seq: smlSeq,
          hospname: newHosp1,
          tambon: newTam1,
          amphur: newAmp1,
          full_name: newHname,
          sml_size: ''
        });

        const actorDisplayName = auth.status?.fullname || await resolvePersonNameByCid(db, auth.adminCid, auth.adminCid);
        await writeAuditLog(db, {
          actorCid: auth.adminCid,
          actorName: actorDisplayName,
          actorRole: auth.status?.role || 'admin',
          actionType: 'MASTER_CASCADE_HOSPITAL',
          targetCid: smlSeq > 0 ? `SML-${smlSeq}` : 'HOSPITAL',
          targetName: newHname,
          changedFields: `เปลี่ยนหน่วยบริการ: "${oldHname || oldHosp1}" → "${newHname}" (hosp1=${newHosp1}, tam=${newTam1}, amp=${newAmp1}, hoscode=${newHoscode || '-'}) | ซิงก์: person(${impact.person}), data70(${impact.personnel_data70}), manpower(${impact.manpower_framework}), namelist(${impact.namelist}), facility_overrides(1)`,
          ipAddress: clientIp
        });

        db.close();
        return new Response(JSON.stringify({
          success: true,
          sml_seq: smlSeq,
          new_hosp1: newHosp1,
          new_tam1: newTam1,
          new_amp1: newAmp1,
          new_hoscode: newHoscode,
          new_hname: newHname,
          facility_override: savedOverride,
          impact,
          message: `✅ แก้ไขและซิงก์ข้อมูล "${newHname}" ทุกตาราง (รวม facility_overrides ถาวร) สำเร็จ (person: ${impact.person}, data70: ${impact.personnel_data70}, manpower: ${impact.manpower_framework}, namelist: ${impact.namelist})`
        }), { headers: corsHeaders });
      }
    }

    // Read-Only Public Reference Endpoint (#099): ดึงรายการชื่อ รพ.สต. ที่แก้ไขถาวรจาก facility_overrides
    if (action === 'get_facility_overrides') {
      await ensureFacilityOverridesTable(db);
      const qOv = await db.query(`
        SELECT hoscode, sml_seq, hospname, tambon, amphur, full_name, sml_size, updated_at
        FROM facility_overrides
        ORDER BY sml_seq ASC, hoscode ASC;
      `);
      db.close();
      return new Response(JSON.stringify({
        success: true,
        count: (qOv.rows || []).length,
        overrides: qOv.rows || []
      }), { headers: corsHeaders });
    }

    // =========================================================================
    // DIRECTOR PORTAL (สิทธิ์ ผอ.รพ.สต. / รักษาการ ผอ.รพ.สต. — จำกัดขอบเขตเฉพาะ รพ.สต. สังกัดตน)
    // =========================================================================
    if (action === 'director_portal_load' || action === 'director_save_staff' || action === 'director_save_hospital_profile') {
      await ensureAdminUsersTable(db);
      await ensureData70Table(db);
      await ensureManpowerFrameworkTable(db);
      await ensureHospitalProfileTable(db);
      await ensureAdminAuditLogTable(db);

      if (!bearerAuth || !bearerAuth.cid) {
        db.close();
        return new Response(JSON.stringify({
          success: false,
          code: 'UNAUTHORIZED',
          message: '⛔ กรุณาเข้าสู่ระบบก่อนใช้งานเมนูสำหรับ ผอ.รพ.สต. / รักษาการ ผอ.รพ.สต.'
        }), { status: 401, headers: corsHeaders });
      }

      const actorCid = cleanCid13(bearerAuth.cid);
      const adminStatus = await getAdminStatus(db, actorCid);
      const ownScope = await getDirectorScope(db, actorCid);

      if (!ownScope.isDirector && !adminStatus.isAdmin) {
        db.close();
        return new Response(JSON.stringify({
          success: false,
          code: 'FORBIDDEN',
          message: '⛔ สิทธิ์นี้สงวนไว้เฉพาะ ผอ.รพ.สต., รักษาการ ผอ.รพ.สต. หรือผู้ดูแลระบบเท่านั้น'
        }), { status: 403, headers: corsHeaders });
      }

      // กำหนดขอบเขต รพ.สต. อย่างเข้มงวด: ผอ./รักษาการ ถูกบังคับล็อกเฉพาะ รพ.สต. สังกัดตนเองเท่านั้น
      let activeScope = { ...ownScope };
      const requestedSeq = Number(body.sml_seq || 0) || 0;
      if (adminStatus.isAdmin && requestedSeq >= 1 && requestedSeq <= 999) {
        activeScope = {
          isDirector: true,
          isActing: false,
          roleLabel: adminStatus.isSuperAdmin ? 'Super Admin' : 'Admin',
          smlSeq: requestedSeq,
          hname: normalizeSpaces(body.hname || ''),
          hosp1: normalizeSpaces(body.hosp1 || ''),
          tam1: '',
          amp1: '',
          provine1: 'จ.ศรีสะเกษ',
          hoscode: '',
          source: 'admin_override'
        };
        try {
          const qH = await db.query(`
            SELECT TRIM(IFNULL(d.hname,'')) AS hname, TRIM(IFNULL(p.hosp1,'')) AS hosp1,
                   TRIM(IFNULL(p.tam1,'')) AS tam1, TRIM(IFNULL(p.amp1,'')) AS amp1,
                   TRIM(IFNULL(p.provine1,'')) AS provine1, TRIM(IFNULL(p.hoscode,'')) AS hoscode
            FROM personnel_data70 d
            LEFT JOIN person p ON TRIM(d.cid) COLLATE utf8_general_ci = TRIM(p.idno) COLLATE utf8_general_ci
            WHERE d.sml_seq = ${requestedSeq}
            LIMIT 1;
          `);
          const hr = qH.rows && qH.rows[0];
          if (hr) {
            if (!activeScope.hname && hr.hname) activeScope.hname = normalizeSpaces(hr.hname);
            if (!activeScope.hosp1 && hr.hosp1) activeScope.hosp1 = normalizeSpaces(hr.hosp1);
            if (hr.tam1) activeScope.tam1 = normalizeSpaces(hr.tam1);
            if (hr.amp1) activeScope.amp1 = normalizeSpaces(hr.amp1);
            if (hr.provine1) activeScope.provine1 = normalizeSpaces(hr.provine1);
            if (hr.hoscode && hr.hoscode !== '00000') activeScope.hoscode = String(hr.hoscode).trim();
          }
        } catch (_) {}
      }

      if (!activeScope.smlSeq && !activeScope.hosp1) {
        db.close();
        return new Response(JSON.stringify({
          success: false,
          message: 'ไม่พบข้อมูล รพ.สต. ที่สังกัดของบัญชีนี้ กรุณาติดต่อผู้ดูแลระบบเพื่อตรวจสอบข้อมูลสังกัด'
        }), { headers: corsHeaders });
      }

      if (action === 'director_portal_load') {
        // 1. ดึงข้อมูลทั่วไปของ รพ.สต. จาก tb_hospital_profile
        let profile = null;
        if (activeScope.smlSeq > 0) {
          const qProf = await db.query(`SELECT * FROM tb_hospital_profile WHERE sml_seq = ${activeScope.smlSeq} LIMIT 1;`);
          if (qProf.rows && qProf.rows[0]) profile = qProf.rows[0];
        }
        if (!profile) {
          profile = {
            sml_seq: activeScope.smlSeq,
            hoscode: activeScope.hoscode || '',
            hosp_short_name: activeScope.hosp1 || activeScope.hname || '',
            hname: activeScope.hname || activeScope.hosp1 || '',
            sml_size: '',
            address_no: '',
            tam1: activeScope.tam1 || '',
            amp1: activeScope.amp1 || '',
            provine1: activeScope.provine1 || 'จ.ศรีสะเกษ',
            zipcode: '',
            phone: '',
            email: '',
            line_or_facebook: '',
            director_name: '',
            director_phone: '',
            service_hours: 'จันทร์–ศุกร์ 08.30–16.30 น.',
            population_served: 0,
            villages_count: 0,
            latitude: '',
            longitude: '',
            remark: ''
          };
        }

        // 2. ดึงบุคลากรทั้งหมดเฉพาะใน รพ.สต. นี้เท่านั้น (รวม personnel_data70 + person + tbmain)
        const staffMap = new Map();
        const ensureStaff = (cid) => {
          if (!staffMap.has(cid)) {
            staffMap.set(cid, {
              cid,
              fullname: '',
              nposit: '',
              current_position: '',
              current_level: '',
              work_group: '',
              position_no: '',
              nobank: '',
              mbphone: '',
              email: '',
              hosp1: activeScope.hosp1 || '',
              tam1: activeScope.tam1 || '',
              amp1: activeScope.amp1 || '',
              employment_status: 'ปฏิบัติงานปกติ'
            });
          }
          return staffMap.get(cid);
        };

        if (activeScope.smlSeq > 0) {
          const qD = await db.query(`
            SELECT TRIM(cid) AS cid, TRIM(IFNULL(fullname,'')) AS fullname,
                   TRIM(IFNULL(personnel_type,'')) AS personnel_type,
                   TRIM(IFNULL(current_position,'')) AS current_position,
                   TRIM(IFNULL(current_level,'')) AS current_level,
                   TRIM(IFNULL(work_group,'')) AS work_group,
                   TRIM(IFNULL(position_no,'')) AS position_no,
                   COALESCE(position_history,'') AS position_history,
                   TRIM(IFNULL(bank_account,'')) AS bank_account,
                   TRIM(IFNULL(phone,'')) AS phone,
                   TRIM(IFNULL(email,'')) AS email,
                   TRIM(IFNULL(employment_status,'')) AS employment_status
            FROM personnel_data70
            WHERE sml_seq = ${activeScope.smlSeq};
          `);
          for (const r of (qD.rows || [])) {
            const c = cleanCid13(r.cid);
            if (c.length !== 13) continue;
            const s = ensureStaff(c);
            if (r.fullname) s.fullname = normalizeSpaces(r.fullname);
            if (r.personnel_type) s.personnel_type = normalizeSpaces(r.personnel_type);
            if (r.current_position) s.current_position = normalizeSpaces(r.current_position);
            if (r.current_level) s.current_level = normalizeSpaces(r.current_level);
            if (r.work_group) s.work_group = normalizeWorkGroupNullable(r.work_group);
            if (r.position_no) s.position_no = normalizeSpaces(r.position_no);
            if (r.position_history) s.position_history = String(r.position_history);
            if (r.bank_account) s.nobank = String(r.bank_account).trim();
            if (r.phone) s.mbphone = String(r.phone).trim();
            if (r.email) s.email = String(r.email).trim();
            if (r.employment_status) s.employment_status = normalizeSpaces(r.employment_status);
            s.nposit = normalizeSpaces(`${s.current_position}${s.current_level}`);
          }
        }

        if (activeScope.hosp1) {
          const qP = await db.query(`
            SELECT TRIM(idno) AS idno, TRIM(IFNULL(nname,'')) AS nname, TRIM(IFNULL(nposit,'')) AS nposit,
                   TRIM(IFNULL(nobank,'')) AS nobank, TRIM(IFNULL(mbphone,'')) AS mbphone, TRIM(IFNULL(email,'')) AS email,
                   TRIM(IFNULL(hosp1,'')) AS hosp1, TRIM(IFNULL(tam1,'')) AS tam1, TRIM(IFNULL(amp1,'')) AS amp1
            FROM person
            WHERE TRIM(hosp1) COLLATE utf8_general_ci = ${sqlEsc(activeScope.hosp1)} COLLATE utf8_general_ci
              ${activeScope.hname && activeScope.hname !== activeScope.hosp1 ? `OR TRIM(hosp1) COLLATE utf8_general_ci = ${sqlEsc(activeScope.hname)} COLLATE utf8_general_ci` : ''};
          `);
          for (const r of (qP.rows || [])) {
            const c = cleanCid13(r.idno);
            if (c.length !== 13) continue;
            const s = ensureStaff(c);
            if (!s.fullname && r.nname) s.fullname = normalizeSpaces(r.nname);
            if (!s.nposit && r.nposit) s.nposit = normalizeSpaces(r.nposit);
            if (!s.nobank && r.nobank) s.nobank = String(r.nobank).trim();
            if (!s.mbphone && r.mbphone) s.mbphone = String(r.mbphone).trim();
            if (!s.email && r.email) s.email = String(r.email).trim();
            if (r.hosp1) s.hosp1 = normalizeSpaces(r.hosp1);
            if (r.tam1) s.tam1 = normalizeSpaces(r.tam1);
            if (r.amp1) s.amp1 = normalizeSpaces(r.amp1);
          }
        }

        // เติมข้อมูลจาก tbmain ให้ครบสำหรับทุกคนใน staffMap
        const cidList = Array.from(staffMap.keys());
        if (cidList.length > 0) {
          const inList = cidList.map((c) => sqlEsc(c)).join(',');
          try {
            const qT = await db.query(`
              SELECT TRIM(idno) AS idno, TRIM(IFNULL(nname,'')) AS nname, TRIM(IFNULL(nobank,'')) AS nobank,
                     TRIM(IFNULL(nposit,'')) AS nposit, TRIM(IFNULL(mbphone,'')) AS mbphone, TRIM(IFNULL(email,'')) AS email
              FROM tbmain WHERE TRIM(idno) COLLATE utf8_general_ci IN (${inList});
            `);
            for (const r of (qT.rows || [])) {
              const c = cleanCid13(r.idno);
              const s = staffMap.get(c);
              if (!s) continue;
              if (!s.fullname && r.nname) s.fullname = normalizeSpaces(r.nname);
              if (r.nobank && !s.nobank) s.nobank = String(r.nobank).trim();
              if (r.nposit && !s.nposit) s.nposit = normalizeSpaces(r.nposit);
              if (r.mbphone && !s.mbphone) s.mbphone = String(r.mbphone).trim();
              if (r.email && !s.email) s.email = String(r.email).trim();
            }
          } catch (_) {}
        }

        const staff = Array.from(staffMap.values()).sort((a, b) => {
          const aDir = /ผอ/.test(a.work_group || a.nposit || '') ? 0 : 1;
          const bDir = /ผอ/.test(b.work_group || b.nposit || '') ? 0 : 1;
          if (aDir !== bDir) return aDir - bDir;
          return (a.fullname || a.cid).localeCompare(b.fullname || b.cid, 'th');
        });

        db.close();
        return new Response(JSON.stringify({
          success: true,
          is_admin: Boolean(adminStatus.isAdmin),
          scope: {
            role_label: activeScope.roleLabel,
            is_acting: activeScope.isActing,
            sml_seq: activeScope.smlSeq,
            hname: activeScope.hname,
            hosp1: activeScope.hosp1,
            tam1: activeScope.tam1,
            amp1: activeScope.amp1,
            provine1: activeScope.provine1,
            hoscode: activeScope.hoscode
          },
          hospital_profile: profile,
          staff
        }), { headers: corsHeaders });
      }

      if (action === 'director_save_staff') {
        const targetCid = cleanCid13(body.target_cid || body.cid || '');
        if (targetCid.length !== 13) {
          db.close();
          return new Response(JSON.stringify({ success: false, message: 'ไม่พบเลขประจำตัวประชาชน 13 หลักของบุคลากร' }), { headers: corsHeaders });
        }

        // Strict Hospital Scope Enforcement: ผอ./รักษาการ แก้ไขได้เฉพาะบุคลากรใน รพ.สต. ตนเองเท่านั้น!
        if (!adminStatus.isAdmin) {
          const inUnit = await isStaffInDirectorScope(db, targetCid, activeScope);
          if (!inUnit) {
            db.close();
            return new Response(JSON.stringify({
              success: false,
              code: 'FORBIDDEN',
              message: '⛔ ไม่อนุญาตให้แก้ไขข้อมูลบุคลากรนอก รพ.สต. ที่ตนเองสังกัด'
            }), { status: 403, headers: corsHeaders });
          }
        }

        const fullname = normalizeSpaces(body.fullname || '');
        const reqPersonnelType = normalizeSpaces(body.personnel_type || '');
        const reqAssumeVacantCid = String(body.assume_vacant_cid || '').trim();
        const reqDirConfirmAutoTemp = Boolean(body.confirm_auto_temp_pos);
        const currentPosition = normalizeSpaces(body.current_position || '');
        const currentLevel = normalizeSpaces(body.current_level || '');
        const nposit = normalizeSpaces(body.nposit || '') || normalizeSpaces(`${currentPosition}${currentLevel}`);
        const workGroup = normalizeWorkGroupNullable(body.work_group);
        const rawDirPosNo = normalizeSpaces(body.position_no || '');
        const positionNo = formatPositionNumber(rawDirPosNo);
        const nobank = String(body.nobank || '').replace(/[^0-9A-Za-z-]/g, '').trim();
        const mbphone = String(body.mbphone || '').replace(/[^0-9]/g, '').trim();
        const email = String(body.email || '').trim();
        const employmentStatus = normalizeSpaces(body.employment_status || '') || 'ปฏิบัติงานปกติ';

        if (!fullname) {
          db.close();
          return new Response(JSON.stringify({ success: false, message: 'กรุณาระบุคำนำหน้า ชื่อ-สกุล บุคลากร' }), { headers: corsHeaders });
        }

        // กฎตรวจสอบบังคับก่อนบันทึกใน Director Portal (#073 / #076): บล็อกตำแหน่ง ผอ.รพ.สต. นอกเกณฑ์ 4 สายงาน, ตำแหน่งผิดกลุ่มงาน S/M/L และควบคุมตำแหน่งนอกกรอบ/ลูกจ้างประจำ
        const dirSmlSize = String(body.sml_size || activeScope?.sml_size || '').trim().toUpperCase();
        const dirPosWgCheck = validatePersonWorkgroupAndPosition2570({
          position: currentPosition,
          work_group: workGroup,
          sml_size: dirSmlSize,
          personnel_type: reqPersonnelType || 'ข้าราชการ',
          position_no: positionNo || '',
          is_vacant: false
        });
        if (!dirPosWgCheck.ok) {
          db.close();
          return new Response(JSON.stringify({
            success: false,
            code: dirPosWgCheck.code || 'STANDARD_VALIDATION_FAILED',
            message: dirPosWgCheck.message
          }), { status: 400, headers: corsHeaders });
        }
        const dirIsSeparated = new Set(['เสียชีวิต', 'ย้ายไปต่างจังหวัด', 'เกษียณอายุ', 'ย้ายไปหน่วยงานอื่น', 'ย้ายออก', 'ลาออก', 'เกษียณอายุราชการ']).has(employmentStatus);
        if (!dirIsSeparated && dirPosWgCheck.is_out_of_framework && (dirSmlSize === 'M' || dirSmlSize === 'L') && Number(activeScope?.sml_seq || 0) > 0) {
          const dirQuotaCheck = await checkOutOfFrameworkQuotaInDb(db, {
            smlSeq: Number(activeScope.sml_seq),
            smlSize: dirSmlSize,
            targetCid: targetCid,
            workGroup: workGroup
          });
          if (!dirQuotaCheck.ok) {
            db.close();
            return new Response(JSON.stringify({
              success: false,
              code: dirQuotaCheck.code || 'OUT_OF_FRAMEWORK_QUOTA_FULL',
              message: dirQuotaCheck.message
            }), { status: 400, headers: corsHeaders });
          }
        }

        let dirTypeChangeVacNote = '';
        let dirTempSyncPayload = null;
        let dirRemoveTempCid = '';
        try { await ensureManpowerFrameworkTable(db); } catch (_) {}
        await db.query('START TRANSACTION;');
        try {
          // 1. อัปเดต tbmain
          await db.query(`
            UPDATE tbmain SET
              nname = ${sqlEsc(fullname)},
              nobank = CASE WHEN ${sqlEsc(nobank)} <> '' THEN ${sqlEsc(nobank)} ELSE nobank END,
              nposit = CASE WHEN ${sqlEsc(nposit)} <> '' THEN ${sqlEsc(nposit)} ELSE nposit END,
              mbphone = CASE WHEN ${sqlEsc(mbphone)} <> '' THEN ${sqlEsc(mbphone)} ELSE mbphone END,
              email = CASE WHEN ${sqlEsc(email)} <> '' THEN ${sqlEsc(email)} ELSE email END
            WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(targetCid)} COLLATE utf8_general_ci;
          `);

          // 2. อัปเดต person (หรือเพิ่มหากยังไม่มี โดยผูกกับ รพ.สต. ของ ผอ.)
          const qPEx = await db.query(`SELECT COUNT(*) AS cnt FROM person WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(targetCid)} COLLATE utf8_general_ci;`);
          if (Number(qPEx.rows?.[0]?.cnt || 0) > 0) {
            await db.query(`
              UPDATE person SET
                nname = ${sqlEsc(fullname)},
                nobank = CASE WHEN ${sqlEsc(nobank)} <> '' THEN ${sqlEsc(nobank)} ELSE nobank END,
                nposit = CASE WHEN ${sqlEsc(nposit)} <> '' THEN ${sqlEsc(nposit)} ELSE nposit END,
                mbphone = CASE WHEN ${sqlEsc(mbphone)} <> '' THEN ${sqlEsc(mbphone)} ELSE mbphone END,
                email = CASE WHEN ${sqlEsc(email)} <> '' THEN ${sqlEsc(email)} ELSE email END
              WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(targetCid)} COLLATE utf8_general_ci;
            `);
          } else {
            await db.query(`
              INSERT INTO person (idno, nname, nobank, nposit, hosp1, tam1, amp1, provine1, hoscode, mbphone, email)
              VALUES (${sqlEsc(targetCid)}, ${sqlEsc(fullname)}, ${sqlEsc(nobank)}, ${sqlEsc(nposit)},
                ${sqlEsc(activeScope.hosp1 || activeScope.hname)}, ${sqlEsc(activeScope.tam1 || '')},
                ${sqlEsc(activeScope.amp1 || '')}, ${sqlEsc(activeScope.provine1 || 'จ.ศรีสะเกษ')},
                ${sqlEsc(activeScope.hoscode || '')}, ${sqlEsc(mbphone)}, ${sqlEsc(email)});
            `);
          }

          // 3. อัปเดต personnel_data70 (บังคับกฎเปลี่ยนประเภทบุคลากร 1/2 -> 3/4: ล้างเลขตำแหน่งเป็น NULL และคงเลขเดิมเป็นอัตราว่างใน รพ.สต. เดิม)
          const qDEx = await db.query(`SELECT * FROM personnel_data70 WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(targetCid)} COLLATE utf8_general_ci LIMIT 1;`);
          if (qDEx.rows && qDEx.rows.length > 0) {
            const dRow = qDEx.rows[0];
            const prevDirPtype = normalizePersonnelType(dRow.personnel_type, dRow.current_position);
            const nextDirPtype = reqPersonnelType
              ? normalizePersonnelType(reqPersonnelType, currentPosition || dRow.current_position)
              : prevDirPtype;
            const targetIsTemp = isTempMaintenanceType(nextDirPtype);
            const prevWasCivilOrPerm = !isTempMaintenanceType(prevDirPtype);
            const isSwitchingDirTempToCivil = !prevWasCivilOrPerm && nextDirPtype === 'ข้าราชการ';
            const oldDirPosNo = formatPositionNumber(dRow.position_no || '');
            const hasValidOldCivilPos = !isEmptyPositionNoValue(oldDirPosNo) && isStandardCivilOrPermanentPositionNo(oldDirPosNo);
            const isSwitchingDirCivilToTemp = prevWasCivilOrPerm && targetIsTemp;
            const hasMismatchedDirCivilPos = targetIsTemp && hasValidOldCivilPos && (!positionNo || isEmptyPositionNoValue(positionNo) || normalizePositionNoKey(positionNo) === normalizePositionNoKey(oldDirPosNo));

            const extraSetClauses = [];
            if (reqPersonnelType) {
              extraSetClauses.push(`personnel_type = ${sqlEsc(nextDirPtype)}`);
              if (targetIsTemp) {
                extraSetClauses.push(
                  `contract_type = ${sqlEsc(normalizeContractType(dRow.contract_type, nextDirPtype))}`,
                  `wage_pay_type = ${sqlEsc(normalizeWagePayType(dRow.wage_pay_type, nextDirPtype))}`
                );
              } else {
                // เปลี่ยนจาก พ.ก.ส./ลูกจ้างชั่วคราว เป็น ข้าราชการ/ลูกจ้างประจำ: ล้างข้อมูลสัญญาจ้างเดิมและปลดล็อกค่าเริ่มต้นฟิลด์ข้าราชการ
                extraSetClauses.push(
                  `contract_type = ''`,
                  `wage_pay_type = ''`,
                  `contract_start_date = ''`,
                  `contract_end_date = ''`,
                  `allowance = COALESCE(allowance, 0)`,
                  `position_allowance = COALESCE(position_allowance, 0)`,
                  `psr_allowance = COALESCE(psr_allowance, 0)`,
                  `house_rent = COALESCE(house_rent, 0)`,
                  `child_tuition = COALESCE(child_tuition, 0)`,
                  `gpf_member = COALESCE(gpf_member, 'ไม่เป็น')`,
                  `gpf_amount = COALESCE(gpf_amount, 0)`
                );
                dirRemoveTempCid = targetCid;
              }
            }

            let posNoUpdateClause = '';
            let dirAssumedVacRow = null;
            if (targetIsTemp) {
              // ล้างฟิลด์ต้องห้ามตามกฎข้อ 8 เสมอเมื่อเป็นประเภท 3 หรือ 4
              const nullifyChg = [];
              for (let i = 1; i <= 14; i++) {
                nullifyChg.push(`change_date_${i} = NULL`, `change_pos_${i} = NULL`, `change_level_${i} = NULL`);
              }
              extraSetClauses.push(
                'allowance = NULL', 'position_allowance = NULL', 'psr_allowance = NULL',
                'house_rent = NULL', 'child_tuition = NULL', 'gpf_member = NULL', 'gpf_amount = NULL',
                'first_level = NULL', 'transfer_type = NULL',
                'child1_school_type = NULL', 'child1_grade = NULL', 'child1_tuition = NULL',
                'child2_school_type = NULL', 'child2_grade = NULL', 'child2_tuition = NULL',
                'child3_school_type = NULL', 'child3_grade = NULL', 'child3_tuition = NULL',
                ...nullifyChg,
                'total_income = COALESCE(salary, 0) + COALESCE(pts_allowance, 0) + COALESCE(ch11_allowance, 0)'
              );
              if (isSwitchingDirCivilToTemp || hasMismatchedDirCivilPos) {
                posNoUpdateClause = 'position_no = NULL';
                if (hasValidOldCivilPos) {
                  const updatedHist = appendPositionHistoryText(
                    dRow.position_history,
                    `[${getTodayBeIsoStr()}] ล้างเลขตำแหน่งเดิม (${oldDirPosNo}) อัตโนมัติจากการเปลี่ยนประเภทบุคลากรเป็น ${nextDirPtype} (แยกเก็บเป็นอัตราว่างใน รพ.สต. เดิม)`
                  );
                  extraSetClauses.push(`position_history = ${sqlEsc(updatedHist)}`);
                }
              } else {
                posNoUpdateClause = adminStatus.isAdmin
                  ? `position_no = ${sqlEscNullable(positionNo && !isEmptyPositionNoValue(positionNo) ? positionNo : null)}`
                  : 'position_no = NULL';
              }
            } else if (isSwitchingDirTempToCivil) {
              // เปลี่ยนจากประเภท 3/4 -> 1 (ข้าราชการ): ตรวจหาและสวม "อัตราว่าง" เฉพาะใน รพ.สต. เดียวกันและตำแหน่งเดียวกันเท่านั้น
              const dirSmlSeq = Number(dRow.sml_seq || activeScope.smlSeq || 0) || 0;
              const dirHname = normalizeSpaces(dRow.hname || activeScope.hname || '');
              const targetCivilPos = currentPosition || dRow.current_position || '';
              const targetRule = getPositionPrefixRule(targetCivilPos, 'ข้าราชการ');

              if (reqAssumeVacantCid) {
                const qVac = await db.query(`SELECT * FROM personnel_data70 WHERE cid = ${sqlEsc(reqAssumeVacantCid)} LIMIT 1;`);
                const vr = qVac.rows && qVac.rows.length > 0 ? qVac.rows[0] : null;
                if (vr && (isVacantPersonnelRow(vr) || isSeparatedStatusValue(vr.employment_status))) {
                  const sameHosp = (dirSmlSeq > 0 && Number(vr.sml_seq || 0) === dirSmlSeq)
                    || (dirHname && normalizeSpaces(vr.hname || '') === dirHname);
                  const vp = extractPositionNoParts(vr.position_no);
                  const vrRule = getPositionPrefixRule(vr.current_position, vr.personnel_type);
                  const samePos = Boolean(targetRule && ((vp.digits9 && vp.digits9 === targetRule.digits9) || (vrRule && vrRule.digits9 === targetRule.digits9)));
                  if (sameHosp && samePos) {
                    dirAssumedVacRow = vr;
                  }
                }
              }
              if (!dirAssumedVacRow && targetRule && (isEmptyPositionNoValue(positionNo) || reqAssumeVacantCid)) {
                const sameVacants = await findVacantPositionsInHospital(db, dirSmlSeq, dirHname, targetCivilPos, 'ข้าราชการ');
                if (sameVacants.length > 0) {
                  dirAssumedVacRow = sameVacants[0];
                }
              }

              if (dirAssumedVacRow) {
                const stdVacPosNo = formatPositionNumber(dirAssumedVacRow.position_no || '');
                await db.query(`DELETE FROM personnel_data70 WHERE cid = ${sqlEsc(dirAssumedVacRow.cid)};`);
                posNoUpdateClause = `position_no = ${sqlEsc(stdVacPosNo)}`;
                const assumedHist = appendPositionHistoryText(
                  dirAssumedVacRow.position_history || dRow.position_history,
                  `[${getTodayBeIsoStr()}] บรรจุข้าราชการ (จาก พ.ก.ส./ลูกจ้าง) สวมเลขว่างเดิม (${stdVacPosNo})`
                );
                extraSetClauses.push(`position_history = ${sqlEsc(assumedHist)}`);
                if (!workGroup && dirAssumedVacRow.work_group) {
                  extraSetClauses.push(`work_group = ${sqlEsc(normalizeSpaces(dirAssumedVacRow.work_group))}`);
                }
                dirTypeChangeVacNote = ` (บรรจุข้าราชการ: สวมเลขว่างเดิม ${stdVacPosNo} ใน รพ.สต. เดียวกันและลบแถวอัตราว่างเดิมแล้ว)`;
                // ซิงก์ผูกช่องว่างใน manpower_framework ของ รพ.สต. นี้ด้วย
                try {
                  const compactKey = stdVacPosNo.replace(/[\s-]+/g, '').toLowerCase();
                  await db.query(`
                    UPDATE manpower_framework
                    SET assigned_cid = ${sqlEsc(targetCid)},
                        remark = CASE WHEN TRIM(IFNULL(remark, '')) LIKE 'ว่าง%' THEN '' ELSE remark END
                    WHERE sml_seq = ${dirSmlSeq}
                      AND TRIM(IFNULL(assigned_cid, '')) = ''
                      AND (
                        LOWER(REPLACE(REPLACE(TRIM(IFNULL(new_position_no, '')), '-', ''), ' ', '')) = ${sqlEsc(compactKey)}
                        OR LOWER(REPLACE(REPLACE(TRIM(IFNULL(old_position_no, '')), '-', ''), ' ', '')) = ${sqlEsc(compactKey)}
                      )
                    LIMIT 1;
                  `);
                } catch (_) {}
              } else if (isEmptyPositionNoValue(positionNo)) {
                posNoUpdateClause = `position_no = 'รอเลขตำแหน่ง'`;
                const waitHist = appendPositionHistoryText(
                  dRow.position_history,
                  `[${getTodayBeIsoStr()}] บรรจุข้าราชการ (จาก พ.ก.ส./ลูกจ้าง) — ไม่พบอัตราว่างใน รพ.สต. (รอเลขตำแหน่ง)`
                );
                extraSetClauses.push(`position_history = ${sqlEsc(waitHist)}`);
                dirTypeChangeVacNote = ' (บรรจุข้าราชการ: ไม่พบอัตราว่างในตำแหน่งนี้ของ รพ.สต. — บันทึกสถานะรอเลขตำแหน่งต่อท้ายกลุ่มงาน)';
              } else {
                posNoUpdateClause = `position_no = ${sqlEsc(positionNo)}`;
              }
            } else {
              // ตรวจจับข้าราชการถ่ายโอนมาใหม่ที่มีเลขตำแหน่งเดิมจาก สธ. (เช่น 75230 หรือไม่มี (ถ)) ใน Director Portal
              if (nextDirPtype === 'ข้าราชการ' && isLegacyMophPositionNo(positionNo)) {
                const dirMophRule = getPositionPrefixRule(currentPosition || dRow.current_position, 'ข้าราชการ');
                if (dirMophRule) {
                  const genDirMoph = await computeNextPositionNoForRule(db, dirMophRule);
                  if (genDirMoph.nextPositionNo) {
                    posNoUpdateClause = `position_no = ${sqlEsc(genDirMoph.nextPositionNo)}`;
                    const mophHist = appendPositionHistoryText(dRow.position_history, buildLegacyMophHistoryEntry(getTodayBeIsoStr(), rawDirPosNo));
                    extraSetClauses.push(`position_history = ${sqlEsc(mophHist)}`);
                    dirTypeChangeVacNote = ` (ถ่ายโอนมาใหม่ เลขเดิม สธ. ${rawDirPosNo} → ออกเลขชั่วคราว ${genDirMoph.nextPositionNo} อัตโนมัติ รอแอดมินตรวจสอบ/แก้ไข)`;
                  } else {
                    posNoUpdateClause = `position_no = ${sqlEsc(positionNo)}`;
                  }
                } else {
                  posNoUpdateClause = `position_no = ${sqlEsc(positionNo)}`;
                }
              } else {
                posNoUpdateClause = `position_no = CASE WHEN ${sqlEsc(positionNo)} <> '' THEN ${sqlEsc(positionNo)} ELSE position_no END`;
                // หาก Admin แก้ไขเลขชั่วคราวเป็นเลขคำสั่งจริง หรือกดยืนยันความถูกต้อง -> ปลดป้ายรอแอดมินแก้ไข
                const prevDirAutoSt = parseAutoTempPosStatus(dRow.position_history);
                if (adminStatus.isAdmin && prevDirAutoSt.isPendingAdminReview && !isEmptyPositionNoValue(positionNo) && !isLegacyMophPositionNo(positionNo)) {
                  const dirPosChanged = normalizePositionNoKey(positionNo) !== normalizePositionNoKey(dRow.position_no || '');
                  if (dirPosChanged || reqDirConfirmAutoTemp) {
                    const confHist = appendPositionHistoryText(dRow.position_history, buildAdminConfirmedPosHistoryEntry(getTodayBeIsoStr(), positionNo));
                    extraSetClauses.push(`position_history = ${sqlEsc(confHist)}`);
                    dirTypeChangeVacNote = ` (แอดมินยืนยันเลขตำแหน่ง ${positionNo} แล้ว — ปลดสถานะรอตรวจสอบ)`;
                  }
                }
              }
            }

            await db.query(`
              UPDATE personnel_data70 SET
                fullname = ${sqlEsc(fullname)},
                bank_account = CASE WHEN ${sqlEsc(nobank)} <> '' THEN ${sqlEsc(nobank)} ELSE bank_account END,
                current_position = CASE WHEN ${sqlEsc(currentPosition)} <> '' THEN ${sqlEsc(currentPosition)} ELSE current_position END,
                current_level = CASE WHEN ${sqlEsc(currentLevel)} <> '' THEN ${sqlEsc(currentLevel)} ELSE current_level END,
                work_group = CASE WHEN ${sqlEsc(workGroup)} <> '' THEN ${sqlEsc(workGroup)} ELSE work_group END,
                ${posNoUpdateClause},
                ${extraSetClauses.length > 0 ? extraSetClauses.join(', ') + ',' : ''}
                phone = CASE WHEN ${sqlEsc(mbphone)} <> '' THEN ${sqlEsc(mbphone)} ELSE phone END,
                email = CASE WHEN ${sqlEsc(email)} <> '' THEN ${sqlEsc(email)} ELSE email END,
                employment_status = ${sqlEsc(employmentStatus)}
              WHERE TRIM(cid) COLLATE utf8_general_ci = ${sqlEsc(targetCid)} COLLATE utf8_general_ci;
            `);

            if ((isSwitchingDirCivilToTemp || hasMismatchedDirCivilPos) && hasValidOldCivilPos) {
              const oldHolderName = normalizeSpaces(dRow.fullname || fullname || targetCid);
              const vacRes = await preserveVacantRowForPositionNo(db, {
                prevRow: dRow,
                oldPositionNo: oldDirPosNo,
                reasonText: `ว่างจากการเปลี่ยนประเภทบุคลากรของ ${oldHolderName}`,
                defaultBeToday: getTodayBeIsoStr(),
                excludeCid: targetCid
              });
              if (vacRes.created) {
                dirTypeChangeVacNote = ` (ล้างเลขตำแหน่งเดิม ${vacRes.positionNo} เป็น NULL และสร้างแถว "อัตราว่าง" ใน ${vacRes.hname} เรียบร้อยแล้ว)`;
              }
                try {
                  await db.query(`
                    UPDATE manpower_framework
                    SET assigned_cid = '',
                        remark = ${sqlEsc(`ว่างจากการเปลี่ยนประเภทบุคลากรของ ${oldHolderName}`.slice(0, 255))}
                    WHERE TRIM(assigned_cid) COLLATE utf8_general_ci = ${sqlEsc(targetCid)} COLLATE utf8_general_ci;
                  `);
                } catch (_) {}
              }
            // ขาออก/ขาเข้า ลูกจ้างประจำใน Director Portal (#077)
            const dirIsPermOrOutNow = !targetIsTemp && isOutOfFrameworkOrPermanentPosition2570(currentPosition || dRow.current_position || '', nextDirPtype, positionNo || '');
            const dirPrevWasPermOrOut = isOutOfFrameworkOrPermanentPosition2570(dRow.current_position || '', dRow.personnel_type || '', dRow.position_no || '');
            if ((dirIsSeparated || (!dirIsPermOrOutNow && dirPrevWasPermOrOut)) && dirPrevWasPermOrOut) {
              const dirRest = await restoreParkedCivilPositionForPermanentEmployee(db, {
                permCid: targetCid,
                prevSmlSeq: Number(dRow.sml_seq || activeScope?.sml_seq || 0),
                prevHname: dRow.hname || activeScope?.hname || '',
                prevSmlSize: dirSmlSize,
                permFullname: fullname || dRow.fullname || targetCid,
                departureReason: dirIsSeparated ? employmentStatus : 'เปลี่ยนประเภทบุคลากร',
                defaultBeToday: getTodayBeIsoStr(),
                clearFrameworkIfUnparked: true
              });
              if (dirRest.summaryText) {
                dirTypeChangeVacNote = `${dirTypeChangeVacNote} (♻️ ${dirRest.summaryText})`;
              }
            } else if (!dirIsSeparated && dirIsPermOrOutNow && (dirSmlSize === 'M' || dirSmlSize === 'L') && Number(dRow.sml_seq || activeScope?.sml_seq || 0) > 0) {
              const dirInRes = await syncPermanentEmployeeInboundSlotReplacement(db, {
                smlSeq: Number(dRow.sml_seq || activeScope?.sml_seq || 0),
                hname: dRow.hname || activeScope?.hname || '',
                smlSize: dirSmlSize,
                permCid: targetCid,
                permFullname: fullname,
                permPosition: currentPosition || dRow.current_position || 'ลูกจ้างประจำ',
                permLevel: currentLevel || dRow.current_level || 'ลูกจ้างประจำ',
                permPosNo: positionNo || dRow.position_no || '',
                workGroup: workGroup || dRow.work_group || '',
                defaultBeToday: getTodayBeIsoStr()
              });
              if (dirInRes.parked && dirInRes.parked.parked) {
                dirTypeChangeVacNote = `${dirTypeChangeVacNote} (📦 ${dirInRes.parked.reasonText})`;
              }
            }
            if (targetIsTemp) {
              dirTempSyncPayload = {
                cid: targetCid,
                sml_seq: Number(dRow.sml_seq || activeScope.smlSeq || 0),
                hname: dRow.hname || activeScope.hname || '',
                sml_size: dRow.sml_size || '',
                personnel_type: nextDirPtype,
                contract_type: normalizeContractType(dRow.contract_type, nextDirPtype),
                wage_pay_type: normalizeWagePayType(dRow.wage_pay_type, nextDirPtype),
                contract_start_date: dRow.contract_start_date || '',
                contract_end_date: dRow.contract_end_date || '',
                fullname,
                birth_date: dRow.birth_date || '',
                phone: mbphone || dRow.phone || '',
                email: email || dRow.email || '',
                bank_account: nobank || dRow.bank_account || '',
                current_position: currentPosition || dRow.current_position || '',
                current_level: currentLevel || dRow.current_level || '',
                work_group: workGroup || dRow.work_group || '',
                position_no: null,
                edu_degree: dRow.edu_degree || '',
                edu_major: dRow.edu_major || '',
                salary: Number(dRow.salary || 0),
                allowance: null,
                ch11_allowance: Number(dRow.ch11_allowance || 0),
                total_income: Number(dRow.salary || 0) + Number(dRow.ch11_allowance || 0),
                employment_status: employmentStatus === 'ปฏิบัติงานปกติ' ? '' : employmentStatus
              };
            }
          }

          // 4. ซิงก์เลขบัญชีลง tbdetail + namelist + personslip
          if (nobank) {
            try {
              await db.query(`UPDATE tbdetail SET nobank = ${sqlEsc(nobank)} WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(targetCid)} COLLATE utf8_general_ci;`);
            } catch (_) {}
          }
          try {
            await db.query(`
              UPDATE namelist SET
                namefull = ${sqlEsc(fullname)},
                accno = CASE WHEN ${sqlEsc(nobank)} <> '' THEN ${sqlEsc(nobank)} ELSE accno END
              WHERE TRIM(cid13) COLLATE utf8_general_ci = ${sqlEsc(targetCid)} COLLATE utf8_general_ci;
            `);
          } catch (_) {}
          try {
            await db.query(`
              UPDATE personslip SET
                nname = ${sqlEsc(fullname)},
                nobank = CASE WHEN ${sqlEsc(nobank)} <> '' THEN ${sqlEsc(nobank)} ELSE nobank END
              WHERE TRIM(idno) COLLATE utf8_general_ci = ${sqlEsc(targetCid)} COLLATE utf8_general_ci;
            `);
          } catch (_) {}

          await db.query('COMMIT;');
        } catch (txErr) {
          try { await db.query('ROLLBACK;'); } catch (_) {}
          console.error('[director_save_staff] Transaction failed:', txErr);
          db.close();
          return new Response(JSON.stringify({
            success: false,
            message: 'เกิดข้อผิดพลาดระหว่างบันทึกข้อมูลบุคลากร ระบบได้ยกเลิกการเปลี่ยนแปลงทั้งหมด (Rollback) แล้ว'
          }), { status: 500, headers: corsHeaders });
        }

        if (dirTempSyncPayload) {
          try { await syncTempMaintenanceTable(db, dirTempSyncPayload); } catch (_) {}
        } else if (dirRemoveTempCid) {
          try { await syncTempMaintenanceTable(db, { cid: dirRemoveTempCid, personnel_type: 'ข้าราชการ' }); } catch (_) {}
        }

        const actorName = await resolvePersonNameByCid(db, actorCid, actorCid);
        await writeAuditLog(db, {
          actorCid,
          actorName,
          actorRole: adminStatus.isAdmin ? (adminStatus.role || 'admin') : (activeScope.isActing ? 'acting_director' : 'director'),
          actionType: 'DIRECTOR_UPDATE_STAFF',
          targetCid,
          targetName: fullname,
          changedFields: `[${activeScope.roleLabel} | ${activeScope.hname || activeScope.hosp1}] ชื่อ=${fullname}, ประเภท=${reqPersonnelType || '-'}, ตำแหน่ง=${nposit}, บัญชี=${nobank || '-'}, โทร=${mbphone || '-'}, อีเมล=${email || '-'}, สถานะ=${employmentStatus}${dirTypeChangeVacNote}`,
          ipAddress: clientIp
        });

        db.close();
        return new Response(JSON.stringify({
          success: true,
          message: `✅ บันทึกและซิงก์ข้อมูลบุคลากร "${fullname}" เรียบร้อยแล้ว${dirTypeChangeVacNote}`
        }), { headers: corsHeaders });
      }

      if (action === 'director_save_hospital_profile') {
        const smlSeq = activeScope.smlSeq;
        if (!(smlSeq >= 1 && smlSeq <= 999)) {
          db.close();
          return new Response(JSON.stringify({ success: false, message: 'ไม่พบรหัสลำดับ รพ.สต. (1–133) ของหน่วยบริการนี้' }), { headers: corsHeaders });
        }

        let hoscode = String(body.hoscode || activeScope.hoscode || '').replace(/[^0-9]/g, '').trim();
        if (hoscode.length === 4) hoscode = '0' + hoscode;
        const hospShortName = normalizeSpaces(body.hosp_short_name || activeScope.hosp1 || '');
        const tam1 = normalizeSpaces(body.tam1 || activeScope.tam1 || '');
        const amp1 = normalizeSpaces(body.amp1 || activeScope.amp1 || '');
        const provine1 = normalizeSpaces(body.provine1 || activeScope.provine1 || '') || 'จ.ศรีสะเกษ';
        const hname = normalizeSpaces(body.hname || '') || normalizeSpaces([hospShortName, tam1, amp1].filter(Boolean).join(' '));
        if (!hoscode || hoscode === '00000' || hoscode.length < 5) {
          const hcResD = resolveHoscodeFromChospital({ hoscode, hosp1: hospShortName, hname, tam1, amp1 });
          if (hcResD.matched && hcResD.hoscode) hoscode = hcResD.hoscode;
        }
        const smlSize = normalizeSpaces(body.sml_size || '').slice(0, 10);
        const addressNo = normalizeSpaces(body.address_no || '').slice(0, 255);
        const zipcode = String(body.zipcode || '').replace(/[^0-9]/g, '').slice(0, 10);
        const phone = normalizeSpaces(body.phone || '').slice(0, 80);
        const email = String(body.email || '').trim().slice(0, 150);
        const lineOrFb = normalizeSpaces(body.line_or_facebook || '').slice(0, 255);
        const directorName = normalizeSpaces(body.director_name || '').slice(0, 255);
        const directorPhone = normalizeSpaces(body.director_phone || '').slice(0, 60);
        const serviceHours = normalizeSpaces(body.service_hours || '').slice(0, 255);
        const popServed = Math.max(0, parseInt(String(body.population_served || '0'), 10) || 0);
        const villagesCount = Math.max(0, parseInt(String(body.villages_count || '0'), 10) || 0);
        const latitude = String(body.latitude || '').trim().slice(0, 40);
        const longitude = String(body.longitude || '').trim().slice(0, 40);
        const remark = String(body.remark || '').trim().slice(0, 2000);
        const syncStaffUnits = body.sync_staff_units !== false;

        if (!hospShortName) {
          db.close();
          return new Response(JSON.stringify({ success: false, message: 'กรุณาระบุชื่อ รพ.สต.' }), { headers: corsHeaders });
        }

        const actorName = await resolvePersonNameByCid(db, actorCid, actorCid);

        await db.query('START TRANSACTION;');
        try {
          await db.query(`
            INSERT INTO tb_hospital_profile (
              sml_seq, hoscode, hosp_short_name, hname, sml_size,
              address_no, tam1, amp1, provine1, zipcode,
              phone, email, line_or_facebook, director_name, director_phone,
              service_hours, population_served, villages_count, latitude, longitude, remark,
              updated_by_cid, updated_by_name
            ) VALUES (
              ${smlSeq}, ${sqlEsc(hoscode)}, ${sqlEsc(hospShortName)}, ${sqlEsc(hname)}, ${sqlEsc(smlSize)},
              ${sqlEsc(addressNo)}, ${sqlEsc(tam1)}, ${sqlEsc(amp1)}, ${sqlEsc(provine1)}, ${sqlEsc(zipcode)},
              ${sqlEsc(phone)}, ${sqlEsc(email)}, ${sqlEsc(lineOrFb)}, ${sqlEsc(directorName)}, ${sqlEsc(directorPhone)},
              ${sqlEsc(serviceHours)}, ${popServed}, ${villagesCount}, ${sqlEsc(latitude)}, ${sqlEsc(longitude)}, ${sqlEsc(remark)},
              ${sqlEsc(actorCid)}, ${sqlEsc(actorName)}
            )
            ON DUPLICATE KEY UPDATE
              hoscode = VALUES(hoscode),
              hosp_short_name = VALUES(hosp_short_name),
              hname = VALUES(hname),
              sml_size = VALUES(sml_size),
              address_no = VALUES(address_no),
              tam1 = VALUES(tam1),
              amp1 = VALUES(amp1),
              provine1 = VALUES(provine1),
              zipcode = VALUES(zipcode),
              phone = VALUES(phone),
              email = VALUES(email),
              line_or_facebook = VALUES(line_or_facebook),
              director_name = VALUES(director_name),
              director_phone = VALUES(director_phone),
              service_hours = VALUES(service_hours),
              population_served = VALUES(population_served),
              villages_count = VALUES(villages_count),
              latitude = VALUES(latitude),
              longitude = VALUES(longitude),
              remark = VALUES(remark),
              updated_by_cid = VALUES(updated_by_cid),
              updated_by_name = VALUES(updated_by_name);
          `);

          if (syncStaffUnits) {
            const pConds = [`TRIM(idno) COLLATE utf8_general_ci IN (SELECT TRIM(cid) COLLATE utf8_general_ci FROM personnel_data70 WHERE sml_seq = ${smlSeq})`];
            if (activeScope.hosp1) pConds.push(`TRIM(hosp1) COLLATE utf8_general_ci = ${sqlEsc(activeScope.hosp1)} COLLATE utf8_general_ci`);
            await db.query(`
              UPDATE person SET
                hosp1 = ${sqlEsc(hospShortName)},
                tam1 = CASE WHEN ${sqlEsc(tam1)} <> '' THEN ${sqlEsc(tam1)} ELSE tam1 END,
                amp1 = CASE WHEN ${sqlEsc(amp1)} <> '' THEN ${sqlEsc(amp1)} ELSE amp1 END,
                provine1 = CASE WHEN ${sqlEsc(provine1)} <> '' THEN ${sqlEsc(provine1)} ELSE provine1 END,
                hoscode = CASE WHEN ${sqlEsc(hoscode)} <> '' THEN ${sqlEsc(hoscode)} ELSE hoscode END
              WHERE ${pConds.join(' OR ')};
            `);
            await db.query(`UPDATE personnel_data70 SET hname = ${sqlEsc(hname)} WHERE sml_seq = ${smlSeq};`);
            await db.query(`UPDATE manpower_framework SET hname = ${sqlEsc(hname)} WHERE sml_seq = ${smlSeq};`);
          }

          await db.query('COMMIT;');
        } catch (txErr) {
          try { await db.query('ROLLBACK;'); } catch (_) {}
          console.error('[director_save_hospital_profile] Transaction failed:', txErr);
          db.close();
          return new Response(JSON.stringify({
            success: false,
            message: 'เกิดข้อผิดพลาดระหว่างบันทึกข้อมูลทั่วไป รพ.สต. ระบบได้ยกเลิกการเปลี่ยนแปลงทั้งหมด (Rollback) แล้ว'
          }), { status: 500, headers: corsHeaders });
        }

        await writeAuditLog(db, {
          actorCid,
          actorName,
          actorRole: adminStatus.isAdmin ? (adminStatus.role || 'admin') : (activeScope.isActing ? 'acting_director' : 'director'),
          actionType: 'DIRECTOR_UPDATE_HOSPITAL',
          targetCid: `SML-${smlSeq}`,
          targetName: hname,
          changedFields: `[${activeScope.roleLabel}] อัปเดตข้อมูลทั่วไป รพ.สต.: ${hname} (รหัส=${hoscode || '-'}, โทร=${phone || '-'}, ผอ.=${directorName || '-'}, ประชากร=${popServed}, หมู่บ้าน=${villagesCount}, ซิงก์บุคลากร=${syncStaffUnits ? 'ใช่' : 'ไม่'})`,
          ipAddress: clientIp
        });

        db.close();
        return new Response(JSON.stringify({
          success: true,
          message: `✅ บันทึกข้อมูลทั่วไปของ "${hname}" เรียบร้อยแล้ว` + (syncStaffUnits ? ' (ซิงก์ข้อมูลที่ตั้ง/ชื่อหน่วยบริการให้บุคลากรใน รพ.สต. แล้ว)' : '')
        }), { headers: corsHeaders });
      }
    }

    db.close();
    return new Response(JSON.stringify({ success: false, message: 'Unknown action: ' + action }), { headers: corsHeaders });
  } catch (err) {
    db.close();
    const rawErrMsg = String(err?.message || err || '');
    console.error('[api/slip] Database/Server error:', rawErrMsg);
    const isTransientDbErr = /ECONNRESET|ECONNREFUSED|ETIMEDOUT|EPIPE|timeout|socket closed|Handshake|Too many connections|Lost connection|gone away|Lock wait|Deadlock|connect/i.test(rawErrMsg);
    return new Response(JSON.stringify({
      success: false,
      retryable: isTransientDbErr,
      error_code: isTransientDbErr ? 'DB_TRANSIENT' : 'DB_ERROR',
      message: 'เกิดข้อผิดพลาดในการเชื่อมต่อระบบฐานข้อมูล กรุณาลองใหม่อีกครั้งในภายหลัง'
    }), { status: 500, headers: corsHeaders });
  }
}
