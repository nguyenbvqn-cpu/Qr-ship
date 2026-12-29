# QR ship – ghi chú dự án

Web app một trang (PWA) cho người đi ship: tạo QR chuyển khoản, nhắn STK, thu tiền mặt, tổng kết ngày/tháng.
Người dùng nói tiếng Việt, dùng chủ yếu trên điện thoại Android (Chrome). Trả lời người dùng bằng tiếng Việt, ngắn gọn.

## Triển khai
- Toàn bộ app nằm trong `index.html` (HTML + CSS + JS, không build). Kèm `sw.js` (service worker), `manifest.webmanifest`, icon.
- GitHub Pages từ nhánh `main`, thư mục gốc: https://nguyenbvqn-cpu.github.io/Qr-ship/
- Push lên `main` là web tự cập nhật sau 1–2 phút. Khi đổi cách cache, tăng `const V` trong `sw.js`.
- `sw.js`: trang chính lấy mạng trước (network-first), thư viện CDN (qrcode-generator, supabase-js) cache-first.
- Repo public: KHÔNG để số tài khoản, khóa bí mật, dữ liệu khách trong mã. Tài khoản nhập trong app (⚙), lưu localStorage.
  Ngoại lệ đã thống nhất: Supabase URL + publishable key (`SB_URL`, `SB_KEY` ở `<script>` đầu trang) — loại công khai được,
  dữ liệu khóa bằng RLS. Tuyệt đối không đưa `sb_secret_…` hay Google Client Secret vào mã.
- App bị khóa: máy chưa có phiên đăng nhập Google (`localStorage` khóa `sb-<ref>-auth-token`) thì `html.locked` che toàn
  bộ app bằng `#lock`. Script ở `<head>` đặt class trước khi vẽ trang; `paintLock()` cập nhật theo `sbUser`/phiên đã lưu.
  Mất mạng mà còn phiên đã lưu thì vẫn mở app. Đây chỉ là khóa giao diện; bảo vệ dữ liệu thật là RLS + chỉ 1 tài khoản.

## Cấu trúc JS trong index.html
- Khối `/*CORE*/ … /*ENDCORE*/`: hàm thuần, test được bằng Node: `buildVietQR` (EMVCo + CRC16), `parseOrder`
  (đọc tin Zalo), bảng giá `CATALOG_DEFAULT`/`setCatalog`/`catalogLine`, `matchBank` (khớp tin biến động số dư),
  `buildMsg` (tin nhắn STK), `amountOf` (= hàng + ship + 1đ lẻ, dùng cho QR), `msgAmountOf` (= hàng + ship).
- Phần còn lại: UI, localStorage, lịch sử, đồng bộ Supabase.
- Thẻ đơn: ô nội dung (`.note.clamp`) hiện ~4 dòng rưỡi, vuốt trong ô để xem hết (người dùng yêu cầu, trước là cắt 2 dòng);
  `noteText` bỏ SĐT và dòng chỉ còn nhãn "Sdt:". Nút QR / SMS / Tiền mặt chỉ có icon, không có chữ (người dùng yêu cầu).
- Cụm nút dưới màn hình `.dock` (người dùng yêu cầu cho dễ bấm): hàng trên 📋 Dán đơn / ✎ Nhập, hàng dưới
  là các tab. 💰 Tổng là TAB riêng (`tab==="s"`, `#monPage` thay cho `#list`), KHÔNG làm hộp nổi (người dùng thấy khó tắt):
  `setTab("s")` → `fillMoney` + `openMoney`; mở lại app thì về tab Mới. `render()` khi đang ở tab này điền lại ô, trừ ô đang gõ. 📅 Lịch sử và ⚙ ở header (người dùng yêu cầu). Ô gõ đơn `#inBox` ở đầu trang (bàn phím Android che thanh dưới), mở ra thì `#inBar` ẩn đi;
  `main` chừa 132px dưới cùng cho cụm nút.
- Danh sách đơn xếp TỪ DƯỚI LÊN (người dùng yêu cầu, dễ thao tác): `tabIdx()` và HTML giữ thứ tự cũ, `#list` dùng
  `column-reverse` nên đơn đầu nằm dưới cùng, đơn mới dán ở trên, đã thu lên trên cùng; thẻ tổng của tab (`#tabSum`)
  dính trên cùng dưới header (`.topbar`, người dùng yêu cầu vì chỉ để xem),
  ô dán biến động số dư dưới danh sách. Ít đơn thì vẫn dồn xuống đáy (`.gap`). ▲ = đưa lên trên màn hình = `moveOrder(i,1)`.
  Mở app / đổi tab thì cuộn xuống đáy (`toEnd`); `render()` giữ khoảng cách tới đáy trang (nội dung vẽ ở `paintList`).
  "Xóa hết đơn" ở trên cùng (người dùng yêu cầu). Thanh ngày cũ `#dayBar` cũng nằm trong `.topbar` để luôn thấy "Về hôm nay".
