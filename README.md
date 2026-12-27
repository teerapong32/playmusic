# PLAYMUSIC

ระบบเปิดเพลงจาก YouTube พร้อมคิวเพลงร่วมกันและรีโมตควบคุมผ่าน QR Code ใช้งานผ่านเว็บ รองรับจอคอมพิวเตอร์และมือถือ พัฒนาด้วย Next.js 15, React 19, Tailwind CSS และ Supabase Realtime

Repository: https://github.com/teerapong32/playmusic

## ให้ ChatGPT ติดตั้งโปรเจกต์นี้ให้โดยอัตโนมัติ

หากคุณนำ Repository นี้มาให้ ChatGPT ช่วยติดตั้ง ให้ทำตามนี้:

1. เชื่อมต่อแอป **GitHub**, **Vercel** และ **Supabase** กับ ChatGPT จากเมนูแอป/การเชื่อมต่อ
2. อนุญาตสิทธิ์เข้าถึง Repository และ Project ที่ต้องการใช้
3. ส่ง URL Repository นี้: https://github.com/teerapong32/playmusic
4. คัดลอก Prompt ด้านล่างไปวางในแชต
5. ให้ ChatGPT ตรวจสอบและจัดการฐานข้อมูล Supabase โดยตรงผ่านการเชื่อมต่อที่ได้รับอนุญาต รวมถึงตรวจ schema และรัน SQL หากเครื่องมือรองรับ
6. หากไม่มีสิทธิ์หรือเครื่องมือสำหรับดำเนินการบางขั้นตอน ให้ ChatGPT แจ้งเฉพาะขั้นตอนที่ผู้ใช้ต้องยืนยันหรือทำเอง
7. ห้ามวาง Service Role Key, รหัสผ่าน หรือ Token ลับลงใน README, GitHub หรือข้อความสาธารณะ

### Prompt สำหรับ ChatGPT (คัดลอกทั้งหมด)

