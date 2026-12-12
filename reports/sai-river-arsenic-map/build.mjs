import { readFileSync, writeFileSync } from "node:fs";

const dir = new URL(".", import.meta.url);
const rivers = JSON.parse(readFileSync(new URL("rivers.json", dir), "utf8"));
const template = readFileSync(new URL("template.html", dir), "utf8");

const STD = 0.01;

const readings = [
  { round: "1–5 ก.ย. 2568", sa: [0.024, 0.026, 0.022], src: "https://www.thaipbs.or.th/news/content/357226" },
  { round: "รอบ 18 · 27 เม.ย.–1 พ.ค. 2569", sa: [0.016, 0.016, 0.016], src: "https://www.thaipbs.or.th/news/content/506386" },
  { round: "รอบ 19 · 19–22 พ.ค. 2569", sa: [0.041, 0.037, 0.039], src: "https://www.thaipbs.or.th/news/content/507107" },
  { round: "รอบ 20 · 15–19 มิ.ย. 2569", sa: [0.023, 0.022, 0.018], src: "https://www.thansettakij.com/sustainable/environment/663745" },
  { round: "รอบ 22 · 3–7 ส.ค. 2569", sa: [0.284, 0.208, 0.184], src: "https://lannernews.com/21092569-01/" },
  { round: "รอบ 23 · 26–30 ก.ย. 2569", sa: [0.017, 0.013, 0.012], src: "https://www.bangkokbiznews.com/news/news-update/1258508" },
];

const KK = ["KK01", "KK02", "KK05", "KK07"];
const kokReadings = [
  { round: "1–5 ก.ย. 2568", kk: {}, other: "KK09 0.011 · KK13 0.011", src: "https://www.thaipbs.or.th/news/content/357226" },
  { round: "รอบ 18 · 27 เม.ย.–1 พ.ค. 2569", kk: { KK01: 0.011, KK02: 0.012, KK05: 0.011 }, other: "", src: "https://www.thaipbs.or.th/news/content/506386" },
  { round: "รอบ 19 · 19–22 พ.ค. 2569", kk: { KK01: 0.012, KK02: 0.013, KK05: 0.013, KK07: 0.011 }, other: "", src: "https://www.thaipbs.or.th/news/content/507107" },
  { round: "รอบ 20 · 15–19 มิ.ย. 2569", kk: { KK01: 0.019, KK02: 0.019, KK05: 0.015, KK07: 0.015 }, other: "KK09 0.012 · KK11 0.012 · KK12 0.011", src: "https://www.thansettakij.com/sustainable/environment/663745" },
  { round: "รอบ 22 · 3–7 ส.ค. 2569", kk: { KK01: 0.011, KK02: 0.011, KK05: 0.013, KK07: 0.013 }, other: "KK10 0.013 · KK11 0.011", src: "https://lannernews.com/21092569-01/" },
  { round: "รอบ 23 · 26–30 ก.ย. 2569", kk: {}, other: "ทุกจุดอยู่ในมาตรฐาน", src: "https://www.bangkokbiznews.com/news/news-update/1258508" },
];

