// ============================================================================
// ระบบบันทึกข้อมูลบุคลากร แก้ไขข้อมูลส่วนบุคคล และนำเข้า/ส่งออกข้อมูล (โครงสร้างชีต data70)
// สำหรับระบบแจ้งเงินเดือนออนไลน์ กองสาธารณสุข อบจ.ศรีสะเกษ
// ============================================================================

// 1. Master Data: รายชื่อ รพ.สต. ทั้ง 133 แห่ง (ผูกค่า ลำดับsml 1-133, ชื่อ รพ.สต., และขนาด S/M/L)
const DATA70_HOSPITALS = [
  { sml_seq: 1, hname: "รพ.สต.บ้านกลาง ต.โพนค้อ อ.เมืองศรีสะเกษ", short_name: "รพ.สต.บ้านกลาง", tam: "ต.โพนค้อ", amp: "อ.เมืองศรีสะเกษ", sml_size: "S", zone: "โซน1" },
  { sml_seq: 2, hname: "รพ.สต.บ้านชำเม็ง ต.เสาธงชัย อ.กันทรลักษ์", short_name: "รพ.สต.บ้านชำเม็ง", tam: "ต.เสาธงชัย", amp: "อ.กันทรลักษ์", sml_size: "S", zone: "โซน3" },
  { sml_seq: 3, hname: "รพ.สต.บ้านกุง ต.กุง อ.ศิลาลาด", short_name: "รพ.สต.บ้านกุง", tam: "ต.กุง", amp: "อ.ศิลาลาด", sml_size: "S", zone: "โซน6" },
  { sml_seq: 4, hname: "รพ.สต.บ้านอ้อมแก้ว ต.ก้านเหลือง อ.อุทุมพรพิสัย", short_name: "รพ.สต.บ้านอ้อมแก้ว", tam: "ต.ก้านเหลือง", amp: "อ.อุทุมพรพิสัย", sml_size: "S", zone: "โซน5" },
  { sml_seq: 5, hname: "รพ.สต.บ้านแต้ ต.แต้ อ.อุทุมพรพิสัย", short_name: "รพ.สต.บ้านแต้", tam: "ต.แต้", amp: "อ.อุทุมพรพิสัย", sml_size: "S", zone: "โซน5" },
  { sml_seq: 6, hname: "รพ.สต.บ้านแข้ ต.แข้ อ.อุทุมพรพิสัย", short_name: "รพ.สต.บ้านแข้", tam: "ต.แข้", amp: "อ.อุทุมพรพิสัย", sml_size: "S", zone: "โซน5" },
  { sml_seq: 7, hname: "รพ.สต.บ้านแซรไปร ต.ไพรพัฒนา อ.ภูสิงห์", short_name: "รพ.สต.บ้านแซรไปร", tam: "ต.ไพรพัฒนา", amp: "อ.ภูสิงห์", sml_size: "S", zone: "โซน4" },
  { sml_seq: 8, hname: "รพ.สต.บ้านปลาซิว ต.หนองใหญ่ อ.เมืองจันทร์", short_name: "รพ.สต.บ้านปลาซิว", tam: "ต.หนองใหญ่", amp: "อ.เมืองจันทร์", sml_size: "S", zone: "โซน6" },
  { sml_seq: 9, hname: "รพ.สต.บ้านโนนหนองหว้า ต.โดด อ.โพธิ์ศรีสุวรรณ", short_name: "รพ.สต.บ้านโนนหนองหว้า", tam: "ต.โดด", amp: "อ.โพธิ์ศรีสุวรรณ", sml_size: "S", zone: "โซน6" },
  { sml_seq: 10, hname: "รพ.สต.บ้านหนองม้า ต.หนองม้า อ.โพธิ์ศรีสุวรรณ", short_name: "รพ.สต.บ้านหนองม้า", tam: "ต.หนองม้า", amp: "อ.โพธิ์ศรีสุวรรณ", sml_size: "S", zone: "โซน6" },
  { sml_seq: 11, hname: "รพ.สต.บ้านโซงเลง ต.หนองม้า อ.โพธิ์ศรีสุวรรณ", short_name: "รพ.สต.บ้านโซงเลง", tam: "ต.หนองม้า", amp: "อ.โพธิ์ศรีสุวรรณ", sml_size: "S", zone: "โซน6" },
  { sml_seq: 12, hname: "รพ.สต.บ้านโจดม่วง ต.โจดม่วง อ.ศิลาลาด", short_name: "รพ.สต.บ้านโจดม่วง", tam: "ต.โจดม่วง", amp: "อ.ศิลาลาด", sml_size: "S", zone: "โซน6" },
  { sml_seq: 13, hname: "รพ.สต.บ้านหนองไฮ ต.หนองไฮ อ.เมืองศรีสะเกษ", short_name: "รพ.สต.บ้านหนองไฮ", tam: "ต.หนองไฮ", amp: "อ.เมืองศรีสะเกษ", sml_size: "M", zone: "โซน1" },
  { sml_seq: 14, hname: "รพ.สต.บ้านคูซอด ต.คูซอด อ.เมืองศรีสะเกษ", short_name: "รพ.สต.บ้านคูซอด", tam: "ต.คูซอด", amp: "อ.เมืองศรีสะเกษ", sml_size: "M", zone: "โซน1" },
  { sml_seq: 15, hname: "รพ.สต.บ้านแทง ต.ซำ อ.เมืองศรีสะเกษ", short_name: "รพ.สต.บ้านแทง", tam: "ต.ซำ", amp: "อ.เมืองศรีสะเกษ", sml_size: "M", zone: "โซน1" },
  { sml_seq: 16, hname: "รพ.สต.บ้านหนองคู ต.จาน อ.เมืองศรีสะเกษ", short_name: "รพ.สต.บ้านหนองคู", tam: "ต.จาน", amp: "อ.เมืองศรีสะเกษ", sml_size: "M", zone: "โซน1" },
  { sml_seq: 17, hname: "รพ.สต.ตะดอบ ต.ตะดอบ อ.เมืองศรีสะเกษ", short_name: "รพ.สต.ตะดอบ", tam: "ต.ตะดอบ", amp: "อ.เมืองศรีสะเกษ", sml_size: "M", zone: "โซน1" },
  { sml_seq: 18, hname: "รพ.สต.บ้านหนองครกใต้ ต.หนองครก อ.เมืองศรีสะเกษ", short_name: "รพ.สต.บ้านหนองครกใต้", tam: "ต.หนองครก", amp: "อ.เมืองศรีสะเกษ", sml_size: "M", zone: "โซน1" },
  { sml_seq: 19, hname: "รพ.สต.บ้านกุดโง้ง ต.โพนข่า อ.เมืองศรีสะเกษ", short_name: "รพ.สต.บ้านกุดโง้ง", tam: "ต.โพนข่า", amp: "อ.เมืองศรีสะเกษ", sml_size: "M", zone: "โซน1" },
  { sml_seq: 20, hname: "รพ.สต.บ้านสร้างเรือง ต.หญ้าปล้อง อ.เมืองศรีสะเกษ", short_name: "รพ.สต.บ้านสร้างเรือง", tam: "ต.หญ้าปล้อง", amp: "อ.เมืองศรีสะเกษ", sml_size: "M", zone: "โซน1" },
  { sml_seq: 21, hname: "รพ.สต.บ้านโนนแกด ต.ทุ่ม อ.เมืองศรีสะเกษ", short_name: "รพ.สต.บ้านโนนแกด", tam: "ต.ทุ่ม", amp: "อ.เมืองศรีสะเกษ", sml_size: "M", zone: "โซน1" },
  { sml_seq: 22, hname: "รพ.สต.บ้านหนองแก้ว ต.หนองแก้ว อ.เมืองศรีสะเกษ", short_name: "รพ.สต.บ้านหนองแก้ว", tam: "ต.หนองแก้ว", amp: "อ.เมืองศรีสะเกษ", sml_size: "M", zone: "โซน1" },
  { sml_seq: 23, hname: "รพ.สต.บ้านน้ำคำ ต.น้ำคำ อ.เมืองศรีสะเกษ", short_name: "รพ.สต.บ้านน้ำคำ", tam: "ต.น้ำคำ", amp: "อ.เมืองศรีสะเกษ", sml_size: "M", zone: "โซน1" },
  { sml_seq: 24, hname: "รพ.สต.บ้านหนองโน ต.น้ำคำ อ.เมืองศรีสะเกษ", short_name: "รพ.สต.บ้านหนองโน", tam: "ต.น้ำคำ", amp: "อ.เมืองศรีสะเกษ", sml_size: "M", zone: "โซน1" },
  { sml_seq: 25, hname: "รพ.สต.บ้านโพธิ์ ต.โพธิ์ อ.เมืองศรีสะเกษ", short_name: "รพ.สต.บ้านโพธิ์", tam: "ต.โพธิ์", amp: "อ.เมืองศรีสะเกษ", sml_size: "M", zone: "โซน1" },
  { sml_seq: 26, hname: "รพ.สต.บ้านก้านเหลือง ต.หมากเขียบ อ.เมืองศรีสะเกษ", short_name: "รพ.สต.บ้านก้านเหลือง", tam: "ต.หมากเขียบ", amp: "อ.เมืองศรีสะเกษ", sml_size: "M", zone: "โซน1" },
  { sml_seq: 27, hname: "รพ.สต.บ้านหนองไผ่ ต.หนองไผ่ อ.เมืองศรีสะเกษ", short_name: "รพ.สต.บ้านหนองไผ่", tam: "ต.หนองไผ่", amp: "อ.เมืองศรีสะเกษ", sml_size: "M", zone: "โซน1" },
  { sml_seq: 28, hname: "รพ.สต.บ้านถนนวิหาร ต.บึงมะลู อ.กันทรลักษ์", short_name: "รพ.สต.บ้านถนนวิหาร", tam: "ต.บึงมะลู", amp: "อ.กันทรลักษ์", sml_size: "M", zone: "โซน3" },
  { sml_seq: 29, hname: "รพ.สต.บ้านกุดเสลา ต.กุดเสลา อ.กันทรลักษ์", short_name: "รพ.สต.บ้านกุดเสลา", tam: "ต.กุดเสลา", amp: "อ.กันทรลักษ์", sml_size: "M", zone: "โซน3" },
  { sml_seq: 30, hname: "รพ.สต.บ้านหนองเดียงน้อย ต.เมือง อ.กันทรลักษ์", short_name: "รพ.สต.บ้านหนองเดียงน้อย", tam: "ต.เมือง", amp: "อ.กันทรลักษ์", sml_size: "M", zone: "โซน3" },
  { sml_seq: 31, hname: "รพ.สต.ละลาย ต.ละลาย อ.กันทรลักษ์", short_name: "รพ.สต.ละลาย", tam: "ต.ละลาย", amp: "อ.กันทรลักษ์", sml_size: "M", zone: "โซน3" },
  { sml_seq: 32, hname: "รพ.สต.บ้านนา ต.ภูเงิน อ.กันทรลักษ์", short_name: "รพ.สต.บ้านนา", tam: "ต.ภูเงิน", amp: "อ.กันทรลักษ์", sml_size: "M", zone: "โซน3" },
  { sml_seq: 33, hname: "รพ.สต.บ้านภูเงิน ต.ภูเงิน อ.กันทรลักษ์", short_name: "รพ.สต.บ้านภูเงิน", tam: "ต.ภูเงิน", amp: "อ.กันทรลักษ์", sml_size: "M", zone: "โซน3" },
  { sml_seq: 34, hname: "รพ.สต.บ้านท่าพระ ต.ภูเงิน อ.กันทรลักษ์", short_name: "รพ.สต.บ้านท่าพระ", tam: "ต.ภูเงิน", amp: "อ.กันทรลักษ์", sml_size: "M", zone: "โซน3" },
  { sml_seq: 35, hname: "รพ.สต.บ้านโนนสำราญ ต.โนนสำราญ อ.กันทรลักษ์", short_name: "รพ.สต.บ้านโนนสำราญ", tam: "ต.โนนสำราญ", amp: "อ.กันทรลักษ์", sml_size: "M", zone: "โซน3" },
  { sml_seq: 36, hname: "รพ.สต.บ้านเสาธงชัย ต.เสาธงชัย อ.กันทรลักษ์", short_name: "รพ.สต.บ้านเสาธงชัย", tam: "ต.เสาธงชัย", amp: "อ.กันทรลักษ์", sml_size: "M", zone: "โซน3" },
  { sml_seq: 37, hname: "สอ.เฉลิมพระเกียรติ 60 พรรษา นวมินทราชินี บ้านภูมิซรอล ต.เสาธงชัย อ.กันทรลักษ์", short_name: "สอ.เฉลิมพระเกียรติ 60 พรรษา นวมินทราชินี บ้านภูมิซรอล", tam: "ต.เสาธงชัย", amp: "อ.กันทรลักษ์", sml_size: "M", zone: "โซน3" },
  { sml_seq: 38, hname: "รพ.สต.บ้านขนุน ต.ขนุน อ.กันทรลักษ์", short_name: "รพ.สต.บ้านขนุน", tam: "ต.ขนุน", amp: "อ.กันทรลักษ์", sml_size: "M", zone: "โซน3" },
  { sml_seq: 39, hname: "รพ.สต.บ้านนาชนวน ต.ขนุน อ.กันทรลักษ์", short_name: "รพ.สต.บ้านนาชนวน", tam: "ต.ขนุน", amp: "อ.กันทรลักษ์", sml_size: "M", zone: "โซน3" },
  { sml_seq: 40, hname: "รพ.สต.บ้านหนองหิน ต.สวนกล้วย อ.กันทรลักษ์", short_name: "รพ.สต.บ้านหนองหิน", tam: "ต.สวนกล้วย", amp: "อ.กันทรลักษ์", sml_size: "M", zone: "โซน3" },
  { sml_seq: 41, hname: "รพ.สต.บ้านจำนัน ต.สวนกล้วย อ.กันทรลักษ์", short_name: "รพ.สต.บ้านจำนัน", tam: "ต.สวนกล้วย", amp: "อ.กันทรลักษ์", sml_size: "M", zone: "โซน3" },
  { sml_seq: 42, hname: "รพ.สต.บ้านทุ่งใหญ่ ต.ทุ่งใหญ่ อ.กันทรลักษ์", short_name: "รพ.สต.บ้านทุ่งใหญ่", tam: "ต.ทุ่งใหญ่", amp: "อ.กันทรลักษ์", sml_size: "M", zone: "โซน3" },
  { sml_seq: 43, hname: "รพ.สต.บ้านด่านกลาง ต.ภูผาหมอก อ.กันทรลักษ์", short_name: "รพ.สต.บ้านด่านกลาง", tam: "ต.ภูผาหมอก", amp: "อ.กันทรลักษ์", sml_size: "M", zone: "โซน3" },
  { sml_seq: 44, hname: "รพ.สต.บ้านท่าสว่าง ต.โนนสำราญ อ.กันทรลักษ์", short_name: "รพ.สต.บ้านท่าสว่าง", tam: "ต.โนนสำราญ", amp: "อ.กันทรลักษ์", sml_size: "M", zone: "โซน3" },
  { sml_seq: 45, hname: "รพ.สต.บ้านบกขี้ยาง ต.หนองหัวช้าง อ.กันทรารมย์", short_name: "รพ.สต.บ้านบกขี้ยาง", tam: "ต.หนองหัวช้าง", amp: "อ.กันทรารมย์", sml_size: "M", zone: "โซน2" },
  { sml_seq: 46, hname: "รพ.สต.บ้านหนองแวง ต.หนองแวง อ.กันทรารมย์", short_name: "รพ.สต.บ้านหนองแวง", tam: "ต.หนองแวง", amp: "อ.กันทรารมย์", sml_size: "M", zone: "โซน2" },
  { sml_seq: 47, hname: "รพ.สต.บ้านละทาย ต.ละทาย อ.กันทรารมย์", short_name: "รพ.สต.บ้านละทาย", tam: "ต.ละทาย", amp: "อ.กันทรารมย์", sml_size: "M", zone: "โซน2" },
  { sml_seq: 48, hname: "รพ.สต.บ้านหนองบัว ต.หนองบัว อ.กันทรารมย์", short_name: "รพ.สต.บ้านหนองบัว", tam: "ต.หนองบัว", amp: "อ.กันทรารมย์", sml_size: "M", zone: "โซน2" },
  { sml_seq: 49, hname: "รพ.สต.บ้านหนองทามน้อย ต.คำเนียม อ.กันทรารมย์", short_name: "รพ.สต.บ้านหนองทามน้อย", tam: "ต.คำเนียม", amp: "อ.กันทรารมย์", sml_size: "M", zone: "โซน2" },
  { sml_seq: 50, hname: "รพ.สต.บ้านผึ้ง ต.ทาม อ.กันทรารมย์", short_name: "รพ.สต.บ้านผึ้ง", tam: "ต.ทาม", amp: "อ.กันทรารมย์", sml_size: "M", zone: "โซน2" },
  { sml_seq: 51, hname: "รพ.สต.บ้านเจี่ย ต.ทาม อ.กันทรารมย์", short_name: "รพ.สต.บ้านเจี่ย", tam: "ต.ทาม", amp: "อ.กันทรารมย์", sml_size: "M", zone: "โซน2" },
  { sml_seq: 52, hname: "รพ.สต.บ้านตะเคียนบังอิง ต.ศรีสะอาด อ.ขุขันธ์", short_name: "รพ.สต.บ้านตะเคียนบังอิง", tam: "ต.ศรีสะอาด", amp: "อ.ขุขันธ์", sml_size: "M", zone: "โซน4" },
  { sml_seq: 53, hname: "รพ.สต.บ้านปรือคันตะวันออก ต.ปรือใหญ่ อ.ขุขันธ์", short_name: "รพ.สต.บ้านปรือคันตะวันออก", tam: "ต.ปรือใหญ่", amp: "อ.ขุขันธ์", sml_size: "M", zone: "โซน4" },
  { sml_seq: 54, hname: "รพ.สต.บ้านตะเคียนช่างเหล็ก ต.ตะเคียน อ.ขุขันธ์", short_name: "รพ.สต.บ้านตะเคียนช่างเหล็ก", tam: "ต.ตะเคียน", amp: "อ.ขุขันธ์", sml_size: "M", zone: "โซน4" },
  { sml_seq: 55, hname: "รพ.สต.บ้านโคกเพชร ต.โคกเพชร อ.ขุขันธ์", short_name: "รพ.สต.บ้านโคกเพชร", tam: "ต.โคกเพชร", amp: "อ.ขุขันธ์", sml_size: "M", zone: "โซน4" },
  { sml_seq: 56, hname: "รพ.สต.บ้านปราสาท ต.ปราสาท อ.ขุขันธ์", short_name: "รพ.สต.บ้านปราสาท", tam: "ต.ปราสาท", amp: "อ.ขุขันธ์", sml_size: "M", zone: "โซน4" },
  { sml_seq: 57, hname: "รพ.สต.บ้านนาก๊อก ต.ห้วยสำราญ อ.ขุขันธ์", short_name: "รพ.สต.บ้านนาก๊อก", tam: "ต.ห้วยสำราญ", amp: "อ.ขุขันธ์", sml_size: "M", zone: "โซน4" },
  { sml_seq: 58, hname: "รพ.สต.บ้านวิทย์ ต.ลมศักดิ์ อ.ขุขันธ์", short_name: "รพ.สต.บ้านวิทย์", tam: "ต.ลมศักดิ์", amp: "อ.ขุขันธ์", sml_size: "M", zone: "โซน4" },
  { sml_seq: 59, hname: "รพ.สต.บ้านนิคมซอยกลาง ต.หนองฉลอง อ.ขุขันธ์", short_name: "รพ.สต.บ้านนิคมซอยกลาง", tam: "ต.หนองฉลอง", amp: "อ.ขุขันธ์", sml_size: "M", zone: "โซน4" },
  { sml_seq: 60, hname: "รพ.สต.บ้านตานวน ต.กันทรอม อ.ขุนหาญ", short_name: "รพ.สต.บ้านตานวน", tam: "ต.กันทรอม", amp: "อ.ขุนหาญ", sml_size: "M", zone: "โซน4" },
  { sml_seq: 61, hname: "รพ.สต.บ้านภูทอง ต.ภูฝ้าย อ.ขุนหาญ", short_name: "รพ.สต.บ้านภูทอง", tam: "ต.ภูฝ้าย", amp: "อ.ขุนหาญ", sml_size: "M", zone: "โซน4" },
  { sml_seq: 62, hname: "รพ.สต.น้ำเกลี้ยง ต.น้ำเกลี้ยง อ.น้ำเกลี้ยง", short_name: "รพ.สต.น้ำเกลี้ยง", tam: "ต.น้ำเกลี้ยง", amp: "อ.น้ำเกลี้ยง", sml_size: "M", zone: "โซน2" },
  { sml_seq: 63, hname: "รพ.สต.บ้านละเอาะ ต.ละเอาะ อ.น้ำเกลี้ยง", short_name: "รพ.สต.บ้านละเอาะ", tam: "ต.ละเอาะ", amp: "อ.น้ำเกลี้ยง", sml_size: "M", zone: "โซน2" },
  { sml_seq: 64, hname: "รพ.สต.บ้านคูบ ต.คูบ อ.น้ำเกลี้ยง", short_name: "รพ.สต.บ้านคูบ", tam: "ต.คูบ", amp: "อ.น้ำเกลี้ยง", sml_size: "M", zone: "โซน2" },
  { sml_seq: 65, hname: "รพ.สต.บ้านหนองแวง ต.คูบ อ.น้ำเกลี้ยง", short_name: "รพ.สต.บ้านหนองแวง", tam: "ต.คูบ", amp: "อ.น้ำเกลี้ยง", sml_size: "M", zone: "โซน2" },
  { sml_seq: 66, hname: "รพ.สต.บ้านทุ่งรวงทอง ต.โพธิ์ อ.โนนคูณ", short_name: "รพ.สต.บ้านทุ่งรวงทอง", tam: "ต.โพธิ์", amp: "อ.โนนคูณ", sml_size: "M", zone: "โซน2" },
  { sml_seq: 67, hname: "รพ.สต.บ้านม่วง ต.เป๊าะ อ.บึงบูรพ์", short_name: "รพ.สต.บ้านม่วง", tam: "ต.เป๊าะ", amp: "อ.บึงบูรพ์", sml_size: "M", zone: "โซน6" },
  { sml_seq: 68, hname: "รพ.สต.บ้านเพ็ก ต.หนองหว้า อ.เบญจลักษ์", short_name: "รพ.สต.บ้านเพ็ก", tam: "ต.หนองหว้า", amp: "อ.เบญจลักษ์", sml_size: "M", zone: "โซน3" },
  { sml_seq: 69, hname: "รพ.สต.บ้านดอนเหลือม ต.โพธิ์ศรี อ.ปรางค์กู่", short_name: "รพ.สต.บ้านดอนเหลือม", tam: "ต.โพธิ์ศรี", amp: "อ.ปรางค์กู่", sml_size: "M", zone: "โซน4" },
  { sml_seq: 70, hname: "รพ.สต.บ้านโพธิ์ศรี ต.โนนเพ็ก อ.พยุห์", short_name: "รพ.สต.บ้านโพธิ์ศรี", tam: "ต.โนนเพ็ก", amp: "อ.พยุห์", sml_size: "M", zone: "โซน1" },
  { sml_seq: 71, hname: "รพ.สต.บ้านปลาเดิดใหญ่ ต.โดด อ.โพธิ์ศรีสุวรรณ", short_name: "รพ.สต.บ้านปลาเดิดใหญ่", tam: "ต.โดด", amp: "อ.โพธิ์ศรีสุวรรณ", sml_size: "M", zone: "โซน6" },
  { sml_seq: 72, hname: "รพ.สต.บ้านเสียว ต.เสียว อ.โพธิ์ศรีสุวรรณ", short_name: "รพ.สต.บ้านเสียว", tam: "ต.เสียว", amp: "อ.โพธิ์ศรีสุวรรณ", sml_size: "M", zone: "โซน6" },
  { sml_seq: 73, hname: "รพ.สต.บ้านผือ ต.ผือใหญ่ อ.โพธิ์ศรีสุวรรณ", short_name: "รพ.สต.บ้านผือ", tam: "ต.ผือใหญ่", amp: "อ.โพธิ์ศรีสุวรรณ", sml_size: "M", zone: "โซน6" },
  { sml_seq: 74, hname: "รพ.สต.บ้านหนองแปน ต.ผือใหญ่ อ.โพธิ์ศรีสุวรรณ", short_name: "รพ.สต.บ้านหนองแปน", tam: "ต.ผือใหญ่", amp: "อ.โพธิ์ศรีสุวรรณ", sml_size: "M", zone: "โซน6" },
  { sml_seq: 75, hname: "รพ.สต.บ้านอีเซ ต.อีเซ อ.โพธิ์ศรีสุวรรณ", short_name: "รพ.สต.บ้านอีเซ", tam: "ต.อีเซ", amp: "อ.โพธิ์ศรีสุวรรณ", sml_size: "M", zone: "โซน6" },
  { sml_seq: 76, hname: "รพ.สต.บ้านทุ่ม ต.ไพรบึง อ.ไพรบึง", short_name: "รพ.สต.บ้านทุ่ม", tam: "ต.ไพรบึง", amp: "อ.ไพรบึง", sml_size: "M", zone: "โซน4" },
  { sml_seq: 77, hname: "รพ.สต.บ้านปราสาทเยอเหนือ ต.ปราสาทเยอ อ.ไพรบึง", short_name: "รพ.สต.บ้านปราสาทเยอเหนือ", tam: "ต.ปราสาทเยอ", amp: "อ.ไพรบึง", sml_size: "M", zone: "โซน4" },
  { sml_seq: 78, hname: "รพ.สต.บ้านตาโมกข์ ต.สำโรงพลัน อ.ไพรบึง", short_name: "รพ.สต.บ้านตาโมกข์", tam: "ต.สำโรงพลัน", amp: "อ.ไพรบึง", sml_size: "M", zone: "โซน4" },
  { sml_seq: 79, hname: "รพ.สต.บ้านพะแวะ ต.สุขสวัสดิ์ อ.ไพรบึง", short_name: "รพ.สต.บ้านพะแวะ", tam: "ต.สุขสวัสดิ์", amp: "อ.ไพรบึง", sml_size: "M", zone: "โซน4" },
  { sml_seq: 80, hname: "รพ.สต.เก็บงา ต.เมืองจันทร์ อ.เมืองจันทร์", short_name: "รพ.สต.เก็บงา", tam: "ต.เมืองจันทร์", amp: "อ.เมืองจันทร์", sml_size: "M", zone: "โซน6" },
  { sml_seq: 81, hname: "รพ.สต.บ้านตาโกน ต.ตาโกน อ.เมืองจันทร์", short_name: "รพ.สต.บ้านตาโกน", tam: "ต.ตาโกน", amp: "อ.เมืองจันทร์", sml_size: "M", zone: "โซน6" },
  { sml_seq: 82, hname: "รพ.สต.ธาตุ ต.ธาตุ อ.วังหิน", short_name: "รพ.สต.ธาตุ", tam: "ต.ธาตุ", amp: "อ.วังหิน", sml_size: "M", zone: "โซน1" },
  { sml_seq: 83, hname: "รพ.สต.บ้านดวนใหญ่ ต.ดวนใหญ่ อ.วังหิน", short_name: "รพ.สต.บ้านดวนใหญ่", tam: "ต.ดวนใหญ่", amp: "อ.วังหิน", sml_size: "M", zone: "โซน1" },
  { sml_seq: 84, hname: "รพ.สต.บ่อแก้ว ต.บ่อแก้ว อ.วังหิน", short_name: "รพ.สต.บ่อแก้ว", tam: "ต.บ่อแก้ว", amp: "อ.วังหิน", sml_size: "M", zone: "โซน1" },
  { sml_seq: 85, hname: "รพ.สต.ศรีสำราญ ต.ศรีสำราญ อ.วังหิน", short_name: "รพ.สต.ศรีสำราญ", tam: "ต.ศรีสำราญ", amp: "อ.วังหิน", sml_size: "M", zone: "โซน1" },
  { sml_seq: 86, hname: "รพ.สต.ทุ่งสว่าง ต.ทุ่งสว่าง อ.วังหิน", short_name: "รพ.สต.ทุ่งสว่าง", tam: "ต.ทุ่งสว่าง", amp: "อ.วังหิน", sml_size: "M", zone: "โซน1" },
  { sml_seq: 87, hname: "รพ.สต.บ้านศรีสุข ต.สระเยาว์ อ.ศรีรัตนะ", short_name: "รพ.สต.บ้านศรีสุข", tam: "ต.สระเยาว์", amp: "อ.ศรีรัตนะ", sml_size: "M", zone: "โซน2" },
  { sml_seq: 88, hname: "รพ.สต.บ้านเสื่องข้าว ต.เสื่องข้าว อ.ศรีรัตนะ", short_name: "รพ.สต.บ้านเสื่องข้าว", tam: "ต.เสื่องข้าว", amp: "อ.ศรีรัตนะ", sml_size: "M", zone: "โซน2" },
  { sml_seq: 89, hname: "รพ.สต.บ้านคลีกลิ้ง ต.คลีกลิ้ง อ.ศิลาลาด", short_name: "รพ.สต.บ้านคลีกลิ้ง", tam: "ต.คลีกลิ้ง", amp: "อ.ศิลาลาด", sml_size: "M", zone: "โซน6" },
  { sml_seq: 90, hname: "รพ.สต.บ้านหนองบัวดง ต.หนองบัวดง อ.ศิลาลาด", short_name: "รพ.สต.บ้านหนองบัวดง", tam: "ต.หนองบัวดง", amp: "อ.ศิลาลาด", sml_size: "M", zone: "โซน6" },
  { sml_seq: 91, hname: "รพ.สต.บ้านหนองสะมอน ต.เมืองหลวง อ.ห้วยทับทัน", short_name: "รพ.สต.บ้านหนองสะมอน", tam: "ต.เมืองหลวง", amp: "อ.ห้วยทับทัน", sml_size: "M", zone: "โซน5" },
  { sml_seq: 92, hname: "รพ.สต.บ้านผักไหม ต.ผักไหม อ.ห้วยทับทัน", short_name: "รพ.สต.บ้านผักไหม", tam: "ต.ผักไหม", amp: "อ.ห้วยทับทัน", sml_size: "M", zone: "โซน5" },
  { sml_seq: 93, hname: "รพ.สต.บ้านห่องน้อย ต.ผักไหม อ.ห้วยทับทัน", short_name: "รพ.สต.บ้านห่องน้อย", tam: "ต.ผักไหม", amp: "อ.ห้วยทับทัน", sml_size: "M", zone: "โซน5" },
  { sml_seq: 94, hname: "รพ.สต.บ้านพะวร ต.จานแสนไชย อ.ห้วยทับทัน", short_name: "รพ.สต.บ้านพะวร", tam: "ต.จานแสนไชย", amp: "อ.ห้วยทับทัน", sml_size: "M", zone: "โซน5" },
  { sml_seq: 95, hname: "รพ.สต.บ้านจานแสนไชย ต.จานแสนไชย อ.ห้วยทับทัน", short_name: "รพ.สต.บ้านจานแสนไชย", tam: "ต.จานแสนไชย", amp: "อ.ห้วยทับทัน", sml_size: "M", zone: "โซน5" },
  { sml_seq: 96, hname: "รพ.สต.บ้านอี่หล่ำ ต.อี่หล่ำ อ.อุทุมพรพิสัย", short_name: "รพ.สต.บ้านอี่หล่ำ", tam: "ต.อี่หล่ำ", amp: "อ.อุทุมพรพิสัย", sml_size: "M", zone: "โซน5" },
  { sml_seq: 97, hname: "รพ.สต.บ้านก้านเหลือง ต.ก้านเหลือง อ.อุทุมพรพิสัย", short_name: "รพ.สต.บ้านก้านเหลือง", tam: "ต.ก้านเหลือง", amp: "อ.อุทุมพรพิสัย", sml_size: "M", zone: "โซน5" },
  { sml_seq: 98, hname: "รพ.สต.บ้านทุ่งไชย ต.ทุ่งไชย อ.อุทุมพรพิสัย", short_name: "รพ.สต.บ้านทุ่งไชย", tam: "ต.ทุ่งไชย", amp: "อ.อุทุมพรพิสัย", sml_size: "M", zone: "โซน5" },
  { sml_seq: 99, hname: "รพ.สต.บ้านยาง ต.สำโรง อ.อุทุมพรพิสัย", short_name: "รพ.สต.บ้านยาง", tam: "ต.สำโรง", amp: "อ.อุทุมพรพิสัย", sml_size: "M", zone: "โซน5" },
  { sml_seq: 100, hname: "รพ.สต.บ้านโนนแตน ต.แขม อ.อุทุมพรพิสัย", short_name: "รพ.สต.บ้านโนนแตน", tam: "ต.แขม", amp: "อ.อุทุมพรพิสัย", sml_size: "M", zone: "โซน5" },
  { sml_seq: 101, hname: "รพ.สต.บ้านหนองไฮ ต.หนองไฮ อ.อุทุมพรพิสัย", short_name: "รพ.สต.บ้านหนองไฮ", tam: "ต.หนองไฮ", amp: "อ.อุทุมพรพิสัย", sml_size: "M", zone: "โซน5" },
  { sml_seq: 102, hname: "รพ.สต.บ้านขะยูง ต.ขะยูง อ.อุทุมพรพิสัย", short_name: "รพ.สต.บ้านขะยูง", tam: "ต.ขะยูง", amp: "อ.อุทุมพรพิสัย", sml_size: "M", zone: "โซน5" },
  { sml_seq: 103, hname: "รพ.สต.บ้านตาเกษ ต.ตาเกษ อ.อุทุมพรพิสัย", short_name: "รพ.สต.บ้านตาเกษ", tam: "ต.ตาเกษ", amp: "อ.อุทุมพรพิสัย", sml_size: "M", zone: "โซน5" },
  { sml_seq: 104, hname: "รพ.สต.หัวช้าง ต.หัวช้าง อ.อุทุมพรพิสัย", short_name: "รพ.สต.หัวช้าง", tam: "ต.หัวช้าง", amp: "อ.อุทุมพรพิสัย", sml_size: "M", zone: "โซน5" },
  { sml_seq: 105, hname: "รพ.สต.บ้านปะอาว ต.ปะอาว อ.อุทุมพรพิสัย", short_name: "รพ.สต.บ้านปะอาว", tam: "ต.ปะอาว", amp: "อ.อุทุมพรพิสัย", sml_size: "M", zone: "โซน5" },
  { sml_seq: 106, hname: "รพ.สต.บ้านพงพรต ต.หนองห้าง อ.อุทุมพรพิสัย", short_name: "รพ.สต.บ้านพงพรต", tam: "ต.หนองห้าง", amp: "อ.อุทุมพรพิสัย", sml_size: "M", zone: "โซน5" },
  { sml_seq: 107, hname: "รพ.สต.โคกหล่าม ต.โคกหล่าม อ.อุทุมพรพิสัย", short_name: "รพ.สต.โคกหล่าม", tam: "ต.โคกหล่าม", amp: "อ.อุทุมพรพิสัย", sml_size: "M", zone: "โซน5" },
  { sml_seq: 108, hname: "รพ.สต.บ้านหนองแวง ต.โพนเขวา อ.เมืองศรีสะเกษ", short_name: "รพ.สต.บ้านหนองแวง", tam: "ต.โพนเขวา", amp: "อ.เมืองศรีสะเกษ", sml_size: "L", zone: "โซน1" },
  { sml_seq: 109, hname: "รพ.สต.บ้านผักแพว ต.ผักแพว อ.กันทรารมย์", short_name: "รพ.สต.บ้านผักแพว", tam: "ต.ผักแพว", amp: "อ.กันทรารมย์", sml_size: "L", zone: "โซน2" },
  { sml_seq: 110, hname: "รพ.สต.บ้านตาแท่น ต.บึงมะลู อ.กันทรลักษ์", short_name: "รพ.สต.บ้านตาแท่น", tam: "ต.บึงมะลู", amp: "อ.กันทรลักษ์", sml_size: "L", zone: "โซน3" },
  { sml_seq: 111, hname: "รพ.สต.บ้านกันจาน ต.ดองกำเม็ด อ.ขุขันธ์", short_name: "รพ.สต.บ้านกันจาน", tam: "ต.ดองกำเม็ด", amp: "อ.ขุขันธ์", sml_size: "L", zone: "โซน4" },
  { sml_seq: 112, hname: "รพ.สต.บ้านโพธิ์กระสังข์ ต.โพธิ์กระสังข์ อ.ขุนหาญ", short_name: "รพ.สต.บ้านโพธิ์กระสังข์", tam: "ต.โพธิ์กระสังข์", amp: "อ.ขุนหาญ", sml_size: "L", zone: "โซน4" },
  { sml_seq: 113, hname: "รพ.สต.บ้านหนองหัวหมู ต.สระกำแพงใหญ่ อ.อุทุมพรพิสัย", short_name: "รพ.สต.บ้านหนองหัวหมู", tam: "ต.สระกำแพงใหญ่", amp: "อ.อุทุมพรพิสัย", sml_size: "L", zone: "โซน5" },
  { sml_seq: 114, hname: "รพ.สต.บ้านตองปิด ต.ตองปิด อ.น้ำเกลี้ยง", short_name: "รพ.สต.บ้านตองปิด", tam: "ต.ตองปิด", amp: "อ.น้ำเกลี้ยง", sml_size: "L", zone: "โซน2" },
  { sml_seq: 115, hname: "รพ.สต.บ้านเขิน ต.เขิน อ.น้ำเกลี้ยง", short_name: "รพ.สต.บ้านเขิน", tam: "ต.เขิน", amp: "อ.น้ำเกลี้ยง", sml_size: "L", zone: "โซน2" },
  { sml_seq: 116, hname: "รพ.สต.บ้านโนนงาม ต.รุ่งระวี อ.น้ำเกลี้ยง", short_name: "รพ.สต.บ้านโนนงาม", tam: "ต.รุ่งระวี", amp: "อ.น้ำเกลี้ยง", sml_size: "L", zone: "โซน2" },
  { sml_seq: 117, hname: "รพ.สต.บ้านท่าคล้อ ต.ท่าคล้อ อ.เบญจลักษ์", short_name: "รพ.สต.บ้านท่าคล้อ", tam: "ต.ท่าคล้อ", amp: "อ.เบญจลักษ์", sml_size: "L", zone: "โซน3" },
  { sml_seq: 118, hname: "รพ.สต.บ้านเหล่าเสน ต.บก อ.โนนคูณ", short_name: "รพ.สต.บ้านเหล่าเสน", tam: "ต.บก", amp: "อ.โนนคูณ", sml_size: "M", zone: "โซน2" },
  { sml_seq: 119, hname: "รพ.สต.บ้านหัวเหล่า ต.บก อ.โนนคูณ", short_name: "รพ.สต.บ้านหัวเหล่า", tam: "ต.บก", amp: "อ.โนนคูณ", sml_size: "M", zone: "โซน2" },
  { sml_seq: 120, hname: "รพ.สต.บ้านหนองกุง ต.หนองกุง อ.โนนคูณ", short_name: "รพ.สต.บ้านหนองกุง", tam: "ต.หนองกุง", amp: "อ.โนนคูณ", sml_size: "M", zone: "โซน2" },
  { sml_seq: 121, hname: "รพ.สต.บ้านโคกสะอาด ต.หนองกุง อ.โนนคูณ", short_name: "รพ.สต.บ้านโคกสะอาด", tam: "ต.หนองกุง", amp: "อ.โนนคูณ", sml_size: "M", zone: "โซน2" },
  { sml_seq: 122, hname: "รพ.สต.บ้านเมืองจันทร์ ต.เมืองจันทร์ อ.เมืองจันทร์", short_name: "รพ.สต.บ้านเมืองจันทร์", tam: "ต.เมืองจันทร์", amp: "อ.เมืองจันทร์", sml_size: "M", zone: "โซน6" },
  { sml_seq: 123, hname: "รพ.สต.บ้านกระแชง ต.กระแชง อ.กันทรลักษ์", short_name: "รพ.สต.บ้านกระแชง", tam: "ต.กระแชง", amp: "อ.กันทรลักษ์", sml_size: "L", zone: "โซน3" },
  { sml_seq: 124, hname: "รพ.สต.บ้านแก ต.หนองหญ้าลาด อ.กันทรลักษ์", short_name: "รพ.สต.บ้านแก", tam: "ต.หนองหญ้าลาด", amp: "อ.กันทรลักษ์", sml_size: "M", zone: "โซน3" },
  { sml_seq: 125, hname: "รพ.สต.บ้านซำขี้เหล็ก ต.พราน อ.ขุนหาญ", short_name: "รพ.สต.บ้านซำขี้เหล็ก", tam: "ต.พราน", amp: "อ.ขุนหาญ", sml_size: "S", zone: "โซน4" },
  { sml_seq: 126, hname: "รพ.สต.บ้านโคน ต.ศรีแก้ว อ.ศรีรัตนะ", short_name: "รพ.สต.บ้านโคน", tam: "ต.ศรีแก้ว", amp: "อ.ศรีรัตนะ", sml_size: "S", zone: "โซน2" },
  { sml_seq: 127, hname: "รพ.สต.บ้านเดื่อ ต.คลีกลิ้ง อ.ศิลาลาด", short_name: "รพ.สต.บ้านเดื่อ", tam: "ต.คลีกลิ้ง", amp: "อ.ศิลาลาด", sml_size: "S", zone: "โซน6" },
  { sml_seq: 128, hname: "รพ.สต.บ้านนากันตม ต.สังเม็ก อ.กันทรลักษ์", short_name: "รพ.สต.บ้านนากันตม", tam: "ต.สังเม็ก", amp: "อ.กันทรลักษ์", sml_size: "M", zone: "โซน3" },
  { sml_seq: 129, hname: "รพ.สต.บ้านจาน ต.จานใหญ่ อ.กันทรลักษ์", short_name: "รพ.สต.บ้านจาน", tam: "ต.จานใหญ่", amp: "อ.กันทรลักษ์", sml_size: "M", zone: "โซน3" },
  { sml_seq: 130, hname: "รพ.สต.บ้านกันจด ต.กระหวัน อ.ขุนหาญ", short_name: "รพ.สต.บ้านกันจด", tam: "ต.กระหวัน", amp: "อ.ขุนหาญ", sml_size: "M", zone: "โซน4" },
  { sml_seq: 131, hname: "รพ.สต.บ้านกราม ต.ไพร อ.ขุนหาญ", short_name: "รพ.สต.บ้านกราม", tam: "ต.ไพร", amp: "อ.ขุนหาญ", sml_size: "M", zone: "โซน4" },
  { sml_seq: 132, hname: "รพ.สต.บ้านจะกอง ต.สะพุง อ.ศรีรัตนะ", short_name: "รพ.สต.บ้านจะกอง", tam: "ต.สะพุง", amp: "อ.ศรีรัตนะ", sml_size: "M", zone: "โซน2" },
  { sml_seq: 133, hname: "รพ.สต.บ้านพรานเหนือ ต.พราน อ.ขุนหาญ", short_name: "รพ.สต.บ้านพรานเหนือ", tam: "ต.พราน", amp: "อ.ขุนหาญ", sml_size: "L", zone: "โซน4" }
];

// 2. Master Data: รายการตำแหน่งปัจจุบันที่อนุญาต (เฉพาะ 15 ตำแหน่งนี้เท่านั้น)
const DATA70_CURRENT_POSITIONS = [
  "เจ้าพนักงานการเงินและบัญชี",
  "เจ้าพนักงานทันตสาธารณสุข",
  "เจ้าพนักงานธุรการ",
  "เจ้าพนักงานเภสัชกรรม",
  "เจ้าพนักงานสาธารณสุข",
  "นักกายภาพบำบัด",
  "นักวิชาการสาธารณสุข",
  "นักสาธารณสุข",
  "พยาบาลวิชาชีพ",
  "แพทย์แผนไทย",
  "เภสัชกร",
  "แพทย์",
  "ทันตแพทย์",
  "พยาบาลเทคนิค",
  "ลูกจ้างประจำ"
];

// รายการตำแหน่งทั้งหมด (รวมตำแหน่งในอดีตสำหรับประวัติการบรรจุครั้งแรก / เปลี่ยนตำแหน่ง 1-14)
const DATA70_POSITIONS = [
  "เจ้าพนักงานสาธารณสุขชุมชน",
  "เจ้าหน้าที่บริหารงานสาธารณสุข",
  "เจ้าพนักงานการเงินและบัญชี",
  "เจ้าพนักงานทันตสาธารณสุข",
  "เจ้าพนักงานธุรการ",
  "เจ้าพนักงานเภสัชกรรม",
  "เจ้าพนักงานสาธารณสุข",
  "นักกายภาพบำบัด",
  "นักวิชาการสาธารณสุข",
  "นักสาธารณสุข",
  "พยาบาลวิชาชีพ",
  "พยาบาลเทคนิค",
  "แพทย์แผนไทย",
  "เภสัชกร",
  "แพทย์",
  "ทันตแพทย์",
  "ผู้อำนวยการโรงพยาบาลส่งเสริมสุขภาพตำบล",
  "ลูกจ้างประจำ",
  "ยังไม่ได้ปรับเปลี่ยนตำแหน่ง"
];

// 3. Master Data: รายการระดับปัจจุบันที่อนุญาต (เฉพาะ 7 ระดับนี้เท่านั้น)
const DATA70_CURRENT_LEVELS = [
  "ปฏิบัติการ",
  "ปฏิบัติงาน",
  "ชำนาญการ",
  "ชำนาญงาน",
  "ชำนาญการพิเศษ",
  "อาวุโส",
  "เชี่ยวชาญ"
];

// รายการระดับทั้งหมด (รวมระดับในอดีตสำหรับประวัติการบรรจุครั้งแรก / เปลี่ยนระดับ 1-14)
const DATA70_LEVELS = [
  "ปฎิบัติงาน",
  "ชำนาญงาน",
  "อาวุโส",
  "ปฎิบัติการ",
  "ชำนาญการ",
  "ชำนาญการพิเศษ",
  "เชี่ยวชาญ",
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "ไม่มี",
  "ยังไม่ได้เลื่อนระดับ",
  "ยังไม่ได้ปรับระดับ"
];

// 4. Master Data: รายการวุฒิการศึกษา และ ชื่อวุฒิการศึกษา
const DATA70_EDU_DEGREES = [
  "ประกาศนียบัตร(อนุปริญญา)",
  "ปริญญาตรี",
  "ปริญญาโท",
  "ปริญญาเอก"
];

const DATA70_EDU_MAJORS = [
  "ทันตแพทยศาสตร",
  "ทันตแพทยศาสตรบัณฑิต (ท.บ.)",
  "เทคโนโลยี (เทคโนโลยีสารสนเทศธุรกิจ)",
  "เทคโนโลยีบัณฑิต (เทคโนโลยีสารสนเทศธุรกิจ) (ทล.บ.)",
  "การเงินการบัญชี",
  "บัญชี",
  "บัญชีบัณฑิต (บช.บ.)",
  "บริหารธุรกิจบัณฑิต (บธ.บ.)",
  "ประกาศนียบัตรพนักงานอนามัย",
  "ประกาศนียบัตรวิชาพยาบาลศาสตร์และผดุงครรภ์ชั้นสูง (ป.พ.ส.)",
  "ประกาศนียบัตรวิชาพยาบาลศาสตร์ (ป.พย.)",
  "ประกาศนียบัตรทันตาภิบาล",
  "ประกาศนียบัตรครูเทคนิคขั้นสูง (ปท.ส.)",
  "พยาบาลศาสตร",
  "พยาบาลศาสตรบัณฑิต (พย.บ.)",
  "แพทยศาสตร",
  "แพทยศาสตรบัณฑิต (พ.บ.)",
  "แพทย์แผนไทยประยุกต์บัณฑิต",
  "การแพทย์แผนไทยบัณฑิต",
  "เภสัชศาสตร",
  "เภสัชศาสตรบัณฑิต (ภ.บ.)",
  "รัฐประศาสนศาสตร",
  "รัฐประศาสนศาสตรบัณฑิต (รป.บ.)",
  "รัฐศาสตร",
  "รัฐศาสตรบัณฑิต (ร.บ.)",
  "วิทยาศาสตร",
  "วิทยาศาสตรบัณฑิต (วท.บ.)",
  "วิทยาศาสตร (พยาบาลสาธารณสุข)",
  "วิทยาศาสตรบัณฑิต (พยาบาลสาธารณสุข)",
  "วิทยาศาสตร (พยาบาลและผดุงครรภ์)",
  "วิทยาศาสตรบัณฑิต (พยาบาลและผดุงครรภ์)",
  "วิทยาศาสตร (การสาธารณสุข)",
  "สัตวแพทยศาสตร",
  "สัตวแพทยศาสตรบัณฑิต (สพ.บ.)",
  "สาธารณสุขศาสตร",
  "สาธารณสุขศาสตรบัณฑิต (ส.บ.)",
  "สาธารณสุขศาสตรมหาบัณฑิต",
  "การศึกษาบัณฑิต (กศ.บ.)",
  "ครุศาสตรบัณฑิต (ค.บ.)",
  "ครุศาสตรบัณฑิต (พยาบาลศึกษา)",
  "นิติศาสตรบัณฑิต (น.บ.)",
  "ศิลปศาสตรบัณฑิต (ศศ.บ.)",
  "ศิลปศาสตรบัณฑิต (พยาบาล)",
  "ศิลปศาสตรบัณฑิต (รัฐศาสตร์)",
  "ศึกษาศาสตรบัณฑิต (ศษ.บ.)",
  "เศรษฐศาสตรบัณฑิต (ศ.บ.)",
  "สังคมสงเคราะห์ศาสตรบัณฑิต (สส.บ.)",
  "ปริญญาตรี",
  "ปริญญาโท",
  "ปริญญาเอก",
  "วุฒิอื่น นอกเหนือจากนี้"
];

// 5. Master Data: รายชื่อสหกรณ์ออมทรัพย์
const DATA70_COOPS = [
  "สหกรณ์ สสจ.ศรีสะเกษ",
  "สหกรณ์ อบจ.ศรีสะเกษ",
  "สหกรณ์ รพช/อบจ.ศรีสะเกษ",
  "สหกรณ์ รพ.ศรีสะเกษ",
  "สหกรณ์ รพ.สรรพสิทธิ์",
  "สหกรณ์ สสจ.กาฬสินธ์",
  "สหกรณ์ สสจ.ขอนแก่น",
  "สหกรณ์ สสจ.ชลบุรี",
  "สหกรณ์ สสจ.ตราด",
  "สหกรณ์ สสจ.มหาสารคาม",
  "สหกรณ์ สสจ.มุกดาหาร",
  "สหกรณ์ สสจ.ยโสธร",
  "สหกรณ์ สสจ.ร้อยเอ็ด",
  "สหกรณ์ สสจ.สกลนคร",
  "สหกรณ์ สสจ.สุรินทร์",
  "สหกรณ์ สสจ.อำนาจเจริญ",
  "สหกรณ์ สสจ.อุบลฯ",
  "สหกรณ์อื่นนอกเหนือจากนี้",
  "ไม่ได้เป็นสมาชิกสหกรณ์"
];

// 5.1 Master Data: รายการกลุ่มงาน (4 กลุ่มงานตามโครงสร้างไฟล์ข้อมูลเงินเดือน70 ล่าสุด)
const DATA70_WORK_GROUPS = [
  "ผอ.รพ.สต.",
  "กลุ่มบริหารสาธารณสุข",
  "กลุ่มส่งเสริมป้องกันควบคุมโรค",
  "กลุ่มเวชปฏิบัติ"
];

// 5.2 Master Data: เกณฑ์คำนวณค่าเล่าเรียนบุตร คนที่ 1-3 (3 ประเภทสถานศึกษา x 7 ระดับชั้น = 21 เงื่อนไข)
const DATA70_CHILD_SCHOOL_TYPES = [
  "รัฐบาล",
  "เอกชนที่รับเงินอุดหนุน",
  "เอกชนที่ไม่รับเงินอุดหนุน"
];

const DATA70_CHILD_GRADES = [
  "อนุบาล",
  "ประถมศึกษา",
  "มัธยมต้น",
  "มัธยมปลาย",
  "ปวช./อาชีวะ",
  "ปวส./อนุปริญญา",
  "ป.ตรี"
];

const DATA70_CHILD_TUITION_RATES = {
  "รัฐบาล": {
    "อนุบาล": 5800,
    "ประถมศึกษา": 4000,
    "มัธยมต้น": 4800,
    "มัธยมปลาย": 4800,
    "ปวช./อาชีวะ": 4800,
    "ปวส./อนุปริญญา": 13700,
    "ป.ตรี": 25000
  },
  "เอกชนที่รับเงินอุดหนุน": {
    "อนุบาล": 4800,
    "ประถมศึกษา": 4200,
    "มัธยมต้น": 3300,
    "มัธยมปลาย": 3200,
    "ปวช./อาชีวะ": 7200,
    "ปวส./อนุปริญญา": 25000,
    "ป.ตรี": 25000
  },
  "เอกชนที่ไม่รับเงินอุดหนุน": {
    "อนุบาล": 13600,
    "ประถมศึกษา": 13200,
    "มัธยมต้น": 15800,
    "มัธยมปลาย": 16200,
    "ปวช./อาชีวะ": 24400,
    "ปวส./อนุปริญญา": 25000,
    "ป.ตรี": 25000
  }
};

function getChildTuitionRate(schoolType, grade) {
  const st = String(schoolType || '').trim();
  const gr = String(grade || '').trim();
  if (!st || !gr) return 0;
  const typeMap = DATA70_CHILD_TUITION_RATES[st];
  if (!typeMap) return 0;
  return Object.prototype.hasOwnProperty.call(typeMap, gr) ? typeMap[gr] : 0;
}

// 6. โครงสร้างคอลัมน์มาตรฐานชีต data70 สำหรับ Import / Export Excel & CSV (83 คอลัมน์ รวมกลุ่มงานและค่าเล่าเรียนบุตร 1-3)
const DATA70_EXPORT_COLUMNS = [
  { key: "seq_no", header: "ลำดับ" },
  { key: "sml_seq", header: "ลำดับsml" },
  { key: "hname", header: "ชื่อรพ.สต." },
  { key: "sml_size", header: "SML" },
  { key: "cid", header: "13หลัก", isText: true },
  { key: "bank_account", header: "เลขบัญชี", isText: true },
  { key: "fullname", header: "ชื่อ-สกุล" },
  { key: "birth_date", header: "วันเดือนปีเกิด", isDate: true },
  { key: "transfer_date", header: "วันที่ย้ายมาสังกัดหรือบรรจุที่ อบจ.ศรีสะเกษ", isDate: true },
  { key: "current_position", header: "ตำแหน่งปัจจุบัน" },
  { key: "current_level", header: "ระดับปัจจุบัน" },
  { key: "work_group", header: "กลุ่มงาน" },
  { key: "position_no", header: "เลขตำแหน่งปัจจุบัน" },
  { key: "edu_degree", header: "วุฒิการศึกษาปัจจุบัน" },
  { key: "edu_major", header: "ชื่อวุฒิการศึกษาปัจจุบัน" },
  { key: "salary", header: "เงินเดือนปัจจุบัน", isNum: true },
  { key: "allowance", header: "ค่าตอบแทน(ถ้าไม่มีให้เติม 0)", isNum: true },
  { key: "position_allowance", header: "เงินประจำตำแหน่ง(ถ้าไม่มีให้เติม 0)", isNum: true },
  { key: "pts_allowance", header: "พตส.(ถ้าไม่มีให้เติม 0)", isNum: true },
  { key: "psr_allowance", header: "พสร.(ถ้าไม่มีให้เติม 0)", isNum: true },
  { key: "house_rent", header: "ค่าเช่าบ้าน(ถ้าไม่มีให้เติม 0)", isNum: true },
  { key: "child_tuition", header: "ค่าเล่าเรียนบุตร(ถ้าไม่มีให้เติม 0)", isNum: true },
  { key: "gpf_member", header: "เป็นสมาชิก กบข.หรือไม่" },
  { key: "gpf_amount", header: "กบข(ถ้าไม่มีให้เติม 0)", isNum: true },
  { key: "ch11_allowance", header: "ฉ.11", isNum: true },
  { key: "total_income", header: "รวมรายรับ", isNum: true },
  { key: "coop_member", header: "เป็นสมาชิกสหกรณ์ออมทรัพย์" },
  { key: "first_appoint_date", header: "วันเดือนปีที่บรรจุรับราชการครั้งแรก", isDate: true },
  { key: "first_position", header: "ตำแหน่งที่บรรจุรับราชการครั้งแรก" },
  { key: "first_level", header: "ระดับที่บรรจุรับราชการครั้งแรก" }
];

for (let i = 1; i <= 14; i++) {
  DATA70_EXPORT_COLUMNS.push(
    { key: `change_date_${i}`, header: `วันเดือนปีที่เปลี่ยนตำแหน่งและระดับครั้งที่${i} (หากยังไม่เคยปรับให้ว่างไว้)`, isDate: true },
    { key: `change_pos_${i}`, header: `ตำแหน่งที่เปลี่ยนครั้งที่${i}` },
    { key: `change_level_${i}`, header: `ระดับที่เปลี่ยนครั้งที่${i}` }
  );
}
DATA70_EXPORT_COLUMNS.push(
  { key: "phone", header: "หมายเลขโทรศัพท์", isText: true },
  { key: "email", header: "อีเมล" },
  { key: "child1_school_type", header: "ประเภทสถานศึกษา 1" },
  { key: "child1_grade", header: "ระดับชั้น 1" },
  { key: "child1_tuition", header: "จำนวนเงิน 1", isNum: true },
  { key: "child2_school_type", header: "ประเภทสถานศึกษา 2" },
  { key: "child2_grade", header: "ระดับชั้น 2" },
  { key: "child2_tuition", header: "จำนวนเงิน 2", isNum: true },
  { key: "child3_school_type", header: "ประเภทสถานศึกษา 3" },
  { key: "child3_grade", header: "ระดับชั้น 3" },
  { key: "child3_tuition", header: "จำนวนเงิน 3", isNum: true }
);

let data70Initialized = false;
let data70VisibleChangeSteps = 7;
let adminData70List = [];
let parsedImportData70Rows = [];
let d70DupCheckTimer = null;
let d70OriginalCid = '';
let d70IsNewRecord = false;
let d70CurrentDuplicateState = {
  duplicate_cid: null,
  duplicate_name: null,
  duplicate_pos_no: null
};

function normalizeFullnameSpaces(str) {
  return String(str || '').trim().replace(/\s+/g, ' ');
}

// ============================================================================
// ฟังก์ชันกลางแปลงและตรวจสอบรูปแบบวันที่ให้เป็นมาตรฐาน ปี พ.ศ. แบบ YYYY-MM-DD
// รองรับ: 2565-10-02, 2022-10-02, 10/2/22 (M/D/YY ค.ศ.), 02/10/2565 (DD/MM/YYYY พ.ศ.),
//        25651002 (8 หลัก), 2 ต.ค. 2565, Excel serial date
// ============================================================================
const DATA70_THAI_MONTH_MAP = {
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

  // ตัดส่วนเวลาออกหากติดมา เช่น 2022-10-02T00:00:00Z หรือ 2022-10-02 00:00:00
  const s = raw.replace(/[T\s]\d{1,2}:\d{2}(:\d{2})?(\.\d+)?Z?$/i, '').trim();
  const pad2 = (n) => String(n).padStart(2, '0');
  const toBeYear = (y) => {
    if (y >= 2400 && y <= 2700) return y;
    if (y >= 1900 && y <= 2150) return y + 543;
    if (y >= 0 && y <= 99) return (y <= 39 ? 2000 + y : 1900 + y) + 543;
    return y;
  };

  // 1. YYYY-MM-DD / YYYY/MM/DD / YYYY.MM.DD (ทั้ง พ.ศ. และ ค.ศ. 4 หลัก)
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    const y = toBeYear(parseInt(m[1], 10));
    const mo = parseInt(m[2], 10);
    const d = parseInt(m[3], 10);
    if (isValidBeCalendarDate(y, mo, d)) return `${y}-${pad2(mo)}-${pad2(d)}`;
    return raw;
  }

  // 2. ตัวเลขติดกัน 8 หลัก เช่น 25651002 (YYYYMMDD พ.ศ./ค.ศ.) หรือ 02102565 (DDMMYYYY)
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

  // 3. DD/MM/YYYY หรือ D/M/YYYY (ปี 4 หลักอยู่ท้าย เช่น 02/10/2565 หรือ 02/10/2022)
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) {
    const p1 = parseInt(m[1], 10);
    const p2 = parseInt(m[2], 10);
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

  // 4. M/D/YY ค.ศ. (รูปแบบ Excel เช่น 10/2/22 -> 2565-10-02) หรือ D/M/YY หากตัวแรก > 12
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

  // 5. วันที่ข้อความภาษาไทย เช่น 2 ต.ค. 2565 หรือ 11 มีนาคม 2518
  m = s.match(/^(\d{1,2})\s+([^\d\s]+)\s+(\d{2,4})$/);
  if (m) {
    const d = parseInt(m[1], 10);
    const mo = DATA70_THAI_MONTH_MAP[m[2].trim()];
    const y = toBeYear(parseInt(m[3], 10));
    if (mo && isValidBeCalendarDate(y, mo, d)) return `${y}-${pad2(mo)}-${pad2(d)}`;
  }

  // 6. Excel Serial Date Number (เช่น 44836 -> 2022-10-02 -> 2565-10-02)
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

function validateThaiDateISO(val, allowEmpty) {
  const s = String(val ?? '').trim();
  if (!s) {
    if (allowEmpty) return { valid: true, message: '' };
    return {
      valid: false,
      message: '⚠️ กรุณากรอกวันที่เป็นปี พ.ศ. รูปแบบ YYYY-MM-DD (เช่น 2565-10-02)'
    };
  }
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) {
    return {
      valid: false,
      message: '⚠️ รูปแบบวันที่ไม่ถูกต้อง ต้องเป็นปี พ.ศ. 4 หลัก แบบ YYYY-MM-DD (เช่น 2565-10-02)'
    };
  }
  const y = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10);
  const d = parseInt(m[3], 10);
  if (y < 2400 || y > 2700) {
    return {
      valid: false,
      message: '⚠️ กรุณาระบุปี พ.ศ. 4 หลักให้ถูกต้อง (เช่น 2518–2599)'
    };
  }
  if (mo < 1 || mo > 12) {
    return {
      valid: false,
      message: '⚠️ เดือนไม่ถูกต้อง ต้องอยู่ระหว่าง 01–12 (รูปแบบ YYYY-MM-DD)'
    };
  }
  if (!isValidBeCalendarDate(y, mo, d)) {
    return {
      valid: false,
      message: '⚠️ วันที่ไม่ถูกต้องตามปฏิทิน (วันต้องอยู่ระหว่าง 01–31 ตามจำนวนวันในเดือนนั้น)'
    };
  }
  return { valid: true, message: '' };
}

function setD70DateErrorUI(inputEl, errMsg) {
  if (!inputEl) return;
  const errEl = document.getElementById(`${inputEl.id}_err`);
  if (errMsg) {
    inputEl.style.borderColor = '#dc2626';
    inputEl.style.background = '#fef2f2';
    if (errEl) {
      errEl.textContent = errMsg;
      errEl.style.display = 'block';
    }
  } else {
    inputEl.style.borderColor = '#94a3b8';
    inputEl.style.background = '#ffffff';
    if (errEl) {
      errEl.textContent = '';
      errEl.style.display = 'none';
    }
  }
}

function onD70DateInputBlur(inputEl, allowEmpty) {
  if (!inputEl) return true;
  const formatted = formatThaiDateISO(inputEl.value);
  if (inputEl.value !== formatted) {
    inputEl.value = formatted;
  }
  const check = validateThaiDateISO(inputEl.value, Boolean(allowEmpty));
  setD70DateErrorUI(inputEl, check.valid ? '' : check.message);
  return check.valid;
}

function onD70DateInputLive(inputEl, allowEmpty) {
  if (!inputEl) return;
  const raw = String(inputEl.value || '').trim();
  // หากพิมพ์ครบ 8 หลักติดกัน เช่น 25651002 ให้จัดรูปแบบเป็น 2565-10-02 ทันที
  if (/^\d{8}$/.test(raw)) {
    const formatted = formatThaiDateISO(raw);
    if (formatted !== raw) {
      inputEl.value = formatted;
    }
  }
  const check = validateThaiDateISO(inputEl.value, Boolean(allowEmpty));
  if (check.valid || !raw) {
    setD70DateErrorUI(inputEl, '');
  }
}

function getAllD70DateFieldSpecs() {
  const specs = [
    { id: 'd70_transfer_date', label: 'วันที่ย้ายมาสังกัด/บรรจุที่ อบจ.ศรีสะเกษ', tab: 1, allowEmpty: false },
    { id: 'd70_birth_date', label: 'วันเดือนปีเกิด', tab: 1, allowEmpty: false },
    { id: 'd70_first_appoint_date', label: 'วันเดือนปีที่บรรจุรับราชการครั้งแรก', tab: 3, allowEmpty: false }
  ];
  for (let i = 1; i <= 14; i++) {
    specs.push({
      id: `d70_change_date_${i}`,
      label: `วันเดือนปีที่เปลี่ยนตำแหน่งและระดับครั้งที่ ${i}`,
      tab: 4,
      stepIdx: i,
      allowEmpty: true
    });
  }
  return specs;
}

function clearAllD70DateErrors() {
  for (const sp of getAllD70DateFieldSpecs()) {
    const el = document.getElementById(sp.id);
    if (el) setD70DateErrorUI(el, '');
  }
}

function validateAllD70DatesBeforeSave() {
  let firstInvalid = null;
  for (const sp of getAllD70DateFieldSpecs()) {
    const el = document.getElementById(sp.id);
    if (!el) continue;
    const formatted = formatThaiDateISO(el.value);
    if (el.value !== formatted) el.value = formatted;
    // สำหรับบันทึกจริง: ตรวจความถูกต้องทุกรายการที่ไม่ว่าง (ช่องประวัติที่ยังไม่ปรับเปลี่ยนเว้นว่างได้)
    const val = el.value.trim();
    if (!val && sp.allowEmpty) {
      setD70DateErrorUI(el, '');
      continue;
    }
    if (!val && !sp.allowEmpty) {
      // แจ้งเตือนสีแดงใต้ช่องหากเว้นว่างไว้ในช่องวันที่หลัก แต่ไม่บล็อกกรณีข้อมูลเก่าที่ยังไม่มีวันเกิด/วันบรรจุ
      setD70DateErrorUI(el, '');
      continue;
    }
    const check = validateThaiDateISO(val, sp.allowEmpty);
    setD70DateErrorUI(el, check.valid ? '' : check.message);
    if (!check.valid && !firstInvalid) {
      firstInvalid = { ...sp, el, message: check.message };
    }
  }
  if (firstInvalid) {
    switchData70Tab(firstInvalid.tab);
    if (firstInvalid.stepIdx && firstInvalid.stepIdx > data70VisibleChangeSteps) {
      updateD70VisibleSteps(firstInvalid.stepIdx);
    }
    try { firstInvalid.el.focus(); } catch (e) {}
    return { ok: false, firstInvalid };
  }
  return { ok: true, firstInvalid: null };
}

function standardizeData70RowDates(row) {
  if (!row || typeof row !== 'object') return row;
  const out = { ...row };
  if ('birth_date' in out) out.birth_date = formatThaiDateISO(out.birth_date);
  if ('transfer_date' in out) out.transfer_date = formatThaiDateISO(out.transfer_date);
  if ('first_appoint_date' in out) out.first_appoint_date = formatThaiDateISO(out.first_appoint_date);
  for (let i = 1; i <= 14; i++) {
    const k = `change_date_${i}`;
    if (k in out) out[k] = formatThaiDateISO(out[k]);
  }
  return out;
}

// แยกตำแหน่งและระดับจากข้อความรวมใน tbmain.nposit เช่น "นักสาธารณสุขชำนาญการ" หรือ "พยาบาลวิชาชีพปฏิบัติการ" -> { pos: "พยาบาลวิชาชีพ", lvl: "ปฎิบัติการ" }
function splitPositionAndLevel(rawPosit) {
  const s = String(rawPosit || '').trim();
  if (!s) return { pos: '', lvl: '' };
  const sNorm = s.replace(/ฏิ/g, 'ฎิ');
  const sortedLevels = [...DATA70_LEVELS].sort((a, b) => b.length - a.length);
  for (const lvl of sortedLevels) {
    if (lvl === 'ไม่มี' || lvl === 'ยังไม่ได้เลื่อนระดับ' || lvl === 'ยังไม่ได้ปรับระดับ') continue;
    const lvlNorm = lvl.replace(/ฏิ/g, 'ฎิ');
    if (lvlNorm.length >= 2 && sNorm.endsWith(lvlNorm)) {
      const pos = s.slice(0, s.length - lvlNorm.length).trim();
      return { pos: pos || s, lvl };
    }
  }
  return { pos: s, lvl: '' };
}

// จับคู่ รพ.สต. จากข้อมูล person (hosp1, tam1, amp1) กับ Master 133 แห่ง
function findMatchingHospital(rawHosp, rawTam, rawAmp) {
  const h = String(rawHosp || '').replace(/\s+/g, ' ').trim();
  const t = String(rawTam || '').replace(/^(ต\.|ตำบล)/, '').trim();
  const a = String(rawAmp || '').replace(/^(อ\.|อำเภอ)/, '').trim();
  if (!h) return null;

  // 1. Exact or full hname match
  const exact = DATA70_HOSPITALS.find(item => item.hname.replace(/\s+/g, ' ') === h);
  if (exact) return exact;

  // 2. Match by short_name + tam/amp
  const byShortAndTam = DATA70_HOSPITALS.find(item => {
    const sh = item.short_name.replace(/^รพ\.สต\./, '').trim();
    return h.includes(sh) && (!t || item.tam.includes(t)) && (!a || item.amp.includes(a));
  });
  if (byShortAndTam) return byShortAndTam;

  // 3. Match by short_name
  return DATA70_HOSPITALS.find(item => {
    const sh = item.short_name.replace(/^รพ\.สต\./, '').trim();
    return sh && h.includes(sh);
  }) || null;
}

function populateSelectOptions(selectEl, items, placeholder) {
  if (!selectEl) return;
  let html = placeholder ? `<option value="">${placeholder}</option>` : '';
  for (const it of items) {
    html += `<option value="${it}">${it}</option>`;
  }
  selectEl.innerHTML = html;
}

function initData70UI() {
  if (data70Initialized) return;
  data70Initialized = true;

  // เติมรายชื่อ รพ.สต. 133 แห่ง
  renderHospitalSelectOptions('');

  // เติมตัวเลือกกรอง รพ.สต. ในหน้า Admin
  const admHospFilter = document.getElementById('admD70FilterHosp');
  if (admHospFilter) {
    let html = '<option value="">-- ทุก รพ.สต. (ทั้งหมด 133 แห่ง) --</option>';
    for (const h of DATA70_HOSPITALS) {
      html += `<option value="${h.hname}">[${h.sml_seq}] ${h.hname} (${h.sml_size})</option>`;
    }
    admHospFilter.innerHTML = html;
  }

  // เติม Dropdown ตำแหน่ง ระดับ กลุ่มงาน วุฒิ สหกรณ์ (ตำแหน่งปัจจุบันจำกัดเฉพาะ 15 ตำแหน่ง และระดับปัจจุบันจำกัดเฉพาะ 7 ระดับที่กำหนดเท่านั้น)
  populateSelectOptions(document.getElementById('d70_current_position'), DATA70_CURRENT_POSITIONS, '-- เลือกตำแหน่งปัจจุบัน --');
  populateSelectOptions(document.getElementById('d70_current_level'), DATA70_CURRENT_LEVELS, '-- เลือกระดับปัจจุบัน --');
  populateSelectOptions(document.getElementById('d70_work_group'), DATA70_WORK_GROUPS, '-- เลือกกลุ่มงาน --');
  populateSelectOptions(document.getElementById('d70_edu_degree'), DATA70_EDU_DEGREES, '-- เลือกวุฒิการศึกษา --');
  populateSelectOptions(document.getElementById('d70_edu_major'), DATA70_EDU_MAJORS, '-- เลือกชื่อวุฒิการศึกษา --');
  populateSelectOptions(document.getElementById('d70_coop_member'), DATA70_COOPS, '-- เลือกสหกรณ์ออมทรัพย์ --');
  populateSelectOptions(document.getElementById('d70_first_position'), DATA70_POSITIONS, '-- เลือกตำแหน่งบรรจุครั้งแรก --');
  populateSelectOptions(document.getElementById('d70_first_level'), DATA70_LEVELS, '-- เลือกระดับบรรจุครั้งแรก --');

  // เติม Dropdown ค่าเล่าเรียนบุตร คนที่ 1 - 3
  for (let c = 1; c <= 3; c++) {
    populateSelectOptions(document.getElementById(`d70_child${c}_school_type`), DATA70_CHILD_SCHOOL_TYPES, '-- ไม่ระบุ/ไม่มี --');
    populateSelectOptions(document.getElementById(`d70_child${c}_grade`), DATA70_CHILD_GRADES, '-- ไม่ระบุ/ไม่มี --');
  }

  // สร้างการ์ดประวัติการเปลี่ยนตำแหน่ง/ระดับ ครั้งที่ 1 - 14 ในแท็บ 4
  const container = document.getElementById('d70HistoryContainer');
  if (container) {
    let cardsHtml = '';
    const posOpts = DATA70_POSITIONS.map(p => `<option value="${p}">${p}</option>`).join('');
    const lvlOpts = DATA70_LEVELS.map(l => `<option value="${l}">${l}</option>`).join('');

    for (let i = 1; i <= 14; i++) {
      cardsHtml += `
        <div id="d70HistCard_${i}" style="border:1px solid #cbd5e1; border-radius:6px; background:#f8fafc; padding:10px; margin-bottom:8px; display:${i <= 7 ? 'block' : 'none'};">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; flex-wrap:wrap; gap:4px;">
            <strong style="color:#1e3a8a; font-size:13px;">📌 ครั้งที่ ${i}: ประวัติการเปลี่ยนตำแหน่งและระดับ</strong>
            <button type="button" onclick="setD70StepUnchanged(${i})" style="background:#e2e8f0; color:#334155; border:1px solid #cbd5e1; padding:2px 8px; border-radius:4px; font-size:11.5px; cursor:pointer; font-weight:bold;">
              🔄 ตั้งเป็น "ยังไม่ได้ปรับเปลี่ยนตำแหน่ง / ระดับ"
            </button>
          </div>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(185px, 1fr)); gap:8px;">
            <div>
              <label for="d70_change_date_${i}" style="font-size:12px; font-weight:bold; color:#334155; display:block; margin-bottom:2px;">วันเดือนปีที่เปลี่ยนตำแหน่งและระดับครั้งที่ ${i} (พ.ศ. YYYY-MM-DD):</label>
              <div style="display:flex; gap:4px; align-items:stretch;">
                <input type="text" id="d70_change_date_${i}" maxlength="20" placeholder="เช่น 2568-01-02" onclick="openThaiBeCalendar('d70_change_date_${i}', 'วันเดือนปีที่เปลี่ยนตำแหน่งและระดับครั้งที่ ${i}', true)" onblur="onD70DateInputBlur(this, true)" oninput="onD70DateInputLive(this, true)" style="flex:1; min-width:0; padding:6px; font-size:13px; border:1px solid #94a3b8; border-radius:4px; box-sizing:border-box;">
                <button type="button" onclick="openThaiBeCalendar('d70_change_date_${i}', 'วันเดือนปีที่เปลี่ยนตำแหน่งและระดับครั้งที่ ${i}', true)" title="เปิดปฏิทิน พ.ศ." style="background:#eff6ff; color:#1d4ed8; border:1px solid #93c5fd; border-radius:4px; padding:0 9px; font-size:14.5px; cursor:pointer; flex-shrink:0;">📅</button>
              </div>
              <div id="d70_change_date_${i}_err" style="display:none; margin-top:3px; color:#dc2626; font-size:11.5px; font-weight:bold; line-height:1.35;"></div>
            </div>
            <div>
              <label style="font-size:12px; font-weight:bold; color:#334155; display:block; margin-bottom:2px;">ตำแหน่งที่เปลี่ยนครั้งที่ ${i}:</label>
              <select id="d70_change_pos_${i}" style="width:100%; padding:6px; font-size:13px; border:1px solid #94a3b8; border-radius:4px; box-sizing:border-box;">
                ${posOpts}
              </select>
            </div>
            <div>
              <label style="font-size:12px; font-weight:bold; color:#334155; display:block; margin-bottom:2px;">ระดับที่เปลี่ยนครั้งที่ ${i}:</label>
              <select id="d70_change_level_${i}" style="width:100%; padding:6px; font-size:13px; border:1px solid #94a3b8; border-radius:4px; box-sizing:border-box;">
                ${lvlOpts}
              </select>
            </div>
          </div>
        </div>
      `;
    }
    container.innerHTML = cardsHtml;
  }
}

function renderHospitalSelectOptions(filterKeyword, selectedHname) {
  const sel = document.getElementById('d70_hname');
  if (!sel) return;
  const curVal = selectedHname !== undefined ? selectedHname : sel.value;
  const kw = String(filterKeyword || '').trim().toLowerCase();

  let html = '<option value="">-- เลือก รพ.สต. (ทั้งหมด 133 แห่ง) --</option>';
  for (const h of DATA70_HOSPITALS) {
    const label = `[ลำดับ ${h.sml_seq}] ${h.hname} (ขนาด ${h.sml_size})`;
    if (!kw || label.toLowerCase().includes(kw) || h.hname === curVal) {
      html += `<option value="${h.hname}">${label}</option>`;
    }
  }
  // กรณีค่าเดิมไม่อยู่ใน 133 แห่ง ให้เพิ่มตัวเลือกไว้ด้วย
  if (curVal && !DATA70_HOSPITALS.some(h => h.hname === curVal)) {
    html += `<option value="${curVal}">${curVal}</option>`;
  }
  sel.innerHTML = html;
  if (curVal) sel.value = curVal;
}

function filterD70Hospitals(keyword) {
  renderHospitalSelectOptions(keyword);
  const sel = document.getElementById('d70_hname');
  const kw = String(keyword || '').trim().toLowerCase();
  if (kw && sel && sel.options.length === 2) {
    sel.selectedIndex = 1;
    onD70HospitalChange();
  }
}

function onD70HospitalChange() {
  const sel = document.getElementById('d70_hname');
  if (!sel) return;
  const val = sel.value;
  const found = DATA70_HOSPITALS.find(h => h.hname === val);
  const smlSeqEl = document.getElementById('d70_sml_seq');
  const smlSizeEl = document.getElementById('d70_sml_size');
  if (found) {
    if (smlSeqEl) smlSeqEl.value = found.sml_seq;
    if (smlSizeEl) smlSizeEl.value = found.sml_size;
  }
}

function switchData70Tab(tabNum) {
  for (let t = 1; t <= 4; t++) {
    const panel = document.getElementById(`d70TabPanel${t}`);
    const btn = document.getElementById(`d70TabBtn${t}`);
    if (panel) panel.style.display = t === tabNum ? 'block' : 'none';
    if (btn) {
      if (t === tabNum) {
        btn.style.background = '#1e40af';
        btn.style.color = '#ffffff';
        btn.style.borderColor = '#1e40af';
      } else {
        btn.style.background = '#f1f5f9';
        btn.style.color = '#334155';
        btn.style.borderColor = '#cbd5e1';
      }
    }
  }
}

function updateD70VisibleSteps(count) {
  data70VisibleChangeSteps = Math.max(1, Math.min(14, count));
  for (let i = 1; i <= 14; i++) {
    const card = document.getElementById(`d70HistCard_${i}`);
    if (card) card.style.display = i <= data70VisibleChangeSteps ? 'block' : 'none';
  }
  const btnMore = document.getElementById('btnD70ShowMoreSteps');
  const statusTxt = document.getElementById('d70StepCountInfo');
  if (statusTxt) statusTxt.textContent = `กำลังแสดงครั้งที่ 1 ถึง ${data70VisibleChangeSteps} (จากทั้งหมด 14 ครั้ง)`;
  if (btnMore) {
    btnMore.style.display = data70VisibleChangeSteps >= 14 ? 'none' : 'inline-block';
  }
}

function showMoreD70Steps() {
  updateD70VisibleSteps(data70VisibleChangeSteps + 2);
}

function showAllD70Steps() {
  updateD70VisibleSteps(14);
}

function setD70StepUnchanged(stepIdx) {
  const dEl = document.getElementById(`d70_change_date_${stepIdx}`);
  const pEl = document.getElementById(`d70_change_pos_${stepIdx}`);
  const lEl = document.getElementById(`d70_change_level_${stepIdx}`);
  if (dEl) {
    dEl.value = '';
    setD70DateErrorUI(dEl, '');
  }
  if (pEl) pEl.value = 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง';
  if (lEl) lEl.value = 'ยังไม่ได้ปรับระดับ';
}

function fillRemainingD70Unchanged() {
  for (let i = 1; i <= 14; i++) {
    const dEl = document.getElementById(`d70_change_date_${i}`);
    const pEl = document.getElementById(`d70_change_pos_${i}`);
    const lEl = document.getElementById(`d70_change_level_${i}`);
    if (dEl && !dEl.value.trim()) {
      if (pEl) pEl.value = 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง';
      if (lEl) lEl.value = 'ยังไม่ได้ปรับระดับ';
    }
  }
}

// คำนวณจำนวนเงินค่าเล่าเรียนบุตรแต่ละคนอัตโนมัติตามตารางเกณฑ์ 21 เงื่อนไข
function onD70ChildTuitionSelectChange(childIdx) {
  const stEl = document.getElementById(`d70_child${childIdx}_school_type`);
  const grEl = document.getElementById(`d70_child${childIdx}_grade`);
  const amtEl = document.getElementById(`d70_child${childIdx}_tuition`);
  if (!stEl || !grEl || !amtEl) return;

  const rate = getChildTuitionRate(stEl.value, grEl.value);
  amtEl.value = String(rate);
  syncD70ChildTuitionTotal(true);
}

// รวมค่าเล่าเรียนบุตรคนที่ 1-3 และเชื่อมโยงไปยังช่อง "ค่าเล่าเรียนบุตร" หลัก และ "รวมรายรับ" ทันที
function syncD70ChildTuitionTotal(forceUpdateMain) {
  const numVal = (id) => {
    const el = document.getElementById(id);
    if (!el) return 0;
    const n = Number(String(el.value || '0').replace(/,/g, '').trim());
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };
  const strVal = (id) => {
    const el = document.getElementById(id);
    return el ? String(el.value || '').trim() : '';
  };

  const c1 = numVal('d70_child1_tuition');
  const c2 = numVal('d70_child2_tuition');
  const c3 = numVal('d70_child3_tuition');
  const sum = c1 + c2 + c3;

  const sumBadgeEl = document.getElementById('d70_children_tuition_sum');
  if (sumBadgeEl) {
    sumBadgeEl.textContent = sum.toLocaleString('th-TH', { maximumFractionDigits: 2 });
  }

  // ยึดผลรวมจากรายละเอียดค่าเล่าเรียนบุตร (คนที่ 1 - 3) เป็นหลักเสมอ (หากยังไม่มีรายละเอียดให้เป็น 0)
  const mainTuitionEl = document.getElementById('d70_child_tuition');
  if (mainTuitionEl) {
    mainTuitionEl.value = Number.isInteger(sum) ? String(sum) : sum.toFixed(2);
  }

  calcD70TotalIncome();
}

// คำนวณรวมรายรับแบบ Real-time (เงินเดือน + ค่าตอบแทน + ประจำตำแหน่ง + พ.ต.ส. + พ.ส.ร. + ค่าเช่าบ้าน + ค่าเล่าเรียนบุตร + กบข. + ฉ.11)
function calcD70TotalIncome() {
  const numVal = (id) => {
    const el = document.getElementById(id);
    if (!el) return 0;
    const n = Number(String(el.value || '0').replace(/,/g, '').trim());
    return Number.isFinite(n) ? n : 0;
  };
  const total =
    numVal('d70_salary') +
    numVal('d70_allowance') +
    numVal('d70_position_allowance') +
    numVal('d70_pts_allowance') +
    numVal('d70_psr_allowance') +
    numVal('d70_house_rent') +
    numVal('d70_child_tuition') +
    numVal('d70_gpf_amount') +
    numVal('d70_ch11_allowance');

  const totalEl = document.getElementById('d70_total_income');
  if (totalEl) {
    totalEl.value = Number.isInteger(total) ? String(total) : total.toFixed(2);
  }
}

function setSelectOrAddOption(selectId, value) {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  const v = String(value || '').trim();
  if (!v) {
    sel.value = '';
    return;
  }
  const exists = Array.from(sel.options).some(opt => opt.value === v);
  if (!exists) {
    const opt = document.createElement('option');
    opt.value = v;
    opt.textContent = v;
    sel.appendChild(opt);
  }
  sel.value = v;
}

function fmtNumInput(val) {
  const n = Number(String(val ?? 0).replace(/,/g, ''));
  if (!Number.isFinite(n)) return '0';
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(2)));
}

// ============================================================================
// ระบบตรวจสอบ "เลข 13 หลัก", "ชื่อ-สกุล" และ "เลขตำแหน่งปัจจุบัน" ไม่ให้ซ้ำกับคนอื่น
// พร้อมแสดงข้อมูลคู่กรณีและเบอร์โทรติดต่อหน้างาน เพื่อประสานงานแก้ไขไปด้วยกัน
// ============================================================================
function parseValidThaiPhone(primaryRaw, fallbackRaw) {
  const candidates = [primaryRaw, fallbackRaw];
  const normalizeDigits = (val) => {
    let d = String(val || '').replace(/[^0-9]/g, '');
    if (!d || /^0+$/.test(d)) return '';
    if (d.length === 11 && d.startsWith('66')) d = '0' + d.slice(2);
    else if (d.length === 10 && d.startsWith('66')) d = '0' + d.slice(2);
    else if (d.length === 9 && !d.startsWith('0')) d = '0' + d;
    if (d.length >= 9 && d.length <= 10 && !/^0+$/.test(d)) return d;
    return '';
  };

  for (const raw of candidates) {
    if (raw === null || raw === undefined) continue;
    const text = String(raw).trim();
    if (!text) continue;
    const lower = text.toLowerCase();
    if (lower === '0' || lower === '-' || lower === '--' || lower === 'ไม่มี' || lower === 'ไม่ระบุ' || lower === 'null' || lower === 'undefined') {
      continue;
    }
    const parts = text.split(/[/,;|]+/);
    let digits = '';
    for (const part of parts) {
      const clean = normalizeDigits(part);
      if (clean) {
        digits = clean;
        break;
      }
    }
    if (!digits) digits = normalizeDigits(text);
    if (digits) {
      const formatted = `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
      return { valid: true, digits, formatted };
    }
  }
  return { valid: false, digits: '', formatted: '' };
}

function copyConflictPhone(phoneText, btnEl) {
  const textToCopy = String(phoneText || '').trim();
  if (!textToCopy) return;
  const showCopied = () => {
    if (!btnEl) return;
    const origText = btnEl.dataset.origText || btnEl.textContent;
    btnEl.dataset.origText = origText;
    btnEl.textContent = '✅ คัดลอกแล้ว';
    btnEl.style.background = '#dcfce7';
    btnEl.style.color = '#15803d';
    btnEl.style.borderColor = '#86efac';
    setTimeout(() => {
      btnEl.textContent = origText;
      btnEl.style.background = '#eff6ff';
      btnEl.style.color = '#1d4ed8';
      btnEl.style.borderColor = '#93c5fd';
    }, 1800);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(textToCopy).then(showCopied).catch(() => {
      const ta = document.createElement('textarea');
      ta.value = textToCopy;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch {}
      document.body.removeChild(ta);
      showCopied();
    });
  } else {
    const ta = document.createElement('textarea');
    ta.value = textToCopy;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch {}
    document.body.removeChild(ta);
    showCopied();
  }
}

function formatConflictContactHtml(dup, conflictLabel) {
  if (!dup) return '';
  const phoneInfo = parseValidThaiPhone(dup.phone, dup.tbmain_phone || dup.mbphone || '');
  const phoneHtml = phoneInfo.valid
    ? `<a href="tel:${phoneInfo.digits}" style="color:#15803d; font-weight:bold; text-decoration:underline;">${phoneInfo.formatted}</a>` +
      `<a href="tel:${phoneInfo.digits}" style="display:inline-block; background:#16a34a; color:#fff; padding:2px 8px; border-radius:4px; text-decoration:none; font-size:11.5px; font-weight:bold; margin-left:6px;">📲 โทรติดต่อทันที</a>` +
      `<button type="button" onclick="copyConflictPhone('${phoneInfo.formatted}', this)" style="display:inline-block; background:#eff6ff; color:#1d4ed8; border:1px solid #93c5fd; padding:2px 8px; border-radius:4px; font-size:11.5px; font-weight:bold; margin-left:4px; cursor:pointer;">📋 คัดลอกเบอร์โทร</button>`
    : `<span style="color:#991b1b; font-weight:bold;">ไม่พบเบอร์โทรในระบบ</span>`;
  const posText = [dup.current_position, dup.current_level].filter(Boolean).join(' ') || '-';

  return `
    <div>⚠️ <b>${conflictLabel} ซ้ำกับ:</b> <u style="color:#991b1b;">${dup.fullname || '-'}</u></div>
    <div style="margin-top:2px; color:#7f1d1d; font-weight:normal;">
      • <b>เลข 13 หลัก:</b> <code>${dup.cid || '-'}</code> | <b>สังกัด:</b> ${dup.hname || '-'}<br>
      • <b>ตำแหน่ง:</b> ${posText} (${dup.work_group || '-'}) | <b>เลขตำแหน่ง:</b> <code>${dup.position_no || '-'}</code><br>
      • <b>📞 เบอร์โทรติดต่อ:</b> ${phoneHtml}
      ${dup.email ? ` | <b>อีเมล:</b> ${dup.email}` : ''}
    </div>
    <div style="margin-top:3px; color:#b91c1c; font-size:11px;">
      💡 <i>กรุณาติดต่อประสานงานระหว่างทั้ง 2 ท่าน เพื่อตรวจสอบและแก้ไขข้อมูลที่ซ้ำกันไปด้วยกัน</i>
    </div>
  `;
}

function formatConflictPlainText(dup, conflictTitle) {
  if (!dup) return '';
  const phoneInfo = parseValidThaiPhone(dup.phone, dup.tbmain_phone || dup.mbphone || '');
  const posText = [dup.current_position, dup.current_level].filter(Boolean).join(' ') || '-';
  return (
    `⚠️ ${conflictTitle}\n` +
    `   • ซ้ำกับชื่อ-สกุล: ${dup.fullname || '-'}\n` +
    `   • เลข 13 หลัก: ${dup.cid || '-'}\n` +
    `   • สังกัด รพ.สต.: ${dup.hname || '-'}\n` +
    `   • ตำแหน่ง: ${posText} (เลขตำแหน่ง: ${dup.position_no || '-'})\n` +
    `   • 📞 เบอร์โทรติดต่อ: ${phoneInfo.valid ? phoneInfo.formatted : 'ไม่พบเบอร์โทรในระบบ'}\n` +
    `   • 📧 อีเมล: ${dup.email || '-'}`
  );
}

function renderD70DuplicateState(dupName, dupPosNo, dupCid) {
  d70CurrentDuplicateState.duplicate_cid = dupCid || null;
  d70CurrentDuplicateState.duplicate_name = dupName || null;
  d70CurrentDuplicateState.duplicate_pos_no = dupPosNo || null;

  const cidInput = document.getElementById('d70_cid');
  const cidMsg = document.getElementById('d70CidDupMsg');
  if (cidInput && cidMsg) {
    if (dupCid) {
      cidInput.style.borderColor = '#dc2626';
      cidInput.style.background = '#fef2f2';
      cidMsg.style.display = 'block';
      cidMsg.innerHTML = formatConflictContactHtml(dupCid, 'เลขประจำตัวประชาชน 13 หลักนี้');
    } else {
      cidInput.style.borderColor = '#94a3b8';
      cidInput.style.background = cidInput.readOnly ? '#e2e8f0' : '#ffffff';
      cidMsg.style.display = 'none';
      cidMsg.innerHTML = '';
    }
  }

  const nameInput = document.getElementById('d70_fullname');
  const nameMsg = document.getElementById('d70FullnameDupMsg');
  if (nameInput && nameMsg) {
    if (dupName) {
      nameInput.style.borderColor = '#dc2626';
      nameInput.style.background = '#fef2f2';
      nameMsg.style.display = 'block';
      nameMsg.innerHTML = formatConflictContactHtml(dupName, 'ชื่อ-สกุลนี้');
    } else {
      nameInput.style.borderColor = '#94a3b8';
      nameInput.style.background = '#ffffff';
      nameMsg.style.display = 'none';
      nameMsg.innerHTML = '';
    }
  }

  const posInput = document.getElementById('d70_position_no');
  const posMsg = document.getElementById('d70PositionNoDupMsg');
  if (posInput && posMsg) {
    if (dupPosNo) {
      posInput.style.borderColor = '#dc2626';
      posInput.style.background = '#fef2f2';
      posMsg.style.display = 'block';
      posMsg.innerHTML = formatConflictContactHtml(dupPosNo, 'เลขตำแหน่งปัจจุบันนี้');
    } else {
      posInput.style.borderColor = '#94a3b8';
      posInput.style.background = '#ffffff';
      posMsg.style.display = 'none';
      posMsg.innerHTML = '';
    }
  }

  // แสดงการ์ดสรุปข้อมูลคู่กรณีด้านบนสุดของฟอร์มเพื่อให้หน้างานติดต่อประสานงานกันได้ทันที
  const cardEl = document.getElementById('d70ConflictContactCard');
  if (cardEl) {
    const blocks = [];
    if (dupCid) blocks.push(formatConflictContactHtml(dupCid, 'เลขประจำตัวประชาชน 13 หลัก'));
    if (dupName) blocks.push(formatConflictContactHtml(dupName, 'ชื่อ-สกุล'));
    if (dupPosNo) blocks.push(formatConflictContactHtml(dupPosNo, 'เลขตำแหน่งปัจจุบัน'));

    if (blocks.length > 0) {
      cardEl.style.display = 'block';
      cardEl.innerHTML = `
        <div style="font-size:14px; font-weight:bold; color:#b91c1c; margin-bottom:6px; border-bottom:1px solid #fca5a5; padding-bottom:4px;">
          🚨 แจ้งเตือนหน้างาน: พบข้อมูลซ้ำในระบบ กรุณาติดต่อประสานงานระหว่างทั้ง 2 ท่านเพื่อแก้ไขไปด้วยกัน
        </div>
        ${blocks.join('<hr style="border:none; border-top:1px dashed #fca5a5; margin:8px 0;">')}
      `;
    } else {
      cardEl.style.display = 'none';
      cardEl.innerHTML = '';
    }
  }
}

function scheduleD70DuplicateCheck(fieldType) {
  if (d70DupCheckTimer) clearTimeout(d70DupCheckTimer);
  d70DupCheckTimer = setTimeout(() => {
    triggerD70DuplicateCheck(fieldType);
  }, 350);
}

async function triggerD70DuplicateCheck(fieldType) {
  const cidEl = document.getElementById('d70_cid');
  const nameEl = document.getElementById('d70_fullname');
  const posEl = document.getElementById('d70_position_no');
  if (!cidEl || !nameEl || !posEl) return { duplicate_cid: null, duplicate_name: null, duplicate_pos_no: null };

  if (fieldType === 'fullname') {
    // ตัดช่องว่างซ้ำตรงกลางออกเมื่อ onBlur
    const cleaned = normalizeFullnameSpaces(nameEl.value);
    if (document.activeElement !== nameEl && nameEl.value !== cleaned) {
      nameEl.value = cleaned;
    }
  }

  const cid = cidEl.value.replace(/[^0-9]/g, '').trim();
  const fullname = normalizeFullnameSpaces(nameEl.value);
  const position_no = normalizeFullnameSpaces(posEl.value);

  if (!fullname && (!position_no || position_no === '-') && (!d70IsNewRecord || cid.length !== 13)) {
    renderD70DuplicateState(null, null, null);
    return { duplicate_cid: null, duplicate_name: null, duplicate_pos_no: null };
  }

  try {
    const actorCid = getActiveActorCid();
    const res = await apiPost({
      action: 'check_data70_duplicate',
      requester_cid: actorCid,
      admin_cid: actorCid,
      cid,
      original_cid: d70OriginalCid,
      check_cid_conflict: d70IsNewRecord,
      fullname,
      position_no
    });
    if (res && res.success) {
      renderD70DuplicateState(res.duplicate_name, res.duplicate_pos_no, res.duplicate_cid);
      return {
        duplicate_cid: res.duplicate_cid || null,
        duplicate_name: res.duplicate_name || null,
        duplicate_pos_no: res.duplicate_pos_no || null
      };
    }
  } catch (e) {}
  return d70CurrentDuplicateState;
}

let d70IsAdminEditMode = false;

function getActiveActorCid() {
  if (typeof getCurrentUserCid === 'function') return getCurrentUserCid();
  if (typeof currentMember !== 'undefined' && currentMember) {
    return String(currentMember.cid || currentMember.idno || '').replace(/[^0-9]/g, '').trim();
  }
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('SISAKET_SLIP_AUTH') : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      return String(parsed.cid || parsed.idno || '').replace(/[^0-9]/g, '').trim();
    }
  } catch {}
  return '';
}

function getActiveUserRole() {
  if (typeof getUserRole === 'function') return getUserRole();
  const cid = getActiveActorCid();
  if (cid === '3330100466968') return 'super_admin';
  if (typeof currentMember !== 'undefined' && currentMember && (currentMember.is_admin === true || currentMember.role === 'admin' || currentMember.admin_role === 'admin')) {
    return 'admin';
  }
  return 'user';
}

function hasData70SuperAdminPermission() {
  if (typeof isCurrentUserSuperAdmin === 'function') return isCurrentUserSuperAdmin();
  return getActiveUserRole() === 'super_admin';
}

function hasData70AdminPermission() {
  if (typeof isCurrentUserAdmin === 'function') return isCurrentUserAdmin();
  const role = getActiveUserRole();
  return role === 'super_admin' || role === 'admin';
}

// เปิดหน้าต่าง Modal บันทึกและแก้ไขข้อมูลส่วนบุคคล (data70)
async function openData70Modal(targetCid, isNewFromAdmin, forceAdminEditMode) {
  initData70UI();
  const modal = document.getElementById('data70Modal');
  if (!modal) return;

  const loggedInCid = getActiveActorCid();
  const actorRole = getActiveUserRole();
  const isAdmin = actorRole === 'super_admin' || actorRole === 'admin';
  const requestedCid = String(targetCid || '').replace(/[^0-9]/g, '').trim();

  // หากเป็นผู้ใช้งานทั่วไป ห้ามเปิดแก้ไขข้อมูลของคนอื่น ให้เปิดได้เฉพาะเลข 13 หลักของตนเองและล็อกช่อง CID เสมอ
  if (!isAdmin) {
    if (requestedCid && loggedInCid && requestedCid !== loggedInCid) {
      alert('⛔ ไม่มีสิทธิ์เข้าถึงข้อมูลของบุคคลอื่น เฉพาะผู้ดูแลระบบเท่านั้น');
      return;
    }
    isNewFromAdmin = false;
    forceAdminEditMode = false;
  }

  const cid = (isAdmin && requestedCid) ? requestedCid : loggedInCid;
  const isAdminEdit = Boolean(isAdmin && (forceAdminEditMode === true || isNewFromAdmin === true || (requestedCid && requestedCid !== loggedInCid)));
  d70IsAdminEditMode = isAdminEdit;
  d70OriginalCid = cid;
  d70IsNewRecord = Boolean(isAdmin && isNewFromAdmin && cid.length !== 13);
  const cidInput = document.getElementById('d70_cid');
  const lockHint = document.getElementById('d70CidLockHint');
  if (cidInput) {
    cidInput.value = cid;
    // ผู้ใช้ทั่วไปล็อกช่องเลข 13 หลักเป็นแบบอ่านอย่างเดียว (readOnly + disabled) เสมอ; แอดมินแก้ได้เฉพาะตอนสร้างใหม่
    const isLocked = !isAdmin || (!isNewFromAdmin && cid.length === 13);
    cidInput.readOnly = isLocked;
    cidInput.disabled = isLocked;
    cidInput.style.background = isLocked ? '#e2e8f0' : '#ffffff';
    cidInput.style.color = isLocked ? '#475569' : '#0f172a';
    cidInput.style.cursor = isLocked ? 'not-allowed' : 'text';
    cidInput.title = isLocked
      ? (isAdminEdit ? 'โหมดผู้ดูแลระบบ: กำลังแก้ไขข้อมูลของเลขประจำตัวประชาชนนี้' : 'ล็อกเลขประจำตัวประชาชน 13 หลัก (ไม่สามารถแก้ไขเป็นของบุคคลอื่นได้)')
      : '';
    if (lockHint) {
      lockHint.textContent = isLocked
        ? (isAdminEdit ? '(🛡️ โหมดแอดมิน: แก้ไขข้อมูลบุคลากรนี้)' : '(🔒 ล็อกเฉพาะเลขของท่าน อ่านอย่างเดียว)')
        : '(กรอกเลข 13 หลัก - ห้ามซ้ำคนอื่น)';
    }
  }

  const searchHospInput = document.getElementById('d70SearchHosp');
  if (searchHospInput) searchHospInput.value = '';
  renderHospitalSelectOptions('');

  // บังคับ z-index ให้อยู่ชั้นบนสุดเหนือหน้าต่าง "จัดการฐานข้อมูลบุคลากร (adminData70Modal)" เสมอ
  modal.style.zIndex = '10080';
  modal.style.display = 'flex';
  switchData70Tab(1);

  const badgeEl = document.getElementById('d70StatusBadge');
  if (badgeEl) {
    badgeEl.textContent = isAdminEdit ? `⏳ [โหมดแอดมิน] กำลังโหลดข้อมูล ${cid}...` : '⏳ กำลังโหลดข้อมูล...';
    badgeEl.style.background = '#fef9c3';
    badgeEl.style.color = '#854d0e';
  }

  if (cid.length !== 13) {
    if (!isAdmin) {
      alert('ไม่พบเลขประจำตัวประชาชน 13 หลักของบัญชีที่ล็อกอินอยู่');
      closeData70Modal();
      return;
    }
    resetData70FormFields('');
    if (badgeEl) {
      badgeEl.textContent = '🆕 [โหมดแอดมิน] เพิ่มข้อมูลบุคลากรใหม่ (กรุณากรอกเลข 13 หลัก)';
      badgeEl.style.background = '#dbeafe';
      badgeEl.style.color = '#1e40af';
    }
    return;
  }

  try {
    const res = await apiPost({ action: 'get_data70', cid, requester_cid: loggedInCid, admin_cid: loggedInCid });
    if (res && !res.success && res.code === 'FORBIDDEN') {
      alert(res.message || '⛔ ไม่มีสิทธิ์เข้าถึงข้อมูลของบุคคลอื่น เฉพาะผู้ดูแลระบบเท่านั้น');
      closeData70Modal();
      return;
    }
    if (res && res.success && res.exists && res.record) {
      d70OriginalCid = res.record.cid || cid;
      d70IsNewRecord = false;
      populateData70Form(res.record);
      if (badgeEl) {
        badgeEl.textContent = isAdminEdit
          ? `🛡️ โหมดแอดมินแก้ไข: ${res.record.fullname || cid} (ลำดับที่ ${res.record.seq_no || '-'})`
          : `✅ โหลดข้อมูลจากตาราง personnel_data70 สำเร็จ (ลำดับที่ ${res.record.seq_no || '-'})`;
        badgeEl.style.background = isAdminEdit ? '#dbeafe' : '#dcfce7';
        badgeEl.style.color = isAdminEdit ? '#1e40af' : '#166534';
      }
    } else {
      d70OriginalCid = cid;
      d70IsNewRecord = true;
      // ยังไม่มีใน personnel_data70 -> ดึงจาก tbmain / person / tbdetail มาเติมให้อัตโนมัติ
      // ห้าม fallback ไปใช้ข้อมูล currentMember ของแอดมินเอง หากกำลังเปิดเพิ่ม/แก้ไขข้อมูลของคนอื่น!
      const isEditingSelf = cid === loggedInCid;
      const fbMem = (res && res.fallback_member) || (isEditingSelf && typeof currentMember !== 'undefined' ? currentMember : {}) || {};
      const fbSlip = (res && res.fallback_slip) || {};
      const splitPos = splitPositionAndLevel(fbMem.nposit || '');
      const matchedHosp = findMatchingHospital(fbMem.hosp1, fbMem.tam1, fbMem.amp1);

      const autoRec = {
        seq_no: 0,
        sml_seq: matchedHosp ? matchedHosp.sml_seq : 0,
        hname: matchedHosp ? matchedHosp.hname : '',
        sml_size: matchedHosp ? matchedHosp.sml_size : '',
        cid: cid,
        bank_account: fbMem.nobank || '',
        fullname: fbMem.nname || '',
        birth_date: '',
        transfer_date: '2565-10-02',
        current_position: splitPos.pos || '',
        current_level: splitPos.lvl || '',
        work_group: '',
        position_no: '',
        edu_degree: 'ปริญญาตรี',
        edu_major: '',
        salary: fbSlip.money1 || 0,
        allowance: fbSlip.money2 || 0,
        position_allowance: fbSlip.money3 || 0,
        pts_allowance: fbSlip.money5 || 0,
        psr_allowance: fbSlip.money8 || 0,
        house_rent: fbSlip.money10 || 0,
        child_tuition: 0,
        gpf_member: Number(fbSlip.exp6 || 0) > 0 ? 'เป็น' : 'ไม่เป็น',
        gpf_amount: fbSlip.exp6 || 0,
        ch11_allowance: 0,
        coop_member: 'สหกรณ์ สสจ.ศรีสะเกษ',
        first_appoint_date: '',
        first_position: splitPos.pos || '',
        first_level: '',
        phone: parseValidThaiPhone(fbMem.mbphone, '').formatted,
        email: fbMem.email || '',
        child1_school_type: '',
        child1_grade: '',
        child1_tuition: 0,
        child2_school_type: '',
        child2_grade: '',
        child2_tuition: 0,
        child3_school_type: '',
        child3_grade: '',
        child3_tuition: 0
      };
      for (let i = 1; i <= 14; i++) {
        autoRec[`change_date_${i}`] = '';
        autoRec[`change_pos_${i}`] = 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง';
        autoRec[`change_level_${i}`] = 'ยังไม่ได้ปรับระดับ';
      }
      populateData70Form(autoRec);
      if (badgeEl) {
        badgeEl.textContent = 'ℹ️ ดึงข้อมูลเบื้องต้นจากตาราง tbmain อัตโนมัติ (กรุณาตรวจสอบและกดบันทึก)';
        badgeEl.style.background = '#e0f2fe';
        badgeEl.style.color = '#0369a1';
      }
    }
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการดึงข้อมูลส่วนบุคคล: ' + err.message);
  }
}

function resetData70FormFields(cid) {
  const emptyRec = {
    seq_no: 0,
    sml_seq: '',
    hname: '',
    sml_size: '',
    cid: cid || '',
    bank_account: '',
    fullname: '',
    birth_date: '',
    transfer_date: '2565-10-02',
    current_position: '',
    current_level: '',
    work_group: '',
    position_no: '',
    edu_degree: 'ปริญญาตรี',
    edu_major: '',
    salary: 0,
    allowance: 0,
    position_allowance: 0,
    pts_allowance: 0,
    psr_allowance: 0,
    house_rent: 0,
    child_tuition: 0,
    gpf_member: 'ไม่เป็น',
    gpf_amount: 0,
    ch11_allowance: 0,
    coop_member: 'สหกรณ์ สสจ.ศรีสะเกษ',
    first_appoint_date: '',
    first_position: '',
    first_level: '',
    phone: '',
    email: '',
    child1_school_type: '',
    child1_grade: '',
    child1_tuition: 0,
    child2_school_type: '',
    child2_grade: '',
    child2_tuition: 0,
    child3_school_type: '',
    child3_grade: '',
    child3_tuition: 0,
    employment_status: '',
    employment_status_date: '',
    employment_status_note: ''
  };
  for (let i = 1; i <= 14; i++) {
    emptyRec[`change_date_${i}`] = '';
    emptyRec[`change_pos_${i}`] = 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง';
    emptyRec[`change_level_${i}`] = 'ยังไม่ได้ปรับระดับ';
  }
  populateData70Form(emptyRec);
}

function onD70EmploymentStatusChange(autoFillDate = true) {
  const sel = document.getElementById('d70_employment_status');
  const card = document.getElementById('d70EmploymentStatusCard');
  const pill = document.getElementById('d70EmploymentStatusPill');
  const dateWrap = document.getElementById('d70EmploymentStatusDateWrap');
  const noteWrap = document.getElementById('d70EmploymentStatusNoteWrap');
  const hint = document.getElementById('d70EmploymentStatusHint');
  const dateEl = document.getElementById('d70_employment_status_date');
  if (!sel) return;

  const val = String(sel.value || '').trim();
  const isSep = Boolean(val);

  if (dateWrap) dateWrap.style.display = isSep ? 'block' : 'none';
  if (noteWrap) noteWrap.style.display = isSep ? 'block' : 'none';
  if (hint) hint.style.display = isSep ? 'block' : 'none';

  if (isSep && autoFillDate && dateEl && !dateEl.value.trim()) {
    dateEl.value = getTodayThaiDateISO();
  }

  if (card) {
    if (isSep) {
      card.style.background = '#fff1f2';
      card.style.borderColor = '#fda4af';
      card.style.borderLeftColor = '#dc2626';
    } else {
      card.style.background = '#f8fafc';
      card.style.borderColor = '#cbd5e1';
      card.style.borderLeftColor = '#64748b';
    }
  }
  if (pill) {
    if (isSep) {
      const st = (typeof MF_SEPARATION_STATUS_STYLES !== 'undefined' && MF_SEPARATION_STATUS_STYLES[val]) || { icon: '⚠️', bg: '#fee2e2', color: '#991b1b', border: '#fca5a5' };
      pill.textContent = `${st.icon} พ้นจากตำแหน่ง: ${val}`;
      pill.style.background = st.bg;
      pill.style.color = st.color;
      pill.style.borderColor = st.border;
    } else {
      pill.textContent = '✅ ปฏิบัติงานปกติ';
      pill.style.background = '#dcfce7';
      pill.style.color = '#166534';
      pill.style.borderColor = '#86efac';
    }
  }
}

function normalizeGpfMemberValue(val) {
  const s = String(val ?? '').trim();
  if (s === 'เป็น' || s === 'มี') return 'เป็น';
  return 'ไม่เป็น';
}

function populateData70Form(r) {
  renderD70DuplicateState(null, null);
  clearAllD70DateErrors();
  document.getElementById('d70_seq_no').value = r.seq_no || 0;
  document.getElementById('d70_cid').value = r.cid || '';
  document.getElementById('d70_fullname').value = normalizeFullnameSpaces(r.fullname || '');
  const stdBirth = formatThaiDateISO(r.birth_date || '');
  const stdTransfer = formatThaiDateISO(r.transfer_date || '');
  document.getElementById('d70_birth_date').value = stdBirth;
  document.getElementById('d70_phone').value = r.phone || '';
  document.getElementById('d70_email').value = r.email || '';
  document.getElementById('d70_transfer_date').value = stdTransfer;
  document.getElementById('d70_position_no').value = r.position_no || '';
  if (stdBirth) {
    const chkB = validateThaiDateISO(stdBirth, true);
    if (!chkB.valid) setD70DateErrorUI(document.getElementById('d70_birth_date'), chkB.message);
  }
  if (stdTransfer) {
    const chkT = validateThaiDateISO(stdTransfer, true);
    if (!chkT.valid) setD70DateErrorUI(document.getElementById('d70_transfer_date'), chkT.message);
  }

  renderHospitalSelectOptions('', r.hname || '');
  setSelectOrAddOption('d70_hname', r.hname || '');
  document.getElementById('d70_sml_seq').value = r.sml_seq || '';
  document.getElementById('d70_sml_size').value = (r.sml_size || '').toUpperCase();
  if (r.hname && (!r.sml_seq || !r.sml_size)) {
    onD70HospitalChange();
  }

  let curPos = String(r.current_position || '').trim();
  let curLvl = String(r.current_level || '').trim();
  if (curPos) {
    const sp = splitPositionAndLevel(curPos);
    if (sp.lvl && (!curLvl || curPos.replace(/ฏิ/g, 'ฎิ').endsWith(sp.lvl.replace(/ฏิ/g, 'ฎิ')))) {
      curPos = sp.pos;
      if (!curLvl) curLvl = sp.lvl;
    }
  }
  if (curLvl) {
    curLvl = curLvl.replace(/ปฎิบัติ/g, 'ปฏิบัติ');
  }

  // ตำแหน่งปัจจุบันอนุญาตเฉพาะ 15 ตำแหน่งใน DATA70_CURRENT_POSITIONS เท่านั้น หากไม่ถูกต้องให้ปรับเป็นค่าว่างเพื่อรอสมาชิกแก้ไข
  const curPosSel = document.getElementById('d70_current_position');
  if (curPosSel) {
    populateSelectOptions(curPosSel, DATA70_CURRENT_POSITIONS, '-- เลือกตำแหน่งปัจจุบัน --');
    curPosSel.value = DATA70_CURRENT_POSITIONS.includes(curPos) ? curPos : '';
  }
  // ระดับปัจจุบันอนุญาตเฉพาะ 7 ระดับใน DATA70_CURRENT_LEVELS เท่านั้น หากไม่ถูกต้องให้ปรับเป็นค่าว่างเพื่อรอสมาชิกแก้ไข
  const curLvlSel = document.getElementById('d70_current_level');
  if (curLvlSel) {
    populateSelectOptions(curLvlSel, DATA70_CURRENT_LEVELS, '-- เลือกระดับปัจจุบัน --');
    curLvlSel.value = DATA70_CURRENT_LEVELS.includes(curLvl) ? curLvl : '';
  }
  setSelectOrAddOption('d70_work_group', r.work_group || '');
  setSelectOrAddOption('d70_edu_degree', r.edu_degree || '');
  setSelectOrAddOption('d70_edu_major', r.edu_major || '');

  // เติมสถานะการดำรงตำแหน่งรายบุคคล (เสียชีวิต / ย้ายไปต่างจังหวัด / เกษียณอายุ หรือปฏิบัติงานปกติ)
  const empSel = document.getElementById('d70_employment_status');
  if (empSel) {
    const rawEmp = String(r.employment_status || '').trim();
    // กรณีเดิมบันทึกเป็น 'ย้ายไปหน่วยงานอื่น' จากเมนู Manpower Framework ให้คงตัวเลือกไว้ได้โดยไม่หาย
    Array.from(empSel.options).forEach((opt) => {
      if (opt.dataset && opt.dataset.dynamic === '1') opt.remove();
    });
    if (rawEmp && !Array.from(empSel.options).some((o) => o.value === rawEmp)) {
      const dynOpt = document.createElement('option');
      dynOpt.value = rawEmp;
      dynOpt.textContent = `🏛️ ${rawEmp}`;
      dynOpt.dataset.dynamic = '1';
      empSel.appendChild(dynOpt);
    }
    empSel.value = rawEmp;
  }
  const empDateEl = document.getElementById('d70_employment_status_date');
  if (empDateEl) empDateEl.value = formatThaiDateISO(r.employment_status_date || '');
  const empNoteEl = document.getElementById('d70_employment_status_note');
  if (empNoteEl) empNoteEl.value = String(r.employment_status_note || '').trim();
  onD70EmploymentStatusChange(false);

  document.getElementById('d70_bank_account').value = r.bank_account || '';
  document.getElementById('d70_salary').value = fmtNumInput(r.salary);
  document.getElementById('d70_allowance').value = fmtNumInput(r.allowance);
  document.getElementById('d70_position_allowance').value = fmtNumInput(r.position_allowance);
  document.getElementById('d70_pts_allowance').value = fmtNumInput(r.pts_allowance);
  document.getElementById('d70_psr_allowance').value = fmtNumInput(r.psr_allowance);
  document.getElementById('d70_house_rent').value = fmtNumInput(r.house_rent);
  for (let c = 1; c <= 3; c++) {
    setSelectOrAddOption(`d70_child${c}_school_type`, r[`child${c}_school_type`] || '');
    setSelectOrAddOption(`d70_child${c}_grade`, r[`child${c}_grade`] || '');
    const amtEl = document.getElementById(`d70_child${c}_tuition`);
    if (amtEl) amtEl.value = fmtNumInput(r[`child${c}_tuition`]);
  }
  document.getElementById('d70_gpf_member').value = normalizeGpfMemberValue(r.gpf_member);
  document.getElementById('d70_gpf_amount').value = fmtNumInput(r.gpf_amount);
  document.getElementById('d70_ch11_allowance').value = fmtNumInput(r.ch11_allowance);
  setSelectOrAddOption('d70_coop_member', r.coop_member || 'ไม่ได้เป็นสมาชิกสหกรณ์');
  syncD70ChildTuitionTotal(true);

  const stdFirstAppoint = formatThaiDateISO(r.first_appoint_date || '');
  document.getElementById('d70_first_appoint_date').value = stdFirstAppoint;
  if (stdFirstAppoint) {
    const chkF = validateThaiDateISO(stdFirstAppoint, true);
    if (!chkF.valid) setD70DateErrorUI(document.getElementById('d70_first_appoint_date'), chkF.message);
  }
  setSelectOrAddOption('d70_first_position', r.first_position || '');
  setSelectOrAddOption('d70_first_level', r.first_level || '');

  let highestActiveStep = 7;
  for (let i = 1; i <= 14; i++) {
    const cDate = formatThaiDateISO(r[`change_date_${i}`] || '');
    const cPos = r[`change_pos_${i}`] || 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง';
    const cLvl = r[`change_level_${i}`] || 'ยังไม่ได้ปรับระดับ';

    const dEl = document.getElementById(`d70_change_date_${i}`);
    if (dEl) {
      dEl.value = cDate;
      if (cDate) {
        const chkC = validateThaiDateISO(cDate, true);
        if (!chkC.valid) setD70DateErrorUI(dEl, chkC.message);
      }
    }
    setSelectOrAddOption(`d70_change_pos_${i}`, cPos);
    setSelectOrAddOption(`d70_change_level_${i}`, cLvl);

    if (cDate || (cPos && cPos !== 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง')) {
      highestActiveStep = Math.max(highestActiveStep, i);
    }
  }
  updateD70VisibleSteps(Math.min(14, Math.max(7, highestActiveStep + 1)));
}

function closeData70Modal() {
  const modal = document.getElementById('data70Modal');
  if (modal) modal.style.display = 'none';
  d70IsAdminEditMode = false;
}

function collectData70FormRecord() {
  calcD70TotalIncome();
  const normName = normalizeFullnameSpaces(document.getElementById('d70_fullname').value);
  document.getElementById('d70_fullname').value = normName;
  const normPosNo = normalizeFullnameSpaces(document.getElementById('d70_position_no').value);
  document.getElementById('d70_position_no').value = normPosNo;

  const isAdminUser = hasData70AdminPermission();
  const allowOtherTarget = isAdminUser || d70IsAdminEditMode;
  const loggedInCid = getActiveActorCid();
  const rawFormCid = document.getElementById('d70_cid').value.replace(/[^0-9]/g, '').trim();
  const safeCid = (!allowOtherTarget && loggedInCid.length === 13) ? loggedInCid : (rawFormCid || d70OriginalCid);

  const stdBirthDate = formatThaiDateISO(document.getElementById('d70_birth_date').value);
  const stdTransferDate = formatThaiDateISO(document.getElementById('d70_transfer_date').value);
  const stdFirstAppointDate = formatThaiDateISO(document.getElementById('d70_first_appoint_date').value);
  document.getElementById('d70_birth_date').value = stdBirthDate;
  document.getElementById('d70_transfer_date').value = stdTransferDate;
  document.getElementById('d70_first_appoint_date').value = stdFirstAppointDate;

  const rec = {
    seq_no: Number(document.getElementById('d70_seq_no').value || 0),
    sml_seq: Number(document.getElementById('d70_sml_seq').value || 0),
    hname: document.getElementById('d70_hname').value.trim(),
    sml_size: document.getElementById('d70_sml_size').value.trim().toUpperCase(),
    cid: safeCid,
    bank_account: document.getElementById('d70_bank_account').value.trim(),
    fullname: normName,
    birth_date: stdBirthDate,
    transfer_date: stdTransferDate,
    current_position: document.getElementById('d70_current_position').value.trim(),
    current_level: document.getElementById('d70_current_level').value.trim(),
    work_group: document.getElementById('d70_work_group') ? document.getElementById('d70_work_group').value.trim() : '',
    position_no: normPosNo,
    edu_degree: document.getElementById('d70_edu_degree').value.trim(),
    edu_major: document.getElementById('d70_edu_major').value.trim(),
    salary: Number(document.getElementById('d70_salary').value || 0),
    allowance: Number(document.getElementById('d70_allowance').value || 0),
    position_allowance: Number(document.getElementById('d70_position_allowance').value || 0),
    pts_allowance: Number(document.getElementById('d70_pts_allowance').value || 0),
    psr_allowance: Number(document.getElementById('d70_psr_allowance').value || 0),
    house_rent: Number(document.getElementById('d70_house_rent').value || 0),
    child_tuition:
      (document.getElementById('d70_child1_tuition') ? (Number(document.getElementById('d70_child1_tuition').value || 0) || 0) : 0) +
      (document.getElementById('d70_child2_tuition') ? (Number(document.getElementById('d70_child2_tuition').value || 0) || 0) : 0) +
      (document.getElementById('d70_child3_tuition') ? (Number(document.getElementById('d70_child3_tuition').value || 0) || 0) : 0),
    gpf_member: normalizeGpfMemberValue(document.getElementById('d70_gpf_member').value),
    gpf_amount: Number(document.getElementById('d70_gpf_amount').value || 0),
    ch11_allowance: Number(document.getElementById('d70_ch11_allowance').value || 0),
    total_income: Number(document.getElementById('d70_total_income').value || 0),
    coop_member: document.getElementById('d70_coop_member').value.trim(),
    first_appoint_date: stdFirstAppointDate,
    first_position: document.getElementById('d70_first_position').value.trim(),
    first_level: document.getElementById('d70_first_level').value.trim(),
    phone: document.getElementById('d70_phone').value.trim(),
    email: document.getElementById('d70_email').value.trim(),
    child1_school_type: document.getElementById('d70_child1_school_type') ? document.getElementById('d70_child1_school_type').value.trim() : '',
    child1_grade: document.getElementById('d70_child1_grade') ? document.getElementById('d70_child1_grade').value.trim() : '',
    child1_tuition: document.getElementById('d70_child1_tuition') ? (Number(document.getElementById('d70_child1_tuition').value || 0) || 0) : 0,
    child2_school_type: document.getElementById('d70_child2_school_type') ? document.getElementById('d70_child2_school_type').value.trim() : '',
    child2_grade: document.getElementById('d70_child2_grade') ? document.getElementById('d70_child2_grade').value.trim() : '',
    child2_tuition: document.getElementById('d70_child2_tuition') ? (Number(document.getElementById('d70_child2_tuition').value || 0) || 0) : 0,
    child3_school_type: document.getElementById('d70_child3_school_type') ? document.getElementById('d70_child3_school_type').value.trim() : '',
    child3_grade: document.getElementById('d70_child3_grade') ? document.getElementById('d70_child3_grade').value.trim() : '',
    child3_tuition: document.getElementById('d70_child3_tuition') ? (Number(document.getElementById('d70_child3_tuition').value || 0) || 0) : 0,
    employment_status: document.getElementById('d70_employment_status') ? document.getElementById('d70_employment_status').value.trim() : '',
    employment_status_date: document.getElementById('d70_employment_status_date') ? formatThaiDateISO(document.getElementById('d70_employment_status_date').value || '') : '',
    employment_status_note: document.getElementById('d70_employment_status_note') ? document.getElementById('d70_employment_status_note').value.trim() : ''
  };

  if (rec.employment_status && !rec.employment_status_date) {
    rec.employment_status_date = getTodayThaiDateISO();
    const empDtEl = document.getElementById('d70_employment_status_date');
    if (empDtEl) empDtEl.value = rec.employment_status_date;
  }
  if (rec.employment_status) {
    const okSep = confirm(
      `⚠️ ยืนยันการบันทึกสถานะพ้นจากตำแหน่ง "${rec.employment_status}"\n` +
      `ของ "${rec.fullname || rec.cid}" (วันที่มีผล: ${rec.employment_status_date}) หรือไม่?\n\n` +
      `• ระบบจะซิงก์ปลดผู้ครองตำแหน่งออกจากเมนู วางแผนเปลี่ยนกรอบอัตรากำลัง (Manpower Framework - 133 รพ.สต.) เป็น [อัตราว่าง] อัตโนมัติ\n` +
      `• บันทึกประวัติ change_date_X, ซิงก์ tbmain และแสดงป้ายสถานะในตาราง data70`
    );
    if (!okSep) return;
  }

  for (let i = 1; i <= 14; i++) {
    const dEl = document.getElementById(`d70_change_date_${i}`);
    const pEl = document.getElementById(`d70_change_pos_${i}`);
    const lEl = document.getElementById(`d70_change_level_${i}`);
    const stdChgDate = dEl ? formatThaiDateISO(dEl.value) : '';
    if (dEl) dEl.value = stdChgDate;
    rec[`change_date_${i}`] = stdChgDate;
    rec[`change_pos_${i}`] = (pEl && pEl.value.trim()) ? pEl.value.trim() : 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง';
    rec[`change_level_${i}`] = (lEl && lEl.value.trim()) ? lEl.value.trim() : 'ยังไม่ได้ปรับระดับ';
  }
  return rec;
}

async function saveData70Form(e) {
  if (e) e.preventDefault();
  const rec = collectData70FormRecord();
  const loggedInCid = getActiveActorCid();
  const isAdmin = hasData70AdminPermission();

  if (rec.cid.length !== 13) {
    alert('กรุณาตรวจสอบเลขประจำตัวประชาชนให้ครบ 13 หลัก');
    switchData70Tab(1);
    return;
  }
  if (!isAdmin && loggedInCid && rec.cid !== loggedInCid) {
    alert('⛔ ไม่มีสิทธิ์แก้ไขหรือบันทึกข้อมูลของบุคคลอื่น เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  if (!rec.fullname) {
    alert('กรุณากรอกชื่อ-สกุล');
    switchData70Tab(1);
    return;
  }

  // ตรวจสอบความถูกต้องของช่องวันที่ทั้งหมด (รูปแบบ พ.ศ. YYYY-MM-DD)
  const dateValidation = validateAllD70DatesBeforeSave();
  if (!dateValidation.ok) {
    const fi = dateValidation.firstInvalid;
    alert(`ไม่สามารถบันทึกได้ เนื่องจากช่อง "${fi.label}" มีรูปแบบวันที่ไม่ถูกต้อง\n\n${fi.message}`);
    return;
  }

  const btn = document.getElementById('btnSaveData70');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ กำลังตรวจสอบข้อมูลซ้ำและบันทึก...';
  }

  try {
    // ตรวจสอบ เลข 13 หลัก, ชื่อ-สกุล และ เลขตำแหน่งปัจจุบัน ซ้ำกับคนอื่นก่อนบันทึก
    rec.original_cid = d70OriginalCid;
    rec.is_new_record = d70IsNewRecord;
    const dupRes = await triggerD70DuplicateCheck('both');
    if (dupRes && (dupRes.duplicate_cid || dupRes.duplicate_name || dupRes.duplicate_pos_no)) {
      switchData70Tab(1);
      const msgs = [];
      if (dupRes.duplicate_cid) {
        msgs.push(formatConflictPlainText(dupRes.duplicate_cid, `เลขประจำตัวประชาชน 13 หลัก "${rec.cid}" ซ้ำกับข้อมูลที่มีอยู่แล้ว:`));
      }
      if (dupRes.duplicate_name) {
        msgs.push(formatConflictPlainText(dupRes.duplicate_name, `ชื่อ-สกุล "${rec.fullname}" ซ้ำกับบุคลากรอื่นในระบบ:`));
      }
      if (dupRes.duplicate_pos_no) {
        msgs.push(formatConflictPlainText(dupRes.duplicate_pos_no, `เลขตำแหน่งปัจจุบัน "${rec.position_no}" ซ้ำกับบุคลากรอื่นในระบบ:`));
      }
      alert(
        '🚨 แจ้งเตือนหน้างาน: ไม่สามารถบันทึกได้ เนื่องจากพบข้อมูลซ้ำกัน\n\n' +
        msgs.join('\n\n') +
        '\n\n💡 กรุณาติดต่อประสานงานระหว่างทั้ง 2 ท่านตามเบอร์โทรศัพท์ข้างต้น เพื่อตรวจสอบและแก้ไขข้อมูลไปด้วยกัน'
      );
      return;
    }

    const res = await apiPost({
      action: 'save_data70',
      requester_cid: loggedInCid,
      admin_cid: loggedInCid,
      target_cid: rec.cid,
      is_admin_edit_mode: Boolean(isAdmin && d70IsAdminEditMode),
      record: rec
    });
    if (!res || !res.success) {
      if (res && (res.duplicate_cid || res.duplicate_name || res.duplicate_pos_no)) {
        renderD70DuplicateState(res.duplicate_name, res.duplicate_pos_no, res.duplicate_cid);
        switchData70Tab(1);
      }
      alert((res && res.message) || 'ไม่สามารถบันทึกข้อมูลได้');
      return;
    }

    d70OriginalCid = rec.cid;
    d70IsNewRecord = false;
    // ล้างแคชรายงานบุคลากรเพื่อให้ทุกรายงานดึงข้อมูลที่เพิ่งบันทึกใหม่เสมอ
    if (typeof prState !== 'undefined' && prState) {
      prState.data1Loaded = false;
      prState.liveDataLoaded = false;
    }

    // อัปเดต currentMember ในหน้าเว็บทันทีหากเป็นเลข 13 หลักเดียวกับที่ล็อกอินอยู่ (ไม่ต้อง Logout แล้ว Login ใหม่)
    if (typeof currentMember !== 'undefined' && currentMember && String(currentMember.idno).trim() === rec.cid) {
      const sm = res.synced_member || {};
      const combinedPos = sm.nposit || (rec.current_position
        ? (rec.current_level && rec.current_level !== 'ยังไม่ได้เลื่อนระดับ' && rec.current_level !== 'ยังไม่ได้ปรับระดับ' && rec.current_level !== 'ไม่มี'
            ? `${rec.current_position} ${rec.current_level}`.trim()
            : rec.current_position)
        : currentMember.nposit);

      if (rec.fullname) currentMember.nname = sm.nname || rec.fullname;
      if (combinedPos) currentMember.nposit = combinedPos;
      if (rec.hname) {
        currentMember.d70_hname = rec.hname;
        currentMember.hname = rec.hname;
      }
      if (rec.bank_account) currentMember.nobank = rec.bank_account;
      if (rec.phone) currentMember.mbphone = rec.phone.replace(/[^0-9]/g, '');
      if (rec.email) currentMember.email = rec.email;
      if (rec.work_group !== undefined) currentMember.work_group = rec.work_group;
      if (rec.position_no !== undefined) currentMember.position_no = rec.position_no;
      if (typeof populateMemberHeader === 'function') populateMemberHeader();
    }

    const badgeEl = document.getElementById('d70StatusBadge');
    if (badgeEl) {
      badgeEl.textContent = `✅ บันทึกข้อมูลสำเร็จ (ลำดับที่ ${res.seq_no || rec.seq_no || '-'})`;
      badgeEl.style.background = '#dcfce7';
      badgeEl.style.color = '#166534';
    }

    alert('✅ ' + res.message);

    // หากหน้าต่าง Admin เปิดอยู่ ให้รีเฟรชตารางทันที
    const admModal = document.getElementById('adminData70Modal');
    if (admModal && admModal.style.display === 'flex') {
      loadAdminData70List();
    }

    // ซิงก์และรีเฟรชเมนู วางแผนเปลี่ยนกรอบอัตรากำลัง (Manpower Framework - 133 รพ.สต.) ทันที
    if (typeof mfState !== 'undefined' && mfState) {
      mfState.allPersonnel = [];
      const mfModal = document.getElementById('manpowerFrameworkModal');
      if (mfModal && mfModal.style.display === 'flex' && typeof loadManpowerFramework === 'function') {
        loadManpowerFramework(mfState.currentSmlSeq || 1, true);
      }
    }
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการบันทึกข้อมูล: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '💾 บันทึกข้อมูลส่วนบุคคล (data70)';
    }
  }
}

// ============================================================================
// ส่วนที่ 3: หน้าต่างสำหรับ Admin "🗂️ จัดการฐานข้อมูลบุคลากร (data70)"
// ============================================================================
async function openAdminData70Modal() {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  initData70UI();
  const modal = document.getElementById('adminData70Modal');
  if (!modal) return;
  // ปุ่ม "🔐 จัดการสิทธิ์แอดมิน" แสดงเฉพาะ Super Admin (3330100466968) เท่านั้น
  const btnRoles = document.getElementById('btnOpenAdminRolesModal');
  if (btnRoles) {
    btnRoles.style.display = hasData70SuperAdminPermission() ? 'inline-block' : 'none';
  }
  modal.style.display = 'flex';
  await loadAdminData70List();
}

function closeAdminData70Modal() {
  const modal = document.getElementById('adminData70Modal');
  if (modal) modal.style.display = 'none';
}

async function loadAdminData70List() {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    closeAdminData70Modal();
    return;
  }
  const hname = document.getElementById('admD70FilterHosp') ? document.getElementById('admD70FilterHosp').value : '';
  const work_group = document.getElementById('admD70FilterWorkGroup') ? document.getElementById('admD70FilterWorkGroup').value : '';
  const search = document.getElementById('admD70SearchInput') ? document.getElementById('admD70SearchInput').value.trim() : '';
  const tbody = document.getElementById('admD70TableBody');
  const sumEl = document.getElementById('admD70SummaryText');

  if (tbody) {
    tbody.innerHTML = '<tr><td colspan="11" align="center" style="padding:16px; color:#64748b;">⏳ กำลังโหลดข้อมูลบุคลากร (data70)...</td></tr>';
  }

  try {
    const actorCid = getActiveActorCid();
    const res = await apiPost({
      action: 'list_data70',
      requester_cid: actorCid,
      admin_cid: actorCid,
      hname,
      work_group,
      search
    });
    if (!res || !res.success) {
      if (res && res.code === 'FORBIDDEN') {
        alert(res.message || '⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
        closeAdminData70Modal();
        return;
      }
      if (tbody) tbody.innerHTML = `<tr><td colspan="11" align="center" style="color:#dc2626; padding:14px;">${(res && res.message) || 'โหลดข้อมูลไม่สำเร็จ'}</td></tr>`;
      return;
    }

    adminData70List = (res.rows || []).map(standardizeData70RowDates);
    if (sumEl) {
      sumEl.innerHTML = `📊 ข้อมูลในตาราง <code>personnel_data70</code> ทั้งหมด: <b style="color:#1e40af;">${res.total_data70 || 0}</b> คน (แสดงตามตัวกรอง <b style="color:#166534;">${adminData70List.length}</b> คน | สมาชิกใน <code>tbmain</code> ทั้งหมด ${res.total_tbmain || 751} คน)`;
    }

    if (!tbody) return;
    if (adminData70List.length === 0) {
      tbody.innerHTML = '<tr><td colspan="11" align="center" style="padding:16px; color:#64748b;">ไม่พบข้อมูลตามเงื่อนไขที่ค้นหา (สามารถกดปุ่ม "➕ เพิ่ม/แก้ไขบุคลากรจากเลข 13 หลัก" หรือ "📥 นำเข้าไฟล์ Excel (data70)" ได้)</td></tr>';
      return;
    }

    const isSuperAdmin = hasData70SuperAdminPermission();
    tbody.innerHTML = adminData70List.map((r, idx) => {
      const cleanRowCid = String(r.cid || '').replace(/[^0-9]/g, '').trim();
      const incomeNum = Number(r.total_income || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const salNum = Number(r.salary || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const statusBadgeHtml = renderEmploymentStatusBadge(r.employment_status, r.employment_status_date, r.employment_status_note);
      const isSeparatedRow = isSeparatedEmploymentStatus(r.employment_status);
      const rowBgStyle = isSeparatedRow ? 'background:#fef2f2;' : '';
      const deleteBtnHtml = isSuperAdmin
        ? `<button type="button" onclick="deleteAdminData70Row('${cleanRowCid}', '${(r.fullname || '').replace(/['"\\]/g, '')}')" title="ลบข้อมูลบุคลากร (เฉพาะ Super Admin)" style="background:#fee2e2; color:#b91c1c; border:1px solid #fca5a5; padding:4px 7px; border-radius:4px; font-size:12px; cursor:pointer; font-weight:bold; margin-left:3px;">🗑️</button>`
        : '';
      return `
        <tr style="border-bottom:1px solid #e2e8f0; ${rowBgStyle}">
          <td align="center">${r.seq_no || (idx + 1)}</td>
          <td align="center">${r.sml_seq || '-'} (${r.sml_size || '-'})</td>
          <td align="left">${r.hname || '-'}</td>
          <td align="center" style="font-family:Consolas, monospace; font-weight:bold; color:#1e3a8a;">${cleanRowCid || r.cid}</td>
          <td align="left">
            <b>${r.fullname || '-'}</b>${statusBadgeHtml}
          </td>
          <td align="left">${r.current_position || '-'}${r.current_level && r.current_level !== 'ไม่มี' ? ' ' + r.current_level : ''}</td>
          <td align="center"><span style="background:#eff6ff; color:#1e40af; padding:2px 6px; border-radius:4px; font-weight:bold; font-size:11.5px;">${r.work_group || '-'}</span></td>
          <td align="center" style="font-size:12px;">${r.position_no || '-'}</td>
          <td align="right">${salNum}</td>
          <td align="right" style="color:#15803d; font-weight:bold;">${incomeNum}</td>
          <td align="center" style="white-space:nowrap;">
            <button type="button" onclick="openData70Modal('${cleanRowCid}', false, true)" style="background:#2563eb; color:#fff; border:none; padding:4px 8px; border-radius:4px; font-size:12px; cursor:pointer; font-weight:bold;">✏️ แก้ไข</button>${deleteBtnHtml}
          </td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    if (tbody) tbody.innerHTML = `<tr><td colspan="11" align="center" style="color:#dc2626; padding:14px;">เกิดข้อผิดพลาด: ${err.message}</td></tr>`;
  }
}

function promptOpenData70ByCid() {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  const cid = prompt('กรอกเลขประจำตัวประชาชน 13 หลัก ที่ต้องการเพิ่มหรือแก้ไขข้อมูล (ระบบจะดึงข้อมูลจาก tbmain ให้อัตโนมัติหากมี):', '');
  if (!cid) return;
  const cleanCid = cid.replace(/[^0-9]/g, '').trim();
  if (cleanCid.length !== 13) {
    alert('กรุณากรอกเลขประจำตัวประชาชนให้ครบ 13 หลัก');
    return;
  }
  openData70Modal(cleanCid, true, true);
}

function syncAllData70ToTbmain() {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  openPreActionBackupModal({
    title: '⚠️ สำรองข้อมูลก่อนซิงก์ข้อมูลลงใบแจ้งเงินเดือน (tbmain)',
    description: 'ระบบกำลังจะซิงก์ข้อมูลชื่อ-สกุล ตำแหน่ง เลขบัญชี เบอร์โทร และอีเมลจากตาราง <b>personnel_data70</b> ทับลงในตาราง <b>tbmain</b> และ <b>tbdetail</b> ทั้งระบบ แนะนำให้ดาวน์โหลดไฟล์สำรองข้อมูลเก็บไว้ก่อนดำเนินการ',
    reasonLabel: 'สำรองข้อมูลก่อนซิงก์ข้อมูลลง tbmain',
    proceedText: '🔄 ยืนยันซิงก์ข้อมูลลง tbmain',
    onProceed: executeSyncAllData70ToTbmain
  });
}

async function executeSyncAllData70ToTbmain() {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  const btn = document.getElementById('btnSyncAllD70ToMain');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ กำลังซิงก์ข้อมูลทั้งหมดลง tbmain...';
  }
  try {
    const actorCid = getActiveActorCid();
    const res = await apiPost({ action: 'sync_all_data70_to_tbmain', requester_cid: actorCid, admin_cid: actorCid });
    if (res && res.success) {
      alert('✅ ' + res.message);
    } else {
      alert((res && res.message) || 'ซิงก์ข้อมูลไม่สำเร็จ');
    }
  } catch (err) {
    alert('เกิดข้อผิดพลาด: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🔄 ซิงก์ข้อมูลทั้งหมดลงใบแจ้งเงินเดือน (tbmain)';
    }
  }
}

async function deleteAdminData70Row(cid, fullname) {
  if (!hasData70SuperAdminPermission()) {
    alert('⛔ เฉพาะ Super Admin เท่านั้นที่มีสิทธิ์ลบข้อมูลบุคลากร');
    return;
  }
  if (!confirm(`ยืนยันการลบข้อมูล data70 ของ "${fullname || cid}" (เลข 13 หลัก: ${cid}) หรือไม่?`)) return;
  try {
    const actorCid = getActiveActorCid();
    const res = await apiPost({ action: 'delete_data70', cid, requester_cid: actorCid, admin_cid: actorCid });
    if (res && res.success) {
      await loadAdminData70List();
    } else {
      alert((res && res.message) || 'ลบข้อมูลไม่สำเร็จ');
    }
  } catch (err) {
    alert('เกิดข้อผิดพลาด: ' + err.message);
  }
}

// ============================================================================
// ส่งออกไฟล์ Excel (.xlsx) และ CSV (.csv) ตามโครงสร้างชีต data70 (72/73 คอลัมน์)
// รักษาเลข 13 หลัก (cid) และเลขบัญชี (bank_account) เป็น Text ไม่ให้เพี้ยนเป็น E+12
// ============================================================================
function formatPositionNoForExcel(rawVal) {
  return String(rawVal ?? '').replace(/-/g, '').replace(/\s+/g, '').trim();
}

async function exportData70Excel() {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  if (typeof XLSX === 'undefined') {
    alert('ไม่พบไลบรารี SheetJS (XLSX) กรุณารีเฟรชหน้าเว็บแล้วลองใหม่');
    return;
  }
  // รีเฟรชข้อมูลล่าสุดจากฐานข้อมูล personnel_data70 ก่อนส่งออกทุกครั้ง
  await loadAdminData70List();
  if (!adminData70List || adminData70List.length === 0) {
    alert('ยังไม่มีข้อมูลสำหรับส่งออก กรุณาโหลดข้อมูลก่อน');
    return;
  }

  const headers = DATA70_EXPORT_COLUMNS.map(c => c.header);
  const aoa = [headers];

  adminData70List.forEach((row, idx) => {
    const rArr = DATA70_EXPORT_COLUMNS.map(col => {
      let val = row[col.key];
      if (col.key === 'seq_no' && (!val || Number(val) === 0)) val = idx + 1;
      if (col.key === 'gpf_member') return normalizeGpfMemberValue(val);
      if (col.key === 'position_no') return formatPositionNoForExcel(val);
      if (col.isDate) {
        return formatThaiDateISO(val);
      }
      if (col.isText) {
        return String(val ?? '').trim();
      }
      if (col.isNum) {
        const n = Number(String(val ?? 0).replace(/,/g, ''));
        return Number.isFinite(n) ? n : 0;
      }
      return String(val ?? '').trim();
    });
    aoa.push(rArr);
  });

  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // บังคับคอลัมน์ที่เป็น isText หรือ isDate ให้เป็นชนิด String ('s') เพื่อป้องกัน E+12 และไม่ให้ Excel แปลง พ.ศ. YYYY-MM-DD เพี้ยน
  const textColIndices = DATA70_EXPORT_COLUMNS
    .map((col, idx) => ((col.isText || col.isDate) ? idx : -1))
    .filter(idx => idx >= 0);
  for (let r = 1; r < aoa.length; r++) {
    for (const cIdx of textColIndices) {
      const cellRef = XLSX.utils.encode_cell({ r, c: cIdx });
      const val = String(aoa[r][cIdx] ?? '');
      ws[cellRef] = { t: 's', v: val, z: '@' };
    }
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'data70');
  const today = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `personnel_data70_${today}.xlsx`);
}

async function exportData70Csv() {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  // รีเฟรชข้อมูลล่าสุดจากฐานข้อมูล personnel_data70 ก่อนส่งออกทุกครั้ง
  await loadAdminData70List();
  if (!adminData70List || adminData70List.length === 0) {
    alert('ยังไม่มีข้อมูลสำหรับส่งออก กรุณาโหลดข้อมูลก่อน');
    return;
  }

  const escCsv = (val, forceText) => {
    const s = String(val ?? '').trim();
    if (forceText && /^\d{10,}$/.test(s)) {
      // ใช้ ="3330100466968" หรือใส่ Tab/String เพื่อไม่ให้ Excel แปลงเป็น E+12 เมื่อดับเบิลคลิกเปิด CSV
      return `="${s}"`;
    }
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines = [];
  lines.push(DATA70_EXPORT_COLUMNS.map(c => escCsv(c.header, false)).join(','));

  adminData70List.forEach((row, idx) => {
    const vals = DATA70_EXPORT_COLUMNS.map(col => {
      let val = row[col.key];
      if (col.key === 'seq_no' && (!val || Number(val) === 0)) val = idx + 1;
      if (col.key === 'gpf_member') val = normalizeGpfMemberValue(val);
      if (col.key === 'position_no') val = formatPositionNoForExcel(val);
      if (col.isDate) {
        return escCsv(formatThaiDateISO(val), false);
      }
      if (col.isNum) {
        const n = Number(String(val ?? 0).replace(/,/g, ''));
        return Number.isFinite(n) ? (Number.isInteger(n) ? String(n) : n.toFixed(2)) : '0';
      }
      return escCsv(val, Boolean(col.isText));
    });
    lines.push(vals.join(','));
  });

  // ใส่ UTF-8 BOM (\uFEFF) เพื่อให้เปิดใน Microsoft Excel ภาษาไทยไม่ต่างดาว
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `personnel_data70_${today}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ============================================================================
// นำเข้าไฟล์ Excel / CSV (data70 ครบทุกคอลัมน์)
// ============================================================================
function cleanExcelTextValue(val) {
  let s = String(val ?? '').trim();
  // กรณีสูตร ="3330100466968" จาก CSV
  if (s.startsWith('="') && s.endsWith('"')) {
    s = s.slice(2, -1);
  }
  return s;
}

function buildImportSelectOptionsHtml(items, currentVal, placeholder) {
  const cur = String(currentVal || '').trim();
  const esc = (s) => String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  let html = placeholder ? `<option value="">${esc(placeholder)}</option>` : '';
  let found = false;
  for (const it of items) {
    const selected = it === cur ? ' selected' : '';
    if (selected) found = true;
    html += `<option value="${esc(it)}"${selected}>${esc(it)}</option>`;
  }
  if (cur && !found) {
    html += `<option value="${esc(cur)}" selected>${esc(cur)} (นอกรายการ)</option>`;
  }
  return html;
}

function onImportData70FieldChange(rowIdx, field, value) {
  if (!parsedImportData70Rows || !parsedImportData70Rows[rowIdx]) return;
  parsedImportData70Rows[rowIdx][field] = String(value || '').trim();
}

function renderData70ImportPreviewTable(rows) {
  if (!rows || rows.length === 0) return '';
  const esc = (s) => String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  const maxShow = Math.min(rows.length, 100);
  const trs = [];
  for (let i = 0; i < maxShow; i++) {
    const r = rows[i];
    const childDetails = [];
    for (let c = 1; c <= 3; c++) {
      const st = r[`child${c}_school_type`];
      const gr = r[`child${c}_grade`];
      const amt = Number(r[`child${c}_tuition`] || 0);
      if (st || gr || amt > 0) {
        childDetails.push(`คนที่${c}: ${esc(st || '-')} / ${esc(gr || '-')} (${amt.toLocaleString('th-TH')} บ.)`);
      }
    }
    const childSummaryHtml = childDetails.length > 0
      ? `<div style="font-size:11px; color:#0f766e;">${childDetails.join('<br>')}</div>`
      : `<span style="color:#94a3b8; font-size:11px;">-</span>`;
    trs.push(`
      <tr style="border-bottom:1px solid #e2e8f0;">
        <td align="center">${i + 1}</td>
        <td align="center" style="font-family:Consolas, monospace;">${esc(r.cid)}</td>
        <td align="left"><b>${esc(r.fullname || '-')}</b></td>
        <td align="center" style="font-family:Consolas, monospace; white-space:nowrap;">${esc(formatThaiDateISO(r.birth_date) || '-')}</td>
        <td align="center" style="font-family:Consolas, monospace; white-space:nowrap;">${esc(formatThaiDateISO(r.transfer_date) || '-')}</td>
        <td>
          <select onchange="onImportData70FieldChange(${i}, 'current_position', this.value)" style="width:100%; min-width:155px; padding:3px 4px; font-size:11.5px; border:1px solid #94a3b8; border-radius:4px;">
            ${buildImportSelectOptionsHtml(DATA70_POSITIONS, r.current_position, '-- เลือกตำแหน่ง --')}
          </select>
        </td>
        <td>
          <select onchange="onImportData70FieldChange(${i}, 'current_level', this.value)" style="width:100%; min-width:110px; padding:3px 4px; font-size:11.5px; border:1px solid #94a3b8; border-radius:4px;">
            ${buildImportSelectOptionsHtml(DATA70_LEVELS, r.current_level, '-- เลือกระดับ --')}
          </select>
        </td>
        <td align="right" style="font-weight:bold; color:#0f766e;">${Number(r.child_tuition || 0).toLocaleString('th-TH')}</td>
        <td align="left">${childSummaryHtml}</td>
      </tr>
    `);
  }
  const moreNote = rows.length > maxShow
    ? `<div style="font-size:11.5px; color:#64748b; padding:4px 6px;">* แสดงตัวอย่าง ${maxShow} รายการแรก จากทั้งหมด ${rows.length} รายการ (ระบบจะนำเข้าครบทั้ง ${rows.length} รายการ)</div>`
    : '';
  return `
    <div style="margin-top:8px;">
      <div style="font-size:12px; font-weight:bold; color:#1e3a8a; margin-bottom:4px;">
        📋 ตรวจสอบข้อมูลก่อนนำเข้า (วันที่แปลงเป็น พ.ศ. YYYY-MM-DD อัตโนมัติ และปรับแก้ตำแหน่ง/ระดับได้ทันที):
      </div>
      <div style="max-height:220px; overflow:auto; border:1px solid #cbd5e1; border-radius:4px; background:#fff;">
        <table width="100%" border="1" cellpadding="4" cellspacing="0" style="border-collapse:collapse; font-size:12px;">
          <thead style="background:#f1f5f9; position:sticky; top:0;">
            <tr>
              <th width="36">#</th>
              <th width="105">เลข 13 หลัก</th>
              <th>ชื่อ-สกุล</th>
              <th width="86">วันเกิด (พ.ศ.)</th>
              <th width="90">วันย้าย/บรรจุ</th>
              <th>ตำแหน่งปัจจุบัน</th>
              <th>ระดับปัจจุบัน</th>
              <th width="85">ค่าเล่าเรียนรวม</th>
              <th>รายละเอียดบุตร 1–3</th>
            </tr>
          </thead>
          <tbody>${trs.join('')}</tbody>
        </table>
      </div>
      ${moreNote}
    </div>
  `;
}

let parsedImportFileName = '';

function handleData70FileSelect(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  parsedImportFileName = file.name || '';
  if (typeof XLSX === 'undefined') {
    alert('ไม่พบไลบรารีอ่านไฟล์ Excel กรุณารีเฟรชหน้าเว็บ');
    return;
  }

  const reader = new FileReader();
  reader.onload = function (evt) {
    try {
      const data = new Uint8Array(evt.target.result);
      const wb = XLSX.read(data, { type: 'array', raw: false });
      // เลือกชีตชื่อ data70 ก่อน ถ้าไม่มีใช้ชีตแรก
      const sheetName = wb.SheetNames.find(n => n.toLowerCase().includes('data70')) || wb.SheetNames[0];
      const ws = wb.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false });

      parsedImportData70Rows = [];
      let startRow = 1;
      let hasWorkGroupCol = true; // โครงสร้างใหม่มี "กลุ่มงาน" ที่คอลัมน์ index 11 (หลังระดับปัจจุบัน)
      let headerRowCells = [];

      // ค้นหาแถว Header ที่มีคำว่า "13หลัก" หรือ "ชื่อ-สกุล" หรือ "ลำดับsml"
      for (let r = 0; r < Math.min(10, rows.length); r++) {
        const rowCells = (rows[r] || []).map(c => String(c || '').trim());
        const rowStr = rowCells.join(' ');
        if (rowStr.includes('13หลัก') || rowStr.includes('ลำดับsml') || rowStr.includes('ชื่อ-สกุล')) {
          startRow = r + 1;
          headerRowCells = rowCells;
          hasWorkGroupCol = rowCells.some(c => c.includes('กลุ่มงาน'));
          break;
        }
      }

      const findColIdxByHeader = (patterns, fallbackIdx) => {
        if (headerRowCells.length > 0) {
          for (let c = 0; c < headerRowCells.length; c++) {
            const norm = headerRowCells[c].replace(/\s+/g, '').toLowerCase();
            for (const p of patterns) {
              if (norm === p.replace(/\s+/g, '').toLowerCase()) return c;
            }
          }
        }
        return fallbackIdx;
      };

      const shift = hasWorkGroupCol ? 1 : 0;
      const childColIdx = {
        c1_st: findColIdxByHeader(['ประเภทสถานศึกษา 1', 'ประเภทสถานศึกษา1', 'child1_school_type'], 73 + shift),
        c1_gr: findColIdxByHeader(['ระดับชั้น 1', 'ระดับชั้น1', 'child1_grade'], 74 + shift),
        c1_amt: findColIdxByHeader(['จำนวนเงิน 1', 'จำนวนเงิน1', 'child1_tuition'], 75 + shift),
        c2_st: findColIdxByHeader(['ประเภทสถานศึกษา 2', 'ประเภทสถานศึกษา2', 'child2_school_type'], 76 + shift),
        c2_gr: findColIdxByHeader(['ระดับชั้น 2', 'ระดับชั้น2', 'child2_grade'], 77 + shift),
        c2_amt: findColIdxByHeader(['จำนวนเงิน 2', 'จำนวนเงิน2', 'child2_tuition'], 78 + shift),
        c3_st: findColIdxByHeader(['ประเภทสถานศึกษา 3', 'ประเภทสถานศึกษา3', 'child3_school_type'], 79 + shift),
        c3_gr: findColIdxByHeader(['ระดับชั้น 3', 'ระดับชั้น3', 'child3_grade'], 80 + shift),
        c3_amt: findColIdxByHeader(['จำนวนเงิน 3', 'จำนวนเงิน3', 'child3_tuition'], 81 + shift)
      };

      // เตรียม Map ตรวจสอบ เลข 13 หลัก, ชื่อ-สกุล และ เลขตำแหน่งปัจจุบัน ซ้ำกับคนอื่น พร้อมเบอร์โทรติดต่อ
      const seenCidInFileMap = new Map();
      const seenNameMap = new Map();
      const seenPosNoMap = new Map();
      for (const ex of (adminData70List || [])) {
        const eCid = String(ex.cid || '').trim();
        const eName = normalizeFullnameSpaces(ex.fullname);
        const ePos = normalizeFullnameSpaces(ex.position_no);
        const ePhone = String(ex.phone || '').trim();
        const info = { cid: eCid, fullname: eName, hname: ex.hname || '', position_no: ePos, phone: ePhone };
        if (eName) seenNameMap.set(eName, info);
        if (ePos && ePos !== '-' && ePos !== 'ไม่มี') {
          seenPosNoMap.set(ePos, info);
        }
      }

      const duplicateWarnings = [];

      for (let r = startRow; r < rows.length; r++) {
        const row = rows[r];
        if (!row || row.length < 5) continue;

        const rawCid = cleanExcelTextValue(row[4]);
        const cid = rawCid.replace(/[^0-9]/g, '');
        if (cid.length !== 13) continue;

        const hname = cleanExcelTextValue(row[2]);
        const matchedHosp = DATA70_HOSPITALS.find(h => h.hname === hname);

        const normFullname = normalizeFullnameSpaces(cleanExcelTextValue(row[6]));
        const workGroupVal = hasWorkGroupCol ? cleanExcelTextValue(row[11]) : '';
        const normPosNo = normalizeFullnameSpaces(cleanExcelTextValue(row[11 + shift]));
        const rowPhone = cleanExcelTextValue(row[71 + shift]);

        // 1. ตรวจสอบเลข 13 หลักซ้ำในไฟล์เดียวกัน
        if (seenCidInFileMap.has(cid)) {
          const owner = seenCidInFileMap.get(cid);
          duplicateWarnings.push(
            `แถวที่ ${r + 1}: เลข 13 หลัก "${cid}" ของ ${normFullname} (${hname || '-'} | โทร: ${rowPhone || '-'}) ` +
            `ซ้ำกับ ${owner.fullname} (${owner.hname || '-'} | 📞 โทรติดต่อ: ${owner.phone || 'ไม่ระบุ'})`
          );
          continue;
        }

        // 2. ตรวจสอบชื่อ-สกุลซ้ำกับเลข 13 หลักอื่น
        if (normFullname && seenNameMap.has(normFullname)) {
          const owner = seenNameMap.get(normFullname);
          if (owner.cid !== cid) {
            duplicateWarnings.push(
              `แถวที่ ${r + 1}: ชื่อ-สกุล "${normFullname}" (${cid} | ${hname || '-'} | โทร: ${rowPhone || '-'}) ` +
              `ซ้ำกับเลข 13 หลัก ${owner.cid} (${owner.hname || '-'} | 📞 โทรติดต่อ: ${owner.phone || 'ไม่ระบุ'})`
            );
            continue;
          }
        }

        // 3. ตรวจสอบเลขตำแหน่งปัจจุบันซ้ำกับเลข 13 หลักอื่น
        if (normPosNo && normPosNo !== '-' && normPosNo !== 'ไม่มี' && seenPosNoMap.has(normPosNo)) {
          const owner = seenPosNoMap.get(normPosNo);
          if (owner.cid !== cid) {
            duplicateWarnings.push(
              `แถวที่ ${r + 1}: เลขตำแหน่ง "${normPosNo}" ของ ${normFullname} (${cid} | ${hname || '-'} | โทร: ${rowPhone || '-'}) ` +
              `ซ้ำกับ ${owner.fullname} (เลข 13 หลัก: ${owner.cid} | ${owner.hname || '-'} | 📞 โทรติดต่อ: ${owner.phone || 'ไม่ระบุ'})`
            );
            continue;
          }
        }

        const curInfo = { cid, fullname: normFullname, hname, position_no: normPosNo, phone: rowPhone };
        seenCidInFileMap.set(cid, curInfo);
        if (normFullname) seenNameMap.set(normFullname, curInfo);
        if (normPosNo && normPosNo !== '-' && normPosNo !== 'ไม่มี') {
          seenPosNoMap.set(normPosNo, curInfo);
        }

        const parseChildImport = (stIdx, grIdx, amtIdx) => {
          const st = cleanExcelTextValue(row[stIdx]);
          const gr = cleanExcelTextValue(row[grIdx]);
          const rawAmt = cleanExcelTextValue(row[amtIdx]).replace(/,/g, '');
          let amt = 0;
          if (rawAmt !== '') {
            const parsed = Number(rawAmt);
            amt = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
          } else if (st && gr) {
            amt = getChildTuitionRate(st, gr);
          }
          return { st, gr, amt };
        };

        const c1 = parseChildImport(childColIdx.c1_st, childColIdx.c1_gr, childColIdx.c1_amt);
        const c2 = parseChildImport(childColIdx.c2_st, childColIdx.c2_gr, childColIdx.c2_amt);
        const c3 = parseChildImport(childColIdx.c3_st, childColIdx.c3_gr, childColIdx.c3_amt);
        const childrenSum = c1.amt + c2.amt + c3.amt;
        const effectiveChildTuition = childrenSum;

        const salaryVal = Number(cleanExcelTextValue(row[14 + shift]).replace(/,/g, '')) || 0;
        const allowanceVal = Number(cleanExcelTextValue(row[15 + shift]).replace(/,/g, '')) || 0;
        const posAllowanceVal = Number(cleanExcelTextValue(row[16 + shift]).replace(/,/g, '')) || 0;
        const ptsVal = Number(cleanExcelTextValue(row[17 + shift]).replace(/,/g, '')) || 0;
        const psrVal = Number(cleanExcelTextValue(row[18 + shift]).replace(/,/g, '')) || 0;
        const houseRentVal = Number(cleanExcelTextValue(row[19 + shift]).replace(/,/g, '')) || 0;
        const gpfVal = Number(cleanExcelTextValue(row[22 + shift]).replace(/,/g, '')) || 0;
        const ch11Val = Number(cleanExcelTextValue(row[23 + shift]).replace(/,/g, '')) || 0;
        const rawTotalIncome = Number(cleanExcelTextValue(row[24 + shift]).replace(/,/g, '')) || 0;
        const calcIncome = salaryVal + allowanceVal + posAllowanceVal + ptsVal + psrVal + houseRentVal + effectiveChildTuition + gpfVal + ch11Val;

        const rec = {
          seq_no: Number(cleanExcelTextValue(row[0])) || (parsedImportData70Rows.length + 1),
          sml_seq: Number(cleanExcelTextValue(row[1])) || (matchedHosp ? matchedHosp.sml_seq : 0),
          hname: hname,
          sml_size: cleanExcelTextValue(row[3]).toUpperCase() || (matchedHosp ? matchedHosp.sml_size : ''),
          cid: cid,
          bank_account: cleanExcelTextValue(row[5]).replace(/[^0-9]/g, '') || cleanExcelTextValue(row[5]),
          fullname: normFullname,
          birth_date: formatThaiDateISO(cleanExcelTextValue(row[7])),
          transfer_date: formatThaiDateISO(cleanExcelTextValue(row[8])),
          current_position: cleanExcelTextValue(row[9]),
          current_level: cleanExcelTextValue(row[10]),
          work_group: workGroupVal,
          position_no: normPosNo,
          edu_degree: cleanExcelTextValue(row[12 + shift]),
          edu_major: cleanExcelTextValue(row[13 + shift]),
          salary: salaryVal,
          allowance: allowanceVal,
          position_allowance: posAllowanceVal,
          pts_allowance: ptsVal,
          psr_allowance: psrVal,
          house_rent: houseRentVal,
          child_tuition: effectiveChildTuition,
          gpf_member: normalizeGpfMemberValue(cleanExcelTextValue(row[21 + shift])),
          gpf_amount: gpfVal,
          ch11_allowance: ch11Val,
          total_income: rawTotalIncome > 0 ? rawTotalIncome : calcIncome,
          coop_member: cleanExcelTextValue(row[25 + shift]) || 'ไม่ได้เป็นสมาชิกสหกรณ์',
          first_appoint_date: formatThaiDateISO(cleanExcelTextValue(row[26 + shift])),
          first_position: cleanExcelTextValue(row[27 + shift]),
          first_level: cleanExcelTextValue(row[28 + shift]),
          child1_school_type: c1.st,
          child1_grade: c1.gr,
          child1_tuition: c1.amt,
          child2_school_type: c2.st,
          child2_grade: c2.gr,
          child2_tuition: c2.amt,
          child3_school_type: c3.st,
          child3_grade: c3.gr,
          child3_tuition: c3.amt
        };

        for (let i = 1; i <= 14; i++) {
          const baseIdx = (29 + shift) + (i - 1) * 3;
          rec[`change_date_${i}`] = formatThaiDateISO(cleanExcelTextValue(row[baseIdx]));
          rec[`change_pos_${i}`] = cleanExcelTextValue(row[baseIdx + 1]) || 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง';
          rec[`change_level_${i}`] = cleanExcelTextValue(row[baseIdx + 2]) || 'ยังไม่ได้ปรับระดับ';
        }

        rec.phone = cleanExcelTextValue(row[71 + shift]);
        rec.email = cleanExcelTextValue(row[72 + shift]);

        parsedImportData70Rows.push(rec);
      }

      const infoEl = document.getElementById('admD70ImportStatus');
      const btnConfirm = document.getElementById('btnConfirmImportD70');
      if (infoEl) {
        infoEl.style.display = 'block';
        let html = `✅ อ่านไฟล์ <b>"${file.name}"</b> (ชีต <code>${sheetName}</code>) สำเร็จ: พบข้อมูลบุคลากรที่พร้อมนำเข้า จำนวน <b>${parsedImportData70Rows.length}</b> รายการ`;
        if (duplicateWarnings.length > 0) {
          html += `<div style="margin-top:6px; padding:6px 8px; background:#fef2f2; border:1px solid #fca5a5; border-radius:4px; color:#dc2626; font-size:12px;">
            <b>⚠️ พบรายการที่มี ชื่อ-สกุล หรือ เลขตำแหน่งปัจจุบัน ซ้ำกับคนอื่น (${duplicateWarnings.length} รายการ ระบบได้ตัดออกจากการนำเข้า):</b><br>
            ${duplicateWarnings.slice(0, 10).map(w => `• ${w}`).join('<br>')}
          </div>`;
        }
        if (parsedImportData70Rows.length > 0) {
          html += renderData70ImportPreviewTable(parsedImportData70Rows);
        }
        infoEl.innerHTML = html;
      }
      if (btnConfirm) {
        btnConfirm.style.display = parsedImportData70Rows.length > 0 ? 'inline-block' : 'none';
      }
    } catch (err) {
      alert('ไม่สามารถอ่านไฟล์ Excel/CSV ได้: ' + err.message);
    }
  };
  reader.readAsArrayBuffer(file);
}

function confirmImportData70Batch() {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  if (!parsedImportData70Rows || parsedImportData70Rows.length === 0) {
    alert('กรุณาเลือกไฟล์ Excel หรือ CSV ตามรูปแบบ data70 ก่อน');
    return;
  }
  const fileName = parsedImportFileName || 'Excel/CSV';
  openPreActionBackupModal({
    title: '⚠️ สำรองข้อมูลก่อนนำเข้าไฟล์ลงฐานข้อมูล (personnel_data70)',
    description: `กำลังจะนำเข้า/อัปเดตข้อมูลบุคลากรจากไฟล์ <b>"${escAdminHtml(fileName)}"</b> จำนวน <b>${parsedImportData70Rows.length.toLocaleString('th-TH')}</b> รายการลงตาราง <b>personnel_data70</b> และซิงก์ลง <b>tbmain</b> แนะนำให้ดาวน์โหลดไฟล์สำรองข้อมูลก่อนเริ่มนำเข้า`,
    reasonLabel: `สำรองข้อมูลก่อนนำเข้าไฟล์ ${fileName} (${parsedImportData70Rows.length} รายการ)`,
    proceedText: `🚀 ยืนยันนำเข้า ${parsedImportData70Rows.length} รายการ`,
    onProceed: executeImportData70Batch
  });
}

async function executeImportData70Batch() {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  if (!parsedImportData70Rows || parsedImportData70Rows.length === 0) {
    alert('กรุณาเลือกไฟล์ Excel หรือ CSV ตามรูปแบบ data70 ก่อน');
    return;
  }

  const btn = document.getElementById('btnConfirmImportD70');
  if (btn) {
    btn.disabled = true;
    btn.textContent = `⏳ กำลังนำเข้า ${parsedImportData70Rows.length} รายการ...`;
  }

  try {
    let totalImported = 0;
    let totalSynced = 0;
    let totalSkipped = 0;
    const chunkSize = 50;
    const totalChunks = Math.max(1, Math.ceil(parsedImportData70Rows.length / chunkSize));
    const actorCid = getActiveActorCid();
    const fileInput = document.getElementById('admD70ImportFile');
    const fileName = parsedImportFileName || (fileInput && fileInput.files && fileInput.files[0] ? fileInput.files[0].name : 'Excel/CSV');

    for (let i = 0; i < parsedImportData70Rows.length; i += chunkSize) {
      const chunkIndex = Math.floor(i / chunkSize) + 1;
      const chunk = parsedImportData70Rows.slice(i, i + chunkSize);
      const res = await apiPost({
        action: 'import_data70_batch',
        requester_cid: actorCid,
        admin_cid: actorCid,
        file_name: fileName,
        chunk_index: chunkIndex,
        total_chunks: totalChunks,
        total_imported_so_far: totalImported,
        total_synced_so_far: totalSynced,
        total_skipped_so_far: totalSkipped,
        items: chunk
      });
      if (!res || !res.success) {
        throw new Error((res && res.message) || 'นำเข้าข้อมูลไม่สำเร็จ');
      }
      totalImported += Number(res.imported_count || 0);
      totalSynced += Number(res.synced_main_count || 0);
      totalSkipped += Array.isArray(res.skipped_duplicates) ? res.skipped_duplicates.length : 0;
    }

    alert(`✅ นำเข้าข้อมูลบุคลากร (data70) ลงฐานข้อมูลสำเร็จ!\n\n• นำเข้า/อัปเดตข้อมูลบุคลากร: ${totalImported} คน\n• ซิงก์เบอร์โทรศัพท์และอีเมลลงตาราง tbmain: ${totalSynced} คน`);
    const infoEl = document.getElementById('admD70ImportStatus');
    if (infoEl) infoEl.style.display = 'none';
    if (btn) btn.style.display = 'none';
    await loadAdminData70List();
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการนำเข้า: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🚀 ยืนยันนำเข้าข้อมูลลงฐานข้อมูล personnel_data70';
    }
  }
}

// ============================================================================
// ส่วนที่ 4: หน้าต่างจัดการสิทธิ์แอดมิน (🔐 จัดการสิทธิ์แอดมิน - admin_users)
// เฉพาะ Super Admin (3330100466968) เท่านั้น
// ============================================================================
let adminRoleLookupTimer = null;

function escAdminHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function openAdminRolesModal() {
  if (!hasData70SuperAdminPermission()) {
    alert('⛔ เฉพาะ Super Admin (3330100466968) เท่านั้นที่มีสิทธิ์จัดการสิทธิ์ผู้ดูแลระบบ');
    return;
  }
  const modal = document.getElementById('adminRolesModal');
  if (!modal) return;
  const cidInput = document.getElementById('adminRoleCidInput');
  const nameInput = document.getElementById('adminRoleFullnameInput');
  const previewEl = document.getElementById('adminRoleLookupPreview');
  if (cidInput) cidInput.value = '';
  if (nameInput) nameInput.value = '';
  if (previewEl) {
    previewEl.style.display = 'none';
    previewEl.innerHTML = '';
  }
  modal.style.display = 'flex';
  await loadAdminRolesList();
}

function closeAdminRolesModal() {
  const modal = document.getElementById('adminRolesModal');
  if (modal) modal.style.display = 'none';
}

function onAdminRoleCidInput(e) {
  const el = e && e.target ? e.target : document.getElementById('adminRoleCidInput');
  if (!el) return;
  const clean = el.value.replace(/[^0-9]/g, '').slice(0, 13);
  if (el.value !== clean) el.value = clean;

  const previewEl = document.getElementById('adminRoleLookupPreview');
  const nameInput = document.getElementById('adminRoleFullnameInput');
  if (adminRoleLookupTimer) clearTimeout(adminRoleLookupTimer);

  if (clean.length < 13) {
    if (previewEl) previewEl.style.display = 'none';
    if (nameInput) nameInput.value = '';
    return;
  }

  adminRoleLookupTimer = setTimeout(() => {
    lookupMemberForAdminRole();
  }, 150);
}

async function lookupMemberForAdminRole() {
  if (!hasData70SuperAdminPermission()) {
    alert('⛔ เฉพาะ Super Admin (3330100466968) เท่านั้นที่มีสิทธิ์จัดการสิทธิ์ผู้ดูแลระบบ');
    return;
  }
  const cidInput = document.getElementById('adminRoleCidInput');
  const nameInput = document.getElementById('adminRoleFullnameInput');
  const previewEl = document.getElementById('adminRoleLookupPreview');
  const cid = cidInput ? cidInput.value.replace(/[^0-9]/g, '').trim() : '';

  if (cid.length !== 13) {
    alert('กรุณากรอกเลขประจำตัวประชาชนให้ครบ 13 หลัก');
    return;
  }

  if (previewEl) {
    previewEl.style.display = 'block';
    previewEl.style.background = '#fef9c3';
    previewEl.style.border = '1px solid #fde047';
    previewEl.style.color = '#854d0e';
    previewEl.innerHTML = '⏳ กำลังค้นหาข้อมูลบุคลากรจากฐานข้อมูล...';
  }

  try {
    const actorCid = getActiveActorCid();
    const res = await apiPost({
      action: 'lookup_member_by_cid',
      requester_cid: actorCid,
      admin_cid: actorCid,
      cid
    });
    if (!res || !res.success) {
      if (previewEl) {
        previewEl.style.background = '#fef2f2';
        previewEl.style.border = '1px solid #fca5a5';
        previewEl.style.color = '#b91c1c';
        previewEl.innerHTML = `❌ ${escAdminHtml((res && res.message) || 'ไม่สามารถค้นหาข้อมูลได้')}`;
      }
      return;
    }

    const m = res.member || {};
    if (res.found && m.fullname) {
      if (nameInput) nameInput.value = m.fullname;
      if (m.is_already_admin) {
        const badge = m.is_super_admin ? '👑 Super Admin หลัก' : '🛡️ Admin';
        if (previewEl) {
          previewEl.style.background = '#eff6ff';
          previewEl.style.border = '1px solid #93c5fd';
          previewEl.style.color = '#1e40af';
          previewEl.innerHTML = `ℹ️ พบข้อมูล: <b>${escAdminHtml(m.fullname)}</b> ${m.position ? `(${escAdminHtml(m.position)})` : ''} ${m.hname ? `— ${escAdminHtml(m.hname)}` : ''} | สถานะปัจจุบัน: <b>${badge} อยู่แล้ว</b>`;
        }
      } else {
        if (previewEl) {
          previewEl.style.background = '#f0fdf4';
          previewEl.style.border = '1px solid #86efac';
          previewEl.style.color = '#166534';
          previewEl.innerHTML = `✅ พบข้อมูลในฐานระบบ: <b>${escAdminHtml(m.fullname)}</b> ${m.position ? `(${escAdminHtml(m.position)})` : ''} ${m.hname ? `— ${escAdminHtml(m.hname)}` : ''}`;
        }
      }
    } else {
      if (nameInput) nameInput.value = '';
      if (previewEl) {
        previewEl.style.background = '#fff7ed';
        previewEl.style.border = '1px solid #fdba74';
        previewEl.style.color = '#9a3412';
        previewEl.innerHTML = `⚠️ ไม่พบเลข 13 หลัก <code>${escAdminHtml(cid)}</code> ในตาราง tbmain / personnel_data70 (หากต้องการมอบสิทธิ์ให้กรอกชื่อ-สกุลด้วยตนเองก่อนกดเพิ่ม)`;
      }
    }
  } catch (err) {
    if (previewEl) {
      previewEl.style.background = '#fef2f2';
      previewEl.style.border = '1px solid #fca5a5';
      previewEl.style.color = '#b91c1c';
      previewEl.innerHTML = `❌ เกิดข้อผิดพลาดในการค้นหา: ${escAdminHtml(err.message)}`;
    }
  }
}

let adminRolesCacheRows = [];

async function loadAdminRolesList() {
  if (!hasData70SuperAdminPermission()) {
    alert('⛔ เฉพาะ Super Admin (3330100466968) เท่านั้นที่มีสิทธิ์จัดการสิทธิ์ผู้ดูแลระบบ');
    closeAdminRolesModal();
    return;
  }
  const tbody = document.getElementById('adminRolesTableBody');
  const countEl = document.getElementById('adminRolesCount');
  if (tbody) {
    tbody.innerHTML = '<tr><td colspan="6" align="center" style="padding:14px; color:#64748b;">⏳ กำลังโหลดรายชื่อผู้ดูแลระบบ...</td></tr>';
  }

  try {
    const actorCid = getActiveActorCid();
    const res = await apiPost({
      action: 'list_admin_users',
      requester_cid: actorCid,
      admin_cid: actorCid
    });
    if (!res || !res.success) {
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="6" align="center" style="padding:14px; color:#dc2626;">${escAdminHtml((res && res.message) || 'โหลดรายชื่อไม่สำเร็จ')}</td></tr>`;
      }
      return;
    }

    const rows = res.rows || [];
    adminRolesCacheRows = rows;
    if (countEl) countEl.textContent = String(rows.length);

    if (!tbody) return;
    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" align="center" style="padding:14px; color:#64748b;">ยังไม่มีรายชื่อผู้ดูแลระบบ</td></tr>';
      return;
    }

    tbody.innerHTML = rows.map((r, idx) => {
      const isRoot = Boolean(r.cid === '3330100466968');
      const roleBadge = isRoot
        ? '<span style="background:#fef3c7; color:#92400e; border:1px solid #f59e0b; padding:3px 8px; border-radius:12px; font-weight:bold; font-size:11.5px; white-space:nowrap;">👑 Super Admin หลัก</span>'
        : '<span style="background:#dcfce7; color:#166534; border:1px solid #86efac; padding:3px 8px; border-radius:12px; font-weight:bold; font-size:11.5px; white-space:nowrap;">🛡️ Admin</span>';

      const subInfo = [r.position, r.hname].filter(Boolean).join(' • ');
      const actionCell = isRoot
        ? '<span style="color:#64748b; font-size:11.5px; font-weight:bold;">🔒 สิทธิ์หลัก (ลบไม่ได้)</span>'
        : `<button type="button" onclick="removeAdminRoleUser('${escAdminHtml(r.cid)}', '${escAdminHtml((r.fullname || '').replace(/'/g, ''))}')" style="background:#fee2e2; color:#b91c1c; border:1px solid #fca5a5; padding:4px 9px; border-radius:4px; font-size:12px; cursor:pointer; font-weight:bold;">🗑️ ลบสิทธิ์</button>`;

      return `
        <tr style="border-bottom:1px solid #e2e8f0; ${isRoot ? 'background:#fffbeb;' : ''}">
          <td align="center">${idx + 1}</td>
          <td align="center" style="font-family:Consolas, monospace; font-weight:bold; color:#1e3a8a;">${escAdminHtml(r.cid)}</td>
          <td align="left">
            <b>${escAdminHtml(r.fullname || '-')}</b>
            ${subInfo ? `<div style="font-size:11.5px; color:#64748b; margin-top:2px;">${escAdminHtml(subInfo)}</div>` : ''}
          </td>
          <td align="center">${roleBadge}</td>
          <td align="center" style="font-size:11.5px; color:#475569;">
            <div>${escAdminHtml(r.granted_by_name || r.granted_by || '-')}</div>
            <div style="color:#94a3b8; font-size:11px;">${escAdminHtml(r.created_at || '')}</div>
          </td>
          <td align="center">${actionCell}</td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="6" align="center" style="padding:14px; color:#dc2626;">เกิดข้อผิดพลาด: ${escAdminHtml(err.message)}</td></tr>`;
    }
  }
}

async function exportAdminRolesExcel() {
  if (!hasData70SuperAdminPermission()) {
    alert('⛔ เฉพาะ Super Admin (3330100466968) เท่านั้นที่มีสิทธิ์ส่งออกรายชื่อผู้ดูแลระบบ');
    return;
  }
  if (typeof XLSX === 'undefined') {
    alert('ไม่พบไลบรารี SheetJS (XLSX) กรุณารีเฟรชหน้าเว็บ');
    return;
  }

  const btn = document.getElementById('btnExportAdminRolesExcel');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ กำลังสร้างไฟล์ Excel...';
  }

  try {
    let rows = Array.isArray(adminRolesCacheRows) && adminRolesCacheRows.length > 0 ? adminRolesCacheRows : [];
    // ดึงข้อมูลล่าสุดจากฐานข้อมูลทุกครั้งเพื่อความแม่นยำ 100%
    const actorCid = getActiveActorCid();
    const res = await apiPost({
      action: 'list_admin_users',
      requester_cid: actorCid,
      admin_cid: actorCid
    });
    if (res && res.success && Array.isArray(res.rows)) {
      rows = res.rows;
      adminRolesCacheRows = rows;
    }
    if (rows.length === 0) {
      alert('ยังไม่มีรายชื่อผู้ดูแลระบบสำหรับส่งออก');
      return;
    }

    const fmtBeDt = (raw) => {
      const s = String(raw || '').trim();
      const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{2}:\d{2}:\d{2}))?/);
      if (!m) return s || '-';
      return `${m[3]}/${m[2]}/${Number(m[1]) + 543}${m[4] ? ' ' + m[4] : ''}`;
    };

    const nowTh = new Date(Date.now() + (7 * 60 * 60 * 1000));
    const beYr = nowTh.getUTCFullYear() + 543;
    const mo = String(nowTh.getUTCMonth() + 1).padStart(2, '0');
    const dy = String(nowTh.getUTCDate()).padStart(2, '0');
    const hh = String(nowTh.getUTCHours()).padStart(2, '0');
    const mm = String(nowTh.getUTCMinutes()).padStart(2, '0');
    const exportTimeBe = `${dy}/${mo}/${beYr} ${hh}:${mm} น.`;

    const superCnt = rows.filter((r) => r.cid === '3330100466968' || r.role === 'super_admin').length;
    const adminCnt = rows.length - superCnt;

    const aoa = [
      ['รายชื่อผู้ดูแลระบบ (Admin) — เว็บไซต์แจ้งเงินเดือนออนไลน์ อบจ.ศรีสะเกษ (sisaket-payslip.pages.dev)'],
      [`ข้อมูล ณ วันที่ ${exportTimeBe} | รวมทั้งหมด ${rows.length} คน (Super Admin ${superCnt} คน, Admin ${adminCnt} คน)`],
      [
        'ลำดับ',
        'เลขประจำตัวประชาชน 13 หลัก',
        'ชื่อ - สกุล',
        'ระดับสิทธิ์',
        'ตำแหน่ง / ระดับ',
        'กลุ่มงาน',
        'ลำดับ/ขนาด รพ.สต.',
        'สังกัด รพ.สต.',
        'เบอร์โทรศัพท์',
        'อีเมล',
        'ผู้ให้สิทธิ์',
        'วันที่/เวลาที่เพิ่มสิทธิ์ (พ.ศ.)'
      ]
    ];

    rows.forEach((r, idx) => {
      const isRoot = Boolean(r.cid === '3330100466968' || r.role === 'super_admin');
      const smlInfo = Number(r.sml_seq || 0) > 0 ? `${r.sml_seq} (${r.sml_size || '-'})` : '-';
      aoa.push([
        idx + 1,
        String(r.cid || '').trim(),
        r.fullname || '-',
        isRoot ? 'Super Admin (หลัก)' : 'Admin',
        r.position || '-',
        r.work_group || '-',
        smlInfo,
        r.hname || '-',
        String(r.phone || '-'),
        r.email || '-',
        r.granted_by_name || r.granted_by || '-',
        fmtBeDt(r.created_at)
      ]);
    });

    aoa.push([`รวมผู้ดูแลระบบทั้งหมด ${rows.length} คน (Super Admin ${superCnt} คน / Admin ${adminCnt} คน)`]);

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    // บังคับคอลัมน์เลข 13 หลัก (B) และเบอร์โทร (I) เป็น Text เพื่อไม่ให้ Excel แปลงเป็น E+12
    for (let r = 3; r < 3 + rows.length; r++) {
      const cidRef = XLSX.utils.encode_cell({ r, c: 1 });
      if (ws[cidRef]) { ws[cidRef].t = 's'; ws[cidRef].z = '@'; }
      const phRef = XLSX.utils.encode_cell({ r, c: 8 });
      if (ws[phRef]) { ws[phRef].t = 's'; ws[phRef].z = '@'; }
    }
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 11 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 11 } },
      { s: { r: 3 + rows.length, c: 0 }, e: { r: 3 + rows.length, c: 11 } }
    ];
    ws['!cols'] = [
      { wch: 7 }, { wch: 20 }, { wch: 28 }, { wch: 20 }, { wch: 30 }, { wch: 24 },
      { wch: 16 }, { wch: 42 }, { wch: 15 }, { wch: 26 }, { wch: 22 }, { wch: 22 }
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'รายชื่อ_Admin');
    XLSX.writeFile(wb, `รายชื่อ_Admin_sisaket-payslip_${beYr}-${mo}-${dy}.xlsx`);
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการส่งออกไฟล์ Excel: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '📊 ส่งออกรายชื่อ Admin (.xlsx)';
    }
  }
}

async function addAdminRoleUser() {
  if (!hasData70SuperAdminPermission()) {
    alert('⛔ เฉพาะ Super Admin (3330100466968) เท่านั้นที่มีสิทธิ์เพิ่มสิทธิ์ผู้ดูแลระบบ');
    return;
  }
  const cidInput = document.getElementById('adminRoleCidInput');
  const nameInput = document.getElementById('adminRoleFullnameInput');
  const previewEl = document.getElementById('adminRoleLookupPreview');
  const btn = document.getElementById('btnAddAdminRole');

  const cid = cidInput ? cidInput.value.replace(/[^0-9]/g, '').trim() : '';
  const fullname = nameInput ? nameInput.value.trim() : '';

  if (cid.length !== 13) {
    alert('กรุณากรอกเลขประจำตัวประชาชนให้ครบ 13 หลัก');
    if (cidInput) cidInput.focus();
    return;
  }
  if (cid === '3330100466968') {
    alert('เลขประจำตัวประชาชน 3330100466968 เป็น Super Admin หลักของระบบอยู่แล้ว');
    return;
  }

  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ กำลังเพิ่มสิทธิ์...';
  }

  try {
    const actorCid = getActiveActorCid();
    const res = await apiPost({
      action: 'add_admin_user',
      requester_cid: actorCid,
      admin_cid: actorCid,
      cid,
      fullname
    });
    if (!res || !res.success) {
      alert((res && res.message) || 'ไม่สามารถเพิ่มสิทธิ์แอดมินได้');
      return;
    }

    alert('✅ ' + res.message);
    if (cidInput) cidInput.value = '';
    if (nameInput) nameInput.value = '';
    if (previewEl) {
      previewEl.style.display = 'none';
      previewEl.innerHTML = '';
    }
    await loadAdminRolesList();
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการเพิ่มสิทธิ์แอดมิน: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '➕ เพิ่มสิทธิ์แอดมิน';
    }
  }
}

async function removeAdminRoleUser(cid, fullname) {
  if (!hasData70SuperAdminPermission()) {
    alert('⛔ เฉพาะ Super Admin (3330100466968) เท่านั้นที่มีสิทธิ์ถอดถอนสิทธิ์ผู้ดูแลระบบ');
    return;
  }
  const cleanCid = String(cid || '').replace(/[^0-9]/g, '').trim();
  if (cleanCid === '3330100466968') {
    alert('⛔ ไม่สามารถลบสิทธิ์ Super Admin หลัก (3330100466968) ออกจากระบบได้');
    return;
  }
  if (!confirm(`ยืนยันการลบสิทธิ์ผู้ดูแลระบบ (Admin) ของ "${fullname || cleanCid}" (เลข 13 หลัก: ${cleanCid}) หรือไม่?`)) {
    return;
  }

  try {
    const actorCid = getActiveActorCid();
    const res = await apiPost({
      action: 'remove_admin_user',
      requester_cid: actorCid,
      admin_cid: actorCid,
      cid: cleanCid
    });
    if (!res || !res.success) {
      alert((res && res.message) || 'ไม่สามารถลบสิทธิ์แอดมินได้');
      return;
    }
    alert('✅ ' + res.message);
    await loadAdminRolesList();
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการลบสิทธิ์แอดมิน: ' + err.message);
  }
}

// ============================================================================
// ส่วนที่ 5: หน้าต่างดูประวัติการใช้งานแอดมิน (📜 Admin Audit Log - Append-Only)
// อ่านได้อย่างเดียวสำหรับ Super Admin (3330100466968) และ Admin — ไม่มีปุ่มลบ/แก้ไข
// ============================================================================
let auditLogRowsCache = [];
let auditLogCurrentPage = 1;
let auditLogTotalPages = 1;
let auditLogTotalRecords = 0;
let auditLogSearchTimer = null;

const AUDIT_ACTION_META = {
  EDIT_PERSONNEL: { label: '✏️ แก้ไขข้อมูล', bg: '#dbeafe', color: '#1d4ed8', border: '#93c5fd' },
  ADD_PERSONNEL: { label: '➕ เพิ่มบุคลากร', bg: '#dcfce7', color: '#15803d', border: '#86efac' },
  DELETE_PERSONNEL: { label: '🗑️ ลบข้อมูล', bg: '#fee2e2', color: '#b91c1c', border: '#fca5a5' },
  IMPORT_EXCEL: { label: '📥 นำเข้า Excel', bg: '#f3e8ff', color: '#7e22ce', border: '#d8b4fe' },
  SYNC_TBMAIN: { label: '🔄 ซิงก์ tbmain', bg: '#e0e7ff', color: '#3730a3', border: '#a5b4fc' },
  GRANT_ADMIN: { label: '🔐 มอบสิทธิ์แอดมิน', bg: '#fef3c7', color: '#92400e', border: '#fcd34d' },
  REVOKE_ADMIN: { label: '🚫 ถอดถอนสิทธิ์แอดมิน', bg: '#ffe4e6', color: '#be123c', border: '#fda4af' },
  BACKUP_DATABASE: { label: '💾 สำรองข้อมูล', bg: '#e0f2fe', color: '#0369a1', border: '#7dd3fc' },
  UPDATE_FRAMEWORK: { label: '🏛️ ปรับกรอบอัตรากำลัง', bg: '#ede9fe', color: '#5b21b6', border: '#c4b5fd' }
};

function renderAuditActionBadge(actionType) {
  const key = String(actionType || '').trim();
  const meta = AUDIT_ACTION_META[key] || { label: key || '-', bg: '#f1f5f9', color: '#334155', border: '#cbd5e1' };
  return `<span style="display:inline-block; background:${meta.bg}; color:${meta.color}; border:1px solid ${meta.border}; padding:3px 8px; border-radius:12px; font-weight:bold; font-size:11.5px; white-space:nowrap;">${escAdminHtml(meta.label)}</span>`;
}

function renderAuditRoleBadge(actorRole, actorCid) {
  const isSuper = actorCid === '3330100466968' || actorRole === 'super_admin';
  if (isSuper) {
    return '<span style="display:inline-block; background:#fef3c7; color:#92400e; border:1px solid #f59e0b; padding:1px 6px; border-radius:10px; font-weight:bold; font-size:10.5px;">👑 Super Admin</span>';
  }
  if (actorRole === 'admin') {
    return '<span style="display:inline-block; background:#dcfce7; color:#166534; border:1px solid #86efac; padding:1px 6px; border-radius:10px; font-weight:bold; font-size:10.5px;">🛡️ Admin</span>';
  }
  return '<span style="display:inline-block; background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; padding:1px 6px; border-radius:10px; font-weight:bold; font-size:10.5px;">👤 บุคลากร</span>';
}

function formatAuditTimeFallbackBE(dtStr) {
  const s = String(dtStr || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2}:\d{2})/);
  if (!m) return s || '-';
  return `${m[3]}/${m[2]}/${Number(m[1]) + 543} ${m[4]}`;
}

function renderAuditChangedFieldsHtml(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return '<span style="color:#94a3b8;">-</span>';
  const parts = text.split(/\s*\|\s*/).filter(Boolean);
  return parts.map((p) => {
    const arrowIdx = p.indexOf('->');
    const colonIdx = p.indexOf(':');
    if (colonIdx > 0 && arrowIdx > colonIdx) {
      const fieldName = p.slice(0, colonIdx).trim();
      const oldVal = p.slice(colonIdx + 1, arrowIdx).trim();
      const newVal = p.slice(arrowIdx + 2).trim();
      return `<div style="margin-bottom:3px; line-height:1.45;">
        <b style="color:#0f172a;">${escAdminHtml(fieldName)}:</b>
        <span style="background:#fef2f2; color:#991b1b; padding:1px 5px; border-radius:3px;">${escAdminHtml(oldVal || '-')}</span>
        <span style="color:#64748b; font-weight:bold; margin:0 3px;">→</span>
        <span style="background:#f0fdf4; color:#166534; padding:1px 5px; border-radius:3px; font-weight:bold;">${escAdminHtml(newVal || '-')}</span>
      </div>`;
    }
    return `<div style="margin-bottom:2px; line-height:1.45; color:#334155;">• ${escAdminHtml(p)}</div>`;
  }).join('');
}

async function openAuditLogModal() {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  const modal = document.getElementById('adminAuditLogModal');
  if (!modal) return;
  const searchEl = document.getElementById('auditLogSearchInput');
  const filterEl = document.getElementById('auditLogActionFilter');
  if (searchEl) searchEl.value = '';
  if (filterEl) filterEl.value = '';
  auditLogCurrentPage = 1;
  modal.style.display = 'flex';
  await loadAuditLogs(1);
}

function closeAuditLogModal() {
  const modal = document.getElementById('adminAuditLogModal');
  if (modal) modal.style.display = 'none';
}

function onAuditLogSearchInput() {
  if (auditLogSearchTimer) clearTimeout(auditLogSearchTimer);
  auditLogSearchTimer = setTimeout(() => {
    loadAuditLogs(1);
  }, 220);
}

function changeAuditLogPage(delta) {
  const next = auditLogCurrentPage + Number(delta || 0);
  if (next < 1 || next > auditLogTotalPages) return;
  loadAuditLogs(next);
}

async function loadAuditLogs(page = 1) {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    closeAuditLogModal();
    return;
  }
  const tbody = document.getElementById('auditLogTableBody');
  const sumEl = document.getElementById('auditLogSummaryText');
  const pageInfoEl = document.getElementById('auditLogPaginationInfo');
  const pageIndEl = document.getElementById('auditLogPageIndicator');
  const btnPrev = document.getElementById('btnAuditLogPrev');
  const btnNext = document.getElementById('btnAuditLogNext');

  const search = document.getElementById('auditLogSearchInput') ? document.getElementById('auditLogSearchInput').value.trim() : '';
  const actionType = document.getElementById('auditLogActionFilter') ? document.getElementById('auditLogActionFilter').value : '';
  const pageSize = Number(document.getElementById('auditLogPageSize') ? document.getElementById('auditLogPageSize').value : 100) || 100;

  if (tbody) {
    tbody.innerHTML = '<tr><td colspan="5" align="center" style="padding:18px; color:#64748b;">⏳ กำลังโหลดบันทึกประวัติการใช้งาน...</td></tr>';
  }

  try {
    const actorCid = getActiveActorCid();
    const res = await apiPost({
      action: 'list_audit_logs',
      requester_cid: actorCid,
      admin_cid: actorCid,
      search,
      action_type: actionType,
      page,
      page_size: pageSize
    });

    if (!res || !res.success) {
      if (res && res.code === 'FORBIDDEN') {
        alert(res.message || '⛔ ไม่มีสิทธิ์เข้าถึงประวัติการใช้งาน');
        closeAuditLogModal();
        return;
      }
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="5" align="center" style="padding:16px; color:#dc2626;">${escAdminHtml((res && res.message) || 'โหลดประวัติการใช้งานไม่สำเร็จ')}</td></tr>`;
      }
      return;
    }

    auditLogRowsCache = res.rows || [];
    auditLogCurrentPage = Number(res.page || 1);
    auditLogTotalPages = Number(res.total_pages || 1);
    auditLogTotalRecords = Number(res.total || 0);

    if (sumEl) {
      sumEl.innerHTML = `🔒 ระบบบันทึกประวัติแบบอ่านอย่างเดียว (Append-Only — ห้ามลบหรือแก้ไข) | พบประวัติทั้งหมด <b style="color:#1e40af;">${auditLogTotalRecords.toLocaleString('th-TH')}</b> รายการ`;
    }
    if (pageInfoEl) {
      const startNum = auditLogTotalRecords === 0 ? 0 : ((auditLogCurrentPage - 1) * pageSize) + 1;
      const endNum = Math.min(auditLogCurrentPage * pageSize, auditLogTotalRecords);
      pageInfoEl.textContent = `แสดงรายการที่ ${startNum.toLocaleString('th-TH')}–${endNum.toLocaleString('th-TH')} จากทั้งหมด ${auditLogTotalRecords.toLocaleString('th-TH')} รายการ`;
    }
    if (pageIndEl) {
      pageIndEl.textContent = `หน้า ${auditLogCurrentPage} / ${auditLogTotalPages}`;
    }
    if (btnPrev) btnPrev.disabled = auditLogCurrentPage <= 1;
    if (btnNext) btnNext.disabled = auditLogCurrentPage >= auditLogTotalPages;

    if (!tbody) return;
    if (auditLogRowsCache.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" align="center" style="padding:18px; color:#64748b;">ยังไม่มีบันทึกประวัติการใช้งานตามเงื่อนไขที่ค้นหา</td></tr>';
      return;
    }

    tbody.innerHTML = auditLogRowsCache.map((r) => {
      const timeStr = r.action_time_be || formatAuditTimeFallbackBE(r.action_time);
      const roleBadge = renderAuditRoleBadge(r.actor_role, r.actor_cid);
      const actionBadge = renderAuditActionBadge(r.action_type);
      const targetSub = r.target_cid === 'BATCH'
        ? '<span style="background:#f3e8ff; color:#6b21a8; padding:1px 6px; border-radius:4px; font-size:11px; font-weight:bold;">BATCH</span>'
        : `<div style="font-family:Consolas, monospace; font-size:11.5px; color:#1e3a8a;">${escAdminHtml(r.target_cid || '-')}</div>`;
      return `
        <tr style="border-bottom:1px solid #e2e8f0; vertical-align:top;">
          <td align="center" style="white-space:nowrap; font-family:Consolas, monospace; font-size:12px; color:#334155;">
            ${escAdminHtml(timeStr)}
          </td>
          <td align="left">
            <div style="font-weight:bold; color:#0f172a;">${escAdminHtml(r.actor_name || '-')}</div>
            <div style="font-family:Consolas, monospace; font-size:11.5px; color:#475569; margin:2px 0;">${escAdminHtml(r.actor_cid || '-')}</div>
            <div style="display:flex; gap:4px; align-items:center; flex-wrap:wrap;">
              ${roleBadge}
              ${r.ip_address ? `<span style="font-size:10.5px; color:#94a3b8;">IP: ${escAdminHtml(r.ip_address)}</span>` : ''}
            </div>
          </td>
          <td align="center" style="vertical-align:middle;">
            ${actionBadge}
          </td>
          <td align="left">
            <div style="font-weight:bold; color:#0f172a;">${escAdminHtml(r.target_name || '-')}</div>
            ${targetSub}
          </td>
          <td align="left" style="font-size:12px; word-break:break-word;">
            ${renderAuditChangedFieldsHtml(r.changed_fields)}
          </td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="5" align="center" style="padding:16px; color:#dc2626;">เกิดข้อผิดพลาด: ${escAdminHtml(err.message)}</td></tr>`;
    }
  }
}

async function exportAuditLogsExcel() {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  if (typeof XLSX === 'undefined') {
    alert('ไม่พบไลบรารี SheetJS (XLSX) กรุณารีเฟรชหน้าเว็บแล้วลองใหม่');
    return;
  }
  const btn = document.getElementById('btnExportAuditLogExcel');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ กำลังเตรียมไฟล์ Excel...';
  }
  try {
    const actorCid = getActiveActorCid();
    const search = document.getElementById('auditLogSearchInput') ? document.getElementById('auditLogSearchInput').value.trim() : '';
    const actionType = document.getElementById('auditLogActionFilter') ? document.getElementById('auditLogActionFilter').value : '';
    const res = await apiPost({
      action: 'list_audit_logs',
      requester_cid: actorCid,
      admin_cid: actorCid,
      search,
      action_type: actionType,
      export_all: true
    });
    if (!res || !res.success) {
      alert((res && res.message) || 'ไม่สามารถดึงข้อมูลประวัติสำหรับส่งออกได้');
      return;
    }
    const rows = res.rows || [];
    if (rows.length === 0) {
      alert('ไม่พบประวัติการใช้งานตามเงื่อนไขที่เลือกสำหรับส่งออก');
      return;
    }

    const headers = [
      'รหัสบันทึก (ID)',
      'วัน-เวลา (พ.ศ.)',
      'เลข 13 หลักผู้ทำรายการ',
      'ชื่อ-สกุลผู้ทำรายการ',
      'ระดับสิทธิ์ผู้ทำรายการ',
      'ประเภทการกระทำ (Code)',
      'ประเภทการกระทำ',
      'เลข 13 หลักเป้าหมาย / BATCH',
      'ผู้ถูกแก้ไข / เป้าหมาย',
      'รายละเอียดการเปลี่ยนแปลง (ค่าเดิม -> ค่าใหม่)',
      'IP Address'
    ];

    const aoa = [headers];
    for (const r of rows) {
      const meta = AUDIT_ACTION_META[r.action_type];
      const roleTxt = (r.actor_cid === '3330100466968' || r.actor_role === 'super_admin')
        ? 'Super Admin'
        : (r.actor_role === 'admin' ? 'Admin' : 'บุคลากรทั่วไป');
      aoa.push([
        r.id || '',
        r.action_time_be || formatAuditTimeFallbackBE(r.action_time),
        String(r.actor_cid || ''),
        r.actor_name || '',
        roleTxt,
        r.action_type || '',
        meta ? meta.label : (r.action_type || ''),
        String(r.target_cid || ''),
        r.target_name || '',
        r.changed_fields || '',
        r.ip_address || ''
      ]);
    }

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    // บังคับคอลัมน์เลข 13 หลัก (คอลัมน์ C และ H) ให้เป็น Text เพื่อไม่ให้ Excel แปลงเป็น E+12
    for (let rIdx = 1; rIdx < aoa.length; rIdx++) {
      [2, 7].forEach((cIdx) => {
        const cellRef = XLSX.utils.encode_cell({ r: rIdx, c: cIdx });
        if (ws[cellRef]) {
          ws[cellRef].t = 's';
          ws[cellRef].z = '@';
        }
      });
    }
    ws['!cols'] = [
      { wch: 12 }, { wch: 22 }, { wch: 16 }, { wch: 24 }, { wch: 15 },
      { wch: 18 }, { wch: 20 }, { wch: 18 }, { wch: 28 }, { wch: 65 }, { wch: 18 }
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'AdminAuditLog');
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    XLSX.writeFile(wb, `admin_audit_log_${today}.xlsx`);
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการส่งออก Excel: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '📊 ส่งออกประวัติเป็น Excel (.xlsx)';
    }
  }
}

// ============================================================================
// ส่วนที่ 6: ระบบสำรองข้อมูลฐานข้อมูลทั้งระบบ (💾 Database Backup - SQL & Excel)
// และระบบแจ้งเตือน/สำรองข้อมูลอัตโนมัติก่อนทำรายการเสี่ยง (Pre-Action Auto-Backup)
// ============================================================================
let preActionBackupState = {
  onProceed: null,
  reasonLabel: '',
  alreadyBackedUp: false
};

function setBackupStatusMessage(type, htmlText) {
  const el = document.getElementById('backupActionStatus');
  if (!el) return;
  el.style.display = 'block';
  if (type === 'error') {
    el.style.background = '#fef2f2';
    el.style.border = '1px solid #fca5a5';
    el.style.color = '#b91c1c';
  } else if (type === 'loading') {
    el.style.background = '#fef9c3';
    el.style.border = '1px solid #fde047';
    el.style.color = '#854d0e';
  } else {
    el.style.background = '#f0fdf4';
    el.style.border = '1px solid #86efac';
    el.style.color = '#166534';
  }
  el.innerHTML = htmlText;
}

async function openBackupModal() {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  const modal = document.getElementById('adminBackupModal');
  if (!modal) return;
  const statusEl = document.getElementById('backupActionStatus');
  if (statusEl) {
    statusEl.style.display = 'none';
    statusEl.innerHTML = '';
  }
  modal.style.display = 'flex';
  await loadBackupStatus();
}

function closeBackupModal() {
  const modal = document.getElementById('adminBackupModal');
  if (modal) modal.style.display = 'none';
}

async function loadBackupStatus() {
  if (!hasData70AdminPermission()) {
    closeBackupModal();
    return;
  }
  const elD70 = document.getElementById('backupCountData70');
  const elMain = document.getElementById('backupCountTbmain');
  const elAdm = document.getElementById('backupCountAdmins');
  const elLast = document.getElementById('backupLastInfoBox');
  if (elLast) elLast.textContent = '⏳ กำลังตรวจสอบสถานะฐานข้อมูลล่าสุด...';

  try {
    const actorCid = getActiveActorCid();
    const res = await apiPost({
      action: 'get_backup_status',
      requester_cid: actorCid,
      admin_cid: actorCid
    });
    if (!res || !res.success) {
      if (res && res.code === 'FORBIDDEN') {
        alert(res.message || '⛔ ไม่มีสิทธิ์เข้าถึงระบบสำรองข้อมูล');
        closeBackupModal();
        return;
      }
      if (elLast) elLast.textContent = '⚠️ ไม่สามารถโหลดสถานะฐานข้อมูลได้: ' + ((res && res.message) || '');
      return;
    }

    const c = res.counts || {};
    if (elD70) elD70.textContent = `${Number(c.personnel_data70 || 0).toLocaleString('th-TH')} คน`;
    if (elMain) elMain.textContent = `${Number(c.tbmain || 0).toLocaleString('th-TH')} คน`;
    if (elAdm) elAdm.textContent = `${Number(c.admin_users || 0).toLocaleString('th-TH')} คน`;

    if (elLast) {
      if (res.last_backup) {
        const lb = res.last_backup;
        elLast.innerHTML = `🕒 สำรองข้อมูลล่าสุดเมื่อ: <b>${escAdminHtml(lb.action_time_be || lb.action_time)}</b> โดย <b>${escAdminHtml(lb.actor_name || lb.actor_cid)}</b> (ไฟล์: <code>${escAdminHtml(lb.filename)}</code>)`;
      } else {
        elLast.innerHTML = 'ℹ️ ยังไม่เคยมีการดาวน์โหลดไฟล์สำรองข้อมูลจากระบบนี้มาก่อน แนะนำให้ดาวน์โหลดเก็บไว้อย่างสม่ำเสมอ';
      }
    }
  } catch (err) {
    if (elLast) elLast.textContent = '⚠️ เกิดข้อผิดพลาดในการโหลดสถานะ: ' + err.message;
  }
}

function triggerTextFileDownload(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function downloadDatabaseBackupSql(triggerReason = '') {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์สำรองข้อมูล เฉพาะผู้ดูแลระบบเท่านั้น');
    return false;
  }
  const btn = document.getElementById('btnDownloadBackupSql');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ กำลังสร้างไฟล์ SQL Backup (.sql)...';
  }
  setBackupStatusMessage('loading', '⏳ กำลังดึงโครงสร้างตารางและข้อมูลทั้งหมด (personnel_data70, tbmain, admin_users) เพื่อสร้างไฟล์ .sql...');

  try {
    const actorCid = getActiveActorCid();
    const res = await apiPost({
      action: 'download_backup_sql',
      requester_cid: actorCid,
      admin_cid: actorCid,
      trigger_reason: triggerReason
    });
    if (!res || !res.success || !res.sql_content) {
      const msg = (res && res.message) || 'สร้างไฟล์ SQL Backup ไม่สำเร็จ';
      setBackupStatusMessage('error', `❌ ${escAdminHtml(msg)}`);
      alert(msg);
      return false;
    }

    const filename = res.filename || 'sisaket_payslip_backup.sql';
    triggerTextFileDownload(res.sql_content, filename, 'application/sql;charset=utf-8;');

    const c = res.counts || {};
    setBackupStatusMessage(
      'success',
      `✅ ดาวน์โหลดไฟล์ SQL Backup สำเร็จ: <code>${escAdminHtml(filename)}</code><br>` +
      `• personnel_data70: <b>${Number(c.personnel_data70 || 0).toLocaleString('th-TH')}</b> แถว | ` +
      `tbmain: <b>${Number(c.tbmain || 0).toLocaleString('th-TH')}</b> แถว | ` +
      `admin_users: <b>${Number(c.admin_users || 0).toLocaleString('th-TH')}</b> แถว (บันทึกประวัติใน Audit Log แล้ว)`
    );

    const backupModal = document.getElementById('adminBackupModal');
    if (backupModal && backupModal.style.display === 'flex') {
      loadBackupStatus();
    }
    return { ok: true, filename, counts: c };
  } catch (err) {
    setBackupStatusMessage('error', `❌ เกิดข้อผิดพลาดในการสำรองข้อมูล SQL: ${escAdminHtml(err.message)}`);
    alert('เกิดข้อผิดพลาดในการสร้างไฟล์ SQL Backup: ' + err.message);
    return false;
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🗄️ ดาวน์โหลดไฟล์ SQL Backup (.sql)';
    }
  }
}

function forceWorksheetTextColumns(ws, rowCount, textColIndices) {
  for (let r = 1; r < rowCount; r++) {
    for (const cIdx of textColIndices) {
      const cellRef = XLSX.utils.encode_cell({ r, c: cIdx });
      const existing = ws[cellRef];
      const val = existing && existing.v !== undefined && existing.v !== null ? String(existing.v) : '';
      ws[cellRef] = { t: 's', v: val, z: '@' };
    }
  }
}

async function downloadDatabaseBackupExcel(triggerReason = '') {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์สำรองข้อมูล เฉพาะผู้ดูแลระบบเท่านั้น');
    return false;
  }
  if (typeof XLSX === 'undefined') {
    alert('ไม่พบไลบรารี SheetJS (XLSX) กรุณารีเฟรชหน้าเว็บแล้วลองใหม่');
    return false;
  }
  const btn = document.getElementById('btnDownloadBackupExcel');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ กำลังสร้างไฟล์ Excel Backup (.xlsx)...';
  }
  setBackupStatusMessage('loading', '⏳ กำลังดึงข้อมูลทั้ง 3 ตาราง (personnel_data70, tbmain, admin_users) เพื่อสร้างไฟล์ Excel (.xlsx)...');

  try {
    const actorCid = getActiveActorCid();
    const res = await apiPost({
      action: 'download_backup_excel_data',
      requester_cid: actorCid,
      admin_cid: actorCid,
      trigger_reason: triggerReason
    });
    if (!res || !res.success || !res.tables) {
      const msg = (res && res.message) || 'ดึงข้อมูลสำหรับสร้างไฟล์ Excel Backup ไม่สำเร็จ';
      setBackupStatusMessage('error', `❌ ${escAdminHtml(msg)}`);
      alert(msg);
      return false;
    }

    const d70Rows = res.tables.personnel_data70 || [];
    const mainRows = res.tables.tbmain || [];
    const admRows = res.tables.admin_users || [];

    // ชีต 1: personnel_data70 (ครบทั้ง 83 คอลัมน์ตาม DATA70_EXPORT_COLUMNS)
    const d70Headers = DATA70_EXPORT_COLUMNS.map((col) => col.header);
    const d70Aoa = [d70Headers];
    d70Rows.forEach((row, idx) => {
      const arr = DATA70_EXPORT_COLUMNS.map((col) => {
        let val = row[col.key];
        if (col.key === 'seq_no' && (!val || Number(val) === 0)) val = idx + 1;
        if (col.key === 'gpf_member') return normalizeGpfMemberValue(val);
        if (col.key === 'position_no') return formatPositionNoForExcel(val);
        if (col.isDate) return formatThaiDateISO(val);
        if (col.isText) return String(val ?? '').trim();
        if (col.isNum) {
          const n = Number(String(val ?? 0).replace(/,/g, ''));
          return Number.isFinite(n) ? n : 0;
        }
        return String(val ?? '').trim();
      });
      d70Aoa.push(arr);
    });
    const wsD70 = XLSX.utils.aoa_to_sheet(d70Aoa);
    const d70TextCols = DATA70_EXPORT_COLUMNS
      .map((col, idx) => ((col.isText || col.isDate) ? idx : -1))
      .filter((idx) => idx >= 0);
    forceWorksheetTextColumns(wsD70, d70Aoa.length, d70TextCols);

    // ชีต 2: tbmain (ข้อมูลสมาชิกและสลิปเงินเดือน)
    const mainHeaders = [
      'noman', 'ชื่อ-สกุล (nname)', 'เลขที่บัญชี (nobank)', 'เลข 13 หลัก (idno)',
      'ตำแหน่ง (nposit)', 'รหัสหน่วยงาน (noffice)', 'รหัสผ่าน (passc)', 'รหัสธนาคาร (cbank)',
      'เบอร์โทรศัพท์ (mbphone)', 'อีเมล (email)', 'วันที่อัปเดต (dayup)', 'สถานะเปลี่ยนรหัส (chn)'
    ];
    const mainAoa = [mainHeaders];
    mainRows.forEach((r) => {
      mainAoa.push([
        Number(r.noman || 0),
        String(r.nname ?? '').trim(),
        String(r.nobank ?? '').trim(),
        String(r.idno ?? '').trim(),
        String(r.nposit ?? '').trim(),
        Number(r.noffice || 0),
        String(r.passc ?? '').trim(),
        String(r.cbank ?? '').trim(),
        String(r.mbphone ?? '').trim(),
        String(r.email ?? '').trim(),
        String(r.dayup ?? '').trim(),
        Number(r.chn || 0)
      ]);
    });
    const wsMain = XLSX.utils.aoa_to_sheet(mainAoa);
    // บังคับคอลัมน์เลขบัญชี (2), เลข 13 หลัก (3), รหัสผ่าน (6), รหัสธนาคาร (7), เบอร์โทร (8) เป็น Text (@)
    forceWorksheetTextColumns(wsMain, mainAoa.length, [2, 3, 6, 7, 8]);
    wsMain['!cols'] = [
      { wch: 9 }, { wch: 28 }, { wch: 16 }, { wch: 16 },
      { wch: 28 }, { wch: 12 }, { wch: 14 }, { wch: 10 },
      { wch: 15 }, { wch: 28 }, { wch: 20 }, { wch: 10 }
    ];

    // ชีต 3: admin_users (รายชื่อผู้ดูแลระบบ)
    const admHeaders = [
      'เลข 13 หลัก (cid)', 'ชื่อ-สกุล (fullname)', 'ระดับสิทธิ์ (role)',
      'มอบสิทธิ์โดย (granted_by)', 'วันที่มอบสิทธิ์ (created_at)'
    ];
    const admAoa = [admHeaders];
    admRows.forEach((r) => {
      admAoa.push([
        String(r.cid ?? '').trim(),
        String(r.fullname ?? '').trim(),
        String(r.role ?? 'admin').trim(),
        String(r.granted_by ?? '').trim(),
        String(r.created_at ?? '').trim()
      ]);
    });
    const wsAdm = XLSX.utils.aoa_to_sheet(admAoa);
    // บังคับคอลัมน์เลข 13 หลัก (0) และ granted_by (3) เป็น Text (@)
    forceWorksheetTextColumns(wsAdm, admAoa.length, [0, 3]);
    wsAdm['!cols'] = [{ wch: 16 }, { wch: 28 }, { wch: 14 }, { wch: 16 }, { wch: 22 }];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, wsD70, 'personnel_data70');
    XLSX.utils.book_append_sheet(wb, wsMain, 'tbmain');
    XLSX.utils.book_append_sheet(wb, wsAdm, 'admin_users');

    const filename = res.filename || 'sisaket_payslip_full_backup.xlsx';
    XLSX.writeFile(wb, filename);

    const c = res.counts || {};
    setBackupStatusMessage(
      'success',
      `✅ ดาวน์โหลดไฟล์ Excel Full Backup สำเร็จ: <code>${escAdminHtml(filename)}</code><br>` +
      `• ชีต <b>personnel_data70</b>: ${Number(c.personnel_data70 || d70Rows.length).toLocaleString('th-TH')} แถว (ครบ 83 คอลัมน์) | ` +
      `ชีต <b>tbmain</b>: ${Number(c.tbmain || mainRows.length).toLocaleString('th-TH')} แถว | ` +
      `ชีต <b>admin_users</b>: ${Number(c.admin_users || admRows.length).toLocaleString('th-TH')} แถว (บันทึกประวัติใน Audit Log แล้ว)`
    );

    const backupModal = document.getElementById('adminBackupModal');
    if (backupModal && backupModal.style.display === 'flex') {
      loadBackupStatus();
    }
    return { ok: true, filename, counts: c };
  } catch (err) {
    setBackupStatusMessage('error', `❌ เกิดข้อผิดพลาดในการสร้างไฟล์ Excel Backup: ${escAdminHtml(err.message)}`);
    alert('เกิดข้อผิดพลาดในการสร้างไฟล์ Excel Backup: ' + err.message);
    return false;
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '📊 ดาวน์โหลดไฟล์ Excel Backup ทั้งระบบ (.xlsx)';
    }
  }
}

function openPreActionBackupModal({ title, description, reasonLabel, proceedText, onProceed }) {
  const modal = document.getElementById('preActionBackupModal');
  if (!modal) {
    if (typeof onProceed === 'function') onProceed();
    return;
  }
  preActionBackupState = {
    onProceed: typeof onProceed === 'function' ? onProceed : null,
    reasonLabel: reasonLabel || 'สำรองข้อมูลก่อนทำรายการอัปเดตฐานข้อมูล',
    alreadyBackedUp: false
  };
  const titleEl = document.getElementById('preActionBackupTitle');
  const descEl = document.getElementById('preActionBackupDesc');
  const badgeEl = document.getElementById('preActionBackupDoneBadge');
  const chkEl = document.getElementById('chkPreActionAutoBackup');
  const proceedBtn = document.getElementById('btnPreActionProceed');

  if (titleEl) titleEl.textContent = title || '⚠️ แนะนำให้สำรองข้อมูลฐานข้อมูลก่อนดำเนินการ';
  if (descEl) descEl.innerHTML = description || 'รายการนี้จะแก้ไขข้อมูลจำนวนมากในฐานข้อมูล แนะนำให้สำรองข้อมูลเก็บไว้ก่อน';
  if (badgeEl) {
    badgeEl.style.display = 'none';
    badgeEl.innerHTML = '';
  }
  if (chkEl) chkEl.checked = true;
  if (proceedBtn) {
    proceedBtn.disabled = false;
    proceedBtn.textContent = proceedText || '🚀 ยืนยันดำเนินการต่อ';
  }
  modal.style.display = 'flex';
}

function cancelPreActionBackupModal() {
  const modal = document.getElementById('preActionBackupModal');
  if (modal) modal.style.display = 'none';
  preActionBackupState = { onProceed: null, reasonLabel: '', alreadyBackedUp: false };
}

async function runPreActionManualBackup(format) {
  const badgeEl = document.getElementById('preActionBackupDoneBadge');
  const reason = preActionBackupState.reasonLabel || 'สำรองข้อมูลก่อนทำรายการเสี่ยง';
  const result = format === 'xlsx'
    ? await downloadDatabaseBackupExcel(reason)
    : await downloadDatabaseBackupSql(reason);
  if (result && result.ok) {
    preActionBackupState.alreadyBackedUp = true;
    if (badgeEl) {
      badgeEl.style.display = 'block';
      badgeEl.innerHTML = `✅ ดาวน์โหลดไฟล์สำรองเรียบร้อยแล้ว: <code>${escAdminHtml(result.filename)}</code> — พร้อมกดยืนยันดำเนินการต่อได้ทันที`;
    }
  }
}

async function proceedAfterPreActionBackup() {
  const proceedBtn = document.getElementById('btnPreActionProceed');
  const chkEl = document.getElementById('chkPreActionAutoBackup');
  const shouldAutoBackup = Boolean(chkEl && chkEl.checked && !preActionBackupState.alreadyBackedUp);
  const fn = preActionBackupState.onProceed;
  const reason = preActionBackupState.reasonLabel || 'สำรองข้อมูลอัตโนมัติก่อนทำรายการเสี่ยง';

  if (shouldAutoBackup) {
    if (proceedBtn) {
      proceedBtn.disabled = true;
      proceedBtn.textContent = '⏳ กำลังสำรองข้อมูลอัตโนมัติ (.sql)...';
    }
    const backupRes = await downloadDatabaseBackupSql(`อัตโนมัติ: ${reason}`);
    if (!backupRes || !backupRes.ok) {
      if (proceedBtn) {
        proceedBtn.disabled = false;
        proceedBtn.textContent = '🚀 ยืนยันดำเนินการต่อ';
      }
      return;
    }
    preActionBackupState.alreadyBackedUp = true;
  }

  cancelPreActionBackupModal();
  if (typeof fn === 'function') {
    await fn();
  }
}

// ============================================================================
// ส่วนที่ 7: ส่งออกไฟล์คำของบประมาณ "ชีต คำนวณเงินเดือน(รพ.สต.)" (55 คอลัมน์ A-BC)
// ดึงข้อมูลจริงจาก personnel_data70 เชื่อม tbmain พร้อมสูตร Excel และแถวรวมทั้งสิ้นด้านบน
// ============================================================================
function parseBudgetHnameParts(hname, fallbackHosp, fallbackTam, fallbackAmp) {
  const raw = String(hname || '').replace(/\s+/g, ' ').trim();
  let workplace = '';
  let tambon = '';
  let amphoe = '';

  // รูปแบบมาตรฐาน เช่น "รพ.สต.บ้านกลาง ต.โพนค้อ อ.เมืองศรีสะเกษ"
  const mFull = raw.match(/^(.*?)\s*ต\.([^\s]+)\s*อ\.(.+)$/);
  if (mFull) {
    workplace = mFull[1].trim();
    tambon = mFull[2].trim();
    amphoe = mFull[3].trim();
  } else {
    const mTam = raw.match(/ต\.([^\s]+)/);
    const mAmp = raw.match(/อ\.([^\s]+)/);
    tambon = mTam ? mTam[1].trim() : String(fallbackTam || '').replace(/^ต\./, '').trim();
    amphoe = mAmp ? mAmp[1].trim() : String(fallbackAmp || '').replace(/^อ\./, '').trim();
    workplace = raw
      .replace(/\s*ต\.[^\s]+/, '')
      .replace(/\s*อ\.[^\s]+/, '')
      .trim() || String(fallbackHosp || '').trim();
  }

  return {
    province: 'ศรีสะเกษ',
    amphoe: amphoe || '',
    tambon: tambon || '',
    workplace: workplace || raw
  };
}

function mapBudgetLevelLabel(rawLevel) {
  const norm = String(rawLevel || '').replace(/ฎิ/g, 'ฏิ').replace(/\s+/g, '').trim();
  if (!norm || norm === 'ไม่มี' || norm === '-' || norm === 'ลูกจ้างประจำ' || norm === 'ยังไม่ได้เลื่อนระดับ' || norm === 'ยังไม่ได้ปรับระดับ') {
    return 'ลูกจ้างประจำ';
  }
  if (norm.includes('ชำนาญการพิเศษ')) return 'วิชาการ/ชำนาญการพิเศษ';
  if (norm.includes('ชำนาญการ')) return 'วิชาการ/ชำนาญการ';
  if (norm.includes('เชี่ยวชาญ')) return 'วิชาการ/เชี่ยวชาญ';
  if (norm.includes('ทรงคุณวุฒิ')) return 'วิชาการ/ทรงคุณวุฒิ';
  if (norm.includes('ปฏิบัติการ')) return 'วิชาการ/ปฏิบัติการ';
  if (norm.includes('ชำนาญงาน')) return 'ทั่วไป/ชำนาญงาน';
  if (norm.includes('ปฏิบัติงาน')) return 'ทั่วไป/ปฏิบัติงาน';
  if (norm.includes('อาวุโส')) return 'ทั่วไป/อาวุโส';
  if (norm.includes('ทักษะพิเศษ')) return 'ทั่วไป/ทักษะพิเศษ';
  return norm;
}

function parseBudgetPositionAndLevel(currentPos, currentLevel, tbmainPos) {
  let pos = String(currentPos || '').replace(/\s+/g, ' ').trim();
  let lvl = String(currentLevel || '').replace(/\s+/g, ' ').trim();
  const fallbackPos = String(tbmainPos || '').replace(/\s+/g, ' ').trim();

  if (!pos && fallbackPos) pos = fallbackPos;

  // หาก current_level ว่างหรือเป็นค่า default แต่ในชื่อตำแหน่งมีระดับติดมาด้วย (เช่น "พยาบาลวิชาชีพชำนาญการ") ให้แยกออกอัตโนมัติ
  const levelTokens = [
    'ชำนาญการพิเศษ',
    'ทรงคุณวุฒิ',
    'ทักษะพิเศษ',
    'ชำนาญการ',
    'เชี่ยวชาญ',
    'ปฏิบัติการ',
    'ปฎิบัติการ',
    'ชำนาญงาน',
    'ปฏิบัติงาน',
    'ปฎิบัติงาน',
    'อาวุโส'
  ];

  const isBlankLvl = !lvl || lvl === '-' || lvl === 'ยังไม่ได้เลื่อนระดับ' || lvl === 'ยังไม่ได้ปรับระดับ';
  if (isBlankLvl) {
    const searchTarget = pos || fallbackPos;
    for (const tok of levelTokens) {
      if (searchTarget.includes(tok)) {
        lvl = tok;
        pos = searchTarget.replace(tok, '').replace(/\s+/g, ' ').trim();
        break;
      }
    }
    if (!lvl && (pos.includes('ลูกจ้างประจำ') || fallbackPos.includes('ลูกจ้างประจำ'))) {
      lvl = 'ไม่มี';
    }
  } else {
    // ตัดระดับที่ซ้ำท้ายชื่อตำแหน่งออก (เช่น pos="นักสาธารณสุขชำนาญการ" และ lvl="ชำนาญการ")
    for (const tok of levelTokens) {
      if (pos.endsWith(tok)) {
        pos = pos.slice(0, pos.length - tok.length).trim();
        break;
      }
    }
  }

  return {
    positionName: pos || '-',
    levelFormLabel: mapBudgetLevelLabel(lvl)
  };
}

function roundBudget2(num) {
  return Math.round((Number(num || 0) + Number.EPSILON) * 100) / 100;
}

// แปลงวันที่ พ.ศ. YYYY-MM-DD เป็นรูปแบบ D/M/YYYY (พ.ศ.) เช่น "2565-10-02" -> "2/10/2565"
function formatBudgetThaiDateSlash(rawVal) {
  const iso = formatThaiDateISO(rawVal || '');
  if (!iso) return '';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  const yr = Number(m[1]);
  const mo = Number(m[2]);
  const dy = Number(m[3]);
  return `${dy}/${mo}/${yr}`;
}

function buildBudgetSalaryWorkbook(rows, xlsxLib) {
  const X = xlsxLib || (typeof XLSX !== 'undefined' ? XLSX : null);
  if (!X) throw new Error('ไม่พบไลบรารี SheetJS (XLSX)');

  const dataRows = Array.isArray(rows) ? rows : [];
  const startDataRow = 13; // Excel row 13 (1-based) ตามแบบฟอร์ม 755VK_5_1_07
  const endDataRow = Math.max(startDataRow, startDataRow + dataRows.length - 1);
  const ws = {};

  const setCell = (r1, c0, cellObj) => {
    const ref = X.utils.encode_cell({ r: r1 - 1, c: c0 });
    ws[ref] = cellObj;
  };
  const setText = (r1, c0, val, forceAtFormat = false) => {
    const obj = { t: 's', v: String(val ?? '') };
    if (forceAtFormat) obj.z = '@';
    setCell(r1, c0, obj);
  };
  const setNum = (r1, c0, val, fmt = '#,##0.00') => {
    const n = Number(val || 0);
    setCell(r1, c0, { t: 'n', v: Number.isFinite(n) ? n : 0, z: fmt });
  };
  const setFormula = (r1, c0, formulaNoEq, cachedVal, fmt = '#,##0.00') => {
    const n = Number(cachedVal || 0);
    setCell(r1, c0, { t: 'n', f: formulaNoEq, v: Number.isFinite(n) ? n : 0, z: fmt });
  };

  // =========================================================================
  // 1. ส่วนหัวแบบฟอร์ม (Rows 1–7) ตามแบบฟอร์มประกอบคำของบประมาณ 755VK_5_1_07
  // =========================================================================
  setText(1, 3, 'แบบฟอร์มประกอบคำของบประมาณรายจ่ายประจำปีงบประมาณ พ.ศ. 2571');
  setText(2, 3, 'เงินอุดหนุนทั่วไป');
  setText(3, 3, 'รายการ : เงินอุดหนุนสำหรับสนับสนุนการถ่ายโอนบุคลากรโรงพยาบาลส่งเสริมสุขภาพตำบล (รพ.สต.)');

  setText(4, 25, 'ประมาณการคำของบประมาณ ถ่ายโอนบุคลากร (รพ.สต.) รวมทั้งสิ้น');
  setText(4, 30, 'อัตรา');
  setText(4, 32, 'บาท');
  setText(4, 33, '*ใช้จำนวนเงินในบรรทัดนี้กรอกระบบ BBL รายการระดับที่ 2 เงินอุดหนุนสำหรับสนับสนุนการถ่ายโอนบุคลากรโรงพยาบาลส่งเสริมสุขภาพตำบล (รพ.สต.)');

  setText(5, 25, 'ประมาณการคำของบประมาณ เงินเดือน และส่วนควบ');
  setText(5, 30, 'อัตรา');
  setText(5, 32, 'บาท');

  setText(7, 0, 'หน่วยงาน (อปท.) : องค์การบริหารส่วนจังหวัดศรีสะเกษ');

  // =========================================================================
  // 2. หัวตาราง 3 ชั้น (Rows 9–11) ครบทั้ง 55 คอลัมน์ A (0) ถึง BC (54)
  // =========================================================================
  // Row 9: กลุ่มคอลัมน์หลัก
  setText(9, 0, 'ข้อมูลส่วนตัว');
  setText(9, 7, 'ข้าราชการ / ลูกจ้างประจำ');
  setText(9, 27, 'รวมเงินเดือน ข้าราชการและลูกจ้างประจำ (AB)');
  setText(9, 28, 'พนักงานจ้างตามภารกิจ / อื่น ๆ');
  setText(9, 36, 'รวมเงินเดือน พนักงาน (AK) = ((AI+AJ)*12)');
  setText(9, 37, 'รวมเงินเดือน ข้าราชการ , ลูกจ้างประจำ และพนักงาน (AL = AB + AK)');
  setText(9, 38, 'เงินค่าตอบแทนพิเศษ ชายแดนใต้ (รายเดือน) เฉพาะ 3 จังหวัด ชายแดนใต้และ 4 อำเภอ จ.สงขลา (AM)');
  setText(9, 39, 'สิทธิประโยชน์ ค่าเช่าบ้าน');
  setText(9, 42, 'ค่าการศึกษาบุตรคนที่ 1 (รวมยอด)');
  setText(9, 45, 'ค่าการศึกษาบุตรคนที่ 2 (รวมยอด)');
  setText(9, 48, 'ค่าการศึกษาบุตรคนที่ 3 (รวมยอด)');
  setText(9, 51, 'รวม ค่าการศึกษาบุตร (รวมยอด) (AZ = AS + AV + AY)');
  setText(9, 52, 'รวม (เงินรายเดือนทั้งปี) (BA = AL + AP + AZ + (AM*12))');
  setText(9, 53, 'รวม (รวมเงินตกเบิก) (BB = Z + AA)');
  setText(9, 54, 'รวมทั้งสิ้น (หนึ่งปีงบประมาณ) (BC = BA + BB)');

  // Row 10: หัวคอลัมน์ชั้นกลาง
  setText(10, 0, 'จังหวัด (A)');
  setText(10, 1, 'อำเภอ (B)');
  setText(10, 2, 'ตำบล (C)');
  setText(10, 3, 'สถานที่ทำงาน (รพ.สต./สอน.) (D)');
  setText(10, 4, 'ชื่อ - นามสกุล (E)');
  setText(10, 5, 'เลขที่ตำแหน่ง (F)');
  setText(10, 6, 'อัตราคนครอง / อัตราว่าง (G)');
  setText(10, 7, 'ตำแหน่ง');
  setText(10, 10, 'วันเดือนปี ที่บรรจุ (K)');
  setText(10, 11, 'เงินเดือนข้าราชการ ณ 1 ตุลาคม 2569 (รายเดือน) (L)');
  setText(10, 12, 'เลื่อนขั้น ร้อยละ 3 (ปี 2569) (M)');
  setText(10, 13, 'เลื่อนขั้น ร้อยละ 6 (ทั้งปี 2570) (N)');
  setText(10, 14, 'รวมเงินเดือน + เลื่อนขั้น (รายเดือน) (O = L + M + N)');
  setText(10, 15, 'เงิน กบข. (รายเดือน) (P)');
  setText(10, 16, 'เงิน กสจ. (รายเดือน) เฉพาะลูกจ้างประจำ (Q)');
  setText(10, 17, 'เงิน พสร. (รายเดือน) (R)');
  setText(10, 18, 'เงิน พตส. (สอน./รพ.สต.) (รายเดือน) (S)');
  setText(10, 19, 'เงิน ฉ.10 (สอน./รพ.สต.) (รายเดือน) (T)');
  setText(10, 20, 'เงิน ฉ.11 (สอน./รพ.สต.) (รายเดือน) (U)');
  setText(10, 21, 'ส่วนควบ (รายเดือน)');
  setText(10, 23, 'ค่าตอบแทนอื่นของ บุคลากรถ่ายโอน (รพ.สต.) (รายเดือน) (X)');
  setText(10, 24, 'ค่าตอบแทน คณะกรรมการ ประเมินผลงาน (รวมยอด) (Y)');
  setText(10, 25, 'ตกเบิก (รวมยอด)');
  setText(10, 28, 'ตำแหน่ง');
  setText(10, 30, 'เงินเดือนพนักงาน ณ 1 ต.ค. 2568 (รายเดือน) (AE)');
  setText(10, 31, 'เลื่อนขั้น ร้อยละ 4 (AF)');
  setText(10, 32, 'รวมเงินเดือน + เลื่อนขั้น (รายเดือน) (AG)');
  setText(10, 33, 'เงินเพิ่ม ค่าครองชีพ (รายเดือน) (AH)');
  setText(10, 34, 'รวมเงินเดือน + เงินเพิ่ม ค่าครองชีพ (รายเดือน) (AI)');
  setText(10, 35, 'เงินกองทุน ประกันสังคม ร้อยละ 5 (รายเดือน) (AJ)');
  setText(10, 42, 'ประเภทสถานศึกษา 1 (AQ)');
  setText(10, 43, 'ระดับชั้น 1 (AR)');
  setText(10, 44, 'จำนวนเงิน 1 (AS)');
  setText(10, 45, 'ประเภทสถานศึกษา 2 (AT)');
  setText(10, 46, 'ระดับชั้น 2 (AU)');
  setText(10, 47, 'จำนวนเงิน 2 (AV)');
  setText(10, 48, 'ประเภทสถานศึกษา 3 (AW)');
  setText(10, 49, 'ระดับชั้น 3 (AX)');
  setText(10, 50, 'จำนวนเงิน 3 (AY)');

  // Row 11: หัวคอลัมน์ย่อย
  setText(11, 7, 'ชื่อตำแหน่ง (H)');
  setText(11, 8, 'หากเลือกอื่นๆ โปรดระบุ ชื่อตำแหน่ง (I)');
  setText(11, 9, 'ประเภท/ระดับ (J)');
  setText(11, 21, 'ค่าวิทยฐานะ / เงินประจำตำแหน่ง (V)');
  setText(11, 22, 'ค่าตอบแทนรายเดือน (W)');
  setText(11, 25, 'ค่าวิทยฐานะตกเบิก (Z)');
  setText(11, 26, 'ค่าตอบแทนตกเบิก (AA)');
  setText(11, 28, 'ประเภท ตำแหน่ง (AC)');
  setText(11, 29, 'ชื่อตำแหน่ง (โปรดระบุ) (AD)');
  setText(11, 39, 'รายเดือน (AN)');
  setText(11, 40, 'จำนวนเดือน ที่ขอ (AO)');
  setText(11, 41, 'รวมค่าเช่าบ้าน (AP = AN * AO)');

  // =========================================================================
  // 3. ข้อมูลบุคลากรจริง (Rows 13..endDataRow) + เก็บผลรวมสำหรับ Row 12
  // =========================================================================
  const sumCols = [
    11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27,
    30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41,
    44, 47, 50, 51, 52, 53, 54
  ];
  const totalsByCol = {};
  sumCols.forEach((c) => { totalsByCol[c] = 0; });

  dataRows.forEach((rec, idx) => {
    const r = startDataRow + idx;
    const loc = parseBudgetHnameParts(rec.hname, rec.person_hosp1, rec.person_tam1, rec.person_amp1);
    const fullname = String(rec.fullname || rec.tbmain_nname || '').replace(/\s+/g, ' ').trim();
    const posNoClean = String(rec.position_no || '').replace(/-/g, '').replace(/\s+/g, '').trim();
    const statusLabel = fullname ? 'อัตราคนครอง' : '';
    const posInfo = parseBudgetPositionAndLevel(rec.current_position, rec.current_level, rec.tbmain_nposit);
    // คอลัมน์ K ใช้ข้อมูลจากช่อง "วันที่ย้ายมาสังกัด/บรรจุที่ อบจ.ศรีสะเกษ" (transfer_date) เป็นหลัก
    const appointDate = formatBudgetThaiDateSlash(rec.transfer_date || rec.first_appoint_date || '');

    const salary = Number(rec.salary || 0) || 0;
    const step3 = roundBudget2(salary * 0.03);
    const step6 = roundBudget2((salary + step3) * 0.06);
    const salTotal = roundBudget2(salary + step3 + step6);

    const gpf = Number(rec.gpf_amount || 0) || 0;
    const gsj = 0;
    const psr = Number(rec.psr_allowance || 0) || 0;
    const pts = Number(rec.pts_allowance || 0) || 0;
    const ch10 = 0;
    const ch11 = Number(rec.ch11_allowance || 0) || 0;
    const posAllow = Number(rec.position_allowance || 0) || 0;
    const monthlyAllow = Number(rec.allowance || 0) || 0;
    const colX = 0, colY = 0, colZ = 0, colAA = 0;

    const abVal = roundBudget2(((salTotal + gpf + gsj + psr + pts + ch10 + ch11 + posAllow + monthlyAllow + colX) * 12) + (colY + colZ + colAA));

    const ae = 0, af = 0, ag = 0, ah = 0, ai = 0, aj = 0;
    const akVal = roundBudget2((ai + aj) * 12);
    const alVal = roundBudget2(abVal + akVal);

    const amVal = 0;
    const houseRent = Number(rec.house_rent || 0) || 0;
    const rentMonths = houseRent > 0 ? 12 : 0;
    const apVal = roundBudget2(houseRent * rentMonths);

    const c1Type = String(rec.child1_school_type || '').trim() || 'โปรดเลือก';
    const c1Grade = String(rec.child1_grade || '').trim() || 'โปรดเลือก';
    const c1Amt = Number(rec.child1_tuition || 0) || 0;

    const c2Type = String(rec.child2_school_type || '').trim() || 'โปรดเลือก';
    const c2Grade = String(rec.child2_grade || '').trim() || 'โปรดเลือก';
    const c2Amt = Number(rec.child2_tuition || 0) || 0;

    const c3Type = String(rec.child3_school_type || '').trim() || 'โปรดเลือก';
    const c3Grade = String(rec.child3_grade || '').trim() || 'โปรดเลือก';
    const c3Amt = Number(rec.child3_tuition || 0) || 0;

    const azVal = roundBudget2(c1Amt + c2Amt + c3Amt);
    const baVal = roundBudget2(alVal + apVal + azVal + (amVal * 12));
    const bbVal = roundBudget2(colZ + colAA);
    const bcVal = roundBudget2(baVal + bbVal);

    // A–G: ข้อมูลส่วนตัวและสังกัด
    setText(r, 0, loc.province);
    setText(r, 1, loc.amphoe);
    setText(r, 2, loc.tambon);
    setText(r, 3, loc.workplace);
    setText(r, 4, fullname);
    setText(r, 5, posNoClean, true);
    setText(r, 6, statusLabel);

    // H–AB: ข้าราชการ / ลูกจ้างประจำ
    setText(r, 7, posInfo.positionName);
    setText(r, 8, '');
    setText(r, 9, posInfo.levelFormLabel);
    setText(r, 10, appointDate, true);
    setNum(r, 11, salary);
    setFormula(r, 12, `ROUND(L${r}*0.03,2)`, step3);
    setFormula(r, 13, `ROUND((L${r}+M${r})*0.06,2)`, step6);
    setFormula(r, 14, `L${r}+M${r}+N${r}`, salTotal);
    setNum(r, 15, gpf);
    setNum(r, 16, gsj);
    setNum(r, 17, psr);
    setNum(r, 18, pts);
    setNum(r, 19, ch10);
    setNum(r, 20, ch11);
    setNum(r, 21, posAllow);
    setNum(r, 22, monthlyAllow);
    setNum(r, 23, colX);
    setNum(r, 24, colY);
    setNum(r, 25, colZ);
    setNum(r, 26, colAA);
    setFormula(r, 27, `((O${r}+SUM(P${r}:X${r}))*12)+SUM(Y${r}:AA${r})`, abVal);

    // AC–AL: พนักงานจ้าง/อื่นๆ และรวมเงินเดือน
    setText(r, 28, 'โปรดเลือก');
    setText(r, 29, '');
    setNum(r, 30, ae);
    setNum(r, 31, af);
    setNum(r, 32, ag);
    setNum(r, 33, ah);
    setNum(r, 34, ai);
    setNum(r, 35, aj);
    setFormula(r, 36, `((AI${r}+AJ${r})*12)`, akVal);
    setFormula(r, 37, `AB${r}+AK${r}`, alVal);

    // AM–BC: สิทธิประโยชน์ ค่าเช่าบ้าน ค่าเล่าเรียนบุตร 1-3 และรวมทั้งปี
    setNum(r, 38, amVal);
    setNum(r, 39, houseRent);
    setNum(r, 40, rentMonths, '#,##0');
    setFormula(r, 41, `AN${r}*AO${r}`, apVal);
    setText(r, 42, c1Type);
    setText(r, 43, c1Grade);
    setNum(r, 44, c1Amt);
    setText(r, 45, c2Type);
    setText(r, 46, c2Grade);
    setNum(r, 47, c2Amt);
    setText(r, 48, c3Type);
    setText(r, 49, c3Grade);
    setNum(r, 50, c3Amt);
    setFormula(r, 51, `SUM(AS${r},AV${r},AY${r})`, azVal);
    setFormula(r, 52, `AL${r}+AP${r}+AZ${r}+(AM${r}*12)`, baVal);
    setFormula(r, 53, `Z${r}+AA${r}`, bbVal);
    setFormula(r, 54, `BA${r}+BB${r}`, bcVal);

    // สะสมยอดรวมสำหรับ Row 12
    const rowNumMap = {
      11: salary, 12: step3, 13: step6, 14: salTotal,
      15: gpf, 16: gsj, 17: psr, 18: pts, 19: ch10, 20: ch11, 21: posAllow, 22: monthlyAllow,
      23: colX, 24: colY, 25: colZ, 26: colAA, 27: abVal,
      30: ae, 31: af, 32: ag, 33: ah, 34: ai, 35: aj, 36: akVal, 37: alVal,
      38: amVal, 39: houseRent, 40: rentMonths, 41: apVal,
      44: c1Amt, 47: c2Amt, 50: c3Amt, 51: azVal, 52: baVal, 53: bbVal, 54: bcVal
    };
    for (const c of sumCols) {
      totalsByCol[c] = roundBudget2(totalsByCol[c] + (rowNumMap[c] || 0));
    }
  });

  // =========================================================================
  // 4. แถว "รวมทั้งสิ้น" ด้านบนตาราง (Row 12) + สรุปยอดบนหัวแบบฟอร์ม (Rows 4–5)
  // =========================================================================
  setText(12, 0, 'รวมทั้งสิ้น');
  setFormula(12, 6, `COUNTA(E${startDataRow}:E${endDataRow})`, dataRows.length, '#,##0');
  for (const c of sumCols) {
    const colLetter = X.utils.encode_col(c);
    const fmt = c === 40 ? '#,##0' : '#,##0.00';
    setFormula(12, c, `SUM(${colLetter}${startDataRow}:${colLetter}${endDataRow})`, totalsByCol[c], fmt);
  }

  const grandTotalYear = totalsByCol[54] || 0;
  const grandTotalRounded = Math.ceil(grandTotalYear / 100) * 100;
  setFormula(5, 29, `COUNTA(E${startDataRow}:E${endDataRow})`, dataRows.length, '#,##0');
  setFormula(5, 31, '$BC$12', grandTotalYear, '#,##0.00');
  setFormula(4, 29, 'AD5', dataRows.length, '#,##0');
  setFormula(4, 31, 'ROUNDUP(AF5,-2)', grandTotalRounded, '#,##0.00');

  // กำหนดขอบเขตชีต A1:BC{endDataRow}
  ws['!ref'] = X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: endDataRow - 1, c: 54 } });

  // Merge Cells ตามแบบฟอร์มมาตรฐาน 755VK_5_1_07
  ws['!merges'] = [
    'D1:BC1', 'D2:BC2', 'D3:BC3',
    'Z4:AC4', 'Z5:AC5', 'A7:F7',
    'A9:G9', 'H9:AA9', 'AB9:AB11', 'AC9:AJ9', 'AK9:AK11', 'AL9:AL11',
    'AM9:AM11', 'AN9:AP10', 'AQ9:AS9', 'AT9:AV9', 'AW9:AY9',
    'AZ9:AZ11', 'BA9:BA11', 'BB9:BB11', 'BC9:BC11',
    'A10:A11', 'B10:B11', 'C10:C11', 'D10:D11', 'E10:E11', 'F10:F11', 'G10:G11',
    'H10:J10', 'K10:K11', 'L10:L11', 'M10:M11', 'N10:N11', 'O10:O11',
    'P10:P11', 'Q10:Q11', 'R10:R11', 'S10:S11', 'T10:T11', 'U10:U11',
    'V10:W10', 'X10:X11', 'Y10:Y11', 'Z10:AA10',
    'AC10:AD10', 'AE10:AE11', 'AF10:AF11', 'AG10:AG11', 'AH10:AH11', 'AI10:AI11', 'AJ10:AJ11',
    'AQ10:AQ11', 'AR10:AR11', 'AS10:AS11', 'AT10:AT11', 'AU10:AU11', 'AV10:AV11',
    'AW10:AW11', 'AX10:AX11', 'AY10:AY11',
    'A12:E12'
  ].map((rng) => X.utils.decode_range(rng));

  // ความกว้างคอลัมน์ 55 คอลัมน์ (A-BC)
  ws['!cols'] = [
    { wch: 12 }, { wch: 16 }, { wch: 15 }, { wch: 24 }, { wch: 26 }, { wch: 18 }, { wch: 14 }, // A-G
    { wch: 24 }, { wch: 14 }, { wch: 22 }, { wch: 14 }, // H-K
    { wch: 14 }, { wch: 13 }, { wch: 13 }, { wch: 15 }, // L-O
    { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, // P-U
    { wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, // V-AA
    { wch: 18 }, // AB
    { wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, // AC-AJ
    { wch: 16 }, { wch: 18 }, // AK-AL
    { wch: 13 }, { wch: 13 }, { wch: 11 }, { wch: 15 }, // AM-AP
    { wch: 18 }, { wch: 15 }, { wch: 13 }, // AQ-AS
    { wch: 18 }, { wch: 15 }, { wch: 13 }, // AT-AV
    { wch: 18 }, { wch: 15 }, { wch: 13 }, // AW-AY
    { wch: 15 }, { wch: 18 }, { wch: 14 }, { wch: 20 } // AZ-BC
  ];

  const wb = X.utils.book_new();
  X.utils.book_append_sheet(wb, ws, 'คำนวณเงินเดือน(รพ.สต.)');
  return {
    workbook: wb,
    summary: {
      rowCount: dataRows.length,
      totalSalaryMonthly: totalsByCol[11],
      totalCivilAnnual: totalsByCol[27],
      totalHouseRentAnnual: totalsByCol[41],
      totalChildTuition: totalsByCol[51],
      grandTotalAnnual: totalsByCol[54],
      grandTotalRounded
    }
  };
}

async function exportBudgetSalaryExcel() {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  if (typeof XLSX === 'undefined') {
    alert('ไม่พบไลบรารี SheetJS (XLSX) กรุณารีเฟรชหน้าเว็บแล้วลองใหม่');
    return;
  }
  const btn = document.getElementById('btnExportBudgetSalaryExcel');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ กำลังดึงข้อมูลจริงและสร้างไฟล์ 55 คอลัมน์...';
  }
  try {
    const actorCid = getActiveActorCid();
    const res = await apiPost({
      action: 'export_budget_salary_data',
      requester_cid: actorCid,
      admin_cid: actorCid
    });
    if (!res || !res.success) {
      alert((res && res.message) || 'ไม่สามารถดึงข้อมูลบุคลากรสำหรับสร้างไฟล์คำนวณเงินเดือนได้');
      return;
    }
    const rows = res.rows || [];
    if (rows.length === 0) {
      alert('ไม่พบข้อมูลบุคลากรในตาราง personnel_data70');
      return;
    }

    const { workbook, summary } = buildBudgetSalaryWorkbook(rows, XLSX);
    const todayIso = new Date(Date.now() + (7 * 60 * 60 * 1000)).toISOString().slice(0, 10);
    const filename = res.filename || `755VKรพสต_ข้อมูล_${todayIso}.xlsx`;
    XLSX.writeFile(workbook, filename);

    alert(
      `✅ ส่งออกไฟล์ "${filename}" สำเร็จ!\n\n` +
      `• ชีต: คำนวณเงินเดือน(รพ.สต.) (ครบ 55 คอลัมน์ A–BC พร้อมสูตร Excel)\n` +
      `• จำนวนบุคลากรจริงจากฐานข้อมูล: ${summary.rowCount.toLocaleString('th-TH')} คน\n` +
      `• รวมเงินเดือน ณ 1 ต.ค. 69 (คอลัมน์ L): ${summary.totalSalaryMonthly.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท\n` +
      `• รวมค่าเช่าบ้านทั้งปี (คอลัมน์ AP): ${summary.totalHouseRentAnnual.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท\n` +
      `• รวมค่าการศึกษาบุตร (คอลัมน์ AZ): ${summary.totalChildTuition.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท\n` +
      `• รวมทั้งสิ้นหนึ่งปีงบประมาณ (คอลัมน์ BC): ${summary.grandTotalAnnual.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท`
    );
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการส่งออกไฟล์คำนวณเงินเดือน: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '📑 ส่งออกคำนวณเงินเดือน (รพ.สต.) - ข้อมูลจริง';
    }
  }
}

// ============================================================================
// ส่วนที่ 8: ระบบวางแผนกรอบอัตรากำลังและจัดคนลงสู่ตำแหน่ง (🏛️ Manpower Framework)
// รองรับ 133 รพ.สต. แยก 4 กลุ่มงาน + ผังโครงสร้างองค์กร + ผูกบุคลากรจริง + ซิงก์ data70/tbmain
// ============================================================================
const MF_WORK_GROUPS = [
  { key: 'ผอ.รพ.สต.', title: 'ผู้อำนวยการโรงพยาบาลส่งเสริมสุขภาพตำบล', icon: '👑', color: '#92400e', bg: '#fffbeb', border: '#fcd34d' },
  { key: 'กลุ่มบริหารสาธารณสุข', title: 'กลุ่มบริหารสาธารณสุข', icon: '📁', color: '#1e40af', bg: '#eff6ff', border: '#93c5fd' },
  { key: 'กลุ่มส่งเสริมป้องกันควบคุมโรค', title: 'กลุ่มส่งเสริมป้องกันควบคุมโรค', icon: '🩺', color: '#0f766e', bg: '#f0fdfa', border: '#5eead4' },
  { key: 'กลุ่มเวชปฏิบัติครอบครัว', title: 'กลุ่มเวชปฏิบัติครอบครัว', icon: '👨‍👩‍👧‍👦', color: '#6b21a8', bg: '#faf5ff', border: '#d8b4fe' }
];

const MF_LEVEL_OPTIONS = [
  'ปก./ชก.',
  'ปง./ชง.',
  'ปฏิบัติการ',
  'ชำนาญการ',
  'ชำนาญการพิเศษ',
  'เชี่ยวชาญ',
  'ปฏิบัติงาน',
  'ชำนาญงาน',
  'อาวุโส',
  'ทักษะพิเศษ',
  'ไม่มี'
];

// แม่แบบกรอบอัตรากำลังมาตรฐานตามขนาด S (7 อัตรา), M (12 อัตรา), L (14 อัตรา) ของ อบจ.ศรีสะเกษ
const MF_SIZE_TEMPLATES = {
  S: [
    { work_group: 'ผอ.รพ.สต.', framework_position: 'ผู้อำนวยการโรงพยาบาลส่งเสริมสุขภาพตำบล', framework_level: 'ชำนาญการ' },
    { work_group: 'กลุ่มบริหารสาธารณสุข', framework_position: 'นักวิชาการสาธารณสุข', framework_level: 'ปก./ชก.' },
    { work_group: 'กลุ่มบริหารสาธารณสุข', framework_position: 'เจ้าพนักงานการเงินและบัญชี', framework_level: 'ปง./ชง.' },
    { work_group: 'กลุ่มส่งเสริมป้องกันควบคุมโรค', framework_position: 'พยาบาลวิชาชีพ', framework_level: 'ปก./ชก.' },
    { work_group: 'กลุ่มส่งเสริมป้องกันควบคุมโรค', framework_position: 'นักสาธารณสุข', framework_level: 'ปก./ชก.' },
    { work_group: 'กลุ่มเวชปฏิบัติครอบครัว', framework_position: 'พยาบาลวิชาชีพ', framework_level: 'ชำนาญการพิเศษ' },
    { work_group: 'กลุ่มเวชปฏิบัติครอบครัว', framework_position: 'นักสาธารณสุข', framework_level: 'ปก./ชก.' }
  ],
  M: [
    { work_group: 'ผอ.รพ.สต.', framework_position: 'ผู้อำนวยการโรงพยาบาลส่งเสริมสุขภาพตำบล', framework_level: 'ชำนาญการพิเศษ' },
    { work_group: 'กลุ่มบริหารสาธารณสุข', framework_position: 'นักสาธารณสุข', framework_level: 'ปก./ชก.' },
    { work_group: 'กลุ่มบริหารสาธารณสุข', framework_position: 'เจ้าพนักงานการเงินและบัญชี', framework_level: 'ปง./ชง.' },
    { work_group: 'กลุ่มบริหารสาธารณสุข', framework_position: 'เจ้าพนักงานธุรการ', framework_level: 'ปง./ชง.' },
    { work_group: 'กลุ่มส่งเสริมป้องกันควบคุมโรค', framework_position: 'พยาบาลวิชาชีพ', framework_level: 'ปก./ชก.' },
    { work_group: 'กลุ่มส่งเสริมป้องกันควบคุมโรค', framework_position: 'นักวิชาการสาธารณสุข', framework_level: 'ปก./ชก.' },
    { work_group: 'กลุ่มส่งเสริมป้องกันควบคุมโรค', framework_position: 'นักสาธารณสุข', framework_level: 'ปก./ชก.' },
    { work_group: 'กลุ่มเวชปฏิบัติครอบครัว', framework_position: 'พยาบาลวิชาชีพ', framework_level: 'ชำนาญการ' },
    { work_group: 'กลุ่มเวชปฏิบัติครอบครัว', framework_position: 'พยาบาลวิชาชีพ', framework_level: 'ปก./ชก.' },
    { work_group: 'กลุ่มเวชปฏิบัติครอบครัว', framework_position: 'นักสาธารณสุข', framework_level: 'ปก./ชก.' },
    { work_group: 'กลุ่มเวชปฏิบัติครอบครัว', framework_position: 'แพทย์แผนไทย', framework_level: 'ปก./ชก.' },
    { work_group: 'กลุ่มเวชปฏิบัติครอบครัว', framework_position: 'เจ้าพนักงานทันตสาธารณสุข', framework_level: 'ปง./ชง.' }
  ],
  L: [
    { work_group: 'ผอ.รพ.สต.', framework_position: 'ผู้อำนวยการโรงพยาบาลส่งเสริมสุขภาพตำบล', framework_level: 'ชำนาญการพิเศษ' },
    { work_group: 'กลุ่มบริหารสาธารณสุข', framework_position: 'นักสาธารณสุข', framework_level: 'ปก./ชก.' },
    { work_group: 'กลุ่มบริหารสาธารณสุข', framework_position: 'เจ้าพนักงานการเงินและบัญชี', framework_level: 'ปง./ชง.' },
    { work_group: 'กลุ่มบริหารสาธารณสุข', framework_position: 'เจ้าพนักงานธุรการ', framework_level: 'ปง./ชง.' },
    { work_group: 'กลุ่มส่งเสริมป้องกันควบคุมโรค', framework_position: 'พยาบาลวิชาชีพ', framework_level: 'ปก./ชก.' },
    { work_group: 'กลุ่มส่งเสริมป้องกันควบคุมโรค', framework_position: 'นักวิชาการสาธารณสุข', framework_level: 'ปก./ชก.' },
    { work_group: 'กลุ่มส่งเสริมป้องกันควบคุมโรค', framework_position: 'นักสาธารณสุข', framework_level: 'ปก./ชก.' },
    { work_group: 'กลุ่มส่งเสริมป้องกันควบคุมโรค', framework_position: 'เจ้าพนักงานทันตสาธารณสุข', framework_level: 'ปง./ชง.' },
    { work_group: 'กลุ่มเวชปฏิบัติครอบครัว', framework_position: 'พยาบาลวิชาชีพ', framework_level: 'ชำนาญการพิเศษ' },
    { work_group: 'กลุ่มเวชปฏิบัติครอบครัว', framework_position: 'พยาบาลวิชาชีพ', framework_level: 'ชำนาญการพิเศษ' },
    { work_group: 'กลุ่มเวชปฏิบัติครอบครัว', framework_position: 'นักวิชาการสาธารณสุข', framework_level: 'ปก./ชก.' },
    { work_group: 'กลุ่มเวชปฏิบัติครอบครัว', framework_position: 'นักสาธารณสุข', framework_level: 'ปก./ชก.' },
    { work_group: 'กลุ่มเวชปฏิบัติครอบครัว', framework_position: 'แพทย์แผนไทย', framework_level: 'ปก./ชก.' },
    { work_group: 'กลุ่มเวชปฏิบัติครอบครัว', framework_position: 'เจ้าพนักงานเภสัชกรรม', framework_level: 'ปง./ชง.' }
  ]
};

let mfState = {
  currentSmlSeq: 1,
  viewMode: 'table', // 'table' | 'org'
  isSavedInDb: false,
  slots: [],
  localStaff: [],
  allPersonnel: [],
  personnelMap: new Map(),
  allAssignedMap: new Map() // cid -> { sml_seq, hname, work_group, slot_order, new_position_no, framework_position }
};

function getMfHospitalBySmlSeq(smlSeq) {
  const n = Number(smlSeq || 1);
  return DATA70_HOSPITALS.find((h) => h.sml_seq === n) || DATA70_HOSPITALS[0];
}

function normalizeMfWorkGroupClient(raw) {
  const s = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!s) return 'กลุ่มเวชปฏิบัติครอบครัว';
  if (s.includes('ผอ') || s.includes('ผู้อำนวยการ')) return 'ผอ.รพ.สต.';
  if (s.includes('บริหาร')) return 'กลุ่มบริหารสาธารณสุข';
  if (s.includes('ส่งเสริม') || s.includes('ป้องกัน') || s.includes('ควบคุมโรค')) return 'กลุ่มส่งเสริมป้องกันควบคุมโรค';
  if (s.includes('เวชปฏิบัติ')) return 'กลุ่มเวชปฏิบัติครอบครัว';
  return 'กลุ่มเวชปฏิบัติครอบครัว';
}

function getTodayThaiDateISO() {
  const th = new Date(Date.now() + (7 * 60 * 60 * 1000));
  const beYr = th.getUTCFullYear() + 543;
  const mo = String(th.getUTCMonth() + 1).padStart(2, '0');
  const dy = String(th.getUTCDate()).padStart(2, '0');
  return `${beYr}-${mo}-${dy}`;
}

function initManpowerHospitalDropdown() {
  const sel = document.getElementById('mfHospitalSelect');
  if (!sel || sel.options.length >= DATA70_HOSPITALS.length) return;
  sel.innerHTML = DATA70_HOSPITALS.map((h) =>
    `<option value="${h.sml_seq}">${h.sml_seq}. ${escAdminHtml(h.hname)} [ขนาด ${h.sml_size}]</option>`
  ).join('');
}

async function openManpowerFrameworkModal(initialSmlSeq) {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  initManpowerHospitalDropdown();
  const modal = document.getElementById('manpowerFrameworkModal');
  if (!modal) return;

  const dateInput = document.getElementById('mfChangeDateInput');
  if (dateInput && !dateInput.value) {
    dateInput.value = getTodayThaiDateISO();
  }

  let targetSeq = Number(initialSmlSeq || mfState.currentSmlSeq || 1);
  // หากแอดมินกรอง รพ.สต. ไว้ในหน้าตาราง data70 ให้เปิดตรงกับ รพ.สต. นั้นอัตโนมัติ
  const filterHospEl = document.getElementById('admD70FilterHosp');
  if (!initialSmlSeq && filterHospEl && filterHospEl.value) {
    const matched = DATA70_HOSPITALS.find((h) => h.hname === filterHospEl.value);
    if (matched) targetSeq = matched.sml_seq;
  }
  if (targetSeq < 1 || targetSeq > 133) targetSeq = 1;

  modal.style.display = 'flex';
  switchManpowerView('table');
  await loadManpowerFramework(targetSeq, mfState.allPersonnel.length === 0);
}

function closeManpowerFrameworkModal() {
  const modal = document.getElementById('manpowerFrameworkModal');
  if (modal) modal.style.display = 'none';
}

function onManpowerHospitalSelectChange() {
  const sel = document.getElementById('mfHospitalSelect');
  if (!sel) return;
  const seq = Number(sel.value || 1);
  loadManpowerFramework(seq, false);
}

function navigateManpowerHospital(delta) {
  const next = mfState.currentSmlSeq + Number(delta || 0);
  if (next < 1 || next > DATA70_HOSPITALS.length) return;
  loadManpowerFramework(next, false);
}

function buildStandardDraftSlotsForHospital(hosp, localStaff) {
  const sizeKey = MF_SIZE_TEMPLATES[hosp.sml_size] ? hosp.sml_size : 'M';
  const baseTpl = MF_SIZE_TEMPLATES[sizeKey].map((t, i) => ({
    sml_seq: hosp.sml_seq,
    hname: hosp.hname,
    work_group: t.work_group,
    slot_order: i + 1,
    old_position_no: '',
    new_position_no: '',
    framework_position: t.framework_position,
    framework_level: t.framework_level,
    assigned_cid: '',
    acting_note: '',
    remark: ''
  }));

  // จับคู่บุคลากรจริงใน รพ.สต. นี้ลงตำแหน่งตามกลุ่มงานอัตโนมัติ (ไม่ซ้ำกับ รพ.สต. อื่น และไม่ดึงผู้ที่พ้นจากตำแหน่งข้อ 3-6)
  const usedCids = new Set();
  const remainingStaff = [];
  for (const p of (localStaff || [])) {
    if (isSeparatedEmploymentStatus(p.employment_status)) continue;
    const cid = String(p.cid || '').replace(/[^0-9]/g, '').trim();
    if (cid.length !== 13) continue;
    const otherAssign = mfState.allAssignedMap.get(cid);
    if (otherAssign && otherAssign.sml_seq !== hosp.sml_seq) continue;

    const wg = normalizeMfWorkGroupClient(p.work_group);
    const emptySlot = baseTpl.find((sl) => sl.work_group === wg && !sl.assigned_cid);
    if (emptySlot) {
      emptySlot.assigned_cid = cid;
      emptySlot.old_position_no = String(p.position_no || '').trim();
      emptySlot.new_position_no = String(p.position_no || '').trim();
      if (p.current_position) {
        const parsedPos = parseBudgetPositionAndLevel(p.current_position, p.current_level, '');
        if (wg === 'ผอ.รพ.สต.') {
          emptySlot.framework_position = `ผู้อำนวยการโรงพยาบาลส่งเสริมสุขภาพตำบล (${parsedPos.positionName})`;
        } else {
          emptySlot.framework_position = parsedPos.positionName;
        }
        if (p.current_level && p.current_level !== 'ไม่มี') {
          emptySlot.framework_level = p.current_level;
        }
      }
      usedCids.add(cid);
    } else {
      remainingStaff.push(p);
    }
  }

  // หากมีบุคลากรจริงเกินจำนวนช่องในกลุ่มงาน ให้เติมลงช่องว่างกลุ่มอื่นหรือเพิ่มช่องให้อัตโนมัติ
  for (const p of remainingStaff) {
    const cid = String(p.cid || '').replace(/[^0-9]/g, '').trim();
    if (!cid || usedCids.has(cid)) continue;
    const wg = normalizeMfWorkGroupClient(p.work_group);
    const parsedPos = parseBudgetPositionAndLevel(p.current_position, p.current_level, '');
    baseTpl.push({
      sml_seq: hosp.sml_seq,
      hname: hosp.hname,
      work_group: wg,
      slot_order: baseTpl.length + 1,
      old_position_no: String(p.position_no || '').trim(),
      new_position_no: String(p.position_no || '').trim(),
      framework_position: parsedPos.positionName || p.current_position || '',
      framework_level: p.current_level || 'ปก./ชก.',
      assigned_cid: cid,
      acting_note: '',
      remark: ''
    });
    usedCids.add(cid);
  }

  resequenceMfSlots(baseTpl);
  return baseTpl;
}

function resequenceMfSlots(slots) {
  const orderMap = new Map(MF_WORK_GROUPS.map((g, idx) => [g.key, idx]));
  slots.sort((a, b) => {
    const ga = orderMap.has(a.work_group) ? orderMap.get(a.work_group) : 99;
    const gb = orderMap.has(b.work_group) ? orderMap.get(b.work_group) : 99;
    if (ga !== gb) return ga - gb;
    return Number(a.slot_order || 0) - Number(b.slot_order || 0);
  });
  slots.forEach((s, i) => { s.slot_order = i + 1; });
}

async function loadManpowerFramework(smlSeq, includePersonnel = false) {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    closeManpowerFrameworkModal();
    return;
  }

  const hosp = getMfHospitalBySmlSeq(smlSeq);
  mfState.currentSmlSeq = hosp.sml_seq;

  const sel = document.getElementById('mfHospitalSelect');
  if (sel) sel.value = String(hosp.sml_seq);
  const btnPrev = document.getElementById('btnMfPrevHosp');
  const btnNext = document.getElementById('btnMfNextHosp');
  if (btnPrev) btnPrev.disabled = hosp.sml_seq <= 1;
  if (btnNext) btnNext.disabled = hosp.sml_seq >= DATA70_HOSPITALS.length;

  const badge = document.getElementById('mfSaveStatusBadge');
  if (badge) {
    badge.textContent = '⏳ กำลังโหลดข้อมูล...';
    badge.style.background = '#fef9c3';
    badge.style.color = '#854d0e';
  }
  const container = document.getElementById('mfTableContainer');
  if (container) {
    container.innerHTML = '<div style="text-align:center; padding:24px; color:#64748b;">⏳ กำลังโหลดกรอบอัตรากำลังและเชื่อมโยงฐานข้อมูลบุคลากรจริง...</div>';
  }

  try {
    const actorCid = getActiveActorCid();
    const res = await apiPost({
      action: 'get_manpower_framework',
      requester_cid: actorCid,
      admin_cid: actorCid,
      sml_seq: hosp.sml_seq,
      hname: hosp.hname,
      include_personnel: Boolean(includePersonnel || mfState.allPersonnel.length === 0)
    });

    if (!res || !res.success) {
      if (container) {
        container.innerHTML = `<div style="text-align:center; padding:20px; color:#dc2626;">❌ ${escAdminHtml((res && res.message) || 'โหลดกรอบอัตรากำลังไม่สำเร็จ')}</div>`;
      }
      return;
    }

    if (Array.isArray(res.all_personnel)) {
      mfState.allPersonnel = res.all_personnel;
      mfState.personnelMap = new Map();
      for (const p of res.all_personnel) {
        if (p.cid) mfState.personnelMap.set(p.cid, p);
      }
    }
    mfState.localStaff = res.local_staff || [];
    mfState.allAssignedMap = new Map();
    for (const a of (res.all_assigned || [])) {
      if (a.cid) mfState.allAssignedMap.set(a.cid, a);
    }

    mfState.isSavedInDb = Boolean(res.is_saved && Array.isArray(res.slots) && res.slots.length > 0);
    if (mfState.isSavedInDb) {
      mfState.slots = res.slots.map((s) => ({
        sml_seq: hosp.sml_seq,
        hname: hosp.hname,
        work_group: normalizeMfWorkGroupClient(s.work_group),
        slot_order: Number(s.slot_order || 0),
        old_position_no: s.old_position_no || '',
        new_position_no: s.new_position_no || '',
        framework_position: s.framework_position || '',
        framework_level: s.framework_level || '',
        assigned_cid: s.assigned_cid || '',
        acting_note: s.acting_note || '',
        remark: s.remark || ''
      }));
      resequenceMfSlots(mfState.slots);
    } else {
      mfState.slots = buildStandardDraftSlotsForHospital(hosp, mfState.localStaff);
    }

    if (badge) {
      if (mfState.isSavedInDb) {
        badge.textContent = `✅ บันทึกในฐานข้อมูลแล้ว (ขนาด ${hosp.sml_size})`;
        badge.style.background = '#dcfce7';
        badge.style.color = '#166534';
      } else {
        badge.textContent = `📝 ร่างอัตโนมัติขนาด ${hosp.sml_size} (ยังไม่บันทึก)`;
        badge.style.background = '#fef3c7';
        badge.style.color = '#92400e';
      }
    }

    renderManpowerSummaryCards();
    renderManpowerEditor();
    if (mfState.viewMode === 'org') {
      renderManpowerOrgChart();
    }
  } catch (err) {
    if (container) {
      container.innerHTML = `<div style="text-align:center; padding:20px; color:#dc2626;">เกิดข้อผิดพลาด: ${escAdminHtml(err.message)}</div>`;
    }
  }
}

function resetManpowerToStandardDraft() {
  const hosp = getMfHospitalBySmlSeq(mfState.currentSmlSeq);
  if (!confirm(`ต้องการสร้างกรอบอัตรากำลังมาตรฐานขนาด ${hosp.sml_size} ของ "${hosp.hname}" ใหม่ โดยจับคู่บุคลากรจริงจาก data70 หรือไม่?`)) {
    return;
  }
  mfState.slots = buildStandardDraftSlotsForHospital(hosp, mfState.localStaff);
  renderManpowerSummaryCards();
  renderManpowerEditor();
  if (mfState.viewMode === 'org') renderManpowerOrgChart();
}

function renderManpowerSummaryCards() {
  const total = mfState.slots.length;
  const occupied = mfState.slots.filter((s) => s.assigned_cid && s.assigned_cid.length === 13).length;
  const vacant = total - occupied;
  const acting = mfState.slots.filter((s) => String(s.acting_note || '').trim() !== '').length;

  const elT = document.getElementById('mfStatTotal');
  const elO = document.getElementById('mfStatOccupied');
  const elV = document.getElementById('mfStatVacant');
  const elA = document.getElementById('mfStatActing');
  if (elT) elT.textContent = `${total} อัตรา`;
  if (elO) elO.textContent = `${occupied} คน`;
  if (elV) elV.textContent = `${vacant} อัตรา`;
  if (elA) elA.textContent = `${acting} คน`;
}

function switchManpowerView(mode) {
  mfState.viewMode = mode === 'org' ? 'org' : 'table';
  const tblEl = document.getElementById('mfTableContainer');
  const orgEl = document.getElementById('mfOrgChartContainer');
  const btnT = document.getElementById('btnMfViewTable');
  const btnO = document.getElementById('btnMfViewOrg');
  if (tblEl) tblEl.style.display = mfState.viewMode === 'table' ? 'block' : 'none';
  if (orgEl) orgEl.style.display = mfState.viewMode === 'org' ? 'block' : 'none';
  if (btnT) {
    btnT.style.background = mfState.viewMode === 'table' ? '#1e40af' : '#fff';
    btnT.style.color = mfState.viewMode === 'table' ? '#fff' : '#1e40af';
  }
  if (btnO) {
    btnO.style.background = mfState.viewMode === 'org' ? '#1e40af' : '#fff';
    btnO.style.color = mfState.viewMode === 'org' ? '#fff' : '#1e40af';
  }
  if (mfState.viewMode === 'org') {
    renderManpowerOrgChart();
  }
}

function renderManpowerEditor() {
  const container = document.getElementById('mfTableContainer');
  if (!container) return;

  const htmlBlocks = MF_WORK_GROUPS.map((grp) => {
    const groupSlots = mfState.slots
      .map((s, idx) => ({ slot: s, idx }))
      .filter((item) => item.slot.work_group === grp.key);
    const grpOcc = groupSlots.filter((it) => it.slot.assigned_cid && it.slot.assigned_cid.length === 13).length;
    const grpVac = groupSlots.length - grpOcc;

    const rowsHtml = groupSlots.length === 0
      ? `<tr><td colspan="6" align="center" style="padding:12px; color:#64748b;">ยังไม่มีตำแหน่งในกลุ่มงานนี้ (กดปุ่ม "+ เพิ่มตำแหน่ง" ด้านขวาบนเพื่อเพิ่ม)</td></tr>`
      : groupSlots.map(({ slot, idx }) => {
          const person = slot.assigned_cid ? mfState.personnelMap.get(slot.assigned_cid) : null;
          const levelOptionsHtml = MF_LEVEL_OPTIONS.map((lv) =>
            `<option value="${escAdminHtml(lv)}"${slot.framework_level === lv ? ' selected' : ''}>${escAdminHtml(lv)}</option>`
          ).join('') + (slot.framework_level && !MF_LEVEL_OPTIONS.includes(slot.framework_level)
            ? `<option value="${escAdminHtml(slot.framework_level)}" selected>${escAdminHtml(slot.framework_level)}</option>`
            : '');

          let assignCellHtml = '';
          if (slot.assigned_cid && slot.assigned_cid.length === 13) {
            const pName = person ? person.fullname : slot.assigned_cid;
            const pPos = person ? `${person.current_position || ''}${person.current_level && person.current_level !== 'ไม่มี' ? ' ' + person.current_level : ''}`.trim() : '-';
            const pSal = person ? Number(person.salary || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00';
            const movedTag = person && person.sml_seq && person.sml_seq !== mfState.currentSmlSeq
              ? `<div style="font-size:10.5px; color:#b45309; margin-top:2px;">⚠️ ย้ายมาจากลำดับ ${person.sml_seq} (${escAdminHtml(person.hname || '')})</div>`
              : '';
            assignCellHtml = `
              <div style="background:#f0fdf4; border:1px solid #86efac; border-radius:5px; padding:6px 8px;">
                <div style="display:flex; justify-content:space-between; align-items:start; gap:4px;">
                  <div>
                    <div style="font-weight:bold; color:#14532d; font-size:12.5px;">👤 ${escAdminHtml(pName)}</div>
                    <div style="font-family:Consolas, monospace; font-size:11px; color:#1e3a8a;">${escAdminHtml(slot.assigned_cid)}</div>
                  </div>
                  <button type="button" onclick="unassignMfSlot(${idx})" title="ปลดผู้ครองตำแหน่งออกเพื่อเป็นอัตราว่าง" style="background:#fee2e2; color:#b91c1c; border:1px solid #fca5a5; border-radius:4px; padding:2px 6px; font-size:11px; cursor:pointer; font-weight:bold;">✕ ปลดออก</button>
                </div>
                <div style="font-size:11px; color:#334155; margin-top:3px;">
                  ตำแหน่งจริง: <b>${escAdminHtml(pPos || '-')}</b> | เงินเดือน: <b style="color:#15803d;">${pSal}</b> บ.
                </div>
                ${movedTag}
              </div>
            `;
          } else {
            assignCellHtml = `
              <div style="position:relative;">
                <div style="display:flex; align-items:center; gap:5px; margin-bottom:4px;">
                  <span style="display:inline-block; background:#fef2f2; color:#dc2626; border:1px solid #fca5a5; padding:2px 7px; border-radius:4px; font-weight:bold; font-size:11.5px;">[ อัตราว่าง ]</span>
                  <span style="font-size:11px; color:#64748b;">ค้นหาเพื่อผูกบุคลากรจริง:</span>
                </div>
                <input type="text" id="mfSearchPerson_${idx}" oninput="onMfPersonSearchInput(${idx}, this.value)" onfocus="onMfPersonSearchInput(${idx}, this.value)" onblur="setTimeout(function(){ var b=document.getElementById('mfSearchResults_${idx}'); if(b) b.style.display='none'; }, 180)" placeholder="พิมพ์ชื่อ-สกุล หรือเลข 13 หลัก..." autocomplete="off" style="width:100%; box-sizing:border-box; padding:5px 7px; font-size:12px; border:1px solid #94a3b8; border-radius:4px; background:#fff;">
                <div id="mfSearchResults_${idx}" style="display:none; position:absolute; left:0; right:0; top:100%; z-index:40; max-height:185px; overflow-y:auto; background:#fff; border:1px solid #2563eb; border-radius:5px; box-shadow:0 6px 16px rgba(15,23,42,0.18); margin-top:2px;"></div>
              </div>
            `;
          }

          return `
            <tr style="border-bottom:1px solid #e2e8f0; vertical-align:top;">
              <td align="center" style="font-weight:bold; color:#1e3a8a; padding-top:10px;">${slot.slot_order}</td>
              <td>
                <div style="font-size:10.5px; color:#64748b; margin-bottom:2px;">เดิม:</div>
                <input type="text" value="${escAdminHtml(slot.old_position_no)}" onchange="updateMfSlotField(${idx}, 'old_position_no', this.value)" placeholder="55-1-06-xxxx-xxx (ถ)" style="width:100%; box-sizing:border-box; padding:4px 6px; font-size:11.5px; font-family:Consolas, monospace; border:1px solid #cbd5e1; border-radius:4px; margin-bottom:4px;">
                <div style="font-size:10.5px; color:#1d4ed8; font-weight:bold; margin-bottom:2px;">ใหม่ →:</div>
                <input type="text" value="${escAdminHtml(slot.new_position_no)}" onchange="updateMfSlotField(${idx}, 'new_position_no', this.value)" placeholder="55-1-06-xxxx-xxx (ถ)" style="width:100%; box-sizing:border-box; padding:4px 6px; font-size:11.5px; font-family:Consolas, monospace; border:1px solid #2563eb; border-radius:4px; background:#eff6ff; font-weight:bold;">
              </td>
              <td>
                <input type="text" value="${escAdminHtml(slot.framework_position)}" onchange="updateMfSlotField(${idx}, 'framework_position', this.value)" placeholder="ชื่อตำแหน่งตามกรอบใหม่..." style="width:100%; box-sizing:border-box; padding:5px 6px; font-size:12px; border:1px solid #94a3b8; border-radius:4px; margin-bottom:5px; font-weight:bold;">
                <select onchange="updateMfSlotField(${idx}, 'framework_level', this.value)" style="width:100%; padding:4px 6px; font-size:12px; border:1px solid #94a3b8; border-radius:4px; background:#f8fafc;">
                  ${levelOptionsHtml}
                </select>
              </td>
              <td>${assignCellHtml}</td>
              <td>
                <input type="text" value="${escAdminHtml(slot.acting_note)}" onchange="updateMfSlotField(${idx}, 'acting_note', this.value)" placeholder="รักษาการในตำแหน่ง (ถ้ามี)..." style="width:100%; box-sizing:border-box; padding:4px 6px; font-size:11.5px; border:1px solid #fcd34d; background:#fffbeb; border-radius:4px; margin-bottom:4px;">
                <input type="text" value="${escAdminHtml(slot.remark)}" onchange="updateMfSlotField(${idx}, 'remark', this.value)" placeholder="หมายเหตุ เช่น ปรับปรุงตำแหน่ง..." style="width:100%; box-sizing:border-box; padding:4px 6px; font-size:11.5px; border:1px solid #cbd5e1; border-radius:4px;">
              </td>
              <td align="center" style="padding-top:8px;">
                <button type="button" onclick="removeMfSlot(${idx})" title="ลบตำแหน่งนี้ออกจากกรอบ" style="background:#fee2e2; color:#b91c1c; border:1px solid #fca5a5; padding:4px 7px; border-radius:4px; font-size:12px; cursor:pointer;">🗑️</button>
              </td>
            </tr>
          `;
        }).join('');

    return `
      <div style="border:1px solid ${grp.border}; border-radius:8px; margin-bottom:12px; overflow:visible;">
        <div style="background:${grp.bg}; padding:8px 12px; border-bottom:1px solid ${grp.border}; border-radius:7px 7px 0 0; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
          <div style="font-weight:bold; color:${grp.color}; font-size:13.5px;">
            ${grp.icon} ${escAdminHtml(grp.title)}
            <span style="font-size:12px; font-weight:normal; color:#334155; margin-left:6px;">
              (กรอบ <b>${groupSlots.length}</b> | ครอง <b style="color:#15803d;">${grpOcc}</b> | ว่าง <b style="color:#dc2626;">${grpVac}</b>)
            </span>
          </div>
          <button type="button" onclick="addMfSlot('${escAdminHtml(grp.key)}')" style="background:#fff; color:${grp.color}; border:1px solid ${grp.border}; padding:4px 10px; border-radius:4px; font-size:11.5px; font-weight:bold; cursor:pointer;">
            ➕ เพิ่มตำแหน่งในกลุ่มนี้
          </button>
        </div>
        <div style="overflow:visible;">
          <table width="100%" border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse; font-size:12px; background:#fff;">
            <thead style="background:#f8fafc;">
              <tr>
                <th width="36">ที่</th>
                <th width="185">เลขที่ตำแหน่ง (เดิม → ใหม่)</th>
                <th width="210">ตำแหน่ง / ระดับตามกรอบใหม่</th>
                <th width="300">ผู้ครองตำแหน่ง (เชื่อมฐานข้อมูล data70)</th>
                <th>รักษาการในตำแหน่ง / หมายเหตุ</th>
                <th width="42">ลบ</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = htmlBlocks;
}

function renderManpowerOrgChart() {
  const orgEl = document.getElementById('mfOrgChartContainer');
  if (!orgEl) return;
  const hosp = getMfHospitalBySmlSeq(mfState.currentSmlSeq);
  const totalSlots = mfState.slots.length;

  const directorSlots = mfState.slots.filter((s) => s.work_group === 'ผอ.รพ.สต.');
  const dir = directorSlots[0] || null;
  const dirPerson = dir && dir.assigned_cid ? mfState.personnelMap.get(dir.assigned_cid) : null;
  const dirName = dir && dir.assigned_cid ? (dirPerson ? dirPerson.fullname : dir.assigned_cid) : 'ว่าง';
  const dirPosNo = dir ? (dir.new_position_no || dir.old_position_no || '-') : '-';
  const dirPosTitle = dir ? `${dir.framework_position || 'ผู้อำนวยการโรงพยาบาลส่งเสริมสุขภาพตำบล'}${dir.framework_level ? ' (' + dir.framework_level + ')' : ''}` : 'ผู้อำนวยการโรงพยาบาลส่งเสริมสุขภาพตำบล';

  const subGroups = MF_WORK_GROUPS.slice(1);
  let runningNum = 0;

  const colsHtml = subGroups.map((grp) => {
    const items = mfState.slots.filter((s) => s.work_group === grp.key);
    const itemsHtml = items.map((s) => {
      runningNum++;
      const p = s.assigned_cid ? mfState.personnelMap.get(s.assigned_cid) : null;
      const pName = s.assigned_cid ? (p ? p.fullname : s.assigned_cid) : '';
      const posNo = s.new_position_no || s.old_position_no || '-';
      return `
        <div style="margin-bottom:10px; padding:7px 9px; border-radius:6px; border:1px solid ${pName ? '#bbf7d0' : '#fecaca'}; background:${pName ? '#f0fdf4' : '#fef2f2'}; font-size:12px; line-height:1.45;">
          <div style="font-weight:bold; color:#0f172a;">${runningNum}. ${escAdminHtml(s.framework_position || '-')} ${escAdminHtml(s.framework_level || '')}</div>
          <div style="color:${pName ? '#166534' : '#dc2626'}; font-weight:bold; margin-top:2px;">
            ${pName ? escAdminHtml(pName) : '[ อัตราว่าง ]'}
          </div>
          ${s.acting_note ? `<div style="color:#b45309; font-size:11px;">⭐ ${escAdminHtml(s.acting_note)}</div>` : ''}
          <div style="font-size:11px; color:#475569; font-family:Consolas, monospace;">เลขที่ตำแหน่ง ${escAdminHtml(posNo)}</div>
        </div>
      `;
    }).join('') || '<div style="color:#94a3b8; font-size:12px; text-align:center; padding:12px;">- ไม่มีตำแหน่ง -</div>';

    return `
      <div style="border:1px solid #94a3b8; border-radius:6px; overflow:hidden; background:#fff;">
        <div style="display:flex; border-bottom:1px solid #94a3b8; background:${grp.bg};">
          <div style="flex:1; padding:8px 10px; font-weight:bold; color:${grp.color}; text-align:center; font-size:13px;">${escAdminHtml(grp.title)}</div>
          <div style="width:42px; padding:8px 6px; font-weight:bold; color:${grp.color}; text-align:center; border-left:1px solid #94a3b8; font-size:14px;">${items.length}</div>
        </div>
        <div style="padding:10px;">${itemsHtml}</div>
      </div>
    `;
  }).join('');

  orgEl.innerHTML = `
    <div style="text-align:center; font-weight:bold; font-size:15px; color:#0f172a; margin-bottom:10px;">
      ${hosp.sml_seq}. ${escAdminHtml(hosp.hname)} (ขนาด ${hosp.sml_size} — รวมกรอบทั้งหมด ${totalSlots} อัตรา)
    </div>
    <div style="max-width:560px; margin:0 auto 14px auto; border:2px solid #1e3a8a; border-radius:6px; display:flex; background:#fffbeb;">
      <div style="flex:1; padding:12px 14px; text-align:center; line-height:1.55;">
        <div style="font-weight:bold; font-size:14px; color:#0f172a;">${escAdminHtml(dirPosTitle)}</div>
        <div style="font-weight:bold; font-size:14px; color:${dirName === 'ว่าง' ? '#dc2626' : '#166534'};">${dirName === 'ว่าง' ? '[ อัตราว่าง ]' : escAdminHtml(dirName)}</div>
        ${dir && dir.acting_note ? `<div style="font-size:11.5px; color:#b45309;">⭐ ${escAdminHtml(dir.acting_note)}</div>` : ''}
        <div style="font-size:12px; color:#334155; font-family:Consolas, monospace;">เลขที่ตำแหน่ง ${escAdminHtml(dirPosNo)}</div>
      </div>
      <div style="width:64px; border-left:2px solid #1e3a8a; display:flex; align-items:center; justify-content:center; font-size:18px; font-weight:bold; color:#1e3a8a; background:#eff6ff;">
        ${totalSlots}
      </div>
    </div>
    <div style="width:2px; height:16px; background:#64748b; margin:-14px auto 0 auto;"></div>
    <div style="height:2px; background:#64748b; width:72%; margin:0 auto 14px auto;"></div>
    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:12px;">
      ${colsHtml}
    </div>
  `;
}

function updateMfSlotField(idx, field, val) {
  if (!mfState.slots[idx]) return;
  mfState.slots[idx][field] = String(val || '').trim();
  if (field === 'acting_note') {
    renderManpowerSummaryCards();
  }
}

function addMfSlot(workGroupKey) {
  const hosp = getMfHospitalBySmlSeq(mfState.currentSmlSeq);
  mfState.slots.push({
    sml_seq: hosp.sml_seq,
    hname: hosp.hname,
    work_group: workGroupKey,
    slot_order: mfState.slots.length + 1,
    old_position_no: '',
    new_position_no: '',
    framework_position: workGroupKey === 'ผอ.รพ.สต.' ? 'ผู้อำนวยการโรงพยาบาลส่งเสริมสุขภาพตำบล' : 'นักสาธารณสุข',
    framework_level: 'ปก./ชก.',
    assigned_cid: '',
    acting_note: '',
    remark: ''
  });
  resequenceMfSlots(mfState.slots);
  renderManpowerSummaryCards();
  renderManpowerEditor();
}

function removeMfSlot(idx) {
  if (!mfState.slots[idx]) return;
  mfState.slots.splice(idx, 1);
  resequenceMfSlots(mfState.slots);
  renderManpowerSummaryCards();
  renderManpowerEditor();
}

function getAssignedCidOwnerInCurrentOrOther(cid, excludeSlotIdx) {
  for (let i = 0; i < mfState.slots.length; i++) {
    if (i === excludeSlotIdx) continue;
    if (mfState.slots[i].assigned_cid === cid) {
      return { local: true, slot_order: mfState.slots[i].slot_order, work_group: mfState.slots[i].work_group };
    }
  }
  const other = mfState.allAssignedMap.get(cid);
  if (other && other.sml_seq !== mfState.currentSmlSeq) {
    return { local: false, sml_seq: other.sml_seq, hname: other.hname, work_group: other.work_group };
  }
  return null;
}

function onMfPersonSearchInput(slotIdx, rawQuery) {
  const box = document.getElementById(`mfSearchResults_${slotIdx}`);
  if (!box) return;
  const q = String(rawQuery || '').trim().toLowerCase();

  // หากยังไม่ได้พิมพ์ ให้แสดงบุคลากรของ รพ.สต. นี้ก่อนเป็นอันดับแรกเพื่อให้เลือกได้ทันที
  let candidates = [];
  if (!q) {
    candidates = mfState.allPersonnel.filter((p) => p.sml_seq === mfState.currentSmlSeq);
  } else {
    candidates = mfState.allPersonnel.filter((p) =>
      String(p.cid || '').includes(q) ||
      String(p.fullname || '').toLowerCase().includes(q) ||
      String(p.hname || '').toLowerCase().includes(q) ||
      String(p.position_no || '').toLowerCase().includes(q)
    );
  }

  // เรียงคนใน รพ.สต. ปัจจุบันขึ้นก่อน
  candidates.sort((a, b) => {
    const aLocal = a.sml_seq === mfState.currentSmlSeq ? 0 : 1;
    const bLocal = b.sml_seq === mfState.currentSmlSeq ? 0 : 1;
    if (aLocal !== bLocal) return aLocal - bLocal;
    return String(a.fullname || '').localeCompare(String(b.fullname || ''), 'th');
  });

  const top = candidates.slice(0, 15);
  if (top.length === 0) {
    box.style.display = 'block';
    box.innerHTML = '<div style="padding:8px 10px; font-size:11.5px; color:#64748b;">ไม่พบบุคลากรที่ตรงกับคำค้นหา</div>';
    return;
  }

  box.style.display = 'block';
  box.innerHTML = top.map((p) => {
    const owner = getAssignedCidOwnerInCurrentOrOther(p.cid, slotIdx);
    const salTxt = Number(p.salary || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const sepTag = isSeparatedEmploymentStatus(p.employment_status)
      ? `<div style="font-size:10.5px; color:#b91c1c; font-weight:bold;">⚠️ พ้นจากตำแหน่ง: ${escAdminHtml(p.employment_status)}${p.employment_status_date ? ' (' + escAdminHtml(p.employment_status_date) + ')' : ''}</div>`
      : '';
    const conflictHtml = owner
      ? (owner.local
          ? `<div style="font-size:10.5px; color:#dc2626; font-weight:bold;">⛔ ถูกผูกในลำดับที่ ${owner.slot_order} แล้ว (ห้ามซ้ำ)</div>`
          : `<div style="font-size:10.5px; color:#dc2626; font-weight:bold;">⛔ ครองตำแหน่งอยู่ลำดับ ${owner.sml_seq} ${escAdminHtml(owner.hname)}</div>`)
      : '';
    return `
      <div onmousedown="selectMfPersonForSlot(${slotIdx}, '${escAdminHtml(p.cid)}')" style="padding:6px 9px; border-bottom:1px solid #e2e8f0; cursor:${owner ? 'not-allowed' : 'pointer'}; background:${owner ? '#fef2f2' : '#fff'};">
        <div style="font-weight:bold; font-size:12px; color:#0f172a;">
          ${escAdminHtml(p.fullname)} <span style="font-family:Consolas, monospace; color:#1e3a8a; font-weight:normal;">(${escAdminHtml(p.cid)})</span>
        </div>
        <div style="font-size:11px; color:#475569;">
          ${escAdminHtml(p.current_position || '-')} | เงินเดือน ${salTxt} บ. | ${escAdminHtml(p.hname || '-')}
        </div>
        ${sepTag}${conflictHtml}
      </div>
    `;
  }).join('');
}

function selectMfPersonForSlot(slotIdx, cid) {
  const cleanCid = String(cid || '').replace(/[^0-9]/g, '').trim();
  if (!mfState.slots[slotIdx] || cleanCid.length !== 13) return;

  const owner = getAssignedCidOwnerInCurrentOrOther(cleanCid, slotIdx);
  if (owner) {
    const p = mfState.personnelMap.get(cleanCid);
    const pName = p ? p.fullname : cleanCid;
    if (owner.local) {
      alert(`⛔ ไม่สามารถผูกบุคลากรซ้ำ 2 ตำแหน่งได้\n"${pName}" (${cleanCid}) ถูกผูกไว้แล้วในลำดับที่ ${owner.slot_order} (${owner.work_group})`);
    } else {
      alert(`⛔ ไม่สามารถผูกบุคลากรซ้ำได้\n"${pName}" (${cleanCid}) ครองตำแหน่งอยู่ที่ลำดับ ${owner.sml_seq} ${owner.hname}\nกรุณาปลดออกจาก รพ.สต. เดิมก่อนครับ`);
    }
    return;
  }

  const slot = mfState.slots[slotIdx];
  const person = mfState.personnelMap.get(cleanCid);
  slot.assigned_cid = cleanCid;
  if (person) {
    if (!slot.old_position_no && person.position_no) slot.old_position_no = person.position_no;
    if (!slot.new_position_no && person.position_no) slot.new_position_no = person.position_no;
  }

  renderManpowerSummaryCards();
  renderManpowerEditor();
}

const MF_SEPARATION_STATUS_STYLES = {
  'เสียชีวิต': { icon: '🕊️', bg: '#f1f5f9', color: '#334155', border: '#94a3b8' },
  'ย้ายไปต่างจังหวัด': { icon: '🚗', bg: '#fef3c7', color: '#92400e', border: '#f59e0b' },
  'ย้ายไปหน่วยงานอื่น': { icon: '🏛️', bg: '#f3e8ff', color: '#6b21a8', border: '#c084fc' },
  'เกษียณอายุ': { icon: '🎖️', bg: '#fce7f3', color: '#9d174d', border: '#f472b6' }
};

function isSeparatedEmploymentStatus(status) {
  const s = String(status || '').trim();
  return Boolean(s && Object.prototype.hasOwnProperty.call(MF_SEPARATION_STATUS_STYLES, s));
}

function renderEmploymentStatusBadge(status, dateStr, noteStr) {
  const s = String(status || '').trim();
  if (!isSeparatedEmploymentStatus(s)) return '';
  const st = MF_SEPARATION_STATUS_STYLES[s];
  const d = String(dateStr || '').trim();
  const n = String(noteStr || '').trim();
  const titleText = [s, d ? `วันที่มีผล: ${d}` : '', n ? `หมายเหตุ: ${n}` : ''].filter(Boolean).join(' | ');
  return `<div style="margin-top:3px;"><span title="${escAdminHtml(titleText)}" style="display:inline-block; background:${st.bg}; color:${st.color}; border:1px solid ${st.border}; padding:1px 6px; border-radius:999px; font-size:10.5px; font-weight:bold;">${st.icon} ${escAdminHtml(s)}${d ? ' (' + escAdminHtml(d) + ')' : ''}</span></div>`;
}

const MF_UNASSIGN_REASON_LABELS = {
  move_same_hosp: 'ย้ายไปลงช่องอื่นๆ ใน รพ.สต.ตัวเอง',
  move_other_hosp: 'ย้ายไปลงช่องอื่นๆ ใน รพ.สต.อื่น',
  deceased: 'เสียชีวิต',
  transfer_other_province: 'ย้ายไปต่างจังหวัด',
  transfer_other_agency: 'ย้ายไปหน่วยงานอื่น',
  retired: 'เกษียณอายุ'
};

let mfUnassignState = {
  slotIdx: -1,
  cid: '',
  reasonCode: 'move_same_hosp',
  targetHospSeq: 0,
  targetHospSlots: [],
  targetHospIsSaved: false,
  loadingTarget: false
};

function unassignMfSlot(slotIdx) {
  const slot = mfState.slots[slotIdx];
  if (!slot || !slot.assigned_cid) return;
  openMfUnassignModal(slotIdx);
}

function openMfUnassignModal(slotIdx) {
  const slot = mfState.slots[slotIdx];
  if (!slot || !slot.assigned_cid) return;

  const modal = document.getElementById('mfUnassignModal');
  if (!modal) return;

  const hosp = getMfHospitalBySmlSeq(mfState.currentSmlSeq);
  const cid = String(slot.assigned_cid || '').replace(/[^0-9]/g, '').trim();
  const person = mfState.personnelMap.get(cid);
  const pName = person ? person.fullname : cid;
  const pPos = person ? `${person.current_position || ''}${person.current_level && person.current_level !== 'ไม่มี' ? ' ' + person.current_level : ''}`.trim() : '-';

  mfUnassignState = {
    slotIdx,
    cid,
    reasonCode: 'move_same_hosp',
    targetHospSeq: 0,
    targetHospSlots: [],
    targetHospIsSaved: false,
    loadingTarget: false
  };

  const infoEl = document.getElementById('mfUnassignPersonInfo');
  if (infoEl) {
    infoEl.innerHTML = `
      <div><b>👤 ผู้ครองตำแหน่ง:</b> <span style="color:#14532d; font-weight:bold;">${escAdminHtml(pName)}</span> <span style="font-family:Consolas, monospace; color:#1e3a8a;">(${escAdminHtml(cid)})</span></div>
      <div><b>🏥 หน่วยงานเดิม:</b> ลำดับ ${hosp.sml_seq}. ${escAdminHtml(hosp.hname)} [ขนาด ${escAdminHtml(hosp.sml_size)}]</div>
      <div><b>📌 ตำแหน่งเดิม (ช่องที่ ${slot.slot_order}):</b> ${escAdminHtml(slot.framework_position || '-')} ${escAdminHtml(slot.framework_level || '')} | กลุ่มงาน: <b>${escAdminHtml(slot.work_group || '-')}</b> | เลขตำแหน่ง: <code>${escAdminHtml(slot.new_position_no || slot.old_position_no || '-')}</code></div>
      <div style="font-size:11.5px; color:#475569;">ตำแหน่งจริงใน data70: ${escAdminHtml(pPos || '-')}</div>
    `;
  }

  // ตั้งค่าเริ่มต้นช่องสร้างใหม่ให้ตรงกับข้อมูลเดิมของบุคลากรเพื่อความสะดวก
  const defaultWg = normalizeMfWorkGroupClient(slot.work_group || (person && person.work_group) || 'กลุ่มเวชปฏิบัติครอบครัว');
  const defaultPos = (person && person.current_position) || slot.framework_position || 'นักสาธารณสุข';
  const defaultLvl = (person && person.current_level && person.current_level !== 'ไม่มี') ? person.current_level : (slot.framework_level || 'ปก./ชก.');
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  setVal('mfUnassignSameNewWg', defaultWg);
  setVal('mfUnassignSameNewPos', defaultPos);
  setVal('mfUnassignSameNewLevel', defaultLvl);
  setVal('mfUnassignSameNewPosNo', '');
  setVal('mfUnassignOtherNewWg', defaultWg);
  setVal('mfUnassignOtherNewPos', defaultPos);
  setVal('mfUnassignOtherNewLevel', defaultLvl);
  setVal('mfUnassignOtherNewPosNo', '');

  const mainDateEl = document.getElementById('mfChangeDateInput');
  setVal('mfUnassignEffectiveDate', (mainDateEl && mainDateEl.value) ? mainDateEl.value : getTodayThaiDateISO());
  setVal('mfUnassignNote', '');
  setVal('mfUnassignOtherHospSearch', '');

  const autoRemarkEl = document.getElementById('mfUnassignAutoRemark');
  if (autoRemarkEl) autoRemarkEl.checked = true;
  const syncDbEl = document.getElementById('mfUnassignSyncDb');
  if (syncDbEl) syncDbEl.checked = true;

  // รีเซ็ต Radio เป็นข้อ 1
  const radios = document.querySelectorAll('input[name="mfUnassignReason"]');
  radios.forEach((r) => { r.checked = (r.value === 'move_same_hosp'); });

  populateMfUnassignSameSlots();
  filterMfUnassignOtherHospitals('');
  onMfUnassignReasonChange('move_same_hosp');

  modal.style.display = 'flex';
}

function closeMfUnassignModal() {
  const modal = document.getElementById('mfUnassignModal');
  if (modal) modal.style.display = 'none';
}

function populateMfUnassignSameSlots() {
  const sel = document.getElementById('mfUnassignSameSlotSelect');
  if (!sel) return;
  const vacantSlots = mfState.slots
    .map((s, idx) => ({ slot: s, idx }))
    .filter((item) => item.idx !== mfUnassignState.slotIdx && (!item.slot.assigned_cid || item.slot.assigned_cid.length !== 13));

  const options = vacantSlots.map(({ slot }) => {
    const posNo = slot.new_position_no || slot.old_position_no || '-';
    return `<option value="${slot.slot_order}">[อัตราว่าง] ช่องที่ ${slot.slot_order} — ${escAdminHtml(slot.framework_position || '-')} ${escAdminHtml(slot.framework_level || '')} (${escAdminHtml(slot.work_group)}) | เลขตำแหน่ง: ${escAdminHtml(posNo)}</option>`;
  });
  options.push('<option value="__NEW_SLOT__">➕ สร้างช่องใหม่ใน รพ.สต. นี้ แล้วย้ายไปลงทันที</option>');
  sel.innerHTML = options.join('');
  sel.value = vacantSlots.length > 0 ? String(vacantSlots[0].slot.slot_order) : '__NEW_SLOT__';
  onMfUnassignSameSlotChange();
}

function onMfUnassignSameSlotChange() {
  const sel = document.getElementById('mfUnassignSameSlotSelect');
  const box = document.getElementById('mfUnassignSameNewSlotBox');
  if (box && sel) {
    box.style.display = sel.value === '__NEW_SLOT__' ? 'block' : 'none';
  }
  updateMfUnassignSummaryPreview();
}

function filterMfUnassignOtherHospitals(rawQuery) {
  const sel = document.getElementById('mfUnassignOtherHospSelect');
  if (!sel) return;
  const q = String(rawQuery || '').trim().toLowerCase();
  const list = DATA70_HOSPITALS.filter((h) => {
    if (h.sml_seq === mfState.currentSmlSeq) return false;
    if (!q) return true;
    return String(h.sml_seq).includes(q) || String(h.hname || '').toLowerCase().includes(q) || String(h.sml_size || '').toLowerCase() === q;
  });

  if (list.length === 0) {
    sel.innerHTML = '<option value="">-- ไม่พบ รพ.สต. ที่ตรงกับคำค้นหา --</option>';
    mfUnassignState.targetHospSeq = 0;
    mfUnassignState.targetHospSlots = [];
    const slotSel = document.getElementById('mfUnassignOtherSlotSelect');
    if (slotSel) slotSel.innerHTML = '<option value="">-- กรุณาเลือก รพ.สต. ปลายทาง --</option>';
    updateMfUnassignSummaryPreview();
    return;
  }

  const prevVal = Number(sel.value || mfUnassignState.targetHospSeq || 0);
  sel.innerHTML = list.map((h) =>
    `<option value="${h.sml_seq}">${h.sml_seq}. ${escAdminHtml(h.hname)} [ขนาด ${escAdminHtml(h.sml_size)}]</option>`
  ).join('');

  if (list.some((h) => h.sml_seq === prevVal)) {
    sel.value = String(prevVal);
  } else {
    sel.value = String(list[0].sml_seq);
  }

  if (mfUnassignState.reasonCode === 'move_other_hosp') {
    onMfUnassignOtherHospChange();
  }
}

async function onMfUnassignOtherHospChange() {
  const hospSel = document.getElementById('mfUnassignOtherHospSelect');
  const slotSel = document.getElementById('mfUnassignOtherSlotSelect');
  const statusEl = document.getElementById('mfUnassignOtherHospStatus');
  if (!hospSel || !slotSel) return;

  const targetSeq = Number(hospSel.value || 0);
  if (!targetSeq) {
    mfUnassignState.targetHospSeq = 0;
    mfUnassignState.targetHospSlots = [];
    slotSel.innerHTML = '<option value="">-- กรุณาเลือก รพ.สต. ปลายทาง --</option>';
    updateMfUnassignSummaryPreview();
    return;
  }

  const targetHosp = getMfHospitalBySmlSeq(targetSeq);
  mfUnassignState.targetHospSeq = targetHosp.sml_seq;
  mfUnassignState.loadingTarget = true;
  if (statusEl) statusEl.textContent = '⏳ กำลังโหลดช่องว่าง...';
  slotSel.innerHTML = '<option value="">⏳ กำลังโหลดรายการช่องว่างของ รพ.สต. ปลายทาง...</option>';
  updateMfUnassignSummaryPreview();

  try {
    const actorCid = getActiveActorCid();
    const res = await apiPost({
      action: 'get_manpower_framework',
      requester_cid: actorCid,
      admin_cid: actorCid,
      sml_seq: targetHosp.sml_seq,
      hname: targetHosp.hname,
      include_personnel: false
    });
    if (mfUnassignState.targetHospSeq !== targetHosp.sml_seq) return;

    if (!res || !res.success) {
      if (statusEl) statusEl.textContent = '❌ โหลดไม่สำเร็จ';
      slotSel.innerHTML = '<option value="__NEW_SLOT__">➕ สร้างช่องใหม่ใน รพ.สต. ปลายทาง แล้วย้ายไปลงทันที</option>';
      mfUnassignState.targetHospSlots = [];
      mfUnassignState.targetHospIsSaved = false;
      mfUnassignState.loadingTarget = false;
      onMfUnassignOtherSlotChange();
      return;
    }

    let targetSlots = [];
    const isSaved = Boolean(res.is_saved && Array.isArray(res.slots) && res.slots.length > 0);
    if (isSaved) {
      targetSlots = res.slots.map((s) => ({
        id: Number(s.id || 0),
        sml_seq: targetHosp.sml_seq,
        hname: targetHosp.hname,
        work_group: normalizeMfWorkGroupClient(s.work_group),
        slot_order: Number(s.slot_order || 0),
        old_position_no: s.old_position_no || '',
        new_position_no: s.new_position_no || '',
        framework_position: s.framework_position || '',
        framework_level: s.framework_level || '',
        assigned_cid: s.assigned_cid || '',
        acting_note: s.acting_note || '',
        remark: s.remark || ''
      }));
      resequenceMfSlots(targetSlots);
    } else {
      targetSlots = buildStandardDraftSlotsForHospital(targetHosp, res.local_staff || []);
    }

    mfUnassignState.targetHospSlots = targetSlots;
    mfUnassignState.targetHospIsSaved = isSaved;
    mfUnassignState.loadingTarget = false;

    const vacantSlots = targetSlots.filter((s) => !s.assigned_cid || s.assigned_cid.length !== 13);
    if (statusEl) {
      statusEl.textContent = isSaved
        ? `พบช่องว่าง ${vacantSlots.length}/${targetSlots.length} อัตรา (บันทึกแล้ว)`
        : `พบช่องว่าง ${vacantSlots.length}/${targetSlots.length} อัตรา (ร่างมาตรฐาน ${targetHosp.sml_size})`;
    }

    const opts = vacantSlots.map((s) => {
      const posNo = s.new_position_no || s.old_position_no || '-';
      const val = isSaved && s.id ? `id:${s.id}|ord:${s.slot_order}` : `ord:${s.slot_order}`;
      return `<option value="${val}">[อัตราว่าง] ช่องที่ ${s.slot_order} — ${escAdminHtml(s.framework_position || '-')} ${escAdminHtml(s.framework_level || '')} (${escAdminHtml(s.work_group)}) | เลขตำแหน่ง: ${escAdminHtml(posNo)}</option>`;
    });
    opts.push('<option value="__NEW_SLOT__">➕ สร้างช่องใหม่ใน รพ.สต. ปลายทาง แล้วย้ายไปลงทันที</option>');
    slotSel.innerHTML = opts.join('');
    slotSel.value = vacantSlots.length > 0 ? (isSaved && vacantSlots[0].id ? `id:${vacantSlots[0].id}|ord:${vacantSlots[0].slot_order}` : `ord:${vacantSlots[0].slot_order}`) : '__NEW_SLOT__';
    onMfUnassignOtherSlotChange();
  } catch (err) {
    mfUnassignState.loadingTarget = false;
    if (statusEl) statusEl.textContent = '❌ เกิดข้อผิดพลาดในการโหลด';
    slotSel.innerHTML = '<option value="__NEW_SLOT__">➕ สร้างช่องใหม่ใน รพ.สต. ปลายทาง แล้วย้ายไปลงทันที</option>';
    onMfUnassignOtherSlotChange();
  }
}

function onMfUnassignOtherSlotChange() {
  const sel = document.getElementById('mfUnassignOtherSlotSelect');
  const box = document.getElementById('mfUnassignOtherNewSlotBox');
  if (box && sel) {
    box.style.display = sel.value === '__NEW_SLOT__' ? 'block' : 'none';
  }
  updateMfUnassignSummaryPreview();
}

function onMfUnassignReasonChange(reasonCode) {
  mfUnassignState.reasonCode = reasonCode;

  // ไฮไลต์การ์ดตัวเลือกที่กำลังเลือกอยู่
  Object.keys(MF_UNASSIGN_REASON_LABELS).forEach((code) => {
    const card = document.getElementById(`mfUnassignOptCard_${code}`);
    if (!card) return;
    if (code === reasonCode) {
      card.style.borderColor = (code === 'move_same_hosp') ? '#2563eb' : (code === 'move_other_hosp' ? '#0f766e' : '#dc2626');
      card.style.background = (code === 'move_same_hosp') ? '#eff6ff' : (code === 'move_other_hosp' ? '#f0fdfa' : '#fef2f2');
    } else {
      card.style.borderColor = '#cbd5e1';
      card.style.background = '#fff';
    }
  });

  const samePanel = document.getElementById('mfUnassignSameHospPanel');
  const otherPanel = document.getElementById('mfUnassignOtherHospPanel');
  if (samePanel) samePanel.style.display = reasonCode === 'move_same_hosp' ? 'block' : 'none';
  if (otherPanel) otherPanel.style.display = reasonCode === 'move_other_hosp' ? 'block' : 'none';

  if (reasonCode === 'move_other_hosp' && mfUnassignState.targetHospSlots.length === 0 && !mfUnassignState.loadingTarget) {
    onMfUnassignOtherHospChange();
  }

  const btnConfirm = document.getElementById('btnMfUnassignConfirm');
  if (btnConfirm) {
    if (reasonCode === 'move_same_hosp' || reasonCode === 'move_other_hosp') {
      btnConfirm.style.background = '#15803d';
      btnConfirm.textContent = '✅ ยืนยันย้ายตำแหน่งและปรับช่องเดิมเป็นอัตราว่าง';
    } else {
      btnConfirm.style.background = '#dc2626';
      btnConfirm.textContent = `✅ ยืนยันปลดออก (${MF_UNASSIGN_REASON_LABELS[reasonCode] || ''})`;
    }
  }

  updateMfUnassignSummaryPreview();
}

function updateMfUnassignSummaryPreview() {
  const box = document.getElementById('mfUnassignSummaryBox');
  if (!box) return;

  const slot = mfState.slots[mfUnassignState.slotIdx];
  if (!slot) return;
  const hosp = getMfHospitalBySmlSeq(mfState.currentSmlSeq);
  const person = mfState.personnelMap.get(mfUnassignState.cid);
  const pName = person ? person.fullname : mfUnassignState.cid;
  const code = mfUnassignState.reasonCode;
  const effDate = (document.getElementById('mfUnassignEffectiveDate')?.value || '').trim() || getTodayThaiDateISO();
  const note = (document.getElementById('mfUnassignNote')?.value || '').trim();
  const autoRemark = Boolean(document.getElementById('mfUnassignAutoRemark')?.checked);
  const syncDb = Boolean(document.getElementById('mfUnassignSyncDb')?.checked);

  let actionLine = '';
  if (code === 'move_same_hosp') {
    const sel = document.getElementById('mfUnassignSameSlotSelect');
    if (sel && sel.value === '__NEW_SLOT__') {
      const nWg = document.getElementById('mfUnassignSameNewWg')?.value || '-';
      const nPos = document.getElementById('mfUnassignSameNewPos')?.value.trim() || '-';
      const nLvl = document.getElementById('mfUnassignSameNewLevel')?.value.trim() || '';
      actionLine = `สร้างช่องใหม่ใน <b>${escAdminHtml(hosp.hname)}</b> (${escAdminHtml(nWg)}: ${escAdminHtml(nPos)} ${escAdminHtml(nLvl)}) แล้วย้าย <b>${escAdminHtml(pName)}</b> ไปลงทันที`;
    } else {
      const optText = sel && sel.selectedOptions && sel.selectedOptions[0] ? sel.selectedOptions[0].textContent : '-';
      actionLine = `ย้าย <b>${escAdminHtml(pName)}</b> ไปลง ${escAdminHtml(optText)} ภายใน <b>${escAdminHtml(hosp.hname)}</b>`;
    }
  } else if (code === 'move_other_hosp') {
    const targetHosp = mfUnassignState.targetHospSeq ? getMfHospitalBySmlSeq(mfUnassignState.targetHospSeq) : null;
    const sel = document.getElementById('mfUnassignOtherSlotSelect');
    if (!targetHosp) {
      actionLine = '<span style="color:#dc2626;">⚠️ กรุณาเลือก รพ.สต. ปลายทาง</span>';
    } else if (mfUnassignState.loadingTarget) {
      actionLine = '⏳ กำลังโหลดข้อมูลช่องว่างของ รพ.สต. ปลายทาง...';
    } else if (sel && sel.value === '__NEW_SLOT__') {
      const nWg = document.getElementById('mfUnassignOtherNewWg')?.value || '-';
      const nPos = document.getElementById('mfUnassignOtherNewPos')?.value.trim() || '-';
      const nLvl = document.getElementById('mfUnassignOtherNewLevel')?.value.trim() || '';
      actionLine = `สร้างช่องใหม่ที่ <b>${targetHosp.sml_seq}. ${escAdminHtml(targetHosp.hname)}</b> (${escAdminHtml(nWg)}: ${escAdminHtml(nPos)} ${escAdminHtml(nLvl)}) แล้วย้าย <b>${escAdminHtml(pName)}</b> ไปลงทันที`;
    } else {
      const optText = sel && sel.selectedOptions && sel.selectedOptions[0] ? sel.selectedOptions[0].textContent : '-';
      actionLine = `ย้าย <b>${escAdminHtml(pName)}</b> ไปที่ <b>${targetHosp.sml_seq}. ${escAdminHtml(targetHosp.hname)}</b> → ${escAdminHtml(optText)}`;
    }
  } else {
    const label = MF_UNASSIGN_REASON_LABELS[code] || code;
    actionLine = `บันทึกสถานะพ้นจากตำแหน่ง <b>"${escAdminHtml(label)}"</b> ให้ <b>${escAdminHtml(pName)}</b> (จะแสดงป้ายสถานะในตาราง data70 และไม่ถูกดึงกลับไปจับคู่ในร่างกรอบอัตโนมัติอีก)`;
  }

  box.innerHTML = `
    <div style="font-weight:bold; color:#92400e; margin-bottom:4px;">📋 สรุปผลที่จะเกิดขึ้นเมื่อยืนยัน:</div>
    <div>• ช่องเดิม (ช่องที่ ${slot.slot_order} ${escAdminHtml(slot.framework_position || '')}) จะเปลี่ยนเป็น <b style="color:#dc2626;">[ อัตราว่าง ]</b> ทันที${autoRemark ? ' พร้อมบันทึกหมายเหตุสาเหตุการว่างอัตโนมัติ' : ''}</div>
    <div>• ${actionLine}</div>
    <div>• วันที่มีผล: <b>${escAdminHtml(effDate)}</b>${note ? ` | หมายเหตุ: <b>${escAdminHtml(note)}</b>` : ''}</div>
    <div>• ฐานข้อมูลจริง: ${syncDb ? '<b style="color:#15803d;">อัปเดต personnel_data70 + tbmain + ประวัติ change_date_X + Audit Log ทันที</b>' : '<span style="color:#64748b;">บันทึกเฉพาะในตาราง manpower_framework + Audit Log (ไม่อัปเดต data70/tbmain)</span>'}</div>
  `;
}

async function confirmMfUnassignAction() {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  const slot = mfState.slots[mfUnassignState.slotIdx];
  if (!slot) return;

  const hosp = getMfHospitalBySmlSeq(mfState.currentSmlSeq);
  const code = mfUnassignState.reasonCode;
  const effDateEl = document.getElementById('mfUnassignEffectiveDate');
  const effDate = formatThaiDateISO(effDateEl ? effDateEl.value : '') || getTodayThaiDateISO();
  if (effDateEl) effDateEl.value = effDate;
  const note = (document.getElementById('mfUnassignNote')?.value || '').trim();
  const autoRemarkSource = Boolean(document.getElementById('mfUnassignAutoRemark')?.checked);
  const syncToData70 = Boolean(document.getElementById('mfUnassignSyncDb')?.checked);

  const actorCid = getActiveActorCid();
  const payload = {
    action: 'process_manpower_unassign',
    requester_cid: actorCid,
    admin_cid: actorCid,
    cid: mfUnassignState.cid,
    reason_code: code,
    source_sml_seq: hosp.sml_seq,
    source_hname: hosp.hname,
    source_sml_size: hosp.sml_size,
    source_slot_order: slot.slot_order,
    source_slots: mfState.slots,
    effective_date: effDate,
    note,
    auto_remark_source: autoRemarkSource,
    sync_to_data70: syncToData70
  };

  if (code === 'move_same_hosp') {
    const sel = document.getElementById('mfUnassignSameSlotSelect');
    const val = sel ? sel.value : '';
    if (!val) {
      alert('กรุณาเลือกช่องว่างปลายทางภายใน รพ.สต. ปัจจุบัน');
      return;
    }
    payload.target_sml_seq = hosp.sml_seq;
    payload.target_hname = hosp.hname;
    payload.target_sml_size = hosp.sml_size;
    if (val === '__NEW_SLOT__') {
      const nPos = (document.getElementById('mfUnassignSameNewPos')?.value || '').trim();
      if (!nPos) {
        alert('กรุณาระบุชื่อตำแหน่งตามกรอบสำหรับช่องใหม่');
        return;
      }
      payload.target_mode = 'new_slot';
      payload.new_slot = {
        work_group: document.getElementById('mfUnassignSameNewWg')?.value || 'กลุ่มเวชปฏิบัติครอบครัว',
        framework_position: nPos,
        framework_level: (document.getElementById('mfUnassignSameNewLevel')?.value || '').trim() || 'ปก./ชก.',
        new_position_no: (document.getElementById('mfUnassignSameNewPosNo')?.value || '').trim(),
        old_position_no: (document.getElementById('mfUnassignSameNewPosNo')?.value || '').trim()
      };
    } else {
      payload.target_mode = 'existing_slot';
      payload.target_slot_order = Number(val);
    }
  } else if (code === 'move_other_hosp') {
    if (mfUnassignState.loadingTarget) {
      alert('กรุณารอโหลดรายการช่องว่างของ รพ.สต. ปลายทางสักครู่ครับ');
      return;
    }
    if (!mfUnassignState.targetHospSeq) {
      alert('กรุณาเลือก รพ.สต. ปลายทาง');
      return;
    }
    const targetHosp = getMfHospitalBySmlSeq(mfUnassignState.targetHospSeq);
    const sel = document.getElementById('mfUnassignOtherSlotSelect');
    const val = sel ? sel.value : '';
    if (!val) {
      alert('กรุณาเลือกช่องว่างปลายทางใน รพ.สต. ปลายทาง');
      return;
    }
    payload.target_sml_seq = targetHosp.sml_seq;
    payload.target_hname = targetHosp.hname;
    payload.target_sml_size = targetHosp.sml_size;
    payload.target_slots = mfUnassignState.targetHospSlots;
    if (val === '__NEW_SLOT__') {
      const nPos = (document.getElementById('mfUnassignOtherNewPos')?.value || '').trim();
      if (!nPos) {
        alert('กรุณาระบุชื่อตำแหน่งตามกรอบสำหรับช่องใหม่ใน รพ.สต. ปลายทาง');
        return;
      }
      payload.target_mode = 'new_slot';
      payload.new_slot = {
        work_group: document.getElementById('mfUnassignOtherNewWg')?.value || 'กลุ่มเวชปฏิบัติครอบครัว',
        framework_position: nPos,
        framework_level: (document.getElementById('mfUnassignOtherNewLevel')?.value || '').trim() || 'ปก./ชก.',
        new_position_no: (document.getElementById('mfUnassignOtherNewPosNo')?.value || '').trim(),
        old_position_no: (document.getElementById('mfUnassignOtherNewPosNo')?.value || '').trim()
      };
    } else {
      payload.target_mode = 'existing_slot';
      const idMatch = val.match(/id:(\d+)/);
      const ordMatch = val.match(/ord:(\d+)/);
      if (idMatch) payload.target_slot_id = Number(idMatch[1]);
      if (ordMatch) payload.target_slot_order = Number(ordMatch[1]);
    }
  }

  const btn = document.getElementById('btnMfUnassignConfirm');
  const origBtnText = btn ? btn.textContent : '';
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ กำลังบันทึกและปรับปรุงฐานข้อมูล...';
  }

  try {
    const res = await apiPost(payload);
    if (!res || !res.success) {
      alert((res && res.message) || 'ดำเนินการไม่สำเร็จ');
      return;
    }

    // ปรับหน้าจอทันทีให้ช่องเดิมเป็นอัตราว่าง + อัปเดตการ์ดสรุป
    if (mfState.slots[mfUnassignState.slotIdx]) {
      mfState.slots[mfUnassignState.slotIdx].assigned_cid = '';
    }
    closeMfUnassignModal();
    renderManpowerSummaryCards();
    renderManpowerEditor();
    if (mfState.viewMode === 'org') renderManpowerOrgChart();

    alert('✅ ' + res.message);

    // รีโหลดข้อมูลล่าสุดจากฐานข้อมูล (ทั้งกรอบอัตรากำลังและบุคลากรทั้งหมด)
    await loadManpowerFramework(hosp.sml_seq, true);

    const admModal = document.getElementById('adminData70Modal');
    if (admModal && admModal.style.display === 'flex') {
      loadAdminData70List();
    }
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการดำเนินการ: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = origBtnText || '✅ ยืนยันดำเนินการ';
    }
  }
}

async function saveManpowerFramework(syncToData70) {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  const hosp = getMfHospitalBySmlSeq(mfState.currentSmlSeq);
  const occupiedCount = mfState.slots.filter((s) => s.assigned_cid && s.assigned_cid.length === 13).length;
  const dateEl = document.getElementById('mfChangeDateInput');
  const changeDate = formatThaiDateISO(dateEl ? dateEl.value : '') || getTodayThaiDateISO();
  if (dateEl) dateEl.value = changeDate;

  if (syncToData70) {
    const ok = confirm(
      `ยืนยันการบันทึกกรอบอัตรากำลังของ "${hosp.hname}" (${mfState.slots.length} อัตรา)\n` +
      `และอัปเดตข้อมูลบุคลากรที่ครองตำแหน่งทั้ง ${occupiedCount} คน ลงฐานข้อมูลจริง (personnel_data70 + tbmain) หรือไม่?\n\n` +
      `• อัปเดตเลขที่ตำแหน่งใหม่ (position_no), กลุ่มงานใหม่ (work_group), สังกัด รพ.สต.\n` +
      `• บันทึกประวัติการเปลี่ยนตำแหน่ง (change_date_X / change_pos_X / change_level_X) วันที่ ${changeDate}\n` +
      `• บันทึกประวัติใน Admin Audit Log (UPDATE_FRAMEWORK)`
    );
    if (!ok) return;
  }

  const btnDraft = document.getElementById('btnMfSaveDraft');
  const btnSync = document.getElementById('btnMfSaveAndSync');
  if (btnDraft) btnDraft.disabled = true;
  if (btnSync) {
    btnSync.disabled = true;
    btnSync.textContent = syncToData70 ? '⏳ กำลังบันทึกและซิงก์ลง data70 & tbmain...' : '⏳ กำลังบันทึกแผนกรอบ...';
  }

  try {
    const actorCid = getActiveActorCid();
    const res = await apiPost({
      action: 'save_manpower_framework',
      requester_cid: actorCid,
      admin_cid: actorCid,
      sml_seq: hosp.sml_seq,
      hname: hosp.hname,
      sml_size: hosp.sml_size,
      sync_to_data70: Boolean(syncToData70),
      change_date: changeDate,
      slots: mfState.slots
    });

    if (!res || !res.success) {
      alert((res && res.message) || 'บันทึกกรอบอัตรากำลังไม่สำเร็จ');
      return;
    }

    alert('✅ ' + res.message);
    await loadManpowerFramework(hosp.sml_seq, Boolean(syncToData70));
    if (syncToData70) {
      const admModal = document.getElementById('adminData70Modal');
      if (admModal && admModal.style.display === 'flex') {
        loadAdminData70List();
      }
    }
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการบันทึกกรอบอัตรากำลัง: ' + err.message);
  } finally {
    if (btnDraft) btnDraft.disabled = false;
    if (btnSync) {
      btnSync.disabled = false;
      btnSync.textContent = '🔄 บันทึกกรอบและอัปเดตข้อมูลบุคลากรที่ครองตำแหน่งลง data70 & tbmain';
    }
  }
}

async function handleManpowerExcelImport(e) {
  const file = e && e.target && e.target.files ? e.target.files[0] : null;
  if (!file) return;
  if (typeof XLSX === 'undefined') {
    alert('ไม่พบไลบรารี SheetJS (XLSX) กรุณารีเฟรชหน้าเว็บ');
    return;
  }

  const reader = new FileReader();
  reader.onload = async (ev) => {
    try {
      const data = new Uint8Array(ev.target.result);
      const wb = XLSX.read(data, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });

      const currentHosp = getMfHospitalBySmlSeq(mfState.currentSmlSeq);
      const parsedItems = [];
      let activeSmlSeq = currentHosp.sml_seq;
      let activeHname = currentHosp.hname;
      let activeGroup = 'ผอ.รพ.สต.';

      // ค้นหาแถวหัวตารางอัตโนมัติ (รองรับทั้งรูปแบบบัญชีจัดคนลงสู่ตำแหน่ง และตารางนำเข้ามาตรฐาน)
      let headerIdx = -1;
      for (let i = 0; i < Math.min(rows.length, 15); i++) {
        const joined = rows[i].map((c) => String(c || '').trim()).join(' ');
        if (joined.includes('เลขที่ตำแหน่ง') || joined.includes('ชื่อ-สกุล') || joined.includes('ชื่อ - สกุล') || joined.includes('work_group')) {
          headerIdx = i;
          break;
        }
      }

      const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;
      const hdrRow = headerIdx >= 0 ? rows[headerIdx].map((c) => String(c || '').trim().toLowerCase()) : [];
      const subHdrRow = (headerIdx >= 0 && rows[headerIdx + 1]) ? rows[headerIdx + 1].map((c) => String(c || '').trim().toLowerCase()) : [];
      const isOfficial11Format = hdrRow.some((h) => h.includes('กรอบอัตรา')) || subHdrRow.some((h) => h.includes('เลขที่ตำแหน่ง'));

      for (let r = startRow; r < rows.length; r++) {
        const row = rows[r].map((c) => String(c ?? '').trim());
        const nonEmpty = row.filter(Boolean);
        if (nonEmpty.length === 0) continue;
        const lineText = nonEmpty.join(' ');
        if (lineText.includes('เลขที่ตำแหน่ง') && lineText.includes('ระดับ')) continue;

        // ตรวจจับแถวหัว รพ.สต. เช่น "26. โรงพยาบาลส่งเสริมสุขภาพตำบลบ้านก้านเหลือง..."
        const mHosp = lineText.match(/^(\d{1,3})\.\s*(รพ\.สต\.|โรงพยาบาลส่งเสริมสุขภาพตำบล|สอ\.)/);
        if (mHosp) {
          const seqNum = Number(mHosp[1]);
          const matchedH = DATA70_HOSPITALS.find((h) => h.sml_seq === seqNum);
          if (matchedH) {
            activeSmlSeq = matchedH.sml_seq;
            activeHname = matchedH.hname;
            activeGroup = 'ผอ.รพ.สต.';
            continue;
          }
        }

        // ตรวจจับแถวหัวกลุ่มงาน
        if (nonEmpty.length <= 2 && (lineText.includes('กลุ่มบริหาร') || lineText.includes('กลุ่มส่งเสริม') || lineText.includes('กลุ่มเวชปฏิบัติ') || lineText.includes('ผู้อำนวยการ'))) {
          activeGroup = normalizeMfWorkGroupClient(lineText);
          continue;
        }

        if (isOfficial11Format) {
          // รูปแบบ "๑๑. บัญชีแสดงจัดคนลงสู่ตำแหน่ง" (คอลัมน์ A..M):
          // 0:ที่, 1:ชื่อ-สกุล, 2:วุฒิ, 3:เลขตำแหน่งเดิม, 4:ตำแหน่งเดิม, 5:ระดับเดิม, 6:เลขตำแหน่งใหม่, 7:ตำแหน่งใหม่, 8:ระดับใหม่, 9-11:เงินเดือน/เพิ่ม, 12:หมายเหตุ
          const fullname = row[1] || '';
          const oldPosNo = row[3] || '';
          const newPosNo = row[6] || oldPosNo;
          const fwPos = row[7] || row[4] || '';
          const fwLvl = row[8] || row[5] || '';
          const remark = row[12] || '';
          if (!oldPosNo && !newPosNo && !fwPos) continue;
          const actingMatch = fwPos.match(/(รักษาการในตำแหน่ง.*)$/);
          parsedItems.push({
            sml_seq: activeSmlSeq,
            hname: activeHname,
            work_group: fwPos.includes('ผู้อำนวยการ') ? 'ผอ.รพ.สต.' : activeGroup,
            slot_order: Number(row[0]) || (parsedItems.length + 1),
            old_position_no: oldPosNo,
            new_position_no: newPosNo,
            framework_position: fwPos,
            framework_level: fwLvl,
            fullname,
            assigned_cid: '',
            acting_note: actingMatch ? actingMatch[1].trim() : '',
            remark
          });
        } else {
          // รูปแบบมาตรฐาน: [sml_seq, hname, work_group, slot_order, old_position_no, new_position_no, framework_position, framework_level, assigned_cid, fullname, acting_note, remark]
          const seqVal = Number(row[0]) || activeSmlSeq;
          const matchedH = DATA70_HOSPITALS.find((h) => h.sml_seq === seqVal) || currentHosp;
          const wgVal = normalizeMfWorkGroupClient(row[2] || activeGroup);
          const oldP = row[4] || '';
          const newP = row[5] || oldP;
          const fPos = row[6] || '';
          if (!oldP && !newP && !fPos) continue;
          parsedItems.push({
            sml_seq: matchedH.sml_seq,
            hname: row[1] || matchedH.hname,
            work_group: wgVal,
            slot_order: Number(row[3]) || (parsedItems.length + 1),
            old_position_no: oldP,
            new_position_no: newP,
            framework_position: fPos,
            framework_level: row[7] || 'ปก./ชก.',
            assigned_cid: String(row[8] || '').replace(/[^0-9]/g, ''),
            fullname: row[9] || '',
            acting_note: row[10] || '',
            remark: row[11] || ''
          });
        }
      }

      if (parsedItems.length === 0) {
        alert('ไม่พบแถวข้อมูลกรอบอัตรากำลังในไฟล์ Excel/CSV ที่เลือก กรุณาตรวจสอบรูปแบบหัวคอลัมน์');
        return;
      }

      if (!confirm(`พบข้อมูลกรอบอัตรากำลังในไฟล์ "${file.name}" จำนวน ${parsedItems.length} ตำแหน่ง\nยืนยันนำเข้าลงตาราง manpower_framework หรือไม่?`)) {
        return;
      }

      const actorCid = getActiveActorCid();
      const res = await apiPost({
        action: 'import_manpower_framework_batch',
        requester_cid: actorCid,
        admin_cid: actorCid,
        file_name: file.name,
        items: parsedItems
      });

      if (!res || !res.success) {
        alert((res && res.message) || 'นำเข้ากรอบอัตรากำลังไม่สำเร็จ');
        return;
      }

      alert('✅ ' + res.message);
      await loadManpowerFramework(mfState.currentSmlSeq, false);
    } catch (err) {
      alert('ไม่สามารถอ่านไฟล์ Excel กรอบอัตรากำลังได้: ' + err.message);
    } finally {
      if (e && e.target) e.target.value = '';
    }
  };
  reader.readAsArrayBuffer(file);
}

async function exportManpowerFrameworkExcel(scope = 'current') {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  if (typeof XLSX === 'undefined') {
    alert('ไม่พบไลบรารี SheetJS (XLSX) กรุณารีเฟรชหน้าเว็บแล้วลองใหม่');
    return;
  }

  try {
    let exportGroups = []; // [{ sml_seq, hname, rows: [...] }]
    if (scope === 'all') {
      const actorCid = getActiveActorCid();
      const res = await apiPost({
        action: 'export_manpower_framework_all',
        requester_cid: actorCid,
        admin_cid: actorCid,
        sml_seq: 0
      });
      if (!res || !res.success) {
        alert((res && res.message) || 'ไม่สามารถดึงข้อมูลกรอบอัตรากำลังทั้งหมดได้');
        return;
      }
      const allRows = res.rows || [];
      if (allRows.length === 0) {
        alert('ยังไม่มี รพ.สต. ที่บันทึกกรอบอัตรากำลังไว้ในฐานข้อมูล กรุณากดบันทึกอย่างน้อย 1 แห่งก่อน หรือกด "ส่งออกบัญชีจัดคนลงสู่ตำแหน่ง" เฉพาะ รพ.สต. ปัจจุบัน');
        return;
      }
      const bySeq = new Map();
      for (const r of allRows) {
        if (!bySeq.has(r.sml_seq)) bySeq.set(r.sml_seq, { sml_seq: r.sml_seq, hname: r.hname, rows: [] });
        bySeq.get(r.sml_seq).rows.push(r);
      }
      exportGroups = Array.from(bySeq.values());
    } else {
      const hosp = getMfHospitalBySmlSeq(mfState.currentSmlSeq);
      exportGroups = [{
        sml_seq: hosp.sml_seq,
        hname: hosp.hname,
        rows: mfState.slots.map((s) => {
          const p = s.assigned_cid ? mfState.personnelMap.get(s.assigned_cid) : null;
          return {
            ...s,
            person_fullname: p ? p.fullname : '',
            person_edu_degree: p ? (p.edu_degree || '') : '',
            person_position: p ? (p.current_position || '') : '',
            person_level: p ? (p.current_level || '') : '',
            person_salary: p ? Number(p.salary || 0) : 0,
            person_position_allowance: p ? Number(p.position_allowance || 0) : 0,
            person_allowance: p ? Number(p.allowance || 0) : 0,
            person_pts_allowance: p ? Number(p.pts_allowance || 0) : 0,
            person_psr_allowance: p ? Number(p.psr_allowance || 0) : 0,
            person_ch11_allowance: p ? Number(p.ch11_allowance || 0) : 0
          };
        })
      }];
    }

    // สร้างรูปแบบ "๑๑. บัญชีแสดงจัดคนลงสู่ตำแหน่งและการกำหนดเลขที่ตำแหน่งในส่วนราชการ"
    const aoa = [
      ['๑๑. บัญชีแสดงจัดคนลงสู่ตำแหน่งและการกำหนดเลขที่ตำแหน่งในส่วนราชการ (องค์การบริหารส่วนจังหวัดศรีสะเกษ)'],
      ['ที่', 'ชื่อ - สกุล', 'เลข 13 หลัก', 'คุณวุฒิการศึกษา', 'กรอบอัตรา (เดิม)', '', '', 'กรอบอัตรา (ใหม่)', '', '', 'เงินเดือน (บาท/ปี)', 'เงินประจำตำแหน่ง (บาท/ปี)', 'เงินค่าตอบแทน/เงินเพิ่มอื่นๆ (บาท/ปี)', 'หมายเหตุ'],
      ['', '', '', '', 'เลขที่ตำแหน่ง', 'ตำแหน่ง', 'ระดับ', 'เลขที่ตำแหน่ง', 'ตำแหน่ง', 'ระดับ', '', '', '', '']
    ];
    const merges = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 13 } },
      { s: { r: 1, c: 0 }, e: { r: 2, c: 0 } },
      { s: { r: 1, c: 1 }, e: { r: 2, c: 1 } },
      { s: { r: 1, c: 2 }, e: { r: 2, c: 2 } },
      { s: { r: 1, c: 3 }, e: { r: 2, c: 3 } },
      { s: { r: 1, c: 4 }, e: { r: 1, c: 6 } },
      { s: { r: 1, c: 7 }, e: { r: 1, c: 9 } },
      { s: { r: 1, c: 10 }, e: { r: 2, c: 10 } },
      { s: { r: 1, c: 11 }, e: { r: 2, c: 11 } },
      { s: { r: 1, c: 12 }, e: { r: 2, c: 12 } },
      { s: { r: 1, c: 13 }, e: { r: 2, c: 13 } }
    ];

    let runningSeq = 0;
    for (const grpHosp of exportGroups) {
      const hospRowIdx = aoa.length;
      aoa.push(['', `${grpHosp.sml_seq}. ${grpHosp.hname}`, '', '', '', '', '', '', '', '', '', '', '', '']);
      merges.push({ s: { r: hospRowIdx, c: 1 }, e: { r: hospRowIdx, c: 13 } });

      for (const wg of MF_WORK_GROUPS) {
        const wgRows = grpHosp.rows.filter((r) => normalizeMfWorkGroupClient(r.work_group) === wg.key);
        if (wgRows.length === 0) continue;
        if (wg.key !== 'ผอ.รพ.สต.') {
          const wgRowIdx = aoa.length;
          aoa.push(['', wg.title, '', '', '', '', '', '', '', '', '', '', '', '']);
          merges.push({ s: { r: wgRowIdx, c: 1 }, e: { r: wgRowIdx, c: 13 } });
        }

        for (const r of wgRows) {
          runningSeq++;
          const isOccupied = Boolean(r.assigned_cid && r.assigned_cid.length === 13);
          const salaryYr = isOccupied ? Number(r.person_salary || 0) * 12 : 0;
          const posAllowYr = isOccupied ? Number(r.person_position_allowance || 0) * 12 : 0;
          const otherAllowYr = isOccupied
            ? (Number(r.person_allowance || 0) + Number(r.person_pts_allowance || 0) + Number(r.person_psr_allowance || 0) + Number(r.person_ch11_allowance || 0)) * 12
            : 0;
          const newPosDesc = r.acting_note
            ? `${r.framework_position || ''} ${r.acting_note}`.trim()
            : (r.framework_position || '');

          aoa.push([
            runningSeq,
            isOccupied ? (r.person_fullname || r.assigned_cid) : 'ว่าง',
            isOccupied ? String(r.assigned_cid) : '',
            isOccupied ? (r.person_edu_degree || '') : '',
            formatPositionNoForExcel(r.old_position_no),
            isOccupied ? (r.person_position || r.framework_position || '') : (r.framework_position || ''),
            isOccupied ? (r.person_level || r.framework_level || '') : (r.framework_level || ''),
            formatPositionNoForExcel(r.new_position_no || r.old_position_no),
            newPosDesc,
            String(r.framework_level || ''),
            salaryYr,
            posAllowYr,
            otherAllowYr,
            String(r.remark || '')
          ]);
        }
      }
    }

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!merges'] = merges;
    ws['!cols'] = [
      { wch: 7 }, { wch: 26 }, { wch: 16 }, { wch: 18 },
      { wch: 22 }, { wch: 28 }, { wch: 12 },
      { wch: 22 }, { wch: 36 }, { wch: 12 },
      { wch: 15 }, { wch: 15 }, { wch: 18 }, { wch: 28 }
    ];

    // บังคับคอลัมน์เลข 13 หลัก (2) และเลขที่ตำแหน่ง (4, 7) เป็น Text (@) และคอลัมน์เงิน (10, 11, 12) เป็น #,##0.00
    for (let r = 3; r < aoa.length; r++) {
      [2, 4, 7].forEach((c) => {
        const ref = XLSX.utils.encode_cell({ r, c });
        if (ws[ref] && ws[ref].v !== '') {
          ws[ref].t = 's';
          ws[ref].z = '@';
        }
      });
      [10, 11, 12].forEach((c) => {
        const ref = XLSX.utils.encode_cell({ r, c });
        if (ws[ref] && typeof ws[ref].v === 'number') {
          ws[ref].z = '#,##0.00';
        }
      });
    }

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'บัญชีจัดคนลงสู่ตำแหน่ง');
    const todayIso = new Date(Date.now() + (7 * 60 * 60 * 1000)).toISOString().slice(0, 10);
    const fname = scope === 'all'
      ? `บัญชีจัดคนลงสู่ตำแหน่ง_ทุก_รพสต_${todayIso}.xlsx`
      : `บัญชีจัดคนลงสู่ตำแหน่ง_รพสต_${mfState.currentSmlSeq}_${todayIso}.xlsx`;
    XLSX.writeFile(wb, fname);
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการส่งออก Excel: ' + err.message);
  }
}

// ============================================================================
// 11. เมนูรายงานบุคลากร และสรุปอัตรากำลัง รพ.สต. (แผนอัตรากำลัง 2570 รวมถ่ายโอน 133 แห่ง)
//     สรุปกรอบอัตรากำลังรวม / มีผู้ครองตำแหน่ง (รวมรักษาการ) / อัตราว่าง แยกตามตำแหน่ง, กลุ่มงาน, ขนาด, อำเภอ และราย รพ.สต.
// ============================================================================
const prState = {
  reportType: 'data1',
  activeTab: 'positions',
  liveDataLoaded: false,
  data1Loaded: false,
  data1Personnel: [],
  data70Total: 0,
  data70ByPosition: [],
  data70ByWorkGroup: [],
  frameworkSavedRows: [],
  drillMode: '',
  drillKey: '',
  drillTitle: '',
  drillRows: [],
  hospSearch: '',
  data1Search: '',
  data1StatusFilter: '',
  data1HospFilter: '',
  vacantSearch: ''
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeHtmlAttr(str) {
  return escapeHtml(str).replace(/\\/g, '\\\\');
}

function togglePersonnelReportDropdown(ev) {
  if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
  const wrap = document.getElementById('reportDropdownWrap');
  if (!wrap) return;
  wrap.classList.toggle('open');
}

function closePersonnelReportDropdown() {
  const wrap = document.getElementById('reportDropdownWrap');
  if (wrap) wrap.classList.remove('open');
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', (ev) => {
    const wrap = document.getElementById('reportDropdownWrap');
    if (wrap && !wrap.contains(ev.target)) {
      wrap.classList.remove('open');
    }
  });
}

function selectPersonnelReport(reportType) {
  closePersonnelReportDropdown();
  const validTypes = ['data1', 'summary_position', 'summary_sml', 'summary_zone', 'vacant_only'];
  prState.reportType = validTypes.includes(reportType) ? reportType : 'data1';
  const sel = document.getElementById('prReportTypeSelect');
  if (sel) sel.value = prState.reportType;
  openPersonnelReportModal(prState.reportType);
}

function getHospitalZoneBySeq(seq) {
  const found = (typeof DATA70_HOSPITALS !== 'undefined' ? DATA70_HOSPITALS : []).find((x) => Number(x.sml_seq) === Number(seq));
  return found && found.zone ? found.zone : '';
}

function normalizeReportBasePosition(rawPos, workGroup) {
  const wg = String(workGroup || '').trim();
  let p = String(rawPos || '').replace(/\s+/g, ' ').trim();
  if (wg.includes('ผอ') || p.startsWith('ผู้อำนวยการ')) {
    return 'ผู้อำนวยการโรงพยาบาลส่งเสริมสุขภาพตำบล';
  }
  p = p.replace(/\s*(ปก\.\/ชก\.|ปง\.\/ชง\.|ปฏิบัติการ|ปฎิบัติการ|ชำนาญการพิเศษ|ชำนาญการ|ปฏิบัติงาน|ปฎิบัติงาน|ชำนาญงาน|อาวุโส|เชี่ยวชาญ).*$/i, '').trim();
  if (p === 'เจ้าพนักงานสาธารณสุขชุมชน') return 'เจ้าพนักงานสาธารณสุข';
  return p || 'ไม่ระบุตำแหน่ง';
}

function getPlan2570ExpandedHospitals(forceMode) {
  const rawList = Array.isArray(window.MANPOWER_PLAN_2570_HOSPITALS) ? window.MANPOWER_PLAN_2570_HOSPITALS : [];
  const groups = Array.isArray(window.MANPOWER_PLAN_2570_GROUPS)
    ? window.MANPOWER_PLAN_2570_GROUPS
    : ['ผอ.รพ.สต.', 'กลุ่มบริหารสาธารณสุข', 'กลุ่มส่งเสริมป้องกันควบคุมโรค', 'กลุ่มเวชปฏิบัติครอบครัว'];

  const mode = forceMode || (document.getElementById('prDataSourceSelect') ? document.getElementById('prDataSourceSelect').value : 'live_data70');

  // โหมดค่าเริ่มต้น: ดึงข้อมูลล่าสุดจาก personnel_data70 จับคู่กรอบ 133 รพ.สต. (ใช้แหล่งข้อมูลเดียวกับ dataแบบ1)
  if (mode === 'live_data70' && prState.data1Loaded) {
    const liveRows = buildData1ReportRows();
    const rowsBySeq = new Map();
    for (const r of liveRows) {
      if (!rowsBySeq.has(r.sml_seq)) rowsBySeq.set(r.sml_seq, []);
      rowsBySeq.get(r.sml_seq).push(r);
    }
    return rawList.map((h) => {
      const zone = getHospitalZoneBySeq(h.seq);
      const hospRows = rowsBySeq.get(Number(h.seq)) || [];
      const slots = hospRows.map((r) => ({
        sml_seq: h.seq,
        hname: h.hname,
        tam: h.tam,
        amp: h.amp,
        zone,
        size: h.size,
        group: r.work_group || 'กลุ่มเวชปฏิบัติครอบครัว',
        order: r.slot_no || 0,
        pos: normalizeReportBasePosition(r.is_vacant ? (r.plan_pos_hint || r.current_position) : r.current_position, r.work_group),
        level: r.current_level || '',
        filled: !r.is_vacant,
        acting: false,
        name: r.is_vacant ? '' : (r.fullname || ''),
        pos_no: r.position_no && r.position_no !== '-' ? r.position_no : '',
        sub_pos: !r.is_vacant && r.slot_no === 1 ? (r.current_position || '') : '',
        acting_note: ''
      }));
      return {
        seq: h.seq,
        hname: h.hname,
        tam: h.tam,
        amp: h.amp,
        zone,
        size: h.size,
        total: slots.length,
        slots
      };
    });
  }

  const savedBySml = new Map();
  if (mode === 'merged' && Array.isArray(prState.frameworkSavedRows) && prState.frameworkSavedRows.length > 0) {
    for (const r of prState.frameworkSavedRows) {
      if (!savedBySml.has(r.sml_seq)) savedBySml.set(r.sml_seq, []);
      savedBySml.get(r.sml_seq).push(r);
    }
  }

  return rawList.map((h) => {
    const zone = getHospitalZoneBySeq(h.seq);
    let slots = [];
    if (mode === 'merged' && savedBySml.has(h.seq)) {
      slots = savedBySml.get(h.seq).map((r) => {
        const isFilled = Boolean(r.assigned_cid && r.assigned_cid.length === 13);
        const isActing = Boolean(r.acting_note && r.acting_note.trim() !== '');
        return {
          sml_seq: h.seq,
          hname: h.hname,
          tam: h.tam,
          amp: h.amp,
          zone,
          size: h.size,
          group: r.work_group || 'กลุ่มเวชปฏิบัติครอบครัว',
          order: r.slot_order || 0,
          pos: r.framework_position || 'ไม่ระบุตำแหน่ง',
          level: r.framework_level || '',
          filled: isFilled,
          acting: isActing,
          name: isFilled ? (r.person_fullname || r.assigned_cid) : '',
          pos_no: r.pos_no || '',
          sub_pos: '',
          acting_note: r.acting_note || ''
        };
      });
    } else {
      slots = (h.slots || []).map((arr) => ({
        sml_seq: h.seq,
        hname: h.hname,
        tam: h.tam,
        amp: h.amp,
        zone,
        size: h.size,
        group: groups[arr[0]] || 'กลุ่มเวชปฏิบัติครอบครัว',
        order: arr[1] || 0,
        pos: arr[2] || 'ไม่ระบุตำแหน่ง',
        level: arr[3] || '',
        filled: arr[4] === 1,
        acting: arr[5] === 1,
        name: arr[6] || '',
        pos_no: arr[7] || '',
        sub_pos: arr[8] || '',
        acting_note: arr[9] || ''
      }));
    }
    return {
      seq: h.seq,
      hname: h.hname,
      tam: h.tam,
      amp: h.amp,
      zone,
      size: h.size,
      total: slots.length,
      slots
    };
  });
}

function getFilteredPersonnelReportData() {
  const zoneFilter = document.getElementById('prFilterZone') ? document.getElementById('prFilterZone').value : '';
  const ampFilter = document.getElementById('prFilterAmphoe') ? document.getElementById('prFilterAmphoe').value : '';
  const sizeFilter = document.getElementById('prFilterSize') ? document.getElementById('prFilterSize').value : '';
  const groupFilter = document.getElementById('prFilterGroup') ? document.getElementById('prFilterGroup').value : '';

  const allHospitals = getPlan2570ExpandedHospitals();
  const filteredHospitals = allHospitals.filter((h) => {
    if (zoneFilter && h.zone !== zoneFilter) return false;
    if (ampFilter && h.amp !== ampFilter) return false;
    if (sizeFilter && h.size !== sizeFilter) return false;
    return true;
  });

  const allSlots = [];
  for (const h of filteredHospitals) {
    for (const s of h.slots) {
      if (groupFilter && s.group !== groupFilter) continue;
      allSlots.push(s);
    }
  }

  return { filteredHospitals, allSlots };
}

async function refreshPersonnelReportLiveData(showFeedback = false) {
  const refreshBtn = document.getElementById('btnPrRefreshLive');
  const exportBtn = document.getElementById('btnPrExportExcel');
  const subEl = document.getElementById('prSubtitleText');
  if (refreshBtn) {
    refreshBtn.disabled = true;
    refreshBtn.textContent = '⏳ กำลังดึงข้อมูลล่าสุด...';
  }
  if (exportBtn) exportBtn.disabled = true;
  if (subEl) subEl.textContent = '⏳ กำลังดึงข้อมูลล่าสุดจากตาราง personnel_data70 และ tbmain...';

  try {
    const adminCid = getActiveActorCid();
    const [resSummary, resData1] = await Promise.all([
      apiPost({ action: 'get_personnel_report', requester_cid: adminCid, admin_cid: adminCid }),
      apiPost({ action: 'get_report_data1', requester_cid: adminCid, admin_cid: adminCid })
    ]);
    if (resSummary && resSummary.success) {
      prState.liveDataLoaded = true;
      prState.data70Total = Number(resSummary.data70_total || 0);
      prState.data70ByPosition = Array.isArray(resSummary.data70_by_position) ? resSummary.data70_by_position : [];
      prState.data70ByWorkGroup = Array.isArray(resSummary.data70_by_work_group) ? resSummary.data70_by_work_group : [];
      prState.frameworkSavedRows = Array.isArray(resSummary.framework_saved_rows) ? resSummary.framework_saved_rows : [];
    }
    if (resData1 && resData1.success) {
      prState.data1Loaded = true;
      prState.data1Personnel = Array.isArray(resData1.personnel) ? resData1.personnel : [];
      if (Array.isArray(resData1.framework_saved_rows) && prState.frameworkSavedRows.length === 0) {
        prState.frameworkSavedRows = resData1.framework_saved_rows;
      }
    }
    const activeCount = prState.data1Personnel.filter((p) => !isSeparatedEmploymentStatus(p.employment_status)).length;
    const savedHospCount = new Set(prState.frameworkSavedRows.map((r) => r.sml_seq)).size;
    const nowTh = new Date(Date.now() + (7 * 60 * 60 * 1000));
    const timeStr = `${String(nowTh.getUTCHours()).padStart(2, '0')}:${String(nowTh.getUTCMinutes()).padStart(2, '0')}:${String(nowTh.getUTCSeconds()).padStart(2, '0')} น.`;
    if (subEl) {
      subEl.textContent = `🟢 ข้อมูลสดจาก personnel_data70 ล่าสุด ณ ${timeStr} (บุคลากรปฏิบัติงานจริง ${activeCount || prState.data70Total} คน / กรอบ 133 รพ.สต. | บันทึกกรอบในระบบ ${savedHospCount} แห่ง)`;
    }
    renderPersonnelReportAll();
    if (showFeedback) {
      if (refreshBtn) refreshBtn.textContent = '✅ อัปเดตข้อมูลล่าสุดแล้ว';
      setTimeout(() => {
        const b = document.getElementById('btnPrRefreshLive');
        if (b && !b.disabled) b.textContent = '🔄 รีเฟรชข้อมูลล่าสุด';
      }, 1500);
    }
    return true;
  } catch (err) {
    console.warn('load personnel report error:', err);
    if (subEl) subEl.textContent = `⚠️ ดึงข้อมูลล่าสุดไม่สำเร็จ: ${err.message}`;
    return false;
  } finally {
    if (refreshBtn) {
      refreshBtn.disabled = false;
      if (!showFeedback) refreshBtn.textContent = '🔄 รีเฟรชข้อมูลล่าสุด';
    }
    if (exportBtn) exportBtn.disabled = false;
  }
}

async function openPersonnelReportModal(requestedType) {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูรายงานบุคลากร เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  closePersonnelReportDropdown();
  if (requestedType) prState.reportType = requestedType;
  const sel = document.getElementById('prReportTypeSelect');
  if (sel) sel.value = prState.reportType || 'data1';

  const modal = document.getElementById('personnelReportModal');
  if (!modal) return;
  modal.style.display = 'flex';

  // เติมรายชื่ออำเภอในตัวกรอง
  const ampSel = document.getElementById('prFilterAmphoe');
  if (ampSel && ampSel.options.length <= 1) {
    const rawList = Array.isArray(window.MANPOWER_PLAN_2570_HOSPITALS) ? window.MANPOWER_PLAN_2570_HOSPITALS : [];
    const amps = Array.from(new Set(rawList.map((h) => h.amp).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'th'));
    ampSel.innerHTML = '<option value="">-- ทุกอำเภอ (' + amps.length + ' อำเภอ) --</option>' +
      amps.map((a) => `<option value="${escapeHtmlAttr(a)}">อ.${escapeHtml(a)}</option>`).join('');
  }

  closePersonnelReportDrilldown();
  switchPersonnelReportTab(prState.activeTab || 'positions');
  // รีเซ็ตสถานะโหลดก่อนดึงข้อมูลสด เพื่อป้องกันการแสดงหรือส่งออกข้อมูลเก่าที่ค้างอยู่ในหน่วยความจำ
  prState.data1Loaded = false;
  prState.liveDataLoaded = false;
  renderPersonnelReportAll();

  await refreshPersonnelReportLiveData(false);
}

function closePersonnelReportModal() {
  const modal = document.getElementById('personnelReportModal');
  if (modal) modal.style.display = 'none';
}

function resetPersonnelReportFilters() {
  if (document.getElementById('prFilterZone')) document.getElementById('prFilterZone').value = '';
  if (document.getElementById('prFilterAmphoe')) document.getElementById('prFilterAmphoe').value = '';
  if (document.getElementById('prFilterSize')) document.getElementById('prFilterSize').value = '';
  if (document.getElementById('prFilterGroup')) document.getElementById('prFilterGroup').value = '';
  prState.hospSearch = '';
  prState.data1Search = '';
  prState.data1StatusFilter = '';
  prState.data1HospFilter = '';
  prState.vacantSearch = '';
  closePersonnelReportDrilldown();
  renderPersonnelReportAll();
}

function switchPersonnelReportTab(tabKey) {
  prState.activeTab = tabKey;
  const tabs = [
    { key: 'positions', btnId: 'prTabBtnPos', divId: 'prTabPositions' },
    { key: 'groups', btnId: 'prTabBtnGroup', divId: 'prTabGroups' },
    { key: 'hospitals', btnId: 'prTabBtnHosp', divId: 'prTabHospitals' },
    { key: 'compare', btnId: 'prTabBtnCompare', divId: 'prTabCompare' }
  ];
  tabs.forEach((t) => {
    const btn = document.getElementById(t.btnId);
    const div = document.getElementById(t.divId);
    const active = t.key === tabKey;
    if (div) div.style.display = active ? 'block' : 'none';
    if (btn) {
      btn.style.background = active ? '#be185d' : '#f1f5f9';
      btn.style.color = active ? '#ffffff' : '#334155';
      btn.style.border = active ? 'none' : '1px solid #cbd5e1';
    }
  });
}

function aggregateByKey(slots, keyFn) {
  const map = new Map();
  for (const s of slots) {
    const k = keyFn(s);
    if (!map.has(k)) map.set(k, { key: k, total: 0, filled: 0, acting: 0, vacant: 0, slots: [] });
    const item = map.get(k);
    item.total++;
    if (s.filled) item.filled++;
    else item.vacant++;
    if (s.acting) item.acting++;
    item.slots.push(s);
  }
  return Array.from(map.values());
}

function renderPersonnelReportAll() {
  const rType = prState.reportType || 'data1';
  const titleEl = document.getElementById('prModalMainTitle');
  const exportBtn = document.getElementById('btnPrExportExcel');
  const specialWrap = document.getElementById('prSpecialReportContainer');
  const summaryWrap = document.getElementById('prSummaryTabsWrap');
  const dataSrcWrap = document.getElementById('prDataSourceWrap');

  const titles = {
    data1: '📊 1. รายงานบุคลากร (แบบฟอร์ม dataแบบ1 - เรียงตามขนาด SML 1–133 | ผอ.รพ.สต. ขึ้นก่อน)',
    summary_position: '📊 2. รายงานสรุปอัตรากำลัง รพ.สต. แยกตามตำแหน่ง (แผนอัตรากำลัง 2570 — 133 แห่ง)',
    summary_sml: '📊 3. รายงานสรุปอัตรากำลัง รพ.สต. แยกตามขนาด S / M / L (133 แห่ง)',
    summary_zone: '📊 4. รายงานสรุปอัตรากำลัง รพ.สต. แยกตามโซนบริหาร 1–6 (133 แห่ง)',
    vacant_only: '📊 5. รายงานเฉพาะตำแหน่งอัตราว่าง 133 แห่ง (เรียงตามขนาด SML)'
  };
  if (titleEl) titleEl.textContent = titles[rType] || titles.data1;

  const exportLabels = {
    data1: '📊 ส่งออก Excel ชีต dataแบบ1 (44 คอลัมน์)',
    summary_position: '📊 ส่งออก Excel ครบ 4 ชีต (.xlsx)',
    summary_sml: '📊 ส่งออก Excel สรุปขนาด S/M/L',
    summary_zone: '📊 ส่งออก Excel สรุปโซนบริหาร 1–6',
    vacant_only: '📊 ส่งออก Excel เฉพาะอัตราว่าง'
  };
  if (exportBtn) exportBtn.textContent = exportLabels[rType] || '📊 ส่งออก Excel (.xlsx)';

  if (dataSrcWrap) {
    dataSrcWrap.style.display = rType === 'summary_position' ? 'block' : 'none';
  }

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

  if (rType === 'summary_position') {
    if (specialWrap) specialWrap.style.display = 'none';
    if (summaryWrap) summaryWrap.style.display = 'block';

    const { filteredHospitals, allSlots } = getFilteredPersonnelReportData();
    const totalHosp = filteredHospitals.length;
    let cntS = 0, cntM = 0, cntL = 0;
    filteredHospitals.forEach((h) => {
      if (h.size === 'S') cntS++;
      else if (h.size === 'M') cntM++;
      else cntL++;
    });

    const totalSlots = allSlots.length;
    let totalFilled = 0, totalActing = 0, totalVacant = 0;
    allSlots.forEach((s) => {
      if (s.filled) totalFilled++;
      else totalVacant++;
      if (s.acting) totalActing++;
    });
    const fillPct = totalSlots > 0 ? ((totalFilled / totalSlots) * 100) : 0;
    const vacantPct = totalSlots > 0 ? ((totalVacant / totalSlots) * 100) : 0;

    setTxt('prKpiHospitals', `${totalHosp.toLocaleString('th-TH')} แห่ง`);
    setTxt('prKpiSizes', `S: ${cntS} | M: ${cntM} | L: ${cntL}`);
    setTxt('prKpiFramework', `${totalSlots.toLocaleString('th-TH')} อัตรา`);
    setTxt('prKpiFilled', `${totalFilled.toLocaleString('th-TH')} อัตรา`);
    setTxt('prKpiActing', `(รวมรักษาการในตำแหน่ง ${totalActing.toLocaleString('th-TH')} อัตรา)`);
    setTxt('prKpiVacant', `${totalVacant.toLocaleString('th-TH')} อัตรา`);
    setTxt('prKpiVacantPct', `คิดเป็น ${vacantPct.toFixed(2)}% ของกรอบรวม`);
    setTxt('prKpiFillRate', `${fillPct.toFixed(2)}%`);
    const barEl = document.getElementById('prKpiFillBar');
    if (barEl) barEl.style.width = `${Math.min(100, Math.max(0, fillPct)).toFixed(1)}%`;

    renderPrTabPositions(allSlots, totalSlots, totalFilled, totalActing, totalVacant);
    renderPrTabGroups(filteredHospitals, allSlots);
    renderPrTabHospitals(filteredHospitals);
    renderPrTabCompare(allSlots);
    return;
  }

  // โหมดรายงานแบบ data1 / summary_sml / summary_zone / vacant_only (ประมวลผลจริงจาก personnel_data70 + tbmain เรียง SML 1-133)
  if (summaryWrap) summaryWrap.style.display = 'none';
  if (specialWrap) specialWrap.style.display = 'block';

  const { filteredHospitals, rows } = getFilteredData1ReportRows();
  let cntS = 0, cntM = 0, cntL = 0;
  filteredHospitals.forEach((h) => {
    const sz = String(h.sml_size || '').toUpperCase();
    if (sz === 'S') cntS++;
    else if (sz === 'L') cntL++;
    else cntM++;
  });
  const totalSlots = rows.length;
  const totalFilled = rows.filter((r) => !r.is_vacant).length;
  const totalVacant = rows.filter((r) => r.is_vacant).length;
  const fillPct = totalSlots > 0 ? ((totalFilled / totalSlots) * 100) : 0;
  const vacantPct = totalSlots > 0 ? ((totalVacant / totalSlots) * 100) : 0;

  setTxt('prKpiHospitals', `${filteredHospitals.length.toLocaleString('th-TH')} แห่ง`);
  setTxt('prKpiSizes', `S: ${cntS} | M: ${cntM} | L: ${cntL}`);
  setTxt('prKpiFramework', `${totalSlots.toLocaleString('th-TH')} อัตรา`);
  setTxt('prKpiFilled', `${totalFilled.toLocaleString('th-TH')} คน`);
  setTxt('prKpiActing', `(บุคลากรจริงในฐานข้อมูล personnel_data70)`);
  setTxt('prKpiVacant', `${totalVacant.toLocaleString('th-TH')} อัตรา`);
  setTxt('prKpiVacantPct', `คิดเป็น ${vacantPct.toFixed(2)}% ของกรอบรวม`);
  setTxt('prKpiFillRate', `${fillPct.toFixed(2)}%`);
  const barEl = document.getElementById('prKpiFillBar');
  if (barEl) barEl.style.width = `${Math.min(100, Math.max(0, fillPct)).toFixed(1)}%`;

  if (rType === 'data1') renderReportData1(filteredHospitals, rows);
  else if (rType === 'summary_sml') renderReportSummarySml(filteredHospitals, rows);
  else if (rType === 'summary_zone') renderReportSummaryZone(filteredHospitals, rows);
  else if (rType === 'vacant_only') renderReportVacantOnly(filteredHospitals, rows);
}

function renderPrTabPositions(allSlots, totalSlots, totalFilled, totalActing, totalVacant) {
  const el = document.getElementById('prTabPositions');
  if (!el) return;

  const posRows = aggregateByKey(allSlots, (s) => s.pos)
    .sort((a, b) => b.total - a.total || a.key.localeCompare(b.key, 'th'));

  let html = `
    <div style="font-size:12.5px; color:#475569; margin-bottom:8px;">
      💡 แสดงสรุป <b>กรอบอัตรากำลังรวม / มีผู้ครองตำแหน่ง / อัตราว่าง</b> แยกตามแต่ละสายงานตำแหน่ง (${posRows.length} ตำแหน่ง) — คลิกปุ่ม <b>🔍 ดูราย รพ.สต.</b> เพื่อเจาะดูรายชื่อผู้ครองและ รพ.สต. ที่มีอัตราว่าง
    </div>
    <div style="overflow-x:auto; border:1px solid #cbd5e1; border-radius:6px;">
      <table style="width:100%; border-collapse:collapse; font-size:13px;">
        <thead>
          <tr style="background:#9d174d; color:#fff;">
            <th style="padding:8px 6px; border:1px solid #be185d; text-align:center; width:46px;">ที่</th>
            <th style="padding:8px 10px; border:1px solid #be185d; text-align:left;">ชื่อตำแหน่ง (สายงาน)</th>
            <th style="padding:8px 8px; border:1px solid #be185d; text-align:right; width:115px;">กรอบอัตรากำลังรวม</th>
            <th style="padding:8px 8px; border:1px solid #be185d; text-align:right; width:125px;">มีผู้ครองตำแหน่ง</th>
            <th style="padding:8px 8px; border:1px solid #be185d; text-align:right; width:100px;">รักษาการฯ</th>
            <th style="padding:8px 8px; border:1px solid #be185d; text-align:right; width:110px;">อัตราว่าง</th>
            <th style="padding:8px 8px; border:1px solid #be185d; text-align:center; width:155px;">ร้อยละการครอง (%)</th>
            <th style="padding:8px 8px; border:1px solid #be185d; text-align:center; width:110px;">รายละเอียด</th>
          </tr>
        </thead>
        <tbody>
  `;

  if (posRows.length === 0) {
    html += `<tr><td colspan="8" style="padding:18px; text-align:center; color:#64748b;">ไม่พบข้อมูลตามเงื่อนไขตัวกรองที่เลือก</td></tr>`;
  } else {
    posRows.forEach((r, idx) => {
      const pct = r.total > 0 ? ((r.filled / r.total) * 100) : 0;
      const barColor = pct >= 70 ? '#16a34a' : (pct >= 40 ? '#2563eb' : (pct > 0 ? '#d97706' : '#dc2626'));
      const bg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
      html += `
        <tr style="background:${bg};">
          <td style="padding:7px 6px; border:1px solid #e2e8f0; text-align:center; color:#475569;">${idx + 1}</td>
          <td style="padding:7px 10px; border:1px solid #e2e8f0; font-weight:bold; color:#0f172a;">${escapeHtml(r.key)}</td>
          <td style="padding:7px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold; color:#1d4ed8;">${r.total.toLocaleString('th-TH')}</td>
          <td style="padding:7px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold; color:#15803d;">${r.filled.toLocaleString('th-TH')}</td>
          <td style="padding:7px 8px; border:1px solid #e2e8f0; text-align:right; color:#b45309;">${r.acting > 0 ? r.acting.toLocaleString('th-TH') : '-'}</td>
          <td style="padding:7px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold; color:#dc2626;">${r.vacant.toLocaleString('th-TH')}</td>
          <td style="padding:7px 10px; border:1px solid #e2e8f0;">
            <div style="display:flex; align-items:center; gap:6px;">
              <div style="flex:1; background:#e2e8f0; height:8px; border-radius:4px; overflow:hidden;">
                <div style="width:${pct.toFixed(1)}%; height:100%; background:${barColor};"></div>
              </div>
              <span style="font-size:12px; font-weight:bold; color:${barColor}; width:46px; text-align:right;">${pct.toFixed(1)}%</span>
            </div>
          </td>
          <td style="padding:7px 6px; border:1px solid #e2e8f0; text-align:center;">
            <button type="button" onclick="openPersonnelReportDrilldown('position', '${escapeHtmlAttr(r.key)}')" style="background:#eff6ff; color:#1d4ed8; border:1px solid #93c5fd; padding:3px 8px; border-radius:4px; font-size:11.5px; font-weight:bold; cursor:pointer;">🔍 ดูราย รพ.สต.</button>
          </td>
        </tr>
      `;
    });

    const grandPct = totalSlots > 0 ? ((totalFilled / totalSlots) * 100) : 0;
    html += `
      <tr style="background:#fdf2f8; font-weight:bold; border-top:2px solid #9d174d;">
        <td colspan="2" style="padding:9px 10px; border:1px solid #f472b6; text-align:right; color:#831843;">รวมทั้งหมดทุกตำแหน่ง</td>
        <td style="padding:9px 8px; border:1px solid #f472b6; text-align:right; color:#1d4ed8; font-size:14px;">${totalSlots.toLocaleString('th-TH')}</td>
        <td style="padding:9px 8px; border:1px solid #f472b6; text-align:right; color:#15803d; font-size:14px;">${totalFilled.toLocaleString('th-TH')}</td>
        <td style="padding:9px 8px; border:1px solid #f472b6; text-align:right; color:#b45309;">${totalActing.toLocaleString('th-TH')}</td>
        <td style="padding:9px 8px; border:1px solid #f472b6; text-align:right; color:#dc2626; font-size:14px;">${totalVacant.toLocaleString('th-TH')}</td>
        <td style="padding:9px 10px; border:1px solid #f472b6; text-align:center; color:#831843; font-size:13.5px;">${grandPct.toFixed(2)}%</td>
        <td style="padding:9px 6px; border:1px solid #f472b6; text-align:center; color:#831843;">100%</td>
      </tr>
    `;
  }

  html += `</tbody></table></div>`;
  el.innerHTML = html;
}

function renderPrTabGroups(filteredHospitals, allSlots) {
  const el = document.getElementById('prTabGroups');
  if (!el) return;

  // 1. แยกตามกลุ่มงาน
  const groupOrder = ['ผอ.รพ.สต.', 'กลุ่มบริหารสาธารณสุข', 'กลุ่มส่งเสริมป้องกันควบคุมโรค', 'กลุ่มเวชปฏิบัติครอบครัว'];
  const grpRows = aggregateByKey(allSlots, (s) => s.group)
    .sort((a, b) => groupOrder.indexOf(a.key) - groupOrder.indexOf(b.key));

  // 2. แยกตามขนาด S/M/L
  const sizeOrder = ['S', 'M', 'L'];
  const sizeHospCounts = { S: 0, M: 0, L: 0 };
  filteredHospitals.forEach((h) => { sizeHospCounts[h.size] = (sizeHospCounts[h.size] || 0) + 1; });
  const sizeRows = aggregateByKey(allSlots, (s) => s.size)
    .sort((a, b) => sizeOrder.indexOf(a.key) - sizeOrder.indexOf(b.key));

  // 3. แยกตามอำเภอ
  const ampHospCounts = {};
  filteredHospitals.forEach((h) => { ampHospCounts[h.amp] = (ampHospCounts[h.amp] || 0) + 1; });
  const ampRows = aggregateByKey(allSlots, (s) => s.amp || 'ไม่ระบุ')
    .sort((a, b) => b.total - a.total || a.key.localeCompare(b.key, 'th'));

  const buildMiniTable = (title, col1Header, rows, extraHospMap) => {
    let tTotal = 0, tFilled = 0, tVacant = 0, tHosp = 0;
    let body = rows.map((r, i) => {
      const pct = r.total > 0 ? ((r.filled / r.total) * 100) : 0;
      const hCnt = extraHospMap ? (extraHospMap[r.key] || 0) : null;
      tTotal += r.total; tFilled += r.filled; tVacant += r.vacant;
      if (hCnt !== null) tHosp += hCnt;
      const label = col1Header === 'ขนาด รพ.สต.'
        ? `ขนาด ${r.key} (${r.key === 'S' ? '7' : (r.key === 'M' ? '12' : '14')} อัตรา/แห่ง)`
        : (col1Header === 'อำเภอ' ? `อ.${r.key}` : r.key);
      return `
        <tr style="background:${i % 2 === 0 ? '#fff' : '#f8fafc'};">
          <td style="padding:6px 8px; border:1px solid #e2e8f0; font-weight:bold;">${escapeHtml(label)}</td>
          ${extraHospMap ? `<td style="padding:6px 8px; border:1px solid #e2e8f0; text-align:center;">${hCnt}</td>` : ''}
          <td style="padding:6px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold; color:#1d4ed8;">${r.total.toLocaleString('th-TH')}</td>
          <td style="padding:6px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold; color:#15803d;">${r.filled.toLocaleString('th-TH')}</td>
          <td style="padding:6px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold; color:#dc2626;">${r.vacant.toLocaleString('th-TH')}</td>
          <td style="padding:6px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold; color:#475569;">${pct.toFixed(1)}%</td>
        </tr>
      `;
    }).join('');
    const grandPct = tTotal > 0 ? ((tFilled / tTotal) * 100) : 0;
    return `
      <div style="margin-bottom:14px;">
        <div style="font-weight:bold; color:#1e3a8a; font-size:13.5px; margin-bottom:6px;">${title}</div>
        <div style="overflow-x:auto; border:1px solid #cbd5e1; border-radius:6px;">
          <table style="width:100%; border-collapse:collapse; font-size:12.5px;">
            <thead>
              <tr style="background:#1e3a8a; color:#fff;">
                <th style="padding:7px 8px; border:1px solid #1e40af; text-align:left;">${col1Header}</th>
                ${extraHospMap ? '<th style="padding:7px 8px; border:1px solid #1e40af; text-align:center; width:90px;">จำนวน รพ.สต.</th>' : ''}
                <th style="padding:7px 8px; border:1px solid #1e40af; text-align:right; width:100px;">กรอบรวม</th>
                <th style="padding:7px 8px; border:1px solid #1e40af; text-align:right; width:100px;">ครองตำแหน่ง</th>
                <th style="padding:7px 8px; border:1px solid #1e40af; text-align:right; width:100px;">อัตราว่าง</th>
                <th style="padding:7px 8px; border:1px solid #1e40af; text-align:right; width:95px;">ร้อยละครอง</th>
              </tr>
            </thead>
            <tbody>
              ${body}
              <tr style="background:#eff6ff; font-weight:bold;">
                <td style="padding:7px 8px; border:1px solid #93c5fd; text-align:right;">รวมทั้งหมด</td>
                ${extraHospMap ? `<td style="padding:7px 8px; border:1px solid #93c5fd; text-align:center;">${tHosp}</td>` : ''}
                <td style="padding:7px 8px; border:1px solid #93c5fd; text-align:right; color:#1d4ed8;">${tTotal.toLocaleString('th-TH')}</td>
                <td style="padding:7px 8px; border:1px solid #93c5fd; text-align:right; color:#15803d;">${tFilled.toLocaleString('th-TH')}</td>
                <td style="padding:7px 8px; border:1px solid #93c5fd; text-align:right; color:#dc2626;">${tVacant.toLocaleString('th-TH')}</td>
                <td style="padding:7px 8px; border:1px solid #93c5fd; text-align:right;">${grandPct.toFixed(2)}%</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  };

  el.innerHTML =
    `<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(460px, 1fr)); gap:14px;">` +
      buildMiniTable('📂 1) สรุปแยกตามกลุ่มงาน (4 กลุ่มงาน)', 'กลุ่มงาน', grpRows, null) +
      buildMiniTable('📐 2) สรุปแยกตามขนาด รพ.สต. (S / M / L)', 'ขนาด รพ.สต.', sizeRows, sizeHospCounts) +
    `</div>` +
    buildMiniTable('📍 3) สรุปแยกตามอำเภอ', 'อำเภอ', ampRows, ampHospCounts);
}

function renderPrTabHospitals(filteredHospitals) {
  const el = document.getElementById('prTabHospitals');
  if (!el) return;
  const groupFilter = document.getElementById('prFilterGroup') ? document.getElementById('prFilterGroup').value : '';
  const q = String(prState.hospSearch || '').trim().toLowerCase();

  const rows = filteredHospitals.filter((h) => {
    if (!q) return true;
    const hitHosp = `${h.seq} ${h.hname} ${h.tam} ${h.amp}`.toLowerCase().includes(q);
    if (hitHosp) return true;
    return h.slots.some((s) => `${s.pos} ${s.name} ${s.pos_no}`.toLowerCase().includes(q));
  });

  let tbody = rows.map((h, idx) => {
    const slots = groupFilter ? h.slots.filter((s) => s.group === groupFilter) : h.slots;
    const tot = slots.length;
    const fil = slots.filter((s) => s.filled).length;
    const vac = tot - fil;
    const pct = tot > 0 ? ((fil / tot) * 100) : 0;
    const sizeColor = h.size === 'L' ? '#7c3aed' : (h.size === 'M' ? '#2563eb' : '#0f766e');
    return `
      <tr style="background:${idx % 2 === 0 ? '#fff' : '#f8fafc'};">
        <td style="padding:6px 6px; border:1px solid #e2e8f0; text-align:center;">${h.seq}</td>
        <td style="padding:6px 8px; border:1px solid #e2e8f0; font-weight:bold; color:#0f172a;">${escapeHtml(h.hname)}</td>
        <td style="padding:6px 8px; border:1px solid #e2e8f0;">อ.${escapeHtml(h.amp || '-')}</td>
        <td style="padding:6px 6px; border:1px solid #e2e8f0; text-align:center;">
          <span style="background:${sizeColor}; color:#fff; padding:1px 7px; border-radius:10px; font-size:11px; font-weight:bold;">${h.size}</span>
        </td>
        <td style="padding:6px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold; color:#1d4ed8;">${tot}</td>
        <td style="padding:6px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold; color:#15803d;">${fil}</td>
        <td style="padding:6px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold; color:#dc2626;">${vac}</td>
        <td style="padding:6px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold;">${pct.toFixed(1)}%</td>
        <td style="padding:6px 6px; border:1px solid #e2e8f0; text-align:center;">
          <button type="button" onclick="openPersonnelReportDrilldown('hospital', '${h.seq}')" style="background:#f0fdf4; color:#15803d; border:1px solid #86efac; padding:3px 8px; border-radius:4px; font-size:11.5px; font-weight:bold; cursor:pointer;">🔍 ดูรายตำแหน่ง</button>
        </td>
      </tr>
    `;
  }).join('');

  el.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
      <div style="font-size:12.5px; color:#475569;">แสดง <b>${rows.length}</b> จาก ${filteredHospitals.length} รพ.สต.</div>
      <input type="text" id="prHospSearchInput" value="${escapeHtmlAttr(prState.hospSearch)}" oninput="prState.hospSearch = this.value; renderPrTabHospitals(getFilteredPersonnelReportData().filteredHospitals);" placeholder="🔍 ค้นหาชื่อ รพ.สต. / อำเภอ / ชื่อบุคลากร / เลขที่ตำแหน่ง..." style="padding:6px 10px; font-size:12.5px; border:1px solid #94a3b8; border-radius:5px; width:320px;">
    </div>
    <div style="max-height:420px; overflow-y:auto; border:1px solid #cbd5e1; border-radius:6px;">
      <table style="width:100%; border-collapse:collapse; font-size:12.5px;">
        <thead style="position:sticky; top:0; z-index:2;">
          <tr style="background:#0f766e; color:#fff;">
            <th style="padding:7px 6px; border:1px solid #0d9488; text-align:center; width:46px;">ลำดับ</th>
            <th style="padding:7px 8px; border:1px solid #0d9488; text-align:left;">ชื่อ รพ.สต.</th>
            <th style="padding:7px 8px; border:1px solid #0d9488; text-align:left; width:130px;">อำเภอ</th>
            <th style="padding:7px 6px; border:1px solid #0d9488; text-align:center; width:60px;">ขนาด</th>
            <th style="padding:7px 8px; border:1px solid #0d9488; text-align:right; width:75px;">กรอบรวม</th>
            <th style="padding:7px 8px; border:1px solid #0d9488; text-align:right; width:75px;">ครอง</th>
            <th style="padding:7px 8px; border:1px solid #0d9488; text-align:right; width:75px;">ว่าง</th>
            <th style="padding:7px 8px; border:1px solid #0d9488; text-align:right; width:75px;">ร้อยละ</th>
            <th style="padding:7px 6px; border:1px solid #0d9488; text-align:center; width:105px;">ดูตำแหน่ง</th>
          </tr>
        </thead>
        <tbody>${tbody || '<tr><td colspan="9" style="padding:18px; text-align:center; color:#64748b;">ไม่พบ รพ.สต. ที่ตรงกับคำค้นหา</td></tr>'}</tbody>
      </table>
    </div>
  `;
}

function renderPrTabCompare(allSlots) {
  const el = document.getElementById('prTabCompare');
  if (!el) return;

  if (!prState.liveDataLoaded) {
    el.innerHTML = `<div style="padding:20px; text-align:center; color:#475569;">⏳ กำลังดึงข้อมูลจริงจากฐานข้อมูล <code>personnel_data70</code>...</div>`;
    return;
  }

  const planByPos = new Map();
  for (const s of allSlots) {
    if (!planByPos.has(s.pos)) planByPos.set(s.pos, { total: 0, filled: 0, vacant: 0 });
    const p = planByPos.get(s.pos);
    p.total++;
    if (s.filled) p.filled++;
    else p.vacant++;
  }

  const d70ByPos = new Map();
  (prState.data70ByPosition || []).forEach((r) => d70ByPos.set(r.position, Number(r.count || 0)));

  const allPosNames = Array.from(new Set([...planByPos.keys(), ...d70ByPos.keys()]))
    .sort((a, b) => ((planByPos.get(b)?.total || 0) - (planByPos.get(a)?.total || 0)) || ((d70ByPos.get(b) || 0) - (d70ByPos.get(a) || 0)));

  let sumPlan = 0, sumPdfFilled = 0, sumD70 = 0, sumGap = 0;
  const rowsHtml = allPosNames.map((pos, i) => {
    const p = planByPos.get(pos) || { total: 0, filled: 0, vacant: 0 };
    const d70Cnt = d70ByPos.get(pos) || 0;
    const gapVsPlan = p.total - d70Cnt;
    sumPlan += p.total;
    sumPdfFilled += p.filled;
    sumD70 += d70Cnt;
    sumGap += gapVsPlan;
    const diffPdf = d70Cnt - p.filled;
    const diffBadge = diffPdf === 0
      ? '<span style="color:#15803d;">ตรงกัน</span>'
      : `<span style="color:${diffPdf > 0 ? '#2563eb' : '#d97706'}; font-weight:bold;">${diffPdf > 0 ? '+' : ''}${diffPdf}</span>`;
    return `
      <tr style="background:${i % 2 === 0 ? '#fff' : '#f8fafc'};">
        <td style="padding:7px 6px; border:1px solid #e2e8f0; text-align:center;">${i + 1}</td>
        <td style="padding:7px 10px; border:1px solid #e2e8f0; font-weight:bold;">${escapeHtml(pos)}</td>
        <td style="padding:7px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold; color:#1d4ed8;">${p.total.toLocaleString('th-TH')}</td>
        <td style="padding:7px 8px; border:1px solid #e2e8f0; text-align:right; color:#15803d;">${p.filled.toLocaleString('th-TH')}</td>
        <td style="padding:7px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold; color:#7c3aed;">${d70Cnt.toLocaleString('th-TH')}</td>
        <td style="padding:7px 8px; border:1px solid #e2e8f0; text-align:center;">${diffBadge}</td>
        <td style="padding:7px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold; color:${gapVsPlan > 0 ? '#dc2626' : '#15803d'};">${gapVsPlan.toLocaleString('th-TH')}</td>
      </tr>
    `;
  }).join('');

  el.innerHTML = `
    <div style="font-size:12.5px; color:#475569; margin-bottom:8px; background:#f5f3ff; border:1px solid #ddd6fe; border-radius:6px; padding:8px 10px;">
      ℹ️ เปรียบเทียบ <b>กรอบอัตรากำลังตามแผนฯ 2570 (PDF 133 แห่ง)</b> กับ <b>จำนวนบุคลากรจริงในฐานข้อมูล <code>personnel_data70</code> ทั้งหมด ${prState.data70Total.toLocaleString('th-TH')} คน</b> (หมายเหตุ: ข้อมูล <code>data70</code> นับรวมบุคลากรทั้งจังหวัดที่บันทึกอยู่ในระบบปัจจุบัน)
    </div>
    <div style="overflow-x:auto; border:1px solid #cbd5e1; border-radius:6px;">
      <table style="width:100%; border-collapse:collapse; font-size:12.5px;">
        <thead>
          <tr style="background:#5b21b6; color:#fff;">
            <th style="padding:7px 6px; border:1px solid #6d28d9; text-align:center; width:44px;">ที่</th>
            <th style="padding:7px 10px; border:1px solid #6d28d9; text-align:left;">ชื่อตำแหน่ง (สายงาน)</th>
            <th style="padding:7px 8px; border:1px solid #6d28d9; text-align:right; width:110px;">กรอบแผนฯ 2570</th>
            <th style="padding:7px 8px; border:1px solid #6d28d9; text-align:right; width:115px;">ครองตาม PDF</th>
            <th style="padding:7px 8px; border:1px solid #6d28d9; text-align:right; width:125px;">ตัวจริงใน data70</th>
            <th style="padding:7px 8px; border:1px solid #6d28d9; text-align:center; width:100px;">ส่วนต่าง (data70-PDF)</th>
            <th style="padding:7px 8px; border:1px solid #6d28d9; text-align:right; width:125px;">คงเหลือว่าง (กรอบ-data70)</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          <tr style="background:#f5f3ff; font-weight:bold; border-top:2px solid #5b21b6;">
            <td colspan="2" style="padding:8px 10px; border:1px solid #c4b5fd; text-align:right;">รวมทั้งหมด</td>
            <td style="padding:8px 8px; border:1px solid #c4b5fd; text-align:right; color:#1d4ed8;">${sumPlan.toLocaleString('th-TH')}</td>
            <td style="padding:8px 8px; border:1px solid #c4b5fd; text-align:right; color:#15803d;">${sumPdfFilled.toLocaleString('th-TH')}</td>
            <td style="padding:8px 8px; border:1px solid #c4b5fd; text-align:right; color:#7c3aed;">${sumD70.toLocaleString('th-TH')}</td>
            <td style="padding:8px 8px; border:1px solid #c4b5fd; text-align:center;">${sumD70 - sumPdfFilled >= 0 ? '+' : ''}${(sumD70 - sumPdfFilled).toLocaleString('th-TH')}</td>
            <td style="padding:8px 8px; border:1px solid #c4b5fd; text-align:right; color:#dc2626;">${sumGap.toLocaleString('th-TH')}</td>
          </tr>
        </tbody>
      </table>
    </div>
  `;
}

function openPersonnelReportDrilldown(mode, key) {
  const { filteredHospitals, allSlots } = getFilteredPersonnelReportData();
  prState.drillMode = mode;
  prState.drillKey = key;

  if (mode === 'position') {
    prState.drillRows = allSlots.filter((s) => s.pos === key);
    const filledCnt = prState.drillRows.filter((s) => s.filled).length;
    const vacCnt = prState.drillRows.length - filledCnt;
    prState.drillTitle = `🔍 รายละเอียดตำแหน่ง "${key}" — กรอบรวม ${prState.drillRows.length} อัตรา | ครอง ${filledCnt} | ว่าง ${vacCnt}`;
  } else if (mode === 'hospital') {
    const seqNum = Number(key);
    const hosp = filteredHospitals.find((h) => h.seq === seqNum);
    prState.drillRows = hosp ? hosp.slots : [];
    const filledCnt = prState.drillRows.filter((s) => s.filled).length;
    const vacCnt = prState.drillRows.length - filledCnt;
    prState.drillTitle = hosp
      ? `🏥 ลำดับที่ ${hosp.seq}. ${hosp.hname} (ขนาด ${hosp.size}) — กรอบรวม ${prState.drillRows.length} | ครอง ${filledCnt} | ว่าง ${vacCnt}`
      : 'รายละเอียด รพ.สต.';
  }

  if (document.getElementById('prDrillStatusFilter')) document.getElementById('prDrillStatusFilter').value = '';
  if (document.getElementById('prDrillSearchInput')) document.getElementById('prDrillSearchInput').value = '';
  const panel = document.getElementById('prDrilldownPanel');
  if (panel) {
    panel.style.display = 'block';
    panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  renderPersonnelReportDrilldown();
}

function closePersonnelReportDrilldown() {
  const panel = document.getElementById('prDrilldownPanel');
  if (panel) panel.style.display = 'none';
}

function renderPersonnelReportDrilldown() {
  const titleEl = document.getElementById('prDrilldownTitle');
  const bodyEl = document.getElementById('prDrilldownBody');
  if (!bodyEl) return;
  if (titleEl) titleEl.textContent = prState.drillTitle;

  const statusFilter = document.getElementById('prDrillStatusFilter') ? document.getElementById('prDrillStatusFilter').value : '';
  const q = document.getElementById('prDrillSearchInput') ? document.getElementById('prDrillSearchInput').value.trim().toLowerCase() : '';

  const rows = (prState.drillRows || []).filter((s) => {
    if (statusFilter === 'filled' && !s.filled) return false;
    if (statusFilter === 'vacant' && s.filled) return false;
    if (statusFilter === 'acting' && !s.acting) return false;
    if (q) {
      const hay = `${s.sml_seq} ${s.hname} ${s.amp} ${s.group} ${s.pos} ${s.level} ${s.name} ${s.pos_no}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const rowsHtml = rows.map((s, idx) => {
    const statusHtml = s.filled
      ? (s.acting
        ? `<span style="background:#fef3c7; color:#92400e; border:1px solid #fcd34d; padding:1px 6px; border-radius:4px; font-size:11px; font-weight:bold;">⭐ รักษาการฯ</span>`
        : `<span style="background:#dcfce7; color:#166534; border:1px solid #86efac; padding:1px 6px; border-radius:4px; font-size:11px; font-weight:bold;">✅ ครองตำแหน่ง</span>`)
      : `<span style="background:#fee2e2; color:#991b1b; border:1px solid #fca5a5; padding:1px 6px; border-radius:4px; font-size:11px; font-weight:bold;">⭕ ว่าง</span>`;
    return `
      <tr style="background:${idx % 2 === 0 ? '#fff' : '#f8fafc'};">
        <td style="padding:5px 6px; border:1px solid #e2e8f0; text-align:center;">${idx + 1}</td>
        <td style="padding:5px 8px; border:1px solid #e2e8f0;">${s.sml_seq}. ${escapeHtml(s.hname)}</td>
        <td style="padding:5px 6px; border:1px solid #e2e8f0;">${escapeHtml(s.group)}</td>
        <td style="padding:5px 8px; border:1px solid #e2e8f0; font-weight:bold;">${escapeHtml(s.pos)}${s.sub_pos ? ` <span style="color:#475569; font-weight:normal;">(${escapeHtml(s.sub_pos)})</span>` : ''}</td>
        <td style="padding:5px 6px; border:1px solid #e2e8f0; text-align:center;">${escapeHtml(s.level || '-')}</td>
        <td style="padding:5px 8px; border:1px solid #e2e8f0; font-family:Consolas, monospace; font-size:11.5px;">${escapeHtml(s.pos_no || '-')}</td>
        <td style="padding:5px 6px; border:1px solid #e2e8f0; text-align:center;">${statusHtml}</td>
        <td style="padding:5px 8px; border:1px solid #e2e8f0; font-weight:${s.filled ? 'bold' : 'normal'}; color:${s.filled ? '#0f172a' : '#dc2626'};">${s.filled ? escapeHtml(s.name) : 'ว่าง'}</td>
      </tr>
    `;
  }).join('');

  bodyEl.innerHTML = `
    <table style="width:100%; border-collapse:collapse; font-size:12px;">
      <thead>
        <tr style="background:#1e3a8a; color:#fff;">
          <th style="padding:6px; border:1px solid #1e40af; text-align:center; width:40px;">ที่</th>
          <th style="padding:6px; border:1px solid #1e40af; text-align:left;">รพ.สต.</th>
          <th style="padding:6px; border:1px solid #1e40af; text-align:left; width:145px;">กลุ่มงาน</th>
          <th style="padding:6px; border:1px solid #1e40af; text-align:left;">ตำแหน่ง</th>
          <th style="padding:6px; border:1px solid #1e40af; text-align:center; width:85px;">ระดับ</th>
          <th style="padding:6px; border:1px solid #1e40af; text-align:left; width:145px;">เลขที่ตำแหน่ง</th>
          <th style="padding:6px; border:1px solid #1e40af; text-align:center; width:95px;">สถานะ</th>
          <th style="padding:6px; border:1px solid #1e40af; text-align:left;">ชื่อผู้ครองตำแหน่ง</th>
        </tr>
      </thead>
      <tbody>${rowsHtml || '<tr><td colspan="8" style="padding:14px; text-align:center; color:#64748b;">ไม่พบรายการตามตัวกรอง</td></tr>'}</tbody>
    </table>
  `;
}

function exportPersonnelReportExcel() {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์ส่งออกรายงาน');
    return;
  }
  if (typeof XLSX === 'undefined') {
    alert('ไม่สามารถโหลดไลบรารี SheetJS (XLSX) ได้ กรุณารีเฟรชหน้าเว็บ');
    return;
  }

  const { filteredHospitals, allSlots } = getFilteredPersonnelReportData();
  const wb = XLSX.utils.book_new();

  // Sheet 1: สรุปแยกตามตำแหน่ง
  const posRows = aggregateByKey(allSlots, (s) => s.pos)
    .sort((a, b) => b.total - a.total || a.key.localeCompare(b.key, 'th'));
  const aoa1 = [
    ['รายงานสรุปอัตรากำลัง รพ.สต. อบจ.ศรีสะเกษ (แผนอัตรากำลัง 2570 รวมถ่ายโอน 133 แห่ง) — แยกตามตำแหน่ง'],
    [],
    ['ลำดับ', 'ชื่อตำแหน่ง (สายงาน)', 'กรอบอัตรากำลังรวม', 'มีผู้ครองตำแหน่ง', 'รวมรักษาการในตำแหน่ง', 'อัตราว่าง', 'ร้อยละการครองตำแหน่ง (%)']
  ];
  let sT = 0, sF = 0, sA = 0, sV = 0;
  posRows.forEach((r, idx) => {
    sT += r.total; sF += r.filled; sA += r.acting; sV += r.vacant;
    const pct = r.total > 0 ? Number(((r.filled / r.total) * 100).toFixed(2)) : 0;
    aoa1.push([idx + 1, r.key, r.total, r.filled, r.acting, r.vacant, pct]);
  });
  aoa1.push(['', 'รวมทั้งหมดทุกตำแหน่ง', sT, sF, sA, sV, sT > 0 ? Number(((sF / sT) * 100).toFixed(2)) : 0]);
  const ws1 = XLSX.utils.aoa_to_sheet(aoa1);
  ws1['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 6 } }];
  ws1['!cols'] = [{ wch: 8 }, { wch: 42 }, { wch: 18 }, { wch: 18 }, { wch: 20 }, { wch: 14 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, ws1, 'สรุปแยกตามตำแหน่ง');

  // Sheet 2: สรุปแยกกลุ่มงาน & ขนาด & อำเภอ
  const groupOrder = ['ผอ.รพ.สต.', 'กลุ่มบริหารสาธารณสุข', 'กลุ่มส่งเสริมป้องกันควบคุมโรค', 'กลุ่มเวชปฏิบัติครอบครัว'];
  const grpRows = aggregateByKey(allSlots, (s) => s.group).sort((a, b) => groupOrder.indexOf(a.key) - groupOrder.indexOf(b.key));
  const ampHosp = {};
  filteredHospitals.forEach((h) => { ampHosp[h.amp] = (ampHosp[h.amp] || 0) + 1; });
  const ampRows = aggregateByKey(allSlots, (s) => s.amp || 'ไม่ระบุ').sort((a, b) => b.total - a.total);
  const aoa2 = [
    ['1. สรุปอัตรากำลังแยกตามกลุ่มงาน'],
    ['กลุ่มงาน', 'กรอบรวม', 'มีผู้ครองตำแหน่ง', 'อัตราว่าง', 'ร้อยละการครอง (%)'],
    ...grpRows.map((r) => [r.key, r.total, r.filled, r.vacant, r.total > 0 ? Number(((r.filled / r.total) * 100).toFixed(2)) : 0]),
    ['รวมทั้งหมด', sT, sF, sV, sT > 0 ? Number(((sF / sT) * 100).toFixed(2)) : 0],
    [],
    ['2. สรุปอัตรากำลังแยกตามอำเภอ'],
    ['อำเภอ', 'จำนวน รพ.สต.', 'กรอบรวม', 'มีผู้ครองตำแหน่ง', 'อัตราว่าง', 'ร้อยละการครอง (%)'],
    ...ampRows.map((r) => [`อ.${r.key}`, ampHosp[r.key] || 0, r.total, r.filled, r.vacant, r.total > 0 ? Number(((r.filled / r.total) * 100).toFixed(2)) : 0]),
    ['รวมทั้งหมด', filteredHospitals.length, sT, sF, sV, sT > 0 ? Number(((sF / sT) * 100).toFixed(2)) : 0]
  ];
  const ws2 = XLSX.utils.aoa_to_sheet(aoa2);
  ws2['!cols'] = [{ wch: 34 }, { wch: 15 }, { wch: 15 }, { wch: 18 }, { wch: 15 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, ws2, 'กลุ่มงานและอำเภอ');

  // Sheet 3: สรุปราย รพ.สต. 133 แห่ง
  const aoa3 = [
    ['ลำดับ', 'ชื่อ รพ.สต.', 'ตำบล', 'อำเภอ', 'ขนาด', 'กรอบอัตรากำลังรวม', 'มีผู้ครองตำแหน่ง', 'รักษาการฯ', 'อัตราว่าง', 'ร้อยละการครอง (%)']
  ];
  filteredHospitals.forEach((h) => {
    const tot = h.slots.length;
    const fil = h.slots.filter((s) => s.filled).length;
    const act = h.slots.filter((s) => s.acting).length;
    const vac = tot - fil;
    aoa3.push([h.seq, h.hname, h.tam, h.amp, h.size, tot, fil, act, vac, tot > 0 ? Number(((fil / tot) * 100).toFixed(2)) : 0]);
  });
  const ws3 = XLSX.utils.aoa_to_sheet(aoa3);
  ws3['!cols'] = [{ wch: 8 }, { wch: 48 }, { wch: 16 }, { wch: 18 }, { wch: 8 }, { wch: 16 }, { wch: 16 }, { wch: 12 }, { wch: 12 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, ws3, 'สรุปราย_รพสต_133แห่ง');

  // Sheet 4: บัญชีรายตำแหน่งทั้งหมด 1,545 อัตรา
  const aoa4 = [
    ['ลำดับที่', 'ลำดับ รพ.สต.', 'ชื่อ รพ.สต.', 'อำเภอ', 'ขนาด', 'กลุ่มงาน', 'ลำดับใน รพ.สต.', 'ตำแหน่ง', 'ตำแหน่งในวงเล็บ (ผอ.)', 'ระดับ', 'เลขที่ตำแหน่ง', 'สถานะ', 'ชื่อผู้ครองตำแหน่ง', 'หมายเหตุรักษาการ']
  ];
  allSlots.forEach((s, idx) => {
    aoa4.push([
      idx + 1, s.sml_seq, s.hname, s.amp, s.size, s.group, s.order,
      s.pos, s.sub_pos || '', s.level || '', formatPositionNoForExcel(s.pos_no),
      s.filled ? (s.acting ? 'มีผู้ครอง (รักษาการ)' : 'มีผู้ครองตำแหน่ง') : 'ว่าง',
      s.filled ? s.name : 'ว่าง',
      s.acting_note || ''
    ]);
  });
  const ws4 = XLSX.utils.aoa_to_sheet(aoa4);
  ws4['!cols'] = [
    { wch: 9 }, { wch: 10 }, { wch: 44 }, { wch: 16 }, { wch: 7 }, { wch: 26 },
    { wch: 10 }, { wch: 36 }, { wch: 26 }, { wch: 14 }, { wch: 24 }, { wch: 18 }, { wch: 28 }, { wch: 34 }
  ];
  XLSX.utils.book_append_sheet(wb, ws4, 'บัญชีรายตำแหน่งทั้งหมด');

  const todayIso = new Date(Date.now() + (7 * 60 * 60 * 1000)).toISOString().slice(0, 10);
  XLSX.writeFile(wb, `รายงานสรุปอัตรากำลัง_รพสต_2570_${todayIso}.xlsx`);
}

function printPersonnelReport() {
  const { filteredHospitals, allSlots } = getFilteredPersonnelReportData();
  const posRows = aggregateByKey(allSlots, (s) => s.pos).sort((a, b) => b.total - a.total);
  const tot = allSlots.length;
  const fil = allSlots.filter((s) => s.filled).length;
  const act = allSlots.filter((s) => s.acting).length;
  const vac = tot - fil;
  const pct = tot > 0 ? ((fil / tot) * 100).toFixed(2) : '0.00';

  const rowsHtml = posRows.map((r, i) => `
    <tr>
      <td style="text-align:center;">${i + 1}</td>
      <td>${escapeHtml(r.key)}</td>
      <td style="text-align:right; font-weight:bold;">${r.total.toLocaleString('th-TH')}</td>
      <td style="text-align:right; color:#15803d; font-weight:bold;">${r.filled.toLocaleString('th-TH')}</td>
      <td style="text-align:right; color:#b45309;">${r.acting > 0 ? r.acting.toLocaleString('th-TH') : '-'}</td>
      <td style="text-align:right; color:#dc2626; font-weight:bold;">${r.vacant.toLocaleString('th-TH')}</td>
      <td style="text-align:right;">${r.total > 0 ? ((r.filled / r.total) * 100).toFixed(2) : '0.00'}%</td>
    </tr>
  `).join('');

  const w = window.open('', '_blank', 'width=960,height=720');
  if (!w) {
    alert('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาต Pop-up แล้วลองอีกครั้ง');
    return;
  }
  w.document.write(`<!DOCTYPE html>
    <html lang="th"><head><meta charset="utf-8"><title>รายงานสรุปอัตรากำลัง รพ.สต. 2570</title>
    <style>
      body { font-family: 'TH Sarabun New', Tahoma, sans-serif; padding: 20px; color: #0f172a; }
      h2 { text-align: center; margin: 0 0 4px 0; }
      .sub { text-align: center; font-size: 14px; color: #475569; margin-bottom: 14px; }
      .kpi { display: flex; gap: 10px; justify-content: center; margin-bottom: 16px; flex-wrap: wrap; }
      .card { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 16px; text-align: center; min-width: 140px; }
      table { width: 100%; border-collapse: collapse; font-size: 14px; }
      th, td { border: 1px solid #334155; padding: 6px 8px; }
      th { background: #f1f5f9; }
      @media print { .no-print { display: none; } }
    </style></head><body>
    <div class="no-print" style="text-align:right; margin-bottom:10px;">
      <button onclick="window.print()" style="padding:6px 14px; background:#0f766e; color:#fff; border:none; border-radius:4px; cursor:pointer; font-weight:bold;">🖨️ สั่งพิมพ์ / บันทึก PDF</button>
    </div>
    <h2>รายงานสรุปอัตรากำลัง รพ.สต. สังกัดองค์การบริหารส่วนจังหวัดศรีสะเกษ</h2>
    <div class="sub">อ้างอิงไฟล์ แผนอัตรากำลัง รพ.สต. 2570 รวมถ่ายโอน.pdf (${filteredHospitals.length} รพ.สต.)</div>
    <div class="kpi">
      <div class="card"><div>จำนวน รพ.สต.</div><b>${filteredHospitals.length} แห่ง</b></div>
      <div class="card"><div>กรอบอัตรากำลังรวม</div><b>${tot.toLocaleString('th-TH')} อัตรา</b></div>
      <div class="card"><div>มีผู้ครองตำแหน่ง</div><b style="color:#15803d;">${fil.toLocaleString('th-TH')} อัตรา (รักษาการ ${act})</b></div>
      <div class="card"><div>อัตราว่าง</div><b style="color:#dc2626;">${vac.toLocaleString('th-TH')} อัตรา</b></div>
      <div class="card"><div>ร้อยละการครอง</div><b>${pct}%</b></div>
    </div>
    <table>
      <thead>
        <tr>
          <th style="width:45px;">ที่</th>
          <th>ชื่อตำแหน่ง (สายงาน)</th>
          <th style="width:110px;">กรอบรวม</th>
          <th style="width:115px;">มีผู้ครองตำแหน่ง</th>
          <th style="width:90px;">รักษาการฯ</th>
          <th style="width:95px;">อัตราว่าง</th>
          <th style="width:100px;">ร้อยละการครอง</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
        <tr style="background:#f8fafc; font-weight:bold;">
          <td colspan="2" style="text-align:right;">รวมทั้งหมดทุกตำแหน่ง</td>
          <td style="text-align:right;">${tot.toLocaleString('th-TH')}</td>
          <td style="text-align:right; color:#15803d;">${fil.toLocaleString('th-TH')}</td>
          <td style="text-align:right; color:#b45309;">${act.toLocaleString('th-TH')}</td>
          <td style="text-align:right; color:#dc2626;">${vac.toLocaleString('th-TH')}</td>
          <td style="text-align:right;">${pct}%</td>
        </tr>
      </tbody>
    </table>
    </body></html>`);
  w.document.close();
}

// ============================================================================
// 12. รายงานบุคลากรแบบฟอร์ม dataแบบ1 (เรียงตามลำดับ SML 1–133, ผอ.รพ.สต. ขึ้นก่อน
//     แล้วเรียง จนท. 2–7 ขนาด S, 2–12 ขนาด M, 2–14 ขนาด L พร้อมเติม "อัตราว่าง")
//     + รายงานสรุปขนาด S/M/L + สรุปโซนบริหาร 1–6 + รายงานเฉพาะอัตราว่าง
// ============================================================================
function getDefaultWorkGroupForData1(size, slot) {
  if (slot === 1) return 'ผอ.รพ.สต.';
  if (size === 'S') {
    if (slot <= 3) return 'กลุ่มบริหารสาธารณสุข';
    if (slot <= 5) return 'กลุ่มส่งเสริมป้องกันควบคุมโรค';
    return 'กลุ่มเวชปฏิบัติครอบครัว';
  }
  if (size === 'L') {
    if (slot <= 4) return 'กลุ่มบริหารสาธารณสุข';
    if (slot <= 8) return 'กลุ่มส่งเสริมป้องกันควบคุมโรค';
    return 'กลุ่มเวชปฏิบัติครอบครัว';
  }
  // ขนาด M (12 อัตรา: 1 ผอ. + 3 บริหาร + 3 ส่งเสริม + 5 เวชปฏิบัติ)
  if (slot <= 4) return 'กลุ่มบริหารสาธารณสุข';
  if (slot <= 7) return 'กลุ่มส่งเสริมป้องกันควบคุมโรค';
  return 'กลุ่มเวชปฏิบัติครอบครัว';
}

function normalizeData1WorkGroup(rawWg) {
  const s = String(rawWg || '').trim();
  if (!s) return '';
  if (s.includes('ผอ') || s.includes('ผู้อำนวยการ')) return 'ผอ.รพ.สต.';
  if (s.includes('บริหาร')) return 'กลุ่มบริหารสาธารณสุข';
  if (s.includes('ส่งเสริม') || s.includes('ป้องกัน') || s.includes('ควบคุมโรค')) return 'กลุ่มส่งเสริมป้องกันควบคุมโรค';
  if (s.includes('เวชปฏิบัติ')) return 'กลุ่มเวชปฏิบัติครอบครัว';
  return '';
}

function calcThaiAgeYearMonth(beBirthDate) {
  const s = String(beBirthDate || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '-';
  let y = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10);
  const d = parseInt(m[3], 10);
  if (y > 2400) y -= 543;
  if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return '-';
  const now = new Date();
  let years = now.getFullYear() - y;
  let months = (now.getMonth() + 1) - mo;
  if (now.getDate() < d) months--;
  if (months < 0) {
    years--;
    months += 12;
  }
  if (years < 0) return '-';
  return `${years} ปี ${months} เดือน`;
}

function getHospitalSubsidyBySize(size) {
  const sz = String(size || '').toUpperCase();
  if (sz === 'S') return 500000;
  if (sz === 'L') return 1200000;
  return 800000;
}

function buildData1ReportRows() {
  const hospMaster = (typeof DATA70_HOSPITALS !== 'undefined' ? [...DATA70_HOSPITALS] : [])
    .sort((a, b) => Number(a.sml_seq) - Number(b.sml_seq));

  const planBySeq = new Map();
  const planList = getPlan2570ExpandedHospitals('plan2570');
  planList.forEach((h) => planBySeq.set(Number(h.seq), h));

  // ใช้เฉพาะบุคลากรที่ยังปฏิบัติงานอยู่จริงจากฐานข้อมูลล่าสุด personnel_data70 (ไม่รวมผู้พ้นจากตำแหน่งข้อ 3-6)
  const staffAll = (Array.isArray(prState.data1Personnel) ? prState.data1Personnel : [])
    .filter((st) => !isSeparatedEmploymentStatus(st.employment_status));
  const normText = (t) => String(t || '').trim().replace(/\s+/g, ' ');
  const normShort = (t) => normText(t).replace(/^โรงพยาบาลส่งเสริมสุขภาพตำบล/, 'รพ.สต.').replace(/\s+/g, '');

  // จับคู่บุคลากรแต่ละคนเข้ากับ sml_seq (1..133)
  const staffBySeq = new Map();
  hospMaster.forEach((h) => staffBySeq.set(Number(h.sml_seq), []));

  for (const st of staffAll) {
    let targetSeq = Number(st.sml_seq || 0);
    if (!staffBySeq.has(targetSeq)) {
      const stNorm = normShort(st.hname);
      const hit = hospMaster.find((h) => {
        const hFull = normShort(h.hname);
        const hShort = normShort(h.short_name);
        return stNorm && (stNorm === hFull || stNorm.includes(hShort) || hFull.includes(stNorm));
      });
      if (hit) targetSeq = Number(hit.sml_seq);
    }
    if (staffBySeq.has(targetSeq)) {
      staffBySeq.get(targetSeq).push(st);
    }
  }

  const resultRows = [];
  let globalIndex = 1;

  for (const hosp of hospMaster) {
    const seq = Number(hosp.sml_seq);
    const planHosp = planBySeq.get(seq);
    const size = String(hosp.sml_size || (planHosp ? planHosp.size : 'M')).toUpperCase();
    const maxSlots = size === 'S' ? 7 : (size === 'L' ? 14 : 12);
    const unitStaff = [...(staffBySeq.get(seq) || [])];
    const usedStaff = new Set();

    // เตรียมโครงสล็อต 1..maxSlots พร้อมอ้างอิงเลขที่ตำแหน่ง ชื่อตำแหน่ง และระดับในกรอบจากแผนฯ 2570
    const planSlots = planHosp ? (planHosp.slots || []) : [];
    const cleanPosNoKey = (v) => String(v || '').replace(/\(ถ\)/g, '').replace(/[^0-9]/g, '').trim();
    const cleanPersonNameKey = (v) => String(v || '').trim().replace(/^(ว่าที่\s*ร\.ต\.\s*|ว่าที่ร้อยตรีหญิง\s*|ว่าที่ร้อยตรี\s*|สิบเอกหญิง\s*|นางสาว|นาง|นาย)\s*/, '').replace(/\s+/g, '');
    const cleanBasePos = (v) => String(v || '').trim().replace(/\s*(ปก\.\/ชก\.|ปง\.\/ชง\.|ปฏิบัติการ|ปฎิบัติการ|ชำนาญการพิเศษ|ชำนาญการ|ปฏิบัติงาน|ปฎิบัติงาน|ชำนาญงาน|อาวุโส|เชี่ยวชาญ).*$/i, '').replace(/\s+/g, '');

    const slotHolders = [];
    for (let slot = 1; slot <= maxSlots; slot++) {
      const defGroup = getDefaultWorkGroupForData1(size, slot);
      const pSlot = planSlots[slot - 1] || null;
      slotHolders.push({
        slotNo: slot,
        defaultGroup: pSlot ? pSlot.group : defGroup,
        planPos: pSlot ? pSlot.pos : '',
        planLevel: pSlot ? pSlot.level : '',
        planPosNo: pSlot ? pSlot.pos_no : '',
        planName: pSlot ? (pSlot.name || '') : '',
        staff: null
      });
    }

    // 1. จัดลำดับที่ 1: ผอ.รพ.สต. ขึ้นก่อนเสมอ
    let directorIdx = unitStaff.findIndex((s) => normalizeData1WorkGroup(s.work_group) === 'ผอ.รพ.สต.');
    if (directorIdx < 0) {
      directorIdx = unitStaff.findIndex((s) => String(s.current_position || '').includes('ผู้อำนวยการ'));
    }
    if (directorIdx < 0 && slotHolders[0] && slotHolders[0].planName) {
      const pDirKey = cleanPersonNameKey(slotHolders[0].planName);
      directorIdx = unitStaff.findIndex((s) => {
        const sKey = cleanPersonNameKey(s.fullname);
        return pDirKey && sKey && sKey === pDirKey;
      });
    }
    if (directorIdx >= 0) {
      slotHolders[0].staff = unitStaff[directorIdx];
      usedStaff.add(directorIdx);
    }

    // 2. จับคู่บุคลากรจริงเข้ากับกรอบเดิมตามเลขที่ตำแหน่ง หรือ ชื่อ-สกุล ในแผนฯ 2570 ก่อน เพื่อให้ตำแหน่งที่เหลือเป็นอัตราว่างที่ตรงตำแหน่งจริง 100%
    for (let idx = 0; idx < unitStaff.length; idx++) {
      if (usedStaff.has(idx)) continue;
      const st = unitStaff[idx];
      const stPosNo = cleanPosNoKey(st.position_no);
      const stNameKey = cleanPersonNameKey(st.fullname);
      let matchSlot = null;
      if (stPosNo) {
        matchSlot = slotHolders.find((sh) => sh.slotNo >= 2 && !sh.staff && cleanPosNoKey(sh.planPosNo) === stPosNo);
      }
      if (!matchSlot && stNameKey) {
        matchSlot = slotHolders.find((sh) => sh.slotNo >= 2 && !sh.staff && sh.planName && cleanPersonNameKey(sh.planName) === stNameKey);
      }
      if (matchSlot) {
        matchSlot.staff = st;
        usedStaff.add(idx);
      }
    }

    // 3. จับคู่บุคลากรที่เหลือตามกลุ่มงาน + ชื่อสายงานตำแหน่งเดียวกัน
    for (let idx = 0; idx < unitStaff.length; idx++) {
      if (usedStaff.has(idx)) continue;
      const st = unitStaff[idx];
      const stWg = normalizeData1WorkGroup(st.work_group);
      const stBasePos = cleanBasePos(st.current_position);
      if (stBasePos) {
        const matchSlot = slotHolders.find((sh) =>
          sh.slotNo >= 2 && !sh.staff &&
          (!stWg || stWg === 'ผอ.รพ.สต.' || sh.defaultGroup === stWg) &&
          cleanBasePos(sh.planPos) === stBasePos
        );
        if (matchSlot) {
          matchSlot.staff = st;
          usedStaff.add(idx);
        }
      }
    }

    // 4. จับคู่ตามกลุ่มงานเดียวกัน
    for (let idx = 0; idx < unitStaff.length; idx++) {
      if (usedStaff.has(idx)) continue;
      const st = unitStaff[idx];
      const stWg = normalizeData1WorkGroup(st.work_group);
      if (stWg && stWg !== 'ผอ.รพ.สต.') {
        const matchSlot = slotHolders.find((sh) => sh.slotNo >= 2 && !sh.staff && sh.defaultGroup === stWg);
        if (matchSlot) {
          matchSlot.staff = st;
          usedStaff.add(idx);
        }
      }
    }

    // 5. บุคลากรที่เหลือของ รพ.สต. นี้ จัดลงช่องว่าง 2..maxSlots ถัดไปเพื่อไม่ให้ตกหล่น
    const overflowStaff = [];
    for (let idx = 0; idx < unitStaff.length; idx++) {
      if (usedStaff.has(idx)) continue;
      const openSlot = slotHolders.find((sh) => sh.slotNo >= 2 && !sh.staff);
      if (openSlot) {
        openSlot.staff = unitStaff[idx];
        usedStaff.add(idx);
      } else {
        overflowStaff.push(unitStaff[idx]);
      }
    }

    // สร้างแถวมาตรฐาน dataแบบ1 สำหรับช่อง 1..maxSlots
    // กรณีว่าง: ชื่อ-สกุล = "อัตราว่าง" แต่ตำแหน่งปัจจุบันและระดับปัจจุบันใช้ตำแหน่งที่อยู่ในกรอบ (แผนฯ 2570)
    const makeRow = (sh, stOverride) => {
      const st = stOverride || sh.staff;
      const isVacant = !st || !String(st.fullname || '').trim() || String(st.fullname || '').trim() === 'ว่าง';
      const workGroup = isVacant
        ? sh.defaultGroup
        : (normalizeData1WorkGroup(st.work_group) || sh.defaultGroup);
      const vacantPositionName = sh.planPos || (sh.slotNo === 1 ? 'ผู้อำนวยการโรงพยาบาลส่งเสริมสุขภาพตำบล' : 'ไม่ระบุตำแหน่งในกรอบ');
      const vacantLevelName = sh.planLevel || '-';
      return {
        seq: globalIndex++,
        sml_seq: seq,
        hname: hosp.hname,
        short_name: hosp.short_name || hosp.hname,
        tam: String(hosp.tam || '').replace(/^ต\./, ''),
        amp: String(hosp.amp || '').replace(/^อ\./, ''),
        sml: size,
        zone: hosp.zone || '',
        slot_no: sh.slotNo,
        is_vacant: isVacant,
        plan_pos_hint: sh.planPos || '',
        plan_level_hint: sh.planLevel || '',
        // คอลัมน์มาตรฐานชีต dataแบบ1 (44 คอลัมน์)
        cid: isVacant ? '' : (st.cid || ''),
        bank_account: isVacant ? '' : (st.bank_account || ''),
        fullname: isVacant ? 'อัตราว่าง' : st.fullname,
        birth_date: isVacant ? '' : (st.birth_date || ''),
        age_text: isVacant ? '' : calcThaiAgeYearMonth(st.birth_date),
        transfer_date: isVacant ? '' : (st.transfer_date || ''),
        current_position: isVacant ? vacantPositionName : (st.current_position || vacantPositionName),
        current_level: isVacant ? vacantLevelName : (st.current_level || vacantLevelName),
        work_group: workGroup,
        position_no: isVacant ? (sh.planPosNo || '-') : (st.position_no || sh.planPosNo || '-'),
        edu_degree: isVacant ? '' : (st.edu_degree || ''),
        edu_major: isVacant ? '' : (st.edu_major || ''),
        salary: isVacant ? 0 : Number(st.salary || 0),
        allowance: isVacant ? 0 : Number(st.allowance || 0),
        position_allowance: isVacant ? 0 : Number(st.position_allowance || 0),
        pts_allowance: isVacant ? 0 : Number(st.pts_allowance || 0),
        psr_allowance: isVacant ? 0 : Number(st.psr_allowance || 0),
        house_rent: isVacant ? 0 : Number(st.house_rent || 0),
        child_tuition: isVacant ? 0 : Number(st.child_tuition || 0),
        gpf_member: isVacant ? '' : (st.gpf_member || 'ไม่เป็น'),
        gpf_amount: isVacant ? 0 : Number(st.gpf_amount || 0),
        ch11_allowance: isVacant ? 0 : Number(st.ch11_allowance || 0),
        coop_member: isVacant ? '' : (st.coop_member || ''),
        first_appoint_date: isVacant ? '' : (st.first_appoint_date || ''),
        first_appoint_pos: isVacant ? '' : (st.first_appoint_pos || ''),
        first_appoint_level: isVacant ? '' : (st.first_appoint_level || ''),
        latest_change_date: isVacant ? '' : (st.latest_change_date || ''),
        latest_change_pos: isVacant ? '' : (st.latest_change_pos || ''),
        latest_change_level: isVacant ? '' : (st.latest_change_level || ''),
        phone: isVacant ? '' : (st.phone || ''),
        email: isVacant ? '' : (st.email || ''),
        child1_school_type: isVacant ? '' : (st.child1_school_type || ''),
        child1_grade: isVacant ? '' : (st.child1_grade || ''),
        child1_tuition: isVacant ? 0 : Number(st.child1_tuition || 0),
        child2_school_type: isVacant ? '' : (st.child2_school_type || ''),
        child2_grade: isVacant ? '' : (st.child2_grade || ''),
        child2_tuition: isVacant ? 0 : Number(st.child2_tuition || 0),
        child3_school_type: isVacant ? '' : (st.child3_school_type || ''),
        child3_grade: isVacant ? '' : (st.child3_grade || ''),
        child3_tuition: isVacant ? 0 : Number(st.child3_tuition || 0)
      };
    };

    for (const sh of slotHolders) {
      resultRows.push(makeRow(sh, null));
    }
    // กรณี รพ.สต. มีบุคลากรจริงเกินกรอบ maxSlots ให้แสดงต่อท้ายเพื่อไม่ให้ตกหล่น
    let extraSlotNo = maxSlots + 1;
    for (const ov of overflowStaff) {
      resultRows.push(makeRow({
        slotNo: extraSlotNo++,
        defaultGroup: normalizeData1WorkGroup(ov.work_group) || 'กลุ่มเวชปฏิบัติครอบครัว',
        planPos: '',
        planLevel: '',
        planPosNo: ''
      }, ov));
    }
  }

  return resultRows;
}

function getFilteredData1ReportRows() {
  const zoneFilter = document.getElementById('prFilterZone') ? document.getElementById('prFilterZone').value : '';
  const ampFilter = document.getElementById('prFilterAmphoe') ? document.getElementById('prFilterAmphoe').value : '';
  const sizeFilter = document.getElementById('prFilterSize') ? document.getElementById('prFilterSize').value : '';
  const groupFilter = document.getElementById('prFilterGroup') ? document.getElementById('prFilterGroup').value : '';

  const hospMaster = (typeof DATA70_HOSPITALS !== 'undefined' ? [...DATA70_HOSPITALS] : [])
    .sort((a, b) => Number(a.sml_seq) - Number(b.sml_seq));

  const filteredHospitals = hospMaster.filter((h) => {
    const hAmp = String(h.amp || '').replace(/^อ\./, '').trim();
    if (zoneFilter && h.zone !== zoneFilter) return false;
    if (ampFilter && hAmp !== ampFilter) return false;
    if (sizeFilter && String(h.sml_size || '').toUpperCase() !== sizeFilter) return false;
    return true;
  });
  const allowedSeqs = new Set(filteredHospitals.map((h) => Number(h.sml_seq)));

  const allRows = buildData1ReportRows();
  const rows = allRows.filter((r) => {
    if (!allowedSeqs.has(r.sml_seq)) return false;
    if (groupFilter && r.work_group !== groupFilter) return false;
    return true;
  });

  return { filteredHospitals, rows };
}

function renderReportData1(filteredHospitals, rows) {
  const el = document.getElementById('prSpecialReportContainer');
  if (!el) return;

  if (!prState.data1Loaded) {
    el.innerHTML = `<div style="padding:26px; text-align:center; color:#475569; font-size:13.5px;">⏳ กำลังโหลดข้อมูลจริงจากฐานข้อมูล <code>personnel_data70</code> และ <code>tbmain</code> เพื่อประมวลผลรายงาน <b>dataแบบ1</b>...</div>`;
    return;
  }

  const stFilter = prState.data1StatusFilter || '';
  const hospFilter = prState.data1HospFilter || '';
  const q = String(prState.data1Search || '').trim().toLowerCase();

  const viewRows = rows.filter((r) => {
    if (stFilter === 'filled' && r.is_vacant) return false;
    if (stFilter === 'vacant' && !r.is_vacant) return false;
    if (hospFilter && String(r.sml_seq) !== hospFilter) return false;
    if (q) {
      const hay = `${r.sml_seq} ${r.hname} ${r.zone} ${r.fullname} ${r.current_position} ${r.plan_pos_hint} ${r.work_group} ${r.cid} ${r.position_no} ${r.phone}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const hospOpts = '<option value="">-- ทุก รพ.สต. (' + filteredHospitals.length + ' แห่ง) --</option>' +
    filteredHospitals.map((h) => `<option value="${h.sml_seq}" ${String(h.sml_seq) === hospFilter ? 'selected' : ''}>${h.sml_seq}. ${escapeHtml(h.hname)} (${h.sml_size})</option>`).join('');

  const fmtNum = (n) => Number(n || 0).toLocaleString('th-TH');
  const maxDisplay = 500;
  const shown = viewRows.slice(0, maxDisplay);

  const tbody = shown.map((r) => {
    const isDir = r.slot_no === 1;
    const rowBg = r.is_vacant ? '#fef2f2' : (isDir ? '#eff6ff' : '#ffffff');
    const nameCell = r.is_vacant
      ? `<span style="color:#dc2626; font-weight:bold;">อัตราว่าง</span>`
      : `<span style="color:#0f172a; font-weight:bold;">${escapeHtml(r.fullname)}</span>`;
    const posCell = r.is_vacant
      ? `<span style="color:#991b1b; font-weight:bold;">${escapeHtml(r.current_position)}</span>`
      : `${escapeHtml(r.current_position)}`;
    return `
      <tr style="background:${rowBg};">
        <td style="padding:5px 6px; border:1px solid #e2e8f0; text-align:center;">${r.seq}</td>
        <td style="padding:5px 6px; border:1px solid #e2e8f0; text-align:center; font-weight:bold;">${r.sml_seq}</td>
        <td style="padding:5px 6px; border:1px solid #e2e8f0; text-align:center; font-weight:bold; color:#1e3a8a;">${r.slot_no}</td>
        <td style="padding:5px 8px; border:1px solid #e2e8f0; min-width:210px;">${escapeHtml(r.hname)}</td>
        <td style="padding:5px 6px; border:1px solid #e2e8f0; text-align:center; font-weight:bold;">${r.sml}</td>
        <td style="padding:5px 6px; border:1px solid #e2e8f0; text-align:center;">${escapeHtml(r.zone)}</td>
        <td style="padding:5px 6px; border:1px solid #e2e8f0; min-width:130px;">${escapeHtml(r.work_group)}</td>
        <td style="padding:5px 8px; border:1px solid #e2e8f0; min-width:165px;">${nameCell}</td>
        <td style="padding:5px 8px; border:1px solid #e2e8f0; min-width:155px;">${posCell}</td>
        <td style="padding:5px 6px; border:1px solid #e2e8f0; text-align:center;">${escapeHtml(r.current_level)}</td>
        <td style="padding:5px 6px; border:1px solid #e2e8f0; font-family:Consolas, monospace; font-size:11.5px;">${escapeHtml(r.position_no)}</td>
        <td style="padding:5px 6px; border:1px solid #e2e8f0; font-family:Consolas, monospace; font-size:11.5px;">${escapeHtml(r.cid || '-')}</td>
        <td style="padding:5px 6px; border:1px solid #e2e8f0; text-align:center;">${escapeHtml(r.age_text || '-')}</td>
        <td style="padding:5px 6px; border:1px solid #e2e8f0; text-align:right;">${fmtNum(r.salary)}</td>
        <td style="padding:5px 6px; border:1px solid #e2e8f0; text-align:right;">${fmtNum(r.pts_allowance)}</td>
        <td style="padding:5px 6px; border:1px solid #e2e8f0; text-align:right;">${fmtNum(r.ch11_allowance)}</td>
        <td style="padding:5px 6px; border:1px solid #e2e8f0; text-align:center;">${escapeHtml(r.gpf_member || '-')}</td>
        <td style="padding:5px 6px; border:1px solid #e2e8f0; font-family:Consolas, monospace; font-size:11.5px;">${escapeHtml(r.phone || '-')}</td>
      </tr>
    `;
  }).join('');

  el.innerHTML = `
    <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:6px; padding:8px 10px; margin-bottom:8px; display:flex; flex-wrap:wrap; gap:8px; align-items:center; justify-content:space-between;">
      <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
        <select onchange="prState.data1HospFilter=this.value; renderReportData1(getFilteredData1ReportRows().filteredHospitals, getFilteredData1ReportRows().rows);" style="padding:5px 8px; font-size:12px; border:1px solid #94a3b8; border-radius:4px; max-width:290px;">
          ${hospOpts}
        </select>
        <select onchange="prState.data1StatusFilter=this.value; renderReportData1(getFilteredData1ReportRows().filteredHospitals, getFilteredData1ReportRows().rows);" style="padding:5px 8px; font-size:12px; border:1px solid #94a3b8; border-radius:4px;">
          <option value="" ${stFilter === '' ? 'selected' : ''}>แสดงทั้งหมด (${rows.length.toLocaleString('th-TH')} แถว)</option>
          <option value="filled" ${stFilter === 'filled' ? 'selected' : ''}>เฉพาะมีบุคลากร (${rows.filter((x) => !x.is_vacant).length.toLocaleString('th-TH')})</option>
          <option value="vacant" ${stFilter === 'vacant' ? 'selected' : ''}>เฉพาะอัตราว่าง (${rows.filter((x) => x.is_vacant).length.toLocaleString('th-TH')})</option>
        </select>
        <input type="text" value="${escapeHtmlAttr(prState.data1Search)}" oninput="prState.data1Search=this.value; renderReportData1(getFilteredData1ReportRows().filteredHospitals, getFilteredData1ReportRows().rows);" placeholder="🔍 ค้นหาชื่อ/รพ.สต./ตำแหน่ง/เลข 13 หลัก..." style="padding:5px 8px; font-size:12px; border:1px solid #94a3b8; border-radius:4px; width:240px;">
      </div>
      <div style="font-size:12px; color:#475569;">
        แสดง <b>${shown.length.toLocaleString('th-TH')}</b> จาก <b>${viewRows.length.toLocaleString('th-TH')}</b> แถว ${viewRows.length > maxDisplay ? '<span style="color:#b45309;">(กรอง รพ.สต. หรือกดส่งออก Excel เพื่อดูครบทุกแถวและครบ 44 คอลัมน์)</span>' : ''}
      </div>
    </div>
    <div style="max-height:460px; overflow:auto; border:1px solid #cbd5e1; border-radius:6px;">
      <table style="width:100%; border-collapse:collapse; font-size:12px;">
        <thead style="position:sticky; top:0; z-index:2;">
          <tr style="background:#9d174d; color:#fff;">
            <th style="padding:7px 5px; border:1px solid #be185d;">ลำดับ</th>
            <th style="padding:7px 5px; border:1px solid #be185d;">ลำดับsml</th>
            <th style="padding:7px 5px; border:1px solid #be185d;">กรอบที่</th>
            <th style="padding:7px 6px; border:1px solid #be185d;">ชื่อรพ.สต.</th>
            <th style="padding:7px 5px; border:1px solid #be185d;">SML</th>
            <th style="padding:7px 5px; border:1px solid #be185d;">โซน</th>
            <th style="padding:7px 6px; border:1px solid #be185d;">กลุ่มงาน</th>
            <th style="padding:7px 6px; border:1px solid #be185d;">ชื่อ-สกุล</th>
            <th style="padding:7px 6px; border:1px solid #be185d;">ตำแหน่งปัจจุบัน</th>
            <th style="padding:7px 5px; border:1px solid #be185d;">ระดับ</th>
            <th style="padding:7px 6px; border:1px solid #be185d;">เลขตำแหน่ง</th>
            <th style="padding:7px 6px; border:1px solid #be185d;">13หลัก</th>
            <th style="padding:7px 5px; border:1px solid #be185d;">อายุ</th>
            <th style="padding:7px 6px; border:1px solid #be185d;">เงินเดือน</th>
            <th style="padding:7px 5px; border:1px solid #be185d;">พ.ต.ส.</th>
            <th style="padding:7px 5px; border:1px solid #be185d;">ฉ.11</th>
            <th style="padding:7px 5px; border:1px solid #be185d;">กบข.</th>
            <th style="padding:7px 6px; border:1px solid #be185d;">โทรศัพท์</th>
          </tr>
        </thead>
        <tbody>${tbody || '<tr><td colspan="18" style="padding:18px; text-align:center; color:#64748b;">ไม่พบข้อมูลตามตัวกรอง</td></tr>'}</tbody>
      </table>
    </div>
  `;
}

function renderReportSummarySml(filteredHospitals, rows) {
  const el = document.getElementById('prSpecialReportContainer');
  if (!el) return;

  const sizes = ['S', 'M', 'L'];
  let sumH = 0, sumSlot = 0, sumFil = 0, sumVac = 0, sumSub = 0;

  const trs = sizes.map((sz) => {
    const hs = filteredHospitals.filter((h) => String(h.sml_size || '').toUpperCase() === sz);
    const rs = rows.filter((r) => r.sml === sz);
    const tot = rs.length;
    const fil = rs.filter((r) => !r.is_vacant).length;
    const vac = tot - fil;
    const pct = tot > 0 ? ((fil / tot) * 100) : 0;
    const subsidy = hs.length * getHospitalSubsidyBySize(sz);
    sumH += hs.length; sumSlot += tot; sumFil += fil; sumVac += vac; sumSub += subsidy;
    const quotaDesc = sz === 'S' ? '7 อัตรา/แห่ง (ผอ.1 + บริหาร2 + ส่งเสริม2 + เวชฯ2)' : (sz === 'L' ? '14 อัตรา/แห่ง (ผอ.1 + บริหาร3 + ส่งเสริม4 + เวชฯ6)' : '12 อัตรา/แห่ง (ผอ.1 + บริหาร3 + ส่งเสริม3 + เวชฯ5)');
    return `
      <tr>
        <td style="padding:9px 10px; border:1px solid #e2e8f0; font-weight:bold; color:#0f172a;">ขนาด ${sz} <div style="font-size:11px; color:#64748b; font-weight:normal;">${quotaDesc}</div></td>
        <td style="padding:9px 8px; border:1px solid #e2e8f0; text-align:center; font-weight:bold;">${hs.length} แห่ง</td>
        <td style="padding:9px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold; color:#1d4ed8;">${tot.toLocaleString('th-TH')}</td>
        <td style="padding:9px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold; color:#15803d;">${fil.toLocaleString('th-TH')}</td>
        <td style="padding:9px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold; color:#dc2626;">${vac.toLocaleString('th-TH')}</td>
        <td style="padding:9px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold;">${pct.toFixed(2)}%</td>
        <td style="padding:9px 8px; border:1px solid #e2e8f0; text-align:right; color:#0f766e; font-weight:bold;">${subsidy.toLocaleString('th-TH')}</td>
      </tr>
    `;
  }).join('');

  const grandPct = sumSlot > 0 ? ((sumFil / sumSlot) * 100) : 0;
  el.innerHTML = `
    <div style="font-size:13px; color:#475569; margin-bottom:8px;">
      📐 สรุปกรอบอัตรากำลัง บุคลากรจริง (<code>personnel_data70</code>) และอัตราว่าง แยกตามขนาด <b>S / M / L</b> พร้อมงบเงินอุดหนุนรายปี
    </div>
    <div style="overflow-x:auto; border:1px solid #cbd5e1; border-radius:6px;">
      <table style="width:100%; border-collapse:collapse; font-size:13px;">
        <thead>
          <tr style="background:#1e3a8a; color:#fff;">
            <th style="padding:9px 10px; border:1px solid #1e40af; text-align:left;">ขนาด รพ.สต. (SML)</th>
            <th style="padding:9px 8px; border:1px solid #1e40af; text-align:center; width:110px;">จำนวน รพ.สต.</th>
            <th style="padding:9px 8px; border:1px solid #1e40af; text-align:right; width:125px;">กรอบอัตรากำลังรวม</th>
            <th style="padding:9px 8px; border:1px solid #1e40af; text-align:right; width:130px;">มีบุคลากร (data70)</th>
            <th style="padding:9px 8px; border:1px solid #1e40af; text-align:right; width:110px;">อัตราว่าง</th>
            <th style="padding:9px 8px; border:1px solid #1e40af; text-align:right; width:110px;">ร้อยละการครอง</th>
            <th style="padding:9px 8px; border:1px solid #1e40af; text-align:right; width:145px;">เงินอุดหนุนรวม (บาท)</th>
          </tr>
        </thead>
        <tbody>
          ${trs}
          <tr style="background:#eff6ff; font-weight:bold; border-top:2px solid #1e3a8a;">
            <td style="padding:10px; border:1px solid #93c5fd; text-align:right;">รวมทั้งหมดทุกขนาด</td>
            <td style="padding:10px 8px; border:1px solid #93c5fd; text-align:center;">${sumH} แห่ง</td>
            <td style="padding:10px 8px; border:1px solid #93c5fd; text-align:right; color:#1d4ed8;">${sumSlot.toLocaleString('th-TH')}</td>
            <td style="padding:10px 8px; border:1px solid #93c5fd; text-align:right; color:#15803d;">${sumFil.toLocaleString('th-TH')}</td>
            <td style="padding:10px 8px; border:1px solid #93c5fd; text-align:right; color:#dc2626;">${sumVac.toLocaleString('th-TH')}</td>
            <td style="padding:10px 8px; border:1px solid #93c5fd; text-align:right;">${grandPct.toFixed(2)}%</td>
            <td style="padding:10px 8px; border:1px solid #93c5fd; text-align:right; color:#0f766e;">${sumSub.toLocaleString('th-TH')}</td>
          </tr>
        </tbody>
      </table>
    </div>
  `;
}

function renderReportSummaryZone(filteredHospitals, rows) {
  const el = document.getElementById('prSpecialReportContainer');
  if (!el) return;

  const zones = ['โซน1', 'โซน2', 'โซน3', 'โซน4', 'โซน5', 'โซน6'];
  let sumH = 0, sumS = 0, sumM = 0, sumL = 0, sumSlot = 0, sumFil = 0, sumVac = 0, sumSub = 0;

  const trs = zones.map((zn, idx) => {
    const hs = filteredHospitals.filter((h) => h.zone === zn);
    const cS = hs.filter((h) => String(h.sml_size || '').toUpperCase() === 'S').length;
    const cM = hs.filter((h) => String(h.sml_size || '').toUpperCase() === 'M').length;
    const cL = hs.filter((h) => String(h.sml_size || '').toUpperCase() === 'L').length;
    const rs = rows.filter((r) => r.zone === zn);
    const tot = rs.length;
    const fil = rs.filter((r) => !r.is_vacant).length;
    const vac = tot - fil;
    const pct = tot > 0 ? ((fil / tot) * 100) : 0;
    const subsidy = hs.reduce((acc, h) => acc + getHospitalSubsidyBySize(h.sml_size), 0);
    sumH += hs.length; sumS += cS; sumM += cM; sumL += cL; sumSlot += tot; sumFil += fil; sumVac += vac; sumSub += subsidy;
    return `
      <tr style="background:${idx % 2 === 0 ? '#fff' : '#f8fafc'};">
        <td style="padding:8px 10px; border:1px solid #e2e8f0; font-weight:bold; color:#0f172a;">${zn}</td>
        <td style="padding:8px 6px; border:1px solid #e2e8f0; text-align:center; font-weight:bold;">${hs.length}</td>
        <td style="padding:8px 6px; border:1px solid #e2e8f0; text-align:center; color:#475569;">${cS} / ${cM} / ${cL}</td>
        <td style="padding:8px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold; color:#1d4ed8;">${tot.toLocaleString('th-TH')}</td>
        <td style="padding:8px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold; color:#15803d;">${fil.toLocaleString('th-TH')}</td>
        <td style="padding:8px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold; color:#dc2626;">${vac.toLocaleString('th-TH')}</td>
        <td style="padding:8px 8px; border:1px solid #e2e8f0; text-align:right; font-weight:bold;">${pct.toFixed(2)}%</td>
        <td style="padding:8px 8px; border:1px solid #e2e8f0; text-align:right; color:#0f766e;">${subsidy.toLocaleString('th-TH')}</td>
        <td style="padding:8px 6px; border:1px solid #e2e8f0; text-align:center;">
          <button type="button" onclick="document.getElementById('prFilterZone').value='${zn}'; selectPersonnelReport('data1');" style="background:#fdf2f8; color:#9d174d; border:1px solid #f472b6; padding:3px 8px; border-radius:4px; font-size:11.5px; font-weight:bold; cursor:pointer;">📋 ดู dataแบบ1 โซนนี้</button>
        </td>
      </tr>
    `;
  }).join('');

  const grandPct = sumSlot > 0 ? ((sumFil / sumSlot) * 100) : 0;
  el.innerHTML = `
    <div style="font-size:13px; color:#475569; margin-bottom:8px;">
      🗺️ สรุปอัตรากำลัง รพ.สต. แยกตาม <b>โซนบริหาร 1–6</b> (รวม 133 แห่ง) — คลิกปุ่มท้ายแถวเพื่อดูรายชื่อ <code>dataแบบ1</code> เฉพาะโซนนั้นได้ทันที
    </div>
    <div style="overflow-x:auto; border:1px solid #cbd5e1; border-radius:6px;">
      <table style="width:100%; border-collapse:collapse; font-size:13px;">
        <thead>
          <tr style="background:#0f766e; color:#fff;">
            <th style="padding:8px 10px; border:1px solid #0d9488; text-align:left;">โซนบริหาร</th>
            <th style="padding:8px 6px; border:1px solid #0d9488; text-align:center; width:90px;">จำนวน รพ.สต.</th>
            <th style="padding:8px 6px; border:1px solid #0d9488; text-align:center; width:100px;">S / M / L</th>
            <th style="padding:8px 8px; border:1px solid #0d9488; text-align:right; width:110px;">กรอบรวม</th>
            <th style="padding:8px 8px; border:1px solid #0d9488; text-align:right; width:115px;">มีบุคลากร</th>
            <th style="padding:8px 8px; border:1px solid #0d9488; text-align:right; width:105px;">อัตราว่าง</th>
            <th style="padding:8px 8px; border:1px solid #0d9488; text-align:right; width:100px;">ร้อยละครอง</th>
            <th style="padding:8px 8px; border:1px solid #0d9488; text-align:right; width:130px;">เงินอุดหนุน (บาท)</th>
            <th style="padding:8px 6px; border:1px solid #0d9488; text-align:center; width:130px;">เจาะดูรายชื่อ</th>
          </tr>
        </thead>
        <tbody>
          ${trs}
          <tr style="background:#f0fdfa; font-weight:bold; border-top:2px solid #0f766e;">
            <td style="padding:9px 10px; border:1px solid #5eead4; text-align:right;">รวมทั้งหมด 6 โซน</td>
            <td style="padding:9px 6px; border:1px solid #5eead4; text-align:center;">${sumH}</td>
            <td style="padding:9px 6px; border:1px solid #5eead4; text-align:center;">${sumS} / ${sumM} / ${sumL}</td>
            <td style="padding:9px 8px; border:1px solid #5eead4; text-align:right; color:#1d4ed8;">${sumSlot.toLocaleString('th-TH')}</td>
            <td style="padding:9px 8px; border:1px solid #5eead4; text-align:right; color:#15803d;">${sumFil.toLocaleString('th-TH')}</td>
            <td style="padding:9px 8px; border:1px solid #5eead4; text-align:right; color:#dc2626;">${sumVac.toLocaleString('th-TH')}</td>
            <td style="padding:9px 8px; border:1px solid #5eead4; text-align:right;">${grandPct.toFixed(2)}%</td>
            <td style="padding:9px 8px; border:1px solid #5eead4; text-align:right; color:#0f766e;">${sumSub.toLocaleString('th-TH')}</td>
            <td style="padding:9px 6px; border:1px solid #5eead4; text-align:center;">100%</td>
          </tr>
        </tbody>
      </table>
    </div>
  `;
}

function renderReportVacantOnly(filteredHospitals, rows) {
  const el = document.getElementById('prSpecialReportContainer');
  if (!el) return;

  const q = String(prState.vacantSearch || '').trim().toLowerCase();
  const vacantRows = rows.filter((r) => {
    if (!r.is_vacant) return false;
    if (q) {
      const hay = `${r.sml_seq} ${r.hname} ${r.zone} ${r.amp} ${r.work_group} ${r.plan_pos_hint} ${r.position_no}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const maxShow = 500;
  const shown = vacantRows.slice(0, maxShow);
  const tbody = shown.map((r, i) => `
    <tr style="background:${i % 2 === 0 ? '#ffffff' : '#fef2f2'};">
      <td style="padding:6px; border:1px solid #e2e8f0; text-align:center;">${i + 1}</td>
      <td style="padding:6px; border:1px solid #e2e8f0; text-align:center; font-weight:bold;">${r.sml_seq}</td>
      <td style="padding:6px 8px; border:1px solid #e2e8f0; font-weight:bold;">${escapeHtml(r.hname)}</td>
      <td style="padding:6px; border:1px solid #e2e8f0; text-align:center;">${r.sml}</td>
      <td style="padding:6px; border:1px solid #e2e8f0; text-align:center;">${escapeHtml(r.zone)}</td>
      <td style="padding:6px; border:1px solid #e2e8f0; text-align:center; font-weight:bold;">กรอบที่ ${r.slot_no}</td>
      <td style="padding:6px 8px; border:1px solid #e2e8f0;">${escapeHtml(r.work_group)}</td>
      <td style="padding:6px 8px; border:1px solid #e2e8f0; color:#dc2626; font-weight:bold;">อัตราว่าง</td>
      <td style="padding:6px 8px; border:1px solid #e2e8f0;">${escapeHtml(r.plan_pos_hint || 'อัตราว่าง')}${r.plan_level_hint ? ` (${escapeHtml(r.plan_level_hint)})` : ''}</td>
      <td style="padding:6px 8px; border:1px solid #e2e8f0; font-family:Consolas, monospace; font-size:11.5px;">${escapeHtml(r.position_no)}</td>
    </tr>
  `).join('');

  el.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
      <div style="font-size:12.5px; color:#991b1b;">
        ⭕ พบตำแหน่ง <b>อัตราว่าง</b> ทั้งหมด <b>${vacantRows.length.toLocaleString('th-TH')} อัตรา</b> จาก ${filteredHospitals.length} รพ.สต. ${vacantRows.length > maxShow ? `(แสดง ${maxShow} แถวแรก — กดส่งออก Excel เพื่อดูครบทั้งหมด)` : ''}
      </div>
      <input type="text" value="${escapeHtmlAttr(prState.vacantSearch)}" oninput="prState.vacantSearch=this.value; renderReportVacantOnly(getFilteredData1ReportRows().filteredHospitals, getFilteredData1ReportRows().rows);" placeholder="🔍 ค้นหา รพ.สต. / ตำแหน่ง / เลขตำแหน่งว่าง..." style="padding:5px 10px; font-size:12.5px; border:1px solid #fca5a5; border-radius:5px; width:280px;">
    </div>
    <div style="max-height:450px; overflow:auto; border:1px solid #fecaca; border-radius:6px;">
      <table style="width:100%; border-collapse:collapse; font-size:12px;">
        <thead style="position:sticky; top:0; z-index:2;">
          <tr style="background:#b91c1c; color:#fff;">
            <th style="padding:7px 6px; border:1px solid #dc2626; width:45px;">ที่</th>
            <th style="padding:7px 6px; border:1px solid #dc2626; width:65px;">ลำดับsml</th>
            <th style="padding:7px 8px; border:1px solid #dc2626; text-align:left;">ชื่อ รพ.สต.</th>
            <th style="padding:7px 6px; border:1px solid #dc2626; width:50px;">SML</th>
            <th style="padding:7px 6px; border:1px solid #dc2626; width:65px;">โซน</th>
            <th style="padding:7px 6px; border:1px solid #dc2626; width:70px;">ลำดับกรอบ</th>
            <th style="padding:7px 8px; border:1px solid #dc2626; text-align:left;">กลุ่มงาน</th>
            <th style="padding:7px 8px; border:1px solid #dc2626; text-align:left; width:85px;">สถานะ</th>
            <th style="padding:7px 8px; border:1px solid #dc2626; text-align:left;">ตำแหน่งตามกรอบแผนฯ 2570</th>
            <th style="padding:7px 8px; border:1px solid #dc2626; text-align:left; width:150px;">เลขที่ตำแหน่ง</th>
          </tr>
        </thead>
        <tbody>${tbody || '<tr><td colspan="10" style="padding:18px; text-align:center; color:#64748b;">ไม่พบตำแหน่งอัตราว่างตามตัวกรอง</td></tr>'}</tbody>
      </table>
    </div>
  `;
}

async function exportActivePersonnelReportExcel() {
  const rType = prState.reportType || 'data1';
  const btn = document.getElementById('btnPrExportExcel');
  const origText = btn ? btn.textContent : '';
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ กำลังดึงข้อมูลล่าสุดจาก data70...';
  }
  try {
    // ดึงข้อมูลล่าสุดจากฐานข้อมูล personnel_data70 เสมอทุกครั้งก่อนส่งออก Excel เพื่อป้องกันข้อมูลเก่าค้าง
    await refreshPersonnelReportLiveData(false);
    if (rType === 'summary_position') {
      exportPersonnelReportExcel();
    } else if (rType === 'vacant_only') {
      exportVacantOnlyExcel();
    } else {
      exportData1Excel(rType);
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      if (origText) btn.textContent = origText;
    }
  }
}

function exportData1Excel(rType) {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์ส่งออกรายงาน');
    return;
  }
  if (typeof XLSX === 'undefined') {
    alert('ไม่สามารถโหลดไลบรารี SheetJS (XLSX) ได้ กรุณารีเฟรชหน้าเว็บ');
    return;
  }

  const { filteredHospitals, rows } = getFilteredData1ReportRows();
  const wb = XLSX.utils.book_new();

  // Sheet: dataแบบ1 (44 คอลัมน์เป๊ะตามไฟล์ต้นฉบับที่ผู้ใช้ส่งมา!)
  const headers = [
    'ลำดับ', 'ลำดับsml', 'ชื่อรพ.สต.', 'SML', '13หลัก', 'เลขบัญชี', 'ชื่อ-สกุล',
    'วันเดือนปีเกิด', 'อายุ(ปี/เดือน)', 'วันที่ย้ายมาสังกัดหรือบรรจุที่ อบจ.ศรีสะเกษ',
    'ตำแหน่งปัจจุบัน', 'ระดับปัจจุบัน', 'กลุ่มงาน', 'เลขตำแหน่งปัจจุบัน',
    'วุฒิการศึกษาปัจจุบัน', 'ชื่อวุฒิการศึกษาปัจจุบัน',
    'เงินเดือนปัจจุบัน', 'ค่าตอบแทน(ถ้าไม่มีให้เติม 0)', 'เงินประจำตำแหน่ง(ถ้าไม่มีให้เติม 0)',
    'พตส.(ถ้าไม่มีให้เติม 0)', 'พสร.(ถ้าไม่มีให้เติม 0)', 'ค่าเช่าบ้าน(ถ้าไม่มีให้เติม 0)',
    'ค่าเล่าเรียนบุตร(ถ้าไม่มีให้เติม 0)', 'เป็นสมาชิก กบข.หรือไม่', 'กบข(ถ้าไม่มีให้เติม 0)',
    'ฉ.11', 'เป็นสมาชิกสหกรณ์ออมทรัพย์',
    'วันเดือนปีที่บรรจุรับราชการครั้งแรก', 'ตำแหน่งที่บรรจุรับราชการครั้งแรก', 'ระดับที่บรรจุรับราชการครั้งแรก',
    'วันเดือนปีที่เปลี่ยนตำแหน่งและระดับครั้งล่าสุด(หากยังไม่เคยปรับให้ว่างไว้)',
    'ตำแหน่งที่เปลี่ยนครั้งครั้งล่าสุด', 'ระดับที่เปลี่ยนครั้งล่าสุด',
    'หมายเลขโทรศัพท์', 'อีเมล',
    'ประเภทสถานศึกษา 1 (AQ)', 'ระดับชั้น 1 (AR)', 'จำนวนเงิน 1 (AS)',
    'ประเภทสถานศึกษา 2 (AT)', 'ระดับชั้น 2 (AU)', 'จำนวนเงิน 2 (AV)',
    'ประเภทสถานศึกษา 3 (AW)', 'ระดับชั้น 3 (AX)', 'จำนวนเงิน 3 (AY)'
  ];

  const aoa = [headers];
  rows.forEach((r) => {
    aoa.push([
      r.seq, r.sml_seq, r.hname, r.sml,
      r.is_vacant ? '' : String(r.cid || ''),
      r.is_vacant ? '' : String(r.bank_account || ''),
      r.fullname, // 'อัตราว่าง' เมื่อว่าง
      r.birth_date, r.age_text, r.transfer_date,
      r.current_position, // 'อัตราว่าง' เมื่อว่าง
      r.current_level, r.work_group, formatPositionNoForExcel(r.position_no),
      r.edu_degree, r.edu_major,
      r.salary, r.allowance, r.position_allowance,
      r.pts_allowance, r.psr_allowance, r.house_rent,
      r.child_tuition, r.gpf_member, r.gpf_amount,
      r.ch11_allowance, r.coop_member,
      r.first_appoint_date, r.first_appoint_pos, r.first_appoint_level,
      r.latest_change_date, r.latest_change_pos, r.latest_change_level,
      String(r.phone || ''), r.email,
      r.child1_school_type, r.child1_grade, r.child1_tuition,
      r.child2_school_type, r.child2_grade, r.child2_tuition,
      r.child3_school_type, r.child3_grade, r.child3_tuition
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  // บังคับคอลัมน์รหัส/วันที่/เบอร์โทรเป็น Text (@) เพื่อไม่ให้ Excel แปลงเป็น E+12
  const textCols = [4, 5, 7, 9, 13, 27, 30, 33];
  for (let r = 1; r < aoa.length; r++) {
    for (const c of textCols) {
      const ref = XLSX.utils.encode_cell({ r, c });
      if (ws[ref] && ws[ref].v !== '') {
        ws[ref].t = 's';
        ws[ref].z = '@';
      }
    }
  }
  ws['!cols'] = [
    { wch: 7 }, { wch: 9 }, { wch: 44 }, { wch: 6 }, { wch: 16 }, { wch: 14 }, { wch: 26 },
    { wch: 13 }, { wch: 14 }, { wch: 14 }, { wch: 24 }, { wch: 14 }, { wch: 26 }, { wch: 22 },
    { wch: 18 }, { wch: 24 }, { wch: 12 }, { wch: 11 }, { wch: 12 }, { wch: 10 }, { wch: 10 },
    { wch: 11 }, { wch: 12 }, { wch: 11 }, { wch: 10 }, { wch: 10 }, { wch: 22 },
    { wch: 14 }, { wch: 24 }, { wch: 14 }, { wch: 14 }, { wch: 24 }, { wch: 14 },
    { wch: 15 }, { wch: 24 },
    { wch: 18 }, { wch: 14 }, { wch: 11 }, { wch: 18 }, { wch: 14 }, { wch: 11 }, { wch: 18 }, { wch: 14 }, { wch: 11 }
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'dataแบบ1');

  // แนบชีตสรุปตามขนาด S/M/L และโซนบริหาร 1–6 ไปด้วย
  const sizes = ['S', 'M', 'L'];
  const aoaSml = [
    ['ขนาด รพ.สต.', 'จำนวน รพ.สต.', 'กรอบรวม', 'มีบุคลากร (data70)', 'อัตราว่าง', 'ร้อยละการครอง (%)', 'เงินอุดหนุนรวม (บาท)']
  ];
  sizes.forEach((sz) => {
    const hs = filteredHospitals.filter((h) => String(h.sml_size || '').toUpperCase() === sz);
    const rs = rows.filter((r) => r.sml === sz);
    const fil = rs.filter((r) => !r.is_vacant).length;
    aoaSml.push([`ขนาด ${sz}`, hs.length, rs.length, fil, rs.length - fil, rs.length > 0 ? Number(((fil / rs.length) * 100).toFixed(2)) : 0, hs.length * getHospitalSubsidyBySize(sz)]);
  });
  const wsSml = XLSX.utils.aoa_to_sheet(aoaSml);
  XLSX.utils.book_append_sheet(wb, wsSml, 'สรุปขนาด_SML');

  const zones = ['โซน1', 'โซน2', 'โซน3', 'โซน4', 'โซน5', 'โซน6'];
  const aoaZone = [
    ['โซนบริหาร', 'จำนวน รพ.สต.', 'กรอบรวม', 'มีบุคลากร (data70)', 'อัตราว่าง', 'ร้อยละการครอง (%)', 'เงินอุดหนุนรวม (บาท)']
  ];
  zones.forEach((zn) => {
    const hs = filteredHospitals.filter((h) => h.zone === zn);
    const rs = rows.filter((r) => r.zone === zn);
    const fil = rs.filter((r) => !r.is_vacant).length;
    const sub = hs.reduce((acc, h) => acc + getHospitalSubsidyBySize(h.sml_size), 0);
    aoaZone.push([zn, hs.length, rs.length, fil, rs.length - fil, rs.length > 0 ? Number(((fil / rs.length) * 100).toFixed(2)) : 0, sub]);
  });
  const wsZone = XLSX.utils.aoa_to_sheet(aoaZone);
  XLSX.utils.book_append_sheet(wb, wsZone, 'สรุปโซนบริหาร_1-6');

  const todayIso = new Date(Date.now() + (7 * 60 * 60 * 1000)).toISOString().slice(0, 10);
  const prefix = rType === 'summary_sml' ? 'รายงานสรุปขนาดSML' : (rType === 'summary_zone' ? 'รายงานสรุปโซน1-6' : 'dataแบบ1_เรียงSML_133รพสต');
  XLSX.writeFile(wb, `${prefix}_${todayIso}.xlsx`);
}

function exportVacantOnlyExcel() {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์ส่งออกรายงาน');
    return;
  }
  if (typeof XLSX === 'undefined') {
    alert('ไม่สามารถโหลดไลบรารี SheetJS (XLSX) ได้ กรุณารีเฟรชหน้าเว็บ');
    return;
  }
  const { rows } = getFilteredData1ReportRows();
  const vacRows = rows.filter((r) => r.is_vacant);
  const aoa = [
    ['ที่', 'ลำดับsml', 'ชื่อรพ.สต.', 'SML', 'โซนบริหาร', 'ลำดับกรอบ', 'กลุ่มงาน', 'ชื่อ-สกุล', 'ตำแหน่งในกรอบ (ว่าง)', 'ระดับกรอบ', 'เลขที่ตำแหน่ง']
  ];
  vacRows.forEach((r, idx) => {
    aoa.push([
      idx + 1, r.sml_seq, r.hname, r.sml, r.zone, r.slot_no, r.work_group,
      'อัตราว่าง', r.current_position || r.plan_pos_hint || '', r.current_level || r.plan_level_hint || '', formatPositionNoForExcel(r.position_no)
    ]);
  });
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [{ wch: 7 }, { wch: 9 }, { wch: 44 }, { wch: 6 }, { wch: 9 }, { wch: 10 }, { wch: 26 }, { wch: 12 }, { wch: 32 }, { wch: 12 }, { wch: 22 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'เฉพาะอัตราว่าง_133แห่ง');
  const todayIso = new Date(Date.now() + (7 * 60 * 60 * 1000)).toISOString().slice(0, 10);
  XLSX.writeFile(wb, `รายงานเฉพาะอัตราว่าง_133รพสต_${todayIso}.xlsx`);
}

function printActivePersonnelReport() {
  const rType = prState.reportType || 'data1';
  if (rType === 'summary_position') {
    printPersonnelReport();
    return;
  }
  const specialEl = document.getElementById('prSpecialReportContainer');
  const titleEl = document.getElementById('prModalMainTitle');
  const w = window.open('', '_blank', 'width=1100,height=760');
  if (!w) {
    alert('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาต Pop-up แล้วลองอีกครั้ง');
    return;
  }
  w.document.write(`<!DOCTYPE html>
    <html lang="th"><head><meta charset="utf-8"><title>${escapeHtml(titleEl ? titleEl.textContent : 'รายงานบุคลากร')}</title>
    <style>
      body { font-family: 'TH Sarabun New', Tahoma, sans-serif; padding: 16px; color: #0f172a; }
      h2 { text-align: center; margin: 0 0 10px 0; font-size: 18px; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; }
      th, td { border: 1px solid #334155; padding: 4px 6px; }
      input, select, button { display: none !important; }
      @media print { .no-print { display: none; } }
    </style></head><body>
    <div class="no-print" style="text-align:right; margin-bottom:8px;">
      <button style="display:inline-block !important; padding:6px 14px; background:#0f766e; color:#fff; border:none; border-radius:4px; cursor:pointer; font-weight:bold;" onclick="window.print()">🖨️ สั่งพิมพ์ / บันทึก PDF</button>
    </div>
    <h2>${escapeHtml(titleEl ? titleEl.textContent : 'รายงานบุคลากร รพ.สต. อบจ.ศรีสะเกษ')}</h2>
    ${specialEl ? specialEl.innerHTML : ''}
    </body></html>`);
  w.document.close();
}

// ============================================================================
// ระบบจัดการบุคลากร (person + tbmain) — ทำงานเหมือนแท็บ "บุคลากร" ใน SalaryWebImporter.exe
// ============================================================================
let pmState = {
  rows: [],
  selectedIdx: -1,
  parsedImportRows: []
};

function openPersonManagerModal() {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  const modal = document.getElementById('personManagerModal');
  if (!modal) return;
  modal.style.display = 'flex';
  cancelPersonManagerImport();
  prepareNewPersonManagerForm(false);
  const modeEl = document.getElementById('pmFormModeLabel');
  if (modeEl) {
    modeEl.textContent = 'สถานะ: พร้อมเพิ่มหรือแก้ไขข้อมูล';
    modeEl.style.color = '#2563eb';
  }
  searchPersonManagerList();
}

function closePersonManagerModal() {
  const modal = document.getElementById('personManagerModal');
  if (modal) modal.style.display = 'none';
}

function prepareNewPersonManagerForm(focusCid = true) {
  pmState.selectedIdx = -1;
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  setVal('pmIdno', '');
  setVal('pmName', '');
  setVal('pmNobank', '');
  setVal('pmPosition', '');
  setVal('pmOffice', '21');
  setVal('pmCbank', '0311');
  setVal('pmPassc', '');
  setVal('pmPhone', '');
  setVal('pmEmail', '');
  setVal('pmHosp', '');
  setVal('pmTam', '');
  setVal('pmAmp', '');
  setVal('pmProvince', 'ศรีสะเกษ');
  setVal('pmHoscode', '');

  const modeEl = document.getElementById('pmFormModeLabel');
  if (modeEl) {
    modeEl.textContent = 'สถานะ: โหมดเพิ่มบุคลากรใหม่ (Add New)';
    modeEl.style.color = '#10b981';
  }
  renderPersonManagerTable();
  if (focusCid) {
    const cidEl = document.getElementById('pmIdno');
    if (cidEl) cidEl.focus();
  }
}

async function searchPersonManagerList() {
  if (!hasData70AdminPermission()) return;
  const kw = (document.getElementById('pmSearchInput')?.value || '').trim();
  const btn = document.getElementById('btnPmSearch');
  const tbody = document.getElementById('pmTableBody');
  const statusEl = document.getElementById('pmListStatusText');

  if (btn) btn.disabled = true;
  if (tbody) {
    tbody.innerHTML = '<tr><td colspan="10" align="center" style="padding:20px; color:#64748b;">⏳ กำลังค้นหาบุคลากรจากตาราง tbmain และ person...</td></tr>';
  }

  try {
    const actorCid = getActiveActorCid();
    const res = await apiPost({
      action: 'tbmain_person_search',
      requester_cid: actorCid,
      admin_cid: actorCid,
      keyword: kw
    });
    if (!res || !res.success) {
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="10" align="center" style="padding:18px; color:#dc2626;">❌ ${escAdminHtml((res && res.message) || 'ค้นหาบุคลากรไม่สำเร็จ')}</td></tr>`;
      }
      return;
    }

    pmState.rows = Array.isArray(res.rows) ? res.rows : [];
    pmState.selectedIdx = -1;
    if (statusEl) {
      statusEl.innerHTML = `พบ <b style="color:#1e40af;">${pmState.rows.length.toLocaleString('th-TH')}</b> รายการ${kw ? ` (คำค้น: "${escAdminHtml(kw)}")` : ''} | ทั้งหมดใน <code>tbmain</code>: <b style="color:#15803d;">${Number(res.total_tbmain || 0).toLocaleString('th-TH')}</b> คน (แสดงสูงสุด 300 รายการล่าสุด)`;
    }
    renderPersonManagerTable();
  } catch (err) {
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="10" align="center" style="padding:18px; color:#dc2626;">เกิดข้อผิดพลาดในการค้นหาบุคลากร: ${escAdminHtml(err.message)}</td></tr>`;
    }
  } finally {
    if (btn) btn.disabled = false;
  }
}

function renderPersonManagerTable() {
  const tbody = document.getElementById('pmTableBody');
  if (!tbody) return;
  if (!pmState.rows || pmState.rows.length === 0) {
    tbody.innerHTML = '<tr><td colspan="10" align="center" style="padding:20px; color:#64748b;">ไม่พบข้อมูลบุคลากรที่ตรงกับคำค้นหา</td></tr>';
    return;
  }

  tbody.innerHTML = pmState.rows.map((r, idx) => {
    const isSel = idx === pmState.selectedIdx;
    const bg = isSel ? '#dbeafe' : (idx % 2 === 1 ? '#f8fafc' : '#ffffff');
    return `
      <tr onclick="selectPersonManagerRow(${idx})" style="cursor:pointer; background:${bg}; border-bottom:1px solid #e2e8f0;">
        <td style="font-family:Consolas, monospace; font-weight:bold; color:#1e3a8a; white-space:nowrap;">${escAdminHtml(r.idno)}</td>
        <td style="font-weight:bold; color:#0f172a; white-space:nowrap;">${escAdminHtml(r.nname)}</td>
        <td style="font-family:Consolas, monospace; white-space:nowrap;">${escAdminHtml(r.nobank)}</td>
        <td>${escAdminHtml(r.nposit)}</td>
        <td align="center">${escAdminHtml(r.noffice)}</td>
        <td>${escAdminHtml(r.hosp1)}</td>
        <td style="font-family:Consolas, monospace; white-space:nowrap;">${escAdminHtml(r.passc)}</td>
        <td style="font-family:Consolas, monospace; white-space:nowrap;">${escAdminHtml(r.mbphone)}</td>
        <td style="white-space:nowrap;">${escAdminHtml(r.email)}</td>
        <td align="center">${escAdminHtml(r.cbank)}</td>
      </tr>
    `;
  }).join('');
}

function selectPersonManagerRow(idx) {
  const r = pmState.rows[idx];
  if (!r) return;
  pmState.selectedIdx = idx;

  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
  setVal('pmIdno', r.idno);
  setVal('pmName', r.nname);
  setVal('pmNobank', r.nobank);
  setVal('pmPosition', r.nposit);
  setVal('pmOffice', r.noffice || '21');
  setVal('pmCbank', r.cbank || '0311');
  setVal('pmPassc', r.passc);
  setVal('pmPhone', r.mbphone);
  setVal('pmEmail', r.email);
  setVal('pmHosp', r.hosp1);
  setVal('pmTam', r.tam1);
  setVal('pmAmp', r.amp1);
  setVal('pmProvince', r.provine1 || 'ศรีสะเกษ');
  setVal('pmHoscode', r.hoscode);

  const modeEl = document.getElementById('pmFormModeLabel');
  if (modeEl) {
    modeEl.textContent = `สถานะ: กำลังแก้ไขข้อมูลบุคลากร (${r.nname || r.idno})`;
    modeEl.style.color = '#d97706';
  }
  renderPersonManagerTable();
}

async function savePersonManagerData() {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }

  const getVal = (id) => (document.getElementById(id)?.value || '').trim();
  const idno = getVal('pmIdno').replace(/[^0-9]/g, '');
  const nname = getVal('pmName');
  const nobank = getVal('pmNobank');
  const nposit = getVal('pmPosition');
  const noffice = getVal('pmOffice') || '21';
  const cbank = getVal('pmCbank') || '0311';
  const passc = getVal('pmPassc');
  const mbphone = getVal('pmPhone');
  const email = getVal('pmEmail');
  const hosp1 = getVal('pmHosp');
  const tam1 = getVal('pmTam');
  const amp1 = getVal('pmAmp');
  const provine1 = getVal('pmProvince') || 'ศรีสะเกษ';
  const hoscode = getVal('pmHoscode');

  if (idno.length !== 13) {
    alert('กรุณากรอกเลขบัตรประชาชน 13 หลักให้ถูกต้อง');
    const el = document.getElementById('pmIdno');
    if (el) el.focus();
    return;
  }
  if (!nname) {
    alert('กรุณากรอกชื่อ-สกุล บุคลากร');
    const el = document.getElementById('pmName');
    if (el) el.focus();
    return;
  }

  const btn = document.getElementById('btnPmSave');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ กำลังบันทึก...';
  }

  try {
    const actorCid = getActiveActorCid();
    const res = await apiPost({
      action: 'tbmain_person_save',
      requester_cid: actorCid,
      admin_cid: actorCid,
      idno,
      nname,
      nobank,
      nposit,
      noffice,
      cbank,
      passc,
      mbphone,
      email,
      hosp1,
      tam1,
      amp1,
      provine1,
      hoscode
    });

    if (!res || !res.success) {
      alert((res && res.message) || 'บันทึกข้อมูลบุคลากรไม่สำเร็จ');
      return;
    }

    alert('✅ ' + res.message);
    await searchPersonManagerList();
    const admModal = document.getElementById('adminData70Modal');
    if (admModal && admModal.style.display === 'flex') {
      loadAdminData70List();
    }
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการบันทึกข้อมูล: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '💾 บันทึกข้อมูล (Save)';
    }
  }
}

async function deletePersonManagerData() {
  if (!hasData70AdminPermission()) {
    alert('⛔ ไม่มีสิทธิ์เข้าถึงเมนูนี้ เฉพาะผู้ดูแลระบบเท่านั้น');
    return;
  }
  const idno = (document.getElementById('pmIdno')?.value || '').replace(/[^0-9]/g, '').trim();
  const nname = (document.getElementById('pmName')?.value || '').trim();
  if (idno.length !== 13) {
    alert('กรุณาเลือกบุคลากรที่ต้องการลบก่อนครับ');
    return;
  }
  if (!confirm(`คุณต้องการลบข้อมูลบุคลากร [${nname || idno}] (เลข 13 หลัก: ${idno})\nออกจากตาราง person และ tbmain ใช่หรือไม่?`)) {
    return;
  }

  const btn = document.getElementById('btnPmDelete');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ กำลังลบ...';
  }

  try {
    const actorCid = getActiveActorCid();
    const res = await apiPost({
      action: 'tbmain_person_delete',
      requester_cid: actorCid,
      admin_cid: actorCid,
      idno,
      nname
    });
    if (!res || !res.success) {
      alert((res && res.message) || 'ลบข้อมูลบุคลากรไม่สำเร็จ');
      return;
    }
    alert('✅ ' + res.message);
    prepareNewPersonManagerForm(false);
    await searchPersonManagerList();
    const admModal = document.getElementById('adminData70Modal');
    if (admModal && admModal.style.display === 'flex') {
      loadAdminData70List();
    }
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการลบข้อมูล: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🗑️ ลบบุคลากร';
    }
  }
}

function openData70FormFromPersonManager() {
  const idno = (document.getElementById('pmIdno')?.value || '').replace(/[^0-9]/g, '').trim();
  if (idno.length !== 13) {
    alert('กรุณาเลือกบุคลากรจากตาราง หรือกรอกเลขบัตรประชาชน 13 หลักก่อนครับ');
    const el = document.getElementById('pmIdno');
    if (el) el.focus();
    return;
  }
  openData70Modal(idno, true, true);
}

function mapTbmainImportRow(rowArr, colMap) {
  const getCol = (names, fallbackIdx) => {
    for (const nm of names) {
      const k = nm.toLowerCase();
      if (Object.prototype.hasOwnProperty.call(colMap, k)) {
        const i = colMap[k];
        if (i >= 0 && i < rowArr.length) return String(rowArr[i] ?? '').trim();
      }
    }
    if (fallbackIdx >= 0 && fallbackIdx < rowArr.length) {
      return String(rowArr[fallbackIdx] ?? '').trim();
    }
    return '';
  };

  let idno = getCol(['idno', 'cid', 'เลขบัตร', 'เลขประจำตัวประชาชน', 'เลข13หลัก'], 3).replace(/[^0-9]/g, '');
  if (idno.length !== 13) {
    for (const cell of rowArr) {
      const d = String(cell ?? '').replace(/[^0-9]/g, '');
      if (d.length === 13) { idno = d; break; }
    }
  }
  if (idno.length !== 13) return null;

  const nname = getCol(['nname', 'f2', 'fname', 'name', 'ชื่อ-สกุล', 'ชื่อ'], 1).replace(/\s+/g, ' ').trim();
  const nobankRaw = getCol(['nobank', 'bank', 'เลขบัญชี', 'เลขที่บัญชี'], 2);
  const nobankDigits = nobankRaw.replace(/[^0-9]/g, '');
  const nobank = nobankDigits || nobankRaw;
  const nposit = getCol(['nposit', 'f8', 'position', 'posi', 'ตำแหน่ง'], 4);
  const noffice = getCol(['noffice', 'office', 'รหัสหน่วยงาน'], 5) || '21';
  const passc = getCol(['passc', 'password', 'รหัสผ่าน'], 6) || 'a@123456@';
  const cbank = getCol(['cbank', 'ธนาคาร'], 7) || '311';

  let mbphone = getCol(['mbphone', 'tel2', 'tel', 'tel1', 'phone', 'เบอร์โทร', 'เบอร์โทรศัพท์'], 8).replace(/[^0-9]/g, '');
  if (!mbphone || mbphone === '0') {
    for (const cell of rowArr) {
      const d = String(cell ?? '').replace(/[^0-9]/g, '');
      if ((d.length === 9 || d.length === 10) && /^(06|08|09|6|8|9)/.test(d)) {
        mbphone = d;
        break;
      }
    }
  }
  if (mbphone.length === 9 && !mbphone.startsWith('0')) mbphone = '0' + mbphone;
  if (mbphone.length > 10 && mbphone.startsWith('0')) mbphone = mbphone.slice(0, 10);

  const chn = getCol(['chn'], 10) || '0';
  let email = getCol(['email', 'อีเมล'], 11);
  if (!email || !email.includes('@')) {
    for (const cell of rowArr) {
      const s = String(cell ?? '').trim();
      if (s.includes('@') && s.includes('.')) { email = s; break; }
    }
  }
  const hosp1 = getCol(['hopital', 'hospital', 'hosp1', 'รพ.สต.', 'สถานพยาบาล'], 12);
  const tam1 = getCol(['tambol', 'tam1', 'ntambon', 'ตำบล'], 13);
  const amp1 = getCol(['amp', 'amp1', 'namphur', 'อำเภอ'], 14);
  const provine1 = getCol(['province', 'provine1', 'nprovince', 'จังหวัด'], 15) || 'จ.ศรีสะเกษ';

  return { idno, nname, nobank, nposit, noffice, passc, cbank, mbphone, chn, email, hosp1, tam1, amp1, provine1 };
}

function handlePersonManagerImportFile(e) {
  const file = e && e.target && e.target.files ? e.target.files[0] : null;
  if (!file) return;
  if (typeof XLSX === 'undefined') {
    alert('ไม่พบไลบรารี SheetJS (XLSX) กรุณารีเฟรชหน้าเว็บ');
    return;
  }

  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const data = new Uint8Array(ev.target.result);
      const wb = XLSX.read(data, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
      if (!rawRows || rawRows.length === 0) {
        alert('ไม่พบข้อมูลในไฟล์ที่เลือก');
        return;
      }

      const colMap = {};
      let startRow = 0;
      const firstRow = rawRows[0] || [];
      const firstJoined = firstRow.map((c) => String(c || '').trim().toLowerCase()).join('|');
      if (firstJoined.includes('idno') || firstJoined.includes('cid') || firstJoined.includes('nname') || firstJoined.includes('เลขบัตร') || firstJoined.includes('ชื่อ')) {
        firstRow.forEach((h, idx) => {
          const k = String(h || '').trim().toLowerCase();
          if (k && !Object.prototype.hasOwnProperty.call(colMap, k)) colMap[k] = idx;
        });
        startRow = 1;
      }

      const parsed = [];
      for (let i = startRow; i < rawRows.length; i++) {
        const m = mapTbmainImportRow(rawRows[i] || [], colMap);
        if (m) parsed.push(m);
      }

      if (parsed.length === 0) {
        alert('ไม่พบแถวที่มีเลขประจำตัวประชาชน 13 หลักในไฟล์ที่เลือก');
        return;
      }

      pmState.parsedImportRows = parsed;
      const box = document.getElementById('pmImportPreviewBox');
      const titleEl = document.getElementById('pmImportSummaryTitle');
      const progEl = document.getElementById('pmImportProgressText');
      if (titleEl) {
        titleEl.textContent = `📥 ไฟล์ "${file.name}" — พบข้อมูลบุคลากรพร้อมนำเข้า ${parsed.length.toLocaleString('th-TH')} รายการ (ชีต: ${wb.SheetNames[0]})`;
      }
      if (progEl) progEl.textContent = '';
      if (box) box.style.display = 'block';
    } catch (err) {
      alert('อ่านไฟล์ Excel/CSV ไม่สำเร็จ: ' + err.message);
    } finally {
      if (e && e.target) e.target.value = '';
    }
  };
  reader.readAsArrayBuffer(file);
}

function cancelPersonManagerImport() {
  pmState.parsedImportRows = [];
  const box = document.getElementById('pmImportPreviewBox');
  if (box) box.style.display = 'none';
  const progEl = document.getElementById('pmImportProgressText');
  if (progEl) progEl.textContent = '';
}

async function executePersonManagerImport() {
  if (!hasData70AdminPermission()) return;
  const rows = pmState.parsedImportRows || [];
  if (rows.length === 0) {
    alert('ไม่พบรายการข้อมูลบุคลากรสำหรับนำเข้า');
    return;
  }

  const overwriteExisting = Boolean(document.getElementById('pmImpOverwrite')?.checked);
  const syncPerson = Boolean(document.getElementById('pmImpSyncPerson')?.checked);
  const onlyPhoneEmail = Boolean(document.getElementById('pmImpOnlyPhoneEmail')?.checked);

  if (!confirm(`ยืนยันการนำเข้าข้อมูลบุคลากรจำนวน ${rows.length.toLocaleString('th-TH')} รายการ ลงตาราง [tbmain]${syncPerson ? ' และซิงก์ตาราง [person]' : ''} ใช่หรือไม่?`)) {
    return;
  }

  const btn = document.getElementById('btnPmConfirmImport');
  const progEl = document.getElementById('pmImportProgressText');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ กำลังนำเข้าข้อมูล...';
  }

  let totalInserted = 0;
  let totalUpdated = 0;
  let totalSkipped = 0;
  let totalSyncedPerson = 0;

  try {
    const actorCid = getActiveActorCid();
    const chunkSize = 80;
    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
      const isLast = (i + chunkSize) >= rows.length;
      if (progEl) {
        progEl.textContent = `⏳ กำลังนำเข้า ${Math.min(i + chunk.length, rows.length).toLocaleString('th-TH')} / ${rows.length.toLocaleString('th-TH')} รายการ...`;
      }
      const res = await apiPost({
        action: 'tbmain_person_import_batch',
        requester_cid: actorCid,
        admin_cid: actorCid,
        rows: chunk,
        overwrite_existing: overwriteExisting,
        sync_person: syncPerson,
        only_phone_email: onlyPhoneEmail,
        log_audit: isLast
      });
      if (!res || !res.success) {
        throw new Error((res && res.message) || 'นำเข้าข้อมูลไม่สำเร็จ');
      }
      totalInserted += Number(res.inserted_tbmain || 0);
      totalUpdated += Number(res.updated_tbmain || 0);
      totalSkipped += Number(res.skipped_tbmain || 0);
      totalSyncedPerson += Number(res.synced_person || 0);
    }

    alert(
      `✅ นำเข้าข้อมูลบุคลากรสำเร็จ!\n\n` +
      `• เพิ่มใหม่ใน tbmain: ${totalInserted.toLocaleString('th-TH')} รายการ\n` +
      `• อัปเดตข้อมูลเดิมใน tbmain: ${totalUpdated.toLocaleString('th-TH')} รายการ\n` +
      `• ข้ามรายการซ้ำ: ${totalSkipped.toLocaleString('th-TH')} รายการ\n` +
      `• ซิงก์ตาราง person: ${totalSyncedPerson.toLocaleString('th-TH')} รายการ`
    );
    cancelPersonManagerImport();
    await searchPersonManagerList();
    const admModal = document.getElementById('adminData70Modal');
    if (admModal && admModal.style.display === 'flex') {
      loadAdminData70List();
    }
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการนำเข้าฐานข้อมูล: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🚀 ยืนยันนำเข้าจากไฟล์ลง tbmain';
    }
  }
}

// ============================================================================
// ปฏิทินภาษาไทย พ.ศ. (Thai Buddhist Era Calendar Picker)
// รองรับการเลือกวันที่แบบ พ.ศ. (YYYY-MM-DD) เพื่อป้องกันการกรอกวันที่ผิดรูปแบบ
// ============================================================================
const THAI_BE_CAL_MONTHS_TH = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
];
const THAI_BE_CAL_MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];
const THAI_BE_CAL_MONTHS_SHORT = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
];

let thaiBeCalState = {
  targetInputId: '',
  allowEmpty: true,
  viewBeYear: 2569,
  viewMonth: 1, // 1..12
  selectedBeYear: 0,
  selectedMonth: 0,
  selectedDay: 0
};

function initThaiBeCalendarDropdowns() {
  const mSel = document.getElementById('thaiBeCalMonthSelect');
  if (mSel && mSel.options.length < 12) {
    mSel.innerHTML = THAI_BE_CAL_MONTHS_TH.map((m, idx) =>
      `<option value="${idx + 1}">${m} (${String(idx + 1).padStart(2, '0')})</option>`
    ).join('');
  }
  const ySel = document.getElementById('thaiBeCalYearSelect');
  if (ySel && ySel.options.length < 50) {
    const opts = [];
    for (let y = 2580; y >= 2490; y--) {
      opts.push(`<option value="${y}">พ.ศ. ${y} (${y - 543})</option>`);
    }
    ySel.innerHTML = opts.join('');
  }
}

function openThaiBeCalendar(inputId, fieldLabel, allowEmpty = true) {
  const overlay = document.getElementById('thaiBeCalendarOverlay');
  const inputEl = document.getElementById(inputId);
  if (!overlay || !inputEl) return;

  initThaiBeCalendarDropdowns();

  const thNow = new Date(Date.now() + (7 * 60 * 60 * 1000));
  const todayBeYear = thNow.getUTCFullYear() + 543;
  const todayMonth = thNow.getUTCMonth() + 1;

  // ค่าเริ่มต้นของปี/เดือนกรณีช่องยังว่าง ให้เปิดใกล้เคียงบริบทของช่องนั้น
  let viewY = todayBeYear;
  let viewM = todayMonth;
  if (inputId === 'd70_birth_date') {
    viewY = 2530;
    viewM = 1;
  } else if (inputId === 'd70_transfer_date') {
    viewY = 2565;
    viewM = 10;
  } else if (inputId === 'd70_first_appoint_date') {
    viewY = 2555;
    viewM = 1;
  }

  let selY = 0, selM = 0, selD = 0;
  const formatted = formatThaiDateISO(inputEl.value || '');
  const m = String(formatted || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) {
    const py = parseInt(m[1], 10);
    const pm = parseInt(m[2], 10);
    const pd = parseInt(m[3], 10);
    if (py >= 2490 && py <= 2580 && pm >= 1 && pm <= 12 && pd >= 1 && pd <= 31) {
      viewY = py;
      viewM = pm;
      selY = py;
      selM = pm;
      selD = pd;
    }
  }

  thaiBeCalState = {
    targetInputId: inputId,
    allowEmpty: Boolean(allowEmpty),
    viewBeYear: viewY,
    viewMonth: viewM,
    selectedBeYear: selY,
    selectedMonth: selM,
    selectedDay: selD
  };

  const titleEl = document.getElementById('thaiBeCalFieldTitle');
  if (titleEl) titleEl.textContent = fieldLabel || inputId;

  renderThaiBeCalendar();
  overlay.style.display = 'flex';
}

function closeThaiBeCalendar() {
  const overlay = document.getElementById('thaiBeCalendarOverlay');
  if (overlay) overlay.style.display = 'none';
}

function stepThaiBeCalMonth(delta) {
  let y = thaiBeCalState.viewBeYear;
  let m = thaiBeCalState.viewMonth + Number(delta || 0);
  if (m < 1) { m = 12; y--; }
  if (m > 12) { m = 1; y++; }
  if (y < 2490) { y = 2490; m = 1; }
  if (y > 2580) { y = 2580; m = 12; }
  thaiBeCalState.viewBeYear = y;
  thaiBeCalState.viewMonth = m;
  renderThaiBeCalendar();
}

function onThaiBeCalDropdownChange() {
  const mSel = document.getElementById('thaiBeCalMonthSelect');
  const ySel = document.getElementById('thaiBeCalYearSelect');
  if (mSel) thaiBeCalState.viewMonth = Number(mSel.value) || 1;
  if (ySel) thaiBeCalState.viewBeYear = Number(ySel.value) || 2569;
  renderThaiBeCalendar();
}

function renderThaiBeCalendar() {
  const y = thaiBeCalState.viewBeYear;
  const m = thaiBeCalState.viewMonth;
  const ceYear = y - 543;

  const mSel = document.getElementById('thaiBeCalMonthSelect');
  const ySel = document.getElementById('thaiBeCalYearSelect');
  const bannerEl = document.getElementById('thaiBeCalMonthBanner');
  const gridEl = document.getElementById('thaiBeCalGrid');
  const curEl = document.getElementById('thaiBeCalCurrentValue');

  if (mSel) mSel.value = String(m);
  if (ySel) ySel.value = String(y);
  if (bannerEl) {
    bannerEl.textContent = `${THAI_BE_CAL_MONTHS_TH[m - 1]} ${y} / ${THAI_BE_CAL_MONTHS_EN[m - 1]} ${ceYear}`;
  }
  if (curEl) {
    if (thaiBeCalState.selectedBeYear > 0) {
      const sy = thaiBeCalState.selectedBeYear;
      const sm = thaiBeCalState.selectedMonth;
      const sd = thaiBeCalState.selectedDay;
      curEl.textContent = `เลือก: ${sy}-${String(sm).padStart(2, '0')}-${String(sd).padStart(2, '0')} (${sd} ${THAI_BE_CAL_MONTHS_SHORT[sm - 1]} ${sy})`;
    } else {
      curEl.textContent = 'ยังไม่ได้เลือกวันที่';
    }
  }

  if (!gridEl) return;

  const firstDow = new Date(Date.UTC(ceYear, m - 1, 1)).getUTCDay(); // 0=Sun..6=Sat
  const daysInMonth = new Date(Date.UTC(ceYear, m, 0)).getUTCDate();

  const thNow = new Date(Date.now() + (7 * 60 * 60 * 1000));
  const todayY = thNow.getUTCFullYear() + 543;
  const todayM = thNow.getUTCMonth() + 1;
  const todayD = thNow.getUTCDate();

  const cells = [];
  for (let i = 0; i < firstDow; i++) {
    cells.push('<div></div>');
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dow = (firstDow + d - 1) % 7;
    const isSelected = (y === thaiBeCalState.selectedBeYear && m === thaiBeCalState.selectedMonth && d === thaiBeCalState.selectedDay);
    const isToday = (y === todayY && m === todayM && d === todayD);
    let bg = '#ffffff';
    let color = dow === 0 ? '#b91c1c' : (dow === 6 ? '#1e40af' : '#0f172a');
    let border = '1px solid #e2e8f0';
    let fw = 'normal';
    if (isSelected) {
      bg = '#1d4ed8';
      color = '#ffffff';
      border = '2px solid #1e3a8a';
      fw = 'bold';
    } else if (isToday) {
      bg = '#fef3c7';
      border = '2px solid #f59e0b';
      fw = 'bold';
    }
    cells.push(
      `<button type="button" onclick="pickThaiBeCalDay(${d})" style="height:38px; border-radius:6px; background:${bg}; color:${color}; border:${border}; font-size:14px; font-weight:${fw}; cursor:pointer; display:flex; align-items:center; justify-content:center;">${d}</button>`
    );
  }
  gridEl.innerHTML = cells.join('');
}

function pickThaiBeCalDay(day) {
  const inputEl = document.getElementById(thaiBeCalState.targetInputId);
  if (!inputEl) return;
  const isoBe = `${thaiBeCalState.viewBeYear}-${String(thaiBeCalState.viewMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  inputEl.value = isoBe;
  if (typeof onD70DateInputBlur === 'function') {
    onD70DateInputBlur(inputEl, thaiBeCalState.allowEmpty);
  }
  closeThaiBeCalendar();
}

function selectThaiBeCalToday() {
  const thNow = new Date(Date.now() + (7 * 60 * 60 * 1000));
  thaiBeCalState.viewBeYear = thNow.getUTCFullYear() + 543;
  thaiBeCalState.viewMonth = thNow.getUTCMonth() + 1;
  pickThaiBeCalDay(thNow.getUTCDate());
}

function clearThaiBeCalDate() {
  const inputEl = document.getElementById(thaiBeCalState.targetInputId);
  if (inputEl) {
    inputEl.value = '';
    if (typeof onD70DateInputBlur === 'function') {
      onD70DateInputBlur(inputEl, thaiBeCalState.allowEmpty);
    }
  }
  closeThaiBeCalendar();
}

if (typeof document !== 'undefined') {
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      const overlay = document.getElementById('thaiBeCalendarOverlay');
      if (overlay && overlay.style.display === 'flex') {
        closeThaiBeCalendar();
        return;
      }
      const pdfModal = document.getElementById('personalPdfPreviewModal');
      if (pdfModal && pdfModal.style.display === 'flex') {
        closePersonalData70PdfReport();
      }
    }
  });
}

// ============================================================================
// รายงานสรุปข้อมูลส่วนบุคคลและประวัติรับราชการ (PDF / A4) จากหน้าฟอร์ม data70
// ============================================================================
let lastPersonalPdfReportTitle = 'รายงานสรุปข้อมูลส่วนบุคคล';

function formatThaiFullDateForPdf(beIsoStr) {
  const s = formatThaiDateISO(beIsoStr || '');
  const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '-';
  const y = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10);
  const d = parseInt(m[3], 10);
  if (mo < 1 || mo > 12) return s;
  return `${d} ${THAI_BE_CAL_MONTHS_TH[mo - 1]} พ.ศ. ${y} (${s})`;
}

function formatCidWithDashForPdf(cidRaw) {
  const d = String(cidRaw || '').replace(/[^0-9]/g, '');
  if (d.length !== 13) return d || '-';
  return `${d.slice(0, 1)}-${d.slice(1, 5)}-${d.slice(5, 10)}-${d.slice(10, 12)}-${d.slice(12)}`;
}

function calcRetirementYearBe(beBirthDate) {
  const s = formatThaiDateISO(beBirthDate || '');
  const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '-';
  const y = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10);
  const d = parseInt(m[3], 10);
  // เกณฑ์เกษียณอายุราชการไทย: ครบ 60 ปีบริบูรณ์ เกษียณ 30 กันยายน ของปีงบประมาณนั้น
  // หากเกิด 2 ต.ค. เป็นต้นไป (ถึง 31 ธ.ค.) จะเกษียณปีถัดไป (+61)
  const retireBe = (mo > 10 || (mo === 10 && d >= 2)) ? (y + 61) : (y + 60);
  return `30 กันยายน พ.ศ. ${retireBe}`;
}

function collectCurrentData70FormForPdf() {
  const val = (id) => {
    const el = document.getElementById(id);
    return el ? String(el.value || '').trim() : '';
  };
  const num = (id) => {
    const n = Number(val(id).replace(/,/g, ''));
    return Number.isFinite(n) ? n : 0;
  };
  const c1 = num('d70_child1_tuition');
  const c2 = num('d70_child2_tuition');
  const c3 = num('d70_child3_tuition');
  const childSum = c1 + c2 + c3;
  const smlSeq = val('d70_sml_seq');
  const hospObj = (typeof DATA70_HOSPITALS !== 'undefined' ? DATA70_HOSPITALS : []).find((h) => String(h.sml_seq) === String(smlSeq));

  const history = [];
  for (let i = 1; i <= 14; i++) {
    const dt = formatThaiDateISO(val(`d70_change_date_${i}`));
    const pos = val(`d70_change_pos_${i}`);
    const lvl = val(`d70_change_level_${i}`);
    const hasMeaningfulPos = pos && pos !== 'ยังไม่ได้ปรับเปลี่ยนตำแหน่ง' && pos !== '-';
    const hasMeaningfulLvl = lvl && lvl !== 'ยังไม่ได้ปรับระดับ' && lvl !== 'ยังไม่ได้เลื่อนระดับ' && lvl !== '-';
    if (dt || hasMeaningfulPos || hasMeaningfulLvl) {
      history.push({
        step: i,
        date: dt,
        pos: hasMeaningfulPos ? pos : '-',
        level: hasMeaningfulLvl ? lvl : '-'
      });
    }
  }

  return {
    cid: val('d70_cid').replace(/[^0-9]/g, ''),
    fullname: val('d70_fullname') || '-',
    birth_date: formatThaiDateISO(val('d70_birth_date')),
    transfer_date: formatThaiDateISO(val('d70_transfer_date')),
    hname: val('d70_hname') || '-',
    sml_seq: smlSeq || '-',
    sml_size: val('d70_sml_size') || '-',
    zone: hospObj ? (hospObj.zone || '-') : '-',
    current_position: val('d70_current_position') || '-',
    current_level: val('d70_current_level') || '-',
    work_group: val('d70_work_group') || '-',
    position_no: val('d70_position_no') || '-',
    edu_degree: val('d70_edu_degree') || '-',
    edu_major: val('d70_edu_major') || '-',
    phone: val('d70_phone') || '-',
    email: val('d70_email') || '-',
    bank_account: val('d70_bank_account') || '-',
    salary: num('d70_salary'),
    allowance: num('d70_allowance'),
    position_allowance: num('d70_position_allowance'),
    pts_allowance: num('d70_pts_allowance'),
    psr_allowance: num('d70_psr_allowance'),
    house_rent: num('d70_house_rent'),
    child_tuition: childSum,
    gpf_member: val('d70_gpf_member') || 'ไม่เป็น',
    gpf_amount: num('d70_gpf_amount'),
    ch11_allowance: num('d70_ch11_allowance'),
    total_income: num('d70_total_income'),
    coop_member: val('d70_coop_member') || 'ไม่ได้เป็นสมาชิกสหกรณ์',
    children: [
      { no: 1, school: val('d70_child1_school_type'), grade: val('d70_child1_grade'), amount: c1 },
      { no: 2, school: val('d70_child2_school_type'), grade: val('d70_child2_grade'), amount: c2 },
      { no: 3, school: val('d70_child3_school_type'), grade: val('d70_child3_grade'), amount: c3 }
    ].filter((c) => c.school || c.grade || c.amount > 0),
    first_appoint_date: formatThaiDateISO(val('d70_first_appoint_date')),
    first_position: val('d70_first_position') || '-',
    first_level: val('d70_first_level') || '-',
    employment_status: val('d70_employment_status'),
    employment_status_date: formatThaiDateISO(val('d70_employment_status_date')),
    employment_status_note: val('d70_employment_status_note'),
    history
  };
}

function buildPersonalData70PdfHtml(d) {
  const esc = (v) => escapeHtml(String(v ?? ''));
  const fmtMoney = (n) => Number(n || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const nowTh = new Date(Date.now() + (7 * 60 * 60 * 1000));
  const printDateStr = `${nowTh.getUTCDate()} ${THAI_BE_CAL_MONTHS_TH[nowTh.getUTCMonth()]} พ.ศ. ${nowTh.getUTCFullYear() + 543} เวลา ${String(nowTh.getUTCHours()).padStart(2, '0')}:${String(nowTh.getUTCMinutes()).padStart(2, '0')} น.`;
  const ageText = d.birth_date ? calcThaiAgeYearMonth(d.birth_date) : '-';
  const serviceAgeText = d.first_appoint_date ? calcThaiAgeYearMonth(d.first_appoint_date) : '-';
  const retireText = d.birth_date ? calcRetirementYearBe(d.birth_date) : '-';

  const childrenHtml = d.children.length > 0
    ? `
      <table style="width:100%; border-collapse:collapse; font-size:12px; margin-top:6px;">
        <thead>
          <tr style="background:#f0fdfa;">
            <th style="border:1px solid #99f6e4; padding:4px 6px; text-align:center; width:75px;">บุตรคนที่</th>
            <th style="border:1px solid #99f6e4; padding:4px 6px; text-align:left;">ประเภทสถานศึกษา</th>
            <th style="border:1px solid #99f6e4; padding:4px 6px; text-align:left;">ระดับชั้น</th>
            <th style="border:1px solid #99f6e4; padding:4px 6px; text-align:right; width:130px;">จำนวนเงิน (บาท)</th>
          </tr>
        </thead>
        <tbody>
          ${d.children.map((c) => `
            <tr>
              <td style="border:1px solid #cbd5e1; padding:4px 6px; text-align:center;">คนที่ ${c.no}</td>
              <td style="border:1px solid #cbd5e1; padding:4px 6px;">${esc(c.school || '-')}</td>
              <td style="border:1px solid #cbd5e1; padding:4px 6px;">${esc(c.grade || '-')}</td>
              <td style="border:1px solid #cbd5e1; padding:4px 6px; text-align:right; font-weight:bold;">${fmtMoney(c.amount)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `
    : '<div style="font-size:12px; color:#64748b; margin-top:4px;">- ไม่มีข้อมูลการเบิกค่าเล่าเรียนบุตร -</div>';

  const historyRowsHtml = d.history.length > 0
    ? d.history.map((h) => `
        <tr>
          <td style="border:1px solid #cbd5e1; padding:5px 6px; text-align:center; font-weight:bold;">ครั้งที่ ${h.step}</td>
          <td style="border:1px solid #cbd5e1; padding:5px 6px; text-align:center; white-space:nowrap;">${esc(h.date ? formatThaiFullDateForPdf(h.date) : '-')}</td>
          <td style="border:1px solid #cbd5e1; padding:5px 8px;">${esc(h.pos)}</td>
          <td style="border:1px solid #cbd5e1; padding:5px 8px; text-align:center;">${esc(h.level)}</td>
        </tr>
      `).join('')
    : '<tr><td colspan="4" style="border:1px solid #cbd5e1; padding:8px; text-align:center; color:#64748b;">- ยังไม่มีประวัติการปรับเปลี่ยนตำแหน่ง/ระดับ -</td></tr>';

  return `
    <div class="pdf-doc-root" style="font-family:'TH Sarabun New', Tahoma, sans-serif; color:#0f172a; line-height:1.45;">
      <!-- ส่วนหัวเอกสาร -->
      <div style="text-align:center; border-bottom:2px solid #1e3a8a; padding-bottom:10px; margin-bottom:12px;">
        <div style="font-size:18px; font-weight:bold; color:#1e3a8a;">รายงานสรุปข้อมูลส่วนบุคคลและประวัติรับราชการ</div>
        <div style="font-size:13.5px; font-weight:bold; color:#334155;">กองสาธารณสุข องค์การบริหารส่วนจังหวัดศรีสะเกษ (ระบบฐานข้อมูลบุคลากร data70)</div>
        <div style="font-size:11.5px; color:#64748b; margin-top:3px;">พิมพ์เอกสารเมื่อวันที่ ${esc(printDateStr)}</div>
        ${d.employment_status ? `<div style="display:inline-block; margin-top:6px; padding:3px 12px; border-radius:999px; background:#fee2e2; color:#991b1b; border:1px solid #fca5a5; font-size:12.5px; font-weight:bold;">สถานะ: พ้นจากตำแหน่ง (${esc(d.employment_status)})${d.employment_status_date ? ' ตั้งแต่วันที่ ' + esc(formatThaiFullDateForPdf(d.employment_status_date)) : ''}${d.employment_status_note ? ' — ' + esc(d.employment_status_note) : ''}</div>` : ''}
      </div>

      <!-- ส่วนที่ 1: ข้อมูลส่วนบุคคลและสังกัด -->
      <div style="background:#eff6ff; border-left:4px solid #1e40af; padding:5px 10px; font-weight:bold; color:#1e3a8a; font-size:13.5px; margin-bottom:6px;">
        1. ข้อมูลส่วนบุคคล ตำแหน่ง และสังกัดปัจจุบัน
      </div>
      <table style="width:100%; border-collapse:collapse; font-size:12.5px; margin-bottom:12px;">
        <tbody>
          <tr>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold; width:21%;">ชื่อ - สกุล</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; font-weight:bold; color:#0f172a; width:31%;">${esc(d.fullname)}</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold; width:21%;">เลขบัตรประชาชน</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; font-family:Consolas, monospace; font-weight:bold; color:#1e3a8a;">${esc(formatCidWithDashForPdf(d.cid))}</td>
          </tr>
          <tr>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">วันเดือนปีเกิด</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px;">${esc(formatThaiFullDateForPdf(d.birth_date))}</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">อายุปัจจุบัน / เกษียณ</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px;"><b>${esc(ageText)}</b> <span style="color:#64748b; font-size:11.5px;">(เกษียณ ${esc(retireText)})</span></td>
          </tr>
          <tr>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">สังกัด รพ.สต.</td>
            <td colspan="3" style="border:1px solid #cbd5e1; padding:5px 8px; font-weight:bold; color:#1e3a8a;">
              ${esc(d.hname)} &nbsp;<span style="font-weight:normal; color:#334155;">(ลำดับ SML: <b>${esc(d.sml_seq)}</b> | ขนาด: <b>${esc(d.sml_size)}</b> | โซน: <b>${esc(d.zone)}</b>)</span>
            </td>
          </tr>
          <tr>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">ตำแหน่งปัจจุบัน</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; font-weight:bold;">${esc(d.current_position)}</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">ระดับปัจจุบัน</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; font-weight:bold;">${esc(d.current_level)}</td>
          </tr>
          <tr>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">กลุ่มงาน</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px;">${esc(d.work_group)}</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">เลขที่ตำแหน่งปัจจุบัน</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; font-family:Consolas, monospace;">${esc(d.position_no)}</td>
          </tr>
          <tr>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">วันที่ย้าย/บรรจุ อบจ.</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px;">${esc(formatThaiFullDateForPdf(d.transfer_date))}</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">เลขที่บัญชีธนาคาร</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; font-family:Consolas, monospace;">${esc(d.bank_account)}</td>
          </tr>
          <tr>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">วุฒิการศึกษา</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px;">${esc(d.edu_degree)}</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">ชื่อวุฒิ / สาขา</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px;">${esc(d.edu_major)}</td>
          </tr>
          <tr>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">หมายเลขโทรศัพท์</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; font-family:Consolas, monospace;">${esc(d.phone)}</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">อีเมล</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px;">${esc(d.email)}</td>
          </tr>
        </tbody>
      </table>

      <!-- ส่วนที่ 2: เงินเดือน รายได้ และสวัสดิการ -->
      <div style="background:#f0fdf4; border-left:4px solid #16a34a; padding:5px 10px; font-weight:bold; color:#166534; font-size:13.5px; margin-bottom:6px;">
        2. ข้อมูลเงินเดือน ค่าตอบแทน และสวัสดิการ
      </div>
      <table style="width:100%; border-collapse:collapse; font-size:12.5px; margin-bottom:8px;">
        <tbody>
          <tr>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold; width:27%;">เงินเดือนปัจจุบัน</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; text-align:right; font-weight:bold; width:23%;">${fmtMoney(d.salary)} บาท</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold; width:27%;">ค่าตอบแทน</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; text-align:right; width:23%;">${fmtMoney(d.allowance)} บาท</td>
          </tr>
          <tr>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">เงินประจำตำแหน่ง</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; text-align:right;">${fmtMoney(d.position_allowance)} บาท</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">พ.ต.ส.</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; text-align:right;">${fmtMoney(d.pts_allowance)} บาท</td>
          </tr>
          <tr>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">พ.ส.ร.</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; text-align:right;">${fmtMoney(d.psr_allowance)} บาท</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">ค่าเช่าบ้าน</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; text-align:right;">${fmtMoney(d.house_rent)} บาท</td>
          </tr>
          <tr>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">เงิน ฉ.11</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; text-align:right;">${fmtMoney(d.ch11_allowance)} บาท</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">ค่าเล่าเรียนบุตร (รวม 1–3)</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; text-align:right; font-weight:bold; color:#0f766e;">${fmtMoney(d.child_tuition)} บาท</td>
          </tr>
          <tr>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">สมาชิก กบข. (${esc(d.gpf_member)})</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; text-align:right;">${fmtMoney(d.gpf_amount)} บาท</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">สมาชิกสหกรณ์ออมทรัพย์</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px;">${esc(d.coop_member)}</td>
          </tr>
          <tr style="background:#dcfce7;">
            <td colspan="2" style="border:1px solid #86efac; padding:6px 10px; font-weight:bold; color:#14532d; font-size:13.5px;">รวมรายรับทั้งสิ้นตามฐานข้อมูล data70</td>
            <td colspan="2" style="border:1px solid #86efac; padding:6px 10px; text-align:right; font-weight:bold; color:#15803d; font-size:15px;">${fmtMoney(d.total_income)} บาท</td>
          </tr>
        </tbody>
      </table>
      <div style="margin-bottom:12px;">
        <div style="font-size:12px; font-weight:bold; color:#0f766e;">🎓 รายละเอียดค่าเล่าเรียนบุตร (คนที่ 1 – 3):</div>
        ${childrenHtml}
      </div>

      <!-- ส่วนที่ 3: การบรรจุรับราชการครั้งแรก -->
      <div style="background:#fffbeb; border-left:4px solid #d97706; padding:5px 10px; font-weight:bold; color:#92400e; font-size:13.5px; margin-bottom:6px;">
        3. ประวัติการบรรจุรับราชการครั้งแรก
      </div>
      <table style="width:100%; border-collapse:collapse; font-size:12.5px; margin-bottom:12px;">
        <tbody>
          <tr>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold; width:24%;">วันเดือนปีบรรจุครั้งแรก</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; width:30%;">${esc(formatThaiFullDateForPdf(d.first_appoint_date))}</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold; width:18%;">อายุราชการ</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; font-weight:bold;">${esc(serviceAgeText)}</td>
          </tr>
          <tr>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">ตำแหน่งแรกบรรจุ</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px;">${esc(d.first_position)}</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px; background:#f8fafc; font-weight:bold;">ระดับแรกบรรจุ</td>
            <td style="border:1px solid #cbd5e1; padding:5px 8px;">${esc(d.first_level)}</td>
          </tr>
        </tbody>
      </table>

      <!-- ส่วนที่ 4: ประวัติการเปลี่ยนตำแหน่งและระดับ (1-14) -->
      <div style="background:#fdf2f8; border-left:4px solid #be185d; padding:5px 10px; font-weight:bold; color:#9d174d; font-size:13.5px; margin-bottom:6px;">
        4. ประวัติการเปลี่ยนตำแหน่งและระดับ (แสดงรายการที่บันทึกไว้ ${d.history.length} ครั้ง)
      </div>
      <table style="width:100%; border-collapse:collapse; font-size:12px; margin-bottom:18px;">
        <thead>
          <tr style="background:#f1f5f9;">
            <th style="border:1px solid #cbd5e1; padding:5px 6px; width:80px;">ลำดับ</th>
            <th style="border:1px solid #cbd5e1; padding:5px 6px; width:215px;">วันเดือนปี (พ.ศ.)</th>
            <th style="border:1px solid #cbd5e1; padding:5px 8px; text-align:left;">ตำแหน่งที่ปรับเปลี่ยน</th>
            <th style="border:1px solid #cbd5e1; padding:5px 8px; width:130px;">ระดับ</th>
          </tr>
        </thead>
        <tbody>
          ${historyRowsHtml}
        </tbody>
      </table>

      <!-- ส่วนลงชื่อรับรองข้อมูล -->
      <div style="display:flex; justify-content:flex-end; margin-top:16px; page-break-inside:avoid;">
        <div style="width:300px; text-align:center; font-size:12.5px; line-height:1.8;">
          <div>ขอรับรองว่าข้อมูลข้างต้นเป็นความจริงทุกประการ</div>
          <div style="margin-top:22px;">ลงชื่อ ..................................................................</div>
          <div>( ${esc(d.fullname)} )</div>
          <div>ตำแหน่ง ${esc(d.current_position)} ${d.current_level && d.current_level !== '-' ? esc(d.current_level) : ''}</div>
          <div>วันที่ ......... / .................. / ...............</div>
        </div>
      </div>
    </div>
  `;
}

function openPersonalData70PdfReport() {
  const modal = document.getElementById('personalPdfPreviewModal');
  const contentEl = document.getElementById('personalPdfSheetContent');
  if (!modal || !contentEl) return;

  const data = collectCurrentData70FormForPdf();
  const safeName = String(data.fullname || data.cid || 'บุคลากร').replace(/[\\/:*?"<>|]/g, '').trim();
  lastPersonalPdfReportTitle = `รายงานสรุปข้อมูลส่วนบุคคล_${safeName}_${data.cid || ''}`.replace(/_+$/, '');

  contentEl.innerHTML = buildPersonalData70PdfHtml(data);
  modal.style.display = 'flex';
}

function closePersonalData70PdfReport() {
  const modal = document.getElementById('personalPdfPreviewModal');
  if (modal) modal.style.display = 'none';
}

function printPersonalData70PdfReport() {
  const contentEl = document.getElementById('personalPdfSheetContent');
  if (!contentEl || !contentEl.innerHTML.trim()) return;

  const w = window.open('', '_blank', 'width=920,height=780');
  if (!w) {
    // Fallback กรณีมือถือ/เบราว์เซอร์บล็อก Pop-up: ใช้ iframe ซ่อนเพื่อสั่งพิมพ์เป็น PDF ทันที
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(`<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><title>${escapeHtml(lastPersonalPdfReportTitle)}</title>
      <style>
        @page { size: A4 portrait; margin: 12mm; }
        body { margin: 0; padding: 0; font-family: 'TH Sarabun New', Tahoma, sans-serif; color: #0f172a; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        table { page-break-inside: auto; }
        tr { page-break-inside: avoid; }
      </style></head><body>${contentEl.innerHTML}</body></html>`);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
      setTimeout(() => document.body.removeChild(iframe), 1500);
    }, 250);
    return;
  }

  w.document.write(`<!DOCTYPE html>
    <html lang="th">
    <head>
      <meta charset="utf-8">
      <title>${escapeHtml(lastPersonalPdfReportTitle)}</title>
      <style>
        @page { size: A4 portrait; margin: 12mm; }
        body { margin: 0; padding: 14px; background: #e2e8f0; font-family: 'TH Sarabun New', Tahoma, sans-serif; color: #0f172a; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .print-toolbar { max-width: 794px; margin: 0 auto 12px auto; display: flex; justify-content: space-between; align-items: center; background: #1e3a8a; color: #fff; padding: 10px 14px; border-radius: 6px; font-family: Tahoma, sans-serif; font-size: 13px; }
        .print-page { max-width: 794px; margin: 0 auto; background: #fff; padding: 24px 28px; box-shadow: 0 4px 16px rgba(0,0,0,0.2); }
        table { page-break-inside: auto; }
        tr { page-break-inside: avoid; }
        @media print {
          body { background: #fff; padding: 0; }
          .print-toolbar { display: none !important; }
          .print-page { max-width: none; padding: 0; box-shadow: none; }
        }
      </style>
    </head>
    <body>
      <div class="print-toolbar">
        <span>📄 <b>${escapeHtml(lastPersonalPdfReportTitle)}.pdf</b> (เลือกปลายทาง: บันทึกเป็น PDF / Save as PDF)</span>
        <button onclick="window.print()" style="background:#16a34a; color:#fff; border:none; padding:7px 14px; border-radius:5px; font-weight:bold; cursor:pointer; font-size:13px;">🖨️ พิมพ์ / บันทึกเป็น PDF</button>
      </div>
      <div class="print-page">${contentEl.innerHTML}</div>
      <script>window.addEventListener('load', function() { setTimeout(function(){ window.print(); }, 300); });</script>
    </body>
    </html>`);
  w.document.close();
}
