/**
 * Cipher registry. Works in the browser (global `Ciphers`) and in Node (`require`).
 * Every cipher has the same shape, so the UI and the tests are generated from the registry:
 *   { id, name, description, params: [{ id, label, type, default, min, max }], encode(text, params), decode(text, params) }
 * Invalid input throws an Error with a human readable message.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Ciphers = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const A = 65, a = 97;
  const mod = (n, m) => ((n % m) + m) % m;

  function shiftLetters(text, fn) {
    return text.replace(/[A-Za-z]/g, ch => {
      const base = ch <= "Z" ? A : a;
      return String.fromCharCode(base + mod(fn(ch.charCodeAt(0) - base), 26));
    });
  }

  const toBytes = s => Array.from(new TextEncoder().encode(s));
  const fromBytes = (bytes, fatal) => new TextDecoder("utf-8", { fatal: !!fatal }).decode(Uint8Array.from(bytes));
  const hex = b => b.toString(16).padStart(2, "0");

  function parseHexBytes(s) {
    const clean = s.replace(/0x/gi, "").replace(/[\s,]+/g, "");
    if (!clean) return [];
    if (clean.length % 2 || /[^0-9a-f]/i.test(clean)) throw new Error("Geçersiz hex girdisi");
    return clean.match(/../g).map(h => parseInt(h, 16));
  }
  function decodeUtf8(bytes) {
    try { return fromBytes(bytes, true); } catch (e) { throw new Error("Sonuç geçerli bir metin değil"); }
  }

  const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  function base64Encode(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length; i += 3) {
      const b0 = bytes[i], b1 = bytes[i + 1], b2 = bytes[i + 2];
      const n = (b0 << 16) | ((b1 || 0) << 8) | (b2 || 0);
      out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] +
        (b1 === undefined ? "=" : B64[(n >> 6) & 63]) + (b2 === undefined ? "=" : B64[n & 63]);
    }
    return out;
  }
  function base64Decode(s) {
    const clean = s.replace(/\s+/g, "");
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean) || clean.length % 4) throw new Error("Geçersiz Base64 girdisi");
    const bytes = [];
    for (let i = 0; i < clean.length; i += 4) {
      const chunk = clean.slice(i, i + 4);
      const v = Array.from(chunk).map(c => (c === "=" ? 0 : B64.indexOf(c)));
      const n = (v[0] << 18) | (v[1] << 12) | (v[2] << 6) | v[3];
      bytes.push((n >> 16) & 255);
      if (chunk[2] !== "=") bytes.push((n >> 8) & 255);
      if (chunk[3] !== "=") bytes.push(n & 255);
    }
    return bytes;
  }

  function railPattern(len, rails) {
    const p = [];
    let r = 0, d = 1;
    for (let i = 0; i < len; i++) {
      p.push(r);
      if (rails > 1) { if (r === 0) d = 1; else if (r === rails - 1) d = -1; r += d; }
    }
    return p;
  }
  function railOrder(len, rails) {
    const pattern = railPattern(len, rails);
    return Array.from({ length: len }, (_, i) => i).sort((x, y) => pattern[x] - pattern[y] || x - y);
  }

  const AFFINE_A = [1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25];
  const modInverse = n => AFFINE_A.find(x => (n * x) % 26 === 1);

  function vigenere(text, key, sign) {
    const k = (key || "").replace(/[^a-z]/gi, "").toLowerCase();
    if (!k) throw new Error("Anahtar yalnızca harf içermeli ve boş olmamalı");
    let i = 0;
    return text.replace(/[A-Za-z]/g, ch => {
      const base = ch <= "Z" ? A : a;
      const shift = k.charCodeAt(i++ % k.length) - a;
      return String.fromCharCode(base + mod(ch.charCodeAt(0) - base + sign * shift, 26));
    });
  }

  function xorHex(bytes, key) {
    const k = toBytes(key || "");
    if (!k.length) throw new Error("Anahtar boş olamaz");
    return bytes.map((b, i) => b ^ k[i % k.length]);
  }

  const intParam = (v, name, min, max) => {
    const n = Number(v);
    if (!Number.isInteger(n) || n < min || n > max) throw new Error(name + " " + min + " ile " + max + " arasında bir tam sayı olmalı");
    return n;
  };

  const list = [
    {
      id: "caesar", name: "Caesar", description: "Her harfi alfabede sabit sayıda kaydırır.",
      params: [{ id: "shift", label: "Kaydırma", type: "number", default: 3, min: -25, max: 25 }],
      encode: (t, p) => shiftLetters(t, x => x + intParam(p.shift, "Kaydırma", -25, 25)),
      decode: (t, p) => shiftLetters(t, x => x - intParam(p.shift, "Kaydırma", -25, 25))
    },
    {
      id: "rot13", name: "ROT13", description: "13 kaydırmalı Caesar. Aynı işlem hem şifreler hem çözer.", params: [],
      encode: t => shiftLetters(t, x => x + 13), decode: t => shiftLetters(t, x => x + 13)
    },
    {
      id: "atbash", name: "Atbash", description: "Alfabeyi tersine çevirir (A↔Z, B↔Y...).", params: [],
      encode: t => shiftLetters(t, x => 25 - x), decode: t => shiftLetters(t, x => 25 - x)
    },
    {
      id: "vigenere", name: "Vigenère", description: "Anahtar kelimeyle değişen kaydırma uygular.",
      params: [{ id: "key", label: "Anahtar", type: "text", default: "LEMON" }],
      encode: (t, p) => vigenere(t, p.key, 1), decode: (t, p) => vigenere(t, p.key, -1)
    },
    {
      id: "railfence", name: "Rail Fence", description: "Metni zikzak çizgilerde yazıp satır satır okur.",
      params: [{ id: "rails", label: "Ray sayısı", type: "number", default: 3, min: 2, max: 20 }],
      encode(t, p) {
        const n = intParam(p.rails, "Ray sayısı", 2, 20), ch = Array.from(t);
        return railOrder(ch.length, n).map(i => ch[i]).join("");
      },
      decode(t, p) {
        const n = intParam(p.rails, "Ray sayısı", 2, 20), ch = Array.from(t), out = [];
        railOrder(ch.length, n).forEach((pos, k) => { out[pos] = ch[k]; });
        return out.join("");
      }
    },
    {
      id: "affine", name: "Affine", description: "E(x) = (a·x + b) mod 26. a, 26 ile aralarında asal olmalı.",
      params: [
        { id: "a", label: "a", type: "number", default: 5, min: 1, max: 25 },
        { id: "b", label: "b", type: "number", default: 8, min: 0, max: 25 }
      ],
      encode(t, p) {
        const a_ = Number(p.a), b_ = intParam(p.b, "b", 0, 25);
        if (!AFFINE_A.includes(a_)) throw new Error("a değeri 26 ile aralarında asal olmalı: " + AFFINE_A.join(", "));
        return shiftLetters(t, x => a_ * x + b_);
      },
      decode(t, p) {
        const a_ = Number(p.a), b_ = intParam(p.b, "b", 0, 25);
        if (!AFFINE_A.includes(a_)) throw new Error("a değeri 26 ile aralarında asal olmalı: " + AFFINE_A.join(", "));
        const inv = modInverse(a_);
        return shiftLetters(t, x => inv * (x - b_));
      }
    },
    {
      id: "base64", name: "Base64", description: "UTF-8 metni Base64 olarak kodlar.", params: [],
      encode: t => base64Encode(toBytes(t)), decode: t => decodeUtf8(base64Decode(t))
    },
    {
      id: "hex", name: "Hex", description: "Baytları onaltılık sayılara çevirir.", params: [],
      encode: t => toBytes(t).map(hex).join(" "), decode: t => decodeUtf8(parseHexBytes(t))
    },
    {
      id: "binary", name: "Binary", description: "Her baytı 8 bitlik ikili sayıya çevirir.", params: [],
      encode: t => toBytes(t).map(b => b.toString(2).padStart(8, "0")).join(" "),
      decode(t) {
        const clean = t.replace(/\s+/g, "");
        if (!/^[01]*$/.test(clean) || clean.length % 8) throw new Error("Geçersiz binary girdisi (8'in katı uzunlukta 0 ve 1 olmalı)");
        return decodeUtf8((clean.match(/.{8}/g) || []).map(b => parseInt(b, 2)));
      }
    },
    {
      id: "xor", name: "XOR", description: "Baytları anahtarla XOR'lar, çıktıyı hex verir.",
      params: [{ id: "key", label: "Anahtar", type: "text", default: "key" }],
      encode: (t, p) => xorHex(toBytes(t), p.key).map(hex).join(" "),
      decode: (t, p) => decodeUtf8(xorHex(parseHexBytes(t), p.key))
    }
  ];

  const byId = id => list.find(c => c.id === id);

  /** Counts A-Z letters (case-insensitive). Returns { counts, total, percent } with 26-item arrays. */
  function letterFrequency(text) {
    const counts = new Array(26).fill(0);
    for (const ch of text.toUpperCase()) {
      const c = ch.charCodeAt(0) - A;
      if (ch.length === 1 && c >= 0 && c < 26) counts[c]++;
    }
    const total = counts.reduce((x, y) => x + y, 0);
    return { counts, total, percent: counts.map(c => (total ? (c / total) * 100 : 0)) };
  }

  /** Tries every Caesar shift. Returns 26 { shift, text } results. */
  function bruteForceCaesar(text) {
    return Array.from({ length: 26 }, (_, shift) => ({ shift, text: shiftLetters(text, x => x - shift) }));
  }

  return { list, byId, letterFrequency, bruteForceCaesar };
});