const N = {
  S01: { t: "นอภ.แม่สาย เร่งสอบเหมืองแร่ฝั่งพม่า ปล่อยน้ำเสียลงแม่น้ำสาย ชาวบ้านผวาสารพิษ", p: "ไทยโพสต์", d: "31 ม.ค. 2567", u: "https://www.thaipost.net/district-news/526978/", i: "https://storage-wp.thaipost.net/2024/01/%E0%B8%99%E0%B9%89%E0%B8%B3%E0%B8%AA%E0%B8%B2%E0%B8%A22.jpg", s: "แม่น้ำสายขุ่นขาวผิดปกติ นายอำเภอสั่งตรวจสอบ แหล่งข่าวชี้เหมืองทองและแมงกานีสในเมืองสาดปล่อยน้ำล้างแร่ลงลำน้ำโดยไม่มีบ่อพัก" },
  S02: { t: "สท. โวยรัฐไม่จริงจังแก้ 'แม่น้ำสาย' ขุ่นขาว คาดเหตุขยายเหมืองทองคำฝั่งพม่า", p: "ไทยโพสต์", d: "9 มี.ค. 2567", u: "https://www.thaipost.net/district-news/549326/", i: "https://storage-wp.thaipost.net/2024/03/%E0%B9%80%E0%B8%AB%E0%B8%A1%E0%B8%B7%E0%B8%AD%E0%B8%87%E0%B8%97%E0%B8%AD%E0%B8%87%E0%B8%99%E0%B9%89%E0%B8%B3%E0%B8%AA%E0%B8%B2%E0%B8%A25.jpg", s: "มูลนิธิสิทธิมนุษยชนไทใหญ่ใช้ภาพแผนที่ชี้ว่าน้ำสายขุ่นขาวมาจากการขยายเหมืองทองในเขตอิทธิพลกองทัพว้า" },
  S03: { t: "How Myanmar's gold rush threatens international rivers", p: "Dialogue Earth", d: "1 พ.ค. 2568", u: "https://dialogue.earth/en/nature/how-myanmars-gold-rush-threatens-international-rivers/", i: "https://dialogue.earth/content/uploads/2025/05/20250430_Myanmar-Loi-Kham-mountain-gold-mines_ShanStateFarmersNetwork-1-e1746112096171.jpg", s: "รายงานเชิงลึกระบุกลุ่มเหมืองทองไร้การกำกับเรียงตัวสองฝั่งแม่น้ำสายยาวกว่า 5 กม. ที่เมืองกาน ไม่มีบ่อเก็บกากแร่" },
  S05: { t: "วิกฤตแม่สายจมกองมลพิษ! ลำน้ำสายแดงเข้ม-ปนเปื้อนสารหนูพุ่งสูง 28 เท่า", p: "PPTV HD36", d: "9 พ.ย. 2569", u: "https://www.pptvhd36.com/news/%E0%B8%AA%E0%B8%B8%E0%B8%82%E0%B8%A0%E0%B8%B2%E0%B8%9E/286742", i: "https://img.pptvhd36.com/thumbor/2026/11/09/news-4599ef4.jpg", s: "น้ำสายเปลี่ยนเป็นสีแดงเข้ม ชาวแม่สายกังวลการสะสมในดิน น้ำบาดาล และพืชผล (สาเหตุเป็นความเห็นชาวบ้าน ไม่ใช่ผลพิสูจน์)" },
  S06: { t: "ผงะ! พบสารหนูในน้ำบ่อขุดแม่สายสูงลิ่ว ชาวบ้านใช้อุปโภคในครัวเรือน-ผื่นขึ้นตามตัว", p: "แนวหน้า", d: "29 พ.ค. 2568", u: "https://www.naewna.com/likesara/887986", i: "https://static.naewna.com/uploads/news/source/887986.jpg", s: "นักวิชาการ ม.แม่ฟ้าหลวง ใช้ชุดตรวจภาคสนามที่หัวฝาย พบ 0.12 มก./ล. ในแม่น้ำ และ 0.10 มก./ล. ในบ่อน้ำตื้นห่างแม่น้ำราว 100 ม. (ไม่ใช่ผลแล็บ) ส่วนน้ำประปาครัวเรือนไม่เกินเกณฑ์" },
  S07: { t: "วิกฤตน้ำแม่สาย! สารหนูเกินมาตรฐาน ผู้ว่าฯ กางแผน 3 เฟสรับมือ", p: "PPTV HD36", d: "8 พ.ย. 2569", u: "https://www.pptvhd36.com/news/%E0%B8%AA%E0%B8%B1%E0%B8%87%E0%B8%84%E0%B8%A1/286723", i: "https://img.pptvhd36.com/thumbor/2026/11/08/news-4c8e42c.jpg", s: "ผู้ว่าฯ เชียงรายลงตรวจจุดสูบน้ำดิบของ กปภ.แม่สาย หลังกระทบการผลิตประปา 14 หมู่บ้าน ประกาศแผน 3 ระยะหาแหล่งน้ำดิบใหม่" },
  S08: { t: "สารหนูแม่น้ำสายยังเกินเกณฑ์ \"สุชาติ\"สั่ง คพ. เฝ้าระวัง", p: "โพสต์ทูเดย์", d: "10 พ.ย. 2569", u: "https://www.posttoday.com/smart-life/751743", i: "https://image.posttoday.com/uploads/images/md/2026/11/yrww1b7B32n8j4lhKmUj.webp", s: "กปภ.แม่สายหยุดผลิตน้ำ 5 พ.ย. แล้วกลับมาจ่าย 7 พ.ย. คัดกรองภาคสนามที่บ้านหัวฝาย 6 พ.ย. ได้ 0.25 มก./ล. น้ำดิบ กปภ. 7 พ.ย. 0.05 มก./ล." },
  S09: { t: "ผลตรวจน้ำครั้งที่ 22 'กก-สาย-รวก-โขง' พบสารหนูเกินมาตรฐาน 'สาย' พบตะกั่ว 3 จุด", p: "THE STANDARD", d: "19 ก.ย. 2569", u: "https://thestandard.co/thai-rivers-arsenic-lead/", i: "https://thestandard.co/wp-content/uploads/2026/09/thai-rivers-arsenic-lead-cover.jpg", s: "ผล คพ. รอบ 22 (3–7 ส.ค. 2569) แม่น้ำสายเกินมาตรฐานทั้งสารหนูและตะกั่วครบ 3 สถานี สูงสุดที่บ้านหัวฝาย 0.284 มก./ล." },
  S10: { t: "เชียงรายเตือนงดใช้ \"แม่น้ำสาย\" พบสารหนูสูง 28 เท่า ตะกั่วเกิน 5 เท่า", p: "Thai PBS", d: "2 ต.ค. 2569", u: "https://www.thaipbs.or.th/news/content/559058", i: "https://content-images.thaipbs.or.th/imgpx1/unsafe/rt:fill/el:1/s:1200:630/q:90/aHR0cHM6Ly9vbmVjbXMudGhhaXBicy5vci50aC9tZWRpYS9xdHloSlJqQ0p1QlpmNU0yWG1GbzVMTlNWMkVteVpza28zMFFvWmJFUWpaV2QzbFBKOFVjMEVWLmpwZw==.jpg", s: "จังหวัดเชียงรายขอให้งดใช้น้ำสายอุปโภคบริโภคและเลี่ยงกินสัตว์น้ำ เดินหน้าสถานีตรวจวัดอัตโนมัติ 24 ชั่วโมง" },
  S11: { t: "แกะรอยสารพิษ \"แม่น้ำสาย\" พบปนเปื้อนสารหนู สูงสุด 28 เท่า", p: "ไทยรัฐ", d: "16 พ.ย. 2569", u: "https://www.thairath.co.th/scoop/theissue/2972825", i: "https://static.thairath.co.th/media/dFQROr7oWzulq5Fa7HTLBRyjQRl4jpoIU4nL05U1Dc3zarzpzXpK6GYWHfAimlSkngn.jpg", s: "สกู๊ปอ้างข้อมูล ม.นเรศวร ตรวจ 22 รอบพบเกินมาตรฐานทุกครั้ง ราว 69% ของสารหนูมากับตะกอนแขวนลอย จึงพุ่งช่วงน้ำหลาก" },
  S12: { t: "ผลตรวจโรงผลิตน้ำกว่า 30 แห่ง ในเขตพื้นที่อำเภอแม่สาย ไม่พบสารหนูแต่อย่างใด", p: "ไทยรัฐ", d: "18 พ.ย. 2569", u: "https://www.thairath.co.th/news/local/2973213", i: "https://static.thairath.co.th/media/dFQROr7oWzulq5Fa7HTLqLKi7VGn1tkhp130b7XQOEAXroveeGCBfDe2qxTmnGwEOVx.jpg", s: "น้ำดื่มบรรจุภาชนะ น้ำในโรงเรียน น้ำแข็ง และน้ำบาดาลกว่า 30 จุดในแม่สายไม่พบสารหนูจากชุดตรวจภาคสนาม ขณะที่ตัวแม่น้ำยังเกินมาตรฐาน" },
  S13: { t: "เปิดเวทีรับฟังเสียงชาวแม่สาย หลังเผชิญสารพิษปนเปื้อนแม่น้ำกก", p: "ไทยโพสต์", d: "15 ก.ค. 2568", u: "https://www.thaipost.net/district-news/824647/", i: "https://storage-wp.thaipost.net/2025/07/956271.jpg", s: "นายกเทศมนตรีแม่สายระบุท้องถิ่นไม่มีศักยภาพตรวจน้ำเอง เกษตรกรผู้ใช้น้ำสายกังวลพืชผลปนเปื้อน" },
  S14: { t: "คพ.เปิดผลตรวจ \"แม่น้ำกก-สาย\" พบ \"สารหนู\" เกินเกณฑ์คุณภาพน้ำผิวดิน", p: "Thai PBS", d: "26 พ.ค. 2569", u: "https://www.thaipbs.or.th/news/content/506386", i: "https://content-images.thaipbs.or.th/imgpx1/unsafe/rt:fill/el:1/s:1200:630/q:90/aHR0cHM6Ly9vbmVjbXMudGhhaXBicy5vci50aC9tZWRpYS9xdHloSlJqQ0p1QW5WcklHTU1ZcGdrWDl4M1pKYmlpdm83YzZKSWtHUng1UnREU3oxbzY0VlN0LmpwZw==.jpg", s: "ผล คพ. รอบ 18 แม่น้ำสายทุกจุดสารหนูเกินมาตรฐาน (0.016 มก./ล.) และมีแมงกานีสเกินด้วย" },
  S15: { t: "แม่น้ำสาย น่าห่วง พบสารหนูปนเปื้อนทุกจุด - แม่น้ำกก ยังปลอดภัย", p: "กรุงเทพธุรกิจ", d: "29 ต.ค. 2569", u: "https://www.bangkokbiznews.com/news/news-update/1258508", i: "https://image.bangkokbiznews.com/uploads/images/md/2026/10/1Ald8bJBC2PDeLQcx2lQ.webp", s: "รอบ 23 (26–30 ก.ย. 2569) แม่น้ำสายยังเกินครบ 3 จุดแต่ลดลงมาก (0.017 / 0.013 / 0.012 มก./ล.)" },
  S16: { t: "กรมอนามัยเตือน 5 ตำบลแม่สาย เลี่ยงใช้น้ำในแม่น้ำ หลังพบสารหนูสูงสุด 0.28 มก./ลิตร", p: "โพสต์ทูเดย์", d: "2 ต.ค. 2569", u: "https://www.posttoday.com/smart-life/749807", i: "https://image.posttoday.com/uploads/images/md/2026/10/e37BVVkoYvMhoM4yuVG8.webp", s: "กรมอนามัยขอให้ประชาชน ต.แม่สาย โป่งผา ศรีเมืองชุม เวียงพางคำ และเกาะช้าง เลี่ยงใช้น้ำแม่น้ำโดยตรง" },
  S17: { t: "สธ.ลงพื้นที่ประเมินความเสี่ยง เหตุปนเปื้อนสารหนูแม่น้ำสาย ตรวจแล็บ 400 ตัวอย่าง", p: "Hfocus", d: "15 ต.ค. 2569", u: "https://www.hfocus.org/content/2026/10/39907", i: "https://www.hfocus.org/sites/default/files/styles/hfocus_super_cover/public/2026-10/sarhnuu1.jpg?itok=wdPnJM7G", s: "กรมควบคุมโรคคัดกรองสุขภาพกลุ่มเสี่ยงริมน้ำสาย เก็บปัสสาวะ 400 ตัวอย่างส่งตรวจสารหนู (เกาะช้าง 233 แม่สาย 167)" },
  S18: { t: "Arsenic contamination disrupts water supply to Chiang Rai villages", p: "The Nation", d: "9 พ.ย. 2569", u: "https://www.nationthailand.com/news/general/40073283", i: "https://media.nationthailand.com/uploads/images/md/2026/11/FY50d7sfDB8huyMjWLVD.webp", s: "การผลิตประปาแม่สายลดเหลือ 60% ก่อนฟื้นเป็นราว 80% กระทบ 14 หมู่บ้านใน ต.แม่สาย และเวียงพางคำ" },
  S19: { t: "วิกฤตสารหนูแม่น้ำสายพุ่ง 28 เท่า ซัด 2 หมื่นครัวเรือน", p: "โพสต์ทูเดย์", d: "17 พ.ย. 2569", u: "https://www.posttoday.com/politics/domestic/752073", i: "https://image.posttoday.com/uploads/images/md/2026/11/v0W1eEV6N6ZGiSpK1WtI.webp", s: "บทวิเคราะห์ระบุการหยุดจ่ายน้ำกระทบราว 2 หมื่นครัวเรือน" },
  S20: { t: "Myanmar-linked arsenic pollution prompts clean water scramble in Thailand", p: "Al Jazeera", d: "18 พ.ย. 2569", u: "https://www.aljazeera.com/news/2026/11/18/arsenic-pollution-linked-to-myanmar-mining-prompts-water-alert-in-thailand", i: "", s: "สื่อต่างประเทศรายงานรัฐบาลสั่งหาแหล่งน้ำทดแทน นักวิจัย ม.นเรศวร โยงตะกอนสารหนูกับเหมืองทองฝั่งเมียนมา" },
  S21: { t: "พ่อเมืองเชียงรายสั่ง \"งดใช้\" น้ำกก-น้ำสาย ยังพบ \"สารหนู\" ปนเปื้อน", p: "Thai PBS", d: "3 พ.ค. 2568", u: "https://www.thaipbs.or.th/news/content/351818", i: "https://content-images.thaipbs.or.th/imgpx1/unsafe/rt:fill/el:1/s:1200:630/q:90/aHR0cHM6Ly9vbmVjbXMudGhhaXBicy5vci50aC9tZWRpYS9xdHloSlJqQ0pyVnBjTzcxWTBNTGl0MFJDNmRVWmMxY3dxUVdkeUxkdExVVHl2bWV5U1FYYW5iLmpwZw==.jpg", s: "ม.แม่ฟ้าหลวง ตรวจอย่างไม่เป็นทางการที่ปากน้ำรวก พบ 0.19 มก./ล. (19 เท่า) ขณะที่ประปาแม่สายยังผ่านเกณฑ์" },
  S22: { t: "Mekong arsenic fears leave fishing boats idle and hit Chiang Rai pomelo sales", p: "The Nation", d: "29 พ.ย. 2569", u: "https://www.nationthailand.com/news/general/40074073", i: "https://media.nationthailand.com/uploads/images/md/2026/11/5FXcPdQmftsibUxuVQxy.webp", s: "เรือประมงบ้านห้วยลึกจอดนิ่งราวหนึ่งเดือนเพราะคนซื้อปลาหาย ชาวสวนส้มโอเวียงแก่นขายได้น้อยลง" },
  K01: { t: "Satellite imagery indicates rare earth mining in southern Mong Hsat only 25 kms from Thai border", p: "Shan Human Rights Foundation", d: "15 พ.ค. 2568", u: "https://shanhumanrights.org/?p=4148", i: "https://b4480535.assetcdn.net/2.0/4480535/wp-content/uploads/2025/05/RE-in-Shan.png?lossy=1&strip=1&webp=1", s: "ภาพดาวเทียมชี้ว่ามีเหมืองแรร์เอิร์ธสองฝั่งแม่น้ำกกในเมืองยอน เริ่มกลางปี 2566 และกลางปี 2567 ซ้ำเติมมลพิษเดิมจากเหมืองทอง" },
  K02: { t: "เตือนด่วน พบ \"สารหนู-สารตะกั่ว\" ในแม่น้ำกกเกินมาตรฐาน ห้ามใช้น้ำเด็ดขาด", p: "ฐานเศรษฐกิจ", d: "5 เม.ย. 2568", u: "https://www.thansettakij.com/general-news/624280", i: "https://medias.thansettakij.com/uploads/images/md/2025/04/AgsZNe9OleTgBMsy3hMa.webp", s: "ผลตรวจที่บ้านแก่งตุ้ม ต.ท่าตอน จุดแรกที่น้ำกกเข้าไทย พบสารหนู 0.026 มก./ล. และตะกั่ว 0.076 มก./ล. นายอำเภอเมืองเชียงรายเตือนงดสัมผัสและงดใช้น้ำกก" },
  K03: { t: "เร่งแก้ผลกระทบสารหนูแม่น้ำกก อ.แม่อาย จ.เชียงใหม่", p: "Thai PBS", d: "12 เม.ย. 2568", u: "https://thaipbs.or.th/news/content/351193", i: "https://content-images.thaipbs.or.th/imgpx1/unsafe/rt:fill/el:1/s:1200:630/q:90/aHR0cHM6Ly9vbmVjbXMudGhhaXBicy5vci50aC9tZWRpYS9xdHloSlJqQ0pyVnBjTXFIV1VlbXJvbG9jQnllU2Rjd3lIM1JuQnBxdGVqdzFWdlBpWGFGcmR6LmpwZw==.jpg", s: "ชาวท่าตอนและเยาวชนที่เคยลงเล่นน้ำกังวลว่าจะได้รับสารพิษ อยากให้ตรวจร่างกายเพิ่ม" },
  K04: { t: "ผลตรวจตะกอนหน้าดินแม่น้ำกก พบสารหนูโลหะหนักเกินค่ามาตรฐาน", p: "Thai PBS", d: "26 เม.ย. 2568", u: "https://www.thaipbs.or.th/news/content/351579", i: "https://content-images.thaipbs.or.th/imgpx1/unsafe/rt:fill/el:1/s:1200:630/q:90/aHR0cHM6Ly9vbmVjbXMudGhhaXBicy5vci50aC9tZWRpYS9xdHloSlJqQ0pyVnBjTzc1cmh4b2k1TTZkamRsWU9WWnc2Mmc5YlE3QWlOUkJhV3I1WDE2S01OLmpwZw==.jpg", s: "ตะกอนดิน 6 จุดตั้งแต่ชายแดนที่ท่าตอนถึงตัวเมืองเชียงราย มีสารหนูตั้งแต่ 33 มก./กก. ขึ้นไปทุกจุด" },
  K05: { t: "'สารหนู' ไม่ไหลกลับ เศรษฐกิจหลับใหล", p: "Thai PBS Decode", d: "20 มิ.ย. 2568", u: "https://www.thaipbs.or.th/decode/20250609-kok-river-myanmar-pollution", i: "https://files.wp.thaipbs.or.th/decode/2025/06/0001.png", s: "ผู้ประกอบการรีสอร์ตริมกกที่ท่าตอนและบ้านแก่งทรายมูลธุรกิจทรุดจากน้ำท่วมปี 2567 ต่อด้วยข่าวสารหนู นักท่องเที่ยวหาย" },
  K06: { t: "\"ฆ่า\" ตะกอน ...น้ำกกขุ่นทั้งปี ทำลายระบบนิเวศพันธุ์ปลา", p: "Thai PBS", d: "5 ก.ย. 2569", u: "https://www.thaipbs.or.th/news/content/557481", i: "https://content-images.thaipbs.or.th/imgpx1/unsafe/rt:fill/el:1/s:1200:630/q:90/aHR0cHM6Ly9vbmVjbXMudGhhaXBicy5vci50aC9tZWRpYS9xdHloSlJqQ0p1QXZXQXZ5Vk1XemE5ankyOWJ3TzRreEF5QXpCUEl4NGFVMDdjSE5jcEoyR005LmpwZw==.jpg", s: "ประมงพื้นบ้านท่าตอนบอกว่าน้ำกกไม่ใสอีกเลยเกือบสองปี ปลาหายไป จึงร่วมกันทำแผนที่แหล่งจับปลาเพื่อเรียกร้องการฟื้นฟู" },
  K07: { t: "เชียงใหม่เผยตรวจแม่น้ำกกยังพบสารหนูตกค้าง แต่ปลาสามารถนำไปปรุงสุกบริโภคได้ปกติ", p: "ผู้จัดการออนไลน์", d: "13 มิ.ย. 2568", u: "https://mgronline.com/local/detail/9680000055537", i: "https://mpics-cdn.mgronline.com/pics/Images/568000005620801.JPEG", s: "อ.แม่อาย มี 2 ตำบล 11 หมู่บ้าน กว่า 5,800 ครัวเรือนได้รับผลกระทบ ผลตรวจปลาและสัตว์น้ำอยู่ในเกณฑ์ปลอดภัยเมื่อปรุงสุก" },
  K08: { t: "พชภ. หวั่นสถานการณ์น้ำกกปนเปื้อนสารโลหะหนัก รุนแรงขยายวงกว้างเกินรับมือ", p: "ไทยโพสต์", d: "9 มี.ค. 2569", u: "https://www.thaipost.net/district-news/960171/", i: "https://storage-wp.thaipost.net/2026/03/8815184.jpg", s: "บ้านแควัวดำอยู่กับน้ำกกปนเปื้อนมาเกือบหนึ่งปี ผู้ใหญ่บ้านเล่าผลกระทบต่อชีวิตประจำวัน" },
  K10: { t: "รัฐบาลจ่อประกาศเขตควบคุมมลพิษแม่น้ำกก 150 กม. เตรียมหารือไทย-เมียนมา 25-26 พ.ย.", p: "Hfocus", d: "22 พ.ย. 2569", u: "https://www.hfocus.org/content/2026/11/40351", i: "https://www.hfocus.org/sites/default/files/styles/hfocus_super_cover/public/2026-11/0_12.jpg?itok=yeSVVQTu", s: "รัฐบาลเตรียมประกาศริมน้ำกกฝั่งไทยเป็นเขตควบคุมมลพิษ จุดนำร่องบ้านริมกกลดสารหนูในน้ำดิบจาก 0.069 เหลือ 0.0035 มก./ล." },
  K11: { t: "สืบ \"สารหนู\" ในคนลุ่มน้ำกก นักวิชาการเสนอแผนความเสี่ยง สุขภาพ-สิ่งแวดล้อม-เศรษฐกิจ", p: "Thai PBS", d: "8 มี.ค. 2569", u: "https://www.thaipbs.or.th/news/content/503075", i: "https://content-images.thaipbs.or.th/imgpx1/unsafe/rt:fill/el:1/s:1200:630/q:90/aHR0cHM6Ly9vbmVjbXMudGhhaXBicy5vci50aC9tZWRpYS9xdHloSlJqQ0pyWnFVaE92eXlkeVFDYXFEQURIY1ZpMXdQczYxeTJ2UzJNMmRkZ2RxT2xoQWcxLmpwZw==.jpg", s: "งานวิจัยพบสารหนูในเล็บชาวบ้านริมกก 16 จาก 90 คน นักวิชาการชี้ยังสรุปแหล่งรับสัมผัสไม่ได้" },
  K12: { t: "สงสารปลาติดเชื้อหนัก! สารหนู", p: "แนวหน้า", d: "11 มิ.ย. 2568", u: "https://www.naewna.com/likesara/890930", i: "https://static.naewna.com/uploads/news/source/890930.jpg", s: "สมาคมแม่น้ำเพื่อชีวิตเผยภาพปลาติดเชื้อที่ชาวประมงจับได้ ผลตรวจเนื้อปลาหลังฝายเชียงรายโดยกรมประมงพบสารหนู 0.013 มก./กก." },
  K13: { t: "'I don't know how much I've taken in': Toxic pollution threatens Kok River communities", p: "Reuters ผ่าน NST", d: "2 ธ.ค. 2569", u: "https://www.nst.com.my/amp/world/region/2026/12/1590956/i-dont-know-how-much-ive-taken-toxic-pollution-threatens-kok-river", i: "", s: "เกษตรกรท่าตอนเลิกจับปลาและย้ายสวนมะม่วงไปไกลราว 56 กม. เพราะกังวลการปนเปื้อน" },
  MGR: { t: "รายงานเหมืองกว่า 20 แห่งในเขตท่าขี้เหล็ก และเหมืองทองใกล้ดอยก่อวัน", p: "ผู้จัดการออนไลน์", d: "10 พ.ย. 2569", u: "https://mgronline.com/local/detail/9690000107393", i: "", s: "ระบุเหมืองทอง 12 บริษัท แมงกานีส 6 บริษัท ตะกั่ว 2 บริษัท ในเขตท่าขี้เหล็ก และเหมืองทองที่เกิดขึ้นปลายปี 2567 ใกล้ดอยก่อวัน ฝั่งตรงข้ามบ้านพญาไพร (ข่าวไม่ระบุพิกัดและไม่ระบุว่าระบายน้ำลงลุ่มน้ำใด)" },
};

