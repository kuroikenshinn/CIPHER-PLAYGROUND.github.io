(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  if (typeof Ciphers === "undefined") {
    $("desc").textContent = "src/ciphers.js yüklenemedi. Dosyaların src/ klasöründe olduğundan emin ol.";
    return;
  }
  const select = $("cipher"), input = $("input"), output = $("output");
  let mode = "encode";

  Ciphers.list.forEach(c => select.appendChild(new Option(c.name, c.id)));

  function current() { return Ciphers.byId(select.value); }

  function renderParams() {
    const c = current();
    $("desc").textContent = c.description;
    const box = $("params");
    box.innerHTML = "";
    c.params.forEach(p => {
      const label = document.createElement("label");
      label.textContent = p.label;
      const el = document.createElement("input");
      el.type = p.type;
      el.id = "param-" + p.id;
      el.value = p.default;
      if (p.type === "number") { el.min = p.min; el.max = p.max; el.inputMode = "numeric"; }
      el.addEventListener("input", run);
      label.appendChild(el);
      box.appendChild(label);
    });
    run();
  }

  function readParams() {
    const out = {};
    current().params.forEach(p => { out[p.id] = $("param-" + p.id).value; });
    return out;
  }

  function run() {
    const c = current();
    let result = "", error = "";
    try {
      result = c[mode](input.value, readParams());
    } catch (e) {
      error = e.message;
    }
    output.value = result;
    $("error").textContent = input.value ? error : "";
    renderAnalysis(mode === "encode" ? result : input.value);
  }

  function renderAnalysis(cipherText) {
    const f = Ciphers.letterFrequency(cipherText);
    const box = $("freq");
    box.innerHTML = "";
    const max = Math.max(...f.percent, 1);
    f.percent.forEach((pct, i) => {
      const col = document.createElement("div");
      col.className = "col";
      col.title = String.fromCharCode(65 + i) + ": %" + pct.toFixed(1);
      const bar = document.createElement("div");
      bar.className = "bar";
      bar.style.height = (pct / max * 100) + "%";
      const lab = document.createElement("span");
      lab.textContent = String.fromCharCode(65 + i);
      col.append(bar, lab);
      box.appendChild(col);
    });
    $("freqNote").textContent = f.total
      ? f.total + " harf sayıldı. Basit değiştirme şifrelerinde en sık harf çoğunlukla dilin en sık harfine denk gelir (İngilizce'de E, Türkçe'de A)."
      : "Harf bulunamadı.";

    const isCaesar = current().id === "caesar";
    $("brutePanel").hidden = !isCaesar;
    if (isCaesar) {
      const list = $("brute");
      list.innerHTML = "";
      if (cipherText.trim()) {
        Ciphers.bruteForceCaesar(cipherText).forEach(r => {
          const li = document.createElement("li");
          const b = document.createElement("b");
          b.textContent = r.shift;
          li.append(b, document.createTextNode(r.text.slice(0, 80)));
          list.appendChild(li);
        });
      }
    }
  }

  function setMode(m) {
    mode = m;
    $("modeEnc").setAttribute("aria-pressed", String(m === "encode"));
    $("modeDec").setAttribute("aria-pressed", String(m === "decode"));
    run();
  }

  select.addEventListener("change", renderParams);
  input.addEventListener("input", run);
  $("modeEnc").addEventListener("click", () => setMode("encode"));
  $("modeDec").addEventListener("click", () => setMode("decode"));
  $("swap").addEventListener("click", () => {
    if (!output.value) return;
    input.value = output.value;
    setMode(mode === "encode" ? "decode" : "encode");
  });
  $("clear").addEventListener("click", () => { input.value = ""; run(); });
  $("copy").addEventListener("click", () => {
    const b = $("copy");
    const done = () => { b.textContent = "Kopyalandı"; setTimeout(() => { b.textContent = "Kopyala"; }, 1200); };
    if (navigator.clipboard) navigator.clipboard.writeText(output.value).then(done, () => output.select());
    else { output.select(); document.execCommand("copy"); done(); }
  });

  renderParams();
})();