- Hiển thị tiền dùng `mk(v)` (dạng 100k, 3.965k; bỏ phần lẻ < 50đ). Chỉ màn hình QR cho khách hiện số chính xác.

## Nghiệp vụ (người dùng đã chốt)
- Đơn dán từ Zalo: lấy SĐT, tiền hàng, ship (mặc định 20k, nút −/+ bước 5k).
  - "10 luộc 100k" = 10 × 100k; "đơn này / tiền đồ là 165k" = tổng tiền hàng; "65l" là gõ nhầm "65k";
    "1 luộc 55m" cũng là gõ nhầm "55k" (chỉ ở dòng số lượng, cuối dòng, để "cách 50m" trong địa chỉ không thành tiền);
    giá không ghi k trên dòng số lượng ("1 trộn 65") hiểu là nghìn.
  - "ck/thu/cod 150k" = tổng tiền khách trả (hàng = tổng − ship). Các từ này chỉ tính khi đứng riêng; không dùng `\b`
    trong regex vì JS coi chữ có dấu là ranh giới ("1 luôck 100k" từng bị hiểu là "ck 100k").
    "20k ship" = ship 20k, nhưng "100k ship 25k" thì 100k là tiền hàng.
  - Không ghi giá thì tra bảng giá (sửa được trong ⚙), dòng trên ưu tiên trước:
    bé/nhỏ 55k · sốt me/me 55k · rút xương/trộn 65k · ớt xanh/cay 75k · lắc/cóc 55k · mắm 55k · to 100k · luộc/thảo quả 100k.
  - "ruts xương" (gõ nhầm), "không xương", "xương" đọc là "rút xương" (`XUONG_RE` trong `catalogPrice`, người dùng gặp
    "ruts xương lắc cóc" bị tính lắc cóc 55k).
  - Số ngay sau từ chỉ địa chỉ (cột, ngõ, ngách, số, nhà, phố, tầng, phòng…: `ADDR_NUM_RE`) không bao giờ là giá
    không ghi k (người dùng gặp "Ship cho c đến ngõ 6 phố X cột 5" bị cộng 5k vì dòng có chữ "ship").
  - "Xin 1 chấm bé" = xin nước chấm, KHÔNG tính tiền (người dùng yêu cầu): `FREE_RE` trong `catalogPrice`, chỉ khi món bắt
    đầu bằng "chấm"/"nước chấm" ("1 bé chấm muối" vẫn 55k); ghi giá rõ ("1 chấm 5k") thì vẫn tính.
  - Không ghi cả số lượng lẫn giá ("Hộp to tới quán…", người dùng gặp ra 0): `bareItems` tính 1 món cho mỗi chữ
    hộp/hũ/suất/phần/túi/set + món phía sau. Chỉ chạy khi cả đơn không đọc được đồng nào và phải có chữ "hộp…",
    để "cho bé", "nhà to" trong địa chỉ không bị tính tiền.
  - Khách gõ thiếu dấu: chữ không dấu khớp món đã bỏ dấu ("thảo quả nho" = nhỏ 55k, "1 tron" = trộn) qua `plainVN`/`plainWords`
    (`rp` trong `CATALOG`). Chỉ chữ hoàn toàn không dấu mới so kiểu bỏ dấu, nên "bè", "cây", "mẹ" không thành "bé", "cay", "me".
- Đơn không có SĐT vẫn tạo được (người dùng yêu cầu) nhưng KHÔNG tạo QR (nội dung CK cần SĐT): nút QR và SMS mờ
  (`.ic.off`), bấm thì báo; lướt QR (`ovIds`) bỏ qua đơn không SĐT; thu tiền mặt vẫn được. Nhập SĐT ở ⋯ là sáng lại.
  Dán nhiều đơn (≥2 SĐT, cách dòng trống, `splitMessages`): đoạn không SĐT không bị bỏ nữa — có tiền hàng riêng thì
  thành đơn không SĐT (trừ khi đoạn trước chưa có tiền hàng: khách gửi SĐT 1 tin, món 1 tin), không có thì gộp vào đoạn trước.