const sai = rivers.saiUpper.concat(rivers.saiLower.slice(1));
const snap = (lat, lon) => sai.reduce((b, p) => (Math.hypot(p[0] - lat, p[1] - lon) < Math.hypot(b[0] - lat, b[1] - lon) ? p : b));

const kok = rivers.kokMy.concat(rivers.kokTh.slice(1));
const snapK = (lat, lon) => kok.reduce((b, p) => (Math.hypot(p[0] - lat, p[1] - lon) < Math.hypot(b[0] - lat, b[1] - lon) ? p : b));
const shrf = "พิกัดจากหมุดในรายงานมูลนิธิสิทธิมนุษยชนไทใหญ่ (SHRF) 15 พ.ค. 2568";
const kokPins = [
  { id: "k-mine-e", type: "mine", name: "เหมืองแรร์เอิร์ธเมืองยอน ฝั่งตะวันออก (ต้นน้ำกก)", ll: [20.356918, 99.377202], acc: shrf, ref: "https://shanhumanrights.org/?p=4148",
    body: "อยู่ห่างแม่น้ำกกไปทางตะวันออกราว 3.6 กม. เริ่มกลางปี 2566 ใช้วิธีชะละลายในแหล่งแร่ อยู่ใต้การควบคุมร่วมของกองทัพว้าและกองทัพเมียนมา ห่างชายแดนไทยราว 25 กม.", news: ["K01"] },
  { id: "k-mine-w", type: "mine", name: "เหมืองแรร์เอิร์ธเมืองยอน ฝั่งตะวันตก", ll: [20.334061, 99.323163], acc: shrf, ref: "https://shanhumanrights.org/?p=4148",
    body: "อยู่ห่างแม่น้ำกกไปทางตะวันตกราว 2.6 กม. เริ่มกลางปี 2567" },
  { id: "k-mine-g", type: "mine", name: "พื้นที่เหมืองและแต่งแร่ทองคำ เมืองสาดตอนใต้", ll: [20.386916, 99.351446], acc: shrf, ref: "https://shanhumanrights.org/?p=4148",
    body: "อยู่ริมแม่น้ำกก มูลนิธิสิทธิมนุษยชนไทใหญ่ระบุว่ากลุ่มเหมืองทองหลักอยู่เหนือชายแดนไทยขึ้นไปราว 30 กม. ตรวจพบการเปิดหน้าดินใหม่ที่ต้นน้ำกกเมื่อ 22 พ.ย. 2569" },
  { id: "kk01", type: "station", name: "KK01 สะพานท่าตอน อ.แม่อาย", ll: [20.06104, 99.36197], acc: "พิกัดสะพานทางหลวง 107 จาก OpenStreetMap", kk: "KK01",
    body: "สถานีแรกหลังแม่น้ำกกเข้าไทย ปี 2569 เกินมาตรฐานเล็กน้อย (0.011–0.019 มก./ล.) ต่ำกว่าช่วงต้นวิกฤตปี 2568 ที่บ้านแก่งตุ้มวัดได้ 0.026 มก./ล.", news: ["K02", "K13", "K06", "K05", "K03", "K07", "K04"] },
  { id: "k-kwd", type: "news", name: "บ้านแควัวดำ ต.แม่ยาว", ll: snapK(19.97, 99.67), acc: "ตำแหน่งโดยประมาณ ความมั่นใจต่ำ วางบนเส้นแม่น้ำ",
    body: "หมู่บ้านริมน้ำกกเหนือตัวเมืองเชียงราย", news: ["K08"] },
  { id: "kk07", type: "station", name: "KK07 สะพานข้ามแม่น้ำกก ตัวเมืองเชียงราย", ll: [19.92114, 99.84589], acc: "ใช้พิกัดสะพานถนนพหลโยธินจาก OpenStreetMap แทนตำแหน่งสถานี ซึ่งไม่มีแหล่งใดระบุพิกัด", kk: "KK07",
    body: "ช่วงตัวเมืองเชียงรายมีสถานี KK07 ฝายเชียงราย (KK10) และสะพานอื่นอีกหลายจุด ตะกอนท้องน้ำที่สะพานเฉลิมพระเกียรติ 1 (KK09) มีสารหนู 38 มก./กก. เกินระดับรุนแรง 33 มก./กก. (พ.ค. 2569)", news: ["K10", "S09", "K12"] },
  { id: "k-sop", type: "news", name: "บ้านสบกก อ.เชียงแสน (ปากแม่น้ำกก)", ll: [20.24762, 100.14409], acc: "พิกัดปากแม่น้ำกกจาก OpenStreetMap",
    body: "จุดที่แม่น้ำกกลงแม่น้ำโขง ใต้สามเหลี่ยมทองคำลงมา", news: ["K11"] },
];