```text
คุณคือวิศวกร Full-stack และ DevOps ที่ได้รับมอบหมายให้ติดตั้ง Repository นี้ให้ใช้งานจริง:

Repository: https://github.com/teerapong32/playmusic

เป้าหมาย:
- ตรวจสอบและทำความเข้าใจโค้ดใน Repository ก่อนเริ่ม
- เชื่อมต่อ GitHub Repository นี้กับ Vercel
- สร้างหรือเลือก Supabase Project และตั้งค่าฐานข้อมูลให้ตรงกับโค้ด
- ตั้งค่า Environment Variables อย่างปลอดภัย
- Deploy ขึ้น Vercel และตรวจสอบการทำงานจริง
- ทำทุกขั้นตอนที่เครื่องมือและสิทธิ์ที่เชื่อมต่ออนุญาตให้ทำได้ อย่าหยุดเพียงการเขียนคู่มือ
- ต้องเชื่อมต่อ Supabase ผ่านแอป Supabase ของ ChatGPT เพื่อให้สามารถตรวจสอบและจัดการฐานข้อมูลจริงได้ ไม่ใช่เพียงสร้างไฟล์ SQL ไว้ให้ผู้ใช้
- หากยังไม่ได้เชื่อมต่อ Supabase ให้แนะนำผู้ใช้เชื่อมต่อก่อน แล้วทำงานต่อเมื่อการเชื่อมต่อพร้อม

กติกาความปลอดภัย:
1. ห้ามเปิดเผยหรือพิมพ์ Secret, Access Token, Service Role Key, รหัสผ่าน หรือ Private Key ในคำตอบ, commit, source code หรือ log
2. ห้ามใช้ SUPABASE_SERVICE_ROLE_KEY ในฝั่ง Browser หรือ Environment Variable ที่ขึ้นต้นด้วย NEXT_PUBLIC_
3. ใช้ Supabase Publishable Key หรือ anon key เฉพาะกับการทำงานฝั่ง client ตามโครงสร้างปัจจุบัน
4. ก่อนสร้างทรัพยากรที่มีค่าใช้จ่าย เปลี่ยนแผน ลบฐานข้อมูล ลบโปรเจกต์ หรือเขียนทับข้อมูลเดิม ต้องขออนุญาตก่อน
5. ห้ามสร้าง Supabase Project หรือ Vercel Project ซ้ำ หากพบโปรเจกต์ที่เชื่อมกับ Repository/ระบบนี้อยู่แล้ว ให้ตรวจสอบและใช้ของเดิมเมื่อเหมาะสม
6. ห้ามสมมติว่าการตั้งค่าหรือ Deploy สำเร็จ ต้องตรวจสอบผลจากเครื่องมือจริงก่อนรายงาน

ลำดับงานที่ต้องทำ:

A. ตรวจ Repository
- ตรวจ README, package.json, โครงสร้าง app/components/lib และไฟล์ SQL ทั้งหมด
- ตรวจชื่อ Environment Variables ที่โค้ดใช้งานจริงด้วยการค้นหา process.env
- ตรวจคำสั่ง build, TypeScript และ dependency
- ตรวจว่า database/schema.sql สอดคล้องกับฟิลด์ที่โค้ดเรียกใช้ โดยเฉพาะ music_rooms.play_mode, music_rooms และ music_queue
- หากพบความไม่ตรงกัน ให้แก้ไขโค้ดหรือ SQL อย่างมีเหตุผล และ commit กลับ branch ที่เหมาะสม
- อย่าเพิ่ม API Key ที่โค้ดไม่ได้ใช้งานจริง

B. ตั้งค่า Supabase
- ตรวจว่ามี Supabase Project ที่ผู้ใช้ตั้งใจใช้แล้วหรือไม่
- ถ้ามี ให้ใช้ Project เดิม ห้ามสร้างใหม่โดยไม่จำเป็น
- ถ้ายังไม่มี ให้สร้าง Project ใหม่เฉพาะเมื่อผู้ใช้อนุญาตและเลือก Organization/Region/ชื่อ Project แล้ว
- ใช้ SQL จาก database/schema.sql เป็นแหล่งอ้างอิงหลัก
- ใช้ Supabase integration ที่เชื่อมต่ออยู่เพื่อตรวจสอบ Organization และ Project ที่มีอยู่ก่อน โดยยืนยัน Project ให้ตรงกับ URL/โปรเจกต์ที่ผู้ใช้ต้องการ ห้ามเลือกจากการคาดเดา
- ตรวจ schema, ตาราง, columns, indexes, constraints, RLS policies, grants และ Realtime publication จากฐานข้อมูลจริงก่อนแก้ไข
- เปรียบเทียบฐานข้อมูลจริงกับ database/schema.sql แล้วจัดทำ migration ที่ปลอดภัยและไม่ทำลายข้อมูลเดิม
- ใช้ Supabase integration รัน SQL หรือสร้าง/ใช้ migration กับ Project จริงได้เมื่อเครื่องมือและสิทธิ์รองรับ จากนั้นตรวจผลด้วยการ query schema และทดสอบการอ่าน/เขียนที่จำเป็น
- ถ้าต้องเพิ่ม/เปลี่ยน/ลบคอลัมน์หรือข้อมูลที่อาจกระทบระบบเดิม ให้สำรอง/ประเมินผลกระทบและขออนุญาตก่อนดำเนินการ
- หากไม่มีเครื่องมือรัน SQL หรือสิทธิ์ไม่เพียงพอ ให้บอกข้อจำกัดอย่างตรงไปตรงมา และแสดงขั้นตอนที่ผู้ใช้ต้องทำ: เปิด Supabase Dashboard > SQL Editor > New query, วาง SQL/migration ที่เตรียมไว้ แล้วกด Run จากนั้น ChatGPT ต้องกลับมาตรวจสอบผลผ่าน Integration เมื่อเชื่อมต่อได้ หรือให้ผู้ใช้ยืนยันผล
- ต้องตรวจว่ามีตาราง public.music_rooms และ public.music_queue
- ตรวจว่ามีคอลัมน์ที่โค้ดใช้ รวมถึง play_mode, current_video_id, current_title, current_channel, current_thumbnail, current_requested_by, is_playing, position_seconds และ updated_at
- ตรวจ RLS Policies, GRANT และ Supabase Realtime publication สำหรับทั้งสองตาราง
- ถ้าแก้ schema แล้วให้แจ้งว่าต้องรัน SQL อีกครั้ง และตรวจ schema cache หลังทำเสร็จ
- อย่าแสดงหรือขอให้ผู้ใช้ส่ง Service Role Key ในแชต

C. ตั้งค่า Environment Variables
ตั้งค่าทั้ง Production, Preview และ Development ตามความเหมาะสม:
- NEXT_PUBLIC_SUPABASE_URL = Project URL ของ Supabase
- NEXT_PUBLIC_SUPABASE_ANON_KEY = Publishable Key หรือ anon public key ของ Supabase

ใช้ชื่อจาก .env.example และตรวจชื่อที่โค้ดเรียกใช้งานจริงอีกครั้ง
- ห้ามตั้ง YOUTUBE_API_KEY หากโค้ดเวอร์ชันนี้ไม่ได้ใช้งาน
- ห้ามใส่เครื่องหมายอัญประกาศเกินจำเป็นหรือเว้นวรรคหัวท้ายค่า
- หาก ChatGPT ไม่มีสิทธิ์อ่านค่า key จาก Supabase ให้ขอผู้ใช้กรอกผ่านช่อง Environment Variables ของ Vercel หรือหน้าต่างเชื่อมต่อที่ปลอดภัยเท่านั้น
- ห้าม echo ค่า Secret กลับในผลลัพธ์

D. เชื่อม GitHub กับ Vercel
- ตรวจบัญชีและ Team ใน Vercel ก่อน
- ตรวจว่ามี Project ที่เชื่อมกับ teerapong32/playmusic อยู่แล้วหรือไม่
- หากยังไม่มี ให้สร้าง Vercel Project โดยเชื่อมกับ Repository teerapong32/playmusic
- ใช้ Production Branch เป็น main
- Framework: Next.js (ให้ Vercel ตรวจจับอัตโนมัติ)
- Root Directory: ./
- Install Command: npm install (หรือค่ามาตรฐานที่เข้ากับ lockfile)
- Build Command: npm run build
- Output Directory: ใช้ค่าเริ่มต้นของ Next.js
- เพิ่ม Environment Variables ที่จำเป็นให้ครบทุก Environment
- อย่าสร้าง Deployment แยกที่ไม่ได้เชื่อม GitHub หากสามารถเชื่อม Git ได้

E. Build และ Deploy
- ตรวจ package.json และ lockfile ก่อนเลือก package manager
- รันหรือสั่ง Vercel Build ให้เสร็จ
- หาก Build ล้มเหลว ให้อ่าน log หาสาเหตุ แก้ไข source code แล้ว commit และรอ deploy ใหม่
- อย่ารายงานว่า Deploy สำเร็จหากสถานะยัง QUEUED, BUILDING, ERROR หรือ CANCELED
- เมื่อ READY ให้เปิด URL ตรวจหน้าเว็บและตรวจ Runtime Logs ถ้ามีปัญหา

F. ทดสอบการทำงานหลัง Deploy
ตรวจรายการต่อไปนี้:
1. หน้าแรกเปิดได้ ไม่มีหน้า Error
2. สร้างห้องเพลงได้
3. เปิดห้องหลักและสร้าง QR/ลิงก์รีโมตได้
4. เปิดลิงก์รีโมตจากอีกอุปกรณ์และเห็นห้องเดียวกัน
5. ค้นหาเพลง YouTube ได้
6. เพิ่มเพลงเข้าคิวได้ โดยเพลงแรกต้องเข้าคิวตาม logic ของแอป
7. ข้อมูลคิวอัปเดตข้ามอุปกรณ์ผ่าน Supabase Realtime
8. Player เปิดเพลงและควบคุมเล่น/หยุด/เพลงถัดไปได้ตามข้อจำกัดของ YouTube
9. ตรวจการลบห้องและการล้างคิวตามนโยบายฐานข้อมูล
10. ทดสอบทั้ง Desktop และ Mobile เท่าที่เครื่องมือรองรับ

ข้อจำกัดที่ต้องแจ้งผู้ใช้:
- YouTube อาจบล็อก Autoplay ที่มีเสียงจนกว่าผู้ใช้จะกดเล่นเอง
- การเล่นเบื้องหลัง/Picture-in-Picture ขึ้นกับระบบปฏิบัติการ เบราว์เซอร์ และข้อจำกัดของ YouTube ไม่สามารถรับประกันทุกเครื่องได้
- Schema ปัจจุบันเป็น MVP ที่เปิดสิทธิ์ anon สำหรับการทดสอบหลายอุปกรณ์ ผู้ที่มีลิงก์ห้องอาจอ่าน/แก้ไขข้อมูลได้ ต้องพัฒนาระบบยืนยันตัวตนและจำกัดสิทธิ์ก่อนเปิดใช้กับข้อมูลที่เป็นส่วนตัวหรือระบบสาธารณะขนาดใหญ่

รายงานผลสุดท้ายเป็นภาษาไทย โดยระบุ:
- Repository และ Branch ที่ใช้งาน
- Supabase Project URL (แสดงเฉพาะ URL ได้ ห้ามแสดง Key)
- ตารางและคอลัมน์ที่ตรวจพบ
- Environment Variables ที่ตั้งครบหรือยัง (แสดงเฉพาะชื่อ ห้ามแสดงค่า)
- Vercel Project และ Production URL
- Deployment ID/Commit SHA และสถานะจริง
- รายการทดสอบที่ผ่าน/ไม่ผ่าน
- ขั้นตอนที่ผู้ใช้ยังต้องทำเอง พร้อมเหตุผล
- ปัญหาที่ยังเหลือและข้อจำกัด

เริ่มจากตรวจสอบสถานะปัจจุบันก่อน แล้วลงมือทำต่อเนื่องจนถึงจุดที่ต้องขอสิทธิ์หรือข้อมูลจากผู้ใช้จริง ๆ อย่าถามซ้ำในสิ่งที่ตรวจสอบจาก Repository หรือบัญชีที่เชื่อมต่อได้แล้ว
```

