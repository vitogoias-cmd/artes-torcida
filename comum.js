// Funções usadas pela página do cliente e pelo painel (e pelos testes em Node)
const Comum = (() => {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = u => { let s = ""; for (const x of u) s += String.fromCharCode(x); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  const url64 = u => b64(u).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const aleatorio = n => url64(crypto.getRandomValues(new Uint8Array(n)));
  const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, "0")).join("");

  const chave = (k, uso) => crypto.subtle.importKey("raw", unb64(k), "AES-GCM", false, [uso]);
  async function fechar(k, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const c = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await chave(k, "encrypt"), enc.encode(JSON.stringify(obj)));
    return { i: b64(iv), c: b64(new Uint8Array(c)) };
  }
  async function abrir(k, cx) {
    const p = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(cx.i) }, await chave(k, "decrypt"), unb64(cx.c));
    return JSON.parse(dec.decode(p));
  }

  const paraB64 = t => b64(enc.encode(t));
  const deB64 = s => dec.decode(unb64(s.replace(/\s/g, "")));

  const brl = n => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const linkOk = s => { try { return new URL(s).protocol === "https:"; } catch { return false; } };

  // Pix copia e cola (padrão BR Code do Banco Central)
  const tlv = (id, v) => id + String(v.length).padStart(2, "0") + v;
  function crc16(s) {
    let c = 0xFFFF;
    for (let i = 0; i < s.length; i++) {
      c ^= s.charCodeAt(i) << 8;
      for (let j = 0; j < 8; j++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF;
    }
    return c.toString(16).toUpperCase().padStart(4, "0");
  }
  const semAcento = (s, n) => s.normalize("NFD").replace(/[^A-Za-z0-9 ]/g, "").toUpperCase().trim().slice(0, n).trim();
  function pix({ chave, nome, cidade }, valor) {
    const p = tlv("00", "01") + tlv("26", tlv("00", "br.gov.bcb.pix") + tlv("01", chave)) +
      tlv("52", "0000") + tlv("53", "986") + tlv("54", valor.toFixed(2)) + tlv("58", "BR") +
      tlv("59", semAcento(nome, 25)) + tlv("60", semAcento(cidade, 15)) + tlv("62", tlv("05", "***")) + "6304";
    return p + crc16(p);
  }

  // Ajusta a chave Pix ao formato que os bancos exigem. Devolve null se estiver errada.
  function chavePix(tipo, v) {
    v = v.trim(); const d = v.replace(/\D/g, "");
    if (tipo === "cpf") return d.length === 11 ? d : null;
    if (tipo === "cnpj") return d.length === 14 ? d : null;
    if (tipo === "telefone") { const t = d.length > 11 && d.startsWith("55") ? d.slice(2) : d; return t.length === 11 ? "+55" + t : null; }
    if (tipo === "email") return /^\S+@\S+\.\S+$/.test(v) && v.length <= 77 ? v.toLowerCase() : null;
    return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v) ? v.toLowerCase() : null;
  }
  // Aceita "50", "50,00", "1.250,00" e "50.00"
  function valor(t) {
    t = t.replace(/[R$\s]/g, "");
    if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) t = t.replace(/\./g, "");
    t = t.replace(",", ".");
    return /^\d+(\.\d{1,2})?$/.test(t) && +t > 0 ? +t : null;
  }

  // O que o cliente pode ver. O link do Drive só entra depois de liberado.
  function pacote(ped, cfg) {
    const o = { titulo: ped.titulo, valor: ped.valor, marca: cfg.marca, whatsapp: cfg.whatsapp, pix: cfg.pix, liberado: ped.status === "liberado" };
    if (o.liberado) o.link = ped.link;
    return o;
  }

  async function copiar(texto, btn) {
    let ok = true;
    try { await navigator.clipboard.writeText(texto); }
    catch {
      const t = document.createElement("textarea"); t.value = texto; document.body.append(t); t.select();
      ok = document.execCommand("copy"); t.remove();
    }
    if (!btn.dataset.txt) btn.dataset.txt = btn.textContent;
    btn.textContent = ok ? "Copiado" : "Não deu para copiar";
    clearTimeout(btn._t); btn._t = setTimeout(() => (btn.textContent = btn.dataset.txt), 1800);
  }
  return { aleatorio, hex, fechar, abrir, paraB64, deB64, brl, linkOk, pix, crc16, chavePix, valor, pacote, copiar };
})();
if (typeof module !== "undefined") module.exports = Comum;
