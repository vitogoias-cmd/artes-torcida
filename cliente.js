const $ = id => document.getElementById(id);
let ped = null, timer = null, buscando = false;
const partes = () => location.hash.match(/^#([0-9a-f]{16})\.([\w-]{22})$/);

function mostrar(qual) { for (const s of ["aviso", "pagar", "liberado"]) $(s).hidden = s !== qual; }
function avisar(titulo, txt, tentar) {
  $("titulo").textContent = titulo; $("valor").textContent = ""; $("aviso-txt").textContent = txt; $("tentar").hidden = !tentar; mostrar("aviso");
}

// API do GitHub: resposta na hora, mas limitada por hora. Página publicada: sem limite, atrasa ~1 min.
async function buscar(id, naHora) {
  const { dono, site } = window.REPO;
  let api404 = false;
  if (naHora) {
    try {
      const r = await fetch(`https://api.github.com/repos/${dono}/${site}/contents/d/${id}.json`, { cache: "no-store", headers: { Accept: "application/vnd.github.raw+json" } });
      if (r.ok) return await r.json();
      api404 = r.status === 404;
    } catch { /* tenta a página publicada */ }
    if (api404) return null;
  }
  const r = await fetch(`d/${id}.json?t=${Date.now()}`, { cache: "no-store" });
  if (r.ok) return await r.json();
  if (r.status === 404) return null;
  throw new Error("rede");
}

function pintar() {
  $("marca").textContent = ped.marca;
  $("titulo").textContent = ped.titulo;
  $("valor").textContent = Comum.brl(ped.valor);
  document.title = `${ped.titulo} | ${ped.marca}`;
  $("ingresso").classList.toggle("pago", ped.liberado);
  if (ped.liberado && Comum.linkOk(ped.link)) {
    clearInterval(timer); timer = null;
    $("baixar").href = ped.link; mostrar("liberado"); return;
  }
  $("pix").textContent = Comum.pix(ped.pix, ped.valor);
  $("recebedor").textContent = ped.pix.nome;
  const msg = `Oi! Paguei "${ped.titulo}" (${Comum.brl(ped.valor)}). Segue o comprovante. Pedido ${partes()[1].slice(0, 6)}`;
  $("comprovante").href = `https://wa.me/${ped.whatsapp}?text=${encodeURIComponent(msg)}`;
  mostrar("pagar");
  if (!timer) timer = setInterval(() => { if (!document.hidden) atualizar(false); }, 20000);
}

async function atualizar(naHora, clicou) {
  const p = partes();
  if (!p) return avisar("Área de entrega", "Abra o link que você recebeu para ver seu pedido.", false);
  if (buscando) return;
  buscando = true;
  if (clicou) $("estado").textContent = "Conferindo.";
  try {
    const cx = await buscar(p[1], naHora);
    if (!cx) { if (!ped) avisar("Pedido não encontrado", "Confira se o link está completo. Se acabou de receber, espere um minuto e tente de novo.", true); return; }
    let novo;
    try { novo = await Comum.abrir(p[2], cx); }
    catch { if (!ped) avisar("Link incompleto", "Copie o link inteiro da mensagem que você recebeu e abra de novo.", false); return; }
    ped = novo; pintar();
    if (clicou && !ped.liberado) $("estado").textContent = "Ainda não. Assim que o pagamento for conferido, o botão aparece aqui.";
  } catch {
    if (!ped) avisar("Sem conexão", "Não deu para buscar seu pedido. Confira a internet e tente de novo.", true);
    else if (clicou) $("estado").textContent = "Não deu para conferir agora. Tente de novo em instantes.";
  } finally { buscando = false; }
}

$("copiar").onclick = e => Comum.copiar($("pix").textContent, e.currentTarget);
$("conferir").onclick = () => atualizar(true, true);
$("tentar").onclick = () => atualizar(true);
addEventListener("hashchange", () => location.reload());
document.addEventListener("visibilitychange", () => { if (!document.hidden && timer) atualizar(true); });
atualizar(true);