## คุณสมบัติหลัก

- ค้นหาเพลงจาก YouTube
- เพิ่มเพลงลงคิวและเล่นตามลำดับ
- สร้างห้องเพลงและแชร์ QR Code/ลิงก์ให้มือถือ
- รีโมตควบคุมเล่น/หยุด ข้ามเพลง และจัดการคิว
- หน้าจอ Player แยกจากหน้าควบคุม
- ซิงก์ข้อมูลห้องและคิวระหว่างอุปกรณ์ด้วย Supabase Realtime
- รองรับ Desktop และ Mobile

## สิ่งที่ต้องมี

- บัญชี GitHub สำหรับเก็บ Repository และเชื่อมต่อแอป GitHub กับ ChatGPT
- บัญชี Supabase และเชื่อมต่อแอป Supabase กับ ChatGPT เพื่อให้ AI ตรวจสอบ/จัดการฐานข้อมูลจริงได้
- บัญชี Vercel และเชื่อมต่อแอป Vercel กับ ChatGPT เพื่อจัดการ Environment Variables และ Deploy
- ผู้ใช้ต้องอนุมัติการเข้าถึงบัญชีและการเปลี่ยนแปลงที่มีผลกระทบตามที่ระบบร้องขอ
- หากไม่มีการเชื่อมต่อ Supabase หรือสิทธิ์รัน SQL, ChatGPT จะเตรียม SQL และแนะนำให้ผู้ใช้รันใน Dashboard เอง แต่จะไม่กล่าวอ้างว่าเชื่อมต่อฐานข้อมูลสำเร็จ

