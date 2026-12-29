// Thử: ô cộng/trừ (âm/dương) cho TK QR và TK SMS trong 💰
const fs = require("fs"), vm = require("vm");
const html = fs.readFileSync(process.argv[2], "utf8");
const code = [...html.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g)].map(x => x[1]).join("\n;\n");
function mkEl(id) {
  const h = {};
  return { id, _h: h, value: "", textContent: "", innerHTML: "", dataset: {}, style: {}, options: [], max: "",
    classList: { _s: new Set(), add(...c) { c.forEach(x => this._s.add(x)) }, remove(...c) { c.forEach(x => this._s.delete(x)) },
      toggle(c, f) { const on = f === undefined ? !this._s.has(c) : !!f; on ? this._s.add(c) : this._s.delete(c); return on }, contains(c) { return this._s.has(c) } },
    addEventListener(t, f) { h[t] = f }, appendChild(c) { return c }, setAttribute() {}, querySelector() { return mkEl("q") }, querySelectorAll() { return [] }, closest() { return null }, focus() {}, scrollTo() {} };
}
const fmt = x => x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
const T = fmt(new Date());
const O = (id, goods, ship, paid, kind) => ({ id, day: T, phone: "09000000" + id, goods, ship, paid, cash: kind === "tm", msgSent: kind === "sms", note: "" });
let els, store, ctx, clip = "";
function boot(st) {
  els = {}; store = Object.assign({ "sb-tkjfswyytbvitvlehnxp-auth-token": "{}", ship_cfgQ: JSON.stringify({ bankIdx: 0, account: "1" }) }, st);
  const doc = { getElementById: id => els[id] || (els[id] = mkEl(id)), createElement: t => mkEl(t), querySelectorAll: () => [], addEventListener() {}, head: mkEl("h"), body: mkEl("b"), documentElement: mkEl("html") };
  ctx = { document: doc, localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v) }, removeItem() {} },
    console, setTimeout, clearTimeout, setInterval: () => 0, navigator: { clipboard: { writeText: async t => { clip = t } } }, location: { origin: "x", pathname: "/", hash: "" },
    URL, Date, Math, JSON, Promise, Set, Map, Intl, Array, Object, String, Number, scrollTo() {}, addEventListener() {}, history: {} };
  ctx.window = Object.assign({}, ctx); vm.createContext(ctx); vm.runInContext(code, ctx);
}
const ev = s => vm.runInContext(s, ctx);
const type = (id, v) => { els[id].value = v; els[id]._h.input({ target: els[id] }) };
let fail = 0; const ok = (c, m) => { console.log((c ? "OK  " : "FAIL") + " " + m); if (!c) fail++ };

boot({ ship_orders: JSON.stringify([O(1, 100000, 20000, true, "qr"), O(2, 80000, 20000, true, "sms"), O(3, 55000, 20000, false, "sms")]) });

// 1. Đọc số âm/dương
const P = s => ev("parseSigned(" + JSON.stringify(s) + ")");
[["-50k", -50000], ["30k", 30000], ["+20k", 20000], ["−50k", -50000], ["- 50k", -50000], ["30k-10k", 20000], ["-1tr2", -1200000], ["-50", -50000], ["", 0], ["-1.200.000", -1200000], ["300k+150k", 450000], ["-20k-30k", -50000],
 ["165,645", 810000], ["165, 645", 810000], ["-165,645", -810000], ["165,645-10", 800000], ["1,5tr", 1500000], ["-1,5tr", -1500000],
 ["165k,645k", 810000], ["20,30,50", 100000], ["165;645", 810000], ["165,", 165000]]
  .forEach(([s, v]) => ok(P(s) === v, "1. \"" + s + "\" = " + P(s)));

// 2. Mở 💰, chưa gõ gì
els.btnMoney.onclick();
const base = ev("calcMoney()");
ok(base.balQ === 120001 && base.balS === 100000 && base.smsDue === 75000, "2. chưa gõ: TK QR " + base.balQ + ", TK SMS " + base.balS + " (100k+20k+1đ; chỉ đã ck 100k, chưa ck 75k để riêng)");