const pins = [
  { id: "mine-mk", type: "mine", name: "กลุ่มเหมืองทองเมืองกาน (ต้นน้ำสาย)", ll: [20.431545, 99.604895], acc: "พิกัดจากหมุดในรายงานมูลนิธิสิทธิมนุษยชนไทใหญ่ (SHRF) 15 พ.ค. 2568", ref: "https://shanhumanrights.org/?p=4148",
    body: "เหมืองทองแบบกองชะล้างด้วยไซยาไนด์ริมแม่น้ำสายในเมืองสาดฝั่งตะวันออก รัฐฉาน ห่างแม่สายไปทางตะวันตกราว 28–30 กม. รัฐบาลไทยระบุชื่อเหมืองบ้านกาน ปางตุ้ง และแม่โจ๊ก เป็นเหมืองที่ส่งหลักฐานให้เมียนมาเมื่อ 2 ธ.ค. 2569 สารหนูอยู่ในสินแร่และดิน ถูกปลดปล่อยจากการขุดและกองแร่ที่ไม่มีบ่อกัก (เป็นคำอธิบายของผู้เชี่ยวชาญ ไม่ใช่ผลวัดที่เหมือง)", news: ["S03", "S02", "S01"] },
  { id: "mine-osm1", type: "mine", name: "พื้นที่เหมืองทอง (จาก OpenStreetMap)", ll: [20.39716, 99.51486], acc: "ข้อมูลอาสาสมัครใน OpenStreetMap ยังไม่ได้ยืนยันจากแหล่งอื่น", ref: "https://www.openstreetmap.org/way/1422841164",
    body: "รูปแปลงที่ผู้ร่วมทำแผนที่ระบุว่าเป็นเหมืองทอง อยู่ในลุ่มน้ำสายตอนบน" },
  { id: "mine-osm2", type: "mine", name: "พื้นที่ขุดเปิดหน้าดิน (ไม่ระบุชนิดแร่)", ll: [20.36447, 99.62549], acc: "ข้อมูลอาสาสมัครใน OpenStreetMap ยังไม่ได้ยืนยันจากแหล่งอื่น", ref: "https://www.openstreetmap.org/way/1570549809",
    body: "อยู่ฝั่งเมียนมา ห่างบ้านพญาไพรไปทางเหนือราว 7 กม. จากแบบจำลองความสูง พื้นที่นี้อยู่เหนือสันปันน้ำและระบายน้ำลงฝั่งแม่น้ำสาย ไม่ใช่ฝั่งหมู่บ้าน (เป็นการคำนวณของผู้จัดทำแผนที่)" },
  { id: "sa01", type: "station", name: "SA01 บ้านหัวฝาย / บ้านถ้ำผาจม", ll: snap(20.447, 99.87), acc: "ตำแหน่งโดยประมาณ วางบนเส้นแม่น้ำใกล้จุดสูบน้ำดิบของ กปภ.แม่สาย", sa: 0,
    body: "จุดแรกที่แม่น้ำสายเข้าเขตเมืองแม่สาย และเป็นจุดสูบน้ำดิบผลิตประปา ค่าสูงสุดที่วัดได้ 0.284 มก./ล. (28 เท่าของมาตรฐาน) คัดกรองภาคสนาม 6 พ.ย. 2569 ได้ 0.25 มก./ล.", news: ["S09", "S08", "S07", "S11", "S06"] },
  { id: "town", type: "news", name: "ตัวเมืองแม่สาย – ท่าขี้เหล็ก (สะพานแห่งที่ 1)", ll: snap(20.4445, 99.882), acc: "ตำแหน่งโดยประมาณ",
    body: "กปภ.แม่สายหยุดผลิตน้ำชั่วคราว 5–7 พ.ย. 2569 กระทบ 14 หมู่บ้าน ผลคัดกรองน้ำดื่ม น้ำโรงเรียน น้ำแข็ง และน้ำบาดาลกว่า 30 จุดในแม่สายเมื่อ 17 พ.ย. 2569 ไม่พบสารหนู", news: ["S10", "S05", "S12", "S18", "S19", "S20", "S13"] },
  { id: "sa02", type: "station", name: "SA02 สะพานมิตรภาพแม่น้ำสายแห่งที่ 2", ll: [20.44856, 99.90465], acc: "พิกัดสะพานจาก OpenStreetMap", sa: 1,
    body: "สถานีตรวจประจำของกรมควบคุมมลพิษ เกินมาตรฐานทุกรอบที่พบ", news: ["S14"] },
  { id: "sa03", type: "station", name: "SA03 บ้านป่าซางงาม ต.เกาะช้าง", ll: snap(20.458, 99.945), acc: "ตำแหน่งโดยประมาณ วางบนเส้นแม่น้ำในเขต ต.เกาะช้าง", sa: 2,
    body: "สถานีปลายน้ำสุดของแม่น้ำสาย อยู่ในพื้นที่ 5 ตำบลที่กรมอนามัยขอให้เลี่ยงใช้น้ำแม่น้ำโดยตรง", news: ["S15", "S16", "S17"] },
  { id: "conf", type: "info", name: "จุดบรรจบแม่น้ำสาย – แม่น้ำรวก", ll: [20.46469, 99.95559], acc: "พิกัดจาก OpenStreetMap",
    body: "น้ำจากแม่น้ำสายไหลรวมกับแม่น้ำรวกแล้วลงใต้ไปแม่น้ำโขง แม่น้ำรวกที่สถานีสูบน้ำเกาะช้างของ กปภ. วัดได้ 0.020 มก./ล. (พ.ค. 2569) และ 0.017 มก./ล. (ส.ค. 2569) แต่อยู่ในมาตรฐานในรอบ เม.ย.–พ.ค. มิ.ย. และ ก.ย. 2569", ref: "https://www.thaipbs.or.th/news/content/507107" },
  { id: "sopruak", type: "news", name: "สบรวก – สามเหลี่ยมทองคำ", ll: [20.35227, 100.08465], acc: "พิกัดปากแม่น้ำรวกจาก OpenStreetMap",
    body: "จุดที่แม่น้ำรวกลงแม่น้ำโขง ตะกอนแม่น้ำโขงที่เชียงแสน–เชียงของ (พ.ค. 2569) มีสารหนู 87–111 มก./กก. เทียบระดับรุนแรง 33 มก./กก.", news: ["S21"] },
  { id: "wk", type: "news", name: "บ้านห้วยลึก อ.เวียงแก่น (แม่น้ำโขงปลายน้ำ)", ll: [20.17, 100.56], acc: "ตำแหน่งโดยประมาณ ความมั่นใจต่ำ",
    body: "หมู่บ้านไทยสุดท้ายก่อนแม่น้ำโขงเข้าลาว ผลกระทบเป็นด้านเศรษฐกิจจากความกังวลของผู้ซื้อ", news: ["S22"] },
  { id: "kham-src", type: "info", name: "ต้นน้ำแม่คำ (แถบดอยหัวแม่คำ)", ll: [20.388, 99.463], acc: "ตำแหน่งจากการคำนวณบนแบบจำลองความสูง ความละเอียดราว 320 ม.",
    body: "จุดไกลสุดของลำน้ำสายหลักที่คำนวณได้ สูงราว 1,700 ม. อยู่ฝั่งไทยใกล้ดอยหัวแม่คำ ต.แม่สลองใน จากจุดนี้ถึงเทอดไทยยาวราว 31.5 กม. ช่วงต้นน้ำ 20 กม. แรกยังไม่มีเส้นลำน้ำใน OpenStreetMap จึงแสดงเป็นเส้นประจากแบบจำลอง" },
  { id: "kw", type: "info", name: "ดอยก่อวัน (ตำแหน่งชุมชน ไม่ใช่พิกัดเหมือง)", ll: [20.335149, 99.6073876], acc: "ตำแหน่งชุมชนผู้พลัดถิ่นดอยก่อวันจาก OpenStreetMap ข้อมูลอาสาสมัคร", ref: "https://mgronline.com/local/detail/9690000107393",
    body: "จุดนี้อยู่บนสันปันน้ำพอดี ห่างแนวชายแดนราว 140 ม. ในรัศมี 1 กม. พื้นที่ราว 55% ระบายลงฝั่งแม่น้ำสาย และราว 40% ระบายลงฝั่งแม่น้ำคำ จึงบอกไม่ได้ว่าเหมืองทองที่มีรายงานว่าอยู่ใกล้ดอยก่อวันระบายน้ำลงฝั่งใด จนกว่าจะทราบพิกัดเหมือง หากเหมืองอยู่ไหล่เขาด้านใต้ น้ำจะไหลตามเส้นประสีส้มลงแม่น้ำคำที่จุดห่างวนอุทยานสันผาพญาไพรไปทางตะวันตกราว 4 กม. แล้วไหลต่อราว 18 กม. ถึงเทอดไทย", news: ["MGR"] },
  { id: "tt", type: "info", name: "บ้านเทอดไทย (แม่น้ำคำ)", ll: [20.2438, 99.6633], acc: "พิกัดจาก OpenStreetMap",
    body: "แม่น้ำคำที่เทอดไทยรับน้ำจากพื้นที่ราว 242 ตร.กม. ตั้งแต่ดอยหัวแม่คำถึงพญาไพร ขอบเขตด้านเหนือเกาะตามสันเขาชายแดน พื้นที่ที่คำนวณได้ว่าล้ำเส้นชายแดนมีราว 4.6 ตร.กม. (2%) ซึ่งอยู่ในระยะคลาดเคลื่อนของข้อมูล ไม่พบแปลงเหมืองที่มีพิกัดเผยแพร่อยู่ในพื้นที่รับน้ำนี้ ข้อที่ยังเปิดอยู่คือเหมืองใกล้ดอยก่อวันซึ่งไม่ทราบพิกัด และยังไม่มีผลตรวจสารหนูของแม่น้ำคำ จากเทอดไทยแม่น้ำคำไหลต่ออีกราว 90 กม. ผ่าน อ.แม่จัน ลงแม่น้ำโขงที่ อ.เชียงแสน" },
  { id: "pp", type: "host", name: "โรงเรียนบ้านพญาไพร (เจ้าภาพกีฬา 329 ครั้งที่ 31 และที่พัก)", ll: [20.3214661,99.6190071], acc: "พิกัดหมุดจาก Google Maps ยังไม่ได้ยืนยันกับสถานที่จริง", ref: "https://www.google.com/maps?q=20.3214661,99.6190071", site: { elev: 1044, drain: "ลำห้วยทางตะวันออก ไม่ผ่านเทอดไทย" },
    body: "__HOST__" },
  { id: "tm", type: "stay", name: "โรงเรียนพญาไพรไตรมิตร (ที่พัก)", ll: [20.31984,99.6024166], acc: "พิกัดหมุดจาก Google Maps ยังไม่ได้ยืนยันกับสถานที่จริง", ref: "https://www.google.com/maps?q=20.31984,99.6024166", site: { elev: 1028, drain: "แม่น้ำคำ ผ่านเทอดไทย (ราว 16 กม.)" },
    body: "สูงจากระดับน้ำทะเลราว 1,030 ม. อยู่ฝั่งไทย ห่างแนวชายแดนราว 1.6 กม. ห่างแม่น้ำสายราว 9.2 กม. จากแบบจำลองความสูง น้ำจากจุดนี้ไหลลงใต้สู่แม่น้ำคำ ราว 16 กม. ถึงเทอดไทย ข้อควรรู้: ดอยก่อวันอยู่ห่างราว 1.8 กม. และทางน้ำสมมติจากไหล่ใต้ดอยก่อวันผ่านห่างโรงเรียนราว 0.5 กม. ยังไม่ทราบพิกัดเหมืองและยังไม่มีผลตรวจน้ำของโรงเรียน จึงควรส่งน้ำที่ใช้ตรวจก่อนงาน" },
  { id: "mm", type: "stay", name: "โรงเรียนบ้านแม่หม้อ (ที่พัก)", ll: [20.3282972,99.6338442], acc: "พิกัดโดยประมาณจากผลค้นหา Google Maps ยังไม่ได้ยืนยันกับสถานที่จริง", ref: "https://www.google.com/maps?q=20.3282972,99.6338442", site: { elev: 913, drain: "ลำห้วยทางตะวันออก ไม่ผ่านเทอดไทย" },
    body: "สูงจากระดับน้ำทะเลราว 910 ม. อยู่ฝั่งไทย ห่างแนวชายแดนราว 1 กม. ห่างแม่น้ำสายราว 7.3 กม. มีสันเขาชายแดนกั้น จากแบบจำลองความสูง น้ำจากจุดนี้ไหลไปทางตะวันออกตามลำห้วยอีกสายหนึ่ง ไม่ได้ลงแม่น้ำสาย ยังไม่มีผลตรวจน้ำของโรงเรียนที่เปิดอ่านได้ ผลค้นหาระบุว่ากรมโรงงานอุตสาหกรรมเคยเก็บตัวอย่างประปาภูเขาของโรงเรียนนี้ แต่ผู้จัดทำยังเปิดเอกสารไม่ได้" },
  { id: "pj", type: "stay", name: "โรงเรียนบ้านผาจี (ที่พัก)", ll: [20.3003935,99.6601147], acc: "พิกัดหมุดจาก Google Maps ยังไม่ได้ยืนยันกับสถานที่จริง", ref: "https://www.google.com/maps?q=20.3003935,99.6601147", site: { elev: 971, drain: "ลำห้วยทางตะวันออก ไม่ผ่านเทอดไทย" },
    body: "สูงจากระดับน้ำทะเลราว 970 ม. อยู่ฝั่งไทย ห่างแนวชายแดนราว 2.5 กม. ห่างแม่น้ำสายราว 9.7 กม. จากแบบจำลองความสูง น้ำจากจุดนี้ไหลไปทางตะวันออกตามลำห้วยอีกสายหนึ่ง ไม่ได้ลงแม่น้ำสาย โรงเรียนอยู่ใกล้สันแบ่งระหว่างลำห้วยนี้กับแม่น้ำคำ ยังไม่มีผลตรวจน้ำของโรงเรียน" },
  { id: "st", type: "venue", name: "สนามกีฬากลางอำเภอแม่ฟ้าหลวง (สนามแข่งขัน)", ll: [20.2489967,99.6517229], acc: "พิกัดหมุดจาก Google Maps ยังไม่ได้ยืนยันกับสถานที่จริง อยู่ติดโรงพยาบาลแม่ฟ้าหลวง", ref: "https://www.google.com/maps?q=20.2489967,99.6517229", site: { elev: 551, drain: "แม่น้ำคำ ที่เทอดไทย" },
    body: "สูงจากระดับน้ำทะเลราว 550 ม. อยู่ข้างโรงพยาบาลแม่ฟ้าหลวง ในหุบเขาเทอดไทย ห่างแม่น้ำคำราว 300 ม. ห่างแม่น้ำสายราว 15 กม. แม่น้ำคำช่วงนี้ยังไม่มีผลตรวจสารหนู" },
  { id: "dt", type: "venue", name: "โรงเรียนจีนต้าถง เทอดไทย (สนามแข่งขัน)", ll: [20.2414212,99.6611031], acc: "พิกัดหมุดจาก Google Maps ซึ่งใช้ชื่อว่า โรงเรียนสอนภาษาจีนต้าโถง ควรยืนยันว่าเป็นแห่งเดียวกัน", ref: "https://www.google.com/maps?q=20.2414212,99.6611031", site: { elev: 517, drain: "แม่น้ำคำ ที่เทอดไทย" },
    body: "สูงจากระดับน้ำทะเลราว 520 ม. อยู่ในชุมชนเทอดไทย ห่างแม่น้ำคำราว 100 ม. ห่างแม่น้ำสายราว 16 กม. แม่น้ำคำช่วงนี้ยังไม่มีผลตรวจสารหนู" },
];

