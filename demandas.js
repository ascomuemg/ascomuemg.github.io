/* Farol · Demandas: formulário público e consulta. Tudo vai direto para o recebedor da Ascom (Google Apps Script);
   esta página não guarda nada. */
(function () {
  "use strict";
  var CFG = window.FAROL_DEMANDAS || {};
  // [nome como no Farol, cidade] — unidades: a mesma lista do Calendário (config_calendario_padrao.yaml);
  // Reitoria: os órgãos da página "A Reitoria" do uemg.br. Iguais a UNIDADES em farol/modulos/demandas/site_paginas.py
  var BH = "Belo Horizonte";
  var REITORIA = [
    ["Gabinete da Reitoria e assessorias", BH], ["Pró-Reitoria de Graduação", BH],
    ["Pró-Reitoria de Pesquisa e Pós-Graduação", BH], ["Pró-Reitoria de Extensão", BH],
    ["Pró-Reitoria de Planejamento, Gestão e Finanças", BH], ["Outro órgão da Reitoria", BH]
  ];
  var UNIDADES = [
    ["Escola de Design", BH], ["Escola de Música", BH], ["Escola Guignard", BH], ["Faculdade de Educação (FaE)", BH],
    ["Faculdade de Políticas Públicas e Gestão de Negócios (FaPPGeN)", BH],
    ["Unidade Abaeté", "Abaeté"], ["Unidade Araguari", "Araguari"], ["Unidade Barbacena", "Barbacena"],
    ["Unidade Campanha", "Campanha"], ["Unidade Carangola", "Carangola"], ["Unidade Cláudio", "Cláudio"],
    ["Unidade Diamantina", "Diamantina"], ["Unidade Divinópolis", "Divinópolis"], ["Unidade Frutal", "Frutal"],
    ["Unidade Guanhães", "Guanhães"], ["Unidade Ibirité", "Ibirité"], ["Unidade Ituiutaba", "Ituiutaba"],
    ["Unidade João Monlevade", "João Monlevade"], ["Unidade Leopoldina", "Leopoldina"], ["Unidade Passos", "Passos"],
    ["Unidade Poços de Caldas", "Poços de Caldas"], ["Unidade Ubá", "Ubá"]
  ];
  var CIDADE = {};
  REITORIA.concat(UNIDADES).forEach(function (u) { CIDADE[u[0]] = u[1]; });
  window.farolUnidades = { BH: BH, REITORIA: REITORIA, UNIDADES: UNIDADES, CIDADE: CIDADE };   // usado em grafica.js
  var TIPOS = { "image/jpeg": 1, "image/png": 1, "image/webp": 1, "application/pdf": 1, "text/plain": 1,
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": 1 };
  var MAX_ARQ = 10, MAX_TOTAL = 24 * 1024 * 1024, MAX_UM = 12 * 1024 * 1024, LADO = 2400;
  var aberto = Date.now();
  var $ = function (id) { return document.getElementById(id); };

  function chamar(corpo) {
    if (!CFG.endpoint) return Promise.reject(new Error("O canal ainda está em ativação."));
    return fetch(CFG.endpoint, { method: "POST", body: JSON.stringify(corpo), redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" } })
      .then(function (r) { if (!r.ok) throw new Error("O servidor não respondeu (" + r.status + ")."); return r.json(); })
      .then(function (j) { if (!j.ok) throw new Error(j.erro || "Não foi possível concluir."); return j; });
  }
  window.farolChamar = chamar;

  function dataBR(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    return isNaN(d) ? iso : d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  }
  window.farolDataBR = dataBR;

  // --- formulário ------------------------------------------------------------------------------------------
  var form = $("form");
  if (!form) return;
  if (!CFG.endpoint) { $("aviso-ativacao").classList.remove("oculto"); $("enviar").disabled = true; }
  var sel = $("unidade");
  [["Reitoria", REITORIA, false], ["Unidades acadêmicas", UNIDADES, true]].forEach(function (g) {
    var grupo = document.createElement("optgroup");
    grupo.label = g[0];
    g[1].forEach(function (u) {
      var o = document.createElement("option");
      o.value = u[0]; o.textContent = g[2] && u[1] === BH ? u[0] + " · Belo Horizonte" : u[0];
      grupo.appendChild(o);
    });
    sel.appendChild(grupo);
  });
  var resumo = $("resumo");
  resumo.addEventListener("input", function () { $("cont").textContent = resumo.value.trim().length; });

  // Arquivos: fotos reduzidas no próprio celular/computador (lado maior 2400 px, JPEG 85%)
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
      if (arquivos.length >= MAX_ARQ) { erro(["No máximo " + MAX_ARQ + " arquivos. Use links para o resto."]); return; }
      var tipo = f.type || (/\.docx$/i.test(f.name) ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "");
      if (!TIPOS[tipo]) { erro(["Tipo não aceito: " + f.name + ". Use JPG, PNG, WebP, PDF, DOCX ou TXT (vídeos: envie um link)."]); return; }
      var item = { nome: f.name, tipo: tipo, original: f, pronto: null };
      arquivos.push(item);
      item.pronto = (tipo.indexOf("image/") === 0 ? reduzir(f) : Promise.resolve(f)).then(function (b) {
        item.blob = b;
        if (b.size > MAX_UM) throw new Error(f.name + " passa de 12 MB. Envie por link.");
        return b;
      });
      item.pronto.catch(function (e) { remover(item); erro([e.message]); });
      desenhar();
    });
  }
  function remover(item) { arquivos = arquivos.filter(function (a) { return a !== item; }); desenhar(); }
  function desenhar() {
    var ul = $("lista-arq");
    ul.innerHTML = "";
    arquivos.forEach(function (a) {
      var li = document.createElement("li");
      if (a.tipo.indexOf("image/") === 0) {
        var img = document.createElement("img"); img.alt = ""; img.src = URL.createObjectURL(a.original); li.appendChild(img);
      }
      var n = document.createElement("span"); n.className = "nome"; n.textContent = a.nome; li.appendChild(n);
      var b = document.createElement("button"); b.type = "button"; b.textContent = "Remover";
      b.setAttribute("aria-label", "Remover " + a.nome); b.onclick = function () { remover(a); }; li.appendChild(b);
      ul.appendChild(li);
    });
  }
  function reduzir(f) {
    return new Promise(function (ok) {
      var img = new Image(), url = URL.createObjectURL(f);
      img.onload = function () {
        var e = Math.min(1, LADO / Math.max(img.width, img.height));
        if (e === 1 && f.size < 3 * 1024 * 1024) { URL.revokeObjectURL(url); ok(f); return; }
        var c = document.createElement("canvas");
        c.width = Math.round(img.width * e); c.height = Math.round(img.height * e);
        var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { ok(b || f); }, "image/jpeg", 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(url); ok(f); };
      img.src = url;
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

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    $("erros").classList.add("oculto");
    var faltas = [];
    var obrig = { nome: "Nome", email: "E-mail", telefone: "Telefone ou WhatsApp", unidade: "Unidade", tipo: "O que divulgar",
      titulo: "Título" };
    Object.keys(obrig).forEach(function (k) { if (!valor(k)) faltas.push("Preencha: " + obrig[k] + "."); });
    if (valor("email") && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valor("email"))) faltas.push("Confira o e-mail.");
    if (valor("resumo").length < 80) faltas.push("Conte um pouco mais sobre a atividade (pelo menos 80 caracteres).");
    if (valor("data_inicio") && valor("data_fim") && valor("data_fim") < valor("data_inicio")) faltas.push("A data final é anterior à inicial.");
    if (!$("c_termos").checked) faltas.push("Marque que leu e aceita o Aviso de privacidade e os Termos de uso.");
    faltas = faltas.filter(function (t, i) { return faltas.indexOf(t) === i; });
    if (faltas.length) { erro(faltas); return; }

    var botao = $("enviar");
    botao.disabled = true;
    $("progresso").classList.remove("oculto");
    var barra = $("progresso-barra"), txt = $("progresso-txt");
    barra.style.width = "10%"; txt.textContent = "Preparando os arquivos…";
    Promise.all(arquivos.map(function (a) { return a.pronto; })).then(function (blobs) {
      var total = blobs.reduce(function (s, b) { return s + b.size; }, 0);
      if (total > MAX_TOTAL) throw new Error("Os arquivos somam mais de 24 MB. Envie os maiores por link.");
      return Promise.all(blobs.map(function (b, i) {
        return base64(b).then(function (s) {
          var t = b.type && TIPOS[b.type] ? b.type : arquivos[i].tipo;
          return { nome: arquivos[i].nome.replace(/\.(heic|png|webp)$/i, t === "image/jpeg" ? ".jpg" : "$&"), tipo: t, base64: s };
        });
      }));
    }).then(function (lista) {
      barra.style.width = "45%"; txt.textContent = "Enviando para a Ascom… (não feche esta página)";
      // Uma caixa só aceita os Termos, que trazem as quatro declarações (item 4); o recebedor registra as quatro.
      // O vínculo deixou de ser perguntado: o recebedor ainda exige o campo.
      var corpo = { acao: "enviar", site: form.site.value, aberto_ha: Date.now() - aberto, arquivos: lista,
        vinculo: "Não informado",
        consentimentos: { privacidade: true, veracidade: true, direitos: true, sem_garantia: true } };
      ["nome", "email", "telefone", "unidade", "curso", "tipo", "titulo", "resumo", "data_inicio", "data_fim", "horario",
        "local", "link", "credito_imagens"].forEach(function (k) { corpo[k] = valor(k); });
      corpo.porta_voz = [valor("porta_voz_nome"), valor("porta_voz_contato")].filter(Boolean).join(" · ");
      corpo.cidade = CIDADE[valor("unidade")] || "";
      return chamar(corpo);
    }).then(function (r) {
      barra.style.width = "100%";
      $("protocolo").textContent = r.protocolo;
      $("recebido").textContent = "Recebido em " + dataBR(r.recebido_em) + " · " + valor("titulo");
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
