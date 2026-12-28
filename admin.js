const $ = id => document.getElementById(id);
const R = window.REPO, GUARDA = "artes-torcida-token";
let token = localStorage.getItem(GUARDA) || "", base = null, sha = null, ocupado = false;

// ---------- GitHub ----------
async function gh(repo, caminho, metodo = "GET", corpo) {
  let r;
  try {
    r = await fetch(`https://api.github.com/repos/${R.dono}/${repo}/contents/${caminho}`, {
      method: metodo, cache: "no-store",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
      body: corpo ? JSON.stringify(corpo) : undefined
    });
  } catch { throw new Error("Sem conexão com o GitHub. Confira a internet e tente de novo."); }
  if (r.status === 404 && metodo === "GET") return null;
  if (r.ok) return r.json();
  const erro = {
    401: "A chave de acesso não vale mais. Saia e entre com uma nova.",
    403: "A chave não tem permissão, ou o GitHub pediu uma pausa. Confira se Contents está em Read and write.",
    404: "A chave não alcança os dois repositórios. Crie outra marcando os dois.",
    409: "Os pedidos mudaram em outro aparelho. Recarregue a página e tente de novo."
  }[r.status] || `O GitHub respondeu com erro ${r.status}. Tente de novo.`;
  throw new Error(erro);
}
async function carregar() {
  const f = await gh(R.privado, "pedidos.json");
  if (!f) throw new Error("A chave não alcança o repositório de pedidos. Crie outra marcando os dois repositórios.");
  sha = f.sha; base = JSON.parse(Comum.deB64(f.content));
}
async function salvar(nova, motivo) {
  const r = await gh(R.privado, "pedidos.json", "PUT", { message: motivo, content: Comum.paraB64(JSON.stringify(nova, null, 1)), sha });
  sha = r.content.sha; base = nova;
}
async function publicar(p) {
  const caminho = `d/${p.id}.json`, atual = await gh(R.site, caminho);
  const cx = await Comum.fechar(p.key, Comum.pacote(p, p.cfg));
  await gh(R.site, caminho, "PUT", { message: "Atualiza pedido", content: Comum.paraB64(JSON.stringify(cx)), sha: atual ? atual.sha : undefined });
}
const copiaBase = () => JSON.parse(JSON.stringify(base));

// ---------- Tela ----------
function tela(t) {
  for (const x of ["entrar", "config", "pedidos"]) $("t-" + x).hidden = x !== t;
  $("nav").hidden = t === "entrar";
  $("ir-config").textContent = t === "config" && base && base.config ? "Voltar aos pedidos" : "Meus dados";
}
function dizer(txt, erro) { $("msg").textContent = txt; $("msg").hidden = !txt; $("msg").classList.toggle("erro", !!erro); if (erro) $("msg").scrollIntoView({ block: "center" }); }
async function fazer(espera, fn) {
  if (ocupado) return;
  ocupado = true; document.body.classList.add("ocupado"); dizer(espera);
  try { dizer((await fn()) || ""); } catch (e) { dizer(e.message, true); }
  finally { ocupado = false; document.body.classList.remove("ocupado"); }
}
const enderecoCliente = p => new URL("./", location.href.split("#")[0]).href + `#${p.id}.${p.key}`;
const mensagem = p => p.status === "liberado"
  ? `Pagamento confirmado! "${p.titulo}" já está liberado para baixar:\n${enderecoCliente(p)}`
  : `Sua arte está pronta: "${p.titulo}" (${Comum.brl(p.valor)}).\nPague no Pix, mande o comprovante e baixe por aqui:\n${enderecoCliente(p)}`;

