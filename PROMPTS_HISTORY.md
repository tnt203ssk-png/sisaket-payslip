# ประวัติคำสั่งและการปรับปรุงระบบ (PROMPTS_HISTORY)
**โปรเจกต์:** ระบบแจ้งเงินเดือนออนไลน์ PaySlip — กองสาธารณสุข องค์การบริหารส่วนจังหวัดศรีสะเกษ (`sisaket-payslip.pages.dev`)

---

## #001 — ปกปิดหมายเลข IP เซิร์ฟเวอร์ฐานข้อมูลหน้าเว็บ, แยกสิทธิ์แสดงผลเฉพาะ Admin/Super Admin และสร้างกฎมาตรฐานโปรเจกต์
- **วันที่และเวลา:** 2026-12-17 18:11 (UTC+7)
- **สรุปคำสั่ง / วัตถุประสงค์:**
  1. ปกปิดหมายเลข IP Address ของเซิร์ฟเวอร์ฐานข้อมูลบนหน้า Login และหน้าสมาชิกทั่วไปทุกจุด ห้ามส่งออกใน HTML Source Code หรือ JavaScript ฝั่งหน้าบ้าน
  2. แสดงแถบสถานะเทคนิคพร้อม IP เซิร์ฟเวอร์เฉพาะสิทธิ์ `admin` และ `super_admin` หลังเข้าสู่ระบบ โดยตรวจสอบสิทธิ์ Session / Signed Token ฝั่ง Server ทุกครั้ง และไม่ Render ส่วนนี้ให้ผู้ใช้ทั่วไป
  3. สร้างไฟล์กฎมาตรฐานประจำโปรเจกต์ `.antigravityrules` และไฟล์บันทึกประวัติ `PROMPTS_HISTORY.md`
  4. ตรวจสอบโค้ดทุกไฟล์ในโปรเจกต์เพื่อยืนยันว่าไม่มีจุดหลุดแสดง IP Address สู่สาธารณะ

- **ไฟล์ที่สร้าง / แก้ไข:**
  - `index.html`
    - ลบ URL ที่มี IP ออกจาก HTML comment (บรรทัดที่ 11) และลิงก์คู่มือการใช้งานบนหน้า Login (บรรทัดที่ 332)
    - เปลี่ยนข้อความเริ่มต้นของ `#dbStatusBadge` บนหน้า Login จากข้อความที่มี IP และชื่อฐานข้อมูลเป็น `🟢 เชื่อมต่อระบบฐานข้อมูลสำเร็จ`
    - ลบ IP, ชื่อฐานข้อมูล (`slip`) และคำสั่ง SQL ดิบออกจาก Modal อัปเดตเบอร์โทร/อีเมล (`#updateContactsModal`)
    - เพิ่ม Container ว่าง `#adminServerStatusBar` (ไม่มีข้อมูล IP ใน HTML Source) ใต้เมนูแอดมินใน `#view-months`
  - `app.js`
    - ลบหมายเลข IP และชื่อฐานข้อมูลออกจาก Comment และข้อความใน `loadLoginStats()` โดยแสดงเป็น `🟢 เชื่อมต่อระบบฐานข้อมูลสำเร็จ (สมาชิกทั้งหมด XXX คน)`
    - ปรับข้อความ Error ใน `handleLogin()` เป็นข้อความทั่วไปที่ไม่เปิดเผยรายละเอียดเทคนิค
    - เพิ่มฟังก์ชัน `loadAdminSystemStatus()` เรียก `/api/slip` (`action: 'admin_system_status'`) พร้อมแนบ Signed Bearer Token เพื่อ Render แถบสถานะเทคนิคใน `#adminServerStatusBar` เฉพาะเมื่อ Server ยืนยันสิทธิ์ `admin` หรือ `super_admin` แล้วเท่านั้น และสั่งล้างค่า DOM ทันทีสำหรับผู้ใช้ทั่วไป (`user`) และใน `handleLogout()`
  - `functions/api/slip.js`
    - เพิ่ม Endpoint `action === 'admin_system_status'` ตรวจสอบ Signed HMAC-SHA256 Bearer Token (`verifyBearerFromRequest`) ร่วมกับสิทธิ์จริงในฐานข้อมูล (`getAdminStatus`) — ตอบ `401/403` ทันทีหากไม่ใช่ `admin` หรือ `super_admin` และส่งข้อมูลเซิร์ฟเวอร์เฉพาะผู้ดูแลระบบที่ผ่านการยืนยันแล้ว
    - ปรับ `catch (err)` ระดับ Global ให้บันทึก Error จริงลง `console.error` ฝั่ง Server และส่งกลับข้อความกลางที่ปลอดภัย (`เกิดข้อผิดพลาดในการเชื่อมต่อระบบฐานข้อมูล กรุณาลองใหม่อีกครั้งในภายหลัง`) โดยไม่เปิดเผย IP หรือ SQL Error Message
  - `.antigravityrules` (สร้างใหม่) — บันทึกกฎมาตรฐาน 3 หมวด: Security & Privacy Rule, SQL Injection & Session Protection, และ Change Log & History Rule
  - `PROMPTS_HISTORY.md` (สร้างใหม่) — เริ่มต้นบันทึกประวัติรายการ `#001`

