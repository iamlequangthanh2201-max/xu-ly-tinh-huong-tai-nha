// Sunny time: widget lịch trình cho app Scriptable trên iPhone.
// Cách dùng: dán toàn bộ đoạn này vào một script mới trong Scriptable,
// sửa NGAY_SINH bên dưới, rồi thêm widget Scriptable ra màn hình chính.

// Ngày sinh của bé (năm-tháng-ngày). Chưa sinh thì nhập ngày dự sinh.
const NGAY_SINH = "" // ví dụ "2026-11-15"

const APP = "https://iamlequangthanh2201-max.github.io/xu-ly-tinh-huong-tai-nha/"
const KIND = {
  thuc: ["☀️", "Thức dậy"], bu: ["🤱", "Bú mẹ"], binh: ["🍼", "Bú bình sữa mẹ"],
  dem: ["🌙", "Cữ đêm"], an: ["🥣", "Ăn"], choi: ["🧸", "Chơi"], ngoai: ["🌳", "Ra ngoài"],
  ngu: ["😴", "Ngủ"], tam: ["🛁", "Tắm"], vesinh: ["🧼", "Vệ sinh"], hut: ["💧", "Hút sữa"]
}

// Giai đoạn theo tuổi, giống app: 2 tuần đầu, tuần 3-4, rồi từng tháng (tối đa 12)
function stageKey(dob, now) {
  const b = new Date(dob + "T00:00:00")
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (b > today) return "0a"
  const days = Math.round((today - b) / 86400000)
  const months = (now.getFullYear() - b.getFullYear()) * 12 + (now.getMonth() - b.getMonth()) - (now.getDate() < b.getDate() ? 1 : 0)
  if (days < 14) return "0a"
  if (months < 1) return "0b"
  return String(Math.min(12, months))
}

// Mốc đang diễn ra và mốc kế tiếp; items đã xếp theo phút trong ngày (s, qua nửa đêm cộng 1440)
function nowNext(items, now) {
  let m = now.getHours() * 60 + now.getMinutes()
  if (m < items[0].s) m += 1440
  let i = items.length - 1
  for (let j = 0; j < items.length; j++) if (items[j].s <= m) i = j
  const next = items[(i + 1) % items.length]
  let wait = next.s - m
  if (wait <= 0) wait += 1440
  return { cur: items[i], next: next, wait: wait }
}

async function loadData() {
  const fm = FileManager.local()
  const path = fm.joinPath(fm.documentsDirectory(), "sunny-time-schedule.json")
  try {
    const req = new Request(APP + "schedule.json")
    req.timeoutInterval = 10
    const data = await req.loadJSON()
    fm.writeString(path, JSON.stringify(data))
    return data
  } catch (e) {
    if (fm.fileExists(path)) return JSON.parse(fm.readString(path)) // mất mạng: dùng bản đã lưu
    throw e
  }
}

function row(w, label, slot, color) {
  const k = KIND[slot.k] || KIND.choi
  const head = w.addText(label + " · " + slot.t + " · " + k[1])
  head.font = Font.semiboldSystemFont(11)
  head.textColor = color
  const body = w.addText(k[0] + " " + slot.text)
  body.font = Font.systemFont(14)
  body.textColor = Color.dynamic(new Color("#000000"), new Color("#FFFFFF"))
  body.lineLimit = 2
}

const now = new Date()
if (!/^\d{4}-\d{2}-\d{2}$/.test(NGAY_SINH)) {
  // chưa điền ngày sinh: nhắc thay vì hiện sai giai đoạn
  const hint = new ListWidget()
  hint.addText("🌻 Sunny time").font = Font.boldSystemFont(13)
  hint.addText("Mở Scriptable, sửa dòng NGAY_SINH thành ngày sinh hoặc ngày dự sinh của bé.").font = Font.systemFont(12)
  if (config.runsInWidget) Script.setWidget(hint); else await hint.presentMedium()
  Script.complete()
  return
}
const data = await loadData()
const key = stageKey(NGAY_SINH, now)
const stage = data.stages.find(s => s.key === key) || data.stages[0]
const r = nowNext(stage.items, now)

const w = new ListWidget()
w.backgroundColor = Color.dynamic(new Color("#F2F2F7"), new Color("#1C1C1E"))
w.url = APP + "#/lich-trinh/" + stage.key
const title = w.addText("🌻 Sunny time · " + stage.name)
title.font = Font.boldSystemFont(12)
title.textColor = new Color("#E08A1E")
w.addSpacer(6)
row(w, "Bây giờ", r.cur, new Color("#007AFF"))
w.addSpacer(6)
row(w, "Tiếp theo", r.next, Color.gray())
const left = w.addText("còn " + (r.wait >= 60 ? Math.floor(r.wait / 60) + " giờ " : "") + (r.wait % 60) + " phút")
left.font = Font.systemFont(11)
left.textColor = Color.gray()
// làm mới đúng lúc chuyển sang mốc tiếp theo (iOS có thể trễ vài phút)
w.refreshAfterDate = new Date(now.getTime() + r.wait * 60000)

if (config.runsInWidget) Script.setWidget(w)
else await w.presentMedium()
Script.complete()