## ติดตั้งด้วยตนเอง

### 1. เตรียม Supabase

1. เข้า https://supabase.com/dashboard
2. สร้าง Project ใหม่ หรือเลือก Project ที่ต้องการใช้
3. รอให้ Project พร้อมใช้งาน
4. เปิดเมนู **SQL Editor**
5. เลือก **New query**
6. เปิดไฟล์ [database/schema.sql](database/schema.sql) ใน Repository แล้วคัดลอก SQL ทั้งหมดไปวาง
7. กด **Run**
8. ตรวจในเมนู **Table Editor** ว่ามีตาราง:
   - `public.music_rooms`
   - `public.music_queue`
9. ตรวจว่าตาราง `music_rooms` มีคอลัมน์ `play_mode` และตารางทั้งสองเปิดใช้งาน Realtime

หากมีการอัปเดตไฟล์ SQL ใน Repository ให้นำ SQL เวอร์ชันล่าสุดไปรันซ้ำได้ เพราะสคริปต์ใช้ `IF NOT EXISTS` และปรับ Policies แบบลบแล้วสร้างใหม่

### 2. คัดลอกข้อมูล Supabase

ใน Supabase Dashboard ไปที่ **Project Settings > API** (ชื่อเมนูอาจเปลี่ยนตามหน้าตา Dashboard) แล้วเตรียมค่า:

| ชื่อตัวแปร | ค่าที่ต้องนำมาใส่ |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL เช่น `https://YOUR_PROJECT_REF.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable key หรือ anon public key |

**ข้อควรระวัง:** ใช้เฉพาะ Publishable/anon public key ตามที่แอปต้องการ ห้ามนำ Secret key หรือ Service Role key มาใส่ตัวแปร `NEXT_PUBLIC_` เพราะค่าดังกล่าวจะถูกส่งไปยัง Browser

### 3. ตั้งค่าในเครื่องเพื่อพัฒนา

คัดลอกไฟล์ตัวอย่าง:

```bash
cp .env.example .env.local
```

จากนั้นแก้ `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
```

ติดตั้งและเริ่มระบบ:

```bash
npm install
npm run dev
```

เปิด http://localhost:3000

สำหรับ Windows สามารถคัดลอก `.env.example` เป็น `.env.local` ผ่าน File Explorer แล้วแก้ไขด้วยโปรแกรม Text Editor ได้

### 4. Deploy บน Vercel

1. เข้า https://vercel.com/dashboard
2. เลือก **Add New > Project**
3. Import Git Repository `teerapong32/playmusic`
4. เลือก Branch `main`
5. Framework Preset เลือก Next.js (ปกติ Vercel ตรวจจับให้อัตโนมัติ)
6. Root Directory ใช้ `./`
7. เปิด **Environment Variables** แล้วเพิ่ม:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
8. เพิ่มค่าให้ครบ Environment ที่ต้องการใช้ ได้แก่ Production, Preview และ Development
9. กด **Deploy**
10. รอ Build จนสถานะเป็น **Ready** แล้วเปิด Production URL ทดสอบ

ทุกครั้งที่ Push Commit ไปยัง Branch ที่เชื่อมต่อ Vercel ระบบจะสร้าง Deployment ใหม่ตามการตั้งค่า Git Integration

### 5. ตรวจสอบหลังติดตั้ง

- เปิดหน้าแรกได้
- สร้างห้องเพลงได้
- เปิดหน้ารีโมตจาก QR Code ได้
- ค้นหาและเพิ่มเพลงเข้าคิวได้
- คิวเพลงซิงก์ระหว่างอุปกรณ์
- Player เปิดเพลงได้หลังผู้ใช้กดอนุญาตการเล่นตามข้อจำกัดของ Browser/YouTube

## Environment Variables

ไฟล์ตัวอย่างอยู่ที่ [.env.example](.env.example)

| Variable | จำเป็น | ใช้ทำอะไร |
|---|---:|---|
| `NEXT_PUBLIC_SUPABASE_URL` | ใช่ | URL ของ Supabase Project |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ใช่ | Public/anon key สำหรับ Supabase Client |

เวอร์ชันปัจจุบันค้นหาวิดีโอผ่าน Route ภายในแอปที่เรียกหน้า Search ของ YouTube จึง **ไม่ต้องตั้ง `YOUTUBE_API_KEY`** เว้นแต่จะมีการเปลี่ยนโค้ดไปใช้ YouTube Data API ในอนาคต

## โครงสร้างฐานข้อมูล

### `music_rooms`
เก็บข้อมูลห้องเพลงและเพลงที่กำลังเล่น เช่น ชื่อห้อง แนวเพลง โหมดปกติ/คาราโอเกะ วิดีโอปัจจุบัน สถานะการเล่น และเวลาที่อัปเดต

### `music_queue`
เก็บรายการเพลงที่รอเล่น โดยเชื่อมกับห้องผ่าน `room_id` และลบรายการเมื่อถูกนำไปเล่นตามลำดับ

ไฟล์ SQL หลัก: [database/schema.sql](database/schema.sql)

## ความปลอดภัยและข้อจำกัด

- Schema ที่ให้มาเป็นการตั้งค่า MVP เพื่อให้ผู้ใช้หลายอุปกรณ์ทดสอบผ่านลิงก์ห้องได้สะดวก โดย Policies อนุญาตให้บทบาท `anon` อ่าน/สร้าง/แก้ไขข้อมูลห้องและคิวได้
- ผู้ที่มีลิงก์ห้องอาจเข้าถึงหรือแก้ไขข้อมูลในห้องได้ อย่าใช้เก็บข้อมูลลับ
- ก่อนเปิดบริการสาธารณะจริง ควรเพิ่มระบบ Authentication, การเป็นสมาชิกห้อง, การตรวจสิทธิ์รายห้อง, Rate Limiting และนโยบาย RLS ที่จำกัดสิทธิ์
- ห้ามใส่ Service Role Key ใน Browser หรือ Repository
- YouTube อาจปิดกั้น Autoplay ที่มีเสียงจนกว่าผู้ใช้จะกดเล่น
- การเล่นเบื้องหลังและ Picture-in-Picture ขึ้นอยู่กับอุปกรณ์ ระบบปฏิบัติการ เบราว์เซอร์ และข้อกำหนดของ YouTube จึงไม่สามารถรับประกันได้ทุกเครื่อง

## การแก้ปัญหาเบื้องต้น

**แจ้งว่า Supabase ยังไม่ได้ตั้งค่า**
- ตรวจชื่อ Environment Variables ให้ตรงทุกตัว
- ตรวจว่าได้เพิ่มค่าทั้งใน Vercel Production และ Preview ตามที่ต้องการ
- หลังแก้ Environment Variables ต้อง Deploy ใหม่

**ไม่พบตาราง `music_rooms` หรือ `music_queue`**
- เปิด Supabase SQL Editor และรัน [database/schema.sql](database/schema.sql) อีกครั้ง
- ตรวจใน Table Editor ว่าตารางอยู่ใน Schema `public`

**ไม่พบคอลัมน์ `play_mode`**
- ใช้ SQL เวอร์ชันล่าสุดจาก `database/schema.sql` แล้วกด Run
- หาก API ยังใช้ Schema Cache เก่า ให้รอสักครู่แล้ว Reload หน้า หรือสั่ง `NOTIFY pgrst, 'reload schema';` ใน SQL Editor

**รีโมตไม่อัปเดต**
- ตรวจว่าเปิด Realtime ให้ตาราง `music_rooms` และ `music_queue`
- ตรวจ RLS Policies และการเชื่อมต่อ Supabase

**ค้นหา YouTube ไม่ได้**
- ตรวจ Runtime Logs ของ Vercel
- การดึงผลค้นหาจาก YouTube อาจเปลี่ยนแปลงหรือถูกจำกัดจากฝั่ง YouTube ได้

## ผู้พัฒนา

**พัฒนาโดย: ครบเครื่องเรื่องไอที**