- **ผลการตรวจสอบ (Verification):**
  - สแกนไฟล์ฝั่งหน้าบ้านทั้งหมด (`index.html`, `app.js`, `data70.js`, `manpower_plan2570.js` รวมถึง `frmin.php` และ `forgot_password.php`) ยืนยันพบหมายเลข IP เซิร์ฟเวอร์ฐานข้อมูลเป็น **0 จุด** (`TOTAL_PUBLIC_IP_HITS=0`)
  - สแกน `functions/api/slip.js` ยืนยันว่า IP คงเหลือเฉพาะการตั้งค่าเชื่อมต่อภายในฝั่ง Server (`MySqlDriver` / `onRequest` fallback) เท่านั้น ไม่หลุดออกทาง `action=stats` หรือ Global Error Response
  - ตรวจสอบการแบ่งสิทธิ์ `action=admin_system_status` ยืนยันการตรวจ Signed Bearer Token + ตรวจสอบสิทธิ์ `admin` / `super_admin` ฝั่ง Server 100% (ปฏิเสธด้วย HTTP `401`/`403` หากไม่มีสิทธิ์)

---

## #002 — เพิ่มระบบสถิตินับการเข้าชมเว็บไซต์ (วันนี้ / เดือนนี้ / ทั้งหมด) และ Deploy การปกปิด IP ขึ้น Cloudflare Pages (`sisaket-payslip.pages.dev`)
- **วันที่และเวลา:** 2026-12-17 18:38 (UTC+7)
- **สรุปคำสั่ง / วัตถุประสงค์:**
  1. นำการแก้ไขปกปิดหมายเลข IP (`183.88.214.9`) ขึ้นสู่เว็บไซต์จริง `https://sisaket-payslip.pages.dev` พร้อมอัปเดตเวอร์ชัน Cache-Buster ของ `app.js` เพื่อไม่ให้เบราว์เซอร์แสดงแคชเดิม
  2. เพิ่มระบบนับสถิติการเข้าชมเว็บไซต์แบบถาวรบนฐานข้อมูลกลาง (แสดงยอดเข้าชม **วันนี้**, **เดือนนี้**, และ **ทั้งหมด**) โดยนับ 1 ครั้งต่อ 1 Browser Session