function el(tag, props = {}, ...filhos) { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e; }
function listar() {
  $("vazio").hidden = base.pedidos.length > 0;
  $("pedidos").replaceChildren(...base.pedidos.map(p => {
    const lib = p.status === "liberado";
    const bts = el("div", { className: "acoes" });
    if (!lib) bts.append(el("button", { className: "btn", textContent: "Liberar", onclick: () => liberar(p.id) }));
    bts.append(
      el("button", { className: "btn vazado", textContent: "Copiar mensagem", onclick: e => Comum.copiar(mensagem(p), e.currentTarget) }),
      el("a", { className: "btn vazado", textContent: "Mandar no WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(mensagem(p))}`, target: "_blank", rel: "noopener noreferrer" }),
      el("button", { className: "link", textContent: "Excluir", onclick: () => excluir(p.id) }));
    return el("li", { className: lib ? "ok" : "" },
      el("div", { className: "resumo" },
        el("div", {}, el("h3", { textContent: p.titulo }), el("p", { textContent: `${p.cliente}, pedido ${p.id.slice(0, 6)}` })),
        el("div", { className: "direita" }, el("strong", { textContent: Comum.brl(p.valor) }), el("span", { className: "selo", textContent: lib ? "Liberado" : "Aguardando pagamento" }))),
      bts);
  }));
}
function abrirConfig() {
  const c = base.config;
  if (c) { $("c-marca").value = c.marca; $("c-zap").value = c.whatsapp; $("c-tipo").value = c.pix.tipo; $("c-chave").value = c.pix.chave; $("c-nome").value = c.pix.nome; $("c-cidade").value = c.pix.cidade; }
  tela("config");
}
function inicio() { if (!base.config) return abrirConfig(); listar(); tela("pedidos"); }

// ---------- Ações ----------
function liberar(id) {
  const p = base.pedidos.find(x => x.id === id);
  if (!confirm(`O valor de ${Comum.brl(p.valor)} já caiu na sua conta?\n\nAo liberar, ${p.cliente} recebe acesso ao arquivo.`)) return;
  fazer("Liberando.", async () => {
    const nova = copiaBase(), n = nova.pedidos.find(x => x.id === id);
    n.status = "liberado";
    await publicar(n); await salvar(nova, "Libera pedido"); listar();
    return `"${n.titulo}" liberado. O botão de baixar já aparece na página do cliente.`;
  });
}
function excluir(id) {
  const p = base.pedidos.find(x => x.id === id);
  if (!confirm(`Excluir "${p.titulo}" de ${p.cliente}?\n\nO link do cliente para de funcionar.`)) return;
  fazer("Excluindo.", async () => {
    const f = await gh(R.site, `d/${id}.json`);
    if (f) await gh(R.site, `d/${id}.json`, "DELETE", { message: "Remove pedido", sha: f.sha });
    const nova = copiaBase(); nova.pedidos = nova.pedidos.filter(x => x.id !== id);
    await salvar(nova, "Remove pedido"); listar();
    return "Pedido excluído.";
  });
}
$("f-novo").onsubmit = e => {
  e.preventDefault();
  const v = Comum.valor($("n-valor").value), link = $("n-link").value.trim();
  if (!v) return dizer("Valor inválido. Escreva como 50,00.", true);
  if (!Comum.linkOk(link)) return dizer("O link do Drive precisa começar com https://", true);
  fazer("Criando pedido.", async () => {
    const p = { id: Comum.hex(8), key: Comum.aleatorio(16), titulo: $("n-titulo").value.trim(), cliente: $("n-cliente").value.trim(), valor: v, link, status: "aguardando", criado: new Date().toISOString(), cfg: base.config };
    const nova = copiaBase(); nova.pedidos.unshift(p);
    await salvar(nova, "Novo pedido"); listar();
    await publicar(p); $("f-novo").reset();
    return "Pedido criado. Agora mande a mensagem para o cliente.";
  });
};
$("f-config").onsubmit = e => {
  e.preventDefault();
  let zap = $("c-zap").value.replace(/\D/g, ""); if (zap.length === 10 || zap.length === 11) zap = "55" + zap;
  if (!/^55\d{10,11}$/.test(zap)) return dizer("WhatsApp inválido. Escreva com DDD.", true);
  const tipo = $("c-tipo").value, chave = Comum.chavePix(tipo, $("c-chave").value);
  if (!chave) return dizer("A chave Pix não combina com o tipo escolhido. Confira os dois.", true);
  fazer("Salvando.", async () => {
    const nova = copiaBase();
    nova.config = { marca: $("c-marca").value.trim(), whatsapp: zap, pix: { tipo, chave, nome: $("c-nome").value.trim(), cidade: $("c-cidade").value.trim() } };
    await salvar(nova, "Atualiza dados"); inicio();
    return "Dados salvos.";
  });
};
$("f-entrar").onsubmit = e => {
  e.preventDefault(); token = $("token").value.trim();
  fazer("Entrando.", async () => { await carregar(); localStorage.setItem(GUARDA, token); $("token").value = ""; inicio(); });
};
$("ir-config").onclick = () => { dizer(""); $("t-config").hidden ? abrirConfig() : inicio(); };
$("sair").onclick = () => { localStorage.removeItem(GUARDA); location.reload(); };

$("r1").textContent = R.site; $("r2").textContent = R.privado;
$("criar-token").href = `https://github.com/settings/personal-access-tokens/new?name=Painel+artes+torcida&target_name=${R.dono}&contents=write`;
if (token) fazer("Carregando pedidos.", async () => { try { await carregar(); inicio(); } catch (e) { tela("entrar"); $("nav").hidden = false; throw e; } });
else tela("entrar");
