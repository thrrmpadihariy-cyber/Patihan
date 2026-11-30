# Cut-In Flash (D&D 5e) — Foundry VTT v13–v14

คัตอินเต็มจอเมื่อ **ติดคริติคอล / ร่ายเวทระดับสูง / ใช้ท่าประจำตัว**

## ติดตั้ง
แตก zip แล้ววางโฟลเดอร์ `cut-in-5e` ไว้ใน `Data/modules/` ของ Foundry
(เปิด Foundry → Configuration → ดู User Data Path) จากนั้นเปิดโมดูลในโลก D&D 5e

## วิธีใช้
1. เปิดชีทตัวละคร กดปุ่มสายฟ้า ⚡ ที่หัวหน้าต่าง
2. เลือกรูป ปรับสไตล์ สี ซูม ตำแหน่ง แล้วกด **ดูตัวอย่าง** ก่อนบันทึก
3. ติ๊กไอเทมที่ต้องการให้เป็น "ท่าประจำตัว"
4. ตั้งค่ารวม (เลเวลเวทขั้นต่ำ, คูลดาวน์, เสียง ฯลฯ) ที่ Settings → Module Settings

ผู้เล่นตั้งค่าได้เฉพาะตัวละครที่ตัวเองเป็น Owner

## สไตล์
Slash · Burst · Banner · Ring · Glitch (ทุกสไตล์มีเส้นแสง 3D)

## มาโคร
```js
const actor = canvas.tokens.controlled[0]?.actor;
const api = game.modules.get("cut-in-5e").api;
api.play({ actor, kicker: "Signature move", title: "Eldritch Blast" });       // เฉพาะเครื่องเรา
api.playForAll({ actor, kicker: "Signature move", title: "Eldritch Blast" }); // ทุกเครื่อง
```

## ถ้าทริกเกอร์ไม่ขึ้น
เปิด Settings → "โหมดดีบัก" แล้วดู Console (F12) จะเห็น flags ของข้อความแชต
ฟังก์ชันตรวจจับอยู่ใน `scripts/main.js` (`detect`, `findItem`) ปรับชื่อ flag ให้ตรงกับ dnd5e เวอร์ชันของคุณได้

## หมายเหตุ
- โมดูลนี้ไม่มีรูปในตัว ใช้รูปที่คุณมีสิทธิ์ใช้งานเท่านั้น
- เวทที่ร่ายด้วยเลเวลสูงกว่า (upcast) ยังใช้เลเวลพื้นฐานของเวทในการเทียบ
