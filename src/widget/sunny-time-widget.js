// Sunny time: widget lịch trình cho app Scriptable trên iPhone.
// Cách dùng: dán toàn bộ đoạn này vào một script mới trong Scriptable,
// sửa NGAY_SINH bên dưới, rồi thêm widget Scriptable ra màn hình chính.

// Ngày sinh của bé (năm-tháng-ngày). Chưa sinh thì nhập ngày dự sinh.
const NGAY_SINH = "" // ví dụ "2026-11-15"

const APP = "https://iamlequangthanh2201-max.github.io/xu-ly-tinh-huong-tai-nha/"

// iOS không có cách nào cho widget mở thẳng web app đã cài ra màn hình chính:
// không có URL scheme, và Shortcuts cũng không liệt kê web app trong Open App.
// Nên bấm widget sẽ mở Safari, nhảy đúng vào trang lịch trình của giai đoạn.

// emoji và màu của từng loại mốc, lấy đúng bảng màu của app (sáng, tối)
const KIND = {
  thuc: ["☀️", "#FF9500", "#FF9F0A"], bu: ["🤱", "#FF2D55", "#FF375F"],
  binh: ["🍼", "#007AFF", "#0A84FF"], dem: ["🌙", "#5856D6", "#5E5CE6"],
  an: ["🥣", "#34C759", "#30D158"], choi: ["🧸", "#FF9500", "#FF9F0A"],
  ngoai: ["🌳", "#00C7BE", "#63E6E2"], ngu: ["😴", "#AF52DE", "#BF5AF2"],
  tam: ["🛁", "#30B0C7", "#40C8E0"], vesinh: ["🧼", "#A2845E", "#AC8E68"],
  hut: ["💧", "#30B0C7", "#40C8E0"]
}
const INK = Color.dynamic(new Color("#000000"), new Color("#FFFFFF"))
const SUB = Color.dynamic(new Color("#3C3C43", 0.6), new Color("#EBEBF5", 0.6))
// màu nhấn của app cho mốc đang diễn ra: --tint và --tint-wash trong styles.css
const TINT = Color.dynamic(new Color("#007AFF"), new Color("#0A84FF"))
const TINT_WASH = Color.dynamic(new Color("#007AFF", 0.12), new Color("#0A84FF", 0.2))
const TINT_FADE = Color.dynamic(new Color("#007AFF", 0.03), new Color("#0A84FF", 0.05))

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
  // bản đã lưu còn mới thì dùng luôn: widget làm mới nhanh, không chờ mạng
  if (fm.fileExists(path) && Date.now() - fm.modificationDate(path).getTime() < 12 * 3600 * 1000) {
    return JSON.parse(fm.readString(path))
  }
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

// một hàng giống thẻ "Bây giờ / Tiếp theo" của app: tròn màu, dòng phụ, dòng chính.
// Hàng đang diễn ra có nền xanh mờ loang dần sang phải, đúng .slot.now của app.
function row(w, label, slot, isNow) {
  const k = KIND[slot.k] || KIND.choi
  const r = w.addStack()
  r.centerAlignContent()
  r.setPadding(7, 8, 7, 8)
  if (isNow) {
    r.cornerRadius = 16
    const wash = new LinearGradient()
    wash.colors = [TINT_WASH, TINT_FADE]
    wash.locations = [0, 1]
    wash.startPoint = new Point(0, 0)
    wash.endPoint = new Point(1, 0)
    r.backgroundGradient = wash
  }
  const ico = r.addStack()
  ico.size = new Size(34, 34)
  ico.cornerRadius = 17
  ico.backgroundColor = Color.dynamic(new Color(k[1], 0.16), new Color(k[2], 0.22))
  ico.centerAlignContent()
  ico.addSpacer()
  ico.addText(k[0]).font = Font.systemFont(16)
  ico.addSpacer()
  r.addSpacer(11)
  const main = r.addStack()
  main.layoutVertically()
  main.spacing = 1
  const sub = main.addText(label + " · " + slot.t)
  sub.font = Font.systemFont(11)
  sub.textColor = isNow ? TINT : SUB
  const title = main.addText(slot.text)
  title.font = Font.semiboldSystemFont(14)
  title.textColor = INK
  title.lineLimit = 2
  r.addSpacer() // để nền xanh của hàng "Bây giờ" trải hết chiều ngang như trong app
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

// thời điểm bắt đầu mốc kế tiếp, tính đúng tới giây để đồng hồ đếm ngược chạy khớp
const target = new Date(now)
target.setSeconds(0, 0)
target.setMinutes(target.getMinutes() + r.wait)

const w = new ListWidget()
w.backgroundColor = Color.dynamic(new Color("#FFFFFF"), new Color("#1C1C1E"))
w.setPadding(14, 14, 14, 14)
w.url = APP + "#/lich-trinh/" + stage.key

const head = w.addStack()
head.centerAlignContent()
const brand = head.addText("🌻 Sunny time")
brand.font = Font.boldSystemFont(12)
brand.textColor = new Color("#E08A1E")
head.addSpacer()
const stageName = head.addText(stage.name)
stageName.font = Font.mediumSystemFont(11)
stageName.textColor = SUB

w.addSpacer(10)
row(w, "Bây giờ", r.cur, true)
w.addSpacer(4)
row(w, "Tiếp theo", r.next, false)
w.addSpacer(4)

// đồng hồ đếm ngược do iOS tự chạy từng giây, không cần widget vẽ lại
const foot = w.addStack()
foot.addSpacer(53)
const label = foot.addText("còn ")
label.font = Font.systemFont(11)
label.textColor = SUB
const timer = foot.addDate(target)
timer.applyTimerStyle()
timer.font = Font.mediumSystemFont(11)
timer.textColor = SUB
foot.addSpacer()

// vẽ lại khi sang mốc mới, và tối đa 10 phút một lần để hai dòng trên không bị cũ
w.refreshAfterDate = new Date(Math.min(target.getTime(), now.getTime() + 600000))

if (config.runsInWidget) Script.setWidget(w)
else await w.presentMedium()
Script.complete()