const hostHtml = `<div class="facts"><b>ยืนยันได้จากแผนที่</b><ul>
<li>โรงเรียนบ้านพญาไพรสูงราว 1,040 ม. โรงเรียนพญาไพรไตรมิตรราว 1,030 ม. สูงกว่าแม่น้ำสายที่จุดใกล้สุดราว 500 ม.</li>
<li>ทั้งสองโรงเรียนอยู่ฝั่งไทย ห่างแนวชายแดน 1.3–1.6 กม. ห่างแม่น้ำสายราว 8.6–9.2 กม. มีสันเขาชายแดนกั้น</li>
<li>ที่พักและสนามแข่งขันทั้ง 6 แห่งอยู่ด้านใต้ของสันเขาชายแดน จากแบบจำลองความสูง ไม่มีแห่งใดระบายน้ำลงแม่น้ำสาย</li>
<li>น้ำจากโรงเรียนบ้านพญาไพรไหลไปทางตะวันออกตามลำห้วยอีกสายหนึ่ง ไม่ผ่านเทอดไทย ส่วนน้ำจากโรงเรียนพญาไพรไตรมิตรไหลลงแม่น้ำคำ ราว 16 กม. ถึงเทอดไทย</li>
<li>ห่างแม่น้ำกกจุดใกล้สุดราว 26–28 กม. น้ำผิวดินจากแม่น้ำสายและแม่น้ำกกไหลขึ้นมาถึงไม่ได้</li></ul>
<b>ผลคัดกรองสารหนูที่มีแล้ว (ชุดทดสอบภาคสนาม)</b><ul>
<li>ระบบ WaterRoom ของ อบจ.เชียงราย บันทึกผลที่ รพ.สต. ในพื้นที่ตรวจเมื่อ 25–26 พ.ย. 2569 ในตำบลเทอดไทย 46 จุด ทุกจุดอ่านได้ไม่เกิน 5 ไมโครกรัมต่อลิตร (เกณฑ์ 10)</li>
<li>หมู่บ้านพญาไพร ม.5 ม.6 ม.11 รวม 6 จุด (ประปาหมู่บ้าน 5 บ่อบาดาล 1) บ้านแม่หม้อ 2 จุด บ้านผาจี 2 จุด ทุกจุดอ่านได้ 0</li>
<li>ทั้งอำเภอแม่ฟ้าหลวง 139 จุด ไม่มีจุดใดเกินเกณฑ์</li></ul>
<b>ยังยืนยันไม่ได้</b><ul>
<li>ผลข้างต้นเป็นค่าคัดกรองจากชุดทดสอบภาคสนาม ซึ่งอ่านค่าได้หยาบ ยังไม่ใช่ผลห้องปฏิบัติการ และยังไม่พบผลตรวจตะกั่วหรือแมงกานีส</li>
<li>ไม่ทราบว่าจุดที่ตรวจเป็นน้ำชุดเดียวกับที่โรงเรียนจะใช้ในงานหรือไม่</li>
<li>ดอยก่อวันอยู่ห่างโรงเรียนทั้งสองแห่งเพียงราว 1.8–1.9 กม. มีรายงานเหมืองทองใกล้ดอยก่อวันแต่ไม่ทราบพิกัด จึงยังบอกไม่ได้ว่าระบายน้ำลงฝั่งแม่น้ำสายหรือฝั่งไทย ถ้าลงฝั่งไทย ทางน้ำจะผ่านห่างโรงเรียนพญาไพรไตรมิตรราว 0.5 กม.</li>
<li>ตัวแม่น้ำคำยังไม่มีผลตรวจของกรมควบคุมมลพิษ มีเพียงผลคัดกรองลำห้วยในพื้นที่รับน้ำ 4 จุดที่อ่านได้ 0</li>
<li>พิกัดที่พักและสนามมาจากหมุดใน Google Maps ยังไม่ได้ยืนยันกับสถานที่จริง</li>
<li>การแบ่งลุ่มน้ำนี้เป็นการคำนวณของผู้จัดทำ ยังไม่พบเอกสารหน่วยงานรัฐยืนยัน</li></ul>
<b>ข้อเสนอ:</b> ส่งตัวอย่างน้ำที่จะใช้ในที่พักและสนามแข่งขันตรวจยืนยันกับห้องปฏิบัติการของรัฐก่อนการแข่งขัน</div>`;
pins.find((p) => p.id === "pp").body = hostHtml;
pins.push(...kokPins);
for (const p of pins) {
  if (p.sa !== undefined) p.table = readings.map((r) => [r.round, r.sa[p.sa]]);
  if (p.kk) p.table = kokReadings.map((r) => [r.round, r.kk[p.kk] ?? null]);
}