- QR: VietQR, nội dung `QR chan ga - <SĐT>`, số tiền = hàng + ship + 1đ. Màn QR có ô thông tin đơn (`ovInfo`: hàng + ship,
  nội dung đơn từ `noteText`) dưới dòng ngân hàng để đỡ nhầm đơn (người dùng yêu cầu); dài thì vuốt trong ô.
- Tin nhắn STK (tài khoản thứ 2) dạng: `95k / STK / Ngân hàng / Tên / Noi dung : SĐT`, không cộng 1đ.
- Tab dưới đáy: Mới / QR / SMS (đã ck/tổng) / TM (tiền mặt). Đơn chưa thu đứng trước (hiện phía dưới); tab SMS: nhắn sau đứng trước (cả chưa ck lẫn đã ck,
  theo `msgAt`), không có nút ▲▼. Nút "Nhắn lại" ở tab SMS chỉ nhắn "Alo" (`REMIND`, người dùng yêu cầu), không gửi
  lại STK, không cần tài khoản ở ⚙ và không đổi `msgAt` (đơn không nhảy chỗ).
  Bấm nhắn tin KHÔNG hiện thông báo "Đã sao chép…" (người dùng thấy phiền, nó còn che màn hình khi quay lại): app Tin
  nhắn đã mở sẵn nội dung. Tin STK vẫn chép lặng lẽ vào bộ nhớ; chỉ khi chép lỗi mới hiện thông báo + "Sao chép lại".
  "Alo" không chép. Mọi thông báo tắt khi rời app (`visibilitychange` hidden) hoặc khi chạm vào nó.
- Tab SMS: dán biến động số dư → khớp theo SĐT hoặc tên người chuyển (chữ IN HOA), rồi theo số tiền; trùng số tiền thì cho chọn.
- Dán đơn trùng (SĐT hoặc nội dung) → hỏi xác nhận. Thu QR xong → về tab Mới.
- 💰 Tiền: đếm số tờ 500k…5k đầu/cuối ngày. Hai nút lớn Đầu ngày / Cuối ngày (kèm tổng) chọn cột, mỗi lần chỉ hiện
  MỘT cột (người dùng thấy 2 cột ô cạnh nhau rối); mỗi dòng: mệnh giá, −, số tờ, +, thành tiền (`showDen`, `setDen`).
  Đầu ngày có số rồi thì mở thẳng Cuối ngày; dưới bảng có dòng so với "Tiền mặt đang có" (`denChk`). Chạm vào ô là chọn sẵn
  số cũ, gõ là thay. `paintMoney` cuộn bù để các dòng đứng yên khi phần tổng ở trên dài thêm (không thì chạm nhầm dòng). Được hưởng = (cuối − đầu) + mua đồ − nợ + số dư TK QR + số dư TK SMS
  + SMS chưa ck; số dư TK QR = QR đã thu − rút QR + cộng/trừ QR; số dư TK SMS = SMS đã ck − rút SMS + cộng/trừ SMS
  (đúng tiền thật trong TK; người dùng yêu cầu: đã ck 810k + cộng 2.700k phải ra 3.510k). "SMS chưa ck" là dòng đỏ
  riêng ngay dưới, vẫn cộng vào được hưởng (tổng không đổi so với trước).
  Thẻ đầu tab SMS: "Đã ck x / tổng" chỉ cộng đơn; khi có cộng/trừ SMS hoặc rút SMS thì thêm dòng "Số dư TK SMS" = `balS`
  (người dùng thấy "Đã ck" vẫn 810k nên hỏi). Về tab SMS là dòng này cập nhật.
  Mọi ô tiền trong 💰 (nợ, mua đồ, rút, cộng/trừ) đọc bằng `parseSigned`: gõ được số âm ("-50k", "30k-10k"). Cộng/trừ TK QR, SMS
  (`adjQ`, `adjS`, `#adjBox`) nhập TỪNG khoản: gõ số → "+ Cộng" / "− Trừ" (Enter = Cộng) → thành thẻ, chạm thẻ để xóa, có tổng ở góc
  (người dùng thấy gõ dấu phẩy nhiều lần rất khó). Rời ô mà quên bấm thì tự cộng. Vẫn lưu một chuỗi "165k+645k-50k" (`adjText`,
  `signedItems`) nên số cũ và máy khác đọc được. Các ô còn lại: dấu phẩy là CỘNG (người dùng yêu cầu): "165,645" = 165k + 645k,
  "-165,645" = trừ cả hai; "1,5tr" vẫn là 1,5 triệu; số có đuôi ",000" ("1,200,000") vẫn là một số.
  Chỗ khác (tiền hàng trong đơn, `parseMoney`) vẫn coi "165,645" là 165.645đ.
  Không cần "chốt số": đầu ngày tự lấy số tờ cuối ngày của ngày gần nhất trước đó có đếm (`carryStart`, cờ `csFrom`),
  tự cập nhật nếu sửa cuối ngày hôm trước, cho tới khi người dùng tự sửa cột đầu ngày (`csManual`).
  Sửa tay xong vẫn quay lại được (người dùng yêu cầu): nút `csBtn` "↺ Lấy lại số cuối ngày dd/mm (tổng)" về số tự lấy,
  rồi đổi thành "↩ Dùng lại số vừa nhập (tổng)" lấy lại số tự nhập (lưu ở `money.csMine`, cập nhật mỗi lần sửa cột đầu ngày).
  Enter / phím "Tiếp" xuống dòng dưới cùng cột, ô 5k là "Xong" (`enterkeyhint="done"`), không sang cột khác (người dùng
  yêu cầu). Phím "Tiếp" Android KHÔNG gửi Enter mà Chrome tự chọn ô kế, nên cột kia phải `display:none`, không hiện 2 cột cạnh nhau.
