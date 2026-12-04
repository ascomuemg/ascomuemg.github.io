/* Farol · Gráfica: formulário público de pedidos de impressão. Vai direto para o recebedor da Ascom (o mesmo das
   Demandas, com canal "grafica"); esta página não guarda nada. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var form = $("form-grafica");
  if (!form) return;
  var CFG = window.FAROL_DEMANDAS || {};
  var U = window.farolUnidades;
  var chamar = window.farolChamar;
  // Iguais a MATERIAIS em farol/modulos/grafica/cliente.py: [nome, especificação padrão, dica do campo]
  var MATERIAIS = [
    ["Cartaz", "A3 ou A4, colorido", "Ex.: A3, colorido, papel couché"],
    ["Banner", "em lona, com medidas", "Medidas, ex.: 90 × 120 cm, com ilhós"],
    ["Folder ou panfleto", "A4 dobrado ou A5", "Ex.: A4 dobrado em 3, colorido"],
    ["Certificados", "A4, papel especial", "Ex.: A4, papel 180 g, frente"],
    ["Crachás e identificação", "evento ou setor", "Ex.: crachá 10 × 14 cm com cordão"],
    ["Outro", "descreva o material", "Descreva o material, o tamanho e o papel"]
  ];
  var TIPOS = { "image/jpeg": 1, "image/png": 1, "image/webp": 1, "application/pdf": 1, "text/plain": 1,
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": 1 };
  var MAX_ARQ = 10, MAX_TOTAL = 24 * 1024 * 1024, MAX_UM = 12 * 1024 * 1024;
  var aberto = Date.now();

  // Ativação: o recebedor antigo (só Demandas) não conhece o canal; o formulário espera até ele ser atualizado.
  function emAtivacao() { $("aviso-ativacao").classList.remove("oculto"); $("enviar").disabled = true; }
  if (!CFG.endpoint) emAtivacao();
  else chamar({ acao: "canais" }).then(function (r) {
    if ((r.canais || []).indexOf("grafica") < 0) emAtivacao();
  }).catch(emAtivacao);

  // Unidades (as mesmas do pedido de divulgação)
  var sel = $("unidade");
  [["Reitoria", U.REITORIA, false], ["Unidades acadêmicas", U.UNIDADES, true]].forEach(function (g) {
    var grupo = document.createElement("optgroup");
    grupo.label = g[0];
    g[1].forEach(function (u) {
      var o = document.createElement("option");
      o.value = u[0]; o.textContent = g[2] && u[1] === U.BH ? u[0] + " · Belo Horizonte" : u[0];
      grupo.appendChild(o);
    });
    sel.appendChild(grupo);
  });

  // 1. Materiais: cartões que viram linhas com quantidade e especificação
  var cartoes = $("cartoes"), itens = $("itens");
  MATERIAIS.forEach(function (m, i) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "cartao-mat"; b.setAttribute("aria-pressed", "false");
    b.innerHTML = "<b></b><span></span>";
    b.firstChild.textContent = m[0]; b.lastChild.textContent = m[1];
    b.addEventListener("click", function () { alternar(i, b); });
    cartoes.appendChild(b);
  });
  function alternar(i, b) {
    var ligado = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", String(ligado));
    var id = "item-" + i;
    if (!ligado) { var velho = $(id); if (velho) velho.remove(); return; }
    var m = MATERIAIS[i];
    var div = document.createElement("div");
    div.className = "item-linha"; div.id = id; div.dataset.material = m[0];
    div.innerHTML = '<div class="item-nome"></div>' +
      '<div><label class="campo" for="q-' + i + '">Quantidade</label>' +
      '<input type="number" id="q-' + i + '" min="1" max="100000" step="1" inputmode="numeric" placeholder="Ex.: 50"></div>' +
      '<div class="item-espec"><label class="campo" for="e-' + i + '">Especificação <span class="opc"></span></label>' +
      '<input type="text" id="e-' + i + '" maxlength="300"></div>';
    div.querySelector(".item-nome").textContent = m[0];
    div.querySelector(".opc").textContent = m[0] === "Outro" ? "" : "(padrão: " + m[1] + ")";
    div.querySelector("#e-" + i).placeholder = m[2];
    // mantém a ordem dos cartões
    var depois = null;
    Array.prototype.forEach.call(itens.children, function (c) {
      if (!depois && Number(c.id.slice(5)) > i) depois = c;
    });
    itens.insertBefore(div, depois);
    div.querySelector("input").focus();
  }

  // 2. Prazo: aviso de antecedência em dias úteis
  var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  var iso = function (d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); };
  $("prazo").min = iso(new Date(hoje.getTime() + 86400000));
  function diasUteis(ate) {
    var n = 0, d = new Date(hoje);
    while (d < ate) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0 && d.getDay() !== 6) n++; }
    return n;
  }
  function arte() { var r = form.querySelector("input[name=arte]:checked"); return r ? r.value : ""; }
  function entrega() { var r = form.querySelector("input[name=entrega]:checked"); return r ? r.value : ""; }
  function conferirPrazo() {
    var aviso = $("aviso-prazo"), v = $("prazo").value;
    if (!v) { aviso.classList.add("oculto"); return; }
    var p = v.split("-"), n = diasUteis(new Date(+p[0], +p[1] - 1, +p[2]));
    var rec = arte() === "criar" ? 10 : 5;
    if (n < rec) {
      aviso.textContent = (n === 1 ? "Falta 1 dia útil" : "Faltam " + n + " dias úteis") + ". O recomendado é " + rec +
        (arte() === "criar" ? ", porque a Ascom vai criar a arte" : "") +
        ". Você pode enviar, mas a Gráfica pode não conseguir atender a tempo.";
      aviso.classList.remove("oculto");
    } else aviso.classList.add("oculto");
  }
  $("prazo").addEventListener("change", conferirPrazo);
  form.querySelectorAll("input[name=entrega]").forEach(function (r) {
    r.addEventListener("change", function () { $("bloco-local").classList.toggle("oculto", entrega() !== "enviar"); });
  });

  // 3. Arte: o texto vira obrigatório quando a Ascom cria
  form.querySelectorAll("input[name=arte]").forEach(function (r) {
    r.addEventListener("change", function () {
      var criar = arte() === "criar";
      $("resumo-rotulo").innerHTML = criar
        ? 'Textos e informações da arte <span class="ajuda">Título, data, horário, local, quem organiza, logos que devem aparecer e o que mais precisar constar.</span>'
        : 'Observações <span class="opc">(opcional)</span>';
      conferirPrazo();
    });
  });

  // Arquivos (sem reduzir: a arte vai para impressão)
  var arquivos = [];
  var entrada = $("arquivos"), zona = $("arrastar");
  zona.addEventListener("click", function () { entrada.click(); });
  zona.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); entrada.click(); } });
  ["dragenter", "dragover"].forEach(function (t) { zona.addEventListener(t, function (e) { e.preventDefault(); zona.classList.add("sobre"); }); });
  ["dragleave", "drop"].forEach(function (t) { zona.addEventListener(t, function (e) { e.preventDefault(); zona.classList.remove("sobre"); }); });
  zona.addEventListener("drop", function (e) { acrescentar(e.dataTransfer.files); });
  entrada.addEventListener("change", function () { acrescentar(entrada.files); entrada.value = ""; });
  function acrescentar(lista) {
    Array.prototype.forEach.call(lista, function (f) {
      if (arquivos.length >= MAX_ARQ) { erro(["No máximo " + MAX_ARQ + " arquivos."]); return; }
      var tipo = f.type || (/\.docx$/i.test(f.name) ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "");
      if (!TIPOS[tipo]) { erro(["Tipo não aceito: " + f.name + ". Use PDF, JPG, PNG, WebP, DOCX ou TXT."]); return; }
      if (f.size > MAX_UM) { erro([f.name + " passa de 12 MB. Cole um link para ele nas observações."]); return; }
      arquivos.push({ nome: f.name, tipo: tipo, blob: f });
      desenhar();
    });
  }
  function desenhar() {
    var ul = $("lista-arq");
    ul.innerHTML = "";
    arquivos.forEach(function (a) {
      var li = document.createElement("li");
      if (a.tipo.indexOf("image/") === 0) {
        var img = document.createElement("img"); img.alt = ""; img.src = URL.createObjectURL(a.blob); li.appendChild(img);
      }
      var n = document.createElement("span"); n.className = "nome"; n.textContent = a.nome; li.appendChild(n);
      var b = document.createElement("button"); b.type = "button"; b.textContent = "Remover";
      b.setAttribute("aria-label", "Remover " + a.nome);
      b.onclick = function () { arquivos = arquivos.filter(function (x) { return x !== a; }); desenhar(); };
      li.appendChild(b);
      ul.appendChild(li);
    });
  }
  function base64(blob) {
    return new Promise(function (ok, falha) {
      var r = new FileReader();
      r.onload = function () { ok(String(r.result).split(",")[1] || ""); };
      r.onerror = function () { falha(new Error("Não foi possível ler " + blob.name)); };
      r.readAsDataURL(blob);
    });
  }

  function erro(lista) {
    var box = $("erros");
    box.innerHTML = "<b>Confira antes de enviar:</b><ul>" + lista.map(function (t) {
      var li = document.createElement("li"); li.textContent = t; return li.outerHTML; }).join("") + "</ul>";
    box.classList.remove("oculto");
    box.focus();
  }
  function valor(id) { return ($(id).value || "").trim(); }
  function lerItens() {
    return Array.prototype.map.call(itens.children, function (div) {
      var i = div.id.slice(5);
      return { material: div.dataset.material, quantidade: Number($("q-" + i).value),
        especificacao: valor("e-" + i) };
    });
  }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    $("erros").classList.add("oculto");
    var faltas = [];
    var obrig = { nome: "Nome", email: "E-mail", telefone: "Telefone ou WhatsApp", unidade: "Unidade ou Pró-Reitoria",
      titulo: "Para qual evento ou ação", prazo: "Preciso pronto até" };
    Object.keys(obrig).forEach(function (k) { if (!valor(k)) faltas.push("Preencha: " + obrig[k] + "."); });
    if (valor("email") && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valor("email"))) faltas.push("Confira o e-mail.");
    var lista = lerItens();
    if (!lista.length) faltas.push("Escolha pelo menos um material.");
    lista.forEach(function (it) {
      if (!(it.quantidade >= 1 && it.quantidade <= 100000 && Math.floor(it.quantidade) === it.quantidade)) {
        faltas.push("Informe a quantidade de " + it.material + ".");
      }
      if (it.material === "Outro" && !it.especificacao) faltas.push("Descreva o material \"Outro\".");
    });
    if (valor("prazo") && valor("prazo") <= iso(hoje)) faltas.push("A data de entrega precisa ser depois de hoje.");
    if (!entrega()) faltas.push("Diga se vai retirar na Gráfica ou receber na unidade.");
    if (entrega() === "enviar" && !valor("local_entrega")) faltas.push("Informe para onde enviar o material.");
    if (!arte()) faltas.push("Diga se já tem a arte ou se a Ascom vai criar.");
    if (arte() === "pronta" && !arquivos.length) faltas.push("Anexe a arte pronta (de preferência em PDF).");
    if (arte() === "criar" && valor("resumo").length < 30) faltas.push("Mande os textos e as informações da arte.");
    if (!$("c_termos").checked) faltas.push("Marque que leu e aceita o Aviso de privacidade e os Termos de uso.");
    if (faltas.length) { erro(faltas); return; }

    var total = arquivos.reduce(function (s, a) { return s + a.blob.size; }, 0);
    if (total > MAX_TOTAL) { erro(["Os arquivos somam mais de 24 MB. Cole um link para os maiores nas observações."]); return; }
    var botao = $("enviar");
    botao.disabled = true;
    $("progresso").classList.remove("oculto");
    var barra = $("progresso-barra"), txt = $("progresso-txt");
    barra.style.width = "10%"; txt.textContent = "Preparando os arquivos…";
    Promise.all(arquivos.map(function (a) {
      return base64(a.blob).then(function (s) { return { nome: a.nome, tipo: a.tipo, base64: s }; });
    })).then(function (anexos) {
      barra.style.width = "45%"; txt.textContent = "Enviando para a Ascom… (não feche esta página)";
      var corpo = { acao: "enviar", canal: "grafica", site: form.site.value, aberto_ha: Date.now() - aberto,
        arquivos: anexos, itens: lista, entrega: entrega(), arte: arte(),
        consentimentos: { privacidade: true, veracidade: true, direitos: true, sem_garantia: true } };
      ["nome", "email", "telefone", "unidade", "curso", "titulo", "prazo", "data_evento", "local_entrega", "resumo"]
        .forEach(function (k) { corpo[k] = valor(k); });
      corpo.cidade = U.CIDADE[valor("unidade")] || "";
      return chamar(corpo);
    }).then(function (r) {
      barra.style.width = "100%";
      $("protocolo").textContent = r.protocolo;
      $("resumo-ok").textContent = lista.map(function (it) { return it.quantidade + " × " + it.material; }).join(" · ") +
        " · pronto até " + valor("prazo").split("-").reverse().join("/");
      $("recebido").textContent = "Recebido em " + window.farolDataBR(r.recebido_em) + " · " + valor("titulo");
      $("tela-form").classList.add("oculto");
      $("tela-ok").classList.remove("oculto");
      $("tela-ok").focus();
      window.scrollTo(0, 0);
    }).catch(function (e) {
      botao.disabled = false;
      $("progresso").classList.add("oculto");
      erro([e.message || "Não foi possível enviar agora. Tente de novo em alguns minutos."]);
    });
  });
})();
