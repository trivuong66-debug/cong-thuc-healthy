// Tạo mã QR ngay trong trình duyệt (không gọi dịch vụ ngoài). Dùng cho nút "Chuyển sang máy khác".
// Chế độ byte, mức sửa lỗi L/M (tự nâng lên M nếu không phải tăng cỡ mã). Theo thuật toán của Project Nayuki (MIT).
// taoQR(chữ) -> {n: cạnh, o: hàm (x, y) -> true nếu ô đen}; qrSvg(chữ) -> chuỗi <svg>.
(function () {
  'use strict';
  // [mức][phiên bản]: số byte sửa lỗi mỗi khối, số khối. Mức 0 = L, 1 = M.
  const ECC = [
    [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28]
  ];
  const KHOI = [
    [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
    [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49]
  ];
  const BIT_MUC = [1, 0]; // bit định dạng: L = 01, M = 00

  function soOThô(v) {
    let r = (16 * v + 128) * v + 64;
    if (v >= 2) {
      const na = Math.floor(v / 7) + 2;
      r -= (25 * na - 10) * na - 55;
      if (v >= 7) r -= 36;
    }
    return r;
  }
  const soByteDuLieu = (v, m) => Math.floor(soOThô(v) / 8) - ECC[m][v] * KHOI[m][v];

  function nhanGF(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  }
  function daThucChia(bac) {
    const r = new Array(bac).fill(0);
    r[bac - 1] = 1;
    let goc = 1;
    for (let i = 0; i < bac; i++) {
      for (let j = 0; j < r.length; j++) {
        r[j] = nhanGF(r[j], goc);
        if (j + 1 < r.length) r[j] ^= r[j + 1];
      }
      goc = nhanGF(goc, 0x02);
    }
    return r;
  }
  function phanDu(data, chia) {
    const r = chia.map(() => 0);
    for (const b of data) {
      const f = b ^ r.shift();
      r.push(0);
      chia.forEach((c, i) => { r[i] ^= nhanGF(c, f); });
    }
    return r;
  }

  // ep = 1: bắt buộc mức M (để thử)
  function taoQR(chu, ep) {
    const bytes = Array.from(new TextEncoder().encode(chu));
    let v = 0, m = ep ? 1 : 0;
    for (let t = 1; t <= 40; t++) {
      const can = 4 + (t <= 9 ? 8 : 16) + bytes.length * 8;
      if (can <= soByteDuLieu(t, m) * 8) { v = t; break; }
    }
    if (!v) throw new Error('Quá dài để làm mã QR');
    if ((4 + (v <= 9 ? 8 : 16) + bytes.length * 8) <= soByteDuLieu(v, 1) * 8) m = 1;

    // Dữ liệu: chế độ byte, độ dài, các byte, kết thúc, đệm
    const bit = [];
    const them = (val, n) => { for (let i = n - 1; i >= 0; i--) bit.push((val >>> i) & 1); };
    them(4, 4);
    them(bytes.length, v <= 9 ? 8 : 16);
    bytes.forEach(b => them(b, 8));
    const sucChua = soByteDuLieu(v, m) * 8;
    them(0, Math.min(4, sucChua - bit.length));
    them(0, (8 - bit.length % 8) % 8);
    for (let p = 0xEC; bit.length < sucChua; p ^= 0xEC ^ 0x11) them(p, 8);
    const duLieu = [];
    for (let i = 0; i < bit.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bit[i + j];
      duLieu.push(b);
    }

    // Chia khối, thêm mã sửa lỗi, xen kẽ
    const soKhoi = KHOI[m][v], eccLen = ECC[m][v], tho = Math.floor(soOThô(v) / 8);
    const soKhoiNgan = soKhoi - tho % soKhoi, daiNgan = Math.floor(tho / soKhoi);
    const chia = daThucChia(eccLen), khoi = [];
    for (let i = 0, k = 0; i < soKhoi; i++) {
      const d = duLieu.slice(k, k + daiNgan - eccLen + (i < soKhoiNgan ? 0 : 1));
      k += d.length;
      const e = phanDu(d, chia);
      if (i < soKhoiNgan) d.push(0);
      khoi.push(d.concat(e));
    }
    const tu = [];
    for (let i = 0; i < khoi[0].length; i++) {
      khoi.forEach((b, j) => { if (i !== daiNgan - eccLen || j >= soKhoiNgan) tu.push(b[i]); });
    }

    // Lưới ô
    const n = v * 4 + 17;
    const o = [], co = [];
    for (let y = 0; y < n; y++) { o.push(new Array(n).fill(false)); co.push(new Array(n).fill(false)); }
    const dat = (x, y, den) => { o[y][x] = den; co[y][x] = true; };
    for (let i = 0; i < n; i++) { dat(6, i, i % 2 === 0); dat(i, 6, i % 2 === 0); }
    const dinhVi = (cx, cy) => {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy;
        if (x >= 0 && x < n && y >= 0 && y < n) dat(x, y, d !== 2 && d !== 4);
      }
    };
    dinhVi(3, 3); dinhVi(n - 4, 3); dinhVi(3, n - 4);
    if (v > 1) {
      const na = Math.floor(v / 7) + 2;
      const buoc = Math.floor((v * 8 + na * 3 + 5) / (na * 4 - 4)) * 2;
      const vt = [6];
      for (let p = n - 7; vt.length < na; p -= buoc) vt.splice(1, 0, p);
      for (let i = 0; i < na; i++) for (let j = 0; j < na; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) continue;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) dat(vt[i] + dx, vt[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
    const dinhDang = mask => {
      const d = BIT_MUC[m] << 3 | mask;
      let r = d;
      for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const b = (d << 10 | r) ^ 0x5412, g = i => ((b >>> i) & 1) !== 0;
      for (let i = 0; i <= 5; i++) dat(8, i, g(i));
      dat(8, 7, g(6)); dat(8, 8, g(7)); dat(7, 8, g(8));
      for (let i = 9; i < 15; i++) dat(14 - i, 8, g(i));
      for (let i = 0; i < 8; i++) dat(n - 1 - i, 8, g(i));
      for (let i = 8; i < 15; i++) dat(8, n - 15 + i, g(i));
      dat(8, n - 8, true);
    };
    dinhDang(0);
    if (v >= 7) {
      let r = v;
      for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
      const b = v << 12 | r;
      for (let i = 0; i < 18; i++) {
        const den = ((b >>> i) & 1) !== 0, a = n - 11 + i % 3, c = Math.floor(i / 3);
        dat(a, c, den); dat(c, a, den);
      }
    }

    // Đặt dữ liệu theo đường zigzag
    let i = 0;
    for (let phai = n - 1; phai >= 1; phai -= 2) {
      if (phai === 6) phai = 5;
      for (let d = 0; d < n; d++) for (let j = 0; j < 2; j++) {
        const x = phai - j, len = ((phai + 1) & 2) === 0, y = len ? n - 1 - d : d;
        if (!co[y][x] && i < tu.length * 8) { o[y][x] = ((tu[i >>> 3] >>> (7 - (i & 7))) & 1) !== 0; i++; }
      }
    }

    const dao = mask => {
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        let b;
        switch (mask) {
          case 0: b = (x + y) % 2 === 0; break;
          case 1: b = y % 2 === 0; break;
          case 2: b = x % 3 === 0; break;
          case 3: b = (x + y) % 3 === 0; break;
          case 4: b = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; break;
          case 5: b = x * y % 2 + x * y % 3 === 0; break;
          case 6: b = (x * y % 2 + x * y % 3) % 2 === 0; break;
          default: b = ((x + y) % 2 + x * y % 3) % 2 === 0;
        }
        if (b && !co[y][x]) o[y][x] = !o[y][x];
      }
    };
    // Điểm phạt (rút gọn: dãy cùng màu, ô vuông 2×2, cân bằng đen trắng) để chọn mặt nạ dễ quét
    const phat = () => {
      let p = 0, den = 0;
      for (let a = 0; a < n; a++) {
        let dh = 1, dc = 1;
        for (let b = 1; b < n; b++) {
          if (o[a][b] === o[a][b - 1]) { dh++; if (dh === 5) p += 3; else if (dh > 5) p++; } else dh = 1;
          if (o[b][a] === o[b - 1][a]) { dc++; if (dc === 5) p += 3; else if (dc > 5) p++; } else dc = 1;
        }
      }
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        if (o[y][x]) den++;
        if (x < n - 1 && y < n - 1 && o[y][x] === o[y][x + 1] && o[y][x] === o[y + 1][x] && o[y][x] === o[y + 1][x + 1]) p += 3;
      }
      return p + (Math.ceil(Math.abs(den * 20 - n * n * 10) / (n * n)) - 1) * 10;
    };
    let tot = 0, it = Infinity;
    for (let k = 0; k < 8; k++) {
      dao(k); dinhDang(k);
      const p = phat();
      if (p < it) { it = p; tot = k; }
      dao(k);
    }
    dao(tot); dinhDang(tot);
    return {n, v, muc: 'LM'[m], o: (x, y) => o[y][x]};
  }

  function qrSvg(chu, nhan) {
    const q = taoQR(chu), le = 4, c = q.n + le * 2;
    let d = '';
    for (let y = 0; y < q.n; y++) for (let x = 0; x < q.n; x++) if (q.o(x, y)) d += `M${x + le},${y + le}h1v1h-1z`;
    return `<svg viewBox="0 0 ${c} ${c}" shape-rendering="crispEdges" role="img" aria-label="${nhan || 'Mã QR'}"><rect width="${c}" height="${c}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  }

  if (typeof window !== 'undefined') { window.taoQR = taoQR; window.qrSvg = qrSvg; }
  if (typeof module !== 'undefined') module.exports = {taoQR, qrSvg};
})();