- 💰 dòng đầu tiên "💵 Tiền mặt đang có" (`cashNow`, người dùng yêu cầu: dòng "Tiền mặt (n đơn)" cộng đơn đã thu là sai
  với họ) = đầu ngày − tiền hàng MỌI đơn trong ngày (shipper trả tiền hàng trước, kể cả đơn chưa thu) + thu tiền mặt
  + rút − mua đồ + nợ. Có đếm cuối ngày thì thêm dòng "Đếm cuối ngày … chênh ±x / khớp". Dòng cũ đổi tên "Thu tiền mặt
  (n đơn)" (vẫn cộng vào Tổng đã thu). `paintMoney` gọi `paintSum` để dòng này đổi ngay khi gõ số tờ, rút, mua đồ, nợ.
- 💰 "Tổng tiền" gộp cả bảng tổng (người dùng yêu cầu, bỏ nút 📊 riêng): đầu bảng là tổng kết (`paintSum`: QR/SMS/TM,
  tiền hàng, ship + ship chưa thu, chưa thu), dưới là "Tiền được hưởng" (đếm tờ, nợ, mua đồ…). 2 nút sao chép: tổng / tiền.
  Đầu trang (người dùng yêu cầu dễ nhìn): 2 số to `.hero` Tiền mặt đang có / Được hưởng (chưa đếm cuối ngày thì ghi "chưa đếm",
  không hiện số âm vô nghĩa), dòng đếm khớp/chênh, rồi ô nhỏ `.tiles`: QR/SMS/Thu tiền mặt, hàng/ship/chưa thu.
  Bảng Được hưởng ẩn dòng mua đồ, nợ khi bằng 0.
- 📅 chỉ còn bảng tiền ship theo tháng (`paintShip`; bảng "Theo ngày" người dùng thấy thừa nên đã bỏ): Ngày | Đơn |
  Ship | Thực nhận. Ship = ship MỌI đơn theo đơn, kể cả đơn chưa thu; đơn chưa thu chỉ ghi "n đơn chưa thu" (dưới ngày).
  Thực nhận = "Được hưởng" ở 💰 của ngày đó (`dayNet` → `calcMoney(orders, money)`), vì khách bo thêm nên tiền thật
  khác tiền ship (người dùng yêu cầu: ship 500k nhưng thực nhận 520k). Ngày chưa đếm cuối ngày (`counted`: chưa ô
  cuối ngày nào có số) ghi "chưa đếm", không cộng vào tổng; đầu ngày chưa sửa tay thì lấy cuối ngày trước như `carryStart`.
  Dòng to ở đầu là "Thực nhận (đếm tiền)"; "Trung bình 1 ngày" tính theo thực nhận các ngày đã đếm.
  Bấm ngày xem mức ship + từng đơn (`shipDet`: SĐT, cách thu, hàng, ship, số tiền thu, nội dung đơn bỏ dòng "Sdt:")
  và nút mở ngày đó để sửa. Đơn chưa thu có nút "Mở đơn: nhắn nhắc / xác nhận đã thu" (`data-go`, `goOrder`, người dùng
  yêu cầu): mở ngày đó nếu khác ngày đang mở, sang đúng tab, cuộn tới thẻ đơn, tô viền vàng 5 giây (`flashId`);
  đơn ở tab Mới thì mở sẵn ⋯ để thấy "Đã thu QR".
