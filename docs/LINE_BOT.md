# คู่มือการตั้งค่า LINE Bot เก็บรายงานและสรุปงานรายวัน (กีฬา 329 พญาไพรเกมส์ 2027)

## 1. ความสามารถของ LINE Bot
- **รับข้อความรายงานจากกลุ่ม LINE** และจัดแยกแยะเข้าภารกิจทั้ง 45 งานอัตโนมัติ (รองรับทั้งระบุรหัสงาน เช่น `P1-18`, คีย์เวิร์ดภาษาไทยอัตโนมัติ และเลือกเปิดใช้ Gemini AI เพิ่มได้)
- **รับรูปภาพและไฟล์เอกสารจาก LINE** ดาวน์โหลดมาเก็บไว้ใน `/DATA/AppData/www/329new/public/uploads` และผูกเป็นหลักฐาน (`Evidence`) เข้ากับภารกิจล่าสุดที่ผู้ส่งเพิ่งรายงานภายใน 15 นาทีให้อัตโนมัติ
- **ประมวลผลสรุปรายวัน** ดูได้ในหน้าเว็บแท็บ **LINE รายวัน**, พิมพ์คำสั่ง `สรุปวันนี้` ในกลุ่ม LINE, กดปุ่มส่งจากหน้าเว็บ หรือตั้งเวลาส่งอัตโนมัติทุกเย็นผ่าน Cron Job บน `cnppai.com`

---

## 2. ขั้นตอนตั้งค่าใน LINE Developers Console
1. เข้าไปที่ [https://developers.line.biz/console/](https://developers.line.biz/console/) → สร้าง **Messaging API Channel** (หรือเลือก Channel ที่มีอยู่)
2. ในแท็บ **Basic settings**: คัดลอก **Channel secret** → ใส่ใน `LINE_CHANNEL_SECRET`
3. ในแท็บ **Messaging API**:
   - กด Issue **Channel access token (long-lived)** → คัดลอกใส่ใน `LINE_CHANNEL_ACCESS_TOKEN`
   - ตั้งค่า **Webhook URL** เป็น:
     ```text
     https://โดเมนของคุณ/api/line/webhook
     ```
     *(เช่น `https://329new.cnppai.com/api/line/webhook` — ต้องเป็น HTTPS)*
   - เปิด **Use webhook** = ON
   - เปิด **Allow bot to join group chats** = ON (ใน LINE Official Account Manager)
   - ปิด **Auto-reply messages** เพื่อไม่ให้ข้อความตอบกลับอัตโนมัติชนกับบอท

---

## 3. ใส่ค่าในไฟล์ `.env` บนเซิร์ฟเวอร์ `cnppai.com`
```bash
nano /DATA/AppData/www/329new/.env
```
เพิ่มค่าเหล่านี้ลงไป:
```env
LINE_CHANNEL_SECRET="ใส่_Channel_Secret_ที่นี่"
LINE_CHANNEL_ACCESS_TOKEN="ใส่_Channel_Access_Token_ที่นี่"
LINE_SUMMARY_TARGET_ID=""
LINE_CRON_SECRET="ตั้งรหัสลับสุ่มสำหรับCron"
GEMINI_API_KEY=""
```
จากนั้นรีสตาร์ต PM2:
```bash
pm2 restart sports-329new --update-env
```

---

## 4. วิธีดึงรหัสกลุ่ม (`LINE_SUMMARY_TARGET_ID`)
1. เชิญ LINE Bot เข้าไปในกลุ่ม LINE ของคณะกรรมการ/ทีมเยาวชน
2. พิมพ์คำว่า **`รหัสกลุ่ม`** ในกลุ่ม LINE
3. บอทจะตอบกลับเป็นรหัสกลุ่ม (ขึ้นต้นด้วย `C...`)
4. นำรหัสนั้นไปใส่ใน `LINE_SUMMARY_TARGET_ID="C..."` ใน `.env` แล้วรัน `pm2 restart sports-329new --update-env`

---

## 5. ตั้งเวลาส่งสรุปรายวันเข้ากลุ่ม LINE อัตโนมัติ (ทุกวันเวลา 20:00 น.)
บนเซิร์ฟเวอร์ `cnppai.com` รันคำสั่ง `crontab -e` แล้วเพิ่มบรรทัดนี้:
```cron
0 20 * * * curl -s -X POST -H "x-cron-secret: ตั้งรหัสลับสุ่มสำหรับCron" -H "Content-Type: application/json" -d '{}' http://127.0.0.1:3290/api/line/daily-report >/dev/null 2>&1
```

---

## 6. คำสั่งที่ทีมงานพิมพ์ใช้ในกลุ่ม LINE ได้ทันที
| คำสั่ง / ตัวอย่างข้อความ | การทำงานของบอท |
|---|---|
| `ติดตั้งห้องน้ำจุดที่ 2 เสร็จแล้ว` | แยกเข้าภารกิจ `P1-18` อัตโนมัติและตอบยืนยัน |
| `P2-01 กางเต็นท์เสร็จแล้ว 6 จุด` | แยกเข้าภารกิจ `P2-01` ตามรหัสงานทันที |
| *(ส่งรูปภาพหรือไฟล์ PDF ต่อจากข้อความ)* | ดาวน์โหลดเก็บในเซิร์ฟเวอร์และแนบเป็นหลักฐานเข้าภารกิจล่าสุดทันที |
| `สรุปวันนี้` หรือ `รายงานวันนี้` | ตอบกลับรายงานสรุปความเคลื่อนไหววันนี้ทั้งหมดพร้อม % โครงการ |
| `รหัสกลุ่ม` | แสดง Group ID สำหรับตั้งค่าส่งสรุปรายวัน |
| `วิธีใช้` | แสดงคู่มือสั้นๆ ในแชท |