- **ไฟล์ที่สร้าง / แก้ไข:**
  - `functions/api/slip.js`
    - เพิ่มตาราง `tb_site_visits` (`visit_date`, `visit_count`, `updated_at`) สร้างอัตโนมัติใน `action === 'stats'` และนับยอดตามเวลาประเทศไทย (UTC+7) แบบ Atomic (`ON DUPLICATE KEY UPDATE visit_count = visit_count + 1`)
    - ส่งออกเฉพาะตัวเลขสถิติ `visit_stats: { today, month, total }` โดยไม่มีการเปิดเผย IP หรือชื่อฐานข้อมูล
  - `index.html`
    - เพิ่มแถบแสดงสถิติการเข้าชมเว็บไซต์ `#visitStatsBox` (`#visitToday`, `#visitMonth`, `#visitTotal`) ใต้แถบสถานะการเชื่อมต่อบนหน้า Login
    - อัปเดต Cache-Buster เป็น `app.js?v=20261217a`
  - `app.js`
    - อัปเดต `loadLoginStats()` ให้ส่ง `count_visit=1` เฉพาะครั้งแรกของ Session (เก็บสถานะใน `sessionStorage`) และอัปเดตตัวเลขยอดเข้าชมวันนี้/เดือนนี้/ทั้งหมดบนหน้าเว็บ
  - `PROMPTS_HISTORY.md` — บันทึกรายการ `#002`

- **ผลการตรวจสอบ (Verification):**
  - สแกนไฟล์ฝั่งหน้าบ้านทั้งหมดยืนยันพบหมายเลข IP เซิร์ฟเวอร์เป็น **0 จุด**
  - Commit & Push ขึ้น GitHub (`origin/main`) เพื่อ trigger Cloudflare Pages Deploy ไปยัง `https://sisaket-payslip.pages.dev/` และตรวจสอบผลหน้าเว็บจริงและ `/api/slip?action=stats` เรียบร้อย

---

## #003 — Backfill สถิติการใช้งานเว็บไซต์ย้อนหลังลงตาราง `tb_site_visits` จากข้อมูลจริงในฐานข้อมูล
- **วันที่และเวลา:** 2026-12-17 18:47 (UTC+7)
- **สรุปคำสั่ง / วัตถุประสงค์:**
  - นำข้อมูลประวัติการใช้งานจริงย้อนหลังทั้ง 3 แหล่งในฐานข้อมูลมาเติมย้อนหลัง (Backfill) แยกตามวันที่ลงในตาราง `tb_site_visits` เพื่อให้นับสถิติการเข้าชมต่อเนื่องตั้งแต่เริ่มใช้งาน:
    1. ประวัติการเข้าล็อกอินและเปลี่ยนรหัสผ่านสำเร็จ (`tbmain`): **754 รายการ**
    2. ประวัติการขอรหัส OTP ผ่านหน้าเว็บ (`tb_otp`): **634 รายการ**
    3. ประวัติการบันทึก/อัปเดตข้อมูลส่วนบุคคล (`personnel_data70`): **665 รายการ**

- **การดำเนินการ:**
  - รวมยอดกิจกรรมย้อนหลังทั้ง 3 แหล่งแยกตามวันที่จริง (`GROUP BY visit_date`, รวม 160 วัน ตั้งแต่ 1 พ.ย. 2565 – 17 ธ.ค. 2569) และเพิ่มเข้าตาราง `tb_site_visits` โดยยังคงยอดเข้าชมจริงของวันนี้ไว้ครบถ้วน (รวมยอดตั้งต้นย้อนหลัง 2,053 รายการ + ยอดเปิดเว็บวันนี้)
  - บันทึกประวัติการดำเนินการลง `PROMPTS_HISTORY.md` รายการ `#003`

- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบผลผ่าน API หน้าเว็บจริง `https://sisaket-payslip.pages.dev/api/slip?action=stats` ยืนยันแสดงผลยอด **วันนี้**, **เดือนนี้ (ธ.ค. 2569)**, และ **ทั้งหมด** ครบถ้วนสมบูรณ์ และนับบวกต่ออัตโนมัติในทุกการเข้าชมครั้งถัดไป