- Sang ngày mới: đơn + bảng tiền ngày cũ cất vào `ship_hist` (không xóa). Ảnh chỉ giữ trong ngày.
- Nhập/sửa đơn ngày đã qua: 📅 → chọn ngày → "Mở ngày" (hoặc nút trong ngày đang mở rộng). `WORKDAY` đè lên `today()`;
  `loadDay()` cất ngày đang mở vào `ship_hist` rồi lấy ngày cần mở RA KHỎI `ship_hist` (để sửa/xóa không bị bản cũ đè).
  Thanh vàng + header cam khi đang mở ngày cũ; "Về hôm nay" hoặc mở lại app là về hôm nay (`WORKDAY` không lưu;
  `loadDay()` lúc khởi động lấy lại đơn hôm nay nếu đang nằm trong lịch sử). Không cho mở ngày tương lai.

## Lưu trữ
- localStorage: `ship_orders`, `ship_hist`, `ship_money`, `ship_cfgQ`, `ship_cfgB`, `ship_catalog`, `ship_photos`, `ship_tab`,
  `ship_sb` (URL + anon key Supabase), `ship_mtime` (thời điểm sửa từng khóa đồng bộ).
- Đồng bộ Supabase (tùy chọn, đăng nhập Google): bảng `ship_kv(user_id, k, v jsonb, m bigint)` có RLS theo `auth.uid()`.
  Chỉ một người dùng (chủ app). Người dùng không muốn đăng nhập email/mật khẩu; đã chọn Google thay vì bỏ hẳn đăng nhập
  (bỏ hẳn thì key thành mật khẩu duy nhất cho SĐT khách + số TK). `signInWithOAuth` google, flowType implicit,
  redirectTo = trang hiện tại; khi quay lại app (visibilitychange) đọc lại phiên.
  Khóa `cfg` và `day:YYYY-MM-DD`; bên có `m` lớn hơn thắng. Đồng bộ khi sửa (1,5 giây), khi mở lại app, mỗi 30 giây.
  SQL tạo bảng + RLS + grant: `supabase.sql` (chạy 1 lần trong SQL Editor; project mới của Supabase có thể không tự
  cấp quyền Data API cho bảng mới nên file có `grant` rõ ràng).
  Trạng thái (15/11/2026): đã tạo project Supabase `qr-ship`, đã chạy `supabase.sql`, Site URL = trang GitHub Pages,
  Redirect URLs có `https://nguyenbvqn-cpu.github.io/Qr-ship/**`. Google provider cần OAuth client của Google Cloud
  (redirect URI `https://<project>.supabase.co/auth/v1/callback`); để consent screen ở chế độ Testing với email chủ app
  là test user để chỉ người đó đăng nhập được. Google Cloud project `qr-ship` đã tạo, Google provider đã bật.
  Supabase đã tắt "Allow new users to sign up" (16/11/2026) sau khi chủ app có tài khoản Google: không ai tạo thêm
  tài khoản được. Muốn thêm máy/người khác dùng chung thì phải bật lại tạm thời.

## Cách kiểm tra
- Bài thử ở `tests/` (người dùng yêu cầu lưu lên trước khi cài lại Windows): `node tests/run-all.js` chạy hết,
  `node tests/test-parse.js index.html` chạy một bài. Mỗi bài đọc index.html, chạy mọi `<script>` trong `vm` với DOM giả
  (phần tử chỉ được tạo khi gọi `$()`), rồi in OK/FAIL. Chỉ cần Node.js, không cần cài gói nào.
  Sửa tính năng nào thì cập nhật/thêm bài thử tương ứng; chạy `node --check` cho phần script trước khi push.
- Dữ liệu trong bài thử phải là dữ liệu giả: SĐT dạng 0900000001 / 0911111111, số TK "1234", địa chỉ bịa.
  Repo công khai (GitHub Pages phục vụ cả thư mục `tests/`), nên không chép SĐT, địa chỉ, tên khách hay số TK thật vào.
- Xem thử giao diện: `node tests/serve.js` mở http://127.0.0.1:8765 (không đăng ký service worker), rồi ẩn màn khóa
  bằng CSS `#lock{display:none!important}` và bỏ class `locked` ở thẻ html.
- Không dùng `alert/confirm/prompt`: tự làm hộp thoại trong trang.
