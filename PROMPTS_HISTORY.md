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

---

## #004 — สร้างไฟล์ Excel ต้นแบบ (.xlsx) สำหรับนำเข้าข้อมูลทั้ง 2 เมนู พร้อมปุ่มดาวน์โหลดและปรับปรุงตัวอ่าน Import
- **วันที่และเวลา:** 2026-12-17 19:03 (UTC+7)
- **สรุปคำสั่ง / วัตถุประสงค์:**
  1. สร้างไฟล์ต้นแบบ `templates/Template_Import_TBMain_Person.xlsx` (2 ชีต: `ข้อมูลบุคลากร_นำเข้า` + `คู่มือการกรอกข้อมูล`) พร้อมจัดรูปแบบ Text (`@`) และเพิ่มปุ่ม `📥 โหลดไฟล์ต้นแบบ (.xlsx)` ข้างปุ่ม `นำเข้า Excel/CSV (tbmain)`
  2. สร้างไฟล์ต้นแบบ `templates/Template_Import_Manpower_133.xlsx` (2 ชีต: `กรอบอัตรากำลัง_นำเข้า` ตัวอย่างขนาด S ครบ 4 กลุ่มงาน + `รหัสอ้างอิง_133_รพ.สต.` ครบทั้ง 133 แห่ง) พร้อมจัดรูปแบบ Text (`@`) และเพิ่มปุ่ม `📥 โหลดไฟล์ต้นแบบกรอบอัตรากำลัง (.xlsx)` ข้างปุ่ม `นำเข้ากรอบอัตรากำลังจาก Excel`
  3. ปรับปรุงและตรวจสอบฟังก์ชัน Import ทั้ง 2 จุดให้รองรับไฟล์ต้นแบบทั้ง `.xlsx` และ `.csv`, ตัดช่องว่างหัวท้าย, รองรับ `hoscode` 5 หลัก, ตั้งรหัสผ่านเริ่มต้น 4 ตัวท้ายอัตโนมัติหากเว้นว่าง และตรวจสอบเลข 13 หลักไม่ครบ/ซ้ำ

- **ไฟล์ที่สร้าง / แก้ไข:**
  - `templates/Template_Import_TBMain_Person.xlsx` (สร้างใหม่) — 15 คอลัมน์มาตรฐานครบทุกฟิลด์ของ `tbmain` + `person` (รวม `hoscode` 5 หลัก), แถบหมายเหตุสีแดงแจ้งลบแถวตัวอย่าง, จัดรูปแบบ Text (`@`) ล่วงหน้า 200 แถว, พร้อมชีตคู่มือการกรอกข้อมูล
  - `templates/Template_Import_Manpower_133.xlsx` (สร้างใหม่) — 14 คอลัมน์มาตรฐานกรอบอัตรากำลัง, ตัวอย่าง รพ.สต. ขนาด S ครบ 4 กลุ่มงาน (7 อัตรา), จัดรูปแบบ Text (`@`) ล่วงหน้า 200 แถว, พร้อมชีต `รหัสอ้างอิง_133_รพ.สต.` ครบทั้ง 133 แห่ง (จับคู่รหัส 5 หลักแบบไม่ซ้ำ 129/133 แห่ง)
  - `index.html` — เพิ่มปุ่มสีเขียวอ่อนดาวน์โหลดไฟล์ต้นแบบทั้ง 2 หน้าต่าง (`#personManagerModal` และ `#manpowerFrameworkModal`) และอัปเดต Cache-Buster เป็น `data70.js?v=20261217b`
  - `data70.js` — ปรับปรุง `mapTbmainImportRow`, `handlePersonManagerImportFile`, และ `handleManpowerExcelImport` ให้สแกนหาหัวตารางอัตโนมัติ (ข้ามแถวหมายเหตุสีแดง), แมปคอลัมน์แบบไดนามิก (รองรับหัวตารางไทย/อังกฤษและรหัสสถานพยาบาล 5 หลัก `MF_HOSCODE_TO_SML_SEQ`), ตัดช่องว่างหัวท้าย, ตรวจสอบเลข 13 หลักไม่ครบ/ซ้ำ และแจ้งเตือนกรณีมีแถวตัวอย่างหลงเหลือ
  - `functions/api/slip.js` — อัปเดต `tbmain_person_import_batch` ให้รองรับการบันทึก `hoscode` ลงตาราง `person`, ตั้งค่าเริ่มต้น `passc` เป็น 4 หลักท้ายของเลข 13 หลักหากเว้นว่าง และตั้ง `cbank` ค่าเริ่มต้นเป็น `0311`
  - `PROMPTS_HISTORY.md` — บันทึกรายการ `#004`

- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบโครงสร้าง OpenXML ของไฟล์ `.xlsx` ทั้ง 2 ไฟล์ (มีครบ 2 ชีต, `numFmtId="49"` Text `@`, แถวตัวอย่าง + แถบเตือนสีแดง, Zero IP leaks)
  - Commit & Push ขึ้น GitHub (`origin/main`) และตรวจสอบการดาวน์โหลดไฟล์จริงทั้ง 2 ไฟล์ผ่าน HTTPS บน `https://sisaket-payslip.pages.dev/templates/` (HTTP 200)

---

## #005 — อัปเกรดไฟล์ต้นแบบ `Template_Import_TBMain_Person.xlsx` เพิ่มชีต `ข้อมูลอ้างอิง_Dropdown` จากฐานข้อมูลจริง + Dropdown List 6 คอลัมน์ + สูตร Auto-Fill แถว 6–500 และรองรับ Calculated Value
- **วันที่และเวลา:** 2026-12-17 20:19 (UTC+7)
- **สรุปคำสั่ง / วัตถุประสงค์:**
  1. เพิ่มชีตที่ 3 ชื่อ `ข้อมูลอ้างอิง_Dropdown` ใน `templates/Template_Import_TBMain_Person.xlsx` โดยดึงข้อมูลจริงตั้งต้นจากฐานข้อมูล (`tbmain`, `person` และบัญชี 133 รพ.สต.) แบ่งเป็น 3 ตารางอ้างอิง:
     - ตาราง 1: รายชื่อตำแหน่งจริงที่ไม่ซ้ำ (`DISTINCT nposit` ที่ทำความสะอาดคำสะกดผิดแล้ว + ตำแหน่งมาตรฐาน รพ.สต./อบจ., 67 รายการ เรียงตามตัวอักษร)
     - ตาราง 2: รายชื่อ รพ.สต. 133 แห่ง + หน่วยงานส่วนกลาง (`กองสาธารณสุข`, `อบจ.ศรีสะเกษ`) พร้อม `hoscode` 5 หลัก (Text `@`), `ntambon`, `namphur`, `nprovince` เรียงตามรหัสหน่วยบริการ
     - ตาราง 3: รายชื่อตำบลไม่ซ้ำ (112 แห่ง), อำเภอไม่ซ้ำ (ครบ 22 อำเภอ จ.ศรีสะเกษ), และจังหวัดไม่ซ้ำ (21 จังหวัด โดย `จ.ศรีสะเกษ` อยู่ลำดับแรก)
  2. ผูก Excel Data Validation Dropdown ทั้ง 6 คอลัมน์ (`D`, `J`, `K`, `L`, `M`, `N`) ตั้งแต่แถวที่ 3–500 และใส่สูตร `IF($J6="","",IFERROR(INDEX(...,MATCH(...)),""))` ในคอลัมน์ `K–N` แถวที่ 6–500 เพื่อให้เติมตำบล/อำเภอ/จังหวัด/รหัส 5 หลักให้อัตโนมัติเมื่อเลือก รพ.สต. (ยังคงรูปแบบ Text `@` และเลือกเปลี่ยนจาก Dropdown เองได้) พร้อมเพิ่ม Dropdown บน `Template_Import_Manpower_133.xlsx` ด้วย
  3. ตรวจสอบและเสริมโค้ด Import (`data70.js` + `functions/api/slip.js`) ให้รองรับการอ่านค่าที่คำนวณจากสูตร Excel (Calculated Value) และเติมข้อมูลอ้างอิงอัตโนมัติกรณีโปรแกรมแก้ไขไม่แคชผลสูตร

- **ไฟล์ที่สร้าง / แก้ไข:**
  - `templates/Template_Import_TBMain_Person.xlsx` — อัปเกรดเป็น 3 ชีต (`ข้อมูลบุคลากร_นำเข้า`, `คู่มือการกรอกข้อมูล`, `ข้อมูลอ้างอิง_Dropdown`), 6 Named Ranges, 6 Data Validation Dropdowns (`3:500`), สูตร Auto-Fill `K6:N500`, `calcPr fullCalcOnLoad="1"`, และรูปแบบ Text (`@`)
  - `templates/Template_Import_Manpower_133.xlsx` — อัปเดตการจับคู่รหัส 5 หลักแบบตรวจสอบอำเภอตรงกัน 100% (`129/133` ไม่ซ้ำ) และเพิ่ม 7 Dropdown List (`A3:E250`, `I3:J250`)
  - `data70.js` — อัปเดต `XLSX.read(..., { cellFormula: false, cellText: true })` + `sheet_to_json(..., { raw: false })` เพื่ออ่าน Calculated Value และคงเลข 0 นำหน้า, เพิ่ม `sanitizeExcelCalculatedCell()` ป้องกันข้อความสูตรหรือ Error Token (`#N/A`, `#REF!` ฯลฯ), เพิ่ม `lookupHospitalMetaForPersonImport()` เป็น Fallback อัตโนมัติ, และอัปเดต `MF_HOSCODE_TO_SML_SEQ` / `MF_SML_SEQ_TO_HOSCODE`
  - `functions/api/slip.js` — เพิ่ม `cleanCalc()` กรองข้อความสูตร/Excel Error และเติมเลข 0 นำหน้ารหัส `hoscode` 4 หลักใน `tbmain_person_import_batch`
  - `index.html` — อัปเดต Cache-Buster เป็น `data70.js?v=20261217c`
  - `PROMPTS_HISTORY.md` — บันทึกรายการ `#005`

- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ OpenXML ทุกไฟล์ใน `.xlsx` ผ่าน Strict XML Parse, ลำดับ Tag ถูกต้องตามมาตรฐาน OOXML (`mergeCells -> dataValidations`), ความยาว `promptTitle`/`errorTitle` ≤ 24 ตัวอักษร (ปลอดภัยตามข้อจำกัด Excel 32 ตัวอักษร), สูตร `K6:N500` ครบถ้วน และไม่พบ IP Address หลุด (`IP hits = 0`)
  - Commit & Push ขึ้น GitHub (`origin/main`) และตรวจสอบไฟล์ดาวน์โหลดจริงบน `https://sisaket-payslip.pages.dev/templates/` (HTTP 200)

---

## #006 — อัปเกรดไฟล์ต้นแบบ `Template_Import_Manpower_133.xlsx` เติมรหัส 5 หลักครบ 133/133 แห่ง + ชีต `ข้อมูลอ้างอิง_Dropdown` (6 ตาราง + รายชื่อบุคลากรจริง 754 คน) + สูตร Auto-Fill แถว 10–1,800 + Conditional Formatting เตือนชื่อ/เลข 13 หลักซ้ำ
- **วันที่และเวลา:** 2026-12-17 20:32 (UTC+7)
- **สรุปคำสั่ง / วัตถุประสงค์:**
  1. เติมรหัสสถานพยาบาล 5 หลัก (`hoscode` เป็น Text `@` 5 หลัก) ให้ครบทั้ง **133/133 แห่ง** ทั้งในชีต `รหัสอ้างอิง_133_รพ.สต.`, ชีต `ข้อมูลอ้างอิง_Dropdown`, ไฟล์ `Template_Import_TBMain_Person.xlsx` และแผนที่อ้างอิงใน `data70.js` โดยเติมครบ 4 แห่งที่เคยว่างตาม HCODE มาตรฐาน สธ. (`#123=03334`, `#126=03470`, `#128=03321`, `#129=03327` หลังตรวจสอบเทียบกับฐานข้อมูลเว็บแล้ว)
  2. เพิ่มชีตที่ 3 ชื่อ `ข้อมูลอ้างอิง_Dropdown` ใน `Template_Import_Manpower_133.xlsx` ครบ 6 ตารางอ้างอิงจากฐานข้อมูลจริง (133 รพ.สต. ครบชุด, ขนาด S/M/L, กลุ่มงาน 4 กลุ่ม, ชื่อตำแหน่งกรอบใหม่ 20 ตำแหน่ง, ระดับตำแหน่ง 9 ระดับ, และรายชื่อบุคลากรจริงจาก `tbmain` + `person` จำนวน **754 คน** พร้อมเลขบัตร 13 หลัก Text `@`)
  3. ผูก Dropdown List ครบ 8 คอลัมน์ (`A`, `C`, `D`, `E`, `I`, `J`, `L`, `M`) แถวที่ 3–1,800 โดยตั้ง `showErrorMessage="0"` ในคอลัมน์ `M` (รักษาการในตำแหน่ง) เพื่อเลือกชื่อแล้วพิมพ์ต่อท้ายได้ทันที, ใส่สูตร Auto-Fill แถวที่ 10–1,800 (`B`, `C`, `D` เติมจาก `A` หรือ `C` โดยไม่เกิด Circular Reference และ `K` ดึงเลข 13 หลัก Text `@` จาก `L`), และใส่ Conditional Formatting ไฮไลต์สีแดงเตือนเฉพาะค่าซ้ำใน `K3:K1800` และ `L3:L1800` (ไม่รวมคอลัมน์ `M`)
  4. ตรวจสอบและเสริมโค้ด Import (`data70.js` + `functions/api/slip.js`) ให้รองรับการอ่าน Calculated Value จากสูตร Excel และการจับคู่ชื่อ-สกุล → เลข 13 หลักจาก `personnel_data70` + `tbmain` + `person`

- **ไฟล์ที่สร้าง / แก้ไข:**
  - `templates/Template_Import_Manpower_133.xlsx` — อัปเกรดเป็น 3 ชีต (`กรอบอัตรากำลัง_นำเข้า` 1,800 แถว, `รหัสอ้างอิง_133_รพ.สต.` ครบ 133/133 รหัส 5 หลัก, `ข้อมูลอ้างอิง_Dropdown` 6 ตาราง + บุคลากรจริง 754 คน), 8 Named Ranges, 8 Data Validation Dropdowns, สูตร Auto-Fill `B/C/D/K` แถว 10–1,800, Conditional Formatting สีแดงเตือนซ้ำ `K3:K1800` & `L3:L1800` และ `calcPr fullCalcOnLoad="1"`
  - `templates/Template_Import_TBMain_Person.xlsx` — อัปเดตตารางอ้างอิงให้มีรหัส 5 หลักครบ 133/133 แห่งตรงกัน
  - `data70.js` — อัปเดต `MF_SML_SEQ_TO_HOSCODE` ครบ 133 แห่ง, จัดลำดับ `resolveMfHospitalFromImport` ให้ตรวจ `sml_seq` → `hname` → `hoscode`, ปรับ `handleManpowerExcelImport` ให้ใช้ `XLSX.read(..., { cellFormula: false, cellText: true })` + `sheet_to_json(..., { raw: false })` และ `sanitizeExcelCalculatedCell()` เพื่อรองรับ Calculated Value 100%
  - `functions/api/slip.js` (`import_manpower_framework_batch`) — เพิ่ม `cleanMfCalc()` กรองข้อความสูตร/Excel Error และขยายแผนที่ `nameToCid` ให้ดึงจาก `personnel_data70` + `tbmain` + `person` เพื่อเป็น Fallback ครบทั้ง 754 คน
  - `index.html` — อัปเดต Cache-Buster เป็น `data70.js?v=20261217d`
  - `PROMPTS_HISTORY.md` — บันทึกรายการ `#006`

- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ OpenXML ของ `Template_Import_Manpower_133.xlsx` ผ่าน Strict XML Parse, รหัส 5 หลักครบ **133/133** (ยืนยัน `#123=03334`, `#126=03470`, `#128=03321`, `#129=03327`), ลำดับ Tag ถูกต้องตาม OOXML (`mergeCells -> conditionalFormatting -> dataValidations`), `M3:M1800` มี `showErrorMessage="0"`, ไม่พบ IP Address หลุด (`IP hits = 0`)
  - Commit & Push ขึ้น GitHub (`origin/main`) และตรวจสอบการดาวน์โหลดไฟล์จริงบน `https://sisaket-payslip.pages.dev/templates/` (HTTP 200)

---

## #007 — สร้างปุ่มและฟังก์ชัน "📤 ส่งออกข้อมูลปัจจุบันเป็นไฟล์แก้ไข (.xlsx)" (3 ชีต + Dropdown + สูตร + Conditional Formatting ถึงแถว 2,000) และอัปเกรดระบบ Import แบบ Upsert ภายใต้ Database Transaction พร้อมหน้าต่างสรุปผลก่อนบันทึก
- **วันที่และเวลา:** 2026-12-17 20:56 (UTC+7)
- **สรุปคำสั่ง / วัตถุประสงค์:**
  1. เพิ่มปุ่มสีเขียวมรกต `📤 ส่งออกข้อมูลปัจจุบันเป็นไฟล์แก้ไข (.xlsx)` พร้อมตัวเลือกขอบเขต (ทั้งหมด 133 รพ.สต. / เฉพาะ รพ.สต. ที่ดูอยู่ / เฉพาะโซนของ รพ.สต. นี้) ข้างปุ่มนำเข้าและโหลดไฟล์ต้นแบบในหน้าต่างกรอบอัตรากำลัง 133 รพ.สต. ตั้งชื่อไฟล์อัตโนมัติ `Export_Manpower_133_yyyyMMdd_HHmm.xlsx`
  2. สร้างตัวสร้างไฟล์ Native OpenXML `.xlsx` ฝั่งเบราว์เซอร์ที่สร้างโครงสร้าง 3 ชีตเหมือน `Template_Import_Manpower_133.xlsx` 100% (`กรอบอัตรากำลัง_นำเข้า` พร้อมแถบคำแนะนำสีเขียวอ่อนและข้อมูลจริงปัจจุบันจากฐานข้อมูล + เผื่อแถวใหม่ถึงแถว 2,000, `รหัสอ้างอิง_133_รพ.สต.` ครบ 133/133 รหัส 5 หลัก, `ข้อมูลอ้างอิง_Dropdown` 6 ตารางพร้อมรายชื่อบุคลากรจริงทั้งหมดจาก `tbmain`+`person`+`personnel_data70`), ผูก Dropdown List 8 คอลัมน์ (`M` ตั้ง `showErrorMessage="0"`), สูตร Auto-Fill อัปเดตเลข 13 หลักใน `K` อัตโนมัติทันทีที่เปลี่ยนชื่อใน `L` (และเติม `B`/`C`/`D` ในแถวใหม่), Text (`@`) และ Conditional Formatting สีแดงเตือนชื่อ/เลข 13 หลักซ้ำใน `K`/`L` (ไม่รวม `M`)
  3. ปรับปรุงระบบนำเข้า (`import_manpower_framework_batch`) ให้รองรับ **Dry-Run Preview** แสดงหน้าต่างสรุปผลก่อนบันทึกจริง (จำนวน รพ.สต., อัปเดตตำแหน่งเดิม, เพิ่มตำแหน่งใหม่, อัตราว่าง, มีผู้ครอง, รักษาการ) และบันทึกแบบ **Safe Upsert** (จับคู่ตาม `position_no` / `slot_order` เพื่อไม่ให้เกิดรายการตำแหน่งซ้ำซ้อน) ภายใต้ **Database Transaction (`START TRANSACTION` / `COMMIT` / `ROLLBACK`)**

- **ไฟล์ที่สร้าง / แก้ไข:**
  - `functions/api/slip.js`
    - เพิ่ม Admin Endpoint `action === 'export_manpower_editable_dataset'` (ตรวจสิทธิ์ `requireAdminAuth` ฝั่ง Server ทุกครั้ง) ดึงข้อมูลกรอบอัตรากำลังจริงในตาราง `manpower_framework` ตามตัวกรอง (`sml_seq` / `sml_seqs` / ทั้งหมด) พร้อมรายชื่อบุคลากรจริงจาก `tbmain` + `person` + `personnel_data70` (ไม่เปิดเผยรหัสผ่าน/เลขบัญชี/เบอร์โทร/IP) และรายการอ้างอิงจริงจากฐานข้อมูล
    - อัปเกรด `action === 'import_manpower_framework_batch'` รองรับ `dry_run: true` สำหรับคำนวณสรุปผลก่อนบันทึกจริง และเปลี่ยนจากการลบทั้ง รพ.สต. เป็น **Safe Upsert** ภายใต้ **`START TRANSACTION` / `COMMIT` / `ROLLBACK`** พร้อมป้องกันการครองตำแหน่งหลักซ้ำข้าม รพ.สต. และบันทึก Audit Log ครบถ้วน
  - `index.html`
    - เพิ่มตัวเลือกขอบเขต `#mfEditableExportScope` และปุ่มสีเขียวมรกต `#btnMfExportEditable` (`📤 ส่งออกข้อมูลปัจจุบันเป็นไฟล์แก้ไข (.xlsx)`) ในแถบเครื่องมือ `#manpowerFrameworkModal`
    - เพิ่มหน้าต่างสรุปผลการนำเข้าก่อนบันทึกจริง `#mfImportPreviewModal` แสดงการ์ดตัวเลข (จำนวน รพ.สต., อัปเดตตำแหน่งเดิม, เพิ่มตำแหน่งใหม่, อัตราว่าง) และรายการคำเตือน
    - อัปเดต Cache-Buster เป็น `data70.js?v=20261217e`
  - `data70.js`
    - เพิ่ม Native OpenXML `.xlsx` Builder (`buildOoxmlZipBlob`, `buildEditableManpowerStylesXml`, `buildEditableRefSheetXml`, `exportCurrentManpowerToEditableXlsx`) สร้างไฟล์ `.xlsx` 3 ชีตพร้อม Dropdown, สูตร Auto-Fill ถึงแถว 2,000, Text `@` และ Conditional Formatting ครบถ้วน
    - อัปเกรด `handleManpowerExcelImport` ให้ข้ามแถบสีเขียว `ℹ️` อัตโนมัติ เรียก Dry-Run Preview แสดง `#mfImportPreviewModal` และเพิ่ม `closeMfImportPreviewModal()` / `confirmManpowerImportCommit()`
  - `PROMPTS_HISTORY.md` — บันทึกรายการ `#007`

- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบความยาว `promptTitle` / `errorTitle` ทุกคอลัมน์ (≤ 27 ตัวอักษร ปลอดภัยตามข้อจำกัด Excel 32 ตัวอักษร), ตรวจสอบ `START TRANSACTION` / `ROLLBACK`, ตรวจสอบฟังก์ชัน `escapeHtml`, และสแกนไฟล์หน้าบ้านทุกไฟล์ไม่พบ IP Address หลุด (`IP hits = 0`)
  - Commit & Push ขึ้น GitHub (`origin/main`) และตรวจสอบการ Deploy หน้าเว็บจริง `https://sisaket-payslip.pages.dev/` (ยืนยันปุ่มส่งออกใหม่, Modal Preview, `data70.js?v=20261217e`, และ `Has IP = False`)

---

## #008 — สร้างปุ่มและศูนย์แก้ไขข้อมูลหลัก (ชื่อ รพ.สต. / ตำบล / อำเภอ / ชื่อบุคคล / เลข 13 หลัก / บัญชีเงินฝาก) พร้อมซิงก์ทุกตารางที่เชื่อมโยง เฉพาะสิทธิ์ Admin และ Super Admin
- **วันที่และเวลา:** 2026-12-21 14:06 (UTC+7)
- **สรุปคำสั่ง / วัตถุประสงค์:**
  1. สร้างปุ่มและหน้าต่างสำหรับแก้ไข **ชื่อ รพ.สต. / ตำบล / อำเภอ / ชื่อบุคคล / เลขบัตร 13 หลัก / เลขบัญชีเงินฝาก** โดยจำกัดสิทธิ์เฉพาะระดับ `admin` และ `super_admin` เท่านั้น (ตรวจสอบทั้งฝั่งหน้าบ้านและยืนยัน Signed Bearer Token + สิทธิ์จริงในฐานข้อมูลฝั่ง Server ทุกคำขอ)
  2. เชื่อมโยงการอัปเดตแบบ Cascade Sync ไปยังทุกตารางที่เกี่ยวข้องพร้อมกันภายใต้ **Database Transaction (`START TRANSACTION` / `COMMIT` / `ROLLBACK`)** และให้มีขั้นตอน **Dry-Run Preview** ตรวจสอบจำนวนแถวที่ได้รับผลกระทบทุกตารางก่อนกดยืนยันบันทึกจริง พร้อมบันทึกประวัติลง `admin_audit_log`

- **ไฟล์ที่สร้าง / แก้ไข:**
  - `functions/api/slip.js`
    - เพิ่ม 3 Admin Endpoints ใหม่ที่บังคับตรวจ `bearerAuth` (Signed Token) + `requireAdminAuth` (สิทธิ์ `admin` / `super_admin` ฝั่ง Server):
      1. `master_cascade_list` — ดึงรายชื่อบุคลากรแบบรวมจาก `tbmain` + `person` + `personnel_data70` พร้อมสถิติจำนวนแถวเชื่อมโยงของหน่วยบริการใน `person`, `personnel_data70`, `manpower_framework`
      2. `master_cascade_update_person` — แก้ไขเลขบัตร 13 หลัก (ตรวจสอบห้ามซ้ำและห้ามแก้เลข Super Admin หากไม่ใช่ Super Admin), ชื่อ-สกุล, บัญชีเงินฝาก, รพ.สต., ตำบล, อำเภอ, รหัส 5 หลัก พร้อม Dry-Run Preview และซิงก์ภายใต้ Transaction ครบทุกตารางที่เชื่อมโยง (`tbmain`, `person`, `personnel_data70`, `manpower_framework`, `tbdetail`, `admin_users`, `tb_otp`, `namelist`, `personslip`, `dataall` และตารางเงินเดือนรายเดือน `dataMMYYYY`)
      3. `master_cascade_update_hospital` — แก้ไขชื่อ รพ.สต. / ตำบล / อำเภอ / รหัส 5 หลัก ในระดับหน่วยบริการ พร้อม Dry-Run Preview และซิงก์ภายใต้ Transaction ไปยัง `person`, `personnel_data70`, `manpower_framework` และ `namelist`
  - `index.html`
    - เพิ่มปุ่ม `#btnOpenMasterCascadeMain` (`🛠️ แก้ไข รพ.สต./ตำบล/อำเภอ/บุคคล/13หลัก/บัญชี (ซิงก์ทุกตาราง)`, ซ่อนไว้เป็นค่าเริ่มต้น `display:none`) ในหน้าหลัก และเพิ่มปุ่มทางลัดในหน้าต่าง `#adminData70Modal`
    - เพิ่มหน้าต่าง `#masterCascadeEditModal` แบ่งเป็น 2 แท็บ (แท็บ 1: แก้ไขข้อมูลบุคลากร, แท็บ 2: แก้ไขชื่อ รพ.สต./ตำบล/อำเภอ ทั้งหน่วยบริการ) พร้อม Datalist ช่วยเลือก, กล่องแสดงผลกระทบ Dry-Run และปุ่มยืนยันบันทึก
    - อัปเดต Cache-Buster เป็น `app.js?v=20261221a` และ `data70.js?v=20261221a`
  - `app.js`
    - ผูกการแสดง/ซ่อน `#btnOpenMasterCascadeMain`, ลิงก์ใน `#adminMenuTop` และการปิด `#masterCascadeEditModal` เฉพาะเมื่อเป็น `admin` / `super_admin` และซ่อนทันทีเมื่อเป็นผู้ใช้งานทั่วไปหรือออกจากระบบ
  - `data70.js`
    - เพิ่มชุดฟังก์ชันควบคุม Master Cascade Edit (`openMasterCascadeEditModal`, `loadMasterCascadeData`, `previewMasterCascadePerson`, `commitMasterCascadePerson`, `previewMasterCascadeHospital`, `commitMasterCascadeHospital` ฯลฯ)
  - `PROMPTS_HISTORY.md` — บันทึกรายการ `#008`

- **ผลการตรวจสอบ (Verification):**
  - สแกนไฟล์ฝั่งหน้าบ้านทั้งหมดยืนยันไม่พบ IP Address หลุด (`IP hits = 0`)
  - Commit & Push ขึ้น GitHub (`origin/main`) และตรวจสอบหน้าเว็บจริง `https://sisaket-payslip.pages.dev/` รวมถึงทดสอบยิง API ทั้ง 3 จุดโดยไม่แนบ Token ยืนยันเซิร์ฟเวอร์ปฏิเสธด้วย **HTTP 401** ทุกจุด

---

## #009 — เพิ่มสิทธิ์ ผอ.รพ.สต. และ รักษาการ ผอ.รพ.สต. ให้แก้ไขข้อมูลบุคลากรใน รพ.สต. ตนเอง และข้อมูลทั่วไปของ รพ.สต. ที่สังกัดได้ (จำกัดขอบเขตระดับหน่วยบริการฝั่ง Server)
- **วันที่และเวลา:** 2026-12-21 15:20 (UTC+7)
- **สรุปคำสั่ง / วัตถุประสงค์:**
  1. ตรวจสอบและให้สิทธิ์อัตโนมัติแก่บุคลากรที่มีตำแหน่งเป็น **ผอ.รพ.สต.** หรือ **รักษาการ ผอ.รพ.สต.** (อ้างอิงจาก `personnel_data70`, `manpower_framework`, `person` และ `tbmain`)
  2. เปิดสิทธิ์ให้ ผอ.รพ.สต. / รักษาการ ผอ.รพ.สต. สามารถแก้ไขข้อมูลบุคลากรใน รพ.สต. แห่งนั้นได้ (ทั้งข้อมูลพื้นฐานซิงก์ทุกตาราง และประวัติรับราชการ 83 คอลัมน์ `data70`) พร้อมล็อกขอบเขตฝั่ง Server ห้ามแก้ไขบุคคลนอก รพ.สต. ตนเองและห้ามเปลี่ยนเลข 13 หลัก
  3. สร้างตาราง `tb_hospital_profile` และหน้าต่างแก้ไข **ข้อมูลทั่วไปของ รพ.สต. ที่ตนเองสังกัด** (ชื่อ รพ.สต., รหัส 5 หลัก, ขนาด, ที่อยู่/ตำบล/อำเภอ/ปณ., พิกัด GPS, ชื่อ/เบอร์โทร ผอ., เบอร์โทร/อีเมล/เพจ รพ.สต., เวลาทำการ, ประชากร/หมู่บ้าน, หมายเหตุ) พร้อมตัวเลือกซิงก์ชื่อหน่วยบริการ/ที่ตั้งลงตารางบุคลากรของ รพ.สต. นั้นภายใต้ Transaction

- **ไฟล์ที่สร้าง / แก้ไข:**
  - `functions/api/slip.js`
    - เพิ่ม `ensureHospitalProfileTable(db)` (สร้างตาราง `tb_hospital_profile`), `getDirectorScope(db, cid)` และ `isStaffInDirectorScope(db, targetCid, scope)`
    - อัปเดต `action === 'login'` ส่ง `director_scope` (`is_director`, `is_acting`, `role_label`, `sml_seq`, `hname`, `hosp1`) ให้หน้าบ้านแสดงปุ่มอัตโนมัติสำหรับ ผอ.รพ.สต. / รักษาการ ผอ.รพ.สต.
    - อัปเดต `get_data70` และ `save_data70` ให้ ผอ.รพ.สต. / รักษาการ เปิดดูและบันทึกประวัติ 83 คอลัมน์ของบุคลากรใน รพ.สต. ตนเองได้ (ตรวจ Signed Bearer Token + `isStaffInDirectorScope` + ล็อก `sml_seq` ฝั่ง Server)
    - เพิ่ม 3 Endpoints ใหม่ภายใต้ Signed Bearer Token + Server-Side Scope Lock + Transaction + Audit Log: `director_portal_load`, `director_save_staff`, `director_save_hospital_profile`
  - `index.html`, `app.js`, `data70.js`
    - เพิ่มปุ่ม `#btnOpenDirectorPortalMain` (แสดงเฉพาะ ผอ.รพ.สต. / รักษาการ ผอ.รพ.สต. และ Admin/Super Admin) และหน้าต่าง `#directorPortalModal` 2 แท็บ (แท็บ 1: บุคลากรใน รพ.สต. นี้, แท็บ 2: ข้อมูลทั่วไปของ รพ.สต.) พร้อมซ่อนทันทีสำหรับผู้ใช้ทั่วไปและเมื่อออกจากระบบ
    - อัปเดต Cache-Buster เป็น `app.js?v=20261221b` และ `data70.js?v=20261221b`
  - `PROMPTS_HISTORY.md` — บันทึกรายการ `#009`

- **ผลการตรวจสอบ (Verification):**
  - สแกนไฟล์ฝั่งหน้าบ้านทั้งหมดยืนยันไม่พบ IP Address หลุด (`IP hits = 0`)
  - Commit & Push ขึ้น GitHub (`origin/main`) และตรวจสอบหน้าเว็บจริง `https://sisaket-payslip.pages.dev/` รวมถึงทดสอบยิง `director_portal_load`, `director_save_staff`, `director_save_hospital_profile` โดยไม่แนบ Token ยืนยันเซิร์ฟเวอร์ปฏิเสธด้วย **HTTP 401** ทุกจุด

---

## #010 — สร้างไฟล์ต้นแบบนำเข้าข้อมูลประวัติรับราชการ 83 คอลัมน์ (`Template_Import_Data70.xlsx` และ `.csv`) พร้อมปุ่มดาวน์โหลดในหน้าต่างจัดการ data70
- **วันที่และเวลา:** 2026-12-21 16:48 (UTC+7)
- **สรุปคำสั่ง / วัตถุประสงค์:**
  1. สร้างไฟล์ต้นแบบ `templates/Template_Import_Data70.xlsx` (3 ชีต: `data70`, `คู่มือการกรอก_data70`, `ข้อมูลอ้างอิง_Dropdown`) ตรงตามโครงสร้าง 83 คอลัมน์ของ `DATA70_EXPORT_COLUMNS` 100% พร้อมจัดรูปแบบ Text (`@`) ป้องกันเลข 13 หลัก/เลขบัญชี/เบอร์โทร/วันที่ พ.ศ. เพี้ยน, ผูก Dropdown ครบ 17 ชุด (แถว 3–500), สูตร Auto-Fill `B` (`ลำดับsml`), `D` (`SML`), `V` (`ค่าเล่าเรียนบุตร`), `Z` (`รวมรายรับ`) ในแถว 5–500 และ Conditional Formatting สีแดงเตือนซ้ำบน `E` (13หลัก), `G` (ชื่อ-สกุล), `M` (เลขตำแหน่งปัจจุบัน)
  2. สร้างไฟล์ต้นแบบ `templates/Template_Import_Data70.csv` (UTF-8 with BOM, 83 คอลัมน์ พร้อม `="..."` ป้องกันเลข 13 หลัก/เลขบัญชี/เบอร์โทร)
  3. เพิ่มปุ่มดาวน์โหลดทั้ง `.xlsx` และ `.csv` ข้างช่องนำเข้าไฟล์ใน `#adminData70Modal` และเสริมตัวอ่าน `handleData70FileSelect` ให้รองรับ Calculated Value ข้ามแถวคำแนะนำสีแดง และเตือนหากมีแถวตัวอย่างหลงเหลือ

- **ไฟล์ที่สร้าง / แก้ไข:**
  - `templates/Template_Import_Data70.xlsx` (สร้างใหม่) — 3 ชีต, 83 คอลัมน์, 500 แถว, 16 Named Ranges, 17 Data Validations, 3 Conditional Formattings, สูตร Auto-Fill และ Text `@`
  - `templates/Template_Import_Data70.csv` (สร้างใหม่) — UTF-8 with BOM ครบ 83 คอลัมน์ พร้อมแถวตัวอย่าง 2 แถว
  - `index.html` — เพิ่มปุ่ม `📥 โหลดไฟล์ต้นแบบ data70 (.xlsx)` และ `📄 โหลดต้นแบบ (.csv)` ในส่วนนำเข้าไฟล์ของ `#adminData70Modal` และอัปเดต Cache-Buster เป็น `data70.js?v=20261221c`
  - `data70.js` — ปรับปรุง `cleanExcelTextValue` และ `handleData70FileSelect` ให้รองรับ Calculated Value จากสูตร Excel ข้ามแถวเตือน `⚠️` และแจ้งเตือนหากมีแถวตัวอย่างหลงเหลือ
  - `PROMPTS_HISTORY.md` — บันทึกรายการ `#010`

- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ OpenXML ของ `Template_Import_Data70.xlsx` ผ่าน Strict XML Parse (3 ชีต, 83 คอลัมน์, 17 DataValidations, 3 ConditionalFormattings, `IP hits = 0`) และตรวจสอบ UTF-8 BOM ของ `Template_Import_Data70.csv`
  - Commit & Push ขึ้น GitHub (`origin/main`) และตรวจสอบการดาวน์โหลดไฟล์จริงทั้ง `.xlsx` และ `.csv` บน `https://sisaket-payslip.pages.dev/templates/` (HTTP 200)

---

## #011 — เพิ่มปุ่มแสดง/ซ่อนรหัสผ่าน (Show/Hide Password) แบบ SVG Eye Icon ครบทุกช่องรหัสผ่านในระบบ
- **วันที่และเวลา:** 2026-12-22 07:20 (UTC+7)
- **สรุปคำสั่ง / วัตถุประสงค์:**
  1. เพิ่มปุ่มไอคอนรูปดวงตาเปิด/ปิด (`type="button"`) ไว้ด้านขวาภายในช่องกรอกรหัสผ่านหน้า Login (`#pswd`) พร้อมกำหนด `padding-right` เพื่อไม่ให้ตัวอักษรทับไอคอน และคงความกว้างเท่าช่อง Username ไม่ให้ Layout เดิมบิดเบี้ยว
  2. สลับ `type` ระหว่าง `password` / `text` พร้อมเปลี่ยนไอคอน SVG และ Tooltip (`แสดงรหัสผ่าน` / `ซ่อนรหัสผ่าน`)
  3. เพิ่มปุ่มแสดง/ซ่อนรหัสผ่านลักษณะเดียวกันให้ครบทุกช่องรหัสผ่านอื่นในระบบ ได้แก่ หน้าเปลี่ยนรหัสผ่านด้วย OTP (`#newPwd1`, `#newPwd2`), หน้าต่างตั้งรหัสผ่านใหม่ด้วย OTP (`#otpNewPassword`, `#otpNewPasswordConfirm`) และช่อง App Password ตั้งค่าอีเมล (`#emCfgApiSecret`) พร้อมรีเซ็ตกลับเป็นซ่อนรหัสผ่านอัตโนมัติเมื่อออกจากระบบ

- **ไฟล์ที่สร้าง / แก้ไข:**
  - `index.html` — เพิ่ม CSS `.pwd-toggle-wrap`, `.login-field-input`, `.pwd-has-toggle`, `.pwd-toggle-btn` และเพิ่มปุ่ม SVG Eye Icon (`type="button"`) ครบทั้ง 6 ช่องรหัสผ่าน (`#pswd`, `#newPwd1`, `#newPwd2`, `#otpNewPassword`, `#otpNewPasswordConfirm`, `#emCfgApiSecret`) พร้อมอัปเดต `app.js?v=20261222a`
  - `app.js` — เพิ่ม `togglePasswordVisibility()` และ `resetPasswordVisibility()` พร้อมสั่งรีเซ็ตทุกช่องรหัสผ่านกลับเป็นซ่อนใน `handleLogout()`
  - `PROMPTS_HISTORY.md` — บันทึกรายการ `#011`

- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบทุกปุ่มมี `type="button"` ครบถ้วน และไม่พบ IP Address หลุด (`IP hits = 0`)
  - Commit & Push ขึ้น GitHub (`origin/main`) และตรวจสอบการ Deploy หน้าเว็บจริงบน `https://sisaket-payslip.pages.dev/` เรียบร้อย












---

## #012 — ตั้งกฎและติดตั้งระบบตรวจสอบ/เติมรหัสสถานพยาบาล 5 หลัก (`hoscode`) อัตโนมัติจาก `chospital.sql`
- **วันที่/เวลา:** 2026-12-22 08:05 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** เมื่อมีการนำเข้าข้อมูลจาก Excel/CSV บนเว็บไซต์แล้วคอลัมน์รหัสสถานพยาบาล 5 หลัก (`hoscode`) ว่าง เป็น `00000` หรือมีไม่ครบ ให้ตรวจสอบเทียบกับไฟล์มาตรฐาน `chospital.sql` (จ.ศรีสะเกษ) และนำรหัส 5 หลักที่ตรงกันมาเติมให้อัตโนมัติ พร้อมกำหนดเป็นกฎมาตรฐานของโปรเจกต์
- **ไฟล์ที่สร้าง/แก้ไข:**
  - `.antigravityrules` (เพิ่มกฎข้อที่ 4: Hospital Code `hoscode` Auto-Lookup Rule from `chospital.sql`)
  - `functions/api/chospital_sisaket.js` (สกัดข้อมูลสถานบริการ จ.ศรีสะเกษ `provcode = '33'` ครบ 376 แห่ง + ฟังก์ชัน `resolveHoscodeFromChospital`)
  - `chospital_sisaket.js` (เวอร์ชันฝั่งหน้าเว็บสำหรับตรวจเติมในขั้นตอนอ่านไฟล์ Excel Preview — ไม่มีข้อมูลลับหรือ IP)
  - `functions/api/slip.js` (เชื่อมต่อ `resolveHoscodeFromChospital` ใน `tbmain_person_import_batch`, `tbmain_person_save`, `syncData70ToLegacyTables`, `master_cascade_update_person`, `master_cascade_update_hospital`, `director_save_hospital_profile`)
  - `data70.js` และ `index.html` (โหลด `chospital_sisaket.js?v=20261222b`, ตรวจเติม `hoscode` ใน `mapTbmainImportRow`, แสดงสรุปจำนวนที่เติมอัตโนมัติใน Preview และ Alert)
- **ผลการตรวจสอบ (Verification):**
  - ทดสอบความแม่นยำกับ รพ.สต. ทั้ง 133 แห่ง: จับคู่ตรง **133/133 แห่ง** (รหัสไม่ซ้ำกัน 133 รหัส)
  - ทดสอบกรณีใหม่ `รพ.สต.บ้านหว้าน ต.สำโรงปราสาท อ.ปรางค์กู่` → ได้รหัส `03391` ตรงตาม `chospital.sql` และทดสอบชื่อซ้ำไม่ระบุ ต./อ. (`รพ.สต.บ้านหว้าน`) → ไม่เดารหัสผิด (`NO_MATCH`)
  - ตรวจสอบ Security: ไม่พบ IP ฐานข้อมูลหรือข้อมูลลับใน `chospital_sisaket.js`, `index.html`, `data70.js` (`IP hits = 0`)


---

## #013 — ปิดบังเลขประจำตัวประชาชน (PDPA) ในรายงาน Excel / CSV ที่ส่งออกจากเว็บ + ทางเลือกเฉพาะ Super Admin
- **วันที่/เวลา:** 2026-12-22 08:22 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** ปิดบังเลขประจำตัวประชาชนในรายงาน Excel/CSV ที่ส่งออกจากเว็บ (รูปแบบ 13 หลัก เช่น `333XXXXX669XX` ปิดกลาง 5 หลักและท้าย 2 หลัก) สำหรับผู้มีสิทธิ์โหลดรายงานทุกคน และเพิ่ม Checkbox ทางเลือกให้เฉพาะ **Super Admin** สลับดาวน์โหลดแบบ "ปิดบัง" (ค่าเริ่มต้น) หรือ "ไม่ปิดบัง" ได้
- **ไฟล์ที่แก้ไข:**
  - `index.html`: เพิ่ม CSS `.excel-cid-mask-toggle` และ Checkbox `☑ 🔒 ปิดบังเลขบัตรประชาชน` ในหน้าต่างส่งออกครบทุกจุด (7 จุด: `#adminData70Modal`, `#adminRolesModal`, `#adminAuditLogModal`, `#adminBackupModal`, `#preActionBackupModal`, `#manpowerFrameworkModal`, `#personnelReportModal`) พร้อมอัปเดต `app.js?v=20261222c`, `data70.js?v=20261222c`
  - `data70.js`: เพิ่มฟังก์ชันกลาง `maskCidPdpa()`, `maskCidsInTextForExcel()`, `shouldMaskExcelCid()`, `formatCidForExcelExport()`, `syncExcelCidMaskTogglesUI()`, `onToggleExcelCidMask()`, `resetExcelCidMaskState()` และผูกกับทุกฟังก์ชันส่งออก Excel/CSV (`exportData70Excel`, `exportData70Csv`, `exportAdminRolesExcel`, `exportAuditLogsExcel`, `downloadDatabaseBackupExcel`, `exportBudgetSalaryExcel`, `exportCurrentManpowerToEditableXlsx`, `exportManpowerFrameworkExcel`, `exportData1Excel`)
  - `functions/api/slip.js`: เพิ่ม `maskCidPdpa()` และ `resolveEffectiveMaskCid()` บังคับตรวจสอบสิทธิ์ `isSuperAdmin` ฝั่ง Server ทุกครั้งใน `download_backup_excel_data`, `export_budget_salary_data`, `export_manpower_editable_dataset`, `export_manpower_framework_all` พร้อมบันทึกโหมดปิดบัง/ไม่ปิดบังลง Audit Log
  - `app.js`: รีเซ็ตสถานะกลับเป็นโหมดปิดบังอัตโนมัติใน `handleLogout()`
- **ผลการตรวจสอบ (Verification):**
  - สิทธิ์ Admin ทั่วไป: Checkbox ถูกล็อกติ๊กค้าง (`🔒 ปิดบังเลขบัตรประชาชน (PDPA)`) และฝั่ง Server บังคับปิดบังเสมอแม้แก้พารามิเตอร์ `mask_cid=false`
  - สิทธิ์ Super Admin: ค่าเริ่มต้นติ๊กปิดบัง และสามารถเอาติ๊กออกเพื่อส่งออกแบบแสดงเลข 13 หลักเต็มได้ (ซิงก์สถานะทุกหน้าต่าง)
  - ตรวจสอบ Security: `Public IP hits = 0` และ Live Deploy บน `https://sisaket-payslip.pages.dev/` ตอบ HTTP 200


---

## #014 — แก้ไขปัญหาชื่อ-สกุลซ้ำกับเลข 13 หลักปลอม/ผิด Checksum + ระบบป้องกันไม่ให้เกิดขึ้นอีก
- **วันที่/เวลา:** 2026-12-22 16:12 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** ตรวจสอบและแก้ไขสาเหตุที่หน้าเว็บแจ้งเตือน "ไม่สามารถบันทึกได้ เนื่องจากพบข้อมูลซ้ำกัน" เมื่อบุคลากรตัวจริงบันทึกข้อมูล `data70` (กรณี `นางอรอุมา จันทร์แดง` ชนเลขปลอม `9000000000001` และ `นางนวรัตน์ ขัมภะกิจ` ชนเลขผิด `3459933300125` พร้อมอีเมลตัวอย่าง `example2@gmail.com`) และวางมาตรการป้องกันถาวรทั้งหน้าบ้านและหลังบ้าน
- **การแก้ไขข้อมูลในฐานข้อมูล (Transaction):**
  - อัปเดต `personnel_data70.cid` ของ `นางอรอุมา จันทร์แดง` จาก `9000000000001` → `3331300183685` (ตรงกับ `tbmain`)
  - อัปเดต `personnel_data70.cid` ของ `นางนวรัตน์ ขัมภะกิจ` จาก `3459933300125` → `3459900033125` และลบแถวเลขผิด `3459933300125` ออกจาก `tbmain` และ `person`
  - ล้างอีเมลตัวอย่าง (`example*@gmail.com`) ทั้ง 86 รายการใน `personnel_data70`, `tbmain`, และ `person`
- **ไฟล์โค้ดที่แก้ไขเพื่อป้องกันไม่ให้เกิดซ้ำ:**
  - `functions/api/slip.js`: เพิ่ม `isValidThaiCid()` (ตรวจ Checksum Mod-11 กรมการปกครอง + บล็อกเลขปลอม/ชั่วคราว) และ `sanitizeImportEmail()` (ตัด `example*@gmail.com`) ใช้ใน `import_data70_batch`, `tbmain_person_import_batch`, `tbmain_person_save`, `save_data70` พร้อมเพิ่มระบบ **Auto-Heal** ใน `checkData70Duplicates` & `save_data70` ให้โอนแถวเลขปลอม/ผิด Checksum มาเป็นเลข 13 หลักจริงอัตโนมัติแทนการบล็อกบุคลากรตัวจริง
  - `data70.js`: เพิ่ม `isValidThaiCidClient()` และ `sanitizeImportEmailClient()` ตัดแถวเลข 13 หลักผิด Checksum/เลขปลอม/แถวตัวอย่างออกตั้งแต่ตอนเลือกไฟล์ Excel (`handleData70FileSelect` และ `handlePersonManagerImportFile`) พร้อมแสดงกล่องเตือนชัดเจน
  - `index.html`: อัปเดต `data70.js?v=20261222d`
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบฐานข้อมูลหลังแก้ไข: ไม่เหลือเลขผิด `9000000000001`, `3459933300125` และอีเมล `example*@gmail.com` เหลือ `0` รายการครบทั้ง 3 ตาราง
  - ตรวจสอบ Security: `Public IP hits = 0` และ Live Deploy ผ่าน HTTP 200


---

## #015 — กฎและระบบเติมระดับปัจจุบันเป็น "ลูกจ้างประจำ" อัตโนมัติเมื่อตำแหน่งปัจจุบันเป็น "ลูกจ้างประจำ"
- **วันที่/เวลา:** 2026-12-23 07:08 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** หากข้อมูล `ตำแหน่งปัจจุบัน` เป็น `ลูกจ้างประจำ` ให้ระบบเพิ่มและเติมข้อมูล `ระดับปัจจุบัน` เป็น `ลูกจ้างประจำ` โดยอัตโนมัติทั้งหน้าฟอร์ม, การนำเข้า Excel/CSV, ฝั่งเซิร์ฟเวอร์ และข้อมูลเดิมในฐานข้อมูล พร้อมบันทึกเป็นกฎมาตรฐานของโปรเจกต์
- **ไฟล์ที่สร้าง/แก้ไข:**
  - `.antigravityrules` (เพิ่มกฎข้อที่ 5: Permanent Employee Position-to-Level Auto-Sync Rule)
  - `data70.js`: เพิ่ม `"ลูกจ้างประจำ"` ใน `DATA70_CURRENT_LEVELS` และ `DATA70_LEVELS`, เพิ่มฟังก์ชัน `onD70CurrentPositionChange()` (top-level), และบังคับเติม `current_level = 'ลูกจ้างประจำ'` อัตโนมัติใน `fillData70Form`, `saveData70Form`, และ `handleData70FileSelect`
  - `index.html`: ผูก `onchange="onD70CurrentPositionChange()"` ที่ `#d70_current_position` และอัปเดต `data70.js?v=20261223a`
  - `functions/api/slip.js`: เพิ่ม `'ลูกจ้างประจำ'` ใน `DATA70_ALLOWED_CURRENT_LEVELS`, อัปเดต `sanitizeData70CurrentPosition()` และ `ensureData70Table()` ให้บังคับ `current_level = 'ลูกจ้างประจำ'` เสมอเมื่อ `current_position === 'ลูกจ้างประจำ'`
  - อัปเดตข้อมูลเดิมในตาราง `personnel_data70` ครบทั้ง 5 รายการที่เป็น `ลูกจ้างประจำ` ให้มี `current_level = 'ลูกจ้างประจำ'` เรียบร้อย
- **ผลการตรวจสอบ (Verification):**
  - ข้อมูลใน `personnel_data70` ของลูกจ้างประจำทั้ง 5 รายการ (รวมถึง `นายอดิศร แสนวงค์`) แสดง `current_level = 'ลูกจ้างประจำ'` ครบ 100%
  - ตรวจสอบ Security: `Public IP hits = 0` และ Live Deploy บน `https://sisaket-payslip.pages.dev/` ตอบ HTTP 200


---

## #016 — เพิ่มแถบหัวเรื่อง "ระบบข้อมูลบุคลากร รพ.สต.อบจ.ศรีสะเกษ" + ฐานข้อมูลลูกจ้างชั่วคราวเงินบำรุง 2 ประเภท (21 ตำแหน่งเรียง ก-ฮ) + ปุ่มเลือกประเภทบุคลากร 4 ประเภท
- **วันที่/เวลา:** 2026-12-23 07:36 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. เพิ่มข้อความ `ระบบข้อมูลบุคลากร รพ.สต.อบจ.ศรีสะเกษ` ต่อจากแถวระบบเงินเดือนบนแถบหน้าต่างเมนูหลัก (หน้า Login, หน้าหลักหลังล็อกอิน และหน้าเปลี่ยนรหัสผ่าน)
  2. ออกแบบและจัดทำฐานข้อมูลลูกจ้างชั่วคราวเงินบำรุง 2 ประเภท (1. พนักงานกระทรวงสาธารณสุข สัญญา 4 ปี, 2. ลูกจ้างชั่วคราวเงินบำรุง สัญญา 1 ปี/จ้างต่อเนื่อง รายวัน/รายคาบ/รายเดือน) พร้อมรายการ 21 ตำแหน่งเรียงตามตัวอักษรภาษาไทย
  3. เพิ่มเมนูบันทึกเหมือนข้าราชการ และเพิ่มปุ่มเลือกประเภทบุคลากร 4 ประเภท ใต้แถว `ชื่อ-สกุล (พร้อมคำนำหน้า - ห้ามซ้ำคนอื่น):` (`1. ข้าราชการ`, `2. ลูกจ้างประจำ`, `3. พนักงานกระทรวงสาธารณสุข(พ.ก.ส)`, `4. ลูกจ้างชั่วคราวเงินบำรุง(รายวัน/รายคาบ/รายเดือน)`)
- **ไฟล์ที่แก้ไข:**
  - `index.html`: เพิ่ม `.sub-system-banner` (`🏥 ระบบข้อมูลบุคลากร รพ.สต.อบจ.ศรีสะเกษ`) ต่อจากแบนเนอร์ระบบเงินเดือนครบทั้ง 3 หน้าหลัก, เพิ่มปุ่มเมนูหลัก `🧑‍⚕️ บันทึกข้อมูล พ.ก.ส. / ลูกจ้างชั่วคราวเงินบำรุง`, เพิ่มปุ่มเลือกประเภทบุคลากร 4 ประเภท + กล่องข้อมูลสัญญาจ้างใต้แถว `ชื่อ-สกุล` ใน `#data70Modal`, เพิ่มตัวกรองประเภทบุคลากร `#admD70FilterType` และปุ่ม `🧑‍⚕️ เพิ่ม พ.ก.ส. / ลูกจ้างชั่วคราวฯ` ใน `#adminData70Modal`, อัปเดต `data70.js?v=20261223b`
  - `data70.js`: เพิ่ม `DATA70_PERSONNEL_TYPES`, `DATA70_TEMP_POSITIONS` (ครบ 21 ตำแหน่งเรียง ก–ฮ), `DATA70_TEMP_LEVELS`, `onD70PersonnelTypeChange()`, `onD70WagePayTypeChange()`, `openTempMaintenanceStaffEntry()`, `openAdminNewTempStaffModal()`, `renderPersonnelTypeBadge()`, และเพิ่ม 5 คอลัมน์ใหม่ใน `DATA70_EXPORT_COLUMNS`
  - `functions/api/slip.js`: เพิ่มตารางเฉพาะ `temp_maintenance_personnel` + Auto-Migration เพิ่ม 5 คอลัมน์ใน `personnel_data70` (`personnel_type`, `contract_type`, `wage_pay_type`, `contract_start_date`, `contract_end_date`), ซิงก์อัตโนมัติใน `save_data70` / `import_data70_batch` / `delete_data70`, รองรับตัวกรอง `personnel_type` ใน `list_data70`, และแยกรายงานกรอบอัตรากำลัง/คำนวณเงินเดือนข้าราชการไม่ให้ปะปนกับลูกจ้างชั่วคราวเงินบำรุง
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบตาราง `temp_maintenance_personnel` ในฐานข้อมูลและคอลัมน์ใหม่ครบถ้วน
  - ตรวจสอบการเรียง 21 ตำแหน่งตามตัวอักษรภาษาไทย ก–ฮ ครบทั้ง 21 รายการ
  - ตรวจสอบ Security: `Public IP hits = 0` และ Live Deploy บน `https://sisaket-payslip.pages.dev/` ตอบ HTTP 200


---

## #017 — เพิ่มตำแหน่ง "นักสาธารณสุข" ในรายชื่อตำแหน่ง พ.ก.ส. / ลูกจ้างชั่วคราวเงินบำรุง (ครบ 22 ตำแหน่ง เรียง ก–ฮ)
- **วันที่/เวลา:** 2026-12-23 07:38 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** เพิ่มตำแหน่ง `นักสาธารณสุข` เข้าในรายชื่อตำแหน่งมาตรฐานสำหรับพนักงานกระทรวงสาธารณสุข (พ.ก.ส.) และลูกจ้างชั่วคราวเงินบำรุง (จาก 21 → 22 ตำแหน่ง เรียงตามตัวอักษรภาษาไทย ก–ฮ)
- **ไฟล์ที่แก้ไข:** `data70.js`, `functions/api/slip.js`, `index.html` (`data70.js?v=20261223c`)
- **ผลการตรวจสอบ (Verification):** `DATA70_TEMP_POSITIONS` และ `DATA70_TEMP_MAINT_POSITIONS` ตรงกันครบ 22 ตำแหน่ง เรียง ก–ฮ (`นักกายภาพบำบัด` → `นักวิชาการสาธารณสุข` → `นักสาธารณสุข` → `พนักงานช่วยการพยาบาล`), `Public IP hits = 0`


---

## #018 — สร้างไฟล์ต้นแบบนำเข้าข้อมูลลูกจ้าง/พ.ก.ส. (`Template_Import_TempStaff.xlsx` & `.csv`) + รองรับนำเข้าอัตโนมัติ
- **วันที่/เวลา:** 2026-12-23 10:25 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** สร้างไฟล์ Excel (`.xlsx`) และ CSV (`.csv`) ต้นแบบสำหรับนำเข้าข้อมูลพนักงานกระทรวงสาธารณสุข (พ.ก.ส. สัญญา 4 ปี), ลูกจ้างชั่วคราวเงินบำรุง (สัญญา 1 ปี/จ้างต่อเนื่อง รายวัน/รายคาบ/รายเดือน) และลูกจ้างประจำ พร้อมปุ่มดาวน์โหลดและตัวอ่านนำเข้าอัตโนมัติบนหน้าเว็บ
- **ไฟล์ที่สร้าง/แก้ไข:**
  - `templates/Template_Import_TempStaff.xlsx` (3 ชีต: `ลูกจ้าง_นำเข้า` 24 คอลัมน์ แถว 1–500 พร้อม Dropdown ครบ 8 ช่อง, สูตรเติมอัตโนมัติรูปแบบ `General` ไม่ติด Text `@`, Conditional Formatting เตือนเลข 13 หลัก/ชื่อซ้ำ; `คู่มือการกรอกข้อมูล`; `ข้อมูลอ้างอิง_Dropdown` ดึงรหัส 5 หลักครบ 133 แห่งตรงตาม `chospital.sql` และครบ 22 ตำแหน่งเรียง ก–ฮ + `ลูกจ้างประจำ`)
  - `templates/Template_Import_TempStaff.csv` (UTF-8 with BOM 24 คอลัมน์ พร้อม `="..."` รักษาเลข 0 นำหน้า)
  - `index.html`: เพิ่มปุ่ม `📥 โหลดต้นแบบลูกจ้าง/พ.ก.ส. (.xlsx)` และ `📄 ต้นแบบลูกจ้าง (.csv)` ในหน้าต่าง `#adminData70Modal` พร้อมอัปเดต `data70.js?v=20261223d`
  - `data70.js`: อัปเกรด `handleData70FileSelect()` ให้ตรวจจับไฟล์ต้นแบบลูกจ้าง 24 คอลัมน์อัตโนมัติ (ตรวจ Checksum Mod-11, ข้ามแถวตัวอย่าง, ตัดอีเมลตัวอย่าง, เติมรหัส 5 หลักจาก `chospital.sql` และซิงก์เข้าทั้ง `personnel_data70` และ `temp_maintenance_personnel`)
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ XML ครบทั้ง 8 ไฟล์ภายใน `Template_Import_TempStaff.xlsx` ผ่าน 100% (`76,430` bytes) และ `Template_Import_TempStaff.csv` (`3,552` bytes)
  - ตรวจสอบ Security: `Public IP hits = 0` และ Live Download บน `https://sisaket-payslip.pages.dev/templates/Template_Import_TempStaff.xlsx` ตอบ HTTP 200


---

## #019 — แก้ไขปัญหา Unexpected token '<' (HTTP 503 Timeout จาก ensureData70Table) + เพิ่ม Safe Fetch Wrapper (`safeApiFetch`)
- **วันที่/เวลา:** 2026-12-24 11:08 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** แก้ไขปัญหาหน้าเว็บเกิด Error `Unexpected token '<', "<!DOCTYPE "... is not valid JSON` ในทุกส่วนที่ดึงข้อมูล `personnel_data70` (`get_data70`, `list_data70` ฯลฯ) และสร้าง Helper Function กลางสำหรับเรียก API เพื่อตรวจสอบ `response.ok` และ `content-type: application/json` ก่อนสั่ง `.json()` ทุกครั้ง
- **สาเหตุที่ตรวจพบ:**
  1. โครงสร้างใช้ Cloudflare Pages Functions (`functions/api/slip.js`) ที่ Root ถูกต้องแล้ว (`action=stats` ตอบ HTTP 200 JSON ปกติ)
  2. แต่ `ensureData70Table(db)` ใน `functions/api/slip.js` สั่งรันคำสั่ง DDL + Full-Table `UPDATE` มากกว่า 20 คำสั่งซ้ำบน **ทุก Request** ของ `get_data70`/`list_data70` ทำให้ทะลุขีดจำกัดเวลา/ทรัพยากรของ Cloudflare Worker และตอบกลับเป็นหน้า `HTTP 503` (HTML `<!DOCTYPE html>`) แทน JSON
  3. ฝั่งหน้าเว็บ `app.js` เรียก `res.json()` โดยไม่เช็ก `content-type` ก่อน จึงแสดง Error `Unexpected token '<'`
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม In-Isolate Schema Cache (`_ensuredTablesCache`) ครอบคลุม `ensureData70Table`, `ensureTempMaintenanceTable`, `ensureAdminUsersTable`, `ensureHospitalProfileTable`, `ensureAdminAuditLogTable`, `ensureManpowerFrameworkTable` และเพิ่ม Fast-Path เช็ก `SHOW COLUMNS FROM personnel_data70 LIKE 'contract_end_date'` เพียง 1 query ใน `ensureData70Table()` ลด SQL round-trip จาก 20+ คำสั่งเหลือ 0–1 คำสั่ง
  - `app.js`: เพิ่ม Helper กลาง `safeApiFetch(url, options)` ตรวจสอบ `content-type: application/json` และ `res.ok` ก่อน `.json()` ทุกครั้ง แจ้ง HTTP Status Code ชัดเจนเมื่อไม่ใช่ JSON พร้อม Auto-Retry สำหรับ HTTP 502/503/504 และเปลี่ยนทุก `fetch()` (`apiPost`, `loadLoginStats`, `openEmailConfigModal`, `saveEmailGatewayConfig`) มาใช้ Helper กลางครบทั้งหมด
  - `index.html`: อัปเดต `app.js?v=20261224a`
- **ผลการตรวจสอบ (Verification):**
  - ทดสอบ POST สดไปยัง `https://sisaket-payslip.pages.dev/api/slip` ทั้ง `action=stats`, `action=get_data70`, `action=list_data70` ตอบกลับเป็น JSON (HTTP 200/401 — ไม่มี HTTP 503 HTML อีกต่อไป)
  - ตรวจสอบ Security: `Public IP hits = 0`


---

## #020 — ระบบเรียงลำดับรายงานมาตรฐานกลาง (sortPersonnelForReport) + โครงสร้างรหัสเลขตำแหน่ง + วงจรเลขตำแหน่ง (คงเลขว่าง / สวมเลขว่าง / ออกเลขใหม่ MAX+1)
- **วันที่/เวลา:** 2026-12-24 12:12 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** พัฒนาระบบจัดการฐานข้อมูลบุคลากร (`personnel_data70`) และการส่งออกรายงานทั้งหมดให้ทำงานตามกฎมาตรฐาน รพ.สต. ถ่ายโอน สังกัด อบจ. ครบทั้ง 3 ส่วน (การจัดเรียงมาตรฐานกลาง `sortPersonnelForReport`, โครงสร้างรหัสเลขตำแหน่ง 11 สายงาน, และวงจรคงเลขว่าง/สวมเลขว่าง/ออกเลขใหม่ `MAX+1`)
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`:
    - เพิ่ม `POSITION_PREFIX_RULES`, `getPositionPrefixRule()`, `extractPositionNoParts()`, `normalizePositionNoKey()`, `formatStandardPositionNo()`, `isVacantPersonnelRow()`, `isEmptyPositionNoValue()`, `getDirectorRankInfo()`, `comparePositionNumbers()`, และ `sortPersonnelForReport(records)`
    - เพิ่ม Helper ฐานข้อมูล `generateUniqueVacantCid()`, `findVacantPositionsInHospital()`, `computeNextPositionNoForRule()`
    - เพิ่ม API `action=check_position_lifecycle` และ `action=generate_next_position_no`
    - ปรับปรุง `save_data70`: (1) เมื่อบันทึก `เกษียณอายุ/ย้ายไปต่างจังหวัด/เสียชีวิต` ให้คงเลขตำแหน่งเดิมไว้ใน รพ.สต. และกลุ่มงานเดิม แล้วเปลี่ยนชื่อ-สกุลเป็น `อัตราว่าง` อัตโนมัติ (ไม่ลบเลขตำแหน่ง), (2) เมื่อเพิ่ม/รับโอนคนใหม่ ให้ตรวจและสวมเลขว่างเฉพาะใน รพ.สต. เดียวกันและรหัสตำแหน่ง 9 หลักเดียวกันเท่านั้น (บล็อกการข้าม รพ.สต. ฝั่ง Server) หากไม่พบให้ตั้งเป็น `รอเลขตำแหน่ง`, (3) ปรับ `checkData70Duplicates` ไม่ให้บล็อก `อัตราว่าง` และ `รอเลขตำแหน่ง`
    - เชื่อม `sortPersonnelForReport` เข้ากับ `list_data70` (พร้อมตัวกรอง `VACANT_ONLY` / `WAITING_POSNO`), `export_budget_salary_data`, และ `get_report_data1`
  - `data70.js`:
    - เพิ่ม `POSITION_PREFIX_RULES` และ `window.sortPersonnelForReport(records)` ฝั่งหน้าบ้านให้ตรงกับ Server 100%
    - เพิ่มฟังก์ชัน UI จัดการวงจรเลขตำแหน่ง (`refreshD70PositionLifecycleHint`, `assumeVacantPositionIntoForm`, `setD70WaitingPositionNo`, `generateNextD70PositionNo`, `openAssumeVacantForNewPerson`)
    - เชื่อม `sortPersonnelForReport` เข้ากับทุกรายงาน: `exportData70Excel()`, `exportData70Csv()`, `buildBudgetSalaryWorkbook()`, `buildData1ReportRows()`, `exportData1Excel()`, `exportVacantOnlyExcel()`, `exportPersonnelReportExcel()` (Sheet 4), `renderPersonnelReportDrilldown()`, และตาราง `loadAdminData70List()` (พร้อมปุ่ม `👤 สวมคนใหม่` บนแถวอัตราว่าง และคงรูปแบบเลขตำแหน่งมีขีดครบถ้วน)
  - `index.html`: เพิ่มกล่องเครื่องมือวงจรเลขตำแหน่ง (`#d70PositionLifecycleBox`) ใต้ช่อง `#d70_position_no`, ปรับข้อความคำอธิบายสถานะพ้นตำแหน่งคงเลขว่าง, เพิ่มตัวกรอง `VACANT_ONLY` / `WAITING_POSNO` ใน `#admD70FilterType`, และอัปเดต `data70.js?v=20261224b`
  - `.antigravityrules`: เพิ่มกฎข้อที่ 6 (Standard Report Sorting & Position Lifecycle Rules)
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ Security: `Public IP hits = 0` ในไฟล์หน้าบ้านทุกไฟล์
  - Deploy ขึ้น Cloudflare Pages และทดสอบ Live API (`check_position_lifecycle`, `generate_next_position_no`, `list_data70`, `export_budget_salary_data`, `get_report_data1`) ผ่านครบทุกข้อ


---

## #021 — จัดรูปแบบเลขที่ตำแหน่งแบบมีขีดคั่นทั้งระบบ (`formatPositionNumber`) + ห้ามส่งออกอัตราว่างในรายงาน Export
- **วันที่/เวลา:** 2026-12-24 20:22 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. สร้างฟังก์ชันกลาง `formatPositionNumber(pos)` จัดรูปแบบเลขตำแหน่งเป็นแบบมีขีดคั่นทั้งระบบ (`XX-X-XX-XXXX-XXX(ถ)` เช่น `551063601031(ถ)` / `551063601031` → `55-1-06-3601-031(ถ)` และลูกจ้างประจำ `01-0-1(-ถ)-XXX`) ใช้ทั้งตอนบันทึก แสดงผลในตารางเว็บ และส่งออกรายงานทุกไฟล์ (รวมคอลัมน์ F ของรายงานคำนวณเงินเดือน)
  2. คงรายการ `"อัตราว่าง"` ไว้ในฐานข้อมูลหลัก `personnel_data70` ตามกฎวงจรเลขตำแหน่ง แต่กรองตัดแถว `"อัตราว่าง"` ออกทั้งหมด (`filterActivePersonnelForExport`) เมื่อกดส่งออกรายงาน Excel (`.xlsx`), คำนวณเงินเดือน (รพ.สต.), และ CSV (`.csv`) เพื่อให้มีเฉพาะบุคลากรที่มีตัวตนปฏิบัติงานจริงเท่านั้น
  3. คงการจัดเรียงลำดับในไฟล์ส่งออกตามมาตรฐานกลาง `sortPersonnelForReport`: รพ.สต. → ผอ.รพ.สต. (รวมผู้รักษาการ) ขึ้นที่ 1 → กลุ่มงาน → ผู้มีตัวตนและมีเลขตำแหน่ง (มีขีดคั่น) → คนมาใหม่ที่ยังไม่มีเลขตำแหน่ง
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม `formatPositionNumber(pos)` และ `filterActivePersonnelForExport(records)` ใช้งานใน `get_data70`, `check_position_lifecycle`, `save_data70`, `list_data70`, `import_data70_batch`, `export_budget_salary_data` (กรองตัดอัตราว่างทั้งหมด + แปลงเลขตำแหน่งมีขีดคั่น), และ `get_report_data1`
  - `data70.js`: เพิ่ม `window.formatPositionNumber(pos)` และ `window.filterActivePersonnelForExport(records)`, ปรับ `formatPositionNoForExcel`, ฟอร์มบันทึก (`populateData70Form`, `collectData70FormRecord`, `triggerD70DuplicateCheck`), ตารางแสดงผลเว็บ (`loadAdminData70List`, `renderReportData1`, `renderPersonnelReportDrilldown`) และปุ่มส่งออก `exportData70Excel()`, `exportData70Csv()`, `buildBudgetSalaryWorkbook()`
  - `index.html`: อัปเดต `data70.js?v=20261224c`
  - `.antigravityrules`: เพิ่มกฎ `formatPositionNumber` และ `filterActivePersonnelForExport` ในข้อที่ 6
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ Security: `Public IP hits = 0`
  - ทดสอบ Live API บน `https://sisaket-payslip.pages.dev/`: `list_data70` และ `export_budget_salary_data` ส่งออกเลขตำแหน่งแบบมีขีดคั่นครบถ้วน (เช่น `55-1-06-3617-107(ถ)`), ไม่มีรายการ `"อัตราว่าง"` หลุดออกในไฟล์ส่งออก, และเรียงลำดับตรงมาตรฐาน


---

## #022 — กฎการออกเลขตำแหน่งใหม่ต่อเนื่องจากเลขล่าสุดของระบบ (Sequential Position Numbering: MAX+1 แบบกลุ่มและเมื่อเปลี่ยนตำแหน่ง)
- **วันที่/เวลา:** 2026-12-24 22:45 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** เพิ่มกฎและระบบออกเลขที่ตำแหน่งต่อเนื่อง (`MAX + 1` รูปแบบมีขีดคั่น `XX-X-XX-XXXX-XXX(ถ)` / `01-0-1(-ถ)-XXX`) สำหรับกรณีที่มีการกำหนดตำแหน่งใหม่, รับ รพ.สต. ถ่ายโอนมาใหม่ (ออกเลขแบบกลุ่ม), หรือแอดมินเข้าไปแก้ไข/เปลี่ยนตำแหน่งรายบุคคลใน `personnel_data70` โดยยังคงทำงานร่วมกับกฎสวมเลขว่างเดิมใน รพ.สต. เดียวกันก่อนเสมอ
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`:
    - เพิ่ม `buildMaxRunningMapByDigits9(db)` คำนวณเลขรันสูงสุด (`001–999`) ของแต่ละรหัส 9 หลักทั่วทั้งระบบ (นับรวมทุก รพ.สต. ทั้งผู้มีตัวตนและ `"อัตราว่าง"` โดยแปลงด้วย `formatPositionNumber` ก่อนเทียบค่าสูงสุดเสมอ)
    - เพิ่ม API `action=batch_assign_position_numbers` (รองรับ `dry_run: true` Preview และ `dry_run: false` บันทึกจริง + กรองตาม รพ.สต. ได้): เรียงผู้รอเลขตำแหน่งตาม `sortPersonnelForReport` (รพ.สต. → ผอ.รพ.สต. ลำดับแรก → กลุ่มงาน), สวมเลขว่างใน รพ.สต. เดียวกันก่อนเสมอ หากไม่มีจึงรัน `MAX + 1, MAX + 2, ...` ต่อเนื่อง พร้อมบันทึก `admin_audit_log` (`BATCH_ASSIGN_POSITION_NO`)
    - อัปเกรด `save_data70`: ตรวจจับกรณีแอดมินเปลี่ยนตำแหน่งรายบุคคลจนรหัส 9 หลักเปลี่ยน → สวมเลขว่างของตำแหน่งใหม่ใน รพ.สต. เดียวกันก่อน หากไม่มีรันเลขใหม่ต่อเนื่อง `MAX + 1` ทันทีตามลำดับที่กดบันทึก พร้อมเก็บประวัติเลขตำแหน่งเดิมใน `admin_audit_log` (`POSITION_CHANGE_AUTO_NO`)
  - `index.html`: เพิ่มปุ่ม `🔢 รันเลขตำแหน่งแบบกลุ่ม (MAX+1)` ในแถบเครื่องมือ `#adminData70Modal`, เพิ่มหน้าต่าง Preview `#batchPositionNoModal`, อัปเดต `data70.js?v=20261224d`
  - `data70.js`: เพิ่ม `openBatchPositionNoModal()`, `closeBatchPositionNoModal()`, `loadBatchPositionNoPreview()`, `confirmBatchAssignPositionNumbers()`, ติดตามตำแหน่ง/เลขเดิม (`d70LoadedOriginalPosition`, `d70LoadedOriginalPosNo`) เพื่อแสดงแถบแจ้งเตือน `🔄 ตรวจพบการเปลี่ยนตำแหน่ง (รหัส 9 หลักเปลี่ยน)` ในฟอร์ม, และอัปเดต `#d70_position_no` ทันทีหลังบันทึก
  - `.antigravityrules`: เพิ่มกฎข้อที่ 7 (Sequential Position Numbering Rule)
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ Security: `Public IP hits = 0`
  - ทดสอบ Live API `batch_assign_position_numbers` (`dry_run: true`) บน `https://sisaket-payslip.pages.dev/` ยืนยันการเรียงลำดับ รพ.สต. → ผอ.รพ.สต. → กลุ่มงาน และการรันเลขต่อเนื่อง `MAX+1, MAX+2, ...` รูปแบบมีขีดคั่นครบถ้วน


---

## #023 — กฎคงเลขตำแหน่งเก่าเป็น "อัตราว่าง" อัตโนมัติเมื่อแอดมินแก้ไข/เปลี่ยนตำแหน่งให้บุคลากร
- **วันที่/เวลา:** 2026-12-24 23:08 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** เพิ่มกฎและระบบอัตโนมัติใน `save_data70` เมื่อแอดมินเปลี่ยนชื่อตำแหน่งให้บุคลากรที่มีเลขตำแหน่งเดิมอยู่แล้วจนรหัส 9 หลักแรกเปลี่ยน ให้ (1) คงเลขตำแหน่งเก่าไว้ใน รพ.สต. เดิมและกลุ่มงานเดิมโดยสร้างแถว `"อัตราว่าง"` พร้อมหมายเหตุ `"ว่างจากการเปลี่ยนตำแหน่งของ [ชื่อ-สกุลเดิม]"` (ไม่ลบเลขเก่าทิ้ง), (2) กำหนดเลขตำแหน่งใหม่ให้บุคลากรโดยสวมอัตราว่างตำแหน่งใหม่ใน รพ.สต. เดียวกันก่อน หากไม่มีจึงรัน `MAX + 1` รูปแบบมีขีดคั่น และ (3) จัดเรียงแถวอัตราว่างไว้ท้ายกลุ่มงานบนหน้าเว็บแต่กรองตัดออกอัตโนมัติเมื่อส่งออกรายงานทุกประเภท
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: ปรับปรุง `save_data70` เพิ่มขั้นตอนสร้างแถว `"อัตราว่าง"` คงเลขตำแหน่งเก่า (`shouldPreserveOldPosAsVacant` → `INSERT INTO personnel_data70` ด้วยรหัส `VAC...`, `fullname = 'อัตราว่าง'`, `position_no = previousPositionNoOnChange`, `hname`/`work_group`/`current_position` เดิม, และ `employment_status_note = 'ว่างจากการเปลี่ยนตำแหน่งของ [ชื่อ-สกุลเดิม]'`), ตรวจสอบไม่ให้สร้างซ้ำ, บันทึก `admin_audit_log`, และส่งคืน `preserved_old_vacant_cid` + `preserved_old_position_no`
  - `data70.js`: อัปเดตแถบแจ้งเตือน `refreshD70PositionLifecycleHint` แสดงรายละเอียดครบทั้งขั้นตอนที่ 1 (คงเลขเก่าเป็นอัตราว่าง) และขั้นตอนที่ 2 (สวมเลขว่างตำแหน่งใหม่หรือออกเลข `MAX+1`)
  - `index.html`: อัปเดต `data70.js?v=20261224e`
  - `.antigravityrules`: อัปเดตกฎข้อที่ 7 ระบุขั้นตอนคงเลขตำแหน่งเก่าเป็นอัตราว่างเมื่อเปลี่ยนตำแหน่ง
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ Security: `Public IP hits = 0`
  - ตรวจสอบการเชื่อมโยงกับ `sortPersonnelForReport` (ต่อท้ายกลุ่มงานบนหน้าเว็บ), `filterActivePersonnelForExport` + `export_budget_salary_data` (กรองตัดออกทุกไฟล์ส่งออก), `findVacantPositionsInHospital` (พร้อมให้ผู้มาใหม่ใน รพ.สต. เดียวกันสวมใช้), และ `buildMaxRunningMapByDigits9` (นับรวมในการคำนวณ `MAX+1` เพื่อไม่ให้เลขซ้ำ)
  - Deploy ขึ้น Cloudflare Pages และยืนยัน Live HTTP 200


---

## #024 — ปุ่มและระบบ "ปรับมาตรฐานเลขตำแหน่งเดิมทั้งระบบ" (Normalize Existing Position Numbers)
- **วันที่/เวลา:** 2026-12-24 23:18 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** เพิ่มปุ่มและฟังก์ชัน **`⚙️ ปรับมาตรฐานเลขตำแหน่งเดิมทั้งระบบ`** ในหน้าจัดการฐานข้อมูลบุคลากร (`personnel_data70`) เพื่อล้างและแปลงรูปแบบเลขตำแหน่งเก่าทั้งหมดในฐานข้อมูลให้เป็นแบบมีขีดคั่นมาตรฐาน (`XX-X-XX-XXXX-XXX(ถ)` และลูกจ้างประจำ `01-0-1(-ถ)-XXX`) พร้อมหน้าต่าง Preview ก่อนกดยืนยันจริง และรวบรวมรายการรูปแบบผิดปกติแจ้งเตือนแอดมินโดยไม่บังคับแก้
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม API `action=normalize_all_position_numbers` (รองรับ `dry_run: true` Preview และ `dry_run: false` อัปเดตจริงด้วยคำสั่ง SQL `CASE WHEN` แบ่งชุดละ 100 แถวเพื่อความเร็วสูงสุดไม่ Timeout) ครอบคลุมทั้งบุคลากรที่มีตัวตนและอัตราว่าง, ข้ามรายการรอเลขตำแหน่ง/ค่าว่าง, แยกรายการรูปแบบไม่ตรงเงื่อนไข (`anomalies`), และบันทึก `admin_audit_log` (`NORMALIZE_POSITION_NUMBERS`)
  - `index.html`: เพิ่มปุ่ม `⚙️ ปรับมาตรฐานเลขตำแหน่งเดิมทั้งระบบ` ในแถบเครื่องมือ `#adminData70Modal`, เพิ่มหน้าต่าง `#normalizePosNoModal` (แสดง KPI, ตัวอย่างการแปลง, ตาราง Preview และตารางรายการรูปแบบผิดปกติพร้อมปุ่ม `✏️ แก้ไข` รายบุคคล), อัปเดต `data70.js?v=20261224f`
  - `data70.js`: เพิ่ม `openNormalizePositionNoModal()`, `closeNormalizePositionNoModal()`, `loadNormalizePositionNoPreview()`, `renderNormalizePositionNoResult()`, และ `confirmNormalizeAllPositionNumbers()` (รีเฟรชตาราง `personnel_data70` ทันทีและสรุปผลครบถ้วนหลังบันทึก)
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ Security: `Public IP hits = 0`
  - ทดสอบ Live API `normalize_all_position_numbers` (`dry_run: true`) บน `https://sisaket-payslip.pages.dev/` ตรวจสอบจำนวนรายการที่จะแปลง, รายการข้ามรอเลขตำแหน่ง และรายงานรายการรูปแบบผิดปกติได้ครบถ้วนโดยไม่กระทบข้อมูลจริง


---

## #025 — ปุ่มเครื่องมือตรวจสอบและรายงานสำหรับแอดมิน 2 ปุ่ม (Duplicate Audit & Master Audit Report)
- **วันที่/เวลา:** 2026-12-24 23:35 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** เพิ่มปุ่ม Admin Audit Tools 2 ปุ่มในแถบเครื่องมือหน้าจัดการฐานข้อมูล `personnel_data70`:
  1. **`🔎 ตรวจสอบเลขตำแหน่งซ้ำ (Duplicate Audit)`**: สแกนเลขตำแหน่งทั้งหมดหลังแปลงมีขีดคั่นมาตรฐาน (นับรวมทั้งผู้มีตัวตนและอัตราว่าง ข้ามค่าว่าง/รอเลขตำแหน่ง) แจ้งผลสีเขียวเมื่อไม่พบเลขซ้ำ หรือจัดกลุ่มรายการที่ซ้ำพร้อมปุ่ม `✏️ แก้ไขรายการนี้`
  2. **`📋 ส่งออกรายงานตรวจสอบภาพรวม (Master Audit Report)`**: เฉพาะ Admin/Super Admin แยกจากปุ่มส่งออกเบิกจ่ายปกติ ส่งออกไฟล์ `.xlsx` ครบ 3 ชีต รวมทั้ง 3 กลุ่ม (`มีเลขตำแหน่ง`, `รอเลขตำแหน่ง`, `อัตราว่าง`) เรียงตามกฎมาตรฐานกลาง ใส่สีพื้นหลังอ่อนๆ แยกกลุ่ม (ฟ้าอ่อน=ผอ., เหลืองอ่อน=รอเลขตำแหน่ง, แดงอ่อน=อัตราว่าง) พร้อมชีตสรุปยอดรวมแยกตาม รพ.สต. และตำแหน่ง
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม API `action=audit_duplicate_position_numbers` และ `action=export_master_audit_report_data` (ตรวจสิทธิ์ `requireAdminAuth` + รองรับ PDPA CID mask + บันทึก `admin_audit_log` `EXPORT_MASTER_AUDIT_REPORT`)
  - `index.html`: เพิ่มปุ่ม `🔎 ตรวจสอบเลขตำแหน่งซ้ำ (Duplicate Audit)` และ `📋 ส่งออกรายงานตรวจสอบภาพรวม (Master Audit)` ในแถบเครื่องมือ `#adminData70Modal`, เพิ่มหน้าต่าง `#duplicatePosAuditModal`, อัปเดต `data70.js?v=20261224g`
  - `data70.js`: เพิ่ม `openDuplicatePosAuditModal()`, `closeDuplicatePosAuditModal()`, `runDuplicatePositionAudit()`, `buildMasterAuditStylesXml()`, และ `exportMasterAuditReportExcel()` (สร้างไฟล์ `.xlsx` Native OOXML 3 ชีตพร้อมสไตล์สีพื้นหลัง/ตัวหนา/Freeze Panes/AutoFilter/สูตร `SUM`)
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ Security: `Public IP hits = 0`
  - ทดสอบ Live API `audit_duplicate_position_numbers` และ `export_master_audit_report_data` บน `https://sisaket-payslip.pages.dev/` ผ่าน HTTP 200


---

## #026 — ระบบวิเคราะห์กรอบอัตรากำลังตามหนังสือ ก.จ. ที่ มท 0809.2/ว 42 (Simulator) + `position_history` / `facility_size` + Master Audit Report 4 ชีต
- **วันที่/เวลา:** 2026-12-25 00:00 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** พัฒนาระบบวิเคราะห์และจำลองกรอบอัตรากำลังตามหนังสือสำนักงาน ก.จ. ที่ มท 0809.2/ว 42 (S = 7 / M = 12 / L = 14 อัตรา), เพิ่มฟิลด์ `facility_size` และ `position_history` บันทึกประวัติที่มาของเลขตำแหน่งอัตโนมัติใน `personnel_data70`, สร้างหน้าเมนูวางแผนกรอบ ว 42 พร้อมระบบแจ้งเตือนข้อ 2.2 (3) และคำขอเสนอปรับตำแหน่งให้แอดมิน อบจ. อนุมัติ, และอัปเกรดรายงาน Master Audit Report เป็น 4 ชีต
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`:
    - อัปเกรด `ensureData70Table(db)` ด้วย Fast-Path เพิ่ม 2 คอลัมน์ใหม่ (`facility_size`, `position_history`) และซิงก์ค่าเริ่มต้นจาก `sml_size` โดยไม่เกิด Timeout
    - เพิ่มตาราง `v42_position_proposals` และ 4 API Endpoints: `get_v42_framework_analysis`, `submit_v42_proposal`, `review_v42_proposal`, `update_facility_size`
    - บันทึก `position_history` อัตโนมัติใน `save_data70`, `batch_assign_position_numbers`, และ `review_v42_proposal` (ครอบคลุม ว่างจากการเกษียณ/ย้าย/เสียชีวิต, ว่างจากการเปลี่ยนตำแหน่ง, สวมเลขว่าง, ออกเลขใหม่, และปรับปรุงตำแหน่งตาม ว 42)
    - อัปเดต `export_master_audit_report_data` ให้ส่งคืน `facility_size` และ `position_history` ครบทุกรายการ
  - `index.html`: เพิ่มปุ่ม `📐 วางแผนกรอบอัตรากำลัง (ตามเกณฑ์ ก.จ. ว 42)` ในหน้าหลัก (สำหรับ ผอ.รพ.สต. และ Admin) และแถบเครื่องมือ `#adminData70Modal`, เพิ่ม Modal `#v42SimulatorModal` ครบ 2 แท็บ (ตารางเทียบกรอบ+แจ้งเตือนข้อ 2.2(3)+ฟอร์มเสนอปรับตำแหน่ง และคิวพิจารณาคำขอ), อัปเดต `app.js?v=20261224b` และ `data70.js?v=20261224h`
  - `app.js`: จัดการแสดง/ซ่อนปุ่ม `#btnOpenV42SimulatorMain` สำหรับ Admin และ ผอ.รพ.สต.
  - `data70.js`: เพิ่ม `V42_WORKGROUP_POSITION_CHOICES`, `V42_STANDARD_QUOTAS`, ระบบ Simulator & Proposal Review, และอัปเกรด `exportMasterAuditReportExcel()` เป็น 4 ชีต (เพิ่มคอลัมน์ `ประวัติที่มาของเลขตำแหน่ง` ในชีตที่ 1 และเพิ่มชีตที่ 2 `สรุปเทียบกรอบ_SML_ว42`)
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ Security: `Public IP hits = 0`
  - ทดสอบ Live API `get_v42_framework_analysis` และ `export_master_audit_report_data` บน `https://sisaket-payslip.pages.dev/` ผ่าน HTTP 200 (ยืนยันคอลัมน์ `facility_size` และ `position_history` พร้อมใช้งานจริง)


---

## #027 — ขยายระบบเป็น 145 รพ.สต. แบบ Dynamic ทั้งระบบ + รหัส 5 หลักจาก `chospital.sql` + รวมกลุ่มสรุปตาม `sml_seq` + ปรับชื่อมาตรฐาน 3 แห่ง
- **วันที่/เวลา:** 2026-12-25 08:20 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** ขยายระบบจาก 133 รพ.สต. เป็น 145 รพ.สต. แบบ Dynamic ครบทุกเมนู (รองรับการถ่ายโอนใหม่ในอนาคตอัตโนมัติ), เพิ่ม 12 รพ.สต. ถ่ายโอนใหม่ (`sml_seq 134–145`) พร้อมรหัสสถานพยาบาล 5 หลักจริงจาก `chospital.sql` เข้า `DATA70_HOSPITALS` และ `MF_SML_SEQ_TO_HOSCODE`, รวมกลุ่มชีตสรุปรายงานทั้งหมดตาม `sml_seq` เพื่อไม่ให้แตกแถวเพราะชื่อสะกดต่างกัน, และปรับมาตรฐานชื่อ รพ.สต. 3 แห่งทั้งในโค้ดและฐานข้อมูลจริง (`รพ.สต.บ้านตะดอบ` → `รพ.สต.ตะดอบ`, `รพ.สต.เก็บงา` → `รพ.สต.บ้านเก็บงา`, `รพ.สต.ธาต` → `รพ.สต.ธาตุ`)
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`:
    - ปลดล็อกเงื่อนไข `<= 133` เป็น `<= 999` ครบทุกจุด (9 จุด) เพื่อให้ API รองรับ รพ.สต. ลำดับที่ 134–145 และอนาคตได้สมบูรณ์
    - อัปเกรด `list_data70` ให้รองรับการกรองด้วย `sml_seq` โดยตรง และปรับช่องว่างซ้ำใน `hname` (`normalizeSpaces`)
    - เพิ่ม Super Admin Action `standardize_hospital_names_145` สำหรับปรับชื่อมาตรฐาน 3 รพ.สต. (`sml_seq 17` → `รพ.สต.ตะดอบ`, `sml_seq 80` → `รพ.สต.บ้านเก็บงา`, `sml_seq 82` → `รพ.สต.ธาตุ` / `ต.ธาตุ`) และล้างช่องว่างซ้ำใน `personnel_data70`, `person`, `manpower_framework`, `tb_hospital_profile` พร้อมบันทึก Audit Log
  - `data70.js`:
    - เพิ่ม 12 รพ.สต. ลำดับที่ `134–145` พร้อมรหัส 5 หลักจาก `chospital_sisaket.js` (`03507, 03388, 03391, 03498, 03328, 03385, 03376, 03494, 03493, 03444, 03440, 03492`) และปรับ `sml_seq 80` เป็น `รพ.สต.บ้านเก็บงา` ใน `DATA70_HOSPITALS` และ `MF_SML_SEQ_TO_HOSCODE`
    - เพิ่มระบบ Dynamic Auto-Sync (`syncDynamicHospitalsFromRows`, `refreshAdminHospitalFilterDropdown`, `updateDynamicHospitalCountLabels`, `getZoneByAmphoeName`) เติม รพ.สต. ถ่ายโอนใหม่จากฐานข้อมูลเข้าดรอปดาวน์และป้ายหัวข้อทุกเมนูอัตโนมัติ
    - อัปเกรด `exportMasterAuditReportExcel()` ให้รวมกลุ่มชีตสรุปตาม `sml_seq` ไม่ให้แตกแถวเพราะชื่อสะกดต่างกัน
    - อัปเกรดรายงานทุกเมนู (`getPlan2570ExpandedHospitals`, `renderPersonnelReportAll`, `exportCurrentManpowerExcel`, `openManpowerFrameworkModal`, `openDirectorPortalModal`, `commitMasterCascadeHospital`) ให้รองรับ 145+ รพ.สต. แบบ Dynamic ครบทั้งหมด
  - `index.html`: อัปเดตป้ายข้อความและตัวเลือกเมนูจาก `133 แห่ง` / `1–133` เป็น `145 แห่ง` / `1–145` พร้อมเพิ่ม Dynamic Label IDs และอัปเดตเวอร์ชัน `data70.js?v=20261225a`
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ Security: `Public IP hits = 0`
  - สั่งรัน `standardize_hospital_names_145` บนฐานข้อมูลจริงและทดสอบ Live API `list_data70` บน `https://sisaket-payslip.pages.dev/` ครบทั้ง 145 รพ.สต.


---

## #028 — ล้างช่องว่างซ้อนในชื่อ รพ.สต.บ้านก้านเหลือง / รพ.สต.บ้านหนองไฮ และบังคับป้องกันช่องว่างซ้ำถาวรทุกจุดบันทึก/นำเข้า
- **วันที่/เวลา:** 2026-12-25 08:28 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** ตรวจสอบและแก้ไขช่องว่างซ้อนในชื่อ `รพ.สต.บ้านก้านเหลือง` และ `รพ.สต.บ้านหนองไฮ` ครบทุกตารางในฐานข้อมูล พร้อมบังคับตัดช่องว่างซ้ำ (รวม `\u00A0` / Tab) ในทุกจุดบันทึกและนำเข้าไฟล์เพื่อป้องกันไม่ให้เกิดช่องว่างซ้อนกลับมาอีก
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`:
    - อัปเกรด `normalizeSpaces()` ให้ล้าง Non-Breaking Space (`\u00A0`), Zero-Width Space (`\u200B`, `\uFEFF`) และช่องว่างซ้อนทั้งหมดเหลือ 1 เคาะเสมอ
    - เปลี่ยนการบันทึก `hname` ใน `save_data70`, `import_data70_batch`, และ `syncTempMaintenanceRow` จาก `.trim()` เป็น `normalizeSpaces()` ทุกจุด
    - ขยาย `standardize_hospital_names_145` ให้ล้างช่องว่างซ้ำครบทุกตาราง (`personnel_data70`, `person`, `manpower_framework`, `temp_maintenance_personnel`, `tb_hospital_profile`, `namelist`)
  - `manpower_plan2570.js`: แก้ไขคำซ้ำ `"อำเภอเมืองศรีสะเกษศรีสะเกษ"` → `"อำเภอเมืองศรีสะเกษ"` ของ `โรงพยาบาลส่งเสริมสุขภาพตำบลบ้านก้านเหลือง ตำบลหมากเขียบ`
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ Security: `Public IP hits = 0`
  - ตรวจสอบฐานข้อมูลจริงหลังรัน `standardize_hospital_names_145`: ช่องว่างซ้อนใน `personnel_data70`, `manpower_framework`, `person` และ `templates/*` = `0` แถว ครบทุกแห่ง (รวมลำดับที่ 13, 26, 97, 101)


---

## #029 — เพิ่มรหัสเลขที่ตำแหน่งอัตโนมัติสำหรับ `นักกายภาพบำบัด` (`55-1-06-3603-XXX(ถ)`)
- **วันที่/เวลา:** 2026-12-25 10:48 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** แก้ปัญหาตำแหน่ง `นักกายภาพบำบัด` (เช่น นางสาวพรศุภางค์ หนองม่วง รพ.สต.บ้านเสื่องข้าว) ไม่ได้รับการกำหนดเลขที่ตำแหน่งอัตโนมัติ โดยเพิ่มโครงสร้างรหัส `55-1-06-3603-XXX(ถ)` เข้าสู่ `POSITION_PREFIX_RULES` ทั้งฝั่ง Backend และ Frontend พร้อมอัปเดตกฎมาตรฐาน
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม `{ position: 'นักกายภาพบำบัด', prefix: '55-1-06-3603', digits9: '551063603', isPermanentEmployee: false }` ใน `POSITION_PREFIX_RULES`
  - `data70.js`: เพิ่ม `{ position: 'นักกายภาพบำบัด', prefix: '55-1-06-3603', digits9: '551063603', isPermanentEmployee: false }` ใน `POSITION_PREFIX_RULES`
  - `.antigravityrules`: เพิ่ม `นักกายภาพบำบัด (55-1-06-3603)` ในกฎโครงสร้างรหัสเลขที่ตำแหน่งถ่ายโอนข้อ 6
  - `index.html`: อัปเดตเวอร์ชัน `data70.js?v=20261225b`
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ Security: `Public IP hits = 0`
  - ทดสอบ Live API `batch_assign_position_numbers` (และ `generate_next_position_no`) สำหรับ `นักกายภาพบำบัด` บน `https://sisaket-payslip.pages.dev/` พร้อมรันออกเลขให้ `นางสาวพรศุภางค์ หนองม่วง` (`รพ.สต.บ้านเสื่องข้าว`) เรียบร้อย


---

## #030 — กฎจำกัดฟิลด์เฉพาะข้าราชการ/ลูกจ้างประจำ + สิทธิ์ช่องเลขตำแหน่ง + โครงสร้างฐานข้อมูล `NULL DEFAULT NULL` สำหรับ พ.ก.ส. (ประเภท 3) และลูกจ้างชั่วคราวเงินบำรุง (ประเภท 4)
- **วันที่/เวลา:** 2026-12-25 11:18 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** สร้างกฎและอัปเดตครบทั้ง Frontend, Backend Validation และ Database Schema สำหรับบุคลากรประเภท 3 (`พนักงานกระทรวงสาธารณสุข(พ.ก.ส)`) และประเภท 4 (`ลูกจ้างชั่วคราวเงินบำรุง`): ยกเลิกการบังคับกรอกเลขตำแหน่ง (User เป็นสีเทา/Disabled/ล้างค่าว่าง + Tooltip แจ้งเตือน, Admin/Super Admin ปลดล็อกแก้ไขได้), ปิดการใช้งานฟิลด์เฉพาะข้าราชการ/ลูกจ้างประจำครบทั้ง 9 กลุ่ม (สีเทา/Disabled/ล้างค่าว่าง + Tooltip `"เฉพาะข้าราชการ/ลูกจ้างประจำ"`), ปรับคอลัมน์ฐานข้อมูลให้รองรับ `NULL DEFAULT NULL` และบังคับเซ็ตค่าเป็น `NULL` ฝั่ง Backend เสมอ
- **ไฟล์ที่แก้ไข:**
  - `.antigravityrules`: เพิ่ม **กฎข้อ 8** (`Temp / PKS Restricted Fields, Nullable Schema & Position Number Permission Rule`)
  - `index.html`: เพิ่ม CSS `.d70-restricted-field`, `.d70-restricted-wrap`, `.d70-restricted-section`, `.d70-restricted-tab-btn`, เพิ่ม Wrapper IDs และแบนเนอร์ล็อกสำหรับช่องเลขตำแหน่ง, ฟิลด์สวัสดิการ, Section ค่าเล่าเรียนบุตร 1–3, ระดับบรรจุครั้งแรก และ Section ประวัติเปลี่ยนตำแหน่ง 1–14, เพิ่ม `<option value="">-- ไม่ระบุ --</option>` ใน `#d70_gpf_member`, อัปเดตเวอร์ชัน `data70.js?v=20261225c`
  - `data70.js`: เพิ่ม `applyD70PersonnelTypeFieldRules()`, อัปเดต `onD70PersonnelTypeChange`, `populateData70Form`, `syncD70ChildTuitionTotal`, `calcD70TotalIncome`, `collectData70FormRecord`, และ `selectDirectorStaff` ให้บังคับปิดใช้งาน/ล้างค่าว่าง/แสดง Tooltip ครบทุกฟิลด์และ Section ตามสิทธิ์ผู้ใช้งาน
  - `functions/api/slip.js`:
    - เพิ่ม `sqlEscNullable`, `sqlNumNullable` และ `ensureData70NullableSchema(db)` + Action `migrate_data70_nullable_schema` ปรับคอลัมน์ `position_no` และฟิลด์ต้องห้ามทั้งหมดใน `personnel_data70` + `temp_maintenance_personnel` เป็น `NULL DEFAULT NULL`
    - เพิ่ม Backend Enforcement ใน `save_data70`, `import_data70_batch`, `syncTempMaintenanceTable`, และ `director_save_staff` ให้บังคับเซ็ตฟิลด์ต้องห้ามทั้งหมดเป็น SQL `NULL` เสมอ (และบังคับ `position_no = NULL` หากไม่ใช่ Admin/Super Admin) พร้อมไม่สร้าง/ไม่บันทึกข้อมูลค่าเล่าเรียนบุตร 1–3 และประวัติเปลี่ยนตำแหน่ง 1–14
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ Security: `Public IP hits = 0`
  - สั่งรัน `migrate_data70_nullable_schema` บนฐานข้อมูลจริงและยืนยัน Schema `Null=YES, Default=NULL` ครบทุกคอลัมน์ผ่าน Live API บน `https://sisaket-payslip.pages.dev/`


---

## #031 — ล้างข้อมูลเก่าประเภท 3–4 (`cleanup_type34_restricted_data`) + สำรองไฟล์ `.sql` + แสดงผล `"-"` แทน `NULL`/ว่าง + ป้องกันเครื่องมือรันเลขตำแหน่งแบบกลุ่ม
- **วันที่/เวลา:** 2026-12-25 11:30 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** ปิดส่วนที่เหลือจากงาน `#030` ให้ครบสมบูรณ์ 3 ด้าน: (1) สร้างและรัน Endpoint `cleanup_type34_restricted_data` เพื่อสำรองไฟล์ `.sql` ก่อนล้างข้อมูลเก่าของบุคลากรประเภท 3 และ 4 (`position_no` และฟิลด์ต้องห้ามทั้งหมด) เป็น SQL `NULL` ใน `personnel_data70` และ `temp_maintenance_personnel` พร้อมบันทึก Admin Audit Log (2) แสดงเครื่องหมาย `"-"` แทนค่า `NULL`/ค่าว่างในหน้าตาราง `data70`, รายงานสรุปส่วนบุคคล (PDF) และไฟล์ส่งออก Excel/CSV/Master Audit (3) เพิ่ม Safeguard ให้เครื่องมือ "รันเลขตำแหน่งแบบกลุ่ม (MAX+1)" และ "ปรับมาตรฐานเลขตำแหน่งเดิมทั้งระบบ" ข้ามประเภท 3 และ 4 เสมอ
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`:
    - เพิ่ม Super Admin Endpoint `cleanup_type34_restricted_data` (รองรับ `dry_run`, สร้าง `backup_sql` อัตโนมัติ, ล้าง `position_no`, `allowance`, `position_allowance`, `psr_allowance`, `house_rent`, `child_tuition`, `gpf_member`, `gpf_amount`, `first_level`, `child1..3_*`, `change_date/pos/level_1..14` เป็น `NULL` ใน `personnel_data70` และ `temp_maintenance_personnel`, คำนวณ `total_income` ใหม่ และบันทึก Audit Log `CLEANUP_TYPE34_RESTRICTED_DATA`)
    - เพิ่ม Bulk Position Numbering Safeguard (`isTempMaintenanceType(ptype)` + รายงาน `skipped_temp_pks_count`) ในทั้ง `batch_assign_position_numbers` และ `normalize_all_position_numbers`
  - `data70.js`:
    - อัปเดตหน้าตารางจัดการ `data70` (`loadAdminData70List`): ประเภท 3 และ 4 ที่ไม่มีเลขตำแหน่งแสดง `"-"` (ไม่ติดป้าย `⏳ รอเลขตำแหน่ง` และไม่นับรวมในยอดรอเลขตำแหน่ง)
    - อัปเดต `exportData70Excel`, `exportData70Csv`, `exportMasterAuditReportExcel`, `collectCurrentData70FormForPdf`, และ `buildPersonalData70PdfHtml`: แสดงเครื่องหมาย `"-"` สำหรับทุกค่า `NULL`/`undefined`/ค่าว่าง และฟิลด์ต้องห้ามของประเภท 3–4
  - `index.html`: อัปเดตเวอร์ชัน `data70.js?v=20261225d`
  - `.antigravityrules`: เพิ่มกฎการแสดงผล `"-"` และ Bulk Position Numbering Safeguard ในกฎข้อ 8
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ Security: `Public IP hits = 0`
  - สำรองไฟล์ `.sql` (`backups/backup_type34_before_cleanup_*.sql`), สั่งรัน `cleanup_type34_restricted_data` บนฐานข้อมูลจริง และทดสอบ `normalize_all_position_numbers` + `batch_assign_position_numbers` (`dry_run: true`) ยืนยันข้ามบุคลากรประเภท 3–4 ครบทั้ง 8 ราย


---

## #032 — แยกไฟล์รายงานและการส่งออก Excel เป็น 2 ไฟล์ (1. ข้าราชการ/ลูกจ้างประจำ และ 2. พ.ก.ส./ลูกจ้างชั่วคราวเงินบำรุง) ครบทั้ง 3 เมนูหลัก
- **วันที่/เวลา:** 2026-12-25 11:58 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** อัปเดตระบบรายงานและการส่งออกไฟล์ Excel ครบทั้ง 3 เมนูหลัก (คำนวณเงินเดือน, กรอบอัตรากำลัง 145 รพ.สต., และวางแผนกรอบ ว 42 Simulator) ให้แยกไฟล์ออกเป็น 2 ไฟล์มาตรฐานคือ `..._ข้าราชการ_ลูกจ้างประจำ.xlsx` (ประเภท 1–2) และ `..._พกส_ลูกจ้างชั่วคราว.xlsx` (ประเภท 3–4) พร้อมกำหนด Text (`@`) ให้เลขบัตร 13 หลักและเลขบัญชีธนาคาร และแสดง `"-"` แทนค่า `NULL`/ว่างทั้งหมด
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`:
    - อัปเกรด `export_budget_salary_data` ให้ส่งคืนทั้ง `rows` (`filename_civil`) และ `temp_rows` (`filename_temp` พร้อมเงินเดือน/ค่าจ้าง, พ.ต.ส., ฉ.11, ประกันสังคม 5% ประมาณการ, สัญญาจ้าง, รูปแบบการจ่าย, เลขบัญชี, เลขตำแหน่ง = `"-"` เมื่อว่าง)
    - เพิ่ม Endpoint `get_temp_pks_staff_dataset` สำหรับส่งออกบัญชีรายชื่อ พ.ก.ส. และลูกจ้างชั่วคราวเงินบำรุง แยกตาม รพ.สต. (รองรับ `sml_seq`, `sml_seqs`, `mask_cid`)
    - อัปเกรด `get_v42_framework_analysis` ให้ส่งคืนทั้งชุดที่ 1 (`rows`: ข้าราชการ/ลูกจ้างประจำ ในกรอบ ว 42) และชุดที่ 2 (`temp_rows`, `all_temp_rows`: พ.ก.ส./ลูกจ้างชั่วคราวเงินบำรุง 145 รพ.สต.)
  - `index.html`:
    - เมนู 1 (`📑 ส่งออกคำนวณเงินเดือน`): เพิ่มเมนูเลือกดาวน์โหลด 3 แบบ (แยก 2 ไฟล์พร้อมกัน / ไฟล์ 1 ข้าราชการฯ / ไฟล์ 2 พ.ก.ส.ฯ)
    - เมนู 2 (`🏛 กรอบอัตรากำลัง 145 รพ.สต.`): เพิ่มตัวเลือก `#mfExportPersonnelMode` (แยก 2 ไฟล์ / ไฟล์ 1 / ไฟล์ 2) ให้ครอบคลุมทั้ง 3 ปุ่มส่งออก พร้อมปุ่มตรง `🩺 บัญชี พ.ก.ส./ลูกจ้าง (145 รพ.สต.)`
    - เมนู 3 (`📐 วางแผนกรอบ ว 42 Simulator`): เพิ่มแถบสลับชุดข้อมูลที่ 1 (กรอบ ว 42 ข้าราชการ/ลูกจ้างประจำ) และชุดที่ 2 (สรุป พ.ก.ส./ลูกจ้างชั่วคราว แยกกลุ่มงาน & ขนาด S/M/L 145 รพ.สต.) พร้อมปุ่มส่งออก Excel แยก 2 ไฟล์และปุ่มพิมพ์รายงาน
    - อัปเดตเวอร์ชัน `data70.js?v=20261225e`
  - `data70.js`: เพิ่ม `buildBudgetSalaryTempWorkbook()`, `toggleBudgetSalaryExportMenu()`, `exportManpowerTempStaffExcel()`, `switchV42DatasetView()`, `renderV42TempDatasetUI()`, `buildV42CivilWorkbook()`, `buildV42TempWorkbook()`, `exportV42ReportExcel()`, `printV42ActiveDataset()` และ `formatXlsxTextCols()` (บังคับ Text `@` และค่า NULL → `"-"`)
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ Security: `Public IP hits = 0`
  - ทดสอบ Live API ทั้ง 3 จุด (`export_budget_salary_data`, `get_temp_pks_staff_dataset`, `get_v42_framework_analysis`) บน `https://sisaket-payslip.pages.dev/` ผ่าน HTTP 200 และยืนยันข้อมูลแยก 2 ชุดครบสมบูรณ์


---

## #033 — แก้ไขด่วน (Hotfix): แก้ปีกกาปิดเกิน (`}`) ใน `data70.js` ที่ทำให้ปุ่มบันทึกข้อมูลส่วนบุคคลและปุ่มบันทึก พ.ก.ส./ลูกจ้างชั่วคราวคลิกไม่ได้หลังล็อกอิน
- **วันที่/เวลา:** 2026-12-25 12:25 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** แก้ปัญหากรณีสมาชิกล็อกอินเข้าหน้าเว็บได้ปกติ แต่ไม่สามารถคลิกทั้ง 2 ปุ่ม (`👤 ข้อมูลส่วนบุคคล / ประวัติรับราชการ (บันทึกข้อมูล data70)` และ `🧑‍⚕️ บันทึกข้อมูล พ.ก.ส. / ลูกจ้างชั่วคราวเงินบำรุง`) ได้
- **สาเหตุที่ตรวจพบ:**
  - ใน Commit `17057cb` (`#032`) มีปีกกาปิดเกิน 1 ตัว (`}`) ท้ายฟังก์ชัน `printV42ActiveDataset()` ใน `data70.js` (บรรทัด 4179) ทำให้เบราว์เซอร์เกิด `SyntaxError: Unexpected token 'function'` และยกเลิกการโหลดไฟล์ `data70.js` ทั้งไฟล์ ส่งผลให้ฟังก์ชัน `openData70Modal()` และ `openTempMaintenanceStaffEntry()` เป็น `undefined`
- **ไฟล์ที่แก้ไข:**
  - `data70.js`: ลบปีกกาปิดเกินท้าย `printV42ActiveDataset()` และ escape `<\/script>` ใน HTML พิมพ์รายงาน
  - `index.html`: อัปเดตเวอร์ชันเป็น `data70.js?v=20261225f` เพื่อบังคับเบราว์เซอร์โหลดไฟล์ใหม่ทันที
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ Syntax ด้วย V8 Engine (`mini-racer`) ครบทั้ง 5 ไฟล์ (`chospital_sisaket.js`, `manpower_plan2570.js`, `app.js`, `data70.js`, `functions/api/slip.js`) ผ่าน `V8_SYNTAX_OK` ทั้งหมด และทดสอบโหลดรวม 4 ไฟล์หน้าเว็บใน Global Context เดียวกัน ยืนยัน `openData70Modal = function`, `openTempMaintenanceStaffEntry = function`
  - ตรวจสอบ Security: `Public IP hits = 0`


---

## #034 — เสริมระบบป้องกันปุ่มหลัก 2 ปุ่มบนหน้า Member Dashboard (Zero Silent-Fail + ทำงานอิสระจากตาราง PaySlip) + กฎมาตรฐานข้อ 9
- **วันที่/เวลา:** 2026-12-25 12:30 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** วางระบบป้องกันถาวรให้ปุ่มหลักทั้ง 2 ปุ่มบนหน้า Dashboard หลังเข้าสู่ระบบ (`👤 ข้อมูลส่วนบุคคล / ประวัติรับราชการ (บันทึกข้อมูล data70)` และ `🧑‍⚕️ บันทึกข้อมูล พ.ก.ส. / ลูกจ้างชั่วคราวเงินบำรุง`) สามารถคลิกเปิดฟอร์มได้เสมอแม้ตาราง PaySlip ว่าง (`"No data available in table"`), ห้าม Silent Fail และบันทึกกฎมาตรฐานข้อ 9 ลงใน `.antigravityrules`
- **ไฟล์ที่แก้ไข:**
  - `index.html`: กำหนด `id="memberMainActionBar"`, `id="btnOpenData70Main"`, `z-index:20/21`, `pointer-events:auto`, ผูกปุ่มทั้ง 2 ปุ่มกับ `safeOpenMainData70Modal(event)` และ `safeOpenMainTempStaffModal(event)`, อัปเดตเวอร์ชัน `app.js?v=20261225a` และ `data70.js?v=20261225g`
  - `app.js`:
    - เพิ่ม `ensureMainDashboardButtonsInteractive()`, `safeOpenMainData70Modal()`, และ `safeOpenMainTempStaffModal()` ดึง Session ผู้ใช้โดยตรงโดยไม่พึ่งพาตารางสลิปเงินเดือน (`#tbmoney`) และแสดง `alert()` แจ้งสาเหตุทันทีหากเกิด Error (Zero Silent-Fail)
    - ห่อหุ้ม `renderMonthsTable()` ด้วย `try/catch` เพื่อไม่ให้ตารางสลิปว่างหรือ Error ของ DataTable บล็อกการเข้าสู่หน้า Dashboard หรือปุ่มทั้ง 2 ปุ่ม
  - `data70.js`: ห่อหุ้ม `openData70Modal()` และ `openTempMaintenanceStaffEntry()` ด้วย `try/catch` ระดับบนสุดพร้อมส่งออก `window.openData70Modal` และ `window.openTempMaintenanceStaffEntry` ชัดเจน
  - `.antigravityrules`: เพิ่ม **กฎข้อ 9** (`Member Dashboard Main Buttons Protection & Mandatory Post-Edit Verification`) บังคับตรวจสอบ V8 Syntax + ทดสอบบัญชีข้าราชการและ พ.ก.ส./ลูกจ้าง (สลิป 0 รายการ) หลังแก้ไขโค้ดทุกครั้ง
- **ผลการตรวจสอบ (Verification):**
  - รัน V8 Engine (`mini-racer`) ตรวจ Syntax + Combined Global Load ครบทั้ง 5 ไฟล์ (`V8_SYNTAX_OK`, `safeOpenMainData70Modal = function`, `safeOpenMainTempStaffModal = function`, `openData70Modal = function`, `openTempMaintenanceStaffEntry = function`)
  - ทดสอบเปิดโหลดข้อมูลจริงทั้งบัญชีข้าราชการ (`3330100466968`) และบัญชี พ.ก.ส. สัญญา 4 ปี ที่ไม่มีสลิปเงินเดือน (`1339900063886` นางณัฐสุรางค์ บุญเมาะ) ผ่าน 100%
  - ตรวจสอบ Security: `Public IP hits = 0`


---

## #035 — แก้ปัญหา Browser/Cloudflare Cache บนเครื่องสมาชิก (`_headers` + Cache Busting) + รองรับ LINE In-App Browser + Parity Session สมาชิกทั่วไป vs แอดมิน + กฎข้อ 10
- **วันที่/เวลา:** 2026-12-25 12:42 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** แก้ปัญหากรณีเครื่องแอดมินกดปุ่มทั้ง 2 ปุ่มได้ปกติแต่เครื่องสมาชิกทั่วไปกดไม่ได้ โดยแก้ปัญหา Cache ค้างบน Cloudflare/มือถือ, เพิ่มระบบรองรับ LINE/Facebook In-App Browser พร้อมแถบแนะนำเปิดใน Chrome/Safari, ปรับ Session สมาชิกทั่วไปให้บันทึกครบถ้วนเท่าเทียมกับ Admin และเพิ่มกฎถาวรข้อ 10 ใน `.antigravityrules`
- **ไฟล์ที่แก้ไข:**
  - `_headers` (สร้างใหม่): ตั้งค่า HTTP `Cache-Control: no-cache, no-store, must-revalidate`, `Pragma: no-cache`, `Expires: 0` ให้ `/` และ `/index.html`, และ `Cache-Control: no-cache, must-revalidate` ให้ `/*.js`, `/*.css` บน Cloudflare Pages
  - `index.html`:
    - เพิ่ม Meta `Cache-Control`, `Pragma`, `Expires`
    - เพิ่มแถบแจ้งเตือน `#inAppBrowserBanner` (แสดงอัตโนมัติเฉพาะเมื่อเปิดผ่าน LINE/Facebook/Instagram/WebView) พร้อมปุ่ม `🌐 เปิดในเบราว์เซอร์เริ่มต้น (Chrome / Safari)` (`?openExternalBrowser=1`) และ `📋 คัดลอกลิงก์เว็บไซต์`
    - เพิ่ม inline fallback guard บนปุ่ม `#btnOpenData70Main` และ `#btnOpenTempStaffMain` ป้องกัน Silent Fail แม้โมดูลยังโหลดไม่เสร็จ
    - อัปเดต Query String Cache Busting ครบทุกไฟล์ (`app.js?v=20261225b`, `chospital_sisaket.js?v=20261225b`, `manpower_plan2570.js?v=20261225b`, `data70.js?v=20261225h`)
  - `app.js`:
    - ปรับ `saveAuthStateToStorage()` / `loadAuthStateFromStorage()` ให้บันทึกและอ่านฟิลด์ครบชุดเหมือนกันทั้ง User และ Admin (`cid`, `idno`, `user_role`, `role`, `hospital_code`, `hname`, `hosp1`, `personnel_type`, `nname`, `nposit`, `token`) ลงทั้ง `localStorage` และ `sessionStorage` พร้อมห่อหุ้ม `sessionStorage.setItem` ด้วย `try/catch`
    - เพิ่ม `detectAndShowInAppBrowserBanner()`, `openInExternalBrowser()`, และ `copyCurrentSiteUrlForBrowser()`
  - `data70.js`: เพิ่ม `sessionStorage` fallback ใน `getActiveActorCid()` และเพิ่ม hidden `<iframe>` print fallback ใน `printV42ActiveDataset()` เพื่อรองรับ LINE/มือถือที่บล็อก `window.open()`
  - `.antigravityrules`: เพิ่ม **กฎข้อ 10** (`Cache Busting, LINE/In-App Browser Compatibility & User/Admin Session Parity`)
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Engine Check ครบทั้ง 5 ไฟล์ + ทดสอบจำลองปุ่มหลัก 2 ปุ่มทั้ง User และ Admin + ทดสอบตรวจจับ LINE UA ผ่าน 100%
  - ตรวจสอบ Security: `Public IP hits = 0`
  - ตรวจสอบ HTTP `Cache-Control` Header จริงจาก `https://sisaket-payslip.pages.dev/` และทดสอบบัญชีข้าราชการ + พ.ก.ส. บนระบบจริง


---

## #036 — แก้ไขชื่อ `โรงพยาบาลส่งเสริมสุขภาพตำบลบ้านกราม` → `รพ.สต.บ้านกราม` ในไฟล์ส่งออกคำนวณเงินเดือนและฐานข้อมูลทุกตาราง
- **วันที่/เวลา:** 2026-12-25 14:06 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** ตรวจสอบและแก้ไขสาเหตุที่ไฟล์ `755VKรพสต_คำนวณเงินเดือน_2026-12-25_ข้าราชการ_ลูกจ้างประจำ.xlsx` แสดงชื่อเต็ม `โรงพยาบาลส่งเสริมสุขภาพตำบลบ้านกราม` (ลำดับ `sml_seq = 131`, 5 รายการ) ไม่ตรงมาตรฐาน `รพ.สต.` ของ รพ.สต. อื่นๆ
- **สาเหตุที่ตรวจพบ:** บุคลากร 5 รายของ `sml_seq = 131` ถูกบันทึกชื่อหน่วยบริการในตาราง `personnel_data70` และ `person` ด้วยคำนำหน้าเต็ม `"โรงพยาบาลส่งเสริมสุขภาพตำบลบ้านกราม"` แทน `"รพ.สต.บ้านกราม"` และฟังก์ชัน `parseBudgetHnameParts()` ยังไม่ได้แปลงคำนำหน้าเต็มเป็น `รพ.สต.`
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม `normalizeHospitalShortPrefix()` แปลง `โรงพยาบาลส่งเสริมสุขภาพตำบล` → `รพ.สต.` อัตโนมัติใน `save_data70`, `import_data70_batch`, `export_budget_salary_data` และขยาย `standardize_hospital_names_145` ให้ปรับข้อมูลเดิมใน `personnel_data70`, `person`, `manpower_framework`, `temp_maintenance_personnel`, `tb_hospital_profile`
  - `data70.js`: ปรับ `parseBudgetHnameParts()` ให้แปลง `โรงพยาบาลส่งเสริมสุขภาพตำบล` → `รพ.สต.` เสมอในไฟล์ส่งออกคำนวณเงินเดือน
  - `index.html`: อัปเดตเวอร์ชัน Cache Busting เป็น `data70.js?v=20261225i`
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Engine Check ครบทั้ง 5 ไฟล์ + ตรวจสอบ Security (`Public IP hits = 0`)
  - สั่งรัน `standardize_hospital_names_145` บนฐานข้อมูลจริงและยืนยันใน `export_budget_salary_data` ว่า `sml_seq = 131` ทั้ง 5 รายเปลี่ยนเป็น `รพ.สต.บ้านกราม ต.ไพร อ.ขุนหาญ` (`LONG_PREFIX_ROWS = 0`)


---

## #037 — ปรับชื่อมาตรฐาน `รพ.สต.บ้านกระแชง` → `รพ.สต.กระแชง` (`sml_seq = 123`) ครบทั้งโค้ดและฐานข้อมูลทุกตาราง
- **วันที่/เวลา:** 2026-12-25 14:11 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** ปรับชื่อ `รพ.สต.บ้านกระแชง` เป็น `รพ.สต.กระแชง ต.กระแชง อ.กันทรลักษ์` (`sml_seq = 123`) ทั้งใน Master Data และฐานข้อมูลจริงทุกตาราง
- **ไฟล์ที่แก้ไข:**
  - `data70.js`: ปรับ `DATA70_HOSPITALS` ลำดับที่ `123` เป็น `รพ.สต.กระแชง ต.กระแชง อ.กันทรลักษ์` (`short_name: "รพ.สต.กระแชง"`)
  - `functions/api/slip.js`: เพิ่มกฎแปลง `รพ.สต.บ้านกระแชง` → `รพ.สต.กระแชง` ใน `normalizeHospitalShortPrefix()` และ `standardize_hospital_names_145` (ครอบคลุม `personnel_data70`, `person`, `manpower_framework`, `temp_maintenance_personnel`, `tb_hospital_profile`)
  - `index.html`: อัปเดตเวอร์ชัน Cache Busting เป็น `data70.js?v=20261225j`
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Engine Check ครบทั้ง 5 ไฟล์ + ตรวจสอบ Security (`Public IP hits = 0`)
  - สั่งรัน `standardize_hospital_names_145` บนฐานข้อมูลจริงและยืนยันลำดับที่ `123` ทั้ง 4 รายเป็น `รพ.สต.กระแชง ต.กระแชง อ.กันทรลักษ์` ครบทั้งหมด


---

## #038 — ปรับชื่อมาตรฐาน `รพ.สต.บ้านเสลานาก๊อก` → `รพ.สต.บ้านนาก๊อก` (`sml_seq = 57`) ครบทุกตาราง
- **วันที่/เวลา:** 2026-12-25 14:21 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** ปรับชื่อ `รพ.สต.บ้านเสลานาก๊อก` เป็น `รพ.สต.บ้านนาก๊อก ต.ห้วยสำราญ อ.ขุขันธ์` (`sml_seq = 57`) ครบทุกตารางในฐานข้อมูลจริงและกฎแปลงอัตโนมัติ
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่มกฎแปลง `รพ.สต.บ้านเสลานาก๊อก` → `รพ.สต.บ้านนาก๊อก` ใน `normalizeHospitalShortPrefix()` และ `standardize_hospital_names_145` (ครอบคลุม `personnel_data70`, `person`, `manpower_framework`, `temp_maintenance_personnel`, `tb_hospital_profile`)
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Engine Check ครบทั้ง 5 ไฟล์ + ตรวจสอบ Security (`Public IP hits = 0`)
  - สั่งรัน `standardize_hospital_names_145` บนฐานข้อมูลจริงและยืนยันลำดับที่ `57` ทั้ง 6 รายเป็น `รพ.สต.บ้านนาก๊อก ต.ห้วยสำราญ อ.ขุขันธ์` ครบทั้งหมด



---

## #039 — ระบบล้างเลขตำแหน่งอัตโนมัติและคงเป็น "อัตราว่าง" เมื่อเปลี่ยนประเภทบุคลากร 1/2 → 3/4 (ครบทั้ง 3 หน้าต่าง + ล้างข้อมูลตกค้างในฐานข้อมูล)
- **วันที่/เวลา:** 2026-12-25 15:29 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. อัปเดตระบบจัดการเลขตำแหน่งอัตโนมัติครบทั้ง 3 หน้าต่าง (`data70`, `Director Portal`, `กรอบอัตรากำลัง 145 รพ.สต.`) เมื่อมีการเปลี่ยนประเภทบุคลากรจาก `1. ข้าราชการ` หรือ `2. ลูกจ้างประจำ` → `3. พ.ก.ส.` หรือ `4. ลูกจ้างชั่วคราวเงินบำรุง` (ครอบคลุมทุกสิทธิ์ User / Director / Admin / Super Admin) ให้ล้าง `position_no = NULL` ออกจากตัวบุคคลอัตโนมัติ และสร้างแถว `"อัตราว่าง"` คงเลขตำแหน่งเดิมและชื่อตำแหน่งเดิมใน รพ.สต. และกลุ่มงานเดิม พร้อมบันทึก `position_history` ว่า `"ว่างจากการเปลี่ยนประเภทบุคลากรของ [ชื่อ-สกุลเดิม]"`
  2. แสดงข้อความแจ้งเตือนใต้ช่องเลขตำแหน่งทันทีเมื่อเปลี่ยนประเภทจาก 1/2 → 3/4: `"ระบบล้างเลขตำแหน่งเดิมอัตโนมัติ (เลขตำแหน่งเดิมจะถูกเก็บเป็นอัตราว่างเมื่อกดบันทึก)"`
  3. ล้างข้อมูลตกค้างในฐานข้อมูลจริง (แยกเลข `01-0-1(-ถ)-001` ของ `นางสาวนีนาวัจน์ บริษัท` ไปสร้างเป็นแถว `"อัตราว่าง"` ใน `รพ.สต.บ้านหว้าน ต.สำโรงปราสาท อ.ปรางค์กู่` และล้าง `position_no = NULL`)
  4. เพิ่มกฎถาวรต่อยอดจากกฎข้อ 8 ใน `.antigravityrules`
- **ไฟล์ที่แก้ไข:**
  - `index.html`: เพิ่มกล่องแจ้งเตือน `#d70PositionNoAutoClearHint` ใต้ `#d70_position_no`, เพิ่มช่อง `#dirStPersonnelType` + ระดับลูกจ้าง/พ.ก.ส. + กล่องแจ้งเตือน `#dirStPosNoAutoClearHint` ใน Director Portal และอัปเดต `data70.js?v=20261225k`
  - `data70.js`: อัปเกรด `onD70PersonnelTypeChange()`, `populateData70Form()`, `saveData70()`, `selectDirectorStaff()`, เพิ่ม `onDirStaffPersonnelTypeChange()`, อัปเกรด `saveDirectorStaff()`, และเพิ่มการป้องกันไม่ให้ผูกประเภท 3/4 ลงกรอบอัตรากำลังใน `renderManpowerEditor()` / `onMfPersonSearchInput()` / `selectMfPersonForSlot()`
  - `functions/api/slip.js`: เพิ่ม `isStandardCivilOrPermanentPositionNo()`, `inferOriginalPositionFromPosNo()`, `preserveVacantRowForPositionNo()`, อัปเกรด `save_data70`, `director_portal_load`, `director_save_staff`, `save_manpower_framework` (ขยายรองรับ 145+ รพ.สต. และปลดช่องประเภท 3/4 อัตโนมัติ), และเพิ่ม Super Admin Endpoint `fix_type34_mismatched_positions`
  - `.antigravityrules`: ต่อยอดกฎข้อ 8 (Auto-Clear & Preserve Vacant Position on Type Transition)
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Verification ครบทั้ง 5 ไฟล์ (`V8_ALL_5_OK=True`) และ Security Check (`Public IP hits = 0`)
  - รัน `fix_type34_mismatched_positions` บนฐานข้อมูลจริงและตรวจสอบผลสำเร็จ (`นางสาวนีนาวัจน์ บริษัท` `position_no = NULL`, แถว `"อัตราว่าง"` เลข `01-0-1(-ถ)-001` สร้างใน `รพ.สต.บ้านหว้าน` ครบถ้วน, `MISMATCHED_TYPE34_WITH_POS = 0`)



---

## #040 — ระบบตรวจหาและสวม "อัตราว่าง" อัตโนมัติเมื่อเปลี่ยนประเภทบุคลากร 3/4 (พ.ก.ส./ลูกจ้างชั่วคราวฯ) → 1 (ข้าราชการ) ครบทั้ง 3 หน้าต่าง
- **วันที่/เวลา:** 2026-12-25 15:43 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. อัปเดตระบบจัดการเลขตำแหน่งอัตโนมัติครบทั้ง 3 หน้าต่าง (`data70`, `Director Portal`, `กรอบอัตรากำลัง 145 รพ.สต.`) สำหรับกรณีเปลี่ยนประเภทบุคลากรจาก `3. พ.ก.ส.` หรือ `4. ลูกจ้างชั่วคราวเงินบำรุง` → `1. ข้าราชการ` ให้ตรวจหา `"อัตราว่าง"` เฉพาะใน **รพ.สต. เดียวกัน** และ **ตำแหน่ง/รหัส 9 หลักแรกเดียวกัน** (ห้ามข้าม รพ.สต.)
  2. กรณีพบอัตราว่าง: ดึงเลขตำแหน่งมาใส่ในช่อง `position_no` อัตโนมัติ พร้อมแจ้งเตือน `"พบอัตราว่างตำแหน่งนี้ใน รพ.สต. ระบบดึงเลขตำแหน่ง [เลขตำแหน่ง] มาสวมให้อัตโนมัติ"` และเมื่อบันทึกให้สวมแทนแถวอัตราว่าง (ลบแถวอัตราว่างเดิมออกเพื่อป้องกันเลขซ้ำ) พร้อมบันทึก `position_history` ว่า `"บรรจุข้าราชการ (จาก พ.ก.ส./ลูกจ้าง) สวมเลขว่างเดิม"`
  3. กรณีไม่พบอัตราว่าง: ล้างช่องเป็นค่าว่างพร้อมแจ้งเตือน `"ไม่พบอัตราว่างในตำแหน่งนี้ของ รพ.สต. (ระบบจะบันทึกในสถานะรอเลขตำแหน่งต่อท้ายกลุ่มงาน)"`
  4. ปลดล็อกฟิลด์ข้าราชการทั้งหมด (ค่าตอบแทน, เงินประจำตำแหน่ง, พ.ส.ร., ค่าเช่าบ้าน, กบข., ระดับบรรจุครั้งแรก, ค่าเล่าเรียนบุตร 1–3, ประวัติเปลี่ยนตำแหน่ง 1–14) ล้างข้อมูลสัญญาจ้างเดิมอัตโนมัติ และลบออกจากตาราง `temp_maintenance_personnel`
  5. บันทึกกฎถาวรต่อยอดจากกฎข้อ 8 และ `#039` ใน `.antigravityrules`
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: อัปเกรด `findVacantPositionsInHospital` (ดึง `position_history`), ปลดล็อก `check_position_lifecycle` ให้ User ทั่วไปตรวจอัตราว่างเฉพาะ รพ.สต. ตนเองได้, อัปเกรด `save_data70` และ `director_save_staff` สำหรับ `isSwitchingTempToCivil` (สวมอัตราว่าง + ลบแถวอัตราว่างเดิม + ซิงก์ `manpower_framework` + บันทึก `position_history` + ล้างสัญญาจ้างและลบจาก `temp_maintenance_personnel` + Audit Log `TEMP_TO_CIVIL_ASSUME_VACANT` / `TEMP_TO_CIVIL_WAIT_POSNO`)
  - `data70.js`: เพิ่ม `checkAndAutoAssumeVacantOnTempToCivil()`, `checkAndAutoAssumeVacantInDirectorPortal()`, `onDirStaffPositionChange()`, อัปเกรด `onD70PersonnelTypeChange()`, `onD70CurrentPositionChange()`, `onD70HospitalChange()`, `onDirStaffPersonnelTypeChange()`, `saveDirectorStaff()`, และเพิ่มทางลัดเปลี่ยนประเภทเป็นข้าราชการพร้อมสวมเลขว่างใน `selectMfPersonForSlot()` ของหน้ากรอบอัตรากำลัง 145 รพ.สต.
  - `index.html`: ผูก `onchange`/`onblur="onDirStaffPositionChange()"` ที่ `#dirStPosition` และอัปเดต `data70.js?v=20261225l`
  - `.antigravityrules`: เพิ่มกฎ Auto-Assume Same-Hospital Vacant Position on Type 3/4 → 1 ต่อยอดจากกฎข้อ 8
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Verification ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Security Check (`Public IP hits = 0`), และทดสอบ Live API `check_position_lifecycle` ทั้งสิทธิ์ Admin และ User ทั่วไป + Rule #9 ผ่านครบทุกข้อ



---

## #041 — เพิ่มกฎข้อ 11 (Dual-File Report Export Rule - #032) ลงใน `.antigravityrules`
- **วันที่/เวลา:** 2026-12-25 15:57 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** บันทึกกฎถาวร **ข้อ 11: Dual-File Report Export Rule (กฎการแยกรายงานและไฟล์ส่งออกเป็น 2 ไฟล์ตามประเภทบุคลากร - #032)** ต่อท้ายกฎข้อ 10 ใน `.antigravityrules` โดยไม่แก้ไขโค้ดการทำงานของระบบที่ใช้งานถูกต้องอยู่แล้ว
- **ไฟล์ที่แก้ไข:**
  - `.antigravityrules`: เพิ่ม **กฎข้อ 11** ครอบคลุมการแยกไฟล์ส่งออกเป็น 2 ไฟล์ (1. ข้าราชการและลูกจ้างประจำ / 2. พ.ก.ส. และลูกจ้างชั่วคราวเงินบำรุง) ในทุกเมนูส่งออกรายงานหลัก (ส่งออกคำนวณเงินเดือน รพ.สต., กรอบอัตรากำลัง 145 รพ.สต., วางแผนกรอบ ว 42 Simulator), การบังคับรูปแบบเซลล์เป็น Text (`@`) สำหรับ `hoscode` / `cid` / เลขที่บัญชีธนาคาร, และการแสดง `"-"` แทนค่า `NULL`/ค่าว่างตามมาตรฐานกฎข้อ 8
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ `git diff --name-only` ยืนยันแก้ไขเฉพาะ `.antigravityrules` และ `PROMPTS_HISTORY.md` โดยไม่มีการเปลี่ยนแปลงไฟล์โค้ดระบบใดๆ



---

## #042 — จัดระเบียบและอุดช่องโหว่/ความซ้ำซ้อนใน `.antigravityrules` (ข้อ 2, ข้อ 6–7, ข้อ 8, และยืนยันข้อ 11)
- **วันที่/เวลา:** 2026-12-25 15:58 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** ปรับปรุงและจัดระเบียบข้อความใน `.antigravityrules` (โดยไม่แก้ไขโค้ดระบบ) เพื่ออุดช่องโหว่ความเข้าใจและลดความซ้ำซ้อนระหว่างกฎข้อ 2, 6, 7, 8 และคงกฎข้อ 11 ให้สมบูรณ์ 100%
- **ไฟล์ที่แก้ไข:**
  - `.antigravityrules`:
    1. **กฎข้อ 2:** เพิ่มข้อยกเว้นสิทธิ์ **ผอ.รพ.สต. / ผู้รักษาการ ผอ.รพ.สต. (`#009`)** แก้ไขบุคลากร/ข้อมูล รพ.สต. ได้เฉพาะใน รพ.สต. ตนเอง (ตรวจ Bearer Token + `isStaffInDirectorScope` ฝั่ง Server) และสิทธิ์ User ทั่วไปเรียก `check_position_lifecycle` แบบอ่านอย่างเดียวเฉพาะใน รพ.สต. ตนเอง (`#040`)
    2. **กฎข้อ 6 & ข้อ 7:** ยุบรวมรายละเอียดที่ซ้ำซ้อนกันเรื่อง `POSITION_PREFIX_RULES`, `formatPositionNumber`, การสวมอัตราว่างใน รพ.สต. เดียวกัน และสูตร `MAX + 1` ไว้เป็นศูนย์กลางที่กฎข้อ 6 แล้วให้กฎข้อ 7 อ้างอิงข้อ 6 สำหรับ 2 ขั้นตอนรันเลขต่อเนื่อง; พร้อมระบุข้อยกเว้นชัดเจนในข้อ 6 ว่าการกรองตัดแถว `"อัตราว่าง"` ใช้กับรายงานเบิกจ่าย/ทั่วไป **ยกเว้น `Master Audit Report` (`#025`/`#026`)** ที่ส่งออกครบทั้ง 3 กลุ่ม
    3. **กฎข้อ 8:** ปรับข้อความข้อยกเว้น Admin/Super Admin ให้ชัดเจนว่าใช้เฉพาะกรณีบันทึกเลขรหัสอ้างอิงภายในของกลุ่มลูกจ้าง/พ.ก.ส. เท่านั้น **ห้าม** คงเลขรูปแบบข้าราชการ (`55-1-06-...`) หรือลูกจ้างประจำ (`01-0-1(-ถ)-...`) บนตัวบุคคลประเภท 3/4 โดยเด็ดขาด (เมื่อเปลี่ยน 1/2 → 3/4 ทุกสิทธิ์ต้องล้างเป็น `NULL` และแยกเป็นอัตราว่างตาม `#039` เสมอ)
    4. **กฎข้อ 11:** คงกฎ `Dual-File Report Export Rule` แยกส่งออก 2 ไฟล์ตามประเภทบุคลากรครบทั้ง 3 เมนูหลักพร้อมรูปแบบ Text `@` และ `"-"`
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ `git diff --name-only` ยืนยันแก้ไขเฉพาะ `.antigravityrules` และ `PROMPTS_HISTORY.md` (ไม่มีการแก้ไขไฟล์โค้ดระบบใดๆ)



---

## #043 — จัดระเบียบและยกระดับ `.antigravityrules` ครบสมบูรณ์ 100% ทั้ง 18 ข้อ (ข้อ 1–10 ฉบับสมบูรณ์ + เพิ่มข้อ 11–18 จากประวัติ `#001–#040`)
- **วันที่/เวลา:** 2026-12-25 15:59 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** ปรับปรุงและขยายไฟล์กฎมาตรฐาน `.antigravityrules` ให้ครอบคลุมมาตรฐานและกฎการทำงานสำคัญทุกด้านที่พัฒนาในโปรเจกต์ตั้งแต่ `#001` ถึง `#040` รวมทั้งสิ้น **18 ข้อ** (โดยไม่แก้ไขโค้ดระบบที่ทำงานถูกต้องอยู่แล้ว)
- **ไฟล์ที่แก้ไข:**
  - `.antigravityrules`:
    - คงการปรับปรุงกฎข้อ 1–10 (ข้อยกเว้น ผอ.รพ.สต./User ในข้อ 2, ยุบรวมข้อ 6–7 + ข้อยกเว้น Master Audit Report, และย้ำห้ามคงเลขข้าราชการ/ลูกจ้างประจำบนประเภท 3–4 แม้เป็น Admin ในข้อ 8)
    - จัดเรียงและเพิ่มกฎถาวร **ข้อ 11 – ข้อ 18**:
      - ข้อ 11: PDPA CID Masking Rule (`#013`)
      - ข้อ 12: Dual-File Report Export Rule (`#032`)
      - ข้อ 13: Director Portal Scope Lock Rule (`#009`)
      - ข้อ 14: CID Mod-11 Checksum & Anti-Mock Data Rule (`#014`)
      - ข้อ 15: Dynamic 145+ Hospitals & Standard Name Normalization Rule (`#027`, `#028`, `#036–#038`)
      - ข้อ 16: Safe API Fetch & Cloudflare Worker Schema Cache Rule (`#019`)
      - ข้อ 17: ก.จ. ว 42 Workforce Analysis & Master Audit Rule (`#025`, `#026`)
      - ข้อ 18: 4 Personnel Types, 22 PKS Positions & Excel Template Standard (`#004–#007`, `#010`, `#016–#018`)
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบครบทั้ง 18 หัวข้อใน `.antigravityrules` และยืนยัน `git diff --name-only` แก้ไขเฉพาะ `.antigravityrules` และ `PROMPTS_HISTORY.md` โดยไม่มีการเปลี่ยนแปลงโค้ดระบบใดๆ



---

## #044 — ระบบตรวจจับเลขตำแหน่งเดิมจาก สธ. และออกเลขมาตรฐาน `(ถ)` ชั่วคราวอัตโนมัติ (รอแอดมินแก้ไข) + สแกนปรับแก้ฐานข้อมูลจริง 12 รายการ
- **วันที่/เวลา:** 2026-12-25 16:12 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. ตรวจจับข้าราชการถ่ายโอนมาใหม่ (ประเภท 1) ที่มีเลขตำแหน่งเดิมจาก สธ. (เช่น ตัวเลข 4–7 หลักอย่าง `75230` ของ นายเชาวฤทธิ์ บุญลี รพ.สต.นกยูงทอง หรือรหัสที่ไม่มี `(ถ)` ต่อท้าย) ครบทั้ง 4 ช่องทาง (`save_data70`, `director_save_staff`, `import_data70_batch`, `normalize_all_position_numbers`)
  2. เก็บเลขเดิม สธ. ไว้ใน `position_history` ด้วยข้อความ `"[YYYY-MM-DD] ถ่ายโอนมาใหม่ (เลขตำแหน่งเดิม สธ.: [เลขเดิม]) ระบบออกเลขชั่วคราวให้อัตโนมัติ (รอแอดมินตรวจสอบ/แก้ไข)"`, ออกเลขมาตรฐาน `MAX + 1` ที่มี `(ถ)` ต่อท้ายอัตโนมัติ และตั้งสถานะรอแอดมินตรวจสอบจนกว่า Admin/Super Admin จะแก้ไขเป็นเลขคำสั่งจริงหรือกดยืนยันความถูกต้อง
  3. แสดงป้ายสีเหลือง/ส้ม `⚠️ ออกเลขอัตโนมัติ (รอแอดมินแก้ไข)` พร้อม Tooltip เลขเดิม สธ. ในตาราง `data70`, หน้าต่างแก้ไข `data70`, `Director Portal`, และตัวกรอง `AUTO_TEMP_PENDING`
  4. สแกนและปรับแก้ข้อมูลตกค้างในฐานข้อมูลจริงทั้งหมด (12 รายการ รวมถึง `นายเชาวฤทธิ์ บุญลี` เลขเดิม `75230`) และบันทึกกฎถาวรต่อยอดกฎข้อ 6/7 ใน `.antigravityrules`
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม `isLegacyMophPositionNo()`, `parseAutoTempPosStatus()`, `buildLegacyMophHistoryEntry()`, `buildAdminConfirmedPosHistoryEntry()`, อัปเกรด `normalize_all_position_numbers`, `save_data70`, `import_data70_batch`, `director_portal_load`, `director_save_staff`, และตัวกรอง `AUTO_TEMP_PENDING` ใน `list_data70`
  - `index.html`: เพิ่ม `#d70AutoTempPosBanner`, `#dirStAutoTempPosBanner`, ตัวกรอง `AUTO_TEMP_PENDING` ใน `#admD70FilterType`, และอัปเดต `data70.js?v=20261225m`
  - `data70.js`: เพิ่ม `isLegacyMophPositionNo()`, `parseAutoTempPosStatus()`, `renderD70AutoTempPosBanner()`, ป้ายสีเหลือง/ส้ม + Tooltip ในตาราง `data70` และ `Director Portal`, Checkbox ยืนยันเลขสำหรับแอดมิน, และแจ้งเตือนสดเมื่อกรอกเลขเดิม สธ.
  - `.antigravityrules`: เพิ่มข้อย่อยที่ 3 ในกฎข้อ 7 (ต่อยอดกฎข้อ 6/7)
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Security Check (`Public IP hits = 0`), Deploy ขึ้น `https://sisaket-payslip.pages.dev/`, รัน `normalize_all_position_numbers` ปรับแก้ข้าราชการถ่ายโอนเลขเดิม สธ. ครบทั้ง 12 รายการบนฐานข้อมูลจริง และทดสอบตัวกรอง `AUTO_TEMP_PENDING` + Rule #9 ผ่านครบทุกข้อ



---

## #045 — ระบบนำเข้า "กรอบโครงสร้างอัตรากำลังปีงบประมาณ 2570" (145 รพ.สต. | Size S/M/L | Excel/CSV/Word `.docx`/วางข้อความ + Preview เปรียบเทียบกรอบเก่า vs ใหม่)
- **วันที่/เวลา:** 2026-12-25 18:35 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. สร้างระบบนำเข้ากรอบโครงสร้างอัตรากำลังปีงบประมาณ 2570 ในเมนูกรอบอัตรากำลัง 145 รพ.สต. รองรับขนาด **Size S (1+2+2+2 = 7)**, **Size M (1+3+3+5 = 12)**, **Size L (1+3+4+6 = 14)**, แปลงตัวเลขไทย (`๐–๙`) → อารบิกอัตโนมัติ และจับคู่รหัส 5 หลัก (`hoscode`) จาก `chospital.sql`
  2. รองรับการนำเข้า 2 รูปแบบ (อัปโหลด `.xlsx` / `.csv` / เอกสาร Word `.docx` โดยตรง และวางข้อความแผนผังจาก Word/PDF) พร้อมสร้างไฟล์ต้นแบบ `templates/Template_Import_Manpower_2570.xlsx` (Text `@`, ตัวอย่างครบทั้ง 3 ขนาด S/M/L)
  3. ตรวจจับการปรับเปลี่ยนตำแหน่ง/ปรับเกลี่ยกรอบ 2570 (`"ปรับเปลี่ยนจาก ... เลขที่ตำแหน่ง ..."`) ทั้งกรณีเว้นจุดไข่ปลาและกรณีเขียนเลขสายงานเดิมกำกับไว้ชั่วคราว โดยไม่ผูกเลขสายงานเดิมเป็นเลขถาวรของตำแหน่งใหม่ แต่ปรับเป็น `"อัตราว่าง (ปรับเกลี่ยกรอบ 2570 / รอออกเลขตำแหน่งใหม่)"` พร้อมเก็บเลขเดิมใน `position_history`
  4. ตรวจจับเลขตำแหน่ง ผอ.รพ.สต. ที่ปรับแก้ให้ตรงสายงาน (อัปเดตตรงตัว + บันทึก `position_history` โดยไม่สร้างอัตราว่างซ้ำ) และแจ้งเตือนเลขพิมพ์เกินหลัก/รหัส 9 หลักไม่ตรงสายงานพร้อมปุ่มปรับมาตรฐานอัตโนมัติในหน้า Preview เปรียบเทียบ **กรอบเก่า vs กรอบใหม่ 2570**
  5. บันทึกกฎถาวรข้อ 19 ใน `.antigravityrules`
- **ไฟล์ที่สร้าง/แก้ไข:**
  - `templates/Template_Import_Manpower_2570.xlsx` (สร้างใหม่): 3 ชีต (`กรอบ_2570_นำเข้า` ตัวอย่างครบ Size S=7, M=12, L=14 + Text `@` + 6 Dropdowns, `คู่มือ_กรอบ2570`, `ข้อมูลอ้างอิง_145_รพ.สต.` ครบ 145 รหัส 5 หลัก)
  - `functions/api/slip.js`: เพิ่ม `thaiToArabicDigits()`, `get2570WorkGroupBySizeAndOrder()`, `analyze2570PositionNo()`, ขยาย `import_manpower_framework_batch` รองรับ `sml_seq <= 999`, และเพิ่ม Admin Endpoint `action === 'import_manpower_2570'` (Dry-Run Preview เปรียบเทียบกรอบเก่า vs ใหม่ + Commit ภายใต้ Transaction + ซิงก์ ผอ. ปรับเลข & อัตราว่างปรับเกลี่ยลง `personnel_data70` พร้อม `position_history` และ Audit Log `IMPORT_MANPOWER_2570`)
  - `index.html`: เพิ่มปุ่ม `📋 นำเข้ากรอบ 2570 (Excel / Word / วางข้อความ)`, ปุ่ม `📥 ดาวน์โหลดไฟล์ต้นแบบนำเข้ากรอบ 2570 (.xlsx)`, หน้าต่าง `#mfImport2570Modal` (KPI 6 การ์ด, กล่องแจ้งเตือนเลขพิมพ์ผิดพร้อมปุ่มปรับอัตโนมัติ, ตารางเปรียบเทียบกรอบเก่า vs กรอบใหม่ 2570 ไฮไลต์สีแยกสถานะ), และอัปเดต `data70.js?v=20261225n`
  - `data70.js`: เพิ่ม Pure-JS `.docx` Reader (`extractTextFromDocxArrayBuffer`), Multi-Hospital Text/Word Parser (`parseManpower2570DocumentText`), Excel/CSV 2570 Parser (`parseManpower2570SpreadsheetWorkbook`), ระบบ Preview, ปุ่ม Auto-Fix เลขพิมพ์ผิด และ Transactional Commit
  - `.antigravityrules`: เพิ่ม **กฎข้อ 19** (`FY 2570 Manpower Framework Import & Reclassification Standard`)
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ `Template_Import_Manpower_2570.xlsx` ผ่าน Strict OOXML Parse (11 XML files), V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Security Check (`Public IP hits = 0`), และทดสอบ Live Dry-Run API `import_manpower_2570` ครบทุกเคส (เลขไทย, จับคู่ `hoscode`, ปรับเกลี่ย `55-1-06-3601-547(ถ)`, ผอ. `นางเขมจิรา จันทร`, และตรวจจับเลขพิมพ์ผิด `55-01-06-4201-012(ถ)` & `55-1-06-4617-104(ถ)`) ผ่าน 100%



---

## #046 — กฎห้ามลดระดับตำแหน่ง (Non-Downgrade / Preserve Higher Current Rank Rule) ในระบบนำเข้ากรอบโครงสร้างอัตรากำลังปีงบประมาณ 2570
- **วันที่/เวลา:** 2026-12-25 19:33 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. สร้างฟังก์ชันเปรียบเทียบลำดับขั้นความก้าวหน้าของตำแหน่งทั้งสายวิชาการ (`ปฏิบัติการ 1 < ชำนาญการ 2 < ชำนาญการพิเศษ 3 < เชี่ยวชาญ 4 < ทรงคุณวุฒิ 5`) และสายทั่วไป (`ปฏิบัติงาน 1 < ชำนาญงาน 2 < อาวุโส 3 < ทักษะพิเศษ 4`) โดยให้ข้อมูลปัจจุบันในเว็บที่ระบุระดับชัดเจนสูงกว่าระดับกว้าง (`ปก./ชก.`, `ปง./ชง.`) หรือค่าว่างในไฟล์นำเข้าเสมอ
  2. บังคับใช้กฎตัดสินใจอัตโนมัติใน `action=import_manpower_2570` เมื่อพบเลขตำแหน่งเดียวกัน/บุคคลเดียวกันในสายงานเดียวกัน: (1) เว็บสูงกว่า → คงข้อมูลตำแหน่ง/ระดับ/เงินเดือน/สวัสดิการจากเว็บไว้เสมอห้ามเขียนทับ, (2) ไฟล์สูงกว่า → ปรับระดับขึ้นตามไฟล์และบันทึก `position_history`, (3) ปรับเกลี่ยสายงานใหม่ → ปรับเปลี่ยนตามเงื่อนไข Reclassification
  3. แสดงการ์ด KPI `🛡️ คงระดับสูงกว่าจากเว็บ` พร้อมป้าย `"🛡️ คงข้อมูลปัจจุบันจากเว็บ (ระดับสูงกว่าไฟล์นำเข้า)"` และแถบเปรียบเทียบ `"ในเว็บ: [...] vs ในไฟล์: [...]"` ในหน้าต่าง Import Preview
  4. บันทึกกฎถาวรต่อยอดกฎข้อ 19 ใน `.antigravityrules`
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม `getPositionLevelRankInfo()` และ `comparePositionLevels()`, อัปเกรด `import_manpower_2570` ให้เปรียบเทียบระดับระหว่างข้อมูลปัจจุบันในเว็บ (`personnel_data70` / `manpower_framework`) กับไฟล์นำเข้าทั้งช่วง Dry-Run Preview และ Transaction Commit พร้อมบันทึก `position_history` เมื่อปรับระดับสูงขึ้น
  - `index.html`: เพิ่มการ์ด KPI `#mf2570KpiPreserved` (`🛡️ คงระดับสูงกว่าจากเว็บ`) ใน `#mfImport2570Modal` และอัปเดต `data70.js?v=20261225o`
  - `data70.js`: อัปเกรด `renderManpower2570Preview()` แสดงป้าย `"🛡️ คงข้อมูลปัจจุบันจากเว็บ (ระดับสูงกว่าไฟล์นำเข้า)"` + แถบเปรียบเทียบ `"ในเว็บ: ... vs ในไฟล์: ..."` และป้าย `⬆️ ปรับระดับสูงขึ้นตามไฟล์นำเข้า` พร้อมสรุปยอดในกล่องยืนยันนำเข้า
  - `.antigravityrules`: เพิ่ม **Non-Downgrade Rule** ต่อยอดจากกฎข้อ 19
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Security Check (`Public IP hits = 0`), และทดสอบ Live Dry-Run `import_manpower_2570` ทั้งกรณีลดระดับ (`ชำนาญการพิเศษ` vs `ชำนาญการ`), ระดับกว้าง (`ชำนาญการ` vs `ปก./ชก.`), และปรับระดับสูงขึ้น (`ปฏิบัติการ` vs `ชำนาญการ`) ผ่านครบทุกเคส 100%



---

## #047 — กฎยึดถือผู้ครองตำแหน่งปัจจุบันในเว็บเป็นหลัก (Preserve Occupied Slot Rule) ในระบบนำเข้ากรอบโครงสร้างอัตรากำลังปีงบประมาณ 2570
- **วันที่/เวลา:** 2026-12-25 19:46 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. ป้องกันไม่ให้ไฟล์นำเข้ากรอบปีงบ 2570 ที่ระบุชื่อผู้ครองตำแหน่งเป็น `"-ว่าง-"` (หรือว่างเปล่า) ไปเขียนทับ ล้างชื่อ หรือเปลี่ยนบุคลากรตัวจริงที่ครองเลขตำแหน่งนั้นอยู่ใน `personnel_data70` ให้กลายเป็นอัตราว่าง
  2. คงข้อมูลบุคลากรปัจจุบันจากเว็บไว้ครบถ้วน (ชื่อ-สกุล, เลขบัตร 13 หลัก, ตำแหน่ง/ระดับปัจจุบัน, เงินเดือน และสวัสดิการ) โดยอัปเดตเฉพาะกลุ่มงานตามกรอบใหม่ 2570 เท่านั้น
  3. กรณีเลขตำแหน่งนั้นในไฟล์มีหมายเหตุ `"ปรับเปลี่ยนจาก... เป็น..."` แต่ในเว็บมีผู้ครองตัวจริงอยู่แล้ว ให้คงชื่อผู้ครองเดิมไว้เช่นกันพร้อมแสดงแจ้งเตือนให้แอดมินตรวจสอบด้วยตนเอง (ห้ามลบ/ล้างชื่ออัตโนมัติ)
  4. แสดงการ์ด KPI `🛡️ คงผู้ครองจากเว็บ` และป้าย `"🛡️ คงผู้ครองตำแหน่งปัจจุบันจากเว็บ (ในไฟล์ระบุ -ว่าง-)"` พร้อมชื่อ-สกุลผู้ครองปัจจุบันในหน้า Import Preview และบันทึกกฎถาวรต่อยอดกฎข้อ 19 ใน `.antigravityrules`
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: อัปเกรด `import_manpower_2570` ตรวจจับ `realWebIncumbent` จาก `d70ByPosKey` ทั้งกรณีปกติที่ไฟล์ระบุ `-ว่าง-` และกรณีที่ไฟล์ระบุ `ปรับเปลี่ยนจาก...` แต่มีผู้ครองตัวจริงอยู่ในเว็บ (`preserved_occupied_from_web` / `reclass_occupied_conflict`) โดยคงข้อมูลผู้ครองเดิมครบถ้วนและอัปเดตเฉพาะ `work_group` ใน `personnel_data70`
  - `index.html`: เพิ่มการ์ด KPI `#mf2570KpiPreservedOcc` (`🛡️ คงผู้ครองจากเว็บ`) และอัปเดต `data70.js?v=20261225p`
  - `data70.js`: อัปเกรด `renderManpower2570Preview()` แสดงป้าย `"🛡️ คงผู้ครองตำแหน่งปัจจุบันจากเว็บ (ในไฟล์ระบุ -ว่าง-)"`, ชื่อ-สกุลผู้ครองปัจจุบันจากเว็บ, และกล่องแจ้งเตือนกรณีชนกับรายการปรับเกลี่ยตำแหน่ง
  - `.antigravityrules`: เพิ่ม **Preserve Occupied Slot Rule** ต่อยอดในกฎข้อ 19
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Security Check (`Public IP hits = 0`), และทดสอบ Live Dry-Run `import_manpower_2570` ทั้งเคสไฟล์ระบุ `-ว่าง-` ชนผู้ครองตัวจริง และเคสไฟล์ระบุ `ปรับเปลี่ยนจาก...` ชนผู้ครองตัวจริง ผ่าน 100%


---

## #048 — อัปเกรดระบบนำเข้า "กรอบโครงสร้างอัตรากำลังปีงบประมาณ 2570" รองรับ Batch Folder Upload (133+ ไฟล์ .docx/.xlsx/.csv/.pdf) + Batch Summary Preview + Chunked Save
- **วันที่/เวลา:** 2026-12-25 20:05 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** อัปเกรดระบบนำเข้ากรอบโครงสร้างอัตรากำลังปีงบประมาณ 2570 ให้รองรับการอัปโหลดและประมวลผลแบบยกโฟลเดอร์ (Batch Folder Upload) สำหรับกรณีมีเอกสารแยก 133 แห่ง หรือหลายไฟล์พร้อมกัน (`.docx`, `.xlsx`, `.xls`, `.csv`, `.pdf`) พร้อม Progress Bar, หน้าจอ Batch Summary Preview แยก 3 กลุ่มสถานะพร้อมแก้ไขรายแห่ง, บังคับใช้กฎคุ้มครองข้อมูลปัจจุบันครบทุกข้อ (`Non-Downgrade`, `Preserve Occupied`, `Reclassification`, `hoscode` 5 หลัก) โดยอัปเดตเฉพาะ รพ.สต. ที่มีไฟล์ไม่กระทบแห่งอื่นใน 145+ แห่ง, และทยอยส่งบันทึกแบบแบ่งชุด (Chunked Save 12 รพ.สต./Request) เพื่อป้องกัน HTTP 503 Timeout บน Cloudflare Worker
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: อัปเกรด `import_manpower_2570` ให้รองรับ Metadata แบบแบ่งชุด (`batch_id`, `chunk_index`, `chunk_total`, `total_hospitals_in_batch`), ตรวจสอบขนาด Commit Chunk สูงสุดไม่เกิน 25 แห่ง/คำขอ, ส่งคืน `hoscode_missing`, `source_file`, `skipped_invalid_hospitals`, และบันทึกรายชื่อ `sml_seq` ที่อัปเดตเฉพาะกลุ่มลง `admin_audit_log`
  - `index.html`: เพิ่มปุ่ม `📁 เลือกโฟลเดอร์นำเข้ากรอบ 2570 (Batch Folder Upload)` (`webkitdirectory multiple`), พื้นที่ลากวาง `#mf2570DropZone` (รองรับลากโฟลเดอร์/หลายไฟล์), แถบ Progress Bar (`#mf2570ProgressPanel` และ `#mf2570CommitProgressPanel`), ตาราง Batch Summary Preview (`#mf2570BatchSummaryPanel`) พร้อมปุ่มกรอง 3 กลุ่มสถานะ, ปุ่มลองซ้ำชุดที่พลาด `#btnMf2570RetryFailedChunks`, และอัปเดตเวอร์ชัน `data70.js?v=20261225r`
  - `data70.js`: เพิ่ม `MF2570_CHUNK_SIZE = 12`, ตัวอ่านไฟล์ `.pdf` แบบ On-Demand (`ensurePdfJsLoadedFor2570`, `extractTextFromPdfArrayBuffer`), ระบบอ่านโฟลเดอร์/โฟลเดอร์ย่อยและลากวาง (`handleManpower2570FolderSelect`, `handleManpower2570Drop`, `processManpower2570FileList`), จับคู่ชื่อ รพ.สต. จากชื่อไฟล์อัตโนมัติ, ตาราง Batch Summary Preview + ฟอร์มแก้ไขจับคู่ รพ.สต./`hoscode`/ข้อความรายแห่ง (`applyManpower2570FixIssue`, `applyManpower2570FixPreviewHospital`), และระบบ Chunked Dry-Run + Chunked Save Commit + Failed-Chunk Retry (`executeManpower2570CommitChunks`, `retryFailedManpower2570Chunks`)
  - `.antigravityrules`: เพิ่ม **กฎนำเข้าแบบยกโฟลเดอร์และบันทึกแบบแบ่งชุด (`Batch Folder Upload & Chunked Save Rule | #048`)** ใต้ **กฎข้อ 19**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Combined Global Load Check ครบทั้ง 5 ไฟล์ (`V8_ALL_5_OK=True`)
  - ตรวจสอบ Security: `Public IP hits = 0`
  - ทดสอบ Live API `import_manpower_2570` แบบ Chunked Dry-Run + ตรวจสอบ Guardrail เกิน 25 แห่ง/Commit + ทดสอบ Rule #9 Accounts บน `https://sisaket-payslip.pages.dev/` ผ่าน 100%


---

## #049 — อัปเกรดระบบนำเข้ากรอบโครงสร้างอัตรากำลัง 2570 รองรับไฟล์ Microsoft Word (`.docx`) ล้วนแบบยกโฟลเดอร์ (JSZip + Fallback XML Parser, ตัดกรอบเก่าเหลือเฉพาะกรอบใหม่ 2570/2569, ข้ามรูปลายเซ็น)
- **วันที่/เวลา:** 2026-12-25 20:22 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** พัฒนาและอัปเกรดตัวอ่านไฟล์ `.docx` ล้วนแบบยกโฟลเดอร์ (133 รพ.สต.) บนฝั่งหน้าเว็บด้วย `JSZip` (CDN + Native Fallback) เพื่อแตก `word/document.xml` (และ `word/header*.xml`), ข้ามไฟล์ชั่วคราว `~$`, ข้ามรูปลายเซ็น (`w:drawing`/`v:imagedata`/`mc:Fallback`) และบล็อกลงนามท้ายเอกสาร, แปลงเลขไทย `๐–๙`, ตัดส่วน `"กรอบโครงสร้างอัตรากำลังเก่า"` ออกให้ดึงเฉพาะ `"กรอบโครงสร้างอัตรากำลังใหม่"` (รองรับทั้งหัวข้อ `2570` และ `2569`), จับคู่ `ชื่อ รพ.สต. + ตำบล + อำเภอ` → `hoscode` 5 หลัก, ตรวจจับการปรับเกลี่ยแบบจุดไข่ปลา (`……`) และแบบใส่เลขเดิมชั่วคราว, คงกฎ Non-Downgrade + Preserve Occupied + Chunked Save 12 แห่ง/Request และบันทึกกฎถาวร
- **ไฟล์ที่แก้ไข:**
  - `index.html`: เพิ่ม CDN `jszip.min.js` (`defer`), เพิ่มปุ่ม `📘 เลือกโฟลเดอร์ Word (.docx ล้วน — 133 แห่ง)` (`#mf2570DocxFolderInput`, `webkitdirectory multiple accept=".docx"`), และอัปเดตเวอร์ชัน `data70.js?v=20261225s`
  - `data70.js`:
    - เพิ่ม `ensureJsZipLoadedFor2570()`, `extractDocxXmlEntries()`, `extractDocxXmlEntriesNative()`, และ `parseDocxXmlToCleanLines()` (ข้ามรูปลายเซ็น/โลโก้ใน `w:drawing`/`v:imagedata`/`pic:pic`/`a:blip`, ข้าม `mc:Fallback` กันกล่องข้อความแผนผังซ้ำ 2 รอบ, อ่าน `w:txbxContent` และ `word/header*.xml`)
    - เพิ่ม `extractOnlyNewFramework2570Lines()` ตัดส่วน `"กรอบโครงสร้างอัตรากำลังเก่า/เดิม"` ทิ้งทั้งหมด เหลือเฉพาะ `"กรอบโครงสร้างอัตรากำลังใหม่"` (ทั้ง `2570` และ `2569`) พร้อมเก็บหัวข้อ `รพ.สต. + ต. + อ.` ไว้ครบถ้วน
    - อัปเกรด `parseManpower2570DocumentText()` และ `enrich2570EntryFromLine()` รองรับ ตำบล/อำเภอแยกบรรทัด, โควตา 3 กลุ่มงาน, ตาราง Word ที่แยกคอลัมน์ลำดับ, จุดไข่ปลา `……` ในเลขที่ตำแหน่ง, และหยุดอ่านเมื่อพบบล็อก `ลงชื่อ/ผู้ตรวจสอบ/ผู้อนุมัติ`
    - เพิ่ม `handleManpower2570DocxFolderSelect()` สำหรับโหมด `.docx` ล้วน (ข้าม `~$*` อัตโนมัติ)
  - `.antigravityrules`: เพิ่ม **กฎนำเข้าไฟล์ Microsoft Word (`.docx`) ล้วนแบบยกโฟลเดอร์ (`#049`)** ใต้ **กฎข้อ 19**
- **ผลการตรวจสอบ (Verification):**
  - ทดสอบ Parser ใน V8 Engine ด้วยเคสเอกสาร `.docx` จำลองจริง (มีกรอบเก่า+กรอบใหม่ 2569/2570, เลขไทย `๐–๙`, ต./อ.แยกบรรทัด, ตารางแยกคอลัมน์ลำดับ, ปรับเปลี่ยนจาก+จุดไข่ปลา `……`, ผอ.ปรับเลข, บล็อกลงชื่อท้ายเอกสาร) — ตัดกรอบเก่าออก 100%, จับคู่ `hoscode` 5 หลักครบ, และไม่ดึงชื่อผู้ลงนามผิดพลาด
  - ผ่าน V8 Syntax & Combined Global Load Check ครบทั้ง 5 ไฟล์ (`V8_ALL_5_OK=True`), Security (`Public IP hits = 0`), และทดสอบ Live บน `https://sisaket-payslip.pages.dev/` ผ่าน 100%


---

## #050 — แก้ไข HTTP 503 Timeout ในการนำเข้ากรอบโครงสร้างอัตรากำลัง 2570 (ลด Chunk เหลือ 3 รพ.สต./Request + Auto-Retry 3 ครั้ง/1.5 วิ + Backend Batch SELECT/Multi-Row INSERT แก้ N+1 Query)
- **วันที่/เวลา:** 2026-12-26 11:20 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** แก้ไขข้อผิดพลาด `"เซิร์ฟเวอร์ตอบกลับชั่วคราวไม่พร้อมให้บริการ (HTTP 503)"` ในขั้นตอนตรวจสอบเทียบฐานข้อมูล (Preview) และบันทึกข้อมูลของฟีเจอร์นำเข้ากรอบโครงสร้างอัตรากำลังปีงบประมาณ 2570 โดยลดขนาด Chunk ฝั่งหน้าเว็บเหลือ `3` รพ.สต./Request + เพิ่ม Auto-Retry (สูงสุด 3 ครั้ง เว้น 1.5 วินาที พร้อมแสดงสถานะบน Progress Bar ไม่เด้ง Alert ขัดจังหวะ) และแก้ปัญหา N+1 Query + Full-Table Scan ฝั่ง Backend (`slip.js`) ด้วย Batch `SELECT ... WHERE ... IN (...)`, In-Memory Map, Multi-Row `INSERT` และ `_ensuredTablesCache`
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`:
    - เพิ่ม `data70Nullable: false` ใน `_ensuredTablesCache` และข้าม `ensureAdminAuditLogTable` ในโหมด `dry_run`
    - ปรับ `import_manpower_2570` ให้ดึงข้อมูลเฉพาะชุด รพ.สต. ใน Request นั้นด้วย **1 Batch `SELECT`** บน `personnel_data70` (`WHERE sml_seq IN (...) OR cid/fullname/position_no IN (...)`), **1 Batch `SELECT`** บน `manpower_framework` (`WHERE sml_seq IN (...)`), และดึง `person` (`WHERE hoscode IN (...)`) / `tbmain` เฉพาะกรณีมีชื่อที่ยังหาไม่เจอใน `personnel_data70` แทนการดึงทั้งตารางและ Query ในลูป (แก้ N+1 Query 100%)
    - ปรับ Transaction Commit ให้ใช้ Batch `DELETE ... WHERE sml_seq IN (...)`, Batch `UPDATE` เคลียร์ `assigned_cid` ซ้ำข้ามหน่วย, **Multi-Row `INSERT INTO manpower_framework`** เพียง 1 Query เดียว, และค้นหาแถวอัตราว่างเดิมจาก `d70VacantBySeqPosKey` ในหน่วยความจำ
  - `data70.js`: ลด `MF2570_CHUNK_SIZE` จาก `12` เหลือ `3` รพ.สต./Request ทั้ง Preview และ Commit, เพิ่ม `apiPost2570WithRetry()` (Auto-Retry สูงสุด 3 ครั้ง เว้นระยะ `1500 ms` เมื่อพบ HTTP 503/502/504 พร้อมอัปเดตข้อความบน Progress Bar `"กำลังลองเชื่อมต่อชุดที่ X ใหม่ (ครั้งที่ 1/3)..."`) และเชื่อมเข้าทุกจุดเรียก `import_manpower_2570`
  - `index.html`: อัปเดตเวอร์ชัน Cache Busting เป็น `data70.js?v=20261226a`
  - `.antigravityrules`: ต่อยอด **กฎข้อ 16** (และปรับให้สอดคล้องในกฎข้อ 19) เรื่อง Chunk Size = 3 หน่วยบริการ, Auto-Retry 3 ครั้ง/1.5 วินาที, และ Batch Query + Multi-Row INSERT แก้ N+1 Query
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Combined Global Load Check ครบทั้ง 5 ไฟล์ (`V8_ALL_5_OK=True`), Security (`Public IP hits = 0`)
  - ทดสอบ Live Dry-Run `import_manpower_2570` (ชุด 3 รพ.สต.) บน `https://sisaket-payslip.pages.dev/` วัดเวลาตอบกลับจริง (HTTP 200 รวดเร็วไม่เกิด 503) และทดสอบ Rule #9 Accounts ผ่าน 100%


---

## #051 — อัปเกรดตัวอ่านกรอบ 2570 รองรับไฟล์ภาพสแกน (Image-in-DOCX / Scanned PDF + OCR), เคสจัดวางพิเศษ (`รพ.สต.บ้านตาโมกข์` / `รพ.สต.ละลาย`), แยกชื่อกรณี "รักษาการในตำแหน่ง" และ Auto-Heal เลขตำแหน่งพิมพ์ตกหลัก 4 หลักกลาง
- **วันที่/เวลา:** 2026-12-26 13:32 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** อัปเกรดตัวอ่านไฟล์นำเข้ากรอบโครงสร้างอัตรากำลังปีงบประมาณ 2570 ให้รองรับเอกสารจริงกลุ่มที่ยังนำเข้าไม่สำเร็จ (เช่น `รพ.สต.บ้านตาโมกข์ อ.ไพรบึง` และ `รพ.สต.ละลาย อ.กันทรลักษ์`): (1) ตรวจจับ Image-in-DOCX (`word/media/`) และ Scanned PDF/ภาพ พร้อมแจ้งเตือนชัดเจน พรีวิวภาพสแกน ปุ่มรัน OCR ภาษาไทย (`Tesseract.js` On-Demand) และช่องวางข้อความทันที (2) ปรับปรุง Parser รองรับ `"ว่าง"` ไม่มีขีด, สลับบรรทัด `[เลขตำแหน่ง -> (ชื่อ-สกุล ... รักษาการในตำแหน่ง ...)]`, แยกชื่อ-สกุลออกจากตำแหน่ง/รักษาการอัตโนมัติ, `"กลุ่มงาน..."` และ `"๑.ผู้อำนวยการ..."` (3) ซ่อมแซม `"เลข ที่ตำแหน่ง"` และเลขตำแหน่งพิมพ์ตกหลักในกลุ่ม 4 หลักกลาง (`55-1-06-460-016` → `55-1-06-4601-016(ถ)`, `55-1-06-360-139` → `55-1-06-3601-139(ถ)`) อัตโนมัติพร้อมแจ้งเตือนสีเหลืองใน Preview
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม `autoHealMalformed2570PositionNo()` และอัปเกรด `analyze2570PositionNo()` + `import_manpower_2570` ให้เติมหลัก 4 หลักกลางที่พิมพ์ตกอัตโนมัติก่อนจับคู่ DB (Preserve Occupied / Non-Downgrade) พร้อมส่งคำเตือนสีเหลืองให้แอดมินตรวจสอบ
  - `data70.js`:
    - อัปเกรด `extractDocxXmlEntriesNative()`, `extractDocxXmlEntries()`, `extractDocxContentWithMeta()`, และ `extractTextFromPdfArrayBuffer()` ให้ตรวจจับภาพสแกน (`word/media/` / Scanned PDF) และสร้างภาพพรีวิว Data URL
    - เพิ่ม `ensureTesseractLoadedFor2570()` และ `runOcrOnScanned2570Issue()` สำหรับรัน OCR ภาษาไทยบนภาพสแกน และเพิ่มพรีวิวภาพ + ปุ่ม OCR + ช่องวางข้อความทันทีในตาราง Batch Summary Preview
    - เพิ่ม `normalize2570SpacedThaiLabels()`, `extractNameAndActingFrom2570Line()`, และ `autoHealMalformed2570PositionNoClient()` อัปเกรด `parseManpower2570DocumentText()` และ `enrich2570EntryFromLine()` รองรับทุกเคสของ `รพ.สต.บ้านตาโมกข์` และกลุ่ม 11 ไฟล์
  - `index.html`: ขยาย `accept` ให้รองรับ `.png,.jpg,.jpeg,.webp` และอัปเดตเวอร์ชัน Cache Busting เป็น `data70.js?v=20261226b`
  - `.antigravityrules`: เพิ่มกฎรองรับเอกสารสแกน, การแยกชื่อกรณี `"รักษาการในตำแหน่ง"` และ Auto-Heal เลขตำแหน่งพิมพ์ตกหลัก (`#051`) ใต้ **กฎข้อ 19**
- **ผลการตรวจสอบ (Verification):**
  - ทดสอบ Unit Test ใน V8 Engine ด้วยเคสจริง `รพ.สต.บ้านตาโมกข์` (`๑.ผู้อำนวยการ...`, `กลุ่มงานบริหารสาธารณสุข`, `ว่าง` ไม่มีขีด, สลับบรรทัด `[เลข ที่ตำแหน่ง -> (นางสุมนา ในทอง พยาบาลวิชาชีพชำนาญการ รักษาการในตำแหน่ง ผอ.รพ.สต.)]`, `55-1-06-460-016` → `55-1-06-4601-016(ถ)`, `55-1-06-360-139` → `55-1-06-3601-139(ถ)`) ผ่าน 100%
  - ผ่าน V8 Syntax & Combined Global Load Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Security (`Public IP hits = 0`), และทดสอบ Live Auto-Heal Dry-Run + Rule #9 บน `https://sisaket-payslip.pages.dev/` ผ่าน 100%


---

## #052 — อัปเกรดระบบ Auto-OCR Fallback (PDF.js ครึ่งหลัง + Tesseract.js `tha+eng`), ระบบทำความสะอาดชื่อไฟล์จับคู่ `hoscode` 5 หลัก (`31.กรอบโครงสร้าง รพ.สต.บ้านละลาย.pdf`), Inline Editor และกฎข้อ 20
- **วันที่/เวลา:** 2026-12-26 13:50 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** แก้ปัญหาไฟล์เอกสารภาพสแกน (Image-only PDF / Image-in-DOCX เช่น `31.กรอบโครงสร้าง รพ.สต.บ้านละลาย.pdf`) ให้รัน Client-Side OCR อัตโนมัติด้วย PDF.js (เรนเดอร์เฉพาะหน้าครึ่งหลังที่เป็นกรอบใหม่ความละเอียดสูง) + Tesseract.js (`tha+eng`) พร้อมแสดงสถานะบน Progress Bar, ทำความสะอาดชื่อไฟล์ (ตัดคำว่า `กรอบโครงสร้าง`/`ปรับปรุง`/`ใหม่`/ปี พ.ศ./เลขลำดับนำหน้า) เพื่อจับคู่ `hoscode` 5 หลักกับ `chospital_sisaket.js` อัตโนมัติ, เพิ่มปุ่ม `📋 วางข้อความแผนผัง 2570` + `🔎 รัน OCR อ่านภาพสแกนนี้อีกครั้ง` ใน Inline Editor และบันทึกเป็นกฎถาวรข้อ 20 ใน `.antigravityrules`
- **ไฟล์ที่แก้ไข:**
  - `data70.js`:
    - เพิ่ม `clean2570HospitalFilename()` ตัดคำฟุ่มเฟือย (`กรอบโครงสร้าง`, `ปรับปรุง`, `ใหม่`, `2570`, `2569`, เลขลำดับนำหน้า, นามสกุลไฟล์) และอัปเกรด `resolve2570HospitalMeta()` ให้รองรับการเทียบคำว่า `"บ้าน..."` (`บ้านละลาย` ↔ `ละลาย`) พร้อมจับคู่ `hoscode` 5 หลักกับ `DATA70_HOSPITALS` + `chospital_sisaket.js` อัตโนมัติ
    - อัปเกรด `extractTextFromPdfArrayBuffer()` และ `extractDocxContentWithMeta()` ใช้เกณฑ์ข้อความ `< 50` ตัวอักษร เรนเดอร์/เลือกเฉพาะหน้าครึ่งหลัง (กรอบใหม่) ความละเอียดสูง (`scale: 2.0`), เพิ่ม `runClientOcrOnDataUrls2570()` และเชื่อมเข้า `processManpower2570FileList()` ให้รัน Auto-OCR อัตโนมัติพร้อมอัปเดต Progress Bar (`"🔎 กำลังอ่านข้อความจากภาพสแกน (OCR): ..."`), ส่งข้อความที่ได้เข้า Parser ทันทีโดยไม่หยุดทำงาน
    - เพิ่ม `pasteClipboardTo2570Editor()` และ `runOcrOnPreviewHospital2570()` พร้อมอัปเกรดทั้ง Issue Inline Editor และ Preview Inline Editor ให้มีปุ่ม `📋 วางข้อความแผนผัง 2570`, ปุ่ม `🔎 รัน OCR อ่านภาพสแกนนี้อีกครั้ง`, พรีวิวภาพสแกน และช่องข้อความสำหรับกรณี OCR ได้จำนวนอัตราไม่ครบเกณฑ์
  - `index.html`: อัปเดตเวอร์ชัน Cache Busting เป็น `data70.js?v=20261226d`
  - `.antigravityrules`: เพิ่ม **กฎข้อ 20 (`Mandatory Client-Side OCR Fallback & Filename Hospital Lookup Rule - #052`)**
- **ผลการตรวจสอบ (Verification):**
  - ทดสอบ V8 Unit Test เคส `"31.กรอบโครงสร้าง รพ.สต.บ้านละลาย.pdf"`, `"117_ปรับปรุงกรอบโครงสร้างอัตรากำลังใหม่ ปีงบประมาณ 2570 รพ.สต.บ้านท่าคล้อ.docx"`, `"78.กรอบโครงสร้าง 2569 รพ.สต.บ้านตาโมกข์ อ.ไพรบึง.pdf"` ยืนยันสกัดชื่อ รพ.สต. สะอาด 100% และจับคู่ `sml_seq` + `hoscode` 5 หลักครบทุกไฟล์
  - ผ่าน V8 Syntax & Combined Global Load Check ครบทั้ง 5 ไฟล์ (`V8_ALL_5_OK=True`), Security (`Public IP hits = 0`), และทดสอบ Live + Rule #9 บน `https://sisaket-payslip.pages.dev/` ผ่าน 100%


---

## #053 — อัปเกรดระบบอ่านไฟล์ `.docx` ที่มีรูปภาพตารางฝังใน `word/media/*` (Hybrid Image-in-DOCX Auto-OCR เช่น `78.กรอบอัตรากำลัง รพ.สต.บ้านตาโมกข์ ปีงบ2570.docx`) + ปุ่ม `"📷 อ่านภาพสแกนในไฟล์นี้ (OCR)"`
- **วันที่/เวลา:** 2026-12-26 14:00 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** แก้ปัญหาไฟล์ `.docx` ที่มีข้อความเฉพาะส่วนหัวและลายเซ็นแต่ตัวตารางเป็นรูปภาพฝังใน `word/media/` (เช่น `78.กรอบอัตรากำลัง รพ.สต.บ้านตาโมกข์ ปีงบ2570.docx`): (1) ตรวจจับอัตโนมัติเมื่อข้อความใน `word/document.xml` น้อยกว่า `150` ตัวอักษร หรือไม่พบลำดับตำแหน่ง `1, 2, 3...` แต่มีภาพใน `word/media/` แล้วคัดเลือกภาพตารางขนาดใหญ่ (หรือครึ่งหลังของภาพใหญ่) ส่งเข้า `Tesseract.js` (`tha+eng`) ประกอบรวมกับข้อความ Text ส่วนหัวเข้าสู่ Parser อัตโนมัติ (2) เพิ่มปุ่ม `"📷 อ่านภาพสแกนในไฟล์นี้ (OCR)"` ในหน้าต่างแก้ไขรายไฟล์ที่อ่านไม่สำเร็จ (3) ต่อยอดกฎข้อ 20 ใน `.antigravityrules`, อัปเดต Cache Busting และบันทึกประวัติ
- **ไฟล์ที่แก้ไข:**
  - `data70.js`:
    - เพิ่ม `has2570SlotLinesInText()` และอัปเกรด `extractDocxContentWithMeta()` ให้ตรวจจับกรณี `mediaImageCount > 0 && (bodyTextCompact.length < 150 || !hasSlotLines)` (พร้อม Fallback หาก Parser ได้ 0 แถว)
    - อัปเกรด `getMediaPreviewDataUrls()` ในทั้ง `JSZip` และ `NativeZip` ให้คัดแยกภาพตารางขนาดใหญ่ (`>= 25 KB` / `>= 35%` ของภาพใหญ่สุด) ออกจากโลโก้/ลายเซ็นขนาดเล็ก และเลือกครึ่งหลังหากมีภาพใหญ่ >= 2 ภาพ
    - อัปเกรด `processManpower2570FileList()` ให้ประกอบข้อความ Text ส่วนหัว (`baseDocText`) รวมกับข้อความ OCR อัตโนมัติ และอัปเกรดปุ่มในหน้าต่างแก้ไขรายไฟล์ให้แสดง **`📷 อ่านภาพสแกนในไฟล์นี้ (OCR)`** สำหรับทุกไฟล์ที่อ่านไม่สำเร็จแต่มีภาพฝังอยู่
  - `index.html`: อัปเดตเวอร์ชัน Cache Busting เป็น `data70.js?v=20261226e`
  - `.antigravityrules`: ต่อยอด **กฎข้อ 20** เพิ่มเงื่อนไข Hybrid Image-in-DOCX (`< 150` ตัวอักษร หรือไม่พบลำดับตำแหน่ง) และปุ่ม `📷 อ่านภาพสแกนในไฟล์นี้ (OCR)`
- **ผลการตรวจสอบ (Verification):**
  - ทดสอบ V8 Unit Test เคส `78.กรอบอัตรากำลัง รพ.สต.บ้านตาโมกข์ ปีงบ2570.docx` (ข้อความเฉพาะหัวกระดาษ+ลายเซ็น > 50 ตัวอักษร ไม่มีลำดับตำแหน่ง 1,2,3...) ยืนยัน `has2570SlotLinesInText === false` (ทริกเกอร์ Auto-OCR อัตโนมัติ) และ `clean2570HospitalFilename` + `resolve2570HospitalMeta` จับคู่ `sml_seq=78` / `hoscode=03332` แม่นยำ 100%
  - ผ่าน V8 Syntax & Combined Global Load Check ครบทั้ง 5 ไฟล์ (`V8_ALL_5_OK=True`), Security (`Public IP hits = 0`), และทดสอบ Live + Rule #9 บน `https://sisaket-payslip.pages.dev/` ผ่าน 100%


---

## #054 — แก้ไขความไม่สอดคล้องกันระหว่างหน้า `data70` กับหน้า `Manpower Framework (145 รพ.สต.)` (Single Source of Truth + Bidirectional Sync + DOCX Deduplicate/Order-to-Workgroup Mapping + ปุ่มซิงค์ 100% + ซิงค์ฐานข้อมูลจริง 3 รพ.สต. + กฎข้อ 21)
- **วันที่/เวลา:** 2026-12-26 14:38 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** แก้ไขปัญหาข้อมูลไม่สอดคล้องกันระหว่างหน้าจัดการฐานข้อมูลบุคลากร (`personnel_data70`) กับหน้าวางแผนเปลี่ยนกรอบอัตรากำลัง (`manpower_framework`) หลังนำเข้ากรอบ 2570 (เช่น `รพ.สต.บ้านกลาง` ขนาด S=7, `รพ.สต.บ้านหนองคู` ขนาด M=12, `รพ.สต.บ้านผักแพว` ขนาด L=14) ที่เกิด ผอ.รพ.สต. ซ้ำ 2 แถว, ทุกตำแหน่งถูกเทลงกลุ่มเวชปฏิบัติครอบครัวจากตาราง Word 3 คอลัมน์, และแถวอัตราว่างไม่ครบตรงกันทั้ง 2 ตาราง พร้อมเพิ่มปุ่มซิงค์ 100%, ซิงค์แก้ไขข้อมูลจริงทั้ง 3 แห่ง และบันทึกกฎถาวรข้อ 21
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`:
    - อัปเกรด `get_manpower_framework` ให้ผูกข้อมูลล่าสุดจาก `personnel_data70` ตาม `position_no`/`assigned_cid`, บังคับ ผอ.รพ.สต. สูงสุด 1 แถว, ป้องกันผูกคนซ้ำ 2 ช่อง, และส่งคืน `sync_status`
    - อัปเกรด `import_manpower_2570` ให้ Deduplicate ช่องซ้ำ + บังคับ ผอ.รพ.สต. 1 อัตรา + Map กลุ่มงานตามเลขลำดับข้อ (`S=1..6`, `M=1..11`, `L=1..13`), และซิงค์ทั้ง 2 ตารางพร้อมกันใน Transaction เดียว (รวมแถว `"อัตราว่าง"` ปกติให้ครบ S/M/L และลบแถว `VAC%` ซ้ำซ้อนส่วนเกิน)
    - เพิ่ม Admin Endpoint `action=sync_manpower_from_data70` สำหรับล้างโครงสร้างค้าง/ซ้ำซ้อนและสร้างใหม่ให้ตรงกัน 100% ทั้ง `personnel_data70` และ `manpower_framework` (รองรับรายแห่งและแบบกลุ่ม พร้อมบันทึก Audit Log)
  - `data70.js`:
    - อัปเกรด `parseManpower2570DocumentText()` ให้ Deduplicate เลขลำดับข้อจากเซลล์ Word ซ้ำ, บังคับ ผอ.รพ.สต. 1 อัตรา, และ Map กลุ่มงานตามเลขลำดับข้อ `1..6` / `1..11` / `1..13` 100%
    - เพิ่มฟังก์ชัน `syncCurrentManpowerFromData70()` เชื่อมกับปุ่มซิงค์ในหน้า Manpower Framework
  - `index.html`: เพิ่มปุ่ม `🔄 ซิงค์ข้อมูลจาก data70 ให้ตรงกัน 100%` (`#btnMfSyncFromData70`) ในหน้า `#manpowerFrameworkModal` และอัปเดตเวอร์ชันเป็น `data70.js?v=20261226f`
  - `.antigravityrules`: เพิ่ม **กฎข้อ 21 (`Single Source of Truth & Two-Menu Sync Rule - #054`)**
- **ผลการตรวจสอบและซิงค์ฐานข้อมูลจริง (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), V8 Unit Test เคสตาราง 3 คอลัมน์ + เซลล์ซ้ำ 2 รอบ (`DOCX_ORDER_DEDUP_PASSED=True`), Security (`Public IP hits = 0`)
  - สั่งรัน `sync_manpower_from_data70` บนฐานข้อมูลจริงและยืนยันความตรงกัน 100% (`is_synced = True`) ทั้ง 3 แห่ง:
    - `sml_seq=1` `รพ.สต.บ้านกลาง` (S=7): 4 คนครอง + 3 อัตราว่าง (`55-1-06-3601-007(ถ)`, `55-1-06-4201-128(ถ)`, `55-1-06-3617-001(ถ)`) = 7/7 ตรงกันทั้ง 2 เมนู
    - `sml_seq=16` `รพ.สต.บ้านหนองคู` (M=12): 7 คนครอง + 5 อัตราว่าง = 12/12 (ลบ VAC ผอ. ซ้ำ 2 แถวแล้ว) ตรงกันทั้ง 2 เมนู
    - `sml_seq=109` `รพ.สต.บ้านผักแพว` (L=14): 6 คนครอง + 8 อัตราว่าง = 14/14 (ลบ ผอ. ซ้ำและ VAC ซ้ำแล้ว) ตรงกันทั้ง 2 เมนู



---

## #055 — อัปเดตตัวเลือกโฟลเดอร์นำเข้ากรอบ 2570 รองรับ `.docx`, `.doc`, `.pdf` + แถบสรุป "ไฟล์ที่ถูกข้าม/ไม่รองรับ (Skipped Files)" ด้านบนสุด
- **วันที่/เวลา:** 2026-12-26 14:55 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** อัปเดตปุ่ม/ตัวเลือกไฟล์ในฟังก์ชัน "เลือกโฟลเดอร์นำเข้ากรอบ 2570" ให้รองรับทั้ง `.docx`, `.doc` และ `.pdf` พร้อมสร้างแถบสรุปรายการ "ไฟล์ที่ถูกข้าม/ไม่รองรับ (Skipped Files)" แสดงไว้ด้านบนสุดของหน้า Preview เพื่อให้แอดมินเห็นทันทีว่าในโฟลเดอร์ที่เลือกมีไฟล์ใดถูกข้ามและเพราะสาเหตุใด (นามสกุล `.doc` เก่า, ไฟล์ขยะระบบ `~$`/`Thumbs.db`/`.DS_Store`, นามสกุลไม่รองรับ, ไฟล์ว่าง 0 B, หรือ `hoscode` ซ้ำกัน)
- **ไฟล์ที่แก้ไข:**
  - `index.html`:
    - อัปเดต `#mf2570DocxFolderInput` เป็น `accept=".docx,.doc,.pdf"` และปรับป้ายปุ่มเป็น `📘 เลือกโฟลเดอร์นำเข้ากรอบ 2570 (.docx / .doc / .pdf)` พร้อมอัปเดต `#mf2570FileInput` ให้รองรับ `.doc` ด้วย
    - เพิ่มกล่อง `#mf2570SkippedFilesBanner` ด้านบนสุดของ `#mf2570PreviewSection` และเพิ่มการ์ด KPI `#mf2570KpiSkipped` (`⏭️ ไฟล์ที่ถูกข้าม`)
    - อัปเดตเลข Cache Busting เป็น `data70.js?v=20261226g`
  - `data70.js`:
    - เพิ่ม `extractLegacyDocContentWithMeta()` สำหรับตรวจสอบไฟล์ `.doc` (รองรับ `.docx` เปลี่ยนนามสกุล `PK`, RTF, HTML/WordML และลองสกัด UTF-16LE ภาษาไทยจาก OLE2 Binary; หากเป็น Word 97–2003 Binary ที่อ่านตารางไม่สมบูรณ์จะบันทึกเข้า `skippedFiles` หมวด `legacy_doc` พร้อมปุ่ม `✏️ วางข้อความแทน`)
    - เพิ่ม `classify2570InputFile()` แยกประเภทไฟล์ที่ถูกข้ามชัดเจน (`system_junk`, `empty_file`, `unsupported_ext`) และอัปเกรด `processManpower2570FileList()` ให้ตรวจจับ `duplicate_hoscode` เมื่อมีหลายไฟล์ในโฟลเดอร์ชน `sml_seq`/`hoscode` เดียวกัน (เลือกไฟล์ที่ครบอัตราและสกุลไฟล์ดีกว่า พร้อมบันทึกไฟล์ซ้ำที่ถูกข้ามลง `skippedFiles`)
    - เพิ่ม `renderManpower2570SkippedFilesBanner()`, `setManpower2570SkippedFilter()`, `toggleManpower2570SkippedPanel()`, `copyManpower2570SkippedList()` และ `promoteSkippedDocToIssue()` แสดงตัวกรองแยกหมวดสาเหตุ, ตารางรายชื่อไฟล์พร้อมเหตุผลและคำแนะนำ, และปุ่มคัดลอกรายชื่อ
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบทั้ง 5 ไฟล์, Unit Test การจำแนกไฟล์ `.docx`/`.doc`/`.pdf` + ไฟล์ขยะระบบ + `.doc` เก่า + `hoscode` ซ้ำ, Security (`Public IP hits = 0`), Deploy ขึ้น Cloudflare Pages และตรวจสอบหน้าเว็บจริง + Rule #9 ผ่าน 100%


---

## #056 — อัปเกรดปุ่ม "เลือกโฟลเดอร์นำเข้ากรอบ 2570 (Batch Folder Upload)" รองรับทุกนามสกุลปนกัน (`.docx/.doc/.xlsx/.xls/.csv/.pdf`) + แจ้งเตือนไฟล์บีบอัด `.rar/.zip`
- **วันที่/เวลา:** 2026-12-26 15:35 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** อัปเกรดปุ่มเลือกโฟลเดอร์นำเข้ากรอบ 2570 ให้รองรับไฟล์ปนหลายนามสกุลในโฟลเดอร์เดียวกันพร้อมกัน (`.docx`, `.doc`, `.xlsx`, `.xls`, `.csv`, `.pdf`) แสดงแถบสรุป "ไฟล์ที่ถูกข้าม/ไม่รองรับ (Skipped Files)" ด้านบนสุด (`.doc` เก่า, ไฟล์ขยะระบบ, `hoscode` ซ้ำ, ไฟล์ว่าง) และแจ้งเตือนชัดเจนเมื่อพบไฟล์บีบอัด `.rar` / `.zip` ให้แตกไฟล์ก่อนอัปโหลด
- **ไฟล์ที่แก้ไข:**
  - `index.html`:
    - อัปเดต `#mf2570DocxFolderInput` เป็น `accept=".docx,.doc,.xlsx,.xls,.csv,.pdf"` และปรับป้ายปุ่มเป็น `📁 เลือกโฟลเดอร์นำเข้ากรอบ 2570 (Batch Folder Upload: .docx/.doc/.xlsx/.xls/.csv/.pdf)`
    - อัปเดตคำอธิบาย, tooltip ของ `#mf2570KpiSkipped` และขยับ Cache Busting เป็น `data70.js?v=20261226h`
  - `data70.js`:
    - อัปเกรด `handleManpower2570DocxFolderSelect()` ให้ใช้ `folderMode: 'all'` เพื่ออ่านไฟล์ `.docx`, `.doc`, `.xlsx`, `.xls`, `.csv`, `.pdf` (และภาพสแกน) ที่ปนอยู่ในโฟลเดอร์เดียวกันพร้อมกัน
    - เพิ่มหมวด `archive_file` (`📦 ไฟล์บีบอัด (.rar/.zip)`) ใน `classify2570InputFile()` รองรับ `.rar`, `.zip`, `.7z`, `.tar`, `.gz`
    - เพิ่มการแจ้งเตือน `alert()` ทันทีและกล่องแจ้งเตือนสีแดงเด่นชัดด้านบนสุดใน `renderManpower2570SkippedFilesBanner()` เมื่อพบไฟล์ `.rar` / `.zip` ให้แตกไฟล์ก่อนอัปโหลด พร้อมตัวกรองแยกหมวด `📦 ไฟล์บีบอัด .rar/.zip`
    - เพิ่มตัวถอดรหัสภาษาไทย UTF-8 / Windows-874 สำหรับ `.csv` และ Fallback อ่าน Excel/CSV แบบแผนผังข้อความผ่าน `parseManpower2570DocumentText()` เมื่อไม่ตรงโครงสร้างคอลัมน์ Template
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Unit Test 14 กรณี (`.docx/.doc/.xlsx/.xls/.csv/.pdf`, `.rar/.zip/.7z`, `~$`/`Thumbs.db`/`.DS_Store`, ไฟล์ว่าง, นามสกุลไม่รองรับ + alert & banner ไฟล์บีบอัด) ผ่าน 100%, Security (`PUBLIC_IP_HITS=0`), Deploy ขึ้น Cloudflare Pages และตรวจเว็บจริง + Rule #9 ผ่านครบ


---

## #057 — ยึดฐานข้อมูลปัจจุบันบนเว็บ (`personnel_data70`) เป็นหลัก 100% (Web-First Single Source of Truth) + โหมดข้อมูลเสริมกรอบ 2570 + ล้างเลขจำลอง `55-1-06-xxxx-xxx` ทั้งระบบ
- **วันที่/เวลา:** 2026-12-26 16:05 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** ปรับหลักการทำงานระหว่างหน้า `data70` และหน้า `Manpower Framework (145 รพ.สต.)` ให้ยึดฐานข้อมูลจริงใน `personnel_data70` (ประเภท 1 ข้าราชการ, ประเภท 2 ลูกจ้างประจำ และแถว `"อัตราว่าง"` ที่มีเลขตำแหน่งจริง) เป็นหลัก 100% ยกเลิกการสร้างแถวอัตราว่างจำลอง (`55-1-06-xxxx-xxx (ถ)` / `รอออกเลขตำแหน่งใหม่`) ใช้ไฟล์นำเข้ากรอบ 2570 เป็นเพียงข้อมูลเสริมสำหรับจัดกลุ่มงาน, อัปเดตเฉพาะอัตราว่างที่มีเลขจริงที่ปรับเปลี่ยนตำแหน่ง และคงระดับสูงกว่าจากเว็บ พร้อมล้างข้อมูลจำลองที่ค้างอยู่ในฐานข้อมูลจริงทั้งระบบและบันทึกกฎข้อ 22 ใน `.antigravityrules`
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`:
    - เพิ่ม `isDummyOrPendingPositionNo()` และ `buildWebFirstSlotsForHospital()` เป็นแหล่งข้อมูลจริงหนึ่งเดียวแบบ Web-First 100% จาก `personnel_data70`
    - ปรับ `get_manpower_framework` ให้สร้างรายการช่องแสดงผลแบบ 1-ต่อ-1 จาก `personnel_data70` โดยใช้ `manpower_framework` เป็นเพียง Metadata Overlay และตัดแถวจำลอง `xxxx-xxx`/`รอออกเลขตำแหน่งใหม่` ออกทั้งหมด
    - ปรับ `sync_manpower_from_data70` และเพิ่ม `cleanup_dummy_vacant_all` สำหรับล้างแถวอัตราว่างจำลอง/เลขหลอกออกจากทั้ง `personnel_data70` และ `manpower_framework` แล้วซิงค์ 1-ต่อ-1 ครบทุก รพ.สต.
    - ปรับ `save_manpower_framework` ไม่ให้บันทึกแถวอัตราว่างจำลองที่ไม่มีเลขตำแหน่งจริง
    - ปรับ `import_manpower_2570` เป็นโหมด Supplementary Data 100% (ห้าม `INSERT` แถวใหม่เข้า `personnel_data70`, ข้ามแถวว่างจากไฟล์ที่ไม่มีใน `data70` พร้อมรายงาน `ignored_file_vacant_count`, ทำหน้าที่จัดกลุ่มงาน, อัปเดตเฉพาะอัตราว่างจริงที่ปรับเปลี่ยนตำแหน่งพร้อมเก็บประวัติลง `position_history`, คงผู้ครองเดิม และคงระดับสูงกว่าจากเว็บ)
  - `data70.js`:
    - เพิ่ม `isDummyOrPendingPositionNoClient()` และปรับ `buildStandardDraftSlotsForHospital()` เป็น Web-First 100% (ไม่สร้างช่องว่างจำลองจาก `MF_SIZE_TEMPLATES`)
    - เปลี่ยน placeholder ช่องเลขตำแหน่งใน `renderManpowerEditor()` จาก `55-1-06-xxxx-xxx (ถ)` เป็น `เลขตำแหน่งจริง เช่น 55-1-06-3601-001(ถ)`
    - อัปเดต `syncCurrentManpowerFromData70()`, `renderManpower2570Preview()`, `renderManpower2570DetailCards()` และ `commitManpower2570Import()` แสดงแบนเนอร์โหมด Web-First และจำนวนแถวว่างจากไฟล์ที่ถูกข้าม
  - `index.html`: อัปเดตข้อความอธิบายโหมด Web-First ใน `#mfImport2570Modal` และขยับ Cache Busting เป็น `data70.js?v=20261226i`
  - `.antigravityrules`: เพิ่มกฎถาวร **ข้อ 22 (`Web-First Source of Truth & Supplementary Import Rule - #057`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Unit Test โหมด Web-First (`WEB_FIRST_UNIT_TESTS_OK=True`), Security (`Public IP hits = 0`), Push ขึ้น GitHub (`origin/main`), และรัน `cleanup_dummy_vacant_all` ล้างเลขจำลอง `55-1-06-xxxx-xxx`/`รอออกเลขตำแหน่งใหม่` และซิงค์ Web-First ครบทุก รพ.สต. บนฐานข้อมูลจริงเรียบร้อยแล้ว


---

## #058 — แก้ไขตัวอ่านไฟล์ `.docx` ตาราง 3 คอลัมน์แนวนอน, ปกป้องกลุ่มงาน ผอ.รพ.สต. และซิงค์อัตราว่างที่มีเลขตำแหน่งจริง 12 หลักให้ตรงกับไฟล์นำเข้าครบทั้ง 2 เมนู
- **วันที่/เวลา:** 2026-12-26 16:48 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** แก้ไขปัญหาที่นำเข้าไฟล์ `.docx` กรอบโครงสร้างอัตรากำลัง 2570 (เช่น รพ.สต.บ้านกลาง ขนาด S = 7 อัตรา) แล้วข้อมูลในหน้า `data70` และหน้า `Manpower Framework` ไม่ตรงกับไฟล์ที่นำเข้า (กลุ่มงานสลับ: นายเมธีหลุดจาก ผอ.รพ.สต. ไปอยู่กลุ่มเวชปฏิบัติฯ, นางนัยนาไปอยู่กลุ่มบริหารฯ และอัตราว่างที่มีเลขตำแหน่งจริง 3 ตำแหน่งหายไปเหลือแค่ 4 อัตรา) พร้อมสร้างกฎถาวรป้องกันไม่ให้เกิดซ้ำอีก
- **สาเหตุที่ตรวจพบ:**
  1. ไฟล์ `.docx` มี 2 หน้า (`2569` และ `2570`) โดยไม่มีคำว่า `"เก่า"`, จัดวาง 3 คอลัมน์แนวนอนด้วย `<w:tab/>` (`1./3./5.` และ `2./4./6.` อยู่บรรทัดเดียวกัน), และมีเลขตำแหน่งตัดขึ้นบรรทัดใหม่ตรงขีด (`55-1-06-3617-\n107(ถ)`, `55-1-06-3602-\n008(ถ)`) รวมถึงเลขพิมพ์เกินหลัก `55-01-06-4201-128(ถ)`
  2. โหมด `#057` ข้ามแถวอัตราว่างทั้งหมดจากไฟล์แม้จะมีเลขตำแหน่งจริง 12 หลัก ทำให้ยอดอัตราว่างจริง 3 ตำแหน่งในไฟล์ (`55-1-06-3601-007(ถ)`, `55-1-06-4201-128(ถ)`, `55-1-06-3617-001(ถ)`) ไม่ถูกซิงค์เข้าทั้ง 2 เมนู
- **ไฟล์ที่แก้ไข:**
  - `data70.js`:
    - คงตัวคั่น `\t` ใน `parseDocxXmlToCleanLines()` และเพิ่ม `deinterleaveMultiColumn2570Lines()` รวมเลขตำแหน่งที่ตัดบรรทัดตรงขีด + แยกคอลัมน์แนวนอน 2–3 คอลัมน์ (รองรับทั้งแบบมี `\t` และช่องว่างล้วน)
    - อัปเกรด `extractOnlyNewFramework2570Lines()` ให้ตัดบล็อกปี `2569` เมื่อมีหัวข้อ `2570` ในไฟล์เดียวกัน, แก้ Regex หยุดลายเซ็นไม่ให้ใช้ `\b` กับอักษรไทย, และเพิ่ม Auto-Heal `55-01-06-XXXX-XXX(ถ)` → `55-1-06-XXXX-XXX(ถ)` ใน `autoHealMalformed2570PositionNoClient()`
  - `functions/api/slip.js`:
    - เพิ่ม Auto-Heal `55-01-06-...` ใน `autoHealMalformed2570PositionNo()` และเพิ่ม `isValidOfficialPositionNo()`
    - เพิ่ม Director Protection Guard ใน `import_manpower_2570` ป้องกันการลดชั้น `ผอ.รพ.สต.` เดิมออกหากไฟล์ไม่ได้ระบุ ผอ. คนอื่น
    - ซิงค์รายการอัตราว่างที่มีเลขตำแหน่งจริง 12 หลัก (`isValidOfficialPositionNo`) จากไฟล์กรอบ 2570 ลงทั้ง `personnel_data70` และ `manpower_framework` พร้อมกันใน Transaction เดียว (ยังคงห้ามสร้างแถวเลขหลอก `55-1-06-xxxx-xxx` / `รอออกเลขตำแหน่งใหม่` เด็ดขาด)
  - `index.html`: อัปเดต Cache Busting เป็น `data70.js?v=20261226j`
  - `.antigravityrules`: เพิ่มกฎถาวร **ข้อ 23 (`Multi-Column DOCX De-Interleaving, Director Protection & Real-Position Vacant Parity Rule - #058`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), ผ่าน Unit Test จำลองไฟล์จริง รพ.สต.บ้านกลางทั้งแบบ Tabbed DOCX และ Space-only PDF ครบ 7/7 อัตรา 100% (`BOTH_TABBED_DOCX_AND_SPACE_PDF_7_SLOTS_100PCT_OK=True`), Security (`Public IP hits = 0`), Push ขึ้น GitHub และทดสอบนำเข้า `import_manpower_2570` จริงของ รพ.สต.บ้านกลาง ยืนยันทั้ง 2 เมนูตรงกับไฟล์ 7/7 อัตรา (4 ครอง + 3 ว่างจริง) 100%


---

## #059 — แก้ปัญหาเลขโควตาในกล่องหัวตาราง (`12`/`3`/`5`), เลขตำแหน่งตัดหลัง `55-1-06-`, บล็อกลายเซ็นไม่มีคำว่า `"ลงชื่อ"` และ Director Protection Guard (`รพ.สต.บ้านหนองคู` + ทุก รพ.สต.)
- **วันที่/เวลา:** 2026-12-26 17:14 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** แก้ไขปัญหาที่นำเข้าไฟล์ `.docx` กรอบโครงสร้างอัตรากำลัง 2570 ของ `16. รพ.สต.บ้านหนองคู` (ขนาด M = 12 อัตรา) แล้วพบว่า (1) `นายธนโชติ ดวงตะวัน` (`55-1-06-3617-123(ถ)`) หลุดจาก `ผอ.รพ.สต.` ไปอยู่ใน `กลุ่มเวชปฏิบัติครอบครัว` ทำให้ช่อง `ผอ.รพ.สต.` ขึ้น `[ อัตราว่าง ]`, และ (2) อัตราว่างที่มีเลขตำแหน่งจริงในไฟล์บางส่วน (`55-1-06-3601-009(ถ)` และ `55-1-06-3617-124(ถ)`) ถูกตัดหลุด พร้อมเพิ่มกฎถาวรข้อ 24 ป้องกันทุก รพ.สต.
- **ไฟล์ที่แก้ไข:**
  - `data70.js`:
    - แก้ `mStandaloneOrd` ให้รับเฉพาะเลขลำดับที่มีจุดต่อท้าย (`^\d{1,2}\.$`) และข้ามตัวเลขโควตาล้วน (`7`, `12`, `14`, `2..6`) ในกล่องหัวตาราง
    - ขยาย `deinterleaveMultiColumn2570Lines()` Step A ให้รวมเลขตำแหน่งที่ตัดหลัง `55-1-06-` (`55-1-06-\n3602-044(ถ)`, `55-1-06-\n3617-124(ถ)`) และตัดช่องว่างหน้า `(ถ)` เช่น `123 (ถ)` → `123(ถ)`
    - อัปเกรด `isSignatureStopLine()` ให้ตรวจจับลายเซ็นท้ายเอกสารที่ไม่มีคำว่า `"ลงชื่อ"` (เช่น `(นายธนโชติ ดวงตะวัน)\nผอ.รพ.สต.บ้านหนองคู`) และขยาย `isNewHeading` ให้รองรับ `แผนผัง/ปีงบประมาณ/พ.ศ. 2570`
  - `functions/api/slip.js`:
    - ปรับ `matchSupplementaryEntry()` ห้ามจับคู่ `ผอ.รพ.สต.` เดิมด้วยชื่อกับช่องที่ไม่ใช่ `ผอ.รพ.สต.`
    - แก้ `fileHasDifferentRealDirector` ให้เปรียบเทียบ CID/ชื่อว่าเป็นบุคคลอื่นจริงๆ เท่านั้น และจับคู่ชื่อ `fileDirectorName` ด้วย
  - `index.html`: อัปเดต Cache Busting เป็น `data70.js?v=20261226k`
  - `.antigravityrules`: เพิ่มกฎถาวร **ข้อ 24 (`#059`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Unit Test ไฟล์จริง `16. รพ.สต.บ้านหนองคู` ครบ 12/12 อัตรา 100% (`EXACT_NONGKHU_12_SLOTS_100PCT_OK=True`), Security (`Public IP hits = 0`), Push ขึ้น GitHub และอัปเดตฐานข้อมูลจริงของ `16. รพ.สต.บ้านหนองคู` ให้ `นายธนโชติ ดวงตะวัน` กลับมาอยู่ `ผอ.รพ.สต.` พร้อมอัตราว่างเลขจริงครบตรงกัน 100% ทั้ง 2 เมนู


---

## #060 — ปรับปรุงระบบจัดเรียงผังโครงสร้างองค์กรตามลำดับไฟล์ Word 2570 (`1..6`/`1..11`/`1..13`), Dynamic Auto-Slot Matching ทุกขนาด S/M/L และกล่องพักเลขตำแหน่งเดิมที่ถูกปรับเปลี่ยน (`manpower_replaced_positions`)
- **วันที่/เวลา:** 2026-12-27 13:10 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** ปรับปรุงผังโครงสร้างองค์กร (`Manpower Framework`) และการนำเข้ากรอบ 2570 ให้ใช้ตรรกะกลาง Dynamic เดียวกันทุก รพ.สต. ทั้ง 3 ขนาด (S=7, M=12, L=14 — ห้าม Hardcode เฉพาะแห่ง): (1) เรียงการ์ดตำแหน่งตามเลขลำดับข้อในไฟล์ Word 2570 เสมอไม่ให้คนครองแซงหน้าอัตราว่าง และคงชื่อตำแหน่งตามกรอบ 2570, (2) จับคู่ผู้ครองตำแหน่งจริงในสายงานเดียวกันจาก `personnel_data70` ลงช่องว่าง/ช่องปรับเปลี่ยนสายงานอัตโนมัติ (ใช้เลขจริงของบุคคลหรือสวมเลขว่าง), (3) แยกเก็บเลขตำแหน่งเดิมที่ถูกปรับเปลี่ยนไปไว้ในกล่องตารางพักข้อมูลด้านล่างสุดของหน้าผัง (ไม่นับรวมในกรอบหลัก S=7/M=12/L=14), และ (4) บันทึกกฎถาวรข้อ 25
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`:
    - เพิ่มตาราง `manpower_replaced_positions` (`ensureManpowerReplacedPositionsTable`) และส่งคืน `replaced_positions` ใน `get_manpower_framework`
    - ปรับ `buildWebFirstSlotsForHospital()` ให้เรียงตาม `slot_order` ที่บันทึกจากไฟล์ Word เป็นหลักก่อนเสมอ
    - อัปเกรด `import_manpower_2570` เป็นระบบ 4-Pass Dynamic Engine: (Pass 3A) Exact Match, (Pass 3B) Dynamic Auto-Slot Matching (`isSameJobFamilyPosition2570`) สำหรับทุกขนาด S/M/L พร้อมแยกเลขเดิมที่ถูกแทนที่เข้า `manpower_replaced_positions`, (Pass 3C/4B) แยกพักแถวอัตราว่างเดิมที่ถูกปรับเปลี่ยน/แทนที่เพื่อไม่ให้เกินกรอบ S=7/M=12/L=14, (Pass 5) เรียง `slot_order` ตามเลขข้อไฟล์ Word 2570 100%, และอัปเดต `current_position`/`current_level` ของแถวว่างจริงให้คงชื่อตามกรอบ 2570
  - `data70.js`:
    - เพิ่ม `buildReplacedPositionsArchiveHtml()` แสดงกล่อง **"📦 ทะเบียนเลขตำแหน่งเดิมที่ถูกปรับเปลี่ยน / พักไว้รอขอใช้ในอนาคต (ไม่นับรวมในกรอบปัจจุบัน)"** ด้านล่างสุดของ `renderManpowerOrgChart()` และ `renderManpowerEditor()`
    - ปรับ `renderManpowerOrgChart()` ให้เรียงการ์ดตาม `slot_order ASC` และแสดงรายการที่จะย้ายเข้ากล่องพักใน `renderManpower2570DetailCards()`
    - ปรับ `enrich2570EntryFromLine()` รองรับกรณี `"ปรับเปลี่ยนจาก [ตำแหน่งเดิม]"` กับ `"เลขที่ตำแหน่ง 55-1-06-..."` อยู่คนละบรรทัดให้เก็บเป็น `reclass_old_position_no` ถูกต้อง
  - `index.html`: อัปเดต Cache Busting เป็น `data70.js?v=20261227a`
  - `.antigravityrules`: เพิ่มกฎถาวร **ข้อ 25 (`Org Chart Word-Order & Replaced-Position Archive Rule - #060`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Unit Test แผนผัง 2570 + 2-line reclass + Archive Box (`RULE25_UNIT_TESTS_100PCT_OK=True`), Security (`Public IP hits = 0`) และ Push ขึ้น GitHub (`origin/main`) เรียบร้อยแล้ว (ไม่รัน Browser Subagent ตามคำสั่ง)


---

## #061 — แก้ปัญหาเลขตำแหน่งซ้ำใน `data70` แย่งช่อง `ผอ.รพ.สต.`, รองรับการเปลี่ยนนามสกุล และแก้ข้อความ `"รักษาการในตำแหน่ง"` ไหลไปติดผิดช่อง (กรณี `15. รพ.สต.บ้านแทง` + ใช้ได้ทุก รพ.สต.)
- **วันที่/เวลา:** 2026-12-27 13:52 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** วิเคราะห์และแก้ไขสาเหตุที่หลังนำเข้ากรอบ 2570 ของ `15. รพ.สต.บ้านแทง` แล้วเกิด 2 ปัญหา: (1) `นางจริยา ดวนใหญ่` (มีเลขตำแหน่งซ้ำกับ ผอ. ใน `data70` และเปลี่ยนนามสกุลจาก `ชิณวงศ์`) แย่งช่อง `ผอ.รพ.สต.` จาก `นายวรัญญู จันทร์ละออ` ทำให้ `นายวรัญญู` หล่นไปอยู่ลำดับ 11 พร้อมเลขซ้ำ `55-1-06-3617-121(ถ)`, และ (2) ข้อความ `⭐ รักษาการในตำแหน่ง พยาบาลวิชาชีพชำนาญการพิเศษ` ของลำดับ 7 (`นางอาภานุช`) ไหลไปติดผิดช่องที่ลำดับ 1, 4, 5 พร้อมสร้างกฎถาวรข้อ 26
- **ไฟล์ที่แก้ไข:**
  - `data70.js`: อัปเกรด `deinterleaveMultiColumn2570Lines()` ให้ตรวจจับวงเล็บเปิดค้าง (`openParens > closeParens`) และบรรทัด `รักษาการในตำแหน่ง/รักษาราชการแทน` เพื่อผูกเข้าคอลัมน์เจ้าของที่ถูกต้อง (ห้ามเทลง `activeCols[0]`)
  - `functions/api/slip.js`:
    - ปรับ `import_manpower_2570` เป็นระบบจับคู่ 4 ชั้น: Tier 1 Exact CID/Fullname → Tier 2 First-Name + Job-Family Match (รองรับเปลี่ยนนามสกุล + Auto-Repair เลขตำแหน่งซ้ำใน รพ.สต. เดียวกันพร้อมบันทึก `position_history`) → Tier 3 Position-No Match (ไม่แย่งช่องชื่อคนอื่น) → Tier 4 Dynamic Auto-Slot Matching
    - ปรับ `actingNote` ให้ใช้ค่าจากไฟล์ Word 2570 ใหม่ตรงๆ เมื่อจับคู่ช่องได้ (`supp ? (supp.actingNote || '') : ...`) เพื่อล้าง `acting_note` เก่าที่ค้างผิดช่องออกทั้งหมด
  - `index.html`: อัปเดต Cache Busting เป็น `data70.js?v=20261227b`
  - `.antigravityrules`: เพิ่มกฎถาวร **ข้อ 26 (`#061`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Unit Test ไฟล์จริง `15. รพ.สต.บ้านแทง` ครบ 12/12 + ตรวจ `acting_note` เฉพาะลำดับ 7 (`EXACT_BAANTHAENG_12_SLOTS_ACTING_NOTE_100PCT_OK=True`), Security (`Public IP hits = 0`), Push ขึ้น GitHub และรันนำเข้าซ่อม `15. รพ.สต.บ้านแทง` จริงบนเว็บจนตรง 12/12 อัตรา 100%


---

## #062 — เพิ่มระบบส่งออกเอกสาร Microsoft Word (`.docx`) ในเมนูผังโครงสร้างองค์กร (`Manpower Framework - 145 รพ.สต.`) แยก 2 ปุ่ม (เฉพาะ รพ.สต. นี้ / ภาพรวมทั้งหมดทุกแห่ง 1 แห่งต่อ 1 หน้า) พร้อมรูปแบบราชการ `TH Sarabun New` และกฎข้อที่ 27
- **วันที่/เวลา:** 2026-12-27 14:06 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** เพิ่มฟังก์ชันส่งออกเอกสาร Microsoft Word (`.docx`) ในเมนู **"ผังโครงสร้างองค์กร / วางแผนกรอบอัตรากำลัง (`Manpower Framework - 145 รพ.สต.`)"** แยก 2 ปุ่มชัดเจน (`📄 โหลดผังโครงสร้าง รพ.สต. นี้ (.docx)` และ `📚 โหลดผังโครงสร้างภาพรวมทั้งหมด (.docx)`) จัดรูปแบบแผนผังองค์กรราชการเหมือนต้นฉบับไฟล์ Word กรอบโครงสร้างอัตรากำลังใหม่ 2570 (`TH Sarabun New`, ขนาด 14–16 pt, กระดาษ A4 แนวตั้ง, 1 รพ.สต. ต่อ 1 หน้าพร้อม Page Break, หัวเรื่อง + ชื่อเต็มทางการ + กล่อง ผอ.รพ.สต. และกรอบรวมด้านขวา + ตาราง 3 กลุ่มงานเรียงตามลำดับ Word 2570 ไม่รวมตำแหน่งพักไว้), เพิ่มแถบ Progress Bar ระหว่างโหลดภาพรวมทั้งหมด, และบันทึกกฎถาวรข้อ 27
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม Admin Batch Endpoint `action === 'get_all_manpower_org_charts'` (ตรวจสิทธิ์ `requireAdminAuth`, รองรับแบ่งชุด `seq_from`/`seq_to`, ใช้ Batch Query 2 ครั้งจาก `personnel_data70` + `manpower_framework` และสร้างรายการตำแหน่งเรียงตามลำดับ Word 2570 ผ่าน `buildWebFirstSlotsForHospital()` โดยไม่รวมรายการพักใน `manpower_replaced_positions`)
  - `index.html`: เพิ่ม 2 ปุ่มส่งออก Word (`#btnMfExportDocxCurrent`, `#btnMfExportDocxAll`) และแถบความคืบหน้า (`#mfDocxExportProgressPanel`) ใน `#manpowerFrameworkModal` พร้อมอัปเดต Cache Busting เป็น `data70.js?v=20261227c`
  - `data70.js`: เพิ่ม 2 ปุ่มส่งออก Word บนหัวหน้าผัง `renderManpowerOrgChart()` และเพิ่มชุดฟังก์ชันสร้าง OOXML `.docx` ฝั่ง Client (`formatOfficialHospitalFullNameForDocx`, `buildSingleHospitalOrgChartDocxBodyXml`, `buildOrgChartDocxXmlFiles`, `buildZipStoreUint8ArrayClient` Fallback เมื่อ CDN ออฟไลน์, `generateOrgChartDocxBlob`, `exportCurrentHospitalOrgChartDocx`, `exportAllHospitalsOrgChartDocx` แบบแบ่งชุด 35 แห่ง/รอบ พร้อม Auto-Retry และ Progress Bar)
  - `.antigravityrules`: เพิ่มกฎถาวร **ข้อ 27 (`Org Chart DOCX Export Rule - #062`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`)
  - ผ่าน Unit Test สร้างไฟล์ OOXML `.docx` และ Pure-JS ZIP Fallback (XML ทุกส่วน Well-Formed 100%, ฟอนต์ `TH Sarabun New`, A4 Portrait `11906x16838`, Page Break = `N-1`, ขยายชื่อเต็มทางการ, เรียงลำดับ 1..N ตรงแผนผัง 2570, ไฟล์ ZIP ผ่าน `zipfile.testzip()`)
  - ตรวจสอบ Security: `Public IP hits = 0` และ Push ขึ้น GitHub (`origin/main`) เรียบร้อยแล้ว (ไม่รัน Browser Subagent ตามคำสั่ง)


---

## #063 — เพิ่ม "ส่วนลงนาม ผอ.รพ.สต. ด้านล่างซ้าย" ในไฟล์ Word (`.docx`) ผังโครงสร้างองค์กรทุกหน้า (ทั้งรายแห่งและภาพรวมทั้งหมด) ฟอนต์ `TH Sarabun New` 14 pt พอดี 1 หน้า A4 ทุกขนาด S/M/L และอัปเดตกฎข้อที่ 27
- **วันที่/เวลา:** 2026-12-27 14:10 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** อัปเดตฟังก์ชันส่งออกเอกสาร Microsoft Word (`.docx`) ในเมนูผังโครงสร้างองค์กร (ทั้งปุ่มโหลดเฉพาะ รพ.สต. นี้ และปุ่มโหลดภาพรวมทั้งหมด) ให้เพิ่มส่วนลงนาม ผอ.รพ.สต. ด้านล่างซ้ายใต้ตาราง 3 กลุ่มงาน (ฟอนต์ `TH Sarabun New` ขนาด 14 pt) พร้อมดึงชื่อ ผอ.รพ.สต. / ผู้รักษาการในตำแหน่ง (หรือ `(......................................................)` หากว่าง) และชื่อ รพ.สต. แบบย่ออัตโนมัติ, ปรับระยะขอบ/ระยะห่างบรรทัดให้พอดี 1 หน้า A4 ทุกขนาด (S/M/L) โดยไม่ล้นหน้า, และอัปเดตกฎข้อที่ 27
- **ไฟล์ที่แก้ไข:**
  - `data70.js`: เพิ่ม `formatShortHospitalNameForDocxSign()` และ `resolveDirectorSignatureForDocx()`, อัปเดต `buildSingleHospitalOrgChartDocxBodyXml()` ให้แทรกตารางส่วนลงนามชิดซ้ายด้านล่าง (`ลงชื่อ ....` / `([ชื่อ-สกุล หรือ ....])` / `ผอ.รพ.สต.[ชื่อย่อ]` หรือ `รักษาการในตำแหน่ง ผอ.รพ.สต.[ชื่อย่อ]`, ฟอนต์ `TH Sarabun New` 14 pt, `cantSplit`), และปรับระยะขอบ A4 (`top=454`, `bottom=425`) + ระยะห่างแบบ Adaptive สำหรับขนาด S / M / L ใน `buildOrgChartDocxXmlFiles()`
  - `index.html`: อัปเดต Cache Busting เป็น `data70.js?v=20261227d`
  - `.antigravityrules`: ต่อยอดเงื่อนไขส่วนลงนาม ผอ.รพ.สต. ด้านล่างซ้ายใน **กฎข้อที่ 27 (`Org Chart DOCX Export Rule`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`)
  - ผ่าน Unit Test สร้างไฟล์ `.docx` ครบทั้ง 3 เคสลงนาม (มี ผอ. ตัวจริง / ว่างแต่มีผู้รักษาการ ผอ. / ว่างไม่มีผู้รักษาการ) + ครบทั้ง 3 ขนาด (S=7, M=12, L=14), XML Well-Formed 100%, ฟอนต์ `TH Sarabun New` 14 pt, Page Break = `N-1`, ZIP Store ผ่าน `zipfile.testzip()` และ `Public IP hits = 0`


---

## #064 — แก้ปัญหาการ์ด `[อัตราว่าง]` ซ้อนทับกับคนครองตำแหน่งจริง, บังคับยอดรวมและโครงสร้างกลุ่มงานตรงเกณฑ์ S=7 (1+2+2+2) / M=12 (1+3+3+5) / L=14 (1+3+4+6) เป๊ะทุกแห่ง และซิงค์ล้างฐานข้อมูลจริงครบทั้ง 145 รพ.สต.
- **วันที่/เวลา:** 2026-12-27 14:16 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** แก้ไขปัญหาที่ยอดรวมอัตรากำลังของ รพ.สต. ผิดเพี้ยนจากเกณฑ์มาตรฐาน (เช่น `รพ.สต.บ้านกุง` 8 อัตรา, `รพ.สต.บ้านปลาซิว` 9 อัตรา จากการ์ด `[อัตราว่าง]` ซ้อนทับกับบุคลากรตัวจริงในสายงานเดียวกัน, `รพ.สต.บ้านแต้` 6 อัตรา ขาด 1 อัตราในกลุ่มบริหารสาธารณสุข, และ `รพ.สต.บ้านชำเม็ง` แบ่งกลุ่ม 1+2+3+1) พร้อมบังคับจำนวนช่องผังหลักตรงตามเกณฑ์ S=7, M=12, L=14 เป๊ะทุกแห่ง ย้ายเลขว่างส่วนเกิน/ถูกปรับเปลี่ยนลงกล่องพัก `manpower_replaced_positions` รันซิงค์ฐานข้อมูลจริงทุก รพ.สต. และเพิ่มกฎถาวรต่อยอดในข้อที่ 25
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`:
    - ยก `isSameJobFamilyPosition2570()` ขึ้นเป็นฟังก์ชันกลางระดับ Top-Level (ตัดคำต่อท้ายระดับก่อนเทียบชื่อ/รหัส 9 หลัก) และเพิ่ม `getStandardGroupQuotaBySize()` + `pickDefaultVacantTemplateForGroup()`
    - อัปเกรด `buildWebFirstSlotsForHospital()` และ `import_manpower_2570` (Pass 4B) ด้วยระบบ 5 ขั้นตอน (`Pass A–E`): ยุบรวมการ์ด `[อัตราว่าง]` ที่ซ้อนกับคนครองตำแหน่งตัวจริงในสายงานเดียวกัน (คงลำดับไฟล์ Word ของช่องที่เร็วกว่า), ยุบรวมซ้อนข้ามกลุ่มงาน, เกลี่ยกลุ่มงานเกินโควตาไปกลุ่มที่ขาด (ยึดสายงานธรรมชาติก่อน เช่น แพทย์แผนไทย → กลุ่มเวชปฏิบัติครอบครัว), ย้ายช่องว่างส่วนเกิน/ปรับเปลี่ยนลง `manpower_replaced_positions` (ห้ามลบคนครองตัวจริง), และเติมช่องว่างมาตรฐานให้ครบ S=7 (1+2+2+2) / M=12 (1+3+3+5) / L=14 (1+3+4+6) เฉพาะใน `manpower_framework` โดยไม่สร้างเลขหลอก `55-1-06-xxxx-xxx` ลง `personnel_data70`
    - อัปเกรด `sync_manpower_from_data70` และ `get_manpower_framework` ให้บันทึกเลขว่างที่ยุบรวม/ส่วนเกินลง `manpower_replaced_positions` และลบแถว `VAC...` ซ้อนออกจาก `personnel_data70` ภายใต้ Transaction
  - `index.html`: อัปเดต Cache Busting เป็น `data70.js?v=20261227e`
  - `.antigravityrules`: เพิ่มข้อย่อยที่ 4 ใน **กฎข้อที่ 25 (`#064`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Unit Test ครบทั้ง 4 เคส (`บ้านกุง 8→7`, `บ้านปลาซิว 9→7`, `บ้านแต้ 6→7`, `บ้านชำเม็ง 1+2+3+1→1+2+2+2`), Security (`Public IP hits = 0`), Push ขึ้น GitHub และรันซิงค์ฐานข้อมูลจริงครบทั้ง 145 รพ.สต. ยืนยันยอดรวมและโครงสร้างกลุ่มงานตรงเกณฑ์ S=7/M=12/L=14 ครบ 145/145 แห่ง


---

## #065 — แก้ไขข้อผิดพลาด HTTP 503 ในหน้าจัดการฐานข้อมูลบุคลากร (`data70`) ด้วย Pure Read-Only Single-Table `SELECT` + Frontend Auto-Retry 3 ครั้ง และต่อยอดกฎข้อที่ 16
- **วันที่/เวลา:** 2026-12-27 15:23 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** แก้ไขปัญหาหน้า "จัดการฐานข้อมูลบุคลากร (`data70` - 83 คอลัมน์)" แสดงข้อผิดพลาด `HTTP 503` โดยแยกขั้นตอนอ่านข้อมูล (`list_data70`) ออกจากขั้นตอน Write/DDL/Sync ทั้งหมด เปลี่ยนเป็น Pure Read-Only Single-Table `SELECT` (ตัด Double Unindexed `LEFT JOIN tbmain`/`person` และ Cold-Start DDL/Write ใน `getAdminStatus`/`list_data70` ออก), เพิ่มระบบ Auto-Retry 3 ครั้ง (เว้น 1 วินาที) พร้อมข้อความแจ้งสถานะใน `data70.js`, อัปเดต Cache Busting และต่อยอดกฎข้อที่ 16
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`:
    - เพิ่ม `manpowerReplaced: false` ใน `_ensuredTablesCache` และเพิ่ม `_data70CountsCache` (TTL 5 นาที)
    - ปรับ `getAdminStatus()` ให้วิ่ง Pure Read-Only `SELECT` ตรงๆ ก่อน (ข้าม DDL/Write `ensureAdminUsersTable` ใน Fast Path)
    - ปรับ `action === 'list_data70'` เป็น **Pure Read-Only Single-Table `SELECT d.* FROM personnel_data70 d`** (ตัด `ensureAdminUsersTable`, `ensureData70Table`, และ Double Unindexed `LEFT JOIN tbmain/person` ออกจาก Fast Path ทั้งหมด, ไม่มี N+1 Query, ใช้ `rawRows.length` แทน `COUNT(*)` เมื่อไม่ได้กรอง)
  - `data70.js`: เพิ่มระบบ Auto-Retry สูงสุด 3 ครั้ง (เว้นระยะ 1 วินาที) สำหรับ HTTP `503`/`502`/`504` ใน `loadAdminData70List()` พร้อมแสดงข้อความ `"⏳ กำลังเชื่อมต่อฐานข้อมูลอีกครั้ง (ครั้งที่ 1/3)..."` และปุ่ม `"🔄 ลองโหลดใหม่อีกครั้ง"`
  - `index.html`: อัปเดต Cache Busting เป็น `data70.js?v=20261227f`
  - `.antigravityrules`: เพิ่มเงื่อนไข Pure Read-Only Fast GET Rule (`#065`) ต่อยอดใน **กฎข้อที่ 16**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบทั้ง 5 ไฟล์ (`V8_ALL_5_OK=True`), ตรวจสอบ `list_data70` ไม่มี `LEFT JOIN` / `UPDATE` / `INSERT` / `DELETE` / `ensureData70Table` ใน Fast Path, `Public IP hits = 0` และ Push ขึ้น GitHub (`origin/main`) เรียบร้อยแล้ว


---

## #066 — รันเลขตำแหน่งใหม่ `เจ้าพนักงานการเงินและบัญชี` เริ่มต้นที่ `55-1-06-4201-012(ถ)` ต่อเนื่อง `+1` (แก้เคส `124. รพ.สต.บ้านแก` ไม่ใช่ `002(ถ)`) + ออกเลขตำแหน่งอัตโนมัติให้อัตราว่างที่ยังไม่มีเลขครบทั้ง 145 รพ.สต. และคงเลขไว้จนกว่าจะมีผู้ครองตำแหน่ง
- **วันที่/เวลา:** 2026-12-27 15:52 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** รันเลขตำแหน่งใหม่สำหรับ `เจ้าพนักงานการเงินและบัญชี` (`55-1-06-4201`) เริ่มต้นที่ `55-1-06-4201-012(ถ)` ต่อเนื่อง `+1` แม้เป็นอัตราว่างก็คงเลขไว้จนกว่าจะมีคนมาครองตำแหน่ง (รวมถึงแก้ `124. รพ.สต.บ้านแก` ของ `นางนวรัตน์ ขัมภะกิจ` จาก `002(ถ)` และ `119. รพ.สต.บ้านหัวเหล่า` จาก `001(ถ)`) และตรวจสอบอัตราว่างที่ยังไม่มีเลขตำแหน่งทั่วทั้ง 145 รพ.สต. ให้ออกเลขตำแหน่งมาตรฐาน (`MAX + 1`) อัตโนมัติพร้อมบันทึกคงไว้ทั้งใน `manpower_framework` และ `personnel_data70`
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม `minStart: 12` ให้ `เจ้าพนักงานการเงินและบัญชี` (`55-1-06-4201`) ใน `POSITION_PREFIX_RULES`, ปรับ `computeNextPositionNoForRule()` ให้เคารพ `rule.minStart`, และเพิ่ม Admin Endpoint `action === 'renumber_4201_and_assign_vacant_numbers'` (รองรับ `phase: 'renumber_4201'` และ `phase: 'assign_blank_vacants'` ภายใต้ Database Transaction + Audit Log + กันชนเลขกับ `manpower_replaced_positions`)
  - `data70.js`: เพิ่ม `minStart: 12` ใน `POSITION_PREFIX_RULES`
  - `index.html`: อัปเดต Cache Busting เป็น `data70.js?v=20261227g`
  - `.antigravityrules`: เพิ่มกฎเลขเริ่มต้น `55-1-06-4201-012(ถ)` และการคงเลขตำแหน่งอัตราว่างในข้อที่ 7 (`#066`)
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), `Public IP hits = 0`, Push ขึ้น GitHub (`origin/main`), รันปรับเลขจริงครบทั้ง 145 รพ.สต. และตรวจยืนยัน `0` อัตราว่างไร้เลข, `0` เลข `4201` ต่ำกว่า `012` หรือซ้ำกัน, และ `124. รพ.สต.บ้านแก` ครบ 12/12 อัตราถูกต้อง 100%



---

## #067 — ปรับรายงานไฟล์ Word (`.docx`) ผังโครงสร้างองค์กรเป็นฟอนต์ `TH SarabunIT๙` กระดาษ A4 แนวนอน (Landscape) ตามต้นแบบ `16. รพ.สต.บ้านหนองคู` พอดี 1 หน้าต่อ 1 รพ.สต. (145 แห่ง = 145 หน้า) และอัปเดตกฎข้อที่ 27
- **วันที่/เวลา:** 2026-12-27 16:30 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** ปรับรูปแบบไฟล์เอกสาร Microsoft Word (`.docx`) ที่ส่งออกจากเมนูผังโครงสร้างองค์กร (`Manpower Framework - 145 รพ.สต.` ทั้งปุ่มโหลดเฉพาะ รพ.สต. นี้ และปุ่มโหลดภาพรวมทั้งหมด) ให้ใช้ฟอนต์ **`TH SarabunIT๙`** และเปลี่ยนเป็นกระดาษ **A4 แนวนอน (`Landscape`)** ตามแบบฟอร์มต้นฉบับราชการของ `16. รพ.สต.บ้านหนองคู` เพื่อแก้ปัญหาการตัดบรรทัดและล้นหน้า (จากเดิม 398 หน้าในแนวตั้ง ให้พอดี 1 หน้าต่อ 1 รพ.สต. ครบทุกขนาด S/M/L) พร้อมวางส่วนลงนาม ผอ.รพ.สต. ด้านล่างซ้ายไว้ภายในคอลัมน์ที่ 1 ใต้ `กลุ่มบริหารสาธารณสุข` และบันทึกเป็นกฎถาวรในข้อที่ 27
- **ไฟล์ที่แก้ไข:**
  - `data70.js`: กำหนด `ORG_CHART_DOCX_FONT_FAMILY = 'TH SarabunIT๙'` ใน `buildDocxRunXml()` และ `word/styles.xml`, เปลี่ยน `<w:pgSz>` เป็น A4 แนวนอน (`w:w="16838" w:h="11906" w:orient="landscape"`), ขยายกล่อง ผอ. เป็น `7800 dxa` (`6800 + 1000`) และตาราง 3 กลุ่มงานเต็มความกว้างแนวนอน `15704 dxa` (คอลัมน์ละ `4900 dxa` ≈ 8.64 ซม. กรอบเส้นดำพื้นขาวเหมือนต้นแบบบ้านหนองคู), ย้ายบล็อกลงนาม ผอ.รพ.สต. ด้านล่างซ้ายมาวางภายในคอลัมน์ที่ 1 ใต้รายการสุดท้ายของ `กลุ่มบริหารสาธารณสุข` เพื่อให้พอดี 1 หน้า A4 แนวนอนทุกขนาด S/M/L
  - `index.html`: อัปเดต Tooltip ปุ่มส่งออก `.docx` ทั้ง 2 ปุ่ม และขยับ Cache Busting เป็น `data70.js?v=20261227h`
  - `.antigravityrules`: อัปเดต **กฎข้อที่ 27 (`Org Chart DOCX Export Rule`)** บังคับใช้ฟอนต์ `TH SarabunIT๙`, กระดาษ A4 แนวนอน (`16838x11906 dxa`), และโครงสร้างต้นแบบ รพ.สต.บ้านหนองคู (1 หน้าต่อ 1 รพ.สต.)
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`)
  - ผ่าน Unit Test สร้างไฟล์ `.docx` (S=7, M=12 บ้านหนองคู, L=14): XML Well-Formed 100%, ฟอนต์ `TH SarabunIT๙` ทุกส่วน (`TH Sarabun New` = 0), กระดาษ A4 แนวนอน (`16838x11906 landscape`), ตารางกว้าง `15704 dxa`, บล็อกลงนามอยู่ภายในคอลัมน์ที่ 1 ใต้ `กลุ่มบริหารสาธารณสุข`, Page Break = `N-1`, ZIP Store ผ่าน `zipfile.testzip()` และ `Public IP hits = 0`



---

## #068 — แก้ปัญหาข้อมูลผังโครงสร้างไม่ตรงกับไฟล์ Word 2570 (เคส `12. รพ.สต.บ้านโจดม่วง`, `13. รพ.สต.บ้านหนองไฮ`, `17. รพ.สต.ตะดอบ` + ซ่อมกลุ่ม `แพทย์แผนไทย` หลุดกลุ่มบริหารฯ ครบทุกแห่ง) และเพิ่มกฎถาวรข้อที่ 28
- **วันที่/เวลา:** 2026-12-28 03:45 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** วิเคราะห์ภาพเปรียบเทียบระหว่างไฟล์ Word 2570 กับหน้าผังโครงสร้างองค์กรทั้ง 3 แห่ง (`12. รพ.สต.บ้านโจดม่วง`, `13. รพ.สต.บ้านหนองไฮ`, `17. รพ.สต.ตะดอบ`) และสแกนฐานข้อมูลจริงทั้ง 145 รพ.สต. พบ 4 สาเหตุเชิงระบบ จึงแก้ไขโค้ด Parser/Matcher/Deduplicator ให้ทำงานแบบ Dynamic ทั้งจังหวัด ซิงค์ซ่อมข้อมูลจริงทั้ง 3 แห่งและอีก 6 แห่งที่มี `แพทย์แผนไทย` หลุดอยู่กลุ่มบริหารฯ พร้อมบันทึกกฎถาวรข้อที่ 28
- **ไฟล์ที่แก้ไข:**
  - `data70.js`: อัปเกรด `normalize2570SpacedThaiLabels()` (ยุบ `"เลขที่ตำแหน่ง เลขที่ตำแหน่ง"` ซ้ำ + `"เปลี่ยน เป็น"`) และ `enrich2570EntryFromLine()` เพิ่มตัวจับ `"เปลี่ยนเป็น [ตำแหน่งใหม่] [ระดับ]"` (เคส `12. รพ.สต.บ้านโจดม่วง`)
  - `functions/api/slip.js`: เพิ่ม `cleanPositionBaseTitle2570()`, `isExactSamePositionBase2570()`, `isClinicalSpecialistPosition2570()`; อัปเกรด `pickDefaultVacantTemplateForGroup()` ตรวจทั้ง รพ.สต. ห้ามสร้างช่องว่างสายเฉพาะทางซ้ำ; อัปเกรด `buildWebFirstSlotsForHospital()` และ `import_manpower_2570` ด้วย Pass `A0`/`4B-0` (ย้ายสายเฉพาะทางออกจากกลุ่มบริหารฯ + ยุบการ์ดว่างสายเฉพาะทางซ้อน), ยึด Exact Position Match ก่อน Job Family ในทุก Pass, เพิ่ม Pass `3A-2b` (นามสกุล+สายงานตรงสำหรับคำนำหน้า/ชื่อพิมพ์ผิด), และแก้ `directorAligned` ปล่อยคืน `releasedPosKeysFromDirectorAlign` + ล้าง `VAC...` ชนเลขใหม่ ผอ. (เคส `17. รพ.สต.ตะดอบ`)
  - `index.html`: อัปเดต Cache Busting เป็น `data70.js?v=20261228a`
  - `.antigravityrules`: เพิ่ม **กฎข้อที่ 28 (`#068`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), ผ่าน Unit Test `"เปลี่ยนเป็น"`, `"เลขที่ตำแหน่ง เลขที่ตำแหน่ง"`, Exact-Match-First และ `Public IP hits = 0`
  - Deploy ขึ้น GitHub (`origin/main`) แล้วรันซ่อมจริงบนฐานข้อมูล Production ครบทั้ง `12. บ้านโจดม่วง`, `13. บ้านหนองไฮ`, `17. ตะดอบ` และอีก 6 รพ.สต. ในกลุ่ม Pattern C (`21, 42, 75, 87, 91, 94`) — ยืนยันตรงกับไฟล์ Word 2570, `is_synced=True`, `Pattern C = 0` ทั่วทั้ง 145 รพ.สต.



---

## #069 — แก้บั๊ก `directorAligned` เขียนทับเลขตำแหน่งซ้ำข้ามคน (ซ่อมคืนเลขเดิมครบ 11 รพ.สต. ทั่วจังหวัด), เพิ่มซ่อมเลขซ้ำใน Pass `3A-1`, ล้างช่องว่างชั่วคราวอัตโนมัติใน Pass `4B-0b` และซิงค์ซ่อม `20. รพ.สต.บ้านสร้างเรือง` ตรง Word 2570 100%
- **วันที่/เวลา:** 2026-12-28 04:18 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** วิเคราะห์ภาพเปรียบเทียบ `20. รพ.สต.บ้านสร้างเรือง` พบว่า `นางสาวสิริลักษณ์ กุมภาพงษ์` (`แพทย์แผนไทย`) ถือเลขตำแหน่งซ้ำกับ ผอ. (`55-1-06-3617-128(ถ)` แทน `55-1-06-3605-008(ถ)`) และสแกนพบเคสเดียวกันรวม **11 รพ.สต. ทั่วจังหวัด** (`14, 19, 20, 21, 36, 48, 53, 68, 94, 111, 117`) ที่เกิดจาก `directorAligned` เดิมไม่มีตัวกันชนเจ้าของเลขตัวจริง พร้อมปรับ Pass `3A-1` ให้ซ่อมเลขซ้ำได้, เพิ่ม Pass `4B-0b` ลบช่องว่างชั่วคราวอัตโนมัติเมื่อนำเข้าไฟล์ Word 2570, คืนเลขตำแหน่งเดิมทั้ง 11 ราย และซิงค์ `20. รพ.สต.บ้านสร้างเรือง` ตรง Word 100%
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม Guard ใน `directorAligned` (ห้ามเขียนทับเลขที่ชนเจ้าของตัวจริงคนอื่นหรือชื่อไม่ตรงช่อง ผอ.), เพิ่ม `duplicatePosRepairedBaseIdxMap` ใน Pass `3A-1`, และเพิ่ม Pass `4B-0b` ลบแถวอัตราว่างชั่วคราว (`ออกเลขตำแหน่งอัตโนมัติ`) ที่ไม่ได้จับคู่กับไฟล์ Word ก่อนในกรณีเกินโควตา
  - `index.html`: อัปเดต Cache Busting เป็น `data70.js?v=20261228b`
  - `.antigravityrules`: ต่อยอดเงื่อนไขป้องกันเลขซ้ำและการล้างช่องว่างชั่วคราวใน **กฎข้อที่ 28 (`#069`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), `Public IP hits = 0`, Push ขึ้น GitHub (`origin/main`)
  - กู้คืนเลขตำแหน่งเดิมครบทั้ง **11 รายการ** (`14, 19, 20, 21, 36, 48, 53, 68, 94, 111, 117`) และซิงค์ `20. รพ.สต.บ้านสร้างเรือง` ตรงไฟล์ Word 2570 ครบ **12/12 อัตรา** (`is_synced = True`)



---

## #070 — สร้างกฎมาตรฐานโครงสร้าง "รพ.สต. ขนาดเล็ก (Size S — 7 อัตรา)" พร้อมเกณฑ์ระดับตำแหน่ง (`ปง./ชง.` vs `ปก./ชก.`) และปุ่ม `🔍 ตรวจสอบและจัดเรียงตำแหน่งให้ตรงตามเกณฑ์มาตรฐาน`
- **วันที่/เวลา:** 2026-12-28 04:45 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. กำหนดตารางโครงสร้างมาตรฐาน `SIZE_S_STANDARD_SLOTS` ครบทั้ง 7 ช่อง (`ผอ. 1 + 2/2/2`) พร้อมรายการตำแหน่งที่อนุญาตในแต่ละช่องครบถ้วน
  2. สร้างกฎกำหนดระดับตำแหน่งอัตโนมัติตามสายงานและสถานะ (`normalizePositionLevelByTrackAndStatus`): อัตราว่างสายทั่วไป → `ปง./ชง.`, อัตราว่างสายวิชาการ → `ปก./ชก.`, และบุคลากรตัวจริงคงระดับจริงสูงสุดในเว็บเสมอ (`Non-Downgrade Rule`)
  3. เพิ่มปุ่ม `🔍 ตรวจสอบและจัดเรียงตำแหน่งให้ตรงตามเกณฑ์มาตรฐาน` พร้อมตัวเลือกขอบเขต (`เฉพาะ รพ.สต. นี้` / `รพ.สต. ขนาด S ทั้งหมด`), หน้าต่าง Preview สรุปผล/คำเตือนตำแหน่งนอกเกณฑ์/เลขว่างส่วนเกินที่จะพักลงกล่องพัก, และบันทึกแบบ Batch SQL Transaction ลงทั้ง `manpower_framework` และ `personnel_data70`
  4. เพิ่มกฎถาวร **ข้อที่ 29 (`Size S (7-Slot) Standard Structure & Rank/Level Rule`)** ใน `.antigravityrules`, อัปเดต Cache Busting และบันทึกประวัติ
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม `SIZE_S_STANDARD_SLOTS`, `extractDirectorBasePosition2570()`, `getPositionTrack2570()`, `normalizePositionLevelByTrackAndStatus()`, `isPositionAllowedInSizeSSlot()`, `alignHospitalToStandardStructure()` (Most-Constrained-First 7-Slot Assignment + Rank Normalization + Out-of-Spec Warnings + Excess Vacant Archiving), และ Admin Endpoint `action === 'align_manpower_standard'` (Dry-Run Preview + Batch SQL Transaction Commit ด้วย `CASE` UPDATE / Multi-Row INSERT / Batch DELETE + Audit Log)
  - `index.html`: เพิ่มกลุ่มปุ่ม `#mfStdAlignScope` + `#btnMfStdAlign` (`🔍 ตรวจสอบและจัดเรียงตำแหน่งให้ตรงตามเกณฑ์มาตรฐาน`) บนแถบเครื่องมือ Manpower Framework, เพิ่มหน้าต่าง `#mfStdAlignModal` (KPI 5 การ์ด + Progress Bar + ตาราง Preview รายช่อง + ปุ่มยืนยันบันทึก), และอัปเดต Cache Busting เป็น `data70.js?v=20261228c`
  - `data70.js`: เพิ่มปุ่มลัดบนหัวหน้าผัง `renderManpowerOrgChart()`, เพิ่ม `SIZE_S_STANDARD_SLOTS_CLIENT`, `openManpowerStandardAlignCheck()`, `renderManpowerStandardAlignPreview()`, `commitManpowerStandardAlign()` (รองรับแบ่งชุด 25 รพ.สต./รอบ + Auto-Retry + รีโหลดผังอัตโนมัติ)
  - `.antigravityrules`: เพิ่ม **กฎข้อที่ 29 (`Size S (7-Slot) Standard Structure & Rank/Level Rule - #070`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), ผ่าน Unit Test ครบทั้งตาราง 7 ช่อง Size S, เกณฑ์ระดับ `ปง./ชง.` / `ปก./ชก.` + Non-Downgrade, การจัดเรียงพยาบาล 2 คน → ช่อง 4 & 6, การย้ายแพทย์แผนไทย → ช่อง 7, การพักเลขว่างส่วนเกิน, และคำเตือนตำแหน่งนอกเกณฑ์ (`SIZE_S_RULE29_070_UNIT_TESTS_PASSED=True`)
  - ตรวจสอบ Security: `Public IP hits = 0` และ Push ขึ้น GitHub (`origin/main`) เรียบร้อยแล้ว (ไม่รัน Browser Subagent ตามคำสั่ง)



---

## #071 — สร้างกฎมาตรฐานโครงสร้าง "รพ.สต. ขนาดกลาง (Size M — 12 อัตรา)" พร้อมเกณฑ์ระดับตำแหน่ง (`ปง./ชง.` vs `ปก./ชก.`) และอัปเกรดปุ่มตรวจสอบ/จัดเรียงให้ครอบคลุมครบทั้ง Size S + Size M
- **วันที่/เวลา:** 2026-12-28 04:55 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. กำหนดตารางโครงสร้างมาตรฐาน `SIZE_M_STANDARD_SLOTS` ครบทั้ง 12 ช่อง (`ผอ. 1 + บริหารฯ 3 + ส่งเสริมฯ 3 + เวชปฏิบัติฯ 5`) พร้อมรายการตำแหน่งที่อนุญาตในแต่ละช่องครบถ้วน
  2. บังคับใช้เกณฑ์ระดับตำแหน่งอัตโนมัติ (อัตราว่างสายทั่วไป → `ปง./ชง.`, อัตราว่างสายวิชาการรวม `เภสัชกร` → `ปก./ชก.`, บุคลากรตัวจริงคงระดับจริงสูงสุดในเว็บเสมอ `Non-Downgrade Rule`)
  3. อัปเกรดปุ่ม `🔍 ตรวจสอบและจัดเรียงตำแหน่งให้ตรงตามเกณฑ์มาตรฐาน` และ Endpoint `align_manpower_standard` ให้รองรับครบทั้ง `เฉพาะ รพ.สต. นี้`, `ขนาด S (7 อัตรา) ทั้งหมด`, `ขนาด M (12 อัตรา) ทั้งหมด`, และ `ขนาด S + M ทั้งหมด` พร้อม Batch SQL Transaction ลงทั้ง `manpower_framework` และ `personnel_data70`
  4. เพิ่มกฎถาวร **ข้อที่ 30 (`Size M (12-Slot) Standard Structure & Rank/Level Rule`)** ใน `.antigravityrules`, อัปเดต Cache Busting และบันทึกประวัติ
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม `SIZE_M_STANDARD_SLOTS`, `getStandardSlotSpecsBySize()`, `isPositionAllowedInStandardSlot()`, `isPositionAllowedInSizeMSlot()`, ยกระดับ `alignHospitalToStandardStructure()` ให้รองรับทั้ง Size S (7 ช่อง) และ Size M (12 ช่อง) พร้อมจัด `เจ้าพนักงานการเงินและบัญชี` ลงช่อง 3 / `เจ้าพนักงานธุรการ` ลงช่อง 4 / พยาบาล 3 คน ลงช่อง 5, 8, 9 / แพทย์แผนไทย-กายภาพฯ ลงช่อง 11 / เภสัชกร-จพ.เภสัชฯ ลงช่อง 12, และขยาย `align_manpower_standard` รองรับ `all_size_m` และ `all_size_sm`
  - `index.html`: เพิ่มตัวเลือก `รพ.สต. ขนาด M (12 อัตรา) ทั้งหมด` และ `รพ.สต. ขนาด S + M ทั้งหมด` ใน `#mfStdAlignScope`, อัปเดตคำอธิบายใน `#mfStdAlignModal`, และปรับ Cache Busting เป็น `data70.js?v=20261228d`
  - `data70.js`: เพิ่ม `SIZE_M_STANDARD_SLOTS_CLIENT` และอัปเกรด `openManpowerStandardAlignCheck()` / `commitManpowerStandardAlign()` รองรับ `all_size_m` และ `all_size_sm` แบบแบ่งชุด 25 แห่ง/รอบ
  - `.antigravityrules`: เพิ่ม **กฎข้อที่ 30 (`Size M (12-Slot) Standard Structure & Rank/Level Rule - #071`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), ผ่าน Unit Test ครบทั้ง Size S (7 ช่อง) และ Size M (12 ช่อง: พยาบาล 3 คน → 5/8/9, การเงิน+ธุรการ → 3/4, แพทย์แผนไทย → 11, เภสัชกร/จพ.เภสัชฯ → 12, ทันตฯ → 7/10, ปรับระดับอัตราว่าง `ปง./ชง.` / `ปก./ชก.`, พักเลขว่างส่วนเกิน) (`SIZE_SM_RULE30_071_UNIT_TESTS_PASSED=True`)
  - ตรวจสอบ Security: `Public IP hits = 0` และ Push ขึ้น GitHub (`origin/main`) เรียบร้อยแล้ว (ไม่รัน Browser Subagent ตามคำสั่ง)



---

## #072 — สร้างกฎมาตรฐานโครงสร้าง "รพ.สต. ขนาดใหญ่ (Size L — 14 อัตรา)" และอัปเกรดปุ่มตรวจสอบ/จัดเรียงครบสมบูรณ์ทั้ง 3 ขนาด (Size S = 7, Size M = 12, Size L = 14) + กฎข้อที่ 31
- **วันที่/เวลา:** 2026-12-28 05:00 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. กำหนดตารางโครงสร้างมาตรฐาน `SIZE_L_STANDARD_SLOTS` ครบทั้ง 14 ช่อง (`ผอ. 1 + บริหารฯ 3 + ส่งเสริมฯ 4 + เวชปฏิบัติฯ 6`) พร้อมรายการตำแหน่งที่อนุญาตในแต่ละช่องครบถ้วน
  2. บังคับใช้เกณฑ์ระดับตำแหน่งอัตโนมัติเหมือนกันทั้ง 3 ขนาด S/M/L (อัตราว่างสายทั่วไป → `ปง./ชง.`, อัตราว่างสายวิชาการรวม `เภสัชกร`/`นักกายภาพบำบัด` → `ปก./ชก.`, และบุคลากรตัวจริงคงระดับจริงสูงสุดในเว็บ `Non-Downgrade Rule`)
  3. อัปเกรดปุ่ม `🔍 ตรวจสอบและจัดเรียงตำแหน่งให้ตรงตามเกณฑ์มาตรฐาน (S / M / L)` และ Endpoint `align_manpower_standard` ให้รองรับครบทั้ง 5 ขอบเขต (`เฉพาะ รพ.สต. นี้`, `ขนาด S ทั้งหมด`, `ขนาด M ทั้งหมด`, `ขนาด L ทั้งหมด`, และ `ทั้งหมด 145+ รพ.สต. ครบ S / M / L`) พร้อม Batch SQL Transaction ลงทั้ง `manpower_framework` และ `personnel_data70`
  4. เพิ่มกฎถาวร **ข้อที่ 31 (`Size L (14-Slot) Standard Structure & Rank/Level Rule`)** ใน `.antigravityrules` ปิดครบสมบูรณ์ทั้ง 3 ขนาด, อัปเดต Cache Busting และบันทึกประวัติ
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม `SIZE_L_STANDARD_SLOTS`, `isPositionAllowedInSizeLSlot()`, ขยาย `getStandardSlotSpecsBySize()` รองรับ `'L'`, และขยาย `align_manpower_standard` รองรับ `all_size_l` และ `all_size_all` (ครบทั้ง 145+ รพ.สต.)
  - `index.html`: อัปเกรดปุ่มและตัวเลือก `#mfStdAlignScope` ครบ 5 ขอบเขต (`current`, `all_size_s`, `all_size_m`, `all_size_l`, `all_size_all`), เพิ่มคำอธิบายตาราง Size L ใน `#mfStdAlignModal`, และปรับ Cache Busting เป็น `data70.js?v=20261228e`
  - `data70.js`: เพิ่ม `SIZE_L_STANDARD_SLOTS_CLIENT` และขยาย `openManpowerStandardAlignCheck()` / `commitManpowerStandardAlign()` รองรับ `all_size_l` และ `all_size_all` แบบแบ่งชุด 25 แห่ง/รอบ
  - `.antigravityrules`: เพิ่ม **กฎข้อที่ 31 (`Size L (14-Slot) Standard Structure & Rank/Level Rule - #072`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), ผ่าน Unit Test ครบทั้ง 3 ขนาด (Size S = 7, Size M = 12, Size L = 14: การเงินฯ → 3, ธุรการ → 4, พยาบาล 3 คน → 5/9/10, นักกายภาพฯ/แพทย์แผนไทย → 13, เภสัชกร/จพ.เภสัชฯ → 14, ปรับระดับอัตราว่าง `ปง./ชง.` / `ปก./ชก.`, พักเลขว่างส่วนเกิน) (`SIZE_SML_RULE31_072_UNIT_TESTS_PASSED=True`)
  - ตรวจสอบ Security: `Public IP hits = 0` และ Push ขึ้น GitHub (`origin/main`) เรียบร้อยแล้ว (ไม่รัน Browser Subagent ตามคำสั่ง)



---

## #073 — สร้างระบบตรวจสอบความถูกต้อง "ตำแหน่ง ผอ.รพ.สต. (4 สายงาน) + กลุ่มงานและลำดับโครงสร้างตามขนาด S/M/L" แบบ Real-Time และ Hard Save Block ทั้ง Frontend & Backend + กฎข้อที่ 32
- **วันที่/เวลา:** 2026-12-28 05:22 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. บังคับ Hard Block Validation สำหรับกลุ่มงาน `ผอ.รพ.สต.` อนุญาตเฉพาะ 4 สายงานมาตรฐาน (`นักวิชาการสาธารณสุข`, `พยาบาลวิชาชีพ`, `เจ้าพนักงานสาธารณสุข`, `นักสาธารณสุข`) หากเป็นตำแหน่งอื่น (เช่น `แพทย์แผนไทย`, `เจ้าพนักงานการเงินและบัญชี`, `เจ้าพนักงานธุรการ`, `เจ้าพนักงานทันตสาธารณสุข`, `เจ้าพนักงานเภสัชกรรม`, `นักกายภาพบำบัด` ฯลฯ) ห้ามบันทึกโดยเด็ดขาดพร้อมแจ้งเตือนสีแดงทั้ง Real-Time และ Popup Alert
  2. บังคับตรวจสอบความสอดคล้องของ `ขนาด รพ.สต. (S/M/L) + กลุ่มงาน + ตำแหน่งปัจจุบัน` (และ `ลำดับช่อง` ในผังโครงสร้างองค์กร) ตามกฎข้อ 29–31 ทุกครั้งก่อนบันทึก พร้อมระบุกลุ่มงานและลำดับช่องที่ถูกต้องหากขัดแย้ง
  3. เพิ่ม Real-Time Validation + แถบแจ้งเตือนสีแดงใต้ช่องกลุ่มงาน + ปิดการใช้งานปุ่มบันทึกทันทีที่เลือกค่าขัดแย้งในฟอร์ม `data70`, `Director Portal` และ `Manpower Framework`
  4. เพิ่มกฎถาวร **ข้อที่ 32 (`Director & Workgroup Position Validation Rule (Hard Save Block)`)** ใน `.antigravityrules`, อัปเดต Cache Busting และบันทึกประวัติ
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม `ALLOWED_DIRECTOR_POSITIONS_STANDARD`, `formatAllowedSlotsHintForPosition()`, `validatePersonWorkgroupAndPosition2570()`, `validateManpowerFrameworkSlotsStandard2570()` และติดตั้ง Hard Save Block (`HTTP 400`) ใน `save_data70`, `director_save_staff`, และ `save_manpower_framework`
  - `index.html`: เพิ่มกล่องแจ้งเตือนสีแดง `#d70WorkgroupValidationError` ใต้ `#d70_work_group`, `#dirStWorkgroupValidationError` ใต้ `#dirStWorkGroup`, แถบแจ้งเตือน `#mfValidationErrorBanner` บนตารางผังโครงสร้าง, ผูก Event `onchange`/`oninput`, และปรับ Cache Busting เป็น `data70.js?v=20261228f`
  - `data70.js`: เพิ่ม `validatePersonWorkgroupAndPositionClient()`, `validateManpowerFrameworkSlotsClient()`, `validateD70WorkgroupPositionRealtime()`, `validateDirStaffWorkgroupPositionRealtime()`, `validateManpowerEditorRealtime()` ผูกเข้ากับทุก Event (`onD70CurrentPositionChange`, `onD70HospitalChange`, `onD70PersonnelTypeChange`, `populateData70Form`, `renderManpowerEditor`, `updateMfSlotField`) และ Hard Block ใน `saveData70Form`, `saveDirectorStaff`, `saveManpowerFramework`
  - `.antigravityrules`: เพิ่ม **กฎข้อที่ 32 (`Director & Workgroup Position Validation Rule (Hard Save Block) - #073`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), ผ่าน Unit Test ครบทุกเงื่อนไขทั้ง Frontend และ Backend (บล็อก ผอ. นอก 4 สายงาน, อนุญาต ผอ. 4 สายงานและแบบมีวงเล็บ, บล็อกแพทย์แผนไทยในกลุ่มบริหารฯ/ส่งเสริมฯ พร้อมแจ้งลำดับที่ถูกต้อง, บล็อกลำดับช่องผิดใน Manpower Framework S/M/L, ตรวจสอบ Real-Time ปิดปุ่มบันทึก) (`RULE32_073_HARD_BLOCK_TESTS_PASSED=True`)
  - ตรวจสอบ Security: `Public IP hits = 0` และ Push ขึ้น GitHub (`origin/main`) เรียบร้อยแล้ว (ไม่รัน Browser Subagent ตามคำสั่ง)



---

## #074 — ปรับชื่อกลุ่มงานมาตรฐาน `กลุ่มเวชปฏิบัติ` → `กลุ่มเวชปฏิบัติครอบครัว` ทั้งระบบ (Dropdown ฟอร์ม, ตัวกรอง, Backend Normalization, และไฟล์ต้นแบบ Excel/CSV)
- **วันที่/เวลา:** 2026-12-28 05:26 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** แก้ปัญหา Dropdown ช่อง `กลุ่มงาน` (`#d70_work_group`) ในหน้าต่างบันทึก/แก้ไขข้อมูลส่วนบุคคล (`data70`) และตัวกรอง `#admD70FilterWorkGroup` ที่ยังแสดงทั้ง `กลุ่มเวชปฏิบัติ` และ `กลุ่มเวชปฏิบัติครอบครัว` ซ้อนกัน ให้ใช้ชื่อมาตรฐานเดียวคือ **`กลุ่มเวชปฏิบัติครอบครัว`** ทั้งระบบ พร้อมแปลงค่าเก่าอัตโนมัติทั้งฝั่งหน้าเว็บและเซิร์ฟเวอร์เพื่อไม่ให้สร้างตัวเลือกซ้ำซ้อนอีก
- **ไฟล์ที่แก้ไข:**
  - `data70.js`:
    - อัปเดต `DATA70_WORK_GROUPS` จาก `"กลุ่มเวชปฏิบัติ"` → `"กลุ่มเวชปฏิบัติครอบครัว"`
    - ปรับ `populateData70Form()`, `assumeVacantPositionIntoForm()`, `openAssumeVacantForNewPerson()`, `checkAndAutoAssumeVacantOnTempToCivil()`, `saveData70()`, `loadAdminData70List()`, `selectDirectorStaff()`, และ `saveDirectorStaff()` ให้ผ่าน `normalizeMfWorkGroupClient()` เมื่อมีค่า เพื่อแปลงข้อมูลเก่า `"กลุ่มเวชปฏิบัติ"` เป็น `"กลุ่มเวชปฏิบัติครอบครัว"` อัตโนมัติไม่ให้แทรก `<option>` ซ้ำ
  - `index.html`: ลบตัวเลือกซ้ำ `<option value="กลุ่มเวชปฏิบัติ">` ออกจาก `#admD70FilterWorkGroup` และอัปเดต Cache Busting เป็น `data70.js?v=20261228g`
  - `functions/api/slip.js`: เพิ่ม `normalizeWorkGroupNullable()` และนำไปแปลงค่า `work_group` ใน `get_data70`, `list_data70` (พร้อมให้ตัวกรอง `กลุ่มเวชปฏิบัติครอบครัว` ดึงแถวเดิมที่ยังเป็น `กลุ่มเวชปฏิบัติ` มาด้วยใน SQL), `save_data70`, `import_data70_batch`, `submit_v42_proposal`, `director_portal_load`, และ `director_save_staff`
  - `templates/Template_Import_Data70.xlsx`, `templates/Template_Import_Data70.csv`, `templates/Template_Import_TempStaff.xlsx`, `templates/Template_Import_TempStaff.csv`: ปรับค่าอ้างอิง Dropdown และตัวอย่างจาก `กลุ่มเวชปฏิบัติ` → `กลุ่มเวชปฏิบัติครอบครัว`
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบทั้ง 5 ไฟล์ (`V8_ALL_5_OK=True`), ผ่าน Unit Test ยืนยัน `DATA70_WORK_GROUPS`, `normalizeMfWorkGroupClient()`, `normalizeWorkGroupNullable()`, `#admD70FilterWorkGroup`, และไฟล์ต้นแบบครบถ้วน
  - ตรวจสอบ Security: `Public IP hits = 0` และ Push ขึ้น GitHub (`origin/main`) เรียบร้อยแล้ว



---

## #075 — ทำให้การ์ดตัวเลขสรุปทั้ง 5 ปุ่มในหน้าต่าง "ตรวจสอบและจัดเรียงตำแหน่งตามเกณฑ์มาตรฐาน (S / M / L)" กดคลิกเจาะดูรายละเอียดได้ทันที
- **วันที่/เวลา:** 2026-12-28 05:31 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:** ปรับการ์ดตัวเลขทั้ง 5 ช่องในหน้าต่าง `#mfStdAlignModal` (`🏛️ รพ.สต. ที่ตรวจสอบ`, `🔀 จัดเรียงช่อง/กลุ่มใหม่`, `🏷️ ปรับระดับอัตราว่าง`, `📦 พักเลขว่างส่วนเกิน`, `⚠️ ตำแหน่งนอกเกณฑ์/คำเตือน`) ให้สามารถกดคลิกเพื่อกรองและแสดงตารางรายละเอียดของแต่ละหมวดได้ทันที พร้อมช่องค้นหาและปุ่มลัดเปิดผัง รพ.สต. / แก้ไขข้อมูลบุคลากร
- **ไฟล์ที่แก้ไข:**
  - `index.html`: เปลี่ยนการ์ด KPI ทั้ง 5 ช่องใน `#mfStdAlignKpiGrid` เป็นปุ่มกดได้ (`mfStdKpiBtn_all`, `mfStdKpiBtn_reordered`, `mfStdKpiBtn_vacant_level`, `mfStdKpiBtn_archived`, `mfStdKpiBtn_warnings`) พร้อมเพิ่มแถบสถานะตัวกรองและช่องค้นหา `#mfStdAlignFilterBar` / `#mfStdAlignSearchInput` / `#btnMfStdAlignResetFilter` และอัปเดต Cache Busting เป็น `data70.js?v=20261228h`
  - `data70.js`: เพิ่ม `setMfStdAlignFilter()`, `onMfStdAlignSearchInput()`, `resetMfStdAlignFilter()`, `openHospitalFromStdAlign()`, `openPersonData70FromStdAlign()`, `updateMfStdAlignKpiActiveUI()` และอัปเกรด `renderManpowerStandardAlignPreview()` ให้รองรับการแสดงตารางรายละเอียดเฉพาะแต่ละหมวดครบทั้ง 5 ปุ่ม (รวมถึงปุ่มลัด `🔍 เปิดผัง` และ `✏️ แก้ไข` สำหรับบุคลากรตัวจริง)
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบทั้ง 5 ไฟล์ (`V8_ALL_5_OK=True`), ผ่าน Unit Test ครบทั้ง 5 โหมดการคลิก KPI + การสลับกลับ + ช่องค้นหา + Public IP Scan = `0` และ Push ขึ้น GitHub (`origin/main`) เรียบร้อยแล้ว



---

## #076 — สร้างกฎและระบบควบคุม "ตำแหน่งนอกกรอบตามโครงสร้าง S/M/L และลูกจ้างประจำ (ประเภท 2)" (เฉพาะ Size M/L + ไม่เกิน 12/14 อัตรา + ลงแทนเฉพาะช่องกลุ่มเจ้าพนักงาน) + กฎข้อที่ 33
- **วันที่/เวลา:** 2026-12-28 05:45 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. บังคับ Hard Block ห้ามบรรจุหรือจัดวาง `ลูกจ้างประจำ (ประเภท 2)` หรือตำแหน่งนอกกรอบมาตรฐาน S/M/L ใน รพ.สต. **ขนาดเล็ก (Size S — 7 อัตรา)** โดยเด็ดขาด (อนุญาตเฉพาะ **Size M = 12 อัตรา** และ **Size L = 14 อัตรา** เท่านั้น)
  2. บังคับเงื่อนไขโควตาสูงสุด ต้องเป็นการลงแทนที่ช่องว่างกลุ่มเจ้าพนักงานภายในกรอบเดิมเท่านั้น ห้ามบวกเพิ่มจนเกิน **12 อัตรา (Size M)** หรือ **14 อัตรา (Size L)** พร้อมตรวจสอบจากฐานข้อมูลจริง (`checkOutOfFrameworkQuotaInDb`) และ Real-Time ฝั่งหน้าเว็บ
  3. บังคับเงื่อนไขลำดับช่องที่อนุญาตเฉพาะช่องที่มีตัวเลือกกลุ่ม **"เจ้าพนักงาน"** เท่านั้น:
     - **Size M (12 อัตรา):** อนุญาตเฉพาะ ลำดับที่ `2, 3, 4` (กลุ่มบริหารฯ), `6, 7` (กลุ่มส่งเสริมฯ), `10, 11, 12` (กลุ่มเวชปฏิบัติครอบครัว) *(ห้ามลงลำดับ 1, 5, 8, 9)*
     - **Size L (14 อัตรา):** อนุญาตเฉพาะ ลำดับที่ `2, 3, 4` (กลุ่มบริหารฯ), `6, 7, 8` (กลุ่มส่งเสริมฯ), `11, 12, 13, 14` (กลุ่มเวชปฏิบัติครอบครัว) *(ห้ามลงลำดับ 1, 5, 9, 10)*
  4. บันทึกกฎถาวร **ข้อที่ 33 (`Permanent Employee & Out-of-Framework Position Rule (M/L Only & Chao-Phanag-Ngan Slot Replacement)`)** ลงใน `.antigravityrules`, อัปเดต Cache Busting และบันทึกประวัติ
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม `CHAO_PHANAG_NGAN_ALLOWED_SLOTS`, `STANDARD_FRAMEWORK_POSITIONS_ALL`, `isOutOfFrameworkOrPermanentPosition2570()`, `formatChaoPhanagNganAllowedSlotsHint()`, `checkOutOfFrameworkQuotaInDb()`, อัปเกรด `validatePersonWorkgroupAndPosition2570()`, `validateManpowerFrameworkSlotsStandard2570()`, `alignHospitalToStandardStructure()`, และติดตั้ง Hard Block ใน `save_data70`, `director_save_staff`, `save_manpower_framework`
  - `data70.js`: เพิ่ม `CHAO_PHANAG_NGAN_ALLOWED_SLOTS_CLIENT`, `STANDARD_FRAMEWORK_POSITIONS_ALL_CLIENT`, `isOutOfFrameworkOrPermanentPositionClient()`, `formatChaoPhanagNganAllowedSlotsHintClient()`, อัปเกรด `validatePersonWorkgroupAndPositionClient()`, `validateManpowerFrameworkSlotsClient()`, `validateD70WorkgroupPositionRealtime()`, `validateDirStaffWorkgroupPositionRealtime()`, `addMfSlot()`, `removeMfSlot()`, และ `selectMfPersonForSlot()`
  - `index.html`: อัปเดต Cache Busting เป็น `data70.js?v=20261228i`
  - `.antigravityrules`: เพิ่ม **กฎข้อที่ 33 (`Permanent Employee & Out-of-Framework Position Rule (M/L Only & Chao-Phanag-Ngan Slot Replacement)`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบทั้ง 5 ไฟล์ (`V8_ALL_5_OK=True`), ผ่าน Unit Test ครบทั้ง Frontend & Backend (Size S Hard Block, Director Hard Block, Size M/L Quota 12/14 Hard Block, ลำดับช่องเจ้าพนักงาน M: 2,3,4,6,7,10,11,12 และ L: 2,3,4,6,7,8,11,12,13,14 vs ห้ามลง 1,5,8,9 / 1,5,9,10, ไม่กระทบ พ.ก.ส. ประเภท 3) (`RULE33_076_ALL_TESTS_PASSED=True`)
  - ตรวจสอบ Security: `Public IP hits = 0` และ Push ขึ้น GitHub (`origin/main`) เรียบร้อยแล้ว



---

## #077 — ระบบพักและดึงคืนเลขตำแหน่งข้าราชการเดิมครบวงจรเมื่อลูกจ้างประจำ (ประเภท 2) เข้าลงแทน/พ้นสภาพ (ขาเข้า + ขาออก + กล่องพัก + Word `.docx`) + ต่อยอดกฎข้อที่ 33
- **วันที่/เวลา:** 2026-12-28 06:08 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. **ขาเข้า:** เมื่อเพิ่มหรือจัดวาง `ลูกจ้างประจำ (ประเภท 2)` ลงแทนช่องว่างในกลุ่มเจ้าพนักงานของ Size M / Size L ให้สวมแทนการ์ด `[ อัตราว่าง ]` เดิม (ไม่บวกเพิ่มเกิน 12/14 อัตรา) และย้ายเลขตำแหน่งข้าราชการเดิม (`55-1-06-xxxx-xxx(ถ)`) พร้อมชื่อตำแหน่งลงไปพักเก็บในกล่อง `📦 ทะเบียนเลขตำแหน่งเดิมที่ถูกปรับเปลี่ยน / พักไว้รอขอใช้ในอนาคต` (`manpower_replaced_positions`) พร้อมป้ายกำกับ `"พักเลขตำแหน่งข้าราชการชั่วคราว (มีลูกจ้างประจำ [ชื่อ-สกุล] ครองอัตราแทนในกลุ่ม[ชื่อกลุ่มงาน] ลำดับที่ [X])"`
  2. **ขาออก:** เมื่อลูกจ้างประจำคนดังกล่าวพ้นสภาพ / เกษียณอายุ / เสียชีวิต / ย้ายออก / ถูกลบ หรือถูกปลดออกจากช่องกรอบ ให้ระบบตรวจสอบกล่องพักของ รพ.สต. นั้นและดึงเลขตำแหน่งข้าราชการเดิมกลับคืนเป็น `[ อัตราว่าง ]` ในกลุ่มงานและลำดับช่องเดิมโดยอัตโนมัติ (ทั้งใน `manpower_framework` และ `personnel_data70`)
  3. **ไฟล์ส่งออก Word (`.docx`):** ทั้งปุ่มโหลดรายแห่งและปุ่มโหลดภาพรวมทั้งหมดแสดงลูกจ้างประจำในลำดับช่องที่ครองอัตราแทนตามจริง และไม่นำเลขตำแหน่งข้าราชการที่ถูกพักในกล่องด้านล่างมาแสดงซ้อนในผังหลัก (คงยอดรวมตรงกรอบ 12 / 14 อัตรา)
  4. ต่อยอดเงื่อนไขในกฎข้อที่ 33 ของ `.antigravityrules`, อัปเดต Cache Busting และบันทึกประวัติ
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม `isCivilServicePositionNo2570()`, `buildPermanentParkedReasonText()`, `parkCivilPositionForPermanentEmployee()`, `syncPermanentEmployeeInboundSlotReplacement()`, `restoreParkedCivilPositionForPermanentEmployee()` และเชื่อมต่อครบทั้ง 5 จุด (`save_data70`, `delete_data70`, `director_save_staff`, `save_manpower_framework`, `process_manpower_unassign`), อัปเกรด `alignHospitalToStandardStructure()` และเพิ่มการกรองตัดเลขที่พักไว้ไม่ให้แสดงซ้อนใน `get_all_manpower_org_charts`
  - `data70.js`: อัปเกรด `selectMfPersonForSlot()` (ขาเข้าแทนที่ช่องว่าง + พรีวิวกล่องพักทันที), `buildReplacedPositionsArchiveHtml()` (แสดงป้ายกำกับสถานะพักเลขข้าราชการชั่วคราวสีม่วงพร้อมข้อความดึงคืนอัตโนมัติ), และ `exportCurrentHospitalOrgChartDocx()` (ตัดเลขที่พักออกจากผังหลักใน Word `.docx`)
  - `index.html`: อัปเดต Cache Busting เป็น `data70.js?v=20261228j`
  - `.antigravityrules`: เพิ่มข้อย่อยที่ 4 ใน **กฎข้อที่ 33 (`Permanent Employee & Out-of-Framework Position Rule`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบทั้ง 5 ไฟล์ (`V8_ALL_5_OK=True`), ผ่าน Unit Test (`RULE33_077_PARK_RESTORE_ALL_PASSED=True`) + Public IP Scan = `0` และ Push ขึ้น GitHub (`origin/main`) เรียบร้อยแล้ว



---

## #078 — แก้ไข Error บันทึกผลจัดเรียงมาตรฐาน S/M/L (แบ่งส่งทีละ 2 รพ.สต. + Auto-Retry 3 ครั้ง + แบ่ง Batch SQL ≤ 40 คำสั่ง + ส่งคืน Error จริง + ปุ่มบันทึกรายแห่ง/เฉพาะแห่งที่ค้าง) + ต่อยอดกฎข้อที่ 16
- **วันที่/เวลา:** 2026-12-28 08:29 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. ลดขนาดการส่งข้อมูลตอนบันทึกผลจัดเรียง S/M/L จาก 25 รพ.สต./รอบ เหลือ **`2` รพ.สต. ต่อ 1 Request** (`MF_STD_ALIGN_COMMIT_CHUNK_SIZE = 2`) พร้อม **Auto-Retry สูงสุด 3 ครั้ง เว้นระยะ 1.5 วินาที** และ Fallback แยกบันทึกทีละ 1 แห่งหากชุด 2 แห่งล้มเหลว โดยไม่หยุดชะงักแห่งอื่นที่เหลือ
  2. ฝั่ง Backend (`align_manpower_standard` ใน `slip.js`): รองรับ `body.sml_seqs`, เคลียร์โครงสร้างเดิมของ รพ.สต. (`DELETE FROM manpower_framework WHERE sml_seq IN (...)`) ก่อน `INSERT` ใหม่เพื่อป้องกัน Unique Constraint Error, แยก Batch SQL ไม่เกิน **40 คำสั่ง/แถวต่อรอบ** (`STD_ALIGN_MAX_BATCH_SIZE = 40`), และส่งคืนข้อความ Error จริงจากฐานข้อมูล (`err.message` / `db_error`) กลับไปให้หน้าเว็บเห็นชัดเจนแทนข้อความครอบจักรวาล
  3. เพิ่มปุ่ม **`💾 บันทึกแห่งนี้`** ราย รพ.สต. ในหน้าต่างสรุปผลการตรวจสอบ 112 รพ.สต. และปุ่ม **`🔄 บันทึกเฉพาะแห่งที่ยังค้าง (X แห่ง)`** + แถบรายงานแห่งที่ล้มเหลว (พร้อมแก้จุดเรียก `loadManpowerFramework` หลังบันทึกเสร็จ)
  4. ต่อยอดเงื่อนไขลงใน **กฎข้อที่ 16** ของ `.antigravityrules`, อัปเดต Cache Busting และบันทึกประวัติ
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: อัปเกรด `align_manpower_standard` รองรับ `body.sml_seqs`, `STD_ALIGN_MAX_BATCH_SIZE = 40`, Deduplicate CIDs ใน `CASE UPDATE`, เคลียร์โครงสร้างเดิมก่อน `INSERT`, คืน `db_error: realErrMsg` และครอบ `writeAuditLog` ด้วย `try/catch`
  - `data70.js`: เพิ่ม `MF_STD_ALIGN_COMMIT_CHUNK_SIZE = 2`, `apiPostStdAlignWithRetry()` (3 ครั้ง เว้น 1.5 วินาที), `commitSingleHospitalStandardAlign()`, `retryFailedManpowerStandardAlign()`, `updateMfStdAlignRetryFailedUI()`, อัปเกรด `commitManpowerStandardAlign()` และเพิ่มปุ่ม `💾 บันทึกแห่งนี้` / ป้าย `✅ บันทึกแล้ว` ใน `renderManpowerStandardAlignPreview()`
  - `index.html`: เพิ่ม `#mfStdAlignFailedBanner`, `#btnMfStdAlignRetryFailed` และอัปเดต Cache Busting เป็น `data70.js?v=20261228k`
  - `.antigravityrules`: ต่อยอด **กฎข้อที่ 16 (`Standard S/M/L Alignment Chunked Commit & Sub-Batch Rule - #078`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบทั้ง 5 ไฟล์ (`V8_ALL_5_OK=True`), ผ่านการตรวจสอบทุกเงื่อนไข (`STD_ALIGN_078_ALL_CHECKS_PASSED=True`) + Public IP Scan = `0` และ Push ขึ้น GitHub (`origin/main`) เรียบร้อยแล้ว

## #079/#080 — สร้างข้อยกเว้นเฉพาะแอดมินสำหรับนำเข้าไฟล์ Excel/CSV ที่เลข 13 หลักชั่วคราว/ผิด Mod-11 Checksum + ปรับปรุงกฎข้อที่ 14
- **วันที่/เวลา:** 2026-12-28 17:58 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. สร้างข้อยกเว้นเฉพาะผู้ดูแลระบบ (**Admin / Super Admin**) สำหรับการนำเข้าไฟล์ Excel/CSV (`data70` 83 คอลัมน์, ต้นแบบลูกจ้าง/พ.ก.ส. 24 คอลัมน์, และนำเข้า `tbmain/person`) ให้สามารถนำเข้าแถวที่เลขประจำตัวประชาชนเป็นเลขชั่วคราวหรือผิด Mod-11 Checksum ได้ (เช่น บุคลากรย้าย/บรรจุใหม่ปีงบ 2570 ที่ยังไม่ได้รับเลข 13 หลักจริง) โดยต้องเป็นตัวเลขครบ **13 หลัก (`/^\d{13}$/`)** เท่านั้น
  2. ปรับปรุงตรรกะตรวจจับแถวตัวอย่าง (`isTemplateSampleRowClient`) ให้ตัดทิ้งเฉพาะแถวที่มีคำว่า `"ตัวอย่าง"` ในชื่อ-สกุล หรือเลข `110000000000*` ที่ไม่มีชื่อจริง เพื่อไม่ให้ตัดรายชื่อบุคลากรจริงที่กรอกเลขชั่วคราวทิ้งโดยอัตโนมัติ
  3. ฝั่ง Frontend (`index.html`, `data70.js`): เพิ่มตัวเลือก Checkbox `#chkAdminAllowTempCidImport` (และ `#pmImpAllowTempCid` ในหน้าต่างจัดการบุคลากร `tbmain`) ที่เปิดไว้ให้แอดมินเป็นค่าเริ่มต้นพร้อมอ่านไฟล์ใหม่ทันทีเมื่อสลับสวิตช์ (`reparseLastData70ImportFile`), แสดงแถบแจ้งเตือนสีเหลืองอำพัน (`🔓 ใช้ข้อยกเว้นเฉพาะแอดมิน`) และป้ายกำกับบนแถวพรีวิว, เพิ่มปุ่มเปิดข้อยกเว้น 1 คลิกกรณีปิดไว้, และรองรับ Auto-Heal ในฝั่งพรีวิวเมื่อนำเข้าเลข 13 หลักจริงในภายหลัง
  4. ฝั่ง Backend (`functions/api/slip.js`): รองรับ `allow_invalid_cid_admin` ใน `import_data70_batch` และ `tbmain_person_import_batch` โดยบังคับตรวจสอบสิทธิ์แอดมิน (`Boolean(auth.ok)`) + ตัวเลขครบ 13 หลัก (`/^\d{13}$/`), บันทึกจำนวนรายการที่ใช้ข้อยกเว้นลง `admin_audit_log` ทุกครั้ง, และคงกลไก Auto-Heal โอนเลขชั่วคราวเป็นเลขจริงอัตโนมัติเมื่อนำเข้าเลขจริงในอนาคต
  5. อัปเดต **กฎข้อที่ 14** ใน `.antigravityrules` และอัปเดต Cache Busting เป็น `data70.js?v=20261228l`
- **ไฟล์ที่แก้ไข:**
  - `index.html`: เพิ่ม `#chkAdminAllowTempCidImport`, `#pmImpAllowTempCid`, และอัปเดต `data70.js?v=20261228l`
  - `data70.js`: เพิ่ม `isTemplateSampleRowClient`, `isAdminTempCidOverrideAllowed`, `reparseLastData70ImportFile`, `enableAdminTempCidOverrideAndReparse`, `isPmAdminTempCidOverrideAllowed`, `reparseLastPersonManagerImportFile`, อัปเดต `processData70ImportFile`, `renderData70ImportPreviewTable`, `executeImportData70Batch`, `processPersonManagerImportFile`, และ `executePersonManagerImport`
  - `functions/api/slip.js`: อัปเดต `import_data70_batch` และ `tbmain_person_import_batch` รองรับ `allow_invalid_cid_admin` ภายใต้ `requireAdminAuth` + `admin_audit_log` + คืนค่า `temp_cid_imported_count`
  - `.antigravityrules`: อัปเดต **กฎข้อที่ 14** ระบุเงื่อนไขข้อยกเว้นเฉพาะแอดมินสำหรับการนำเข้าไฟล์ Excel/CSV
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบทั้ง 5 ไฟล์ (`V8_ALL_5_OK=True`), ผ่าน Unit Test ทดสอบกับไฟล์จริง `Template_Import_Data70.xlsx` (10 รายการ: `strictPassed=1`, `adminPassed=10`, `adminOverrideCount=9`, `nonAdminAllowedFlag=false`, `shortCidAllowed=false`), Public IP Scan = `0`, และ Push ขึ้น GitHub (`origin/main`) เรียบร้อยแล้ว

## #081 — แก้ไข HTTP 503 ตอนเปิดหน้าต่างตรวจสอบและจัดเรียงมาตรฐาน S/M/L (Pure Read-Only Light SELECT + Chunked Fetch 20 แห่ง + Auto-Retry 3 ครั้ง + Instant Single-Facility Check 0.01 วินาที) + ต่อยอดกฎข้อที่ 16
- **วันที่/เวลา:** 2026-12-28 18:45 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. **Backend (`functions/api/slip.js`):** ปรับ `action === 'align_manpower_standard'` โหมดตรวจสอบ (`dry_run: true`) ให้เป็น **Pure Read-Only Light SELECT** อย่างสมบูรณ์ — ห้ามรันคำสั่ง DDL (`ensure*Table` / `ALTER TABLE` / `CREATE TABLE` / Write) เมื่อ `dry_run === true`, ตัดคอลัมน์ที่ไม่จำเป็น (เช่น `salary`, `allowance`, `edu_degree`, `employment_status_date/note`) ออกจาก Query เหลือเฉพาะคอลัมน์จำเป็นต่อการจัดเรียง S/M/L, ตัด `UNION` Query ที่ช้าออกเมื่อรับ `sml_seqs`, และส่งคืน `read_only_light_scan: dryRun`
  2. **Frontend (`data70.js`, `index.html`):**
     - เพิ่มโหมด **Instant Single-Facility Check (`computeLocalInstantStdAlignPlanForCurrentHospital`)** เป็นค่าเริ่มต้นเมื่อเปิดหน้าต่างตรวจสอบ รพ.สต. ปัจจุบัน (คำนวณทันทีภายใน ~0.01 วินาทีจากข้อมูลที่โหลดอยู่บนหน้าผังโครงสร้างโดยไม่ต้องรอโหลดทั้งจังหวัดและไม่เสี่ยง HTTP 503)
     - เพิ่มแถบสลับโหมดทันทีภายใน Modal (`#mfStdAlignModeBar`): **`⚡ ตรวจสอบเฉพาะ รพ.สต. ปัจจุบัน (Instant)`**, **`🔍 สแกนตรวจสอบทั้งหมด 145+ รพ.สต.`**, และปุ่มเลือก `Size S / M / L ทั้งหมด`
     - อัปเกรดการสแกนทั้งจังหวัดให้แบ่งดึงชุดละ **`20` รพ.สต. (`MF_STD_ALIGN_SCAN_CHUNK_SIZE = 20`)** ผ่าน `sml_seqs` + **Auto-Retry สูงสุด 3 ครั้ง (เว้นระยะ 1.5 วินาที)** พร้อม Progress Bar แสดงสถานะลองเชื่อมต่อใหม่ (`ลองเชื่อมต่อใหม่ครั้งที่ X/3`), อัปเดตการ์ด KPI แบบ Progressive ทีละชุดไม่ค้างเลข 0, มี Fallback แยกดึงชุดละ 5 แห่งเมื่อเกิด 503, และปุ่ม **`🔄 สแกนซ้ำเฉพาะช่วงที่ค้าง`**
  3. ต่อยอด **กฎข้อที่ 16** ใน `.antigravityrules`, อัปเดต Cache Busting เป็น `data70.js?v=20261228m`, และบันทึกประวัติลง `PROMPTS_HISTORY.md` และ `CHAT_LOG.md`
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: ปรับ `align_manpower_standard` (`dry_run: true`) เป็น Pure Read-Only Light SELECT ข้าม `ensure*Table` DDL ทั้งหมดและลดคอลัมน์เหลือเฉพาะที่จำเป็น
  - `data70.js`: เพิ่ม `MF_STD_ALIGN_SCAN_CHUNK_SIZE = 20`, `MF_STD_ALIGN_SCAN_FALLBACK_CHUNK = 5`, `normalizeStdLevelClient`, `computeLocalInstantStdAlignPlanForCurrentHospital`, `updateMfStdAlignModeButtonsUI`, `buildTargetSeqsForStdAlignScan`, `recalcMfStdAlignSummaryFromHospitals`, `mergeScannedHospitalsIntoStdAlignState`, `scanStdAlignSeqChunksWithFallback`, `retryFailedStdAlignScanSeqs`, `renderStdAlignScanFailedBanner` และอัปเกรด `openManpowerStandardAlignCheck`
  - `index.html`: เพิ่มแถบสลับโหมด `#mfStdAlignModeBar`, ตั้งค่าเริ่มต้น `#mfStdAlignScope` เป็น `current (Instant)` และอัปเดต Cache Busting เป็น `data70.js?v=20261228m`
  - `.antigravityrules`: ต่อยอด **กฎข้อที่ 16 (`Standard S/M/L Preview Scan Light SELECT & Instant Single-Facility Rule - #081`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบทั้ง 5 ไฟล์ (`V8_ALL_5_OK=True`), ผ่าน Unit Test `verify_081.py` (Instant Single-Facility Check + Light SELECT + Chunked Fetch 20/5 + Auto-Retry 3x), Public IP Scan = `0`, และ Push ขึ้น GitHub (`origin/main`) เรียบร้อยแล้ว

## #082 — แก้ไข HTTP 503 หน้าจัดการฐานข้อมูลบุคลากร data70 แบบถาวร (Light 21-Column Query + Auto-Chunked Pagination 400 แถว + Adaptive Chunk Retry + On-Demand 83-Column Export + Zero-Copy MySqlDriver + DB Indexes) + เพิ่มกฎข้อที่ 34
- **วันที่/เวลา:** 2026-12-30 11:30 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. **แก้คอขวด CPU ระดับไดรเวอร์ (`MySqlDriver` ใน `functions/api/slip.js`):** แทนที่ `this.buffer = this.buffer.slice(4 + len)` ที่สร้างปัญหา `O(N^2)` Memory Copy ระดับกิกะไบต์บนผลลัพธ์ขนาดใหญ่ด้วย **O(1) Zero-Copy Chunk Queue (`chunks` + `headIdx` + `headOffset` + `consumeBytes` + `buf.subarray`)** พร้อมจับ `_closedErr` ป้องกัน Promise ค้าง
  2. **แยก Light Table Query ออกจาก Full 83-Column Record (`list_data70` ใน `functions/api/slip.js`):**
     - เมื่อโหลดหน้าตารางหลัก (`mode='light'` / `light=1`) ดึงเฉพาะ 21 คอลัมน์แสดงผลและกรองหลักแทน `SELECT d.*` 83 คอลัมน์, รองรับ `limit`/`offset` (`LIMIT pageLimit+1` เช็ก `has_more` โดยไม่ยิง `COUNT(*)` ซ้ำทุกชุด), รองรับ `client_sort=1` และข้ามการแปลงวันที่ 17 คอลัมน์ซ้ำบน Worker
     - สร้าง `ensureData70Indexes(db)` เพิ่ม Index บน `sml_seq/seq_no`, `personnel_type`, `work_group`, `position_no` (ผ่าน `_ensuredTablesCache.data70Indexes` ครั้งเดียวต่อ Isolate โดยไม่รัน DDL ใน `list_data70`)
  3. **Auto-Chunked Pagination & Adaptive Chunk Retry (`data70.js`):**
     - เพิ่ม `fetchData70RowsChunked()` ทยอยดึงตารางหลักทีละ **400 แถว** พร้อมแถบสถานะชุดที่กำลังโหลด และ **Adaptive Chunk Retry** ลดขนาด `limit` ลงครึ่งหนึ่งอัตโนมัติ (ขั้นต่ำ 50 แถว) สูงสุด 3 ครั้งเมื่อพบ HTTP 503/502/504 พร้อมแก้ `#admD70SummaryText` ไม่ให้ค้าง `"กำลังโหลดข้อมูล..."` เมื่อเกิด Error
     - เพิ่ม `fetchFullData70RowsForExport()` สำหรับส่งออก Excel/CSV เต็ม 83 คอลัมน์แบบแบ่งชุดทีละ **250 แถว** (ส่วนการกดแก้ไขรายบุคคลยังคงดึงเต็ม 83 คอลัมน์เฉพาะบุคคลผ่าน `get_data70`)
  4. เพิ่ม **กฎข้อที่ 34 (`Data70 Light Table & Chunked Fetch Rule`)** ลงใน `.antigravityrules`, อัปเดต Cache Busting เป็น `data70.js?v=20261230a`, และบันทึกประวัติลง `PROMPTS_HISTORY.md` และ `CHAT_LOG.md`
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: อัปเกรด `MySqlDriver` เป็น Zero-Copy Chunk Queue, เพิ่ม `ensureData70Indexes`, อัปเกรด `list_data70` รองรับ `mode='light'`, `limit`/`offset`, `has_more`, `client_sort` และ `_data70CountsCache.d70Count`
  - `data70.js`: เพิ่ม `fetchData70RowsChunked`, `fetchFullData70RowsForExport`, `getAdminData70CurrentFilters` และอัปเกรด `loadAdminData70List`, `exportData70Excel`, `exportData70Csv`
  - `index.html`: อัปเดต Cache Busting เป็น `data70.js?v=20261230a`
  - `.antigravityrules`: เพิ่ม **กฎข้อที่ 34 (`Data70 Light Table & Chunked Fetch Rule (Zero HTTP 503)`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบทั้ง 5 ไฟล์ (`V8_ALL_5_OK=True`), ผ่าน Stress Test Zero-Copy `MySqlDriver` (2,000 แพ็กเก็ตแบ่งเศษ 137 ไบต์ ถูกต้อง 100%), ผ่าน Unit Test `fetchData70RowsChunked` Adaptive Chunk Retry (`400 → 200` ครบ 950 รายการไม่ซ้ำไม่หาย), Public IP Scan = `0`, และ Push ขึ้น GitHub (`origin/main`) เรียบร้อยแล้ว

## #083 — แก้ไข Error "เกิดข้อผิดพลาดในการเชื่อมต่อระบบฐานข้อมูล" หน้า Login (Zero-DDL Login Hot Path + Full-Cycle Connect/Handshake Retry + Safe Buffer Copy + Frontend HTTP 500 Transient Auto-Retry) + เพิ่มกฎข้อที่ 35
- **วันที่/เวลา:** 2026-12-30 17:20 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. **Zero-DDL Login & Slip Detail Hot Path (`functions/api/slip.js`):** ตัดการเรียก `ensureData70Table(db)` / `ensureData70Indexes(db)` / `ensureAdminUsersTable(db)` ออกจากเส้นทางหลัก `action === 'login'` และ `action === 'slip_detail'` (ยิง Pure Read-Only `SELECT` ทันที และเรียก DDL เฉพาะใน `catch` เมื่อฐานข้อมูลใหม่ยังไม่มีตารางเท่านั้น) พร้อมย้าย `ensureData70Indexes` ออกจาก `ensureData70Table` Fast-Path และ Cache `_ensuredTablesCache.siteVisits` ใน `action === 'stats'` เพื่อป้องกัน MySQL Metadata Lock / Socket Drop ตอนล็อกอิน
  2. **Resilient Full-Cycle `MySqlDriver.connect()` + Safe Chunk Copy (`functions/api/slip.js`):**
     - แยก `_connectAndHandshakeOnce()` แล้วครอบ Retry สูงสุด **4 ครั้ง** ตลอดทั้งวงจร **TCP Connect + MySQL Handshake + Auth + `SET NAMES utf8`** พร้อม per-attempt Connect Timeout (`6,000 ms`) และดัก `socket.on('close')`
     - คัดลอก `chunk` แบบ Linear `O(chunk.length)` ใน `appendBuffer` เพื่อป้องกัน Shared Buffer Slab Overwrite ใน `node:net` โดยยังคงความเร็ว $O(N)$ ของ `consumeBytes`
  3. **Frontend HTTP 500 Transient Auto-Retry (`app.js`, `functions/api/slip.js`):**
     - จำแนก Transient DB Error ใน global `catch (err)` ของ `slip.js` พร้อมแนบ `retryable: true, error_code: 'DB_TRANSIENT'` (ไม่เปิดเผย IP/Host/Credentials)
     - อัปเกรด `safeApiFetch()`, `apiPost()`, และ `handleLogin()` ใน `app.js` ให้ Auto-Retry HTTP `500` ที่เป็น Transient DB Connection Error อัตโนมัติสูงสุด 3 ครั้งพร้อมแสดงสถานะ `"กำลังเชื่อมต่ออีกครั้ง (2/3)..."` บนปุ่มตกลง
  4. เพิ่ม **กฎข้อที่ 35 (`Zero-DDL Login Hot Path & Resilient DB Connect/Retry Rule`)** ใน `.antigravityrules`, อัปเดต Cache Busting `app.js?v=20261230a` ใน `index.html`, และบันทึกประวัติลง `PROMPTS_HISTORY.md` และ `CHAT_LOG.md`
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม `_ensuredTablesCache.siteVisits`, อัปเกรด `MySqlDriver` (`appendBuffer` linear safe copy, `_connectAndHandshakeOnce`, `close` listener, 4x full-cycle retry), ปรับ `login` & `slip_detail` เป็น Zero-DDL Hot Path, นำ `ensureData70Indexes` ออกจาก Fast-Path 1, และแนบ `retryable` / `error_code` ใน global `catch`
  - `app.js`: อัปเกรด `safeApiFetch`, `apiPost`, และ `handleLogin` รองรับ Auto-Retry เมื่อเกิด HTTP 500 Transient DB Error
  - `index.html`: อัปเดต Cache Busting เป็น `app.js?v=20261230a`
  - `.antigravityrules`: เพิ่ม **กฎข้อที่ 35**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบทั้ง 5 ไฟล์ (`V8_ALL_5_OK=True`), ผ่าน Unit Test `verify_083.py` (Zero-DDL Login + Transient HTTP 500 Auto-Retry กู้คืนสำเร็จในครั้งที่ 2 และไม่ Retry ซ้ำกรณีรหัสผ่านผิด), Public IP Scan = `0`, และ Push ขึ้น GitHub (`origin/main`) เรียบร้อยแล้ว

## #084 — สร้างระบบรายงาน "บัญชีรายชื่อบุคลากรและกรอบอัตรากำลัง สอน./รพ.สต. แยกรายหน่วยบริการตามขนาด S / M / L (แบบสำรวจ 21 คอลัมน์ A–U)" + ส่งออก Excel พร้อม Merged Headers และสูตร COUNTIF + เพิ่มกฎข้อที่ 36
- **วันที่/เวลา:** 2026-12-30 19:05 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. เพิ่มปุ่ม **"📋 รายงานบัญชีบุคลากรตามขนาด S/M/L (แบบสำรวจ 21 คอลัมน์)"** ครบทั้ง 2 จุด: เมนูรายงานบุคลากรในหน้า `data70` (รายการที่ 6) และหน้าผังโครงสร้างองค์กร (`#manpowerFrameworkModal`) พร้อมหน้าต่าง Modal แสดงตาราง 21 คอลัมน์ (A–U), แถบตัวกรอง (ภาพรวมเรียง S → M → L / เฉพาะขนาด S, M, L / เฉพาะ รพ.สต. / ช่องค้นหา), แถบสรุปยอดรวมเครื่องหมาย `✓` ด้านบน, และปุ่มส่งออกไฟล์ Excel (`.xlsx`)
  2. จัดเรียงหน่วยบริการตามกลุ่มขนาด **S (7 แถว/แห่ง) → M (12 แถว/แห่ง) → L (14 แถว/แห่ง)** ขึ้นต้นด้วยแถวหัวข้อหน่วยบริการ (คอลัมน์ B ชื่อ รพ.สต., คอลัมน์ C ขนาด) ตามด้วยแถวตำแหน่งตามแผนผัง 2570 และแทรกแถวบุคลากรกลุ่ม พ.ก.ส. (ประเภท 3) / ลูกจ้างชั่วคราวเงินบำรุง (ประเภท 4) ที่จ้างเกินกรอบต่อท้ายใน รพ.สต. นั้นอัตโนมัติ
  3. แมปข้อมูลจาก `personnel_data70` + `manpower_framework` ลงครบ 21 คอลัมน์ (A–U): เครื่องหมาย `✓` ใน D–G / H–J / K–L (ตำแหน่งว่างเว้นช่องติ๊กถูกและแสดง `-ว่าง-` ในคอลัมน์ N), แยกคำนำหน้า/ชื่อ/นามสกุลอัตโนมัติ (`splitThaiFullnameForSurvey21`), แมปตำแหน่ง 11 ตำแหน่งมาตรฐานหรือระบุ `"อื่น ๆ"` พร้อมชื่อตำแหน่งจริง/สถานะ ผอ./รักษาการในคอลัมน์ U `หมายเหตุ`, แปลงปีงบประมาณไทย (คอลัมน์ R), วันบรรจุ `ว/ด/ปปปป` พ.ศ. (คอลัมน์ S), และเลขที่ตำแหน่ง `(ถ)` (คอลัมน์ T)
  4. ส่งออกไฟล์ Excel (`.xlsx`) ชื่อชีต `"บุคลากรถ่ายโอน"` พร้อมผสานเซลล์หัวตาราง (`A1:U1`, `R8:T8`, `D9:G9`, `H9:J9`, `K9:L9`, `M9:T9`, `U9:U11`) และสูตร `=COUNTIF(D13:D<lastRow>,"✓")` ครบทุกช่อง D12–L12
  5. ฝั่ง Backend (`functions/api/slip.js`): สร้าง Pure Read-Only Light Chunked Endpoint `action === 'get_sml_survey_21col_chunk'` (Zero DDL, ดึงเฉพาะ 19 คอลัมน์จำเป็น, ฝั่งหน้าเว็บดึงชุดละ 20 รพ.สต. พร้อม Auto-Retry 3 ครั้ง + Fallback 5 แห่ง ป้องกัน HTTP 503)
  6. เพิ่ม **กฎข้อที่ 36 (`21-Column SML Personnel Survey Report Rule`)** ใน `.antigravityrules`, อัปเดต Cache Busting `data70.js?v=20261230b` ใน `index.html`, และบันทึกประวัติลง `PROMPTS_HISTORY.md` และ `CHAT_LOG.md`
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม `action === 'get_sml_survey_21col_chunk'` (Pure Read-Only Light SELECT + ผสาน `buildWebFirstSlotsForHospital` + แนบ `extra_temp_staff` Type 3/4 + กรองเลขพักออก)
  - `data70.js`: เพิ่ม `splitThaiFullnameForSurvey21`, `computeThaiFiscalYearBE`, `formatThaiSlashDateDMY`, `classifySurvey21PersonnelCategory`, `classifySurvey21TransferType`, `classifySurvey21FundingSource`, `mapSurvey21PositionAndRemark`, `buildSmlSurvey21ReportRows`, `openSmlSurvey21ReportModal`, `loadSmlSurvey21ReportData`, `renderSmlSurvey21Preview`, `buildSmlSurvey21ExcelWorkbook`, `exportSmlSurvey21Excel`
  - `index.html`: เพิ่มปุ่มใน `#reportDropdownMenu` และ `#manpowerFrameworkModal`, เพิ่ม `#smlSurvey21Modal`, และอัปเดต `data70.js?v=20261230b`
  - `.antigravityrules`: เพิ่ม **กฎข้อที่ 36 (`21-Column SML Personnel Survey Report Rule`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบทั้ง 5 ไฟล์ (`V8_ALL_5_OK=True`), ผ่าน Unit Test `verify_084.py` ครบทุกฟังก์ชัน (แยกคำนำหน้า/ชื่อ/นามสกุล, ปีงบไทย, วันที่ `ว/ด/ปปปป`, เรียง S→M→L, แทรก พ.ก.ส./ลูกจ้างเกินกรอบ, `"อื่น ๆ"` + หมายเหตุ, ผสานเซลล์หัวตาราง 7 จุด, สูตร `COUNTIF` ใน D12–L12), Public IP Scan = `0`, และ Push ขึ้น GitHub (`origin/main`) เรียบร้อยแล้ว

## #085 — อัปเดตรายงานบัญชีบุคลากรตามขนาด S/M/L (แบบสำรวจ 21 คอลัมน์) เปลี่ยนคอลัมน์ D–L จาก ✓ เป็นตัวเลข 1 (Numeric 1) เฉพาะแถวมีคนครองจริง + ใช้สูตร SUM แทน COUNTIF + อัปเดตกฎข้อที่ 36
- **วันที่/เวลา:** 2026-12-30 19:10 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. เปลี่ยนค่าในคอลัมน์ D–L (ประเภทบุคลากร D–G, ประเภทการถ่ายโอน H–J, แหล่งเงินที่ใช้ K–L) จากเครื่องหมายถูก (`✓`) เป็น **ตัวเลข `1` (Numeric `1`)** เฉพาะแถวที่มีชื่อบุคลากรครองตำแหน่งจริงเท่านั้น (ห้ามใช้ `✓` หรือ `/` และห้ามใส่ `1` หรือ `0` ในแถวอัตราว่าง `-ว่าง-` หรือแถวหัวชื่อ รพ.สต.)
  2. ปรับแถวสรุปยอดรวมด้านบนตาราง: ในไฟล์ Excel (`.xlsx`) แถวที่ 12 (`D12:L12`) เปลี่ยนจากสูตร `COUNTIF` เป็น **`=SUM(D14:D<lastRow>)`** ถึง **`=SUM(L14:L<lastRow>)`** และบังคับเซลล์ตัวเลข `1` ใน D–L เป็นชนิด `t: 'n', v: 1` พร้อมปรับหน้าต่างพรีวิวบนเว็บให้แสดงเลข `1` กลางช่องและแถบสรุปผลรวมตัวเลขด้านบน
  3. อัปเดต **กฎข้อที่ 36 (`21-Column SML Personnel Survey Report Rule`)** ใน `.antigravityrules`, อัปเดต Cache Busting `data70.js?v=20261230c` ใน `index.html`, และบันทึกประวัติลง `PROMPTS_HISTORY.md` และ `CHAT_LOG.md`
- **ไฟล์ที่แก้ไข:**
  - `data70.js`: อัปเดต `buildSmlSurvey21ReportRows`, `renderSmlSurvey21Preview`, และ `buildSmlSurvey21ExcelWorkbook` ใช้ Numeric `1` ใน D–L และสูตร `=SUM(D14:D...)` ใน D12:L12
  - `index.html`: อัปเดตข้อความอธิบายและ Cache Busting เป็น `data70.js?v=20261230c`
  - `.antigravityrules`: อัปเดต **กฎข้อที่ 36** บังคับใช้ Numeric `1` และสูตร `SUM`
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบทั้ง 5 ไฟล์ (`V8_ALL_5_OK=True`), ผ่าน Unit Test `verify_085.py` (ยืนยัน Numeric `1` 100%, ไม่มี `✓` หรือ `/`, อัตราว่างและแถวหัวชื่อ รพ.สต. เว้นว่าง D–L, สูตร `=SUM(D14:D...)` ครบ D12–L12), Public IP Scan = `0`, และ Push ขึ้น GitHub (`origin/main`) เรียบร้อยแล้ว

## #086 — แก้ไขหน้ารายงานแบบสำรวจ 21 คอลัมน์แสดงยอด 0 และ "ไม่พบข้อมูล" (แก้ชื่อฟังก์ชัน `formatThaiDateISO` ใน `slip.js` + ผูกฐาน รพ.สต. จาก `chospital_sisaket.js` เป็นโครงสร้างตั้งต้น S→M→L เสมอ + Direct `list_data70` Chunked Fetch Fallback จับคู่ผ่าน `hoscode`) + อัปเดตกฎข้อที่ 36
- **วันที่/เวลา:** 2026-12-31 00:20 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. **แก้สาเหตุหลักฝั่ง Backend (`functions/api/slip.js`):** แก้การสะกดชื่อฟังก์ชัน `formatThaiDateIso` → `formatThaiDateISO` ใน `action === 'get_sml_survey_21col_chunk'` (ซึ่งเดิมทำให้ทุก Chunk โยน ReferenceError จนได้ 0 แถว), เพิ่ม `hoscode` (จาก `resolveHoscodeFromChospital`) ในผลลัพธ์แต่ละ รพ.สต., และเพิ่ม `d.transfer_date, d.first_appoint_date` ใน Light Columns ของ `list_data70`
  2. **ผูกโครงสร้างหน่วยบริการตั้งต้นทั้งจังหวัดเสมอ (`buildSurvey21BaseHospitalsRegistry` ใน `data70.js`):** สร้างฐานโครงสร้างครบ 145+ รพ.สต. จาก `DATA70_HOSPITALS` + `chospital_sisaket.js` (เรียง `S → M → L` พร้อมรหัส 5 หลัก `hoscode`) ทันทีตั้งแต่เปิด Modal เพื่อป้องกันหน้าว่าง 0 รายการหรือข้อความ `"ไม่พบข้อมูลตามตัวกรองที่เลือกครับ"` อย่างถาวร
  3. **Direct Chunked API Fetch + State Fallback + Response Normalization + จับคู่ผ่าน `hoscode` (`data70.js`):**
     - เพิ่ม `extractRowsArrayFromApiResponse(res)` รองรับทั้ง `Array.isArray(res)`, `res.rows`, `res.data`, `res.records`, `res.items`
     - เพิ่ม `matchSurvey21HospitalForPerson()` และ `mergeData70RowsIntoSurvey21Registry()` จับคู่บุคลากรด้วย `hoscode` 5 หลัก (จาก `chospital_sisaket.js`) เป็นหลัก รองลงมาคือ `sml_seq` และชื่อ รพ.สต. แบบ Normalized (ตัดคำฟุ่มเฟือย)
     - ใน `loadSmlSurvey21ReportData()`: ดึงข้อมูลจาก `get_sml_survey_21col_chunk` (ชุดละ 20 รพ.สต. + Auto-Retry 3 ครั้ง) และมี Fallback อัตโนมัติใช้ `adminData70List` หรือดึงตรงจาก `list_data70` แบบแบ่งชุด (`limit=400, offset=0, 400, 800...` + Adaptive Chunk Retry)
  4. อัปเดต **กฎข้อที่ 36** ใน `.antigravityrules`, อัปเดต Cache Busting `data70.js?v=20261231a` ใน `index.html`, และบันทึกประวัติลง `PROMPTS_HISTORY.md` และ `CHAT_LOG.md`
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: แก้ `formatThaiDateIso` → `formatThaiDateISO`, เพิ่ม `hoscode` ใน `get_sml_survey_21col_chunk`, เพิ่ม `d.transfer_date, d.first_appoint_date` ใน `list_data70` Light Columns
  - `data70.js`: เพิ่ม `extractRowsArrayFromApiResponse`, `normalizeSurvey21HospitalKey`, `resolveSurvey21HoscodeClient`, `buildSurvey21BaseHospitalsRegistry`, `matchSurvey21HospitalForPerson`, `mergeData70RowsIntoSurvey21Registry` และอัปเกรด `openSmlSurvey21ReportModal` + `loadSmlSurvey21ReportData`
  - `index.html`: อัปเดต Cache Busting เป็น `data70.js?v=20261231a`
  - `.antigravityrules`: ต่อยอด **กฎข้อที่ 36 (`#086`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบทั้ง 5 ไฟล์ (`V8_ALL_5_OK=True`), ผ่าน Unit Test `verify_086.py` (ฐาน 145 รพ.สต. พร้อมรหัส 5 หลักจาก `chospital_sisaket.js`, เรียง `S → M → L` ไม่เคยได้ 0 แถว, จับคู่บุคลากรด้วย `hoscode` และชื่อ Normalized, รองรับทุกโครงสร้าง Response JSON), Public IP Scan = `0`, และ Push ขึ้น GitHub (`origin/main`) เรียบร้อยแล้ว

## #087 — อัปเกรดหน้าต่างรายงานแบบสำรวจ 21 คอลัมน์ รองรับตัวกรองและส่งออกไฟล์ Excel (.xlsx) แยกครบ 3 แบบตามประเภทบุคลากร + อัปเดตกฎข้อที่ 36
- **วันที่/เวลา:** 2026-12-31 00:50 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. เพิ่ม Dropdown **`ประเภทบุคลากร`** (`#smlSurvey21PersonGroup`) ในแถบควบคุมด้านบนของ `#smlSurvey21Modal` ให้เลือกดูได้ 3 แบบ:
     - **แบบที่ 1: เฉพาะข้าราชการและลูกจ้างประจำ (`gov_perm`)** — แสดงกรอบมาตรฐาน S(7) → M(12) → L(14) + ข้าราชการ (`D=1`) + ลูกจ้างประจำ (`E=1`) + อัตราว่าง (`-ว่าง-`) โดยไม่แทรก พ.ก.ส./ลูกจ้างชั่วคราว
     - **แบบที่ 2: เฉพาะลูกจ้างชั่วคราวและ พ.ก.ส. (`temp_pks`)** — แสดงเฉพาะ พรก./พ.ก.ส. (`F=1`) และลูกจ้างชั่วคราวเงินบำรุง (`G=1`) เรียงลำดับ 1, 2, 3... ราย รพ.สต. (ไม่แสดงข้าราชการ/อัตราว่าง, แสดงเฉพาะหน่วยบริการที่มีคน พร้อม Checkbox `#smlSurvey21ShowEmptyHospForTemp` เลือกแสดงทุก รพ.สต. ได้)
     - **แบบที่ 3: ทุกประเภท — ภาพรวมทั้งหมด (`all`)** — แสดงกรอบ S/M/L ครบทั้งหมดพร้อมแทรกแถว พ.ก.ส./ลูกจ้างชั่วคราวต่อท้ายในแต่ละ รพ.สต.
  2. อัปเกรดปุ่ม **`📥 ส่งออกไฟล์ Excel (.xlsx) ▼`** เป็นเมนูดรอปดาวน์ 3 ไฟล์ชัดเจน (`รายงาน21คอลัมน์_ข้าราชการและลูกจ้างประจำ.xlsx`, `รายงาน21คอลัมน์_ลูกจ้างชั่วคราวและพกส.xlsx`, `รายงาน21คอลัมน์_ทุกประเภท.xlsx`) พร้อมคำนวณยอดรวมแถบด้านบนและสูตร `=SUM(D14:D...)` แถวที่ 12 ตรงตามแบบที่เลือกส่งออก 100%
  3. อัปเดต **กฎข้อที่ 36 (`21-Column SML Personnel Survey Report Rule`)** ใน `.antigravityrules`, อัปเดต Cache Busting `data70.js?v=20261231b` ใน `index.html`, และบันทึกประวัติลง `PROMPTS_HISTORY.md` และ `CHAT_LOG.md`
- **ไฟล์ที่แก้ไข:**
  - `index.html`: เพิ่ม `#smlSurvey21PersonGroup`, `#smlSurvey21ShowEmptyHospForTemp`, เมนูดรอปดาวน์ส่งออก 3 ไฟล์ `#smlSurvey21ExportMenu`, และอัปเดต `data70.js?v=20261231b`
  - `data70.js`: อัปเกรด `buildSmlSurvey21ReportRows`, `renderSmlSurvey21Preview`, `exportSmlSurvey21Excel` และเพิ่ม `toggleSmlSurvey21ExportMenu`, `closeSmlSurvey21ExportMenu`, `onSmlSurvey21PersonGroupChange`
  - `.antigravityrules`: อัปเดต **กฎข้อที่ 36 (`#087`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบทั้ง 5 ไฟล์ (`V8_ALL_5_OK=True`), ผ่าน Unit Test `verify_087.py` ครบทั้ง 3 แบบ (`gov_perm`, `temp_pks`, `all`) + ชื่อไฟล์และสูตร `SUM(D14:D...)` ตรงตามยอดจริง 100%, Public IP Scan = `0`, และ Push ขึ้น GitHub (`origin/main`) เรียบร้อยแล้ว


---

## #088 — เพิ่มช่องกรอก "ประเภทการถ่ายโอน" (`transfer_type`) ในแท็บ 3 "การบรรจุครั้งแรก", คอลัมน์ฐานข้อมูล `personnel_data70`, เทมเพลต Excel/CSV และซิงค์เลข `1` เข้าคอลัมน์ H–J ของรายงาน 21 คอลัมน์อัตโนมัติ + กฎข้อ 37
- **วันที่/เวลา:** 2026-12-31 01:45 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. เพิ่ม Dropdown `"ประเภทการถ่ายโอน:"` (`#d70_transfer_type` ภายใต้ `#d70TransferTypeWrap`) ในแท็บ 3 `"3 การบรรจุครั้งแรก"` ต่อจากช่อง `"ระดับที่บรรจุรับราชการครั้งแรก:"` โดยมี 3 ตัวเลือกมาตรฐาน (`พรบ.กระจายอำนาจฯ ฉบับที่ 2`, `ระเบียบ ก.พ.`, `สอบคัดเลือก`) และปิดการใช้งาน (`disabled`/สีเทา/ล้างค่าว่าง/Tooltip) สำหรับบุคลากรประเภท 3 (พ.ก.ส.) และประเภท 4 (ลูกจ้างทุกประเภท) เปิดใช้เฉพาะข้าราชการและลูกจ้างประจำ
  2. เพิ่มคอลัมน์ `transfer_type VARCHAR(100) NULL DEFAULT NULL` ใน `personnel_data70` (รองรับ Schema Migration ผ่าน `ensureData70Table` + `_ensuredTablesCache` และ Lazy Self-Heal เมื่อ `Unknown column` ใน `list_data70` / `get_sml_survey_21col_chunk`) และเชื่อมครบทั้ง `save_data70`, `get_data70`, `list_data70`, `import_data70`, `get_sml_survey_21col_chunk`, `cleanup_type34_restricted_data`, `director_save_staff`
  3. เชื่อมโยงเข้ากับรายงาน 21 คอลัมน์ (`classifySurvey21TransferType`) ให้ดึงค่า `transfer_type` มาใส่เลข `1` ลงคอลัมน์ **H** (`พรบ.กระจายอำนาจฯ ฉบับที่ 2`), **I** (`ระเบียบ ก.พ.`), หรือ **J** (`สอบคัดเลือก`) ทันที และใช้ตรรกะสำรองจากประวัติ/วันที่ถ่ายโอนกรณีฐานข้อมูลยังไม่ได้เลือก
  4. เพิ่มคอลัมน์ `ประเภทการถ่ายโอน` พร้อม Dropdown 3 ตัวเลือก (`D70_TransferType`) ในเทมเพลต `templates/Template_Import_Data70.xlsx` (คอลัมน์ `CF`), `templates/Template_Import_Data70.csv`, และการส่งออก/นำเข้า Excel/CSV ของ `data70` (รองรับย้อนหลังกับไฟล์ 83 คอลัมน์เดิม)
  5. เพิ่ม **กฎข้อ 37 (`Transfer Type Field & 21-Column Sync Rule`)** ใน `.antigravityrules`, อัปเดต Cache Busting `data70.js?v=20261231c` และบันทึกประวัติ
- **ไฟล์ที่แก้ไข:**
  - `index.html`: เพิ่ม `#d70TransferTypeWrap` / `#d70_transfer_type` ใน `#d70TabPanel3`, อัปเดต Tooltip เทมเพลตเป็น 84 คอลัมน์ และปรับ Cache Busting เป็น `data70.js?v=20261231c`
  - `functions/api/slip.js`: เพิ่ม `DATA70_ALLOWED_TRANSFER_TYPES`, `sanitizeData70TransferType`, คอลัมน์ `transfer_type` ใน `personnel_data70` + `ensureData70Table` Fast-Path + `ensureData70NullableSchema` + `DATA70_AUDIT_FIELDS` + `save_data70` + `import_data70` + `list_data70` + `get_sml_survey_21col_chunk` + `cleanup_type34_restricted_data` + `director_save_staff`
  - `data70.js`: เพิ่ม `DATA70_TRANSFER_TYPES`, `normalizeData70TransferType`, ผูก Dropdown ใน `initData70Form` / `populateData70Form` / `collectData70FormRecord` / `applyD70PersonnelTypeFieldRules` / `DATA70_TEMP_RESTRICTED_COL_KEYS` / `DATA70_EXPORT_COLUMNS` / `handleData70ImportFile` (Header-Aware) / Personal PDF Summary และอัปเกรด `classifySurvey21TransferType` + `mergeData70RowsIntoSurvey21Registry`
  - `templates/Template_Import_Data70.xlsx` & `templates/Template_Import_Data70.csv`: เพิ่มคอลัมน์ 84 (`CF`) `ประเภทการถ่ายโอน` พร้อม Named Range `D70_TransferType` และ Data Validation Dropdown 3 ตัวเลือกบน `CF3:CF500`
  - `.antigravityrules`: เพิ่ม **กฎข้อ 37 (`Transfer Type Field & 21-Column Sync Rule`)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบทั้ง 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0`, และ Unit Test `verify_088.py` ครบทั้ง UI Type 1/2 vs Type 3/4, 21-Column Sync (`H`/`I`/`J` + Fallback + Excel `=SUM`), และ Template 84-col Dropdown + Import Compatibility


---

## #089 — ระบบอัปเดตเฉพาะ "ประเภทการถ่ายโอน (`transfer_type`)" แบบกลุ่มจับคู่เลข 13 หลัก (`bulk_update_transfer_type`) และอัปเดตชุดผู้สอบบรรจุ 77 รายการเป็น `"สอบคัดเลือก"` ลงฐานข้อมูลจริง
- **วันที่/เวลา:** 2026-12-31 02:02 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. สร้างปุ่มและหน้าต่าง **"🔄 อัปเดตเฉพาะ 'ประเภทการถ่ายโอน' จากไฟล์ CSV/Excel (จับคู่เลข 13 หลัก)"** (`#bulkTransferTypeModal`) ในเมนูนำเข้าหน้า `data70` พร้อม Backend Endpoint `action === 'bulk_update_transfer_type'` (Batch SQL ≤ 40 คำสั่ง/รอบ, แปลง `"สอบบรรจุ"` / `"สอบแข่งขัน"` / `"คัดเลือก"` → `"สอบคัดเลือก"` อัตโนมัติ, จับคู่เลข 13 หลักเป็นหลักพร้อมสำรองด้วยชื่อ-สกุล, อัปเดตเฉพาะคอลัมน์ `transfer_type` ไม่ทับเงินเดือน/ตำแหน่งเดิม และข้าม พ.ก.ส./ลูกจ้างชั่วคราวตามกฎข้อ 37)
  2. รันอัปเดตข้อมูลชุดรายชื่อผู้สอบบรรจุจำนวน **77 รายการ** (`สอบบรรจุ` → `สอบคัดเลือก`) ลงฐานข้อมูลจริง `personnel_data70` ทันที (แบ่ง 3 ชุด: `30 + 30 + 17`)
  3. ต่อยอดเงื่อนไขในกฎข้อที่ 37 (`.antigravityrules`), อัปเดต Cache Busting `data70.js?v=20261231d` และบันทึกประวัติ
- **ไฟล์ที่แก้ไข:**
  - `index.html`: เพิ่มปุ่ม `🔄 อัปเดตเฉพาะ 'ประเภทการถ่ายโอน' จากไฟล์ CSV/Excel (จับคู่เลข 13 หลัก)`, หน้าต่าง `#bulkTransferTypeModal` และอัปเดต Cache Busting เป็น `data70.js?v=20261231d`
  - `functions/api/slip.js`: อัปเกรด `sanitizeData70TransferType` (รองรับ `"สอบบรรจุ"`, `"คัดเลือก"`) และเพิ่ม Admin Endpoint `action === 'bulk_update_transfer_type'` พร้อม Batch ≤ 40, จับคู่ CID + ชื่อ-สกุลสำรอง, Guardrail ประเภท 3/4 และ Audit Log `BULK_UPDATE_TRANSFER_TYPE`
  - `data70.js`: อัปเกรด `normalizeData70TransferType` และเพิ่ม `openBulkTransferTypeModal`, `handleBulkTransferTypeFile`, `parseBulkTransferTypeRows`, `runBulkTransferTypeBatch` (Chunk 35 รายการ/รอบ + Auto-Retry 3 ครั้ง)
  - `.antigravityrules`: ต่อยอดเงื่อนไข Bulk Transfer-Type Updater ในกฎข้อ 37
- **ผลการตรวจสอบและรันอัปเดตฐานข้อมูลจริง:**
  - ผ่าน V8 Syntax & Global Load Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0` และ Unit Test `verify_089.py` ผ่าน 100%
  - รันอัปเดตฐานข้อมูลจริงครบทั้ง **77 / 77 รายการ** (`Chunk 1: 30`, `Chunk 2: 30`, `Chunk 3: 17`): **จับคู่เลข 13 หลักและบันทึก `transfer_type = 'สอบคัดเลือก'` สำเร็จครบ 77 คน (`100%`)**, ไม่พบในฐานข้อมูล `0` คน, ข้ามประเภท 3/4 `0` คน (สุ่มตรวจ Read-back `1103700164987`, `1331000152974`, `3331000879463` ยืนยัน `'สอบคัดเลือก'` ครบทุกจุด)


---

## #090 — กู้คืนและปรับความเสถียรเมนูกรอง 3 แบบ & ดรอปดาวน์ส่งออกไฟล์ Excel 3 แบบในรายงาน 21 คอลัมน์ (Auto Left/Right Dropdown Align + Window Bindings + Guardrail ประเภท 3/4 + กฎคุ้มครองเมนูส่งออก 3 แบบ)
- **วันที่/เวลา:** 2026-12-31 02:11 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. ตรวจสอบและปรับปรุงตัวกรอง 3 แบบ (`#smlSurvey21PersonGroup`: เรียงลำดับ `1. ข้าราชการและลูกจ้างประจำ`, `2. ลูกจ้างชั่วคราวและ พ.ก.ส.`, `3. ทุกประเภท`) ให้ทำงานและซิงก์ช่อง `#smlSurvey21ShowEmptyHospWrap` ถูกต้องครบถ้วน พร้อมเพิ่มตัวกรองป้องกันแถวว่าง/ข้าราชการหลุดเข้าโหมด `temp_pks`
  2. ปรับปรุงเมนูดรอปดาวน์ **"📥 ส่งออกไฟล์ Excel (.xlsx) ▼"** (`#smlSurvey21ExportMenu`) ให้คำนวณตำแหน่ง `left`/`right` อัตโนมัติจาก `getBoundingClientRect()` (แก้ปัญหาเมนูดรอปดาวน์โดนตัดขอบซ้ายเมื่อปุ่มขึ้นบรรทัดใหม่), เพิ่ม Hover Highlight + ชื่อปุ่มตรงตาม 3 แบบ (`รายงาน21คอลัมน์_ข้าราชการและลูกจ้างประจำ.xlsx`, `รายงาน21คอลัมน์_ลูกจ้างชั่วคราวและพกส.xlsx`, `รายงาน21คอลัมน์_ทุกประเภท.xlsx`) และผูกทุกฟังก์ชันลง `window.*`
  3. คงฟีเจอร์ `transfer_type` (#088), ปุ่มอัปเดตประเภทการถ่ายโอน (#089) และข้อมูล `77` รายการ (`J สรรหาเอง = 115 คน`) ไว้ครบถ้วน 100%
  4. ย้ำกฎคุ้มครองเมนูส่งออก 3 แบบใน **กฎข้อที่ 36** (`.antigravityrules`), อัปเดต Cache Busting `data70.js?v=20261231e` และบันทึกประวัติ
- **ไฟล์ที่แก้ไข:**
  - `index.html`: จัดเรียงตัวเลือก 1–2–3 ใน `#smlSurvey21PersonGroup`, ปรับข้อความ/สไตล์ 3 ปุ่มใน `#smlSurvey21ExportMenu` (`z-index: 10250`, `max-width: 92vw`, Hover Effect) และอัปเดต Cache Busting เป็น `data70.js?v=20261231e`
  - `data70.js`: เพิ่ม Guardrail กันแถวว่าง/ข้าราชการใน `buildSmlSurvey21ReportRows` โหมด `temp_pks`, ปรับ `toggleSmlSurvey21ExportMenu` ให้จัดตำแหน่งซ้าย/ขวาอัตโนมัติป้องกันโดนตัดขอบ, ซิงก์ `#smlSurvey21ShowEmptyHospWrap` ตอนเปิด Modal และผูกฟังก์ชันรายงาน 21 คอลัมน์ทั้งหมดลง `window.*`
  - `.antigravityrules`: เพิ่มข้อย้ำกฎคุ้มครองเมนูส่งออก 3 แบบในกฎข้อ 36
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0` และ Unit Test `verify_090.py` ครบทั้ง 3 ไฟล์ Excel + สูตร `=SUM`, Auto Left/Right Dropdown Positioning, Window Bindings และการคงฟีเจอร์ `transfer_type` / `bulkTransferTypeModal`


---

## #091 — ระบบปรับเปลี่ยนขนาดหน่วยบริการถาวร (`S ↔ M ↔ L` ใน `facility_config`) และเพิ่ม-ลดกรอบอัตรากำลังรายช่อง (`is_custom_slot = 1` / `manual_parked_slot`) ซิงค์ครบทุกเมนู + กฎข้อ 38
- **วันที่/เวลา:** 2026-12-31 02:42 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. เพิ่ม Dropdown เปลี่ยนขนาดหน่วยบริการ (`ขนาด S (7 อัตรา)`, `ขนาด M (12 อัตรา)`, `ขนาด L (14 อัตรา)`) ข้าง Dropdown เลือก รพ.สต. ในเมนู `Manpower Framework (145 รพ.สต.)` บันทึกถาวรลงตาราง `facility_config` (+ ซิงก์ `personnel_data70.sml_size/facility_size`) และซิงค์ไปยังหน้า Org Chart, ปุ่มตรวจสอบมาตรฐาน S/M/L, ไฟล์ส่งออก Microsoft Word (`.docx`) และรายงาน 21 คอลัมน์อัตโนมัติ (ขยายขนาด → เติมช่องว่างมาตรฐานอัตโนมัติ; ลดขนาด → บล็อกพร้อมรายชื่อหากคนครองเกินโควตาใหม่ หรือย้ายอัตราว่างส่วนเกินลงกล่องพักอัตโนมัติ)
  2. เพิ่มระบบ **`➕ เพิ่มตำแหน่งในกรอบ`** (`is_custom_slot = 1` แท็ก `[กรอบอนุมัติเพิ่ม]`) รายกลุ่มงานทั้งหน้าตารางและหน้า Org Chart ซึ่งระบบตรวจสอบมาตรฐาน S/M/L จะเคารพและไม่ลบช่องนี้ทิ้ง และเพิ่มปุ่ม **`📦 พัก/ลดกรอบ`** บนช่องว่าง (ย้ายลง `manpower_replaced_positions` `source_file = 'manual_parked_slot'` ลดกรอบรวมตามจริง) พร้อมปุ่ม **`♻️ กู้คืนกลับขึ้นผัง`** ในกล่องพักด้านล่างสุด
  3. ปรับการแสดงผลยอดกรอบรวมแบบ Dynamic (`กรอบมาตรฐาน M 12 อัตรา` หรือ `กรอบปรับปรุง 13 อัตรา (มาตรฐาน M 12 + เพิ่มพิเศษ 1)`) ทั้งบนหน้าเว็บและไฟล์ส่งออก Word (`.docx`)
  4. เพิ่ม **กฎข้อที่ 38 (`Dynamic Facility Size Override & Custom Slot Adjustment Rule`)** ใน `.antigravityrules`, อัปเดต Cache Busting `data70.js?v=20261231f` และบันทึกประวัติ
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่มตาราง `facility_config` (`ensureFacilityConfigTable`, `loadFacilitySizeOverridesMap`), เพิ่มคอลัมน์ `is_custom_slot TINYINT(1)` บน `manpower_framework`, อัปเกรด `buildWebFirstSlotsForHospital`, `alignHospitalToStandardStructure`, `validateManpowerFrameworkSlotsStandard2570`, `get_manpower_framework`, `align_manpower_standard`, `get_sml_survey_21col_chunk`, `get_manpower_org_chart_docx_batch`, `save_manpower_framework` และเพิ่ม 4 Admin Endpoints (`update_facility_size`, `add_custom_manpower_slot`, `park_manpower_slot`, `restore_parked_manpower_slot`)
  - `index.html`: เพิ่ม `#mfFacilitySizeSelect` + ปุ่ม `💾 เปลี่ยนขนาด`, `#mfStatTotalSub`, หน้าต่าง `#mfAddCustomSlotModal` และอัปเดต Cache Busting เป็น `data70.js?v=20261231f`
  - `data70.js`: เพิ่ม `isCustomMfSlotClient`, `formatDynamicFrameworkSummaryLabel`, `applyManpowerFacilitySizeChange`, `openAddCustomSlotModal`, `submitAddCustomManpowerSlot`, `parkManpowerVacantSlot`, `restoreParkedManpowerSlot` และอัปเกรด `loadManpowerFramework`, `renderManpowerSummaryCards`, `renderManpowerEditor`, `renderManpowerOrgChart`, `buildReplacedPositionsArchiveHtml`, `buildSingleHospitalOrgChartDocxBodyXml`, `validateManpowerFrameworkSlotsClient`
  - `.antigravityrules`: เพิ่ม **กฎข้อที่ 38**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0` และ Unit Test `verify_091.py` ทั้งฝั่ง Frontend (Dynamic Label, Custom Slot Validation, DOCX XML) และฝั่ง Backend (`overrideSize: 'M'` + preserve `is_custom_slot=1` = 13 slots, `manualParkedByGroup` ลดกรอบ S 7→6) ผ่าน 100%


---

## #092 — แก้ไขข้อผิดพลาด `"กรุณาระบุ รพ.สต. และขนาด (S / M / L) ให้ถูกต้อง"`, ปุ่มค้าง `"⏳ กำลังปรับขนาด..."` และการย้ายอัตราว่างส่วนเกินลงกล่องพักตอนลดขนาด L→M / M→S
- **วันที่/เวลา:** 2026-12-31 02:54 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. Normalize พารามิเตอร์การเปลี่ยนขนาดหน่วยบริการให้ครบทุกชื่อ Key ทั้งฝั่ง Frontend (`sml_seq`, `hoscode`, `hname`, `hospname`, `size`, `new_size`, `sml_size` พร้อม Fallback หา `hoscode` จาก `chospital_sisaket.js`) และฝั่ง Backend (`update_facility_size` / `change_facility_size` รองรับ `hoscode`/`hos_code`/`hospcode`, `size`/`new_size`/`sml_size`/`facility_size` และสกัดตัวอักษร `S`/`M`/`L` จากข้อความเต็มเช่น `"ขนาด M (12 อัตรา)"` อัตโนมัติ)
  2. ครอบการทำงานด้วย `try { ... } finally { ... }` เพื่อคืนสถานะปุ่ม `#btnMfApplyFacilitySize` กลับเป็นปกติเสมอไม่ให้ค้างอยู่ที่ `"⏳ กำลังปรับขนาด..."`
  3. ปรับ `alignHospitalToStandardStructure` เพิ่ม `archiveAllExcessVacantsOnShrink: true` เพื่อย้ายช่องอัตราว่างส่วนเกินทั้งหมดจากการลดขนาด (`L→M` 2 อัตรา / `M→S` 5 อัตรา) ลงกล่องพักด้านล่างสุดพร้อมรีเฟรชผังโครงสร้างและยอดรวมทันที
  4. ต่อยอดเงื่อนไขในกฎข้อที่ 38 (`.antigravityrules`), อัปเดต Cache Busting `data70.js?v=20261231g` และบันทึกประวัติ
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม `normalizeFacilitySizeCode()`, เพิ่ม `archiveAllExcessVacantsOnShrink` ใน `alignHospitalToStandardStructure`, อัปเกรด `update_facility_size` (รองรับ alias `change_facility_size` + ทุกชื่อ Key + Fallback หา `sml_seq` จาก `hoscode`/`hname` + ล้าง `manual_parked_slot` เดิมตอนเปลี่ยนขนาด)
  - `data70.js`: เพิ่ม `normalizeFacilitySizeCodeClient()`, อัปเกรด `applyManpowerFacilitySizeChange` (ส่งครบทุก Key + Fallback `hoscode` + `try...finally` คืนปุ่ม + รีเฟรชผังทันที + Alias `changeFacilitySize` / `updateFacilitySize`)
  - `index.html`: อัปเดต Cache Busting เป็น `data70.js?v=20261231g`
  - `.antigravityrules`: ต่อยอดกฎข้อที่ 38 (`#092`)
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax & Global Load Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0` และ Unit Test `verify_092.py` (Normalize `"ขนาด M (12 อัตรา)" → "M"`, L 14 → M 12 + เก็บ 2 อัตราว่างลงกล่องพัก) ผ่าน 100%


---

## #093 — แก้ไขต้นตอจริงของ `"❌ กรุณาระบุ รพ.สต. และขนาด (S / M / L) ให้ถูกต้อง"` (ลบ Handler `action === 'update_facility_size'` ตัวเก่าซ้ำซ้อนในบล็อก ว 42 บรรทัดที่ 8470 ที่ดักรับ Request ก่อนถึง Handler ใหม่)
- **วันที่/เวลา:** 2026-12-31 03:03 (+07:00)
- **สาเหตุที่พบ:** ใน `functions/api/slip.js` มี Handler เก่า `if (action === 'update_facility_size')` อยู่ในบล็อก ว 42 Simulator ที่บรรทัด 8470 ซึ่งอ่านเฉพาะ `body.facility_size` เพียง Key เดียว และดักรับคำขอไปก่อนถึง Handler ใหม่ที่บรรทัด 13576 ทำให้ฟ้องข้อความ `"กรุณาระบุ รพ.สต. และขนาด (S / M / L) ให้ถูกต้อง"` เสมอ
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: ลบ `action === 'update_facility_size'` ออกจากบล็อก ว 42 เก่า (บรรทัด 8398 และ 8470–8500) เพื่อให้ทุกคำขอ (`Manpower Framework` และ `ว 42 Simulator`) วิ่งเข้า Handler กลางชุดเดียวที่บันทึก `facility_config`, ปรับโครงสร้าง `manpower_framework`, ย้ายอัตราว่างส่วนเกินลงกล่องพัก และส่งคืน `facility_size` + `quota` ครบถ้วน
  - `data70.js`: เพิ่ม Key `facility_size: newSize` ใน Payload ของ `applyManpowerFacilitySizeChange`
  - `index.html`: อัปเดต Cache Busting เป็น `data70.js?v=20261231h`
- **ผลการตรวจสอบ (Verification):**
  - ตรวจสอบ `action === 'update_facility_size'` ใน `slip.js` เหลือเพียง 1 จุดเดียว (Zero Duplicate Handlers), ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0` และ Push ขึ้น `origin/main`


---

## #094 — ระบบตรวจสอบและอัปเดตระดับจากคำสั่งเลื่อนระดับ (คำสั่ง อบจ.ศรีสะเกษ ที่ 2614/2569 ลว. 26 พฤศจิกายน 2569 — พยาบาลวิชาชีพ ระดับชำนาญการพิเศษ 45 ราย) พร้อมเครื่องมือ Admin UI นำเข้าไฟล์คำสั่งในหน้าจัดการ data70
- **วันที่/เวลา:** 2026-12-31 04:05 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. สร้าง Endpoint `action === 'bulk_update_promotion_order'` ใน `functions/api/slip.js` (สิทธิ์ Admin, แบ่งชุดไม่เกิน 40 รายการ/รอบ, รองรับทั้ง `dry_run` และ Commit จริง) ด้วยตรรกะจับคู่แบบ **Name-First + Position-Verified Similarity Matching** (ตัดคำนำหน้าชื่อ/ช่องว่าง, จับคู่ชื่อ-สกุลตรงก่อน, ตามด้วยเลขที่ตำแหน่งเดิม/ใหม่ที่ต้องผ่าน `isSimilarThaiPersonName` เพื่อป้องกันจับคู่ข้ามบุคคลเมื่อเลขตำแหน่งเก่าถูกย้ายไปให้คนอื่นแล้ว, และ Fuzzy Matching สำหรับชื่อสะกดต่าง 1–2 อักษร)
  2. บันทึกอัปเดต `current_level = 'ชำนาญการพิเศษ'`, คงคำนำหน้า `ผอ.รพ.สต.` หากมีอยู่แล้ว, เปลี่ยน `position_no` เฉพาะกรณีคำสั่งระบุเลขใหม่ต่างจากเลขเดิม (`old_position_no != new_position_no`) พร้อม Guardrail ห้ามซ้ำผู้ครองอื่นและห้ามเขียนทับเลขตำแหน่งใหม่กว่าในกรอบ 2570, ปรับเงินเดือนแบบ Non-Downgrade (เฉพาะเมื่อสูงกว่าเงินเดือนเดิม), บันทึกประวัติการเปลี่ยนตำแหน่ง/ระดับ (`change_date_i / change_pos_i / change_level_i`) + `position_history` (ป้องกันบันทึกซ้ำด้วย Tag `ที่ <orderNo>`), และซิงค์ไปยัง `manpower_framework` และ `tbmain` อัตโนมัติ
  3. เพิ่มปุ่ม **"📜 นำเข้า/อัปเดตระดับจากคำสั่งเลื่อนระดับ (จับคู่เลขตำแหน่ง / ชื่อ-สกุล)"** และ Modal `#bulkPromotionOrderModal` ในหน้าจัดการฐานข้อมูลบุคลากร (`index.html` + `data70.js`) รองรับไฟล์ `.xlsx` / `.xls` / `.csv`, กรอกเลขที่/วันที่คำสั่ง, ตรวจสอบก่อนบันทึก (Dry-Run) และยืนยันอัปเดตจริงพร้อมแถบความคืบหน้า
  4. รันอัปเดตข้อมูลจริงทั้ง 45 รายตามคำสั่ง ที่ 2614/2569 ลงฐานข้อมูลพร้อมตรวจสอบ Read-Back ครบทุกรายการ
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม `action === 'bulk_update_promotion_order'` (Commits `3017315`, `d624895`, `cd0efb3`)
  - `index.html`: เพิ่มปุ่มและ Modal `#bulkPromotionOrderModal` + อัปเดต Cache Busting เป็น `data70.js?v=20261231k`
  - `data70.js`: เพิ่มฟังก์ชัน `openBulkPromotionOrderModal`, `closeBulkPromotionOrderModal`, `parseBulkPromotionOrderRows`, `handleBulkPromotionOrderFile`, `runBulkPromotionOrderBatch`
- **ผลการดำเนินงานบนฐานข้อมูลจริง (คำสั่ง ที่ 2614/2569 จำนวน 45 ราย):**
  - **จับคู่และอัปเดตสำเร็จ:** **42 / 42 ราย** (ครบ 100% ของบุคลากรในสังกัด รพ.สต. — จับคู่ด้วยชื่อ-สกุล 37 ราย + จับคู่เลขตำแหน่งยืนยันชื่อคล้าย 5 ราย เช่น ธนิดา/ธนิถา, ทิพย์วดี/ทิพย์ดี, สมุนา/สุมนา, ปุญญารัศม์/ปุญญารัศมิ์, คำภู่/คำกู่, ก้องกิดาการ/ก้องกิดากร)
  - **ไม่พบในฐานข้อมูล รพ.สต. (`personnel_data70`):** **3 ราย** (ลำดับ 1–3 สังกัด `กลุ่มงานบริการการแพทย์ฉุกเฉิน` อบจ. สำนักงานกลาง: นางกนกพร จตุพรรัตนะพันธ์, นางชญาพัฒน์ ฤทธิเดช, นางธวัลรัตน์ พันธีรโรจน์ — ไม่ใช่บุคลากร รพ.สต.)
  - **คำเตือนที่ระบบป้องกันไว้ (1 ราย):** ลำดับ 4 `นางลักขณี สมรัตน์` (รพ.สต.บ้านภูทอง) เลขตำแหน่งใหม่ตามคำสั่ง `55-1-06-3602-072(ถ)` มีผู้ครองอยู่แล้วในฐานข้อมูล (`นางสาวสาวิกา โหรา` รพ.สต.บ้านโพธิ์) ระบบจึงคงเลขเดิม `55-1-06-3602-180(ถ)` ไว้ พร้อมอัปเดตระดับ `ชำนาญการพิเศษ` และประวัติคำสั่งเรียบร้อยแล้ว
  - **คงเลขตำแหน่งใหม่กรอบ 2570:** ลำดับ 5 `นางวลาภรณ์ สินไชย` (`377(ถ)`), ลำดับ 6 `นางเยาวรัตน์ ไกรรักษ์` (`378(ถ)`), ลำดับ 35 `นายก้องกิดากร เมธาวรธันย์` (`389(ถ)`) และกู้คืน 6 รายการที่เคยชนเลขเก่าตอนทดสอบรอบแรกจนสะอาด 100% (Verified via `get_data70` Read-Back)
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0`, และยืนยันผลฐานข้อมูลจริงผ่าน API Read-Back ครบ 100%


---

## #095 — ตรวจสอบและอัปเดตระดับ "ชำนาญการ" ตามคำสั่ง อบจ.ศรีสะเกษ ที่ 2540/2569 (31 ราย), เพิ่มกฎ Non-Downgrade ระดับ + แก้ HTTP 503 (2-Phase Query), เพิ่มปุ่มไฟล์ตัวอย่าง 2 คำสั่ง (.xlsx) และบล็อกอัปโหลด .pdf ทันที
- **วันที่/เวลา:** 2026-12-31 05:25 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. อัปเกรด `action === 'bulk_update_promotion_order'` ใน `functions/api/slip.js`:
     - ปรับเป็น **2-Phase Lightweight Query** (Phase 1 ดึงเฉพาะ 7 คอลัมน์หลักสำหรับจับคู่, Phase 2 ดึงคอลัมน์เต็มรวม `change_date_1..14` เฉพาะ CID ที่จับคู่ได้เท่านั้น) ลดการใช้ CPU บน Cloudflare Worker กว่า 90% แก้ปัญหา HTTP 503 (`Error 1102`) ถาวร
     - เพิ่ม **Non-Downgrade Level Rule** (`comparePositionLevels`): ห้ามลดระดับเดิมที่สูงกว่า (เช่น `ชำนาญการพิเศษ` → `ชำนาญการ`) โดยยังคงระดับเดิมไว้ทั้งใน `personnel_data70`, `manpower_framework`, และ `tbmain` พร้อมแจ้งเตือนใน `warnings` และยังคงบันทึกประวัติคำสั่งลงแท็บประวัติ
  2. รันตรวจสอบและอัปเดตข้อมูลจริงครบ **31 / 31 ราย** ตามคำสั่ง อบจ.ศรีสะเกษ ที่ `2540/2569` ลงวันที่ `2569-11-06` (มีผล `2569-09-09`) ครอบคลุม 4 สายงาน (`พยาบาลวิชาชีพ` 11 ราย, `แพทย์แผนไทย` 5 ราย, `นักสาธารณสุข` 2 ราย, `นักวิชาการสาธารณสุข` 13 ราย) พร้อมซิงค์ `manpower_framework` และ `tbmain`
  3. สร้างไฟล์ตัวอย่าง Excel 2 ไฟล์ใน `templates/`:
     - `templates/Template_Promotion_Order_2540_2569.xlsx` (31 ราย, 2 ชีต)
     - `templates/Template_Promotion_Order_2614_2569.xlsx` (45 ราย, 2 ชีต)
     และเพิ่มปุ่มดาวน์โหลดคู่กันในหน้าต่าง `#bulkPromotionOrderModal` พร้อมอัปเดต Cache Busting เป็น `data70.js?v=20261231l`
  4. เพิ่มระบบ **บล็อกการอัปโหลดไฟล์ `.pdf` (และนามสกุลอื่นนอกเหนือจาก `.xlsx/.xls/.csv`) ทันทีที่เลือกไฟล์** ใน `handleBulkPromotionOrderFile` (`data70.js`) ล้างค่า input และแจ้งเตือนทันทีเพื่อป้องกันตัวอักษรต่างดาวและ HTTP 503 รวมถึง Auto-Fill เลขที่คำสั่ง/วันที่/ระดับเมื่อเลือกไฟล์ `2540` หรือ `2614`
- **ไฟล์ที่สร้าง / แก้ไข:**
  - `functions/api/slip.js`: อัปเกรด `bulk_update_promotion_order` (2-Phase Lightweight Query + Non-Downgrade Level Rule)
  - `templates/Template_Promotion_Order_2540_2569.xlsx` (สร้างใหม่ — 31 ราย)
  - `templates/Template_Promotion_Order_2614_2569.xlsx` (สร้างใหม่ — 45 ราย)
  - `index.html`: เพิ่มปุ่มดาวน์โหลดไฟล์ตัวอย่างคำสั่ง `2540/2569 (31 ราย).xlsx` คู่กับ `2614/2569 (45 ราย).xlsx` + คำเตือนห้ามอัปโหลด `.pdf` + อัปเดต Cache Busting เป็น `data70.js?v=20261231l`
  - `data70.js`: บล็อก `.pdf` ทันทีใน `handleBulkPromotionOrderFile`, Auto-Fill ข้อมูลคำสั่ง `2540`/`2614`, และแสดงป้าย `🛡️ คงระดับเดิม` + กล่องคำเตือนในตารางผลลัพธ์
- **ผลการดำเนินงานบนฐานข้อมูลจริง (คำสั่ง ที่ 2540/2569 จำนวน 31 ราย):**
  - **จับคู่และอัปเดตสำเร็จ:** **31 / 31 ราย (100%)** | **ไม่พบ:** **0 ราย** | **ลดระดับที่ถูกป้องกัน:** **0 ราย** (ทุกรายเป็นระดับ `ชำนาญการ` และซิงค์ `manpower_framework` + `tbmain` ครบถ้วน)
  - **จับคู่ด้วยชื่อ-สกุลตรง:** 29 ราย | **จับคู่ด้วยเลขที่ตำแหน่งยืนยันชื่อคล้าย:** 2 ราย (ลำดับ 14 `นางสาวณัฐญานันท์ ศรีวงศ์` → `ศรีวงษ์`, ลำดับ 26 `นางสาวกฤติยาภรณ์ บุญทน` → `บุญมาทน`)
  - **ปรับเงินเดือนขึ้นตาม Non-Downgrade Salary Rule:** **1 ราย** — ลำดับ 29 `นางสาววรรณิดา จันทะกรณ์` (`รพ.สต.บ้านปราสาท อ.ขุขันธ์`, `55-1-06-3601-264(ถ)`) ปรับเงินเดือน `24,090 → 24,490` บาท (อีก 30 รายคงเงินเดือนปัจจุบันที่สูงกว่าหรือเท่ากับคำสั่ง)
  - **บันทึกประวัติคำสั่ง ที่ 2540/2569 (`2569-11-06`, มีผล `2569-09-09`):** ครบทั้ง 31 ราย (เติมช่อง `change_date_i/change_pos_i/change_level_i` เพิ่มให้ 5 รายที่ยังไม่มี และบันทึกใน `position_history` ครบทุกราย)
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0`
  - ตรวจสอบดาวน์โหลดไฟล์ตัวอย่างทั้ง 2 ไฟล์ผ่าน Cloudflare Pages จริง (`HTTP 200`) และ Read-Back `get_data70` ยืนยันข้อมูลจริงครบถ้วน


---

## #096 — ระบบ Auto-Sync สังกัด รพ.สต. / รหัสสถานพยาบาล 5 หลัก / ตำบล / อำเภอ / ตำแหน่ง ครบทุกฟิลด์จาก `personnel_data70` → `tbmain` & `person` + One-Time Full Sync (825 คน / 147 แห่ง) + ปุ่มซิงค์ 2 หน้าต่าง + กฎข้อ 39
- **วันที่/เวลา:** 2026-12-31 16:22 (+07:00)
- **สาเหตุที่พบ:**
  1. `syncData70ToLegacyTables()` เดิมคงค่า `hoscode` เก่าไว้เมื่อย้ายสังกัด (`ELSE hoscode`), ไม่ได้ Upsert แถวใหม่ใน `person` หากยังไม่มีแถว, ไม่ได้เติม `tam1`/`amp1` สำรองจาก `chospital_sisaket.js` และไม่ได้อัปเดต `person.nname`/`person.nposit`/`person.nobank`
  2. `action === 'sync_all_data70_to_tbmain'` เดิมอัปเดตเฉพาะ `tbmain` (`nname`, `nposit`, `nobank`, `mbphone`, `email`) โดยไม่ได้อัปเดตสังกัด รพ.สต., ตำบล, อำเภอ และรหัส 5 หลัก (`hosp1`, `tam1`, `amp1`, `hoscode`) ในตาราง `person` เลย ส่งผลให้ผู้ย้ายสังกัด (เช่น `นายไตรภพ วงษ์ปลั่ง`) ยังค้างสังกัดเดิมเป็น `กองสาธารณสุข อบจ.ศรีสะเกษ` (`hoscode = 00000`)
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`:
    - เพิ่ม `resolveLegacyHospitalInfo()` (เชื่อม `chospital_sisaket.js` + `SISAKET_DIST_CODE_TO_NAME` แยก `hosp1`, `tam1`, `amp1`, `provine1 = 'จ.ศรีสะเกษ'`, `hoscode` 5 หลัก)
    - อัปเกรด `syncData70ToLegacyTables()` ให้จับคู่ด้วย `REPLACE(TRIM(idno), '-', '') = cid`, อัปเดต `tbmain` ครบ (`nname`, `nposit`, `nobank`, `mbphone`, `email`, `dayup`), Upsert `person` ครบทุกฟิลด์ (`nname`, `nposit`, `nobank`, `hosp1`, `tam1`, `amp1`, `provine1`, `hoscode` ทับรหัสเดิมทันทีเมื่อย้ายสังกัด, `mbphone`, `email`) และ `tbdetail` — ทำงานอัตโนมัติใน `save_data70`, `import_data70_batch` และอัปเดต `person.nposit` เพิ่มใน `bulk_update_promotion_order`
    - อัปเกรด `sync_all_data70_to_tbmain` ด้วย Indexed Join + Derived Table `hmap` (`UNION ALL` ~147 แห่ง) ซิงค์ทั้ง `tbmain`, `person` (Upsert + อัปเดตสังกัด/ตำบล/อำเภอ/รหัส 5 หลักครบ) และ `tbdetail` (เฉพาะแถวที่เลขบัญชีเปลี่ยน) ภายใน ~6.5 วินาที (ไม่ Timeout)
  - `index.html`: เพิ่ม/อัปเดตปุ่ม **"🔄 ซิงค์สังกัด/ตำแหน่งจาก data70 → tbmain"** ทั้งหน้า `data70` (`#btnSyncAllD70ToMain`) และหน้าต่างจัดการ `tbmain` (`#btnPmSyncAllD70ToMain`) + อัปเดต Cache Busting เป็น `data70.js?v=20261231m`
  - `data70.js`: อัปเกรด `syncAllData70ToTbmain()` / `executeSyncAllData70ToTbmain()` ให้ล็อก/คืนสถานะทั้ง 2 ปุ่ม และรีเฟรชตาราง `tbmain` อัตโนมัติหลังซิงค์เสร็จ
  - `.antigravityrules`: เพิ่ม **กฎข้อที่ 39 (`Data70 to Tbmain Real-Time Sync Rule`)**
- **ผลการซิงค์ฐานข้อมูลจริงและการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0`
  - รัน One-Time Full Sync (`sync_all_data70_to_tbmain`) สำเร็จภายใน **6.57 วินาที**: ซิงค์ครบ **`825` คน** ในทั้ง `tbmain` และ `person` ครอบคลุม **`147` หน่วยบริการ**
  - ยืนยันผล Read-Back ของ **`นายไตรภพ วงษ์ปลั่ง`** (`3330500924840`) ผ่าน `tbmain_person_search`: อัปเดตจาก `กองสาธารณสุข อบจ.ศรีสะเกษ / ต.หนองไผ่ / อ.เมืองศรีสะเกษ / 00000` → **`รพ.สต.บ้านนิคมซอยกลาง / ต.หนองฉลอง / อ.ขุขันธ์ / จ.ศรีสะเกษ / hoscode: 03373`** และตำแหน่ง **`เจ้าพนักงานสาธารณสุข ชำนาญงาน`** ถูกต้อง 100%


---

## #097 — ระบบ "นำเข้าคำสั่งย้ายตำแหน่ง (Two-Pass Cross-Table Transfer Engine เชื่อมโยงครบ 4 ตาราง)" + ตารางจัดเก็บประวัติคำสั่งไม่จำกัดรอบ (`personnel_orders`) + รันคำสั่งย้าย `2524/2569` (11 ราย) & ซิงค์ `2614/2569` (42 ราย) + `2540/2569` (31 ราย) + กฎข้อ 40
- **วันที่/เวลา:** 2026-12-31 16:30 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. สร้างตารางประวัติคำสั่ง **`personnel_orders`** (`ensurePersonnelOrdersTable` แคชผ่าน `_ensuredTablesCache.personnelOrders`) รองรับการเก็บประวัติย้าย/เลื่อนระดับ/บรรจุรับโอนแบบ One-to-Many ไม่จำกัดรอบ พร้อม Index บน `cid`, `order_no`, `effective_date` และ Unique Key `(cid, order_no, effective_date)` ป้องกันการนำเข้าซ้ำ (Upsert)
  2. สร้าง **`Two-Pass Cross-Table Transfer Engine`** (`action === 'bulk_transfer_order'` ใน `functions/api/slip.js`):
     - **รอบที่ 1 (ปลดตำแหน่งเดิม):** ค้นหาด้วยชื่อ-สกุล/เลขตำแหน่งเดิม แล้วปลดชื่อออกจากช่องเดิมใน `manpower_framework` ให้คืนสถานะเป็น `[ อัตราว่าง ]` ของ รพ.สต. เดิม
     - **รอบที่ 2 (บรรจุตำแหน่งใหม่ + ซิงค์ครบ 4 ตาราง):** อัปเดตพร้อมกันทั้ง (1) `personnel_data70`, (2) `manpower_framework`, (3) `tbmain` & `person` (ซิงค์ `hosp1`, `hoscode` 5 หลัก, `tam1`, `amp1` จาก `chospital_sisaket`, `nposit` ครบ 100%), และ (4) `personnel_orders`
     - เพิ่ม Endpoints `list_personnel_orders`, `save_personnel_order`, `delete_personnel_order`, `backfill_promotion_orders_to_history` และผูก `bulk_update_promotion_order` ให้บันทึกลง `personnel_orders` อัตโนมัติ
  3. สร้างไฟล์ต้นแบบ `templates/Template_Transfer_Order_2524_2569.xlsx` (11 ราย, 2 ชีต) และเพิ่ม UI หน้าเว็บใน `index.html` + `data70.js`:
     - ปุ่ม **"🚚 นำเข้าคำสั่งย้ายตำแหน่ง (เชื่อมโยงทุกตาราง)"** (`#bulkTransferOrderModal`, รองรับ `.xlsx/.xls/.csv`, บล็อก `.pdf` ทันที, ปุ่มโหลดไฟล์ต้นแบบ, Dry-Run & Commit)
     - ปุ่ม **"📚 ทะเบียนประวัติคำสั่งย้าย/เลื่อนระดับทั้งหมด"** (`#personnelOrdersRegistryModal`, ค้นหาตามชื่อ/เลขที่คำสั่ง/รพ.สต. + ส่งออก Excel `.xlsx`)
     - ตารางประวัติคำสั่งรายบุคคลจาก `personnel_orders` ในหน้าต่างแก้ไขข้อมูลส่วนบุคคล (แท็บ 2 & แท็บ 4 เรียงจากล่าสุด พร้อมปุ่มเพิ่ม/ลบรายบรรทัด)
  4. รันนำเข้าคำสั่งย้าย อบจ.ศรีสะเกษ ที่ **`2524/2569`** (ลงวันที่ `2569-12-29`) ครบทั้ง **11 ราย** และซิงค์คำสั่งเลื่อนระดับ `2614/2569` + `2540/2569` เข้าตาราง `personnel_orders` ทันที
  5. เพิ่ม **กฎข้อที่ 40 (`Two-Pass Transfer & Multi-Order History Table Rule`)** ใน `.antigravityrules` และอัปเดต Cache Busting เป็น `data70.js?v=20261231n`
- **ผลการดำเนินงานบนฐานข้อมูลจริงและการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0`, ยืนยันดาวน์โหลด `Template_Transfer_Order_2524_2569.xlsx` (`HTTP 200`, 8,333 bytes)
  - นำเข้าคำสั่งย้าย ที่ **`2524/2569`** สำเร็จครบ **11 / 11 ราย (100%)**, ปลดช่องเดิมใน `manpower_framework` ครบ **11 ช่อง**, บรรจุช่องใหม่ + ซิงค์ `personnel_data70`, `manpower_framework`, `tbmain/person` (รหัส 5 หลักตรงทุกแห่ง) และบันทึก `personnel_orders` ครบถ้วน
  - ซิงค์ประวัติคำสั่งเลื่อนระดับเข้า `personnel_orders` สำเร็จครบ: `2614/2569` (**42 ราย**) + `2540/2569` (**31 ราย**) รวมยอดในทะเบียน `personnel_orders` ปัจจุบัน **`84` รายการ** (`2524/2569`: 11, `2540/2569`: 31, `2614/2569`: 42)


---

## #098 — ระบบจัดการสถานะเมื่อครบกำหนดสัญญาจ้าง (ยังอยู่ในสัญญา / ต่อสัญญา / ไม่ต่อสัญญา / ลาออก) พร้อมแถบแจ้งเตือนอัตโนมัติ ป้ายในตาราง บันทึกประวัติลง `personnel_orders` และกฎข้อ 41
- **วันที่/เวลา:** 2026-12-31 16:48 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. เพิ่มช่องเลือก **"สถานะสัญญาจ้าง (`contract_status`)"** 4 ตัวเลือก (`ยังอยู่ในสัญญา (ปกติ)`, `1. ต่อสัญญา`, `2. ไม่ต่อสัญญา`, `3. ลาออก`) ในกรอบข้อมูลสัญญาจ้างลูกจ้างชั่วคราวเงินบำรุง / พ.ก.ส. (`#d70TempContractBox`) พร้อมแถบแจ้งเตือนอัตโนมัติสีแดง/ส้มเมื่อใกล้ครบกำหนดภายใน 30 วันหรือเลยวันสิ้นสุดสัญญาแล้ว และแสดงป้ายกำกับ `[ครบกำหนดสัญญา]` / `[ใกล้ครบสัญญา X วัน]` / `[ไม่ต่อสัญญา]` / `[ลาออก]` ในตารางรายชื่อหลักของ `data70`
  2. รองรับกลไกการทำงานครบทั้ง 3 กรณีเมื่อแอดมินเลือกและกดบันทึก:
     - **`1. ต่อสัญญา`**: เปิดฟอร์มย่อยกรอกวันเริ่ม-สิ้นสุดสัญญารอบใหม่ (ตั้งค่าเริ่มต้นวันถัดจากวันสิ้นสุดเดิม + 1 ปีอัตโนมัติ) และเลขที่คำสั่ง/สัญญา → เก็บประวัติสัญญารอบเดิมลง `personnel_orders` (`order_type = 'ต่อสัญญาจ้าง'`) แล้วอัปเดตวันสัญญารอบใหม่พร้อมรีเซ็ต `contract_status` กลับเป็น `ยังอยู่ในสัญญา (ปกติ)`
     - **`2. ไม่ต่อสัญญา` / `3. ลาออก`**: เปิดช่องระบุวันที่พ้นสภาพและหมายเหตุ → บันทึกประวัติลง `personnel_orders` (`order_type = 'ไม่ต่อสัญญา'` หรือ `'ลาออก'`), อัปเดต `employment_status` เป็นพ้นสภาพและปลดออกจากผู้ปฏิบัติงานปัจจุบันในผังโครงสร้างและรายงาน 21 คอลัมน์ (คงประวัติไว้ในฐานข้อมูลเพื่อสืบค้นและออกหนังสือรับรองได้)
  3. เพิ่มคอลัมน์ `contract_status`, `contract_end_reason`, `resign_date` ในทั้งตาราง `personnel_data70` และ `temp_maintenance_personnel` (ผ่าน `_ensuredTablesCache` Fast-Path Migration) และรองรับครบใน `save_data70` และ `list_data70`
  4. แสดงประวัติการต่อสัญญาจ้าง/ไม่ต่อสัญญา/ลาออก เรียงจากล่าสุดในแท็บ 2 (`#d70PersonOrdersList_tab2`) และทะเบียนประวัติคำสั่งทั้งหมด (`#personnelOrdersRegistryModal`)
  5. เพิ่ม **กฎข้อที่ 41 (`Temporary & MOPH Employee Contract Renewal / Termination Rule`)** ใน `.antigravityrules` และอัปเดต Cache Busting เป็น `data70.js?v=20261231o`
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่มคอลัมน์ `contract_status`, `contract_end_reason`, `resign_date` บน `personnel_data70` & `temp_maintenance_personnel`, เพิ่ม `'ไม่ต่อสัญญา'`/`'ลาออก'` ในชุดสถานะพ้นสภาพ (`SEPARATED_STATUS_SET`, `ALLOWED_EMP_STATUSES`), เพิ่มตรรกะต่อสัญญา/พ้นสภาพพร้อมบันทึก `personnel_orders` ใน `save_data70`, และเพิ่มคอลัมน์สัญญาใน `list_data70` Light Mode
  - `index.html`: เพิ่ม `#d70ContractExpiryAlert`, `#d70_contract_status`, `#d70ContractRenewBox`, `#d70ContractTermBox`, ตัวเลือก `ต่อสัญญาจ้าง`/`ไม่ต่อสัญญา`/`ลาออก` ในแท็บ 2 & ทะเบียนประวัติคำสั่ง และอัปเดต Cache Busting เป็น `data70.js?v=20261231o`
  - `data70.js`: เพิ่ม `evaluateTempContractExpiry`, `updateD70ContractExpiryAlert`, `onD70ContractStatusChange`, `renderTempContractStatusBadge`, อัปเดต `MF_SEPARATION_STATUS_STYLES`, `populateData70Form`, `saveData70Form`, และตาราง `loadAdminData70List`
  - `.antigravityrules`: เพิ่ม **กฎข้อที่ 41**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0`, และ Commit & Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #099 — ระบบจัดเก็บชื่อ รพ.สต. ที่แก้ไขถาวร (`facility_overrides`) + Global Override Merge ทับ `CHOSPITAL_SISAKET` & `DATA70_HOSPITALS` ทันทีเมื่อโหลดหน้าเว็บ + แก้ไขรหัส `03315` (`รพ.สต.บ้านนาขนวน ต.ขนุน อ.กันทรลักษ์`) + กฎข้อ 42
- **วันที่/เวลา:** 2026-12-31 16:56 (+07:00)
- **สาเหตุที่พบ:** เมื่อแอดมินเปลี่ยนชื่อ รพ.สต. ในเมนู "ศูนย์แก้ไขข้อมูลหลัก & ซิงก์ทุกตารางที่เชื่อมโยง" ระบบอัปเดตฐานข้อมูลแล้ว แต่ Dropdown `[1]..[145]` และตารางรายชื่อหน่วยบริการยังดึงจาก `DATA70_HOSPITALS` / `chospital_sisaket.js` ที่เป็นค่าตั้งต้นในไฟล์ Static (เช่น `sml_seq = 39` ยังพิมพ์เป็น `รพ.สต.บ้านนาชนวน`)
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`:
    - สร้างตาราง **`facility_overrides`** (`hoscode PRIMARY KEY`, `sml_seq`, `hospname`, `tambon`, `amphur`, `full_name`, `sml_size`, `updated_at`) ผ่าน `_ensuredTablesCache.facilityOverrides`
    - เพิ่ม `upsertFacilityOverride()`, ผูกบันทึกลง `facility_overrides` อัตโนมัติใน `master_cascade_update_hospital`, และเพิ่ม Endpoints `action === 'get_facility_overrides'` (Public Read-Only สำหรับโหลดหน้าเว็บ) และ `action === 'save_facility_override'` (Admin)
  - `data70.js`:
    - สร้างฟังก์ชันกลาง **`applyFacilityOverrides(overrides)`** และ **`loadAndApplyFacilityOverrides()`** ทำงานทันทีเมื่อโหลดหน้าเว็บและหลังกดบันทึกใน `commitMasterCascadeHospital()` เพื่อ Merge ทับ `CHOSPITAL_SISAKET_ROWS`, `DATA70_HOSPITALS`, `MANPOWER_PLAN_2570_HOSPITALS` และรีเฟรช Dropdown `[1]..[145]` ทุกจุดทันที
    - แก้ไข `sml_seq: 39` ใน `DATA70_HOSPITALS` จาก `รพ.สต.บ้านนาชนวน` → **`รพ.สต.บ้านนาขนวน ต.ขนุน อ.กันทรลักษ์`**
  - `chospital_sisaket.js` & `functions/api/chospital_sisaket.js`: อัปเดตรหัส `03315` เป็น **`โรงพยาบาลส่งเสริมสุขภาพตำบลบ้านนาขนวน ตำบลขนุน`** (`distcode = "04"` อ.กันทรลักษ์)
  - `index.html`: อัปเดต Cache Busting เป็น `chospital_sisaket.js?v=20261231a` และ `data70.js?v=20261231p`
  - `.antigravityrules`: เพิ่ม **กฎข้อที่ 42 (`Persistent Facility Name Override Rule`)**
- **ผลการอัปเดตฐานข้อมูลจริงและการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0`
  - บันทึกรหัส `03315` (`sml_seq = 39`, `รพ.สต.บ้านนาขนวน ต.ขนุน อ.กันทรลักษ์`, ขนาด `M`) ลง `facility_overrides` พร้อมซิงค์ `personnel_data70`, `manpower_framework`, `person` และยืนยัน Read-Back ผ่าน `get_facility_overrides` ถูกต้อง 100%


---

## #100 — ระบบแยกจัดเก็บประวัติผู้พ้นสภาพกลุ่มลูกจ้างชั่วคราวเงินบำรุง / พ.ก.ส. (`personnel_terminated_archive`) ครบทั้ง 5 กรณี (ลาออก / เลิกจ้าง / หมดสัญญา / เสียชีวิต / ไม่ต่อสัญญา) โดยไม่ทิ้งช่องอัตราว่าง + หน้าต่างทะเบียนผู้พ้นสภาพ + กฎข้อ 43
- **วันที่/เวลา:** 2026-12-31 17:04 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. สร้างตาราง **`personnel_terminated_archive`** (`ensurePersonnelTerminatedArchiveTable` ผ่าน `_ensuredTablesCache.terminatedArchive`) เก็บข้อมูลครบทุกฟิลด์ + `raw_json` สำหรับกู้คืน
  2. เพิ่มตัวเลือกครบทั้ง 5 กรณีพ้นสภาพ (`2. ลาออก`, `3. เลิกจ้าง`, `4. หมดสัญญา`, `5. เสียชีวิต`, `6. ไม่ต่อสัญญา`) ใน `#d70_contract_status` — เมื่อกดบันทึกสำหรับกลุ่มประเภท 3 (พ.ก.ส.) หรือ 4 (ลูกจ้างฯ) ระบบจะย้ายข้อมูลเข้า `personnel_terminated_archive` + บันทึก `personnel_orders` และลบออกจาก `personnel_data70`, `manpower_framework`, `temp_maintenance_personnel` ทันทีโดยไม่ทิ้งช่อง `[ อัตราว่าง ]`
  3. เพิ่มปุ่มและหน้าต่าง **"🗄️ ทะเบียนประวัติผู้พ้นสภาพ (ลูกจ้าง/พ.ก.ส.)"** (`#btnOpenTerminatedArchive` + `#terminatedArchiveModal`) แสดงจำนวนบนปุ่ม, กรองตามสาเหตุพ้นสภาพ/ค้นหา, ส่งออก Excel (`.xlsx`), และปุ่ม **"↩️ กู้คืนกลับเข้าปฏิบัติงาน"** (`action=restore_terminated_archive`)
  4. รันย้ายข้อมูลผู้พ้นสภาพกลุ่มลูกจ้าง/พ.ก.ส. ที่ค้างอยู่ (`action=sweep_terminated_temp_to_archive`) และเพิ่ม **กฎข้อที่ 43 (`Contract Staff & MOPH Termination Archive Rule`)**
- **ผลการดำเนินงานบนฐานข้อมูลจริง:**
  - ย้าย **`นางสาววรรณกาญจน์ ชาติมนตรี`** (`1331900034064`, ลูกจ้างชั่วคราวเงินบำรุง `รพ.สต.บ้านกุดโง้ง`, `ลาออก` วันที่ `2569-12-27`, หมายเหตุ `บรรจุรับราชการ`) เข้า `personnel_terminated_archive` สำเร็จ และยืนยันว่าถูกลบออกจาก `personnel_data70` แล้ว (`0` ช่องว่างค้าง)

---

## #101 — ระบบซิงค์ขนาดหน่วยบริการ S / M / L แบบรวมศูนย์ (`facility_config` + `facility_overrides`) ทับ Dropdown เลือก รพ.สต. `[1]..[145]` หน้าหลัก `data70` ทันที + ซิงค์ `รพ.สต.บ้านพรานเหนือ (133)` เป็นขนาด `M` + กฎข้อ 44
- **วันที่/เวลา:** 2026-12-31 17:07 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. อัปเกรด `action === 'get_facility_overrides'` ใน `functions/api/slip.js` ให้ดึงและ Merge ข้อมูลจากทั้ง **`facility_overrides`** และ **`facility_config`** เข้าด้วยกัน (โดยให้ค่าขนาด `sml_size` ล่าสุดจาก `facility_config` ทับค่าตั้งต้นเสมอ)
  2. อัปเกรด `action === 'update_facility_size' / 'change_facility_size'` ให้บันทึกขนาด `S/M/L` ใหม่ลงทั้ง `facility_config`, `facility_overrides`, `personnel_data70` และ `manpower_framework` พร้อมกัน
  3. อัปเกรด `applyFacilityOverrides()` และ `applyManpowerFacilitySizeChange()` ใน `data70.js` ให้เขียนทับ `sml_size` ใน `DATA70_HOSPITALS` & `MANPOWER_PLAN_2570_HOSPITALS` และรีเฟรช Dropdown `[1]..[145]` ทุกจุด (`refreshAdminHospitalFilterDropdown()`, `initManpowerHospitalDropdown(true)`, `populateSmlSurvey21HospitalDropdown()`, `#d70_hname`) ทันทีโดยไม่ต้องรีโหลดหน้าเว็บ
  4. ซิงค์ **`รพ.สต.บ้านพรานเหนือ ต.พราน อ.ขุนหาญ`** (`sml_seq = 133`, `hoscode = 03398`) เป็นขนาด **`M` (12 อัตรา)** ครบทั้ง 4 ตาราง, เพิ่ม **กฎข้อที่ 44 (`Unified Facility S/M/L Size Sync Rule`)** และอัปเดต Cache Busting เป็น `data70.js?v=20261231r`
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0`
  - ยืนยันผล Read-Back ผ่าน `get_facility_overrides`: คืนค่าครบ 3 รายการ (`03315` `รพ.สต.บ้านนาขนวน` `M`, `03407` `รพ.สต.บ้านตานวน` `M`, `03398` `รพ.สต.บ้านพรานเหนือ` `M`) ถูกต้อง 100%


---

## #102 — ระบบจัดการฎีกาเงินเดือนและสลิปเงินเดือนรายเดือน (ชีต `รพ.สต.` มาตรฐาน 38 คอลัมน์) + ชื่อย่อมาตรฐาน `สอ.` + Dual-Header Import + ฟอร์ม 38 ช่อง + สลิปออนไลน์ + ส่งออก Excel (`=SUM`) + กฎข้อ 45
- **วันที่/เวลา:** 2026-12-31 17:27 (+07:00)
- **สรุปคำสั่ง/วัตถุประสงค์:**
  1. สร้างตาราง **`monthly_payroll_rpst`** (`ensureMonthlyPayrollRpstTable` ผ่าน `_ensuredTablesCache.monthlyPayrollRpst`) ใน `functions/api/slip.js` เก็บครบทั้ง 38 คอลัมน์ (รายรับ 8 + รวมรับ, รายจ่าย 28 + รวมจ่าย + คงเหลือ + หมายเหตุ) แยกตาม `(pay_year, pay_month, cid)` พร้อม Unique Key `(pay_year, pay_month, cid)` และ Endpoints `import_monthly_payroll_rpst`, `list_monthly_payroll_rpst`, `save_monthly_payroll_rpst_row`, `copy_monthly_payroll_rpst_prev`
  2. บังคับใช้มาตรฐานชื่อย่อ **`สอ.`** ทั่วทั้งระบบ (`สอ.ศก.`, `สอ.ชลบุรี`, ..., **`สอ.รพ.ศก.`**, **`สอ.รพช.ศก.`**) พร้อมตัวอ่าน **`Smart Multi-Block RPST Parser`** (`parseRpstMonthlyPayrollWorkbook` ใน `data70.js`) รองรับ Dual-Header Mapping ทั้งชื่อเต็มต้นฉบับในไฟล์ฎีกา (`ออมทรัพย์สาสุขศก.`, `สาธรณสุขสกลนคร`, `สาธาณสุขยโสธร`, `รพ.ศก.`, `รพช.ศก.`) และชื่อย่อใหม่ `สอ....` พร้อมบล็อก `.pdf` ทันที
  3. เพิ่ม 3 ปุ่มและหน้าต่างจัดการในหน้า `data70` (`index.html` + `data70.js`):
     - **"📥 นำเข้าฎีกาเงินเดือนรายเดือน (ชีต รพ.สต.)"** (`#rpstPayrollImportModal` แสดง Preview ยอดรวมราย รพ.สต. เทียบยอด `รวมฎีกาทั้งสิ้น` ก่อนบันทึกแบบแบ่งชุด)
     - **"📝 กรอก/แก้ไขฎีกาเงินเดือนรายเดือน (38 คอลัมน์)"** (`#rpstPayrollEditorModal` แยกฝั่งซ้ายรายรับ 8 ช่อง / ฝั่งขวารายจ่าย 28 ช่อง คำนวณ Real-Time + ปุ่มคัดลอกยอดฐานจากเดือนก่อนหน้า)
     - **"📊 ส่งออกฎีกาเงินเดือน รพ.สต. (.xlsx)"** (`exportRpstMonthlyPayrollExcel` แยกบล็อกราย รพ.สต. พร้อมแถว `รวมฎีกา ที่` และ `รวมฎีกาทั้งสิ้น` ด้วยสูตร `=SUM(...)` และหัวคอลัมน์ชื่อย่อ `สอ.`)
  4. เชื่อมโยงเข้ากับหน้าสลิปเงินเดือนออนไลน์ (`app.js` + `#rpstMemberSlipSection` + `#rpstMemberSlipModal`) ให้บุคลากรดูและพิมพ์สลิปเงินเดือนประจำเดือนจาก `monthly_payroll_rpst` ได้ทันที (แสดงเฉพาะรายการรับ-หักที่มียอด `> 0` ด้วยชื่อย่อ `สอ.`)
  5. เพิ่ม **กฎข้อที่ 45 (`Monthly RPST Payroll Sheet Import, 38-Column Entry & Co-op 'สอ.' Naming Rule`)** ใน `.antigravityrules` และอัปเดต Cache Busting (`app.js?v=20261231a`, `data70.js?v=20261231s`)
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0`, และผ่าน Dual-Header Unit Test ครบ `14/14` คู่ (รวมคำสะกดไฟล์ต้นฉบับ `เงินเดือนรพสต.ธันวาคม 69.xlsx`)


---

## #103 — แก้ไขต้นตอ `[133] รพ.สต.บ้านพรานเหนือ` แสดง `(L)` ใน Dropdown หน้า `data70` ขณะที่หน้า `Manpower Framework` เป็นขนาด `M` พร้อมต่อยอดกฎข้อ 44 กันเกิดซ้ำถาวร
- **วันที่/เวลา:** 2026-12-31 17:33 (+07:00)
- **สาเหตุที่พบ (4 จุด):**
  1. `DATA70_HOSPITALS` บรรทัดที่ 140 ใน `data70.js` ยังระบุค่าตั้งต้น `sml_seq: 133` เป็น `sml_size: "L"`
  2. `syncDynamicHospitalsFromRows()` ข้ามการอัปเดต `sml_size` ให้ รพ.สต. ที่มี `sml_seq` เดิม (`1..145`) แม้แถวข้อมูลใน `personnel_data70` จะเป็นขนาด `M` แล้ว
  3. `openAdminData70Modal()` และ `openManpowerFrameworkModal()` ไม่ได้ `await loadAndApplyFacilityOverrides()` ก่อนสร้าง Dropdown
  4. `applyFacilityOverrides()` ยังไม่ได้เรียก `renderHospitalSelectOptions('')` เพื่อรีเฟรช `#d70_hname`
- **ไฟล์ที่แก้ไข:**
  - `data70.js`: ปรับ `sml_seq: 133` เป็น `sml_size: "M"`, อัปเกรด `syncDynamicHospitalsFromRows()` ให้ซิงค์ `sml_size` ของ รพ.สต. เดิมจาก `facility_size / sml_size` จริงด้วย, เพิ่ม `await loadAndApplyFacilityOverrides()` + รีเฟรช Dropdown ใน `openAdminData70Modal()` และ `openManpowerFrameworkModal()`, และเพิ่ม `renderHospitalSelectOptions('')` ใน `applyFacilityOverrides()`
  - `index.html`: อัปเดต Cache Busting เป็น `data70.js?v=20261231t`
  - `.antigravityrules`: ต่อยอดกฎข้อที่ 44 (`#103`) บังคับซิงค์ 2 ทางก่อนเปิดทั้ง 2 เมนู
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0` และ Commit & Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #104 — รวมรายการเดือนจาก `monthly_payroll_rpst` เข้าสู่ตารางเลือกเดือนหลัก (`#monthsTableBody` เรียงจากเดือนล่าสุดลงไป) และพิมพ์สลิปในรูปแบบใบรับรองทางการ `#view-slip` เหมือน PDF ต้นฉบับ (ป้องกันยอดเงินตกบรรทัด)
- **วันที่/เวลา:** 2026-12-31 17:49 (+07:00)
- **ไฟล์ที่แก้ไข:**
  - `app.js`: อัปเกรด `renderMonthsTable()` ให้รวมเดือนจากทั้ง `tbdetail` และ `monthly_payroll_rpst` เข้าตารางเดียว เรียงลำดับจากปี พ.ศ./เดือนล่าสุดลงไป และเพิ่ม `openRpstSlipInOfficialView(idx)` แมปรายรับ 8 ช่อง → `m1..m12` และรายจ่าย 28 ช่อง (ชื่อย่อ `สอ.`) → `e1..e14` (`lab7..lab13`) ลงในหน้าใบรับรองการจ่ายเงินเดือนและเงินอื่น `#view-slip` มาตรฐาน (โลโก้ อบจ., 12 รายการรับ / 14 รายการหัก, รวมรับ, รวมหัก, รับสุทธิ + ตัวอักษรไทย, ลายเซ็น `นางกนกวรรณ สารปะ`, เวลาพิมพ์)
  - `index.html`: เพิ่ม `#divprint td[align="right"] { white-space: nowrap; }` เพื่อไม่ให้ตัวเลขยอดเงิน `XX,XXX.XX บาท` ตัดบรรทัดตอนพิมพ์ PDF และอัปเดต Cache Busting เป็น `app.js?v=20261231b`
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0` และ Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #105 — อัปเกรดตัวอ่านไฟล์ฎีกาเงินเดือน รพ.สต. (`parseRpstMonthlyPayrollWorkbook`) รองรับชื่อเก่า รพ.สต. ครบ 9 แห่ง, บล็อกที่ไม่มีแถวหัวตาราง และ Fuzzy Matching จับคู่ CID ได้ 661/665 คน (99.40%)
- **วันที่/เวลา:** 2026-12-31 18:12 (+07:00)
- **ไฟล์ที่แก้ไข:**
  - `data70.js`: เพิ่ม `RPST_LEGACY_HOSP_ALIAS_SEQ` + `resolveRpstHospitalFromHeader` รองรับชื่อเดิม/สะกดต่างกันทุกแห่ง (`แชรไปร์`, `ภูมิซรอล`, `เสลานาก๊อก`, `นากกเขียบ`, `หนองสังข์/วังหิน`, `เจ้าทุ่ง`, `อีหล่ำ`, `บ้านกอก/โพนเขวา`, `ลุมพุก/ตองปิด`, `อ.โพธ์ศรีสุวรรณ`), รองรับบล็อก รพ.สต. ที่ไม่มีแถวหัว `ที่ / ชื่อ-สกุล` ด้านบน (เช่น `รพสต.บ้านพรานเหนือ` แถว 1152), รองรับแถวสรุป `รวม` ในบล็อกแรก, และเพิ่ม `cleanRpstPersonNameParts` + `rpstLevenshtein` ตัดคำนำหน้าซ้ำ/พิมพ์ผิด (`นาวสาว`, `นางนาง`), ตัดวงเล็บ `(ชื่อเก่า)`, ตัด Zero-width space/จุด และเทียบเสียงภาษาไทย/Levenshtein
  - `index.html`: อัปเดต Cache Busting เป็น `data70.js?v=20261231u`
- **ผลการตรวจสอบ (Verification):**
  - ทดสอบรันโค้ดจริงใน V8 กับไฟล์ `เงินเดือนรพสต.ธันวาคม 691.xlsx` + ฐานข้อมูล `personnel_data70` ล่าสุด: จับคู่ รพ.สต. ได้ **133/133 แห่ง (100%, ซ้ำ 0)** และจับคู่ CID 13 หลักได้ **661/665 คน (99.40%)**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0` และ Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #106 — แก้ปัญหาแอดมินคลิกแก้ไขเลข 13 หลักในหน้าข้อมูลบุคลากรแล้วเด้งแจ้งเตือนแบบสมาชิก ให้เปิดศูนย์แก้ไขเลข 13 หลัก (ซิงก์ทุกตาราง) พร้อมเลือกบุคคลนั้นอัตโนมัติ
- **วันที่/เวลา:** 2026-12-31 18:38 (+07:00)
- **ไฟล์ที่แก้ไข:**
  - `data70.js`: อัปเดต `openData70Modal` (เปลี่ยนปุ่มเป็น `✏️ แก้ไขเลข 13 หลัก` สำหรับแอดมิน), อัปเดต `openD70CidAdminNoticeModal` (ถ้าเป็นแอดมินให้เรียก `openMasterCascadeEditModal('person', curCidRaw)` ทันทีแทนการแสดงป๊อปอัปของสมาชิก), อัปเดต `openMasterCascadeEditModal` (กำหนด `zIndex = 10120` ให้อยู่เหนือ `data70Modal` + Auto-select บุคคลที่กำลังแก้ไข + โฟกัสช่อง `mcNewCid`), และอัปเดต `commitMasterCascadePerson` ให้ซิงก์ค่า `#d70_cid` และ `d70OriginalCid` ในหน้าต่างเบื้องหลังทันที
  - `index.html`: อัปเดต Cache Busting เป็น `data70.js?v=20261231v`
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0` และ Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #107 — เพิ่มสิทธิ์ให้แอดมินแก้ไขข้อมูลแถว "อัตราว่าง" ได้โดยตรง (เลขที่ตำแหน่ง / ตำแหน่ง / ระดับ / กลุ่มงาน / รพ.สต. / หมายเหตุ) พร้อมซิงค์ `manpower_framework`
- **วันที่/เวลา:** 2026-12-31 19:00 (+07:00)
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม Endpoint `update_vacant_data70` (ตรวจสิทธิ์ผ่าน `requireAdminAuth`, ตรวจสอบเลขที่ตำแหน่งซ้ำ, อัปเดตตาราง `personnel_data70`, ซิงค์ไปยัง `manpower_framework` อัตโนมัติ และบันทึก `admin_audit_log`)
  - `index.html`: เพิ่มหน้าต่าง `#editVacantSlotModal` และอัปเดต Cache Busting เป็น `data70.js?v=20261231w`
  - `data70.js`: เพิ่มปุ่ม `✏️ แก้ไข` คู่กับปุ่ม `👤 สวมคนใหม่` บนแถวอัตราว่างทั้งในตารางหลัก `data70` และตารางตรวจสอบเลขตำแหน่งซ้ำ พร้อมฟังก์ชัน `openEditVacantSlotModal`, `closeEditVacantSlotModal`, `submitEditVacantSlotForm`
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0` และ Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #108 — แสดงตารางรายการที่ถูกข้าม (`⏳ ข้าม (รอเลขตำแหน่ง/ว่าง)`) ในหน้าต่างปรับมาตรฐานเลขตำแหน่งเดิมทั้งระบบ พร้อมปุ่ม `✏️ แก้ไข` รายแถว (รองรับทั้งผู้มีตัวตนและอัตราว่าง)
- **วันที่/เวลา:** 2026-12-31 19:11 (+07:00)
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่มอาร์เรย์ `skipped_waiting_list` ในผลลัพธ์ของ `normalize_all_position_numbers` (ส่ง `cid`, `sml_seq`, `hname`, `work_group`, `fullname`, `is_vacant`, `current_position`, `current_level`, `old_position_no`)
  - `index.html`: เพิ่มกล่องตาราง `#normPosSkippedWrap` (`#normPosSkippedTbody`) ใน `#normalizePosNoModal` และอัปเดต Cache Busting เป็น `data70.js?v=20261231x`
  - `data70.js`: อัปเดต `renderNormalizePositionNoResult` และ `loadNormalizePositionNoPreview` ให้แสดงตารางรายการที่ข้าม (รอเลขตำแหน่ง/ว่าง) พร้อมปุ่ม `✏️ แก้ไข` (เรียก `openEditVacantSlotModal` สำหรับอัตราว่าง และ `openData70Modal` สำหรับผู้มีตัวตน รวมถึงอัปเดตปุ่มแก้ไขอัตราว่างในตาราง anomaly ด้วย)
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0` และ Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #109 — อัปเกรดเมนู "ปรับมาตรฐานเลขตำแหน่งเดิมทั้งระบบ" ให้ตรวจแยกชัดเจนทั้ง "อัตราครองตำแหน่ง" และ "อัตราว่าง" ครบทั้ง 2 ตาราง (`personnel_data70` และ `manpower_framework`)
- **วันที่/เวลา:** 2026-12-31 20:19 (+07:00)
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม `position_audit` ใน `normalize_all_position_numbers` นับแยก `d70_occupied_has_pos`, `d70_occupied_missing_pos`, `d70_vacant_has_pos`, `d70_vacant_missing_pos`, `mf_occupied_has_pos`, `mf_occupied_missing_pos`, `mf_vacant_has_pos`, `mf_vacant_missing_pos` และส่ง `mf_missing_list` กลับมาด้วย
  - `index.html`: เพิ่มแถบการ์ดสรุป `#normPosAuditCards` และเพิ่มคอลัมน์ `แหล่งข้อมูล` + `กลุ่มงาน` ในตาราง `#normPosSkippedWrap` พร้อมอัปเดต Cache Busting เป็น `data70.js?v=20261231y`
  - `data70.js`: อัปเดต `renderNormalizePositionNoResult` แสดงการ์ดสรุปแยกอัตราครองตำแหน่ง/อัตราว่างครบทั้ง 2 ตาราง พร้อมตารางรายการที่ยังไม่มีเลขตำแหน่งและปุ่ม `✏️ แก้ไข` / `🏛️ เปิดกรอบ` ทันที
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0` และ Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #110 — สร้างระบบ "คำนวณเงินตกเบิกวิทยฐานะ/ค่าตอบแทนรายเดือน (ชีตคำนวณตกเบิกวิทยฐานะ)" เชื่อมโยงแบบฟอร์ม 755VK แบบ 2 ชีตสูตรเชื่อมกัน
- **วันที่/เวลา:** 2027-01-01 16:43 (+07:00)
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่มตาราง `retro_allowance_calc` ผ่าน `_ensuredTablesCache.retroAllowanceCalc`, ฟังก์ชันคำนวณ `computeRetroAllowanceFields` / `getDefaultRetroRatesByLevel`, 4 API ใหม่ (`list_retro_allowance`, `save_retro_allowance_batch`, `delete_retro_allowance`, `pull_retro_from_promo_orders` ดึงจากคำสั่ง `2614/2569` & `2540/2569`) และอัปเกรด `export_budget_salary_data` ให้ส่ง `retro_rows` + `retro_budget_year` กลับไปด้วย
  - `index.html`: เพิ่มปุ่ม **"🧮 คำนวณตกเบิกวิทยฐานะ (เชื่อม 755VK)"** (`#btnOpenRetroAllowanceModal`), Modal `#retroAllowanceModal` พร้อม KPI Cards, ตัวเลือกปีงบประมาณ, ตารางแก้ไขคำนวณ Real-Time A–Q และอัปเดต Cache Busting เป็น `data70.js?v=20270101a`
  - `data70.js`: เพิ่มโมดูลคำนวณตกเบิกวิทยฐานะแบบ Real-Time (`ชำนาญการ` 0→3,500 / 0→0, `ชำนาญการพิเศษ` 3,500→5,600 / 0→5,600, `O = N - M`, `P = O*(F-E)/30`, `Q = O*(H-G)/30`), ปุ่มดึงคำสั่ง 2614/2569 & 2540/2569, นำเข้า Excel/CSV (บล็อก PDF), ส่งออก Excel เดี่ยว และอัปเกรด `buildBudgetSalaryWorkbook` สร้างไฟล์ 755VK 2 ชีต (`คำนวณเงินเดือน(รพ.สต.)` A–BC เชื่อมสูตร `SUMIF` ลงคอลัมน์ `Z`, `AA`, `BB = Z + AA` + ชีต `คำนวณตกเบิกวิทยฐานะ` A–Q)
  - `.antigravityrules`: เพิ่มกฎข้อ 46 **755VK Retroactive Allowance & Salary Budget Export Rule**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`), Public IP Scan = `0` และ Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #111 — แก้ไขข้อผิดพลาดเชื่อมต่อฐานข้อมูล `retro_allowance_calc` และเปิดสิทธิ์สมาชิกทั่วไปบันทึก/คำนวณเงินตกเบิกวิทยฐานะของตนเอง (755VK)
- **วันที่/เวลา:** 2027-01-01 17:18 (+07:00)
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: อัปเกรด `ensureRetroAllowanceCalcTable` ให้สร้างตาราง + รัน `ALTER TABLE` เพิ่มคอลัมน์ที่ขาด + ปลด `uq_retro_by_cid` เพื่อให้ 1 คนบันทึกได้หลายคำสั่ง, เพิ่ม `resolveRetroMemberProfile`, รองรับ `mode = 'member'` (กรอง/บันทึก/ลบเฉพาะ `cid` ของตนเองและล็อกชื่อ-ตำแหน่ง-ระดับตามฐานข้อมูล) และใช้ `${sqlEsc(...)}` inline ทุก Query
  - `index.html`: เพิ่มปุ่มการ์ดสีม่วง-น้ำเงิน **"🧮 บันทึก/คำนวณเงินตกเบิกวิทยฐานะ (755VK)"** (`#btnOpenMemberRetroAllowanceMain`) บนหน้าเมนูแรกของสมาชิก (`#memberMainActionBar`), เพิ่ม `#retroMemberInfoBanner` และ ID ควบคุมโหมดสมาชิก/แอดมิน พร้อมอัปเดต Cache Busting เป็น `data70.js?v=20270101c`
  - `data70.js`: อัปเกรด `openRetroAllowanceModal(isMemberMode)` รองรับโหมดสมาชิก (`isMemberMode = true`) ล็อกช่อง B/C/D ตามโปรไฟล์ของสมาชิก, ปุ่มลัดอัตรา `ชก.` / `ชพ.`, เพิ่ม/ลบ/บันทึกหลายคำสั่งลง `retro_allowance_calc` พร้อมซ่อนปุ่มเฉพาะแอดมินทั้งหมด
  - `.antigravityrules`: เพิ่มกฎข้อ 47 **Member Self-Service Retroactive Allowance Entry Rule (755VK)**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`) และ Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #112 — แก้ไขบั๊กการนำเข้าไฟล์ฎีกาเงินเดือน (`เงินเดือนรพสต.ธันวาคม 691.xlsx`) ที่คอลัมน์ `ตกเบิกเงินเดือน` ไปทับคอลัมน์ `เงินเดือน` (`matchRpstHeaderToFieldKey`)
- **วันที่/เวลา:** 2027-01-01 18:07 (+07:00)
- **สาเหตุ:** ใน `matchRpstHeaderToFieldKey()` ตรวจแพตเทิร์น `เงินเดือน` ก่อน `ตกเบิกเงินเดือน` ทำให้หัวคอลัมน์ `ตกเบิกเงินเดือน` (คอลัมน์ 3) แมตช์เป็น `salary` และเขียนทับ `colMap.salary = 3` (เช่น นางสาวอโนทัย นิลศรี เงินเดือนจริง `25,470.00` กลายเป็น `346.67` ซ้ำกับช่องตกเบิกเงินเดือน)
- **ไฟล์ที่แก้ไข:**
  - `data70.js`: ปรับลำดับการตรวจใน `matchRpstHeaderToFieldKey()` ให้ตรวจ `ตกเบิกเงินเดือน` / `ตกเบิกงด` ก่อน `เงินเดือน`, ตรวจ `ตกเบิกปจต` / `ตกเบิกประจำตำแหน่ง` ก่อน `ประจำตำแหน่ง`, ตรวจ `ฌส.ศก` ก่อน `ฌาปนกิจ` และเพิ่ม `detectedKeys` ป้องกันคอลัมน์ถัดไปเขียนทับคอลัมน์ที่แมปไว้แล้วใน `parseRpstMonthlyPayrollWorkbook()`
  - `index.html`: อัปเดต Cache Busting เป็น `data70.js?v=20270101d`
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check (`data70.js`) + ทดสอบจับคู่หัวคอลัมน์ครบทุกช่อง (`เงินเดือน → salary (2)`, `ตกเบิกเงินเดือน → retro_salary (3)`) และ Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #113 — อัปเกรดการจับคู่เลข 13 หลักฎีกาเงินเดือนเสริมจาก `tbmain` + `person` + Fuzzy/ตัดวงเล็บ และแสดงตารางรายชื่อผู้ที่จับคู่ไม่ติดในหน้าต่างนำเข้า
- **วันที่/เวลา:** 2027-01-01 18:27 (+07:00)
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: อัปเกรด `import_monthly_payroll_rpst` ให้ค้นหาเลข 13 หลักครบ 3 ตาราง (`personnel_data70` → `tbmain` → `person`), เพิ่ม `cleanRpstServerNameParts` (ตัดวงเล็บ/คำนำหน้า/วรรณยุกต์) + `rpstServerLevenshtein` Fuzzy Match, ลบแถวรหัสชั่วคราว `NM_...` เดิมของคนที่จับคู่ได้แล้วอัตโนมัติ และส่ง `unmatched_list` + `matched_via_extra_tables` กลับหน้าเว็บ
  - `data70.js`: อัปเกรด `commitRpstPayrollImportBatch` ให้แสดงตารางรายชื่อคนที่ยังจับคู่เลข 13 หลักไม่ติด (ชื่อ-สกุล, สังกัด รพ.สต., รับสุทธิ, รหัสชั่วคราว `NM_...`) ใต้ข้อความผลนำเข้าทันที
  - `index.html`: อัปเดต Cache Busting เป็น `data70.js?v=20270101e`
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check (`slip.js`, `data70.js`) และ Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #114 — อัปเกรด `sync_all_data70_to_tbmain` ให้สร้างบัญชีใน `tbmain` และ `person` อัตโนมัติสำหรับบุคลากรที่มีตัวตนใน `personnel_data70` แต่ยังไม่มีชื่อใน `tbmain`
- **วันที่/เวลา:** 2027-01-01 18:50 (+07:00)
- **สาเหตุ:** เดิม `sync_all_data70_to_tbmain` รันเฉพาะ `UPDATE tbmain INNER JOIN personnel_data70` ทำให้บุคลากรที่มีตัวตนใน `personnel_data70` แต่ยังไม่มีแถวใน `tbmain` (เช่น นางสาวฐานิดา วิทย์ไพศาสตร์ `3330900595185`) ไม่ถูกสร้างบัญชีใน `tbmain`/`person` จึงค้นหาไม่พบและล็อกอินดูสลิปไม่ได้
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่มขั้นตอน `1B` ใน `sync_all_data70_to_tbmain` เพื่อ `INSERT INTO tbmain` (รหัสผ่านเริ่มต้น = 4 หลักท้ายของเลข 13 หลัก, `noffice=21`, `cbank='0311'`) สำหรับผู้มีตัวตนจริงใน `personnel_data70` ที่ยังไม่มีใน `tbmain` ก่อนรันขั้นตอน `2` (`INSERT INTO person`) และ `3` (ซิงก์สังกัด/รหัส 5 หลัก) พร้อมรีเซ็ต `_data70CountsCache.tbmainCount`
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check (`slip.js`) และ Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #115 — เพิ่มการแสดงชื่อ รพ.สต. ที่ยังไม่พบรหัส 5 หลัก / ยังไม่มีบุคลากรคนครอง (1..145) ในข้อความแจ้งเตือนตอนซิงค์ `data70 → tbmain`
- **วันที่/เวลา:** 2027-01-01 19:29 (+07:00)
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: อัปเกรด `sync_all_data70_to_tbmain` ให้เก็บ `unmapped_hnames` (ชื่อ รพ.สต. ที่ไม่พบรหัส 5 หลัก) และ `missing_active_hospitals` (รพ.สต. ในลำดับ 1..145 ที่ยังไม่มีบุคลากรคนครองใน `personnel_data70`) พร้อมแนบชื่อแสดงในข้อความแจ้งเตือนทันที
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check (`slip.js`) และ Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #116 — แก้ไขปัญหาชื่อ รพ.สต. ซ้ำข้ามอำเภอในสลิปเงินเดือน (กรณี รพ.สต.บ้านก้านเหลือง ลำดับ 97 `hoscode=03431` กับ ลำดับ 26 `hoscode=03292`) และซ่อมข้อมูล นางสาลินี สุดเทวา / นางสาวสุดธิดา สีหาแสน (`1361000153636`) ครบทุกตาราง
- **วันที่/เวลา:** 2027-01-01 21:28 (+07:00)
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม `resolveFullHospNameByHoscode` (`CHOSPITAL_SISAKET_ROWS`), เพิ่ม Auto-Heal `ensureFixKanLueang97Data(db)` อัปเดตสังกัด นางสาลินี สุดเทวา และ นางสาวสุดธิดา สีหาแสน (`1361000153636`) เป็น `รพ.สต.บ้านก้านเหลือง ต.ก้านเหลือง อ.อุทุมพรพิสัย` (`sml_seq=97`, `hoscode=03431`) ครบทุกตาราง (`personnel_data70`, `person`, `tbmain`, `monthly_payroll_rpst`, `manpower_framework`) + ซ่อมแถว `monthly_payroll_rpst` ที่ `sml_seq` ไม่ตรง `personnel_data70`, อัปเกรด `slip_detail` และ `list_monthly_payroll_rpst` (`my_months`) ให้คืน `resolved_hospname` ตามลำดับ `hoscode` 5 หลัก / `personnel_data70` ตาม `cid` 13 หลัก, และอัปเกรด `import_monthly_payroll_rpst` ยึดสังกัด/`hoscode` จริงจาก `personnel_data70` ตาม `cid` ก่อนชื่อหัวตาราง
  - `app.js`: เพิ่ม `resolveHospNameByHoscodeClient`, อัปเกรด `formatHospLocation`, `openRpstSlipInOfficialView`, และ `openMemberRpstSlipModal` ให้ยึด `resolved_hospname` / `hoscode` 5 หลัก / `d70_hname` ก่อน `r.hospname`
  - `data70.js`: อัปเกรด `parseRpstMonthlyPayrollWorkbook` ให้ยึด `dHit.sml_seq` / `dHit.hname` จาก `personnel_data70` ก่อนชื่อหัวตาราง Excel เพื่อป้องกันชื่อ รพ.สต. ซ้ำข้ามอำเภอ
  - `index.html`: อัปเดต Cache Busting เป็น `app.js?v=20270101f` และ `data70.js?v=20270101f`
  - `.antigravityrules`: เพิ่มกฎข้อ 48 **Duplicate RPST Name Disambiguation by CID & Hoscode Rule**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`) และ Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #117 — แก้ไขรหัสสถานพยาบาล 5 หลัก (`chospital_sisaket.js`) ครบทั้ง 5 แห่งที่แจ้งเตือนไม่พบรหัส ตามเอกสารทางการ กองยุทธศาสตร์และแผนงาน สป.สธ.
- **วันที่/เวลา:** 2027-01-01 21:47 (+07:00)
- **ไฟล์ที่แก้ไข:**
  - `functions/api/chospital_sisaket.js` และ `chospital_sisaket.js`:
    - `03315` (`GA0003315`): แก้จากชื่อผิด `บ้านนาขนวน ตำบลขนุน (04)` เป็น **`โรงพยาบาลส่งเสริมสุขภาพตำบลบ้านหนองทามน้อย ตำบลคำเนียม`** (`03` อ.กันทรารมย์) — ปลดการชนกับ `03341` (`บ้านนาขนวน ตำบลขนุน`)
    - `03440` (`GA0003440`): อัปเดตจากชื่อเก่า `บ้านหนองนกเจ่า` เป็น **`โรงพยาบาลส่งเสริมสุขภาพตำบลรังแร้ง ตำบลรังแร้ง`** (`10` อ.อุทุมพรพิสัย)
    - `03493` (`GA0003493`): อัปเดตจากชื่อเก่า `บ้านโคกหลัก` เป็น **`โรงพยาบาลส่งเสริมสุขภาพตำบลห้วยตามอญ ตำบลห้วยตามอญ`** (`17` อ.ภูสิงห์)
    - `03494` (`GA0003494`): อัปเดตจากชื่อเก่า `บ้านตะแบง` เป็น **`โรงพยาบาลส่งเสริมสุขภาพตำบลนกยูงทอง ตำบลห้วยตึ๊กชู`** (`17` อ.ภูสิงห์)
  - `index.html`: อัปเดต Cache Busting เป็น `chospital_sisaket.js?v=20270101g`
- **ผลการตรวจสอบ (Verification):**
  - ทดสอบ `resolveHoscodeFromChospital` ครบทั้ง 5 แห่ง (`03440`, `03493`, `03315`, `03341`, `03494`) และผ่าน V8 Syntax Check แล้ว Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #118 — อัปเกรดหน้า "กรอก/แก้ไขฎีกาเงินเดือนรายเดือน (38 คอลัมน์)" ให้ค้นหาและเพิ่มบุคลากรใหม่จาก `data70` / `tbmain` / `person` และรองรับบันทึกย้อนหลังตั้งแต่ ต.ค. 2565 – ปัจจุบัน
- **วันที่/เวลา:** 2027-01-02 11:37 (+07:00)
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม Endpoint `search_rpst_payroll_candidates` ค้นหาบุคลากรครบ 3 ตาราง (`personnel_data70` → `tbmain` → `person`) พร้อมคืนฐานเงินเดือน/ส่วนควบและสถานะว่ามีในเดือนที่เลือกแล้วหรือยัง, และอัปเกรด `save_monthly_payroll_rpst_row` รองรับตั้งแต่ ต.ค. 2565 เป็นต้นไปพร้อมเติม `sml_seq` / `hoscode` อัตโนมัติตามเลข 13 หลัก
  - `index.html`: เปลี่ยนตัวเลือกปี `#rpstEdYear` เป็น Dropdown `2565 (ต.ค.–ธ.ค.)` – `2571`, เพิ่มแถบค้นหาคนใหม่ `#rpstEdCandidateSearch` + `#rpstEdCandidateResults` + ปุ่มล้างฟอร์ม และอัปเดต Cache Busting เป็น `data70.js?v=20270102a`
  - `data70.js`: เพิ่ม `onRpstEdPeriodChange`, `clearRpstPayrollEditorForm`, `searchRpstPayrollCandidates`, `pickRpstPayrollCandidate` (ดึง CID + ชื่อ-สกุล + สังกัด + ยอดฐานเข้าฟอร์มอัตโนมัติ) และปุ่มลัดค้นหาจากฐานข้อมูลเมื่อค้นในเดือนนั้นแล้วได้ 0 รายการ
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`) และ Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #119 — ออกแบบและเปิดให้บุคลากร อบจ.ศรีสะเกษ (สำนัก/กอง และสถานศึกษาทุกแห่งในสังกัด อบจ.) บันทึกและแก้ไขข้อมูลส่วนบุคคลใน `data70` ได้เหมือน รพ.สต.
- **วันที่/เวลา:** 2027-01-02 12:02 (+07:00)
- **ไฟล์ที่แก้ไข:**
  - `data70.js`: เพิ่มรายการ `PAO_SISAKET_DIVISIONS` (16 สำนัก/กอง/สถานศึกษา สังกัด อบจ.ศรีสะเกษ), เพิ่มกลุ่มงาน `ฝ่าย/กลุ่มงานตามโครงสร้างกอง/สำนัก อบจ.` และ `สายงานสอน / สถานศึกษา อบจ.`, แยก `<optgroup>` ใน `#d70_hname` (สำนัก/กอง อบจ. + รพ.สต. 145 แห่ง), ตั้ง `sml_seq = 0`, `sml_size = 'อบจ.'`, auto-prefill จาก `tboffice`/`hosp1`, และข้ามการตรวจกลุ่มงาน S/M/L ของ รพ.สต. ใน `validateD70WorkgroupPositionRealtime()`
  - `functions/api/slip.js`: เพิ่ม `isPaoDivisionUnit()`, อัปเกรด `normalizeWorkGroupNullable()` รองรับกลุ่มงานสำนัก/กอง อบจ., อัปเกรด `get_data70` ดึง `tboffice.noffice`, และอัปเกรด `save_data70` ข้ามการตรวจกรอบคลินิก S/M/L ของ รพ.สต. สำหรับบุคลากรสำนัก/กอง อบจ. (`sml_seq = 0`, `sml_size = 'อบจ.'`)
  - `index.html`: ปรับข้อความป้ายกำกับสังกัด/แบนเนอร์ให้ครอบคลุมทั้งสำนัก/กอง อบจ. และ รพ.สต. พร้อมอัปเดต Cache Busting เป็น `data70.js?v=20270102b`
  - `.antigravityrules`: เพิ่มกฎข้อ 49 **PAO Divisions & Schools Personal Data Self-Service Rule**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`) และ Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #120 — อัปเกรดตัวเลือกสังกัดส่วนราชการ อบจ.ศรีสะเกษ ครบทั้ง 9 สำนัก/กอง/หน่วย + ฝ่าย/ส่วน/กลุ่มงาน (ตามผังโครงสร้างส่วนราชการ อบจ.ศรีสะเกษ)
- **วันที่/เวลา:** 2027-01-02 12:15 (+07:00)
- **ไฟล์ที่แก้ไข:**
  - `data70.js`: เพิ่ม `PAO_SISAKET_ORG_STRUCTURE` ครบทั้ง 9 ส่วนราชการหลัก (สำนักปลัด อบจ. 5 ฝ่าย, สำนักงานเลขานุการ อบจ. 3 ฝ่าย, สำนักคลัง 2 ส่วน 6 ฝ่าย, สำนักช่าง 2 ส่วน 5 ฝ่าย, กองสาธารณสุข 5 ฝ่าย/กลุ่มงาน, กองยุทธศาสตร์และงบประมาณ 4 ฝ่าย, กองการศึกษา ศาสนาและวัฒนธรรม 4 ฝ่าย/กลุ่มงาน, กองการเจ้าหน้าที่ 3 ฝ่าย, หน่วยตรวจสอบภายใน), แยก `<optgroup>` รายส่วนราชการใน `#d70_hname`, เพิ่ม `syncD70WorkGroupDropdownForOrg()` ปรับ Dropdown `#d70_work_group` ตามฝ่าย/กลุ่มงานของส่วนราชการที่เลือกอัตโนมัติ และแก้ป้าย `#d70HospFieldLabel` / `#d70SmlSeqFieldLabel` ไม่ให้ทับกลับเป็นคำว่า รพ.สต. อย่างเดียว
  - `functions/api/slip.js`: อัปเกรด `normalizeWorkGroupNullable()` ให้คงชื่อ `ฝ่าย...`, `ส่วน...`, `กลุ่มงาน...`, `โรงเรียนในสังกัด`, `หน่วยตรวจสอบภายใน` ตามผังโครงสร้าง อบจ.
  - `index.html`: ปรับหัวข้อกรอบข้อมูลสังกัดและอัปเดต Cache Busting เป็น `data70.js?v=20270102c`
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`) และ Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #121 — สร้างศูนย์จัดการข้อมูลบุคลากรรายสำนัก/กอง อบจ.ศรีสะเกษ (9 ส่วนราชการ) เต็มรูปแบบทุกเมนูเหมือน รพ.สต. (เฉพาะ Admin / Super Admin)
- **วันที่/เวลา:** 2027-01-02 12:27 (+07:00)
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม Endpoint `get_pao_divisions_summary` (เฉพาะ `requireAdminAuth`) สรุปจำนวนบุคลากรและฐานเงินเดือนแยกตามสำนัก/กองและฝ่าย และอัปเกรด `list_data70` รองรับตัวกรอง `PAO_ALL` และ `PAO_DIV:<ชื่อส่วนราชการ>`
  - `index.html`: เพิ่มปุ่ม Admin-Only `#btnOpenPaoDivisionPortalMain` บนหน้าแรก, ปุ่ม `#btnOpenPaoDivisionPortalFromAdmin` ในหน้าจัดการฐานข้อมูลบุคลากร, แถบสถานะ `#paoDivisionScopeBanner`, Modal ศูนย์ 9 ส่วนราชการ `#paoDivisionPortalModal` และอัปเดต Cache Busting เป็น `app.js?v=20270102d`, `data70.js?v=20270102d`
  - `app.js`: ควบคุมการแสดง `#btnOpenPaoDivisionPortalMain` เฉพาะ `isAdmin` (`admin`/`super_admin`) และซ่อนเมื่อออกจากระบบ
  - `data70.js`: อัปเกรด `refreshAdminHospitalFilterDropdown()` เพิ่มกลุ่ม 9 ส่วนราชการ + ฝ่าย/ส่วน และเพิ่มโมดูล `openPaoDivisionPortalModal`, `renderPaoDivisionPortalCards`, `enterPaoDivisionWorkspace`, `applyPaoDivisionScopeToAdminModal`, `exitPaoDivisionWorkspace`, `openAddPersonInActivePaoDivision`
  - `.antigravityrules`: เพิ่มกฎข้อ 50 **PAO 9-Division Admin Management Portal Rule**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`) และ Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #122 — สร้างระบบซิงค์บุคลากรทุกสำนัก/กอง อบจ.ศรีสะเกษ จาก `tbmain` + `tboffice` + `tbdetail` เข้า `personnel_data70` อัตโนมัติ พร้อมกฎถาวรข้อ 51
- **วันที่/เวลา:** 2027-01-02 12:44 (+07:00)
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม `mapTbmainOfficeToPaoDivision()`, `splitTbmainPositionAndLevel()`, `syncTbmainPaoDivisionsToData70(db, forceRun)` (ผ่าน `_ensuredTablesCache.paoTbmainSynced`) ดึงรายชื่อบุคลากรใน `tbmain` ที่ยังไม่มีใน `personnel_data70` (ข้าม รพ.สต./สอน.) จำแนกเข้า 9 ส่วนราชการหลัก + ดึงฐานเงินเดือน/ส่วนควบงวดล่าสุดจาก `tbdetail` เข้า `personnel_data70` ด้วย `INSERT IGNORE` อัตโนมัติทั้งตอนเปิด `get_pao_divisions_summary` และผ่าน Endpoint `sync_tbmain_pao_to_data70`
  - `index.html` & `data70.js`: เพิ่มปุ่ม **"🔄 ซิงค์บุคลากรทุกกอง/สำนักจาก tbmain"** (`syncTbmainPaoDivisionsNow()`) ใน `#paoDivisionPortalModal` และอัปเดต Cache Busting เป็น `data70.js?v=20270102e`
  - `.antigravityrules`: เพิ่มกฎข้อ 51 **PAO Divisions Auto-Sync from `tbmain` & `tboffice` Rule** ใช้กับทุกสำนัก/กองทั้ง 9 ส่วนราชการ
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`) และ Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #123 — บังคับกฎเหล็กห้ามซ้ำ 3 ชั้นทุกกรณี (`cid` 13 หลัก + `fullname` ชื่อ-สกุล + `position_no` เลขตำแหน่ง) ในระบบซิงค์ `tbmain → personnel_data70` ทั้ง 9 สำนัก/กอง
- **วันที่/เวลา:** 2027-01-02 12:49 (+07:00)
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: อัปเกรด `syncTbmainPaoDivisionsToData70()` โหลดดัชนีกันซ้ำ 3 ชั้น (`existingCidSet`, `existingNameSet`, `existingPosNoSet`) จาก `personnel_data70` ทั้งหมดก่อน Insert ข้ามทุกรายการที่ซ้ำทั้งในฐานข้อมูลเดิมและภายในชุดเดียวกัน พร้อมรายงานจำนวน `skipped_duplicate`
  - `.antigravityrules`: เสริมกฎข้อ 51 บังคับกฎเหล็กห้ามซ้ำ 3 ชั้นทุกกรณี (ทั้ง รพ.สต. และ 9 สำนัก/กอง อบจ.)
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check (`slip.js`) และ Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #126 — สร้างระบบ "นำเข้าจำหน่ายบุคลากรพ้นจากตำแหน่งแบบกลุ่ม (รพ.สต. และ 9 สำนัก/กอง อบจ.)" รองรับ 4 เงื่อนไข (เกษียณอายุ / ย้ายไปต่างจังหวัด / ลาออก / เสียชีวิต — คงเลขตำแหน่งเป็นอัตราว่าง)
- **วันที่/เวลา:** 2027-01-02 13:39 (+07:00)
- **ไฟล์ที่แก้ไข:**
  - `functions/api/slip.js`: เพิ่ม Admin Endpoint `bulk_separate_personnel` (Dry-Run + Commit) จับคู่ด้วย `cid` → `position_no` → `fullname`, อัปเดต `personnel_data70.employment_status` (คง `position_no` เป็นอัตราว่าง), ปลดคนครองใน `manpower_framework`, บันทึกประวัติลง `personnel_orders` และ `admin_audit_log`
  - `index.html`: เพิ่มปุ่ม **"📤 นำเข้าจำหน่ายบุคลากรพ้นสภาพ (เกษียณ/ย้าย/ลาออก/เสียชีวิต)"**, Modal `#bulkSeparationModal` (รองรับทั้งอัปโหลด Excel/CSV + โหลดต้นแบบ + วางรายชื่อ/เลข 13 หลักแบบรวดเร็ว) และอัปเดต Cache Busting เป็น `data70.js?v=20270102f`
  - `data70.js`: เพิ่ม `openBulkSeparationModal`, `downloadBulkSeparationTemplateExcel`, `handleBulkSeparationFileSelect` (บล็อก `.pdf`), `runBulkSeparationDryRun`, `commitBulkSeparationBatch`
  - `.antigravityrules`: เพิ่มกฎข้อ 52 **Bulk Personnel Separation Import Rule**
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check ครบ 5 ไฟล์ (`V8_ALL_5_OK=True`) และ Push ขึ้น `origin/main` เรียบร้อยแล้ว


---

## #127 — ถอดบัญชีแนบท้ายคำสั่ง อบจ.ศรีสะเกษ ที่ `2870/2567` (`อบจ.ศก.คสชนพ9รายรุ่นแรก.pdf` — นักวิชาการสาธารณสุข ชำนาญการพิเศษ 9 ราย รุ่นแรก) สร้างไฟล์ `.xlsx` พร้อมปุ่มโหลดเข้าตรวจสอบทันที
- **วันที่/เวลา:** 2027-01-02 14:00 (+07:00)
- **ไฟล์ที่สร้าง/แก้ไข:**
  - `templates/Template_Promotion_Order_2870_2567.xlsx` (และสำเนาที่ `คำสั่งอบจ/คำสั่ง_2870_2567_ชนพ9รายรุ่นแรก.xlsx`): ถอดรายชื่อ เลขที่ตำแหน่ง เงินเดือน และวันที่มีผลครบทั้ง 9 รายจากคำสั่ง `2870/2567` (ตรวจสอบเทียบกับคำสั่งค่าตอบแทนรายเดือน `2876/2567` แล้ว 100%)
  - `index.html`: เพิ่มปุ่มดาวน์โหลด `📊 คำสั่ง 2870/2567 (ชนพ. 9 ราย รุ่นแรก).xlsx` และปุ่ม `⚡ โหลดคำสั่ง 2870/2567 (9 ราย รุ่นแรก) เข้าตรวจสอบทันที` ใน `#bulkPromotionOrderModal` พร้อมอัปเดต Cache Busting เป็น `data70.js?v=20270102g`
  - `data70.js`: เพิ่ม auto-detect ชื่อไฟล์ `/2870|ชนพ9ราย/` และฟังก์ชัน `loadPresetPromotionOrder2870()` เติมเลขคำสั่ง `2870/2567`, วันที่ `2567-10-07`, ตำแหน่ง `นักวิชาการสาธารณสุข`, ระดับ `ชำนาญการพิเศษ` และสั่ง Dry-Run ทันที
- **ผลการตรวจสอบ (Verification):**
  - ผ่าน V8 Syntax Check (`data70.js`) และ Push ขึ้น `origin/main` เรียบร้อยแล้ว

### #128 — ระบบอ่านไฟล์คำสั่งเลื่อนระดับ `.pdf` บนเบราว์เซอร์ (PDF.js + OCR ภาษาไทยอัตโนมัติ) — 2027-01-02
- **คำสั่ง:** ต้องการให้สร้างคำสั่งอ่านไฟล์ .pdf เพื่อรองรับอนาคตในการนำเข้า
- **สิ่งที่ดำเนินการ:**
  - เปิดรับไฟล์ `.pdf` ในหน้าต่าง `#bulkPromotionOrderModal` (`index.html`, `data70.js`) พร้อมตัวอ่านฝั่งเบราว์เซอร์ 100% (Zero HTTP 503): สกัดข้อความด้วย `PDF.js` และรัน OCR ภาษาไทย (`Tesseract.js tha+eng`) อัตโนมัติสำหรับหน้าภาพสแกน พร้อม Progress Bar และปุ่ม `⏹ หยุดอ่าน`
  - เพิ่มตัวแยกข้อมูลคำสั่งเลื่อนระดับภาษาไทย (`extractPromoOrderMetadataFromText`, `parsePromotionOrderPdfText`, `parseThaiLongDateToIsoPromo`, `thaiDigitsToArabicPromo`) รองรับแปลงเลขไทย→อารบิก, ดึงเลขที่คำสั่ง/วันที่/ตำแหน่ง/ระดับ/ชื่อ-สกุล/รพ.สต./เลขที่ตำแหน่ง/เงินเดือน/วันที่มีผล
  - เพิ่มตารางตรวจทานแก้ไขได้ทันทีทุกช่อง (`renderBulkPromoEditablePreview`), กล่องแก้ไขข้อความดิบเพื่อวิเคราะห์ซ้ำ (`reparseBulkPromoPdfRawText`), ปุ่มเพิ่ม/ลบแถว, และปุ่ม **`📊 ส่งออกเป็น Excel (.xlsx)`** (`exportBulkPromoParsedToExcel`)
  - เพิ่มกฎข้อ 53 ใน `.antigravityrules` และอัปเดต Cache Busting `data70.js?v=20270102h`

### #129 — อัปเกรดตัวอ่านไฟล์คำสั่ง `.pdf` ฝั่งเบราว์เซอร์ด้วย PDF.js ทั้งคำสั่งเลื่อนระดับและคำสั่งย้ายตำแหน่ง (`parseThaiOrderPdf`) — 2027-01-02
- **คำสั่ง:** อัปเกรดระบบนำเข้าคำสั่งเลื่อนระดับและคำสั่งย้ายตำแหน่ง (`data70.js` & `index.html`) ให้รองรับการอัปโหลดและอ่านข้อมูลจากไฟล์ `.pdf` ได้โดยตรง (Client-Side PDF Table Parser) ครบทั้ง 5 ข้อ
- **สิ่งที่ดำเนินการ:**
  1. เพิ่ม `<script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"></script>` และตั้งค่า `pdfjsLib.GlobalWorkerOptions.workerSrc` ใน `index.html` พร้อมปลดล็อก `accept=".csv,.xlsx,.xls,.pdf"` และลบข้อความห้ามอัปโหลด `.pdf` ทั้งในหน้าต่างคำสั่งเลื่อนระดับ (`#bulkPromotionOrderModal`) และคำสั่งย้ายตำแหน่ง (`#bulkTransferOrderModal`)
  2. สร้าง `parseThaiOrderPdf(file)` (และ `parseTransferOrderPdfText`) ใน `data70.js` ใช้ `pdfjsLib.getDocument` อ่านข้อความทุกหน้าพร้อมพิกัด `(x, y)` จัดกลุ่มบรรทัดที่ `|Δy| ≤ 5 px` เรียงซ้าย→ขวาตาม `x`, ดึงหัวคำสั่ง (`เลขที่คำสั่ง`, `วันที่ลงนาม` เป็น `YYYY-MM-DD` พ.ศ.) จากหน้าแรกอัตโนมัติ และแยกรายชื่อบัญชีแนบท้ายครบทุกคอลัมน์
  3. เพิ่มระบบป้องกันไฟล์ PDF ภาพสแกน (`compactLen < 30` ตัวอักษร → แจ้งเตือน `"⚠️ ไฟล์ PDF นี้เป็นภาพสแกน (ไม่มีข้อความในไฟล์) กรุณาแปลงเป็น Excel/CSV หรือใช้ไฟล์ PDF ต้นฉบับจากระบบสารบรรณ"` และไม่ส่งข้อมูลว่างไปเซิร์ฟเวอร์)
  4. เพิ่มตารางตรวจทานพร้อม Checkbox เลือก/ยกเลิกแถวและแก้ไขค่าได้ทุกช่องทั้งสองหน้าต่าง และแบ่งส่งข้อมูลที่เลือกไปยัง Backend ทีละไม่เกิน 25 รายการ (`chunkSize = 25`) ทั้งใน `runBulkPromotionOrderBatch` และ `runBulkTransferOrderBatch` เพื่อป้องกัน `HTTP 503`
  5. อัปเดตกฎข้อ 40 และข้อ 53 (`Client-Side PDF Order Table Parser Rule (PDF.js)`) ใน `.antigravityrules` และอัปเดต Cache Busting `data70.js?v=20270102i`

### #130 — ระบบ Hybrid PDF Text & Cloud Vision OCR ความเร็วสูงสำหรับไฟล์ PDF ภาพสแกน (`ocr_scanned_pdf_page`) — 2027-01-02
- **คำสั่ง:** สร้างระบบ "อ่านและนำเข้าไฟล์ PDF ภาพสแกน (Scanned PDF Vision OCR)" แบบความเร็วสูง (ไม่ใช้ Tesseract.js ฝั่งเบราว์เซอร์) สำหรับหน้าต่างคำสั่งเลื่อนระดับและคำสั่งย้ายตำแหน่ง ครบทั้ง 4 ข้อ
- **สิ่งที่ดำเนินการ:**
  1. สร้าง Endpoint `action=ocr_scanned_pdf_page` ใน `functions/api/slip.js` (ทำงานก่อนเปิดการเชื่อมต่อ MySQL เพื่อความเร็วสูงสุด) รองรับทั้ง **Gemini Vision API (`GEMINI_API_KEY`)**, **OpenAI Vision API (`OPENAI_API_KEY`)** และ API Key ชั่วคราวจากหน้าต่างนำเข้า พร้อม Prompt สกัดตารางคำสั่งราชการไทย (แนวตั้ง/แนวนอน) เป็น JSON Array มาตรฐาน แปลงเลขไทย→อารบิก และวันที่ พ.ศ. `YYYY-MM-DD`
  2. อัปเกรด `parseThaiOrderPdf` ใน `data70.js` เป็นระบบ Hybrid 2 ขั้น: ขั้นที่ 1 ตรวจ Text Layer ด้วย PDF.js (~0.5 วินาที) → ขั้นที่ 2 หากเป็น PDF ภาพสแกน เรนเดอร์ `<canvas>` ที่ `scale = 1.5` บีบอัดเป็น `image/jpeg` (quality `0.82`) ส่ง Cloud Vision ทีละหน้า พร้อม Progress Bar (`"🤖 กำลังอ่านหน้า X/Y ด้วยระบบ AI Vision..."`) และปุ่มยกเลิก ทั้งในหน้าต่างคำสั่งเลื่อนระดับและคำสั่งย้ายตำแหน่ง
  3. เพิ่มช่องกรอก API Key ชั่วคราว (`sessionStorage`) และ Progress Bar ใน `index.html`, อัปเดต Cache Busting `data70.js?v=20270102j`
  4. อัปเดตกฎข้อ 53 (`Hybrid PDF Text & Cloud Vision OCR Import Rule`) ใน `.antigravityrules`

### #131 — รองรับ Gemini API Key ทั้งรูปแบบ `AIza...` และ `AQ....` (Vertex AI Express / Google AI) ใน `slip.js` & `index.html` — 2027-01-02
- **คำสั่ง:** ตรวจสอบและรองรับ Gemini API Key ทั้งที่ขึ้นต้นด้วย `AIza` และ `AQ.` โดยไม่ติด Validation บล็อก และแนะนำ/ดำเนินการตั้งค่า `GEMINI_API_KEY` บน Cloudflare Pages
- **สิ่งที่ดำเนินการ:**
  - อัปเดต `action=ocr_scanned_pdf_page` ใน `functions/api/slip.js` ให้รองรับทั้ง `AQ....` (ยิง Vertex AI Express Endpoint `aiplatform.googleapis.com` ก่อนแล้ว Fallback ไป `generativelanguage.googleapis.com`) และ `AIza...` (ยิง `generativelanguage.googleapis.com` ก่อนแล้ว Fallback ไป `aiplatform.googleapis.com`) โดยใช้โครงสร้าง `contents: [{ role: 'user', parts: [..., { inlineData: { mimeType, data } }] }]` ที่เข้ากันได้ทั้ง 2 Endpoint
  - ตรวจสอบ `data70.js` (`syncOrderVisionApiKey`, `getOrderVisionApiKey`) ยืนยันว่าไม่มี Validation บล็อกรหัส `AQ.` หรือ `AIza` และอัปเดต placeholder ใน `index.html` (`data70.js?v=20270102k`)

### #132 — ปรับปรุง AI Vision OCR รองรับตารางสแกนตะแคง 90° (Rotated Landscape), แปลงเลขไทยครบทุกฟิลด์ และคืน `{ ok: true, rows, raw_text }` — 2027-01-02
- **คำสั่ง:** ปรับปรุงระบบอ่านไฟล์ PDF ภาพสแกน (AI Vision Cloud) ใน `data70.js` และ `slip.js` ให้สกัดรายชื่อจากตารางแนวนอนตะแคง 90° และเลขไทย (๐-๙) แสดงในตาราง Preview ทันทีโดยไม่ขึ้น 0 รายการ พร้อมปรับเลขคำสั่งรุ่นแรก 9 รายเป็น `2020/2567`
- **สิ่งที่ดำเนินการ:**
  1. อัปเกรด `action=ocr_scanned_pdf_page` ใน `functions/api/slip.js`: เพิ่มคำสั่ง Prompt ระบุชัดให้อ่านเอกสารตะแคง 90° ตามแนวหัวตารางจริง (`ที่ | ชื่อ-สกุล | คุณวุฒิ | ตำแหน่ง/สังกัด | เลขที่ตำแหน่ง | เงินเดือน | ตั้งแต่วันที่`), บังคับแปลงเลขไทย→อารบิกทุกฟิลด์, แยก `position` + `new_level` อัตโนมัติ, เพิ่ม `maxOutputTokens: 8192` + ตัวกู้คืน JSON object หากถูกตัดปลาย, และคืน Response มาตรฐาน `{ ok: true, success: true, rows: [...], raw_text: "..." }`
  2. อัปเกรด `parseThaiOrderPdf` ใน `data70.js`: นำ `res.rows` เข้าตาราง Preview ทันทีพร้อมแปลงเลขไทย→อารบิกซ้ำทุกฟิลด์โดยไม่ผ่าน Regex ข้อความดิบซ้ำ, อ่านครบทุกหน้า (ไม่จำกัด 4 หน้า), และใส่ `res.raw_text` ลงกล่องข้อความดิบเสมอไม่ให้ว่างเปล่า
  3. ปรับเลขที่คำสั่งรุ่นแรก 9 รายในปุ่มโหลดด่วนเป็น `2020/2567` (`index.html`, `data70.js`) และอัปเดต Cache Busting เป็น `data70.js?v=20270102l`

### #133 — แก้ไขปัญหา AI Vision คืน 0 รายการ: Auto-Rotate -90° สำหรับตารางสแกนแนวนอน, `extractJsonBlock`, แจ้ง Error จริงไม่กลืน Error และจับคู่ รพ.สต. กับ `CHOSPITAL_SISAKET` — 2027-01-02
- **คำสั่ง:** วิเคราะห์และแก้ไขปัญหา "อ่าน PDF สำเร็จ 4 หน้า [AI Vision (cloud)] — พบรายชื่อ 0 รายการ" เมื่ออัปโหลดไฟล์ PDF สแกนที่มีหน้าตารางเอียง 90 องศา ครบทั้ง 4 ข้อ
- **สิ่งที่ดำเนินการ:**
  1. เพิ่ม `renderPdfPageToJpeg(page, scale, rotateDeg)` ใน `data70.js` หมุนภาพทวนเข็มนาฬิกา `-90°` (`ctx.rotate(-Math.PI / 2)`) อัตโนมัติสำหรับหน้า 2+ ที่ความสูงมากกว่าความกว้าง (ตารางแนวนอนที่สแกนตะแคง) และลองมุม `0°` ซ้ำหากยังได้ 0 แถว
  2. อัปเกรด `action=ocr_scanned_pdf_page` ใน `functions/api/slip.js`: ถอด `responseMimeType` ที่อาจทำให้ Vertex AI Express (`AQ.`) คืนค่าว่าง, สั่งตอบเป็น JSON Object `{"order_no", "order_date", "rows", "raw_text"}`, เพิ่ม `extractJsonBlock(text)`, แปลงเลขไทย→อารบิก + วันที่ พ.ศ. ทันที และส่ง `{ ok: false, error: "..." }` เต็มรูปแบบเมื่อ Gemini API เกิด Error (ห้ามกลืน Error เป็น `rows: []`)
  3. อัปเกรด `parseThaiOrderPdf` และตัวจัดการหน้าต่างใน `data70.js`: แสดงกล่องเตือนสีแดงทันทีเมื่อ `!res.ok`, นำ `res.rows` เข้าตาราง Preview พร้อมจับคู่ `hospname` เข้ากับ `CHOSPITAL_SISAKET` (`resolveHoscodeFromChospital`), และใส่ `res.raw_text` ลงกล่องข้อความดิบเสมอ
  4. อัปเดต Cache Busting `data70.js?v=20270102m` ใน `index.html`

### #134 — อัปเดตชื่อโมเดล Gemini Vision (`gemini-3.5-flash-lite`, `gemini-3.8-flash`, `gemini-3.5-flash`, `gemini-2.5-flash`) + Auto-Discovery Fallback ใน `slip.js` — 2027-01-02
- **คำสั่ง:** แก้ไขชื่อโมเดล Gemini Vision ใน Backend (`action=ocr_scanned_pdf_page` ใน `slip.js`) เนื่องจาก HTTP 404 บนโมเดลเก่า พร้อมเพิ่ม Auto-Discovery Fallback ครบทั้ง 3 ข้อ
- **สิ่งที่ดำเนินการ:**
  1. ปรับลำดับ Endpoint ใน `slip.js` ให้เรียก `https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent?key=...` เป็นอันดับแรกทั้ง Key `AQ.` และ `AIza` (และสำรอง `aiplatform.googleapis.com`) พร้อมลำดับโมเดล `gemini-3.5-flash-lite` → `gemini-3.8-flash` → `gemini-3.5-flash` → `gemini-2.5-flash`
  2. เพิ่ม **Auto-Discovery Fallback**: หากทุกโมเดลข้างต้นไม่ผ่าน จะเรียก `GET https://generativelanguage.googleapis.com/v1beta/models?key=...` คัดเลือกโมเดล Gemini ที่รองรับ `generateContent` ตัวล่าสุดที่มีสิทธิ์ใน Key นั้นมาใช้งานอัตโนมัติ (สูงสุด 3 โมเดล)
  3. ตรวจสอบการทำงานร่วมกับ Auto-Rotate `-90°` (`renderPdfPageToJpeg`) และการแปลงเลขไทย→อารบิกครบทั้ง Backend/Frontend และอัปเดต Cache Busting `data70.js?v=20270102n`

### #135 — แก้ไขความแม่นยำ AI Vision OCR (รุ่น `3.8-flash` / `3.5-flash` + ความละเอียด 2.2x), แยกคอลัมน์ระดับเดิม-ใหม่ และเกราะป้องกันจับคู่ข้ามคน/ลงลูกจ้างชั่วคราว — 2027-01-02
- **คำสั่ง:** วิเคราะห์แล้วแก้ไขปัญหา (จากภาพผล Dry-Run ที่ `gemini-3.5-flash-lite` อ่านนามสกุล/เลขตำแหน่งเพี้ยน 4 ราย, ดึงระดับเดิม `ชำนาญการ` แทน `ชำนาญการพิเศษ`, และจับคู่ผิดพลาดไปลง `สมบูรณ์ จันทิพย์` ลูกจ้างชั่วคราวเงินบำรุง)
- **สิ่งที่ดำเนินการ:**
  1. ปรับลำดับโมเดลใน `functions/api/slip.js` (`ocr_scanned_pdf_page`) ให้ใช้ **`gemini-3.8-flash` → `gemini-3.5-flash` → `gemini-2.5-flash` → `gemini-3.5-flash-lite`** (ใช้โมเดลหลักความแม่นยำสูงก่อนรุ่น lite) และระบุ Prompt ชัดเจนให้ดึง `new_level` / `new_position_no` / `salary` จาก **ฝั่งขวา (ตำแหน่งที่แต่งตั้งใหม่)** เสมอ ไม่ใช่ฝั่งซ้าย (ตำแหน่งเดิม)
  2. เพิ่มความละเอียดภาพสแกนใน `data70.js` (`renderPdfPageToJpeg`) จาก `scale = 1.5` (quality `0.82`) เป็น **`scale = 2.2` (quality `0.90`)** เพื่อให้อักษรไทยและเลขไทยคมชัด และเพิ่มปุ่ม **`✏️ กลับไปแก้ไขตารางรายชื่อที่อ่านได้`** ในหน้าผล Dry-Run ของทั้งคำสั่งเลื่อนระดับและคำสั่งย้าย
  3. **เกราะความปลอดภัยใน `bulk_update_promotion_order` (`slip.js`):** ตัด `ลูกจ้างชั่วคราว` / `พ.ก.ส.` / `พนักงานจ้าง` ออกจากรายการจับคู่คำสั่งเลื่อนระดับข้าราชการ 100% และเพิ่มเงื่อนไข `isSimilarThaiPersonName` บังคับความคล้ายคลึงทั้งชื่อต้นและนามสกุล (`>= 0.55` ทั้งคู่) ป้องกันการจับคู่ข้ามบุคคลกรณีชื่อต้นซ้ำแต่นามสกุลต่างกัน
  4. อัปเดต Cache Busting `data70.js?v=20270102o` ใน `index.html`

### #136 — ระบบแก้คำเพี้ยนอัตโนมัติจากฐานข้อมูลจริง (`autoCorrectOrderItemsWithMasterData70`: Levenshtein + Thai Soundex + รพ.สต. + เลขตำแหน่ง) + ยึดระดับจากหัวเรื่องคำสั่ง — 2027-01-02
- **คำสั่ง:** อัปเกรดความแม่นยำของระบบอ่านไฟล์ PDF ภาพสแกน (AI Vision) และระบบจับคู่ฐานข้อมูล (Dry-Run) ใน `data70.js` และ `slip.js` ครบทั้ง 4 ข้อ
- **สิ่งที่ดำเนินการ:**
  1. ปรับการเรนเดอร์ PDF สแกนที่ความละเอียด **`2.2x`** (JPEG quality `0.88`) พร้อม Auto-Rotate `-90°` (`renderPdfPageToJpeg`) ใน `data70.js`
  2. อัปเกรด Prompt และ Response ของ `action=ocr_scanned_pdf_page` ใน `functions/api/slip.js`: แยกฝั่งซ้าย (ตำแหน่งเดิม) กับฝั่งขวา (ตำแหน่งที่เลื่อนและแต่งตั้ง) ชัดเจน, ดึง `header_level` จากหัวเรื่องคำสั่ง และบังคับใช้ระดับที่สูงกว่าจากหัวเรื่องกับทุกรายการในคำสั่งเลื่อนระดับ
  3. สร้างระบบ **Smart Fuzzy Name & Position Matcher (`autoCorrectOrderItemsWithMasterData70`)** ใน `data70.js` (Levenshtein + Thai Soundex + รพ.สต. + เลขที่ตำแหน่ง เฉพาะข้าราชการใน `personnel_data70`) เพื่อแก้ชื่อ-สกุล, รพ.สต. และเลขที่ตำแหน่งที่ OCR อ่านเพี้ยนให้อัตโนมัติก่อนแสดง Preview Table พร้อมติดป้าย **`✨ [แก้ไขคำเพี้ยนอัตโนมัติจากฐานข้อมูล]`**
  4. เพิ่มกฎข้อ 54 (`High-Res Scanned PDF & Fuzzy Master Data Auto-Correction Rule`) ใน `.antigravityrules` และอัปเดต Cache Busting `data70.js?v=20270102p`

### #137 — ปลดเลขที่ตำแหน่งจากผู้พ้นสภาพ (เกษียณ/เสียชีวิต/ย้าย/ลาออก) ให้ผู้ปฏิบัติงานปัจจุบันครองแทนอัตโนมัติโดยไม่ติดแจ้งเตือนซ้ำ — 2027-01-02
- **คำสั่ง:** แก้ปัญหากรณีคนเกษียณ/ตาย/ย้าย/ลาออก แล้วมีคนใช้เลขแทนในปัจจุบัน อนุญาตให้บันทึกแล้วปลดเลขนั้นให้คนปัจจุบันแทนได้เลย
- **สิ่งที่ดำเนินการ:**
  - แก้ไข `checkData70Duplicates`, `check_data70_duplicate`, และ `save_data70` ใน `functions/api/slip.js` รองรับทั้ง 2 ทิศทาง:
    1) **กำลังบันทึกผู้พ้นสภาพ (`เกษียณอายุ / เสียชีวิต / ย้ายไปต่างจังหวัด / ลาออก`):** หากเลขตำแหน่งมีผู้ปฏิบัติงานปัจจุบันถือครองอยู่แล้ว ระบบอนุญาตให้บันทึกได้ทันทีและปลด `position_no = ''` จากผู้พ้นสภาพ (เก็บอดีตเลขตำแหน่งไว้ใน `position_history`) ให้คนปัจจุบันครองต่อ
    2) **กำลังบันทึกผู้ปฏิบัติงานปัจจุบัน:** หากเลขตำแหน่งซ้ำเฉพาะกับผู้ที่พ้นสภาพแล้ว ระบบอนุญาตให้บันทึกได้ทันทีและปลด `position_no = ''` + `manpower_framework.assigned_cid = ''` จากผู้พ้นสภาพเดิม (เก็บประวัติอดีตเลขตำแหน่งไว้) ให้คนปัจจุบันใช้แทนทันที
    3) กรณีทั้ง 2 ฝ่ายปฏิบัติงานปกติ ยังคงบล็อกเลขตำแหน่งซ้ำตามกฎความปลอดภัยเดิม
  - อัปเดต `triggerD70DuplicateCheck` ใน `data70.js` ส่ง `employment_status` ไปตรวจสอบด้วย และอัปเดต Cache Busting `data70.js?v=20270102q` ใน `index.html`

### #138 — เพิ่มสิทธิ์เลือกรายงานบุคลากรและอัตรากำลังสำหรับ 9 สำนัก/กอง อบจ.ศรีสะเกษ เหมือน รพ.สต. ใน `📊 เมนูรายงานบุคลากร` — 2027-01-02
- **คำสั่ง:** กรณีต้องการรายงานที่เกี่ยวกับบุคลากร กอง/สำนักต่าง ให้มีสิทธิ์เลือกรายงานเหมือน รพ.สต.
- **สิ่งที่ดำเนินการ:**
  - เพิ่มตัวเลือก **`🏛️ ขอบเขตหน่วยงาน (รพ.สต. / สำนัก-กอง อบจ.)`** (`#prFilterOrgScope`) ในหน้าต่างรายงานบุคลากร (`#personnelReportModal`) รองรับ `รพ.สต. ทั้งหมด (145 แห่ง)`, `ทุกสำนัก/กอง อบจ.ศรีสะเกษ (9 ส่วนราชการ)` และแยกรายส่วนราชการครบทั้ง 9 สำนัก/กอง (พร้อมซิงค์อัตโนมัติตามกอง/สำนักที่กำลังเปิดอยู่!)
  - เพิ่มรายการที่ 7 **`🏛️ รายงานบุคลากรและอัตรากำลัง สำนัก/กอง อบจ.ศรีสะเกษ (9 ส่วนราชการ)`** ในเมนู `📊 เมนูรายงานบุคลากร ▼` (`index.html`)
  - รองรับรายงานครบทั้ง 5 รูปแบบ (`dataแบบ1`, `สรุปแยกตามตำแหน่ง`, `สรุปแยกตาม 9 สำนัก/กอง`, `สรุปแยกตามฝ่าย/กลุ่มงาน`, `เฉพาะอัตราว่าง`) พร้อม KPI Cards, ค้นหา, พิมพ์/PDF และส่งออก Excel (`.xlsx`) ที่รองรับการปิดบังเลข 13 หลัก
  - อัปเดต Cache Busting `data70.js?v=20270102r` ใน `index.html`

### #139 — แก้ไขรายชื่อ 9 ส่วนราชการว่างใน Dropdown รายงาน (`d.division`) และเพิ่มคอลัมน์เลข 13 หลัก + เลขตำแหน่ง (แบบ Text ป้องกัน 1.33E+12) ทั้งหน้าตารางและไฟล์ส่งออก Excel — 2027-01-02
- **คำสั่ง:** วิเคราะห์แล้วแก้ไขรายงาน ให้ส่งออก 13 หลัก เลขตำแหน่งด้วยคับ (แนบภาพ Dropdown 9 ส่วนราชการแสดงชื่อว่าง)
- **สิ่งที่ดำเนินการ:**
  - แก้ไข `populatePrOrgScopeSelect`, `onPrOrgScopeChange`, และ `getFilteredPaoReportRows` ใน `data70.js` ให้ใช้ `d.division` ตามโครงสร้างจริงของ `PAO_SISAKET_ORG_STRUCTURE` (แสดงชื่อครบทั้ง 9 สำนัก/กอง)
  - เพิ่มคอลัมน์ **`เลข 13 หลัก`** (เคารพปุ่ม `🔒 ปิดบังเลขบัตรประชาชน`) คู่กับ **`เลขตำแหน่ง`** บนตารางหน้าจอรายงาน อบจ.
  - อัปเกรด `exportPaoDivisionReportExcel`: ส่งออกคอลัมน์ **`เลขประจำตัวประชาชน 13 หลัก`** และ **`เลขที่ตำแหน่งปัจจุบัน`** เป็นรูปแบบ Text (`t='s', z='@'`) ป้องกัน Excel แปลงเป็น `1.33E+12` และแนบชีต `รายชื่อบุคลากร_อบจ` ไว้ครบแม้ในโหมดรายงานสรุป (2 ชีต)
  - อัปเดต Cache Busting `data70.js?v=20270102s` ใน `index.html`

### #140 — จำหน่ายบุคลากรเข้าตาราง `personnel_terminated_archive` พร้อมคงเลขตำแหน่งเป็นอัตราว่าง (`VAC_...`) + ปุ่มย้ายเลขตำแหน่ง `(ถ)` ไป รพ.สต. ได้ทั้งอัตราว่างและอัตราครอง — 2027-01-02
- **คำสั่ง:** วิเคราะห์แก้ไข กรณีจำหน่ายออก ให้นำข้อมูลบุคลากรไปเก็บไว้อีกตารางที่ไม่ใช่ตารางแสดงข้อมูลปัจจุบัน และคงเลขตำแหน่งปัจจุบันไว้ในอัตราว่าง, ส่วนเลขที่มี (ถ) สามารถให้ย้ายไปกำหนดใน รพ.สต. ได้ทั้งอัตราว่าง/อัตราครอง
- **สิ่งที่ดำเนินการ:**
  1. สร้าง `archiveCivilServantToTerminatedTable` ใน `functions/api/slip.js` และผูกเข้าทั้ง `save_data70` และ `bulk_separate_personnel`: ทุกครั้งที่จำหน่ายพ้นสภาพ (`เกษียณอายุ` / `ย้ายไปต่างจังหวัด` / `ลาออก` / `เสียชีวิต`) จะเก็บข้อมูลบุคลากรเต็มรูปแบบไว้ในตารางแยก **`personnel_terminated_archive`**, ลบแถวตัวบุคคลออกจากตารางปัจจุบัน `personnel_data70`, และคงเลขที่ตำแหน่งไว้เป็นแถวอัตราว่าง (`VAC_...`) (ยกเว้นกรณีเลขตำแหน่งมีผู้ปฏิบัติงานปัจจุบันครองอยู่แล้วจะไม่สร้างอัตราว่างซ้ำ)
  2. สร้าง Endpoint `action=move_transferred_position_to_rpst` ใน `slip.js` และหน้าต่าง `#moveTransferredPosModal` + ปุ่ม **`🏥 ย้าย (ถ)`** ใน `index.html` & `data70.js` สำหรับทุกแถวที่มีเลข `(ถ)` ทั้ง **อัตราว่าง** และ **อัตราครอง** เพื่อย้ายไปกำหนดใน รพ.สต. 145 แห่ง พร้อมซิงค์ `personnel_data70`, `manpower_framework`, `tbmain`, `person`, และ `personnel_orders` ครบถ้วน
  3. อัปเดตชื่อปุ่มทะเบียนประวัติผู้พ้นสภาพเป็น `🗄️ ทะเบียนประวัติผู้พ้นสภาพ (ข้าราชการ/ลูกจ้าง/พ.ก.ส.)` และอัปเดต Cache Busting `data70.js?v=20270102t`

### #141 — ลบข้อความ "จำหน่ายรายชื่อค้างระบบ / รายชื่อคงค้างในระบบ" ออกจากช่องหมายเหตุ, ต้นแบบนำเข้าจำหน่าย และตัวอ่านข้อมูลเดิม — 2027-01-02
- **คำสั่ง:** แก้ปัญหาตรงหมายเหตุ ให้เอาคำว่ารายชื่อคงค้างในระบบออก
- **สิ่งที่ดำเนินการ:**
  - แก้ไขข้อความต้นแบบนำเข้าจำหน่าย (`downloadBulkSeparationTemplateExcel` ใน `data70.js`) และ Placeholder ช่อง `#bulkSepDefaultOrderNo` ใน `index.html` เอาคำว่า `จำหน่ายรายชื่อค้างระบบ / รายชื่อค้างระบบ` ออกทั้งหมด
  - เพิ่มการตัดข้อความ `จำหน่ายรายชื่อค้างระบบ / รายชื่อคงค้างในระบบ` อัตโนมัติทั้งตอนโหลดเข้า `#d70_employment_status_note` (`data70.js`) และตอนนำเข้า `bulk_separate_personnel` (`slip.js`), อัปเดต Cache Busting `data70.js?v=20270102u`

### #142 — Auto-Backfill ข้าราชการที่จำหน่ายย้อนหลังเข้า `personnel_terminated_archive` และอัปเกรดหน้าต่างทะเบียนประวัติผู้พ้นสภาพรองรับข้าราชการครบถ้วน — 2027-01-02
- **คำสั่ง:** ไม่มีข้อมูลข้าราชการที่จำหน่าย (แนบภาพหน้าต่าง `personnel_terminated_archive` ที่แสดงเฉพาะลูกจ้าง 1 ราย)
- **สิ่งที่ดำเนินการ:**
  - เพิ่ม Auto-Backfill ใน `list_terminated_archive` (`functions/api/slip.js`) ดึงข้อมูลข้าราชการที่จำหน่ายย้อนหลังครบทั้ง 3 แหล่ง (แถวที่มีสถานะพ้นสภาพใน `personnel_data70`, คำสั่งพ้นสภาพใน `personnel_orders`, และแถวอัตราว่าง `VAC_...` ที่มีชื่อเดิมผู้เกษียณ/ย้าย/ลาออก/เสียชีวิต พร้อมจับคู่เลข 13 หลักจาก `tbmain`) เข้า `personnel_terminated_archive` อัตโนมัติ
  - อัปเกรดหน้าต่าง `#terminatedArchiveModal` (`index.html` & `data70.js`): เพิ่มตัวกรอง `เกษียณอายุ` / `ย้ายไปต่างจังหวัด`, แสดงป้ายประเภท `ข้าราชการ (1)` / `พนักงานจ้าง (2)` / `พ.ก.ส. (3)` / `ลูกจ้างฯ (4)`, แสดงเลขตำแหน่งเดิม และอัปเดต Cache Busting `data70.js?v=20270102v`

### #143 — ตัดชื่อเดิมของผู้พ้นสภาพออกจากช่อง `อัตราว่าง` ในตารางปัจจุบัน (`data70.js`) — 2027-01-02
- **คำสั่ง:** อัตราว่าง (เดิม: นางพัทธนันท์ จินต์จำรัส | เกษียณอายุ วันที่ 2567-10-01) ทำไมจึงมีชื่อในหน้าต่างนี้ควรตัดออกครับ
- **สิ่งที่ดำเนินการ:**
  - แก้ไขการแสดงผลแถวอัตราว่างใน `data70.js` (ทั้งตารางหลัก `#admD70TableBody` และตารางตรวจเลขซ้ำ) ให้แสดงเฉพาะ **`อัตราว่าง`** (และป้ายสถานะ) โดยไม่แสดงชื่อเดิมผู้พ้นสภาพในตารางปัจจุบัน เนื่องจากประวัติตัวบุคคลถูกแยกเก็บไว้ในตาราง `personnel_terminated_archive` เรียบร้อยแล้ว, อัปเดต Cache Busting `data70.js?v=20270102w`