// 3. Gõ từng khoản rồi bấm Cộng / Trừ: mỗi khoản thành một thẻ
const ID = { adjQ: "mAq", adjS: "mAs" };
ev("$(\"mAq\");$(\"mAs\")");
const T0 = (k, extra) => ({ id: ID[k], value: els[ID[k]].value, closest: q => q === "[data-adj]" ? { dataset: { adj: k } } : (extra && extra[q]) || null });
const press = (k, v, sign) => { els[ID[k]].value = v; els.adjBox._h.click({ target: T0(k, { "[data-sign]": { dataset: { sign } } }) }) };
const enter = (k, v) => { els[ID[k]].value = v; els.adjBox._h.keydown({ key: "Enter", preventDefault() {}, target: T0(k) }) };
const rm = (k, i) => els.adjBox._h.click({ target: T0(k, { "[data-rm]": { dataset: { rm: String(i) } } }) });
press("adjQ", "50", "-"); press("adjS", "30", "+");
let c = ev("calcMoney()");
ok(c.balQ === base.balQ - 50000 && c.balS === base.balS + 30000, "3. TK QR bấm Trừ 50, TK SMS bấm Cộng 30");
ok(c.net === base.net - 20000, "3. được hưởng giảm 20k: " + base.net + " → " + c.net);
ok(/−50k \(cộng\/trừ\)/.test(els.monBody.innerHTML) && /\+30k \(cộng\/trừ\)/.test(els.monBody.innerHTML), "3. bảng có ghi chú cộng/trừ");
ok(JSON.parse(store.ship_money).adjQ === "-50k" && els.mAq.value === "", "3. đã lưu dạng cũ (đồng bộ được), ô trống để gõ tiếp");
enter("adjS", "165"); enter("adjS", "645"); press("adjS", "1200", "-");
ok(ev("money.adjS") === "30k+165k+645k-1200k" && els.adjST.textContent === "−360k", "3. nhập liền nhiều khoản: " + ev("money.adjS") + " = " + els.adjST.textContent);
ok((els.adjSL.innerHTML.match(/data-rm=/g) || []).length === 4 && els.adjSL.innerHTML.includes("+165k<i>✕</i>"), "3. 4 khoản thành 4 thẻ");

// 4. Xóa một khoản, gõ sai, quên bấm Cộng
rm("adjS", 3); rm("adjS", 0);
ok(ev("money.adjS") === "165k+645k" && els.adjST.textContent === "+810k", "4. chạm thẻ là xóa đúng khoản đó");
enter("adjS", ""); enter("adjS", "abc");
ok(ev("money.adjS") === "165k+645k" && els.mAs.value === "abc", "4. ô trống / gõ không ra số: không thêm gì, giữ chữ để sửa");
els.mAs.value = "20"; els.adjBox._h.focusout({ target: T0("adjS") });
ok(ev("money.adjS") === "165k+645k+20k" && els.mAs.value === "", "4. gõ xong rời ô mà quên bấm: tự cộng, không mất");
enter("adjS", "165,645");
ok(ev("signedItems(money.adjS).length") === 5, "4. vẫn gõ được kiểu cũ 165,645 (thành 2 khoản)");
ok(ev("[165500,-1234567,-12500,1200000].every(v=>parseSigned(adjText([v]))===v)"), "4. số lẻ lưu rồi đọc lại không sai");
ev("setAdj('adjQ',[-15000]);setAdj('adjS',[-30000])");

// 5. Sao chép
(async () => {
  await els.monCopy.onclick();
  ok(clip.includes("−15k cộng/trừ") && clip.includes("−30k cộng/trừ"), "5. sao chép có cộng/trừ:\n" + clip);

  // 6. Mở lại 💰: giữ số đã gõ; bảng tiền cũ không có ô mới vẫn tính đúng
  els.btnMoney.onclick();
  ok(els.adjQL.innerHTML.includes("−15k") && els.adjSL.innerHTML.includes("−30k"), "6. mở lại vẫn còn khoản đã nhập");
  ev('money.adjQ="165,645";money.adjS="-20k-30k";render()');
  ok(els.adjQL.innerHTML.includes("+165k") && els.adjQL.innerHTML.includes("+645k") && els.adjQT.textContent === "+810k" && els.adjST.textContent === "−50k", "6. số nhập kiểu cũ (165,645) tự tách thành thẻ");
  boot({ ship_orders: JSON.stringify([O(1, 100000, 20000, true, "qr")]), ship_money: JSON.stringify({ day: T, cs: {}, ce: {}, debt: "", buy: "", wq: "10k", ws: "" }) });
  els.btnMoney.onclick();
  const c2 = ev("calcMoney()");
  ok(c2.balQ === 120001 - 10000 && els.adjQL.innerHTML === "", "6. bảng tiền cũ (chưa có ô cộng/trừ) tính như trước");
  console.log(fail ? fail + " lỗi" : "Tất cả OK"); process.exit(fail ? 1 : 0);
})();
