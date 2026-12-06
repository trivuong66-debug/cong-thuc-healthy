// Cho phép mở trang khi không có mạng (điện thoại ở bếp, mất sóng).
// tao_web.py thay 081d8ee3f9 mỗi lần dựng để máy lấy bản mới.
const BAN = 'cong-thuc-081d8ee3f9';
const TEP = ['./', 'index.html', 'mon.js', 'qr.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'].concat(["anh/3892.jpg", "anh/3893.jpg", "anh/3894.jpg", "anh/3895.jpg", "anh/3896.jpg", "anh/3897.jpg", "anh/3898.jpg", "anh/3899.jpg", "anh/3900.jpg", "anh/3901.jpg", "anh/3902.jpg", "anh/3903.jpg", "anh/3904.jpg", "anh/3905.jpg", "anh/3906.jpg", "anh/3907.jpg", "anh/3908.jpg", "anh/3909.jpg", "anh/3910.jpg", "anh/a-banh-matcha-pho-mai.jpg", "anh/a-banh-socola-chuoi.jpg", "anh/a-chuoi-cuon-banh-trang.jpg", "anh/a-tart-khoai-lang.jpg", "anh/brownie-chuoi-cacao.jpg", "anh/brownie-chuoi-yen-mach.jpg", "anh/brownie-sua-chua-whey.jpg", "anh/cheesecake-sua-chua-hy-lap.jpg", "anh/kem-chuoi-ca-phe-cacao.jpg", "anh/kem-chuoi-matcha.jpg", "anh/kem-xoai-sua-chua.jpg", "anh/pudding-chia-matcha.jpg", "anh/r1043017671667312.jpg", "anh/r1049263047987337.jpg", "anh/r1089625774089936.jpg", "anh/r1464741439055947.jpg", "anh/r1531540808628831.jpg", "anh/r1559515242204334.jpg", "anh/r1561552205341259.jpg", "anh/r1565253458588918.jpg", "anh/r1653432819197927.jpg", "anh/r1659712888395410.jpg", "anh/r1696002455498294.jpg", "anh/r1739793810907255.jpg", "anh/r1762896507690888.jpg", "anh/r1783430309511138.jpg", "anh/r1813889776464149.jpg", "anh/r1828881871676352.jpg", "anh/r1843440857076843.jpg", "anh/r1897123574595644.jpg", "anh/r1964331024447530.jpg", "anh/r1981354746602268.jpg", "anh/r2035269913842666.jpg", "anh/r2078646342746992.jpg", "anh/r2168462137321106.jpg", "anh/r2270259187118367.jpg", "anh/r2319663705556058.jpg", "anh/r2448430195984154.jpg", "anh/r2580551022463207.jpg", "anh/r3983964691740545.jpg", "anh/r4672879182988839.jpg", "anh/r825534813978223.jpg", "anh/tiramisu-banh-gao.jpg", "anh/tiramisu-sua-chua-hy-lap.jpg", "anh/yen-mach-tiramisu.jpg"]);

// GitHub Pages cho trình duyệt giữ file 10 phút (max-age=600). 03/12/2026 anh mở trang ngay sau khi đăng thì vẫn thấy bản cũ,
// nên trang và dữ liệu luôn hỏi lại máy chủ (cache: 'no-cache' / 'reload'), không lấy bản trong bộ đệm HTTP.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(BAN).then(c => c.addAll(TEP.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== BAN).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Ảnh: lấy trong máy trước. Trang và dữ liệu: lấy mạng trước, mất mạng thì dùng bản đã lưu.
  if (u.pathname.includes('/anh/')) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
    return;
  }
  // Yêu cầu mở trang (mode 'navigate') không tạo lại được kèm tùy chọn, nên dùng URL
  const moi = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(
    fetch(moi).then(r => {
      // Máy chủ chuyển hướng (vd. thiếu dấu /): trả lời bằng chuyển hướng, vì trang mở không nhận phản hồi đã chuyển hướng
      if (r.redirected && e.request.mode === 'navigate') return Response.redirect(r.url, 302);
      const sao = r.clone();
      caches.open(BAN).then(c => c.put(e.request, sao));
      return r;
    }).catch(() => caches.match(e.request, {ignoreSearch: true}))
  );
});