const data = { STD, readings, KK, kokReadings, news: N, pins, rivers, built: "12 ธ.ค. 2569" };
writeFileSync(new URL("index.html", dir), template.replace("/*__DATA__*/", "const DATA=" + JSON.stringify(data) + ";"));
data.wr = JSON.parse(readFileSync(new URL("waterroom.json", dir), "utf8"));
const withData = (t) => readFileSync(new URL(t, dir), "utf8").replace("/*__DATA__*/", "const DATA=" + JSON.stringify(data) + ";");
writeFileSync(new URL("index.html", dir), withData("template.html"));
writeFileSync(new URL("3d.html", dir), readFileSync(new URL("template3d.html", dir), "utf8").replace("/*__DATA__*/", "const DATA=" + JSON.stringify(data) + ";"));

const x = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const coords = (pts) => pts.map((p) => `${p[1]},${p[0]},0`).join(" ");
const line = (name, style, pts, desc) => `<Placemark><name>${x(name)}</name><description>${x(desc)}</description><styleUrl>#${style}</styleUrl><LineString><tessellate>1</tessellate><coordinates>${coords(pts)}</coordinates></LineString></Placemark>`;
const strip = (h) => h.replace(/<li>/g, "\n• ").replace(/<\/?(ul|b|div)[^>]*>/g, "\n").replace(/<[^>]+>/g, "").replace(/\n{2,}/g, "\n").trim();
const pinDesc = (p) => {
  let h = `<p>${p.id === "pp" ? p.body : x(p.body)}</p><p><i>ตำแหน่ง: ${x(p.acc)}</i></p>`;
  if (p.table) h += "<table border='1' cellpadding='3'><tr><th>รอบตรวจ</th><th>สารหนู มก./ล.</th><th>เท่าของมาตรฐาน</th></tr>" + p.table.map(([r, v]) => `<tr><td>${x(r)}</td><td>${v === null ? "ไม่เกินมาตรฐาน" : v.toFixed(3)}</td><td>${v === null ? "–" : (v / STD).toFixed(1)}</td></tr>`).join("") + "</table><p>มาตรฐานน้ำผิวดิน 0.010 มก./ล. ที่มา: กรมควบคุมมลพิษ ผ่านรายงานข่าว</p>";
  if (p.ref) h += `<p><a href="${x(p.ref)}">แหล่งอ้างอิง</a></p>`;
  for (const k of p.news || []) { const n = N[k]; h += `<hr/>${n.i ? `<img src="${x(n.i)}" width="320"/><br/>` : ""}<b>${x(n.t)}</b><br/>${x(n.p)} · ${x(n.d)}<br/>${x(n.s)}<br/><a href="${x(n.u)}">อ่านข่าวต้นทาง</a>`; }
  return h;
};
const folder = (name, type) => `<Folder><name>${x(name)}</name>${pins.filter((p) => p.type === type).map((p) => `<Placemark><name>${x(p.name)}</name><description><![CDATA[${pinDesc(p)}]]></description><styleUrl>#p-${type}</styleUrl><Point><coordinates>${p.ll[1]},${p.ll[0]},0</coordinates></Point></Placemark>`).join("")}</Folder>`;
const pstyle = (id, color) => `<Style id="p-${id}"><IconStyle><color>${color}</color><scale>1.1</scale><Icon><href>http://maps.google.com/mapfiles/kml/paddle/wht-blank.png</href></Icon></IconStyle></Style>`;
const lstyle = (id, color, w) => `<Style id="${id}"><LineStyle><color>${color}</color><width>${w}</width></LineStyle></Style>`;
const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2"><Document>
<name>เส้นทางการปนเปื้อนสารหนู แม่น้ำสายและแม่น้ำกก</name>
<description>${x("จัดทำ 12 ธ.ค. 2569 เส้นแม่น้ำและแนวชายแดน © ผู้ร่วมจัดทำ OpenStreetMap (ODbL) ค่าตรวจจากกรมควบคุมมลพิษผ่านรายงานข่าว หมุดที่ระบุว่าโดยประมาณยังไม่ใช่พิกัดสำรวจ ยังไม่มีผลตรวจน้ำของบ้านพญาไพร: " + strip(hostHtml))}</description>
${lstyle("l-sai", "ff1c1cd6", 5)}${lstyle("l-ruak", "ff0a8cf5", 4)}${lstyle("l-ruakup", "ff8c8c8c", 3)}${lstyle("l-kham", "ffc47a2a", 4)}${lstyle("l-kok", "ff9c32a0", 5)}${lstyle("l-border", "ff000000", 2)}${lstyle("l-dem", "ffc47a2a", 2)}${lstyle("l-pp", "ff3c8a1e", 3)}${lstyle("l-kw", "ff0a8cf5", 3)}<Style id="poly-kham"><LineStyle><color>ffc47a2a</color><width>2</width></LineStyle><PolyStyle><color>33c47a2a</color></PolyStyle></Style>
${pstyle("mine", "ff2f2f7a")}${pstyle("station", "ff1c1cd6")}${pstyle("news", "ff0a8cf5")}${pstyle("info", "ff8c8c8c")}${pstyle("host", "ff3c8a1e")}${pstyle("stay", "ff6e760f")}<Style id="p-wr"><IconStyle><color>ff50af4c</color><scale>0.6</scale><Icon><href>http://maps.google.com/mapfiles/kml/shapes/shaded_dot.png</href></Icon></IconStyle><LabelStyle><scale>0</scale></LabelStyle></Style>${pstyle("venue", "ff37291f")}
<Folder><name>เส้นทางน้ำ</name>
${line("แม่น้ำสาย ช่วงในรัฐฉาน (ไหลจากตะวันตกไปตะวันออก)", "l-sai", rivers.saiUpper, "ต้นน้ำผ่านกลุ่มเหมืองทองเมืองสาดฝั่งตะวันออก เส้นจาก OpenStreetMap จุดเริ่มคือขอบเขตที่มีในแผนที่ ไม่ใช่ต้นน้ำจริง")}
${line("แม่น้ำสาย ช่วงพรมแดนแม่สาย – ท่าขี้เหล็ก", "l-sai", rivers.saiLower, "สารหนูเกินมาตรฐาน 0.010 มก./ล. ทุกรอบตรวจที่พบ ทั้ง 3 สถานี")}
${line("แม่น้ำรวก ช่วงหลังรับน้ำสาย ถึงแม่น้ำโขงที่สบรวก", "l-ruak", rivers.ruakLower, "เกินมาตรฐานในบางรอบตรวจ")}
${line("แม่น้ำรวก ช่วงเหนือจุดบรรจบ (ในเมียนมา)", "l-ruakup", rivers.ruakUpper, "ไม่มีข้อมูลผลตรวจ")}
${line("แม่น้ำกก ช่วงในรัฐฉาน (ไหลจากเหนือลงใต้)", "l-kok", rivers.kokMy, "ผ่านเหมืองทองเมืองสาดตอนใต้และเหมืองแรร์เอิร์ธเมืองยอน เส้นจาก OpenStreetMap")}
${line("แม่น้ำกก ช่วงในไทย ท่าตอน – เชียงราย – สบกก", "l-kok", rivers.kokTh, "ปี 2569 สารหนูเกินมาตรฐานเล็กน้อย 3–7 สถานีต่อรอบ (0.011–0.019 มก./ล.) รอบ 26–30 ก.ย. 2569 อยู่ในมาตรฐานทุกจุด")}
${line("แม่น้ำคำ (ลุ่มน้ำของบ้านพญาไพร)", "l-kham", rivers.kham, "ยังไม่มีผลตรวจสารหนู ไม่ได้รับน้ำจากแม่น้ำสายหรือแม่น้ำกก")}
${line("แนวชายแดนไทย – เมียนมา", "l-border", rivers.border, "แนวสันเขาสูงราว 1,230 ม. ทำหน้าที่เป็นสันปันน้ำระหว่างลุ่มน้ำสายกับลุ่มน้ำคำ")}
</Folder>
<Folder><name>วิเคราะห์ลุ่มน้ำแม่คำ (ผ่านเทอดไทย)</name>
<Placemark><name>พื้นที่รับน้ำแม่คำเหนือเทอดไทย ราว 242 ตร.กม.</name><description>${x("คำนวณจากแบบจำลองความสูง SRTM ที่ความละเอียดราว 320 ม. ไม่ใช่ขอบเขตลุ่มน้ำของหน่วยงานรัฐ")}</description><styleUrl>#poly-kham</styleUrl><Polygon><outerBoundaryIs><LinearRing><coordinates>${coords(rivers.khamCatch)}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>
${line("ลำน้ำแม่คำสายหลัก ต้นน้ำถึงเทอดไทย ราว 31.5 กม. (จากแบบจำลองความสูง)", "l-dem", rivers.khamStem, "ช่วงที่ซ้อนกับเส้น OpenStreetMap ห่างกันไม่เกิน 260 ม.")}
${rivers.khamSegs.map((g, i) => line("ลำห้วยสาขา " + (i + 1) + " (จากแบบจำลองความสูง)", "l-dem", g, "ตำแหน่งโดยประมาณ")).join("")}
${line("ทางน้ำจากโรงเรียนพญาไพรไตรมิตรถึงเทอดไทย ราว 16 กม.", "l-pp", rivers.tmPath, "จากแบบจำลองความสูง ลดระดับจากราว 1,030 ม. เหลือ 520 ม.")}${line("ทางน้ำจากโรงเรียนบ้านพญาไพร ไปทางตะวันออก ราว 15 กม.", "l-pp", rivers.ppPath, "จากแบบจำลองความสูง ไหลตามลำห้วยอีกสายหนึ่ง ไม่ผ่านเทอดไทย เส้นสิ้นสุดที่ขอบเขตข้อมูล")}
${line("เส้นทางน้ำสมมติจากไหล่ใต้ของดอยก่อวันถึงเทอดไทย ราว 18 กม.", "l-kw", rivers.kwPath, "ใช้ได้เฉพาะกรณีที่เหมืองอยู่ไหล่เขาด้านใต้ ซึ่งยังไม่ทราบ")}
</Folder>
${folder("บ้านพญาไพร", "host")}<Folder><name>ผลคัดกรองสารหนู ชุดทดสอบภาคสนาม (WaterRoom ${data.wr.fetched})</name>${data.wr.pts.map((p) => `<Placemark><name>${x(p.items[0][1])}: สูงสุด ${p.max} µg/L</name><description><![CDATA[${p.items.map((i) => x(`${i[1]} · ${i[2]} · ${i[3]} µg/L · ${i[4]} · ${i[5]}`)).join("<br/>")}<br/><i>ค่าคัดกรองจากชุดทดสอบภาคสนาม เกณฑ์ 10 µg/L ข้อมูลจาก waterroom.pro</i>]]></description><styleUrl>#p-wr</styleUrl><Point><coordinates>${p.ll[1]},${p.ll[0]},0</coordinates></Point></Placemark>`).join("")}</Folder>${folder("ที่พักนักกีฬา", "stay")}${folder("สนามแข่งขัน", "venue")}${folder("แหล่งเหมืองต้นน้ำ", "mine")}${folder("จุดตรวจคุณภาพน้ำ (คพ.)", "station")}${folder("ข่าวตามพื้นที่", "news")}${folder("จุดอ้างอิง", "info")}
</Document></kml>`;
writeFileSync(new URL("sai-river-arsenic.kml", dir), kml);
