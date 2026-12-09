"use strict";

const main = document.querySelector("#main");
const dialog = document.querySelector("#sheet");
const dialogTitle = document.querySelector("#dialog-title");
const dialogBody = document.querySelector("#dialog-body");
const live = document.querySelector("#announcement");
const moneyFormat = new Intl.NumberFormat("pt-BR", {style: "currency", currency: "BRL"});
const dateFormat = new Intl.DateTimeFormat("pt-BR", {day: "numeric", month: "short", year: "numeric", timeZone: "America/Sao_Paulo"});
const storageKey = "conta-em-vermelho-v1";
const brandMark = '<img class="brand-mark" src="brand-flame.svg" alt="">';
const seed = [
  {name: "Mercado da Vila", type: "Débito", amount: -10372, icon: "bag", date: "2026-12-03T12:15:00-03:00"},
  {name: "Pix de Clara Costa", type: "Pix recebido", amount: 25000, icon: "in", date: "2026-12-03T09:08:00-03:00"},
  {name: "Café da Esquina", type: "Débito", amount: -1890, icon: "coffee", date: "2026-12-02T16:30:00-03:00"},
  {name: "Pix para Rafael Lima", type: "Pix enviado", amount: -7900, icon: "out", date: "2026-12-01T13:00:00-03:00"}
];
const creditLimit = 350000;
const loanLimit = 5000000;
const loanMonthlyRate = 0.02;
const upcomingPayment = {name:"Plano de celular", amount:6490, date:"2026-12-16T12:00:00-03:00"};
const upcomingDateFormat = new Intl.DateTimeFormat("pt-BR", {dateStyle:"full", timeZone:"America/Sao_Paulo"});
const initial = {balance: 482675, bill: 87240, upcomingPaid: false, frozen: false, hidden: false, activity: seed};
const state = loadState();
let page = "inicio";
let filter = "all";
let draft = null;
let editedValues = null;
let refreshAfterDialog = false;
let dialogTrigger = null;
let period = "dez";
let helpQuery = "";
let beaIntroTimer;
let beaIntroDismissed = false;
let recipientQuery = "";
let transferAmount = "";
let routeContact = null;
let flowReturn = "inicio";
let transferReturn = "inicio";
const contacts = [
  {id:"clara", name:"Clara Costa", initials:"CC", key:"clara@example.test", frequent:true},
  {id:"rafael", name:"Rafael Lima", initials:"RL", key:"rafael@example.test", frequent:true},
  {id:"beatriz", name:"Beatriz Melo", initials:"BM", key:"beatriz@example.test"},
  {id:"daniel", name:"Daniel Ferreira", initials:"DF", key:"daniel@example.test"},
  {id:"luiza", name:"Luiza Martins", initials:"LM", key:"luiza@example.test"}
];

const returns = {
  dez: {label: "Dezembro de 2026", date: "Até 7 de dezembro de 2026", gross: 18244, tax: 4105, iof: 0},
  nov: {label: "Novembro de 2026", date: "De 1 a 30 de novembro de 2026", gross: 48732, tax: 10965, iof: 0},
  out: {label: "Outubro de 2026", date: "De 1 a 31 de outubro de 2026", gross: 46170, tax: 10388, iof: 0}
};

function loadState() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey));
    if (stored && Array.isArray(stored.activity) && Number.isSafeInteger(stored.balance) && Number.isSafeInteger(stored.bill)) return {...initial, ...stored};
  } catch {}
  return {...initial, activity: [...seed]};
}

function persist() {
  try { sessionStorage.setItem(storageKey, JSON.stringify(state)); } catch {}
}

function icon(name) {
  return '<svg class="icon" aria-hidden="true"><use href="#' + name + '"/></svg>';
}

function escapeHtml(value) {
  const node = document.createElement("span");
  node.textContent = value;
  return node.innerHTML;
}

function money(amount) {
  return state.hidden ? "••••••" : moneyFormat.format(amount / 100);
}

function signed(amount) {
  if (state.hidden) return money(amount);
  return (amount < 0 ? "−" : "+") + money(Math.abs(amount));
}

function announce(message) {
  live.textContent = message;
}

function action(kind, mark, label) {
  const content = '<span class="action-icon">' + icon(mark) + '</span><span>' + label + '</span>';
  return kind.startsWith("#") ? '<a class="action" href="' + kind + '">' + content + '</a>' :
    '<button class="action" type="button" data-dialog="' + kind + '">' + content + '</button>';
}

function balance(onHome = false) {
  const visibility = state.hidden ? "Mostrar valores" : "Ocultar valores";
  return '<section class="balance" aria-label="Saldo da conta"><div class="balance-top"><span>Saldo disponível</span><button type="button" class="icon-button" data-toggle-balance aria-label="' + visibility + '" title="' + visibility + '">' + icon(state.hidden ? "hide" : "eye") + '</button></div><div><h2' + (state.hidden ? ' aria-label="Saldo oculto"' : "") + '>' + money(state.balance) + '</h2></div>' + (onHome ? '<a class="balance-link" href="#conta">Ver detalhes da conta</a>' : '<a class="balance-link" href="#extrato">Consultar extrato</a>') + '</section>';
}

function cardPreview() {
  return '<div class="card-preview"><span>' + brandMark + '</span><div class="card-foot"><span>Crédito •• 2948</span><span class="card-circles" aria-hidden="true"><i></i><i></i></span></div></div>';
}

function bill() {
  return '<div class="bill"><span>Fatura atual</span><strong' + (state.hidden ? ' aria-label="Valor da fatura oculto"' : "") + '>' + money(state.bill) + '</strong></div><p class="bill-footer">' + (state.bill ? "Vence em 18 de dezembro" : "Fatura em dia") + '</p>';
}

function transactionList(entries, emptyMessage = "Nenhuma movimentação neste filtro.") {
  if (!entries.length) return '<p class="empty">' + emptyMessage + '</p>';
  return '<ul class="tx-list">' + entries.map(item => {
    const credit = item.amount > 0 ? " credit" : "";
    return '<li><button class="tx" type="button" data-transaction="' + state.activity.indexOf(item) + '"><span class="tile-icon' + credit + '">' + icon(item.icon) + '</span><span class="tx-info"><strong>' + escapeHtml(item.name) + '</strong><small>' + escapeHtml(item.type) + ' · ' + dateFormat.format(new Date(item.date)) + '</small></span><span class="tx-value' + credit + '"' + (state.hidden ? ' aria-label="Valor oculto"' : "") + '>' + signed(item.amount) + '</span></button></li>';
  }).join("") + '</ul>';
}

function quickActions() {
  return '<section class="quick-actions" aria-label="Ações da conta">' +
    action("#pix", "pix", "Pix") + action("pagar", "barcode", "Pagar") +
    action("#transferir", "send", "Transferir") + action("adicionar", "add", "Depositar") +
    '</section>';
}

function shortcut(mark, title, subtitle, href) {
  return '<a class="shortcut" href="' + href + '"><span class="tile-icon">' + icon(mark) +
    '</span><span><strong>' + title + '</strong>' + (subtitle ? '<small>' + subtitle + '</small>' : '') + '</span></a>';
}

function recentActivity() {
  return '<section class="panel activity"><div class="panel-title"><h2>Movimentações</h2>' +
    '<a class="text-button" href="#extrato">Ver extrato</a></div>' + transactionList(state.activity.slice(0, 3)) + '</section>';
}

function homeCredit() {
  const available = Math.max(0, creditLimit - state.bill);
  return '<section class="home-credit"><div class="panel-title"><h2>Cartão de crédito</h2></div>' +
    bill() + '<p class="credit-available">Limite disponível <strong>' + money(available) + '</strong></p>' +
    shortcut("card", "Meus cartões", "", "#cartoes") + '</section>';
}

function homeServices() {
  const due = upcomingDateFormat.format(new Date(upcomingPayment.date));
  const paymentSummary = state.upcomingPaid
    ? '<p>Nenhum pagamento previsto.</p>'
    : '<p><time datetime="2026-12-16">' + due + '</time></p><strong>' + upcomingPayment.name + '</strong>';
  return '<div class="home-services"><section class="panel home-service"><h2>Empréstimo</h2>' +
    '<p>Valor disponível para simulação</p><strong>' + money(loanLimit) + '</strong>' +
    '<button class="text-button" type="button" data-dialog="emprestimo">Simular empréstimo</button></section>' +
    '<section class="panel home-service"><h2>Próximo pagamento</h2>' + paymentSummary +
    (state.upcomingPaid ? '' : '<button class="text-button" type="button" data-dialog="proximo-pagamento">Ver pagamento</button>') +
    '</section></div>';
}

function homeDiscover() {
  const monthlyReturn = returns.dez;
  const netReturn = monthlyReturn.gross - monthlyReturn.tax - monthlyReturn.iof;
  return '<section class="home-discover" aria-labelledby="discover-title"><h2 id="discover-title">Descubra mais</h2>' +
    '<div class="discover-grid"><article class="discover-card"><img src="descubra-pagamentos.jpg" alt="" width="800" height="376" loading="lazy">' +
    '<div><h3>Organize suas contas</h3><p>Acompanhe vencimentos e simule o pagamento das suas contas.</p>' +
    '<button id="discover-payments" type="button" data-dialog="pagar" class="text-button">Abrir pagamentos</button></div></article>' +
    '<article class="discover-card"><img src="descubra-rendimentos.jpg" alt="" width="800" height="376" loading="lazy">' +
    '<div><h3>Rendimentos</h3><p>' + money(netReturn) + ' neste mês na sua conta de demonstração.</p>' +
    '<a class="text-button" aria-label="Rendimentos: consultar detalhes" href="#rendimentos">Ver rendimentos</a></div></article></div></section>';
}

function renderHome() {
  return '<section class="greeting"><h1>Olá, Marina</h1></section>' +
    '<div class="dashboard home-dashboard"><div class="home-primary">' + balance(true) + quickActions() + '</div>' +
    homeCredit() + homeServices() + recentActivity() + homeDiscover() + '</div>' + renderBeaLauncher();
}

function renderBeaLauncher() {
  return '<div class="bea-launcher"><p class="bea-intro" id="bea-intro"' + (beaIntroDismissed ? ' hidden' : '') +
    '>Sou a Bea, sua assistente virtual.</p><button class="bea-button" type="button" aria-label="Conversar com a Bea" aria-haspopup="dialog" data-bea>' +
    icon("bea-assistant") + '</button></div>';
}

function dismissBeaIntro() {
  beaIntroDismissed = true;
  main.querySelector("#bea-intro")?.setAttribute("hidden", "");
  window.clearTimeout(beaIntroTimer);
}

function openBea() {
  dismissBeaIntro();
  dialog.classList.add("bea-dialog");
  writeDialog("Bea, assistente virtual", '<p>Use apenas dados fictícios.</p>' + chatSurface());
  const log = dialogBody.querySelector("#chat-log");
  log.scrollTop = log.scrollHeight;
}

function flowBar(back, label) {
  return '<div class="flow-bar"><a class="text-button flow-back" href="#' + back + '">' + label +
    '</a><a class="icon-button flow-help" href="#ajuda" aria-label="Ajuda">' + icon("help") + '</a></div>';
}

function renderPix() {
  const pixTransactions = state.activity.filter(item => item.type === "Pix enviado" || item.type === "Pix recebido");
  return '<section class="money-flow">' + flowBar(flowReturn, "Voltar à conta") + '<h1>Área Pix</h1>' +
    '<div class="pix-actions" aria-label="Ações do Pix">' + action("#enviar-pix", "send", "Enviar Pix") +
    action("#pix-codigo", "copy", "Pix Copia e Cola") + action("#transferir", "wallet", "Transferir") +
    action("adicionar", "add", "Depositar") + '</div>' +
    '<section class="pix-history" aria-labelledby="pix-history-title"><div class="panel-title">' +
    '<h2 id="pix-history-title">Histórico do Pix</h2><a class="text-button" href="#extrato">Ver extrato</a></div>' +
    transactionList(pixTransactions.slice(0, 5), "Seus Pix enviados e recebidos vão aparecer aqui.") + '</section></section>';
}

function normalizeContact(value) {
  return value.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").trim();
}

function recipientResults(query) {
  const search = normalizeContact(query);
  const matches = contacts.filter(contact => normalizeContact(contact.name + " " + contact.key).includes(search));
  if (!matches.length) return '<p class="empty">Nenhum contato de exemplo encontrado.</p>';
  const link = contact => '<a class="contact-link" href="#' + page + '/' + contact.id +
    '"><span class="contact-avatar" aria-hidden="true">' + contact.initials + '</span><strong>' + contact.name + '</strong></a>';
  const frequent = matches.filter(contact => contact.frequent);
  const list = search ? matches : matches.filter(contact => !contact.frequent);
  return (!search && frequent.length ? '<section class="contact-section"><h2>Frequentes</h2><div class="frequent-contacts">' +
    frequent.map(link).join("") + '</div></section>' : '') +
    (list.length ? '<section class="contact-section"><h2>' + (search ? "Resultados" : "Outros contatos") +
    '</h2><ul class="contact-list">' + list.map(contact => '<li>' + link(contact) + '</li>').join("") + '</ul></section>' : '');
}

function renderTransfer() {
  const pix = page === "enviar-pix";
  const operation = pix ? "pix" : "transferir";
  if (routeContact) {
    return '<section class="money-flow">' + flowBar(page, "Voltar aos contatos") +
      '<h1>Qual é o valor?</h1><p class="transfer-party">Para <strong>' + routeContact.name + '</strong></p>' +
      '<form id="transfer-value" class="flow-form" data-operation="' + operation + '">' +
      '<label for="transfer-amount">Valor em reais</label><input id="transfer-amount" name="amount" inputmode="decimal" required maxlength="14" placeholder="0,00" autocomplete="off" aria-describedby="transfer-error">' +
      '<p class="error" id="transfer-error" role="alert"></p><button class="primary" type="submit">Revisar operação</button>' +
      '</form></section>';
  }
  return '<section class="money-flow">' + flowBar(pix ? "pix" : transferReturn, pix ? "Voltar à Área Pix" : "Voltar") +
    '<h1>Para quem você quer ' + (pix ? "enviar o Pix?" : "transferir?") + '</h1>' +
    '<label class="help-search recipient-search"><span>Buscar contato de exemplo</span><span class="search-field">' + icon("search") +
    '<input id="recipient-search" type="search" placeholder="Nome ou chave Pix de exemplo" autocomplete="off" maxlength="120"></span></label>' +
    '<div id="recipient-results" aria-live="polite">' + recipientResults(recipientQuery) + '</div></section>';
}

function renderPixCode() {
  return '<section class="money-flow">' + flowBar("pix", "Voltar à Área Pix") + '<h1>Pix Copia e Cola</h1>' +
    '<form id="pix-code-form" class="flow-form"><label for="pix-code">Código Pix de exemplo</label>' +
    '<input id="pix-code" name="code" autocomplete="off" required maxlength="40" placeholder="Digite ou cole o código" aria-describedby="code-error">' +
    '<p class="error" id="code-error" role="alert"></p><div class="dialog-actions"><button class="primary" type="submit">Continuar</button>' +
    '<button class="secondary" type="button" data-use-pix-code>Usar código de exemplo</button></div></form></section>';
}

function renderAccount() {
  return intro("Conta", "Consulte o saldo e acompanhe seu dinheiro.") +
    '<div class="dashboard"><div class="account-stack">' + balance() + quickActions() + '</div>' +
    '<section class="panel account-details"><div class="panel-title"><h2>Seu dinheiro</h2></div>' +
    shortcut("list", "Extrato completo", "Entradas e saídas da conta", "#extrato") +
    shortcut("chart", "Rendimentos", "Consulte os totais por mês", "#rendimentos") +
    '</section></div>' + recentActivity();
}

function renderReturns() {
  const entry = returns[period];
  const options = Object.entries(returns).map(([key, item]) =>
    '<option value="' + key + '"' + (key === period ? ' selected' : '') + '>' + item.label + '</option>').join("");
  return intro("Rendimentos", "Acompanhe o rendimento da sua conta de demonstração.") +
    '<section class="panel page-panel returns-panel"><label class="period-label">Período<select id="returns-period">' + options + '</select></label>' +
    '<div class="returns-total"><p>Rendimento líquido</p><strong>' + money(entry.gross - entry.tax - entry.iof) + '</strong>' +
    '<small>' + entry.date + '</small></div><dl class="return-breakdown"><div><dt>Rendimento bruto</dt><dd>' + money(entry.gross) +
    '</dd></div><div><dt>Imposto de renda</dt><dd>' + money(entry.tax) + '</dd></div><div><dt>IOF</dt><dd>' + money(entry.iof) +
    '</dd></div></dl><a class="text-button" href="#conta">Voltar à conta</a></section>';
}

function intro(title, description) {
  return '<div class="page-intro"><h1>' + title + '</h1><p>' + description + '</p></div>';
}

function renderStatement() {
  const options = [["all", "Todas"], ["credit", "Entradas"], ["debit", "Saídas"]];
  const entries = state.activity.filter(item => filter === "all" || (filter === "credit" ? item.amount > 0 : item.amount < 0));
  return intro("Extrato", "Veja o que entrou e saiu da sua conta.") + '<section class="panel page-panel" aria-label="Movimentações"><div class="filter" role="group" aria-label="Filtrar movimentações">' + options.map(([key, label]) =>
    '<button type="button" data-filter="' + key + '" aria-pressed="' + (filter === key) + '">' + label + '</button>').join("") + '</div>' + transactionList(entries) + '</section>';
}

function renderCards() {
  const status = state.frozen ? "Cartão bloqueado" : "Cartão ativo";
  return intro("Cartões", "Consulte sua fatura e controle o uso do cartão.") +
    '<div class="card-page"><section class="panel"><div class="panel-title"><h2>Meu cartão</h2></div>' + cardPreview() + bill() + '</section>' +
    '<section class="panel card-tools"><h2>Gerenciar cartão</h2><p>' + status + '</p><button type="button" class="secondary" data-dialog="bloquear">' + (state.frozen ? "Desbloquear cartão" : "Bloquear cartão") + '</button>' +
    '<button type="button" class="primary" data-dialog="fatura"' + (state.bill ? "" : " disabled") + '>Pagar fatura</button></section></div>';
}

function articles(matches) {
  if (!matches.length) return '<p class="empty">Nenhum artigo encontrado. Tente buscar por Pix, extrato ou cartão.</p>';
  return matches.map(topic => '<details><summary><span>' + topic.title + '</span><span class="article-category">' +
    topic.category + '</span></summary><div class="article-content"><p>' + topic.answer + '</p><a class="text-button" href="' +
    topic.href + '">' + topic.link + '</a></div></details>').join("");
}

function renderHelp() {
  return intro("Central de suporte", "Encontre respostas sobre o uso da conta de demonstração.") +
    '<div class="support-layout"><section class="panel support-chat-card"><span class="tile-icon">' + icon("chat") + '</span>' +
    '<div><h2>Bea, assistente virtual</h2><p>Faça uma pergunta e veja como resolver sua dúvida no protótipo.</p>' +
    '<a class="primary support-cta" href="#chat">Abrir chat</a></div></section>' +
    '<section class="panel faq" aria-labelledby="support-articles"><h2 id="support-articles">Perguntas frequentes</h2>' +
    '<label class="help-search"><span>Buscar nas perguntas</span><span class="search-field">' + icon("search") +
    '<input type="search" id="support-search" placeholder="Ex.: bloquear cartão" autocomplete="off" maxlength="160"></span></label>' +
    '<p class="sr-only" id="support-count" role="status"></p><div id="support-results">' + articles(support.results(helpQuery)) + '</div></section></div>';
}

function chatMessage(message) {
  return '<li class="chat-message ' + (message.from === "user" ? "from-user" : "from-bot") +
    '"><span class="chat-author">' + (message.from === "user" ? "Você" : "Bea") +
    '</span><p>' + escapeHtml(message.text) + '</p>' + (message.href ?
      '<a class="text-button" href="' + message.href + '">' + message.link + '</a>' : "") + '</li>';
}

function renderChat() {
  return '<a href="#ajuda" class="text-button parent-link">Central de suporte</a>' +
    '<div class="page-intro"><h1 class="bea-page-title"><span class="bea-identity" aria-hidden="true">' +
    icon("bea-assistant") + '</span>Bea, assistente virtual</h1><p>Pergunte sobre o protótipo. Use apenas dados fictícios.</p></div>' + chatSurface();
}

function chatSurface() {
  return '<section class="panel chat-panel" aria-label="Conversa com a Bea"><ol class="chat-log" id="chat-log" role="log" aria-label="Mensagens do chat">' +
    support.messages.map(chatMessage).join("") + '</ol>' +
    (support.messages.length === 1 ? '<div id="chat-starters" class="chat-starters" aria-label="Sugestões de perguntas">' +
      support.starters.map(({query, label}) => '<button class="secondary" type="button" data-question="' + query + '">' + label + '</button>').join("") + '</div>' : "") +
    '<form id="chat-form"><label for="chat-message">Sua pergunta</label><div class="composer">' +
    '<input id="chat-message" type="text" name="message" placeholder="Digite sua dúvida" required maxlength="300" autocomplete="off">' +
    '<button class="primary" type="submit">Enviar</button></div></form></section>';
}

function submitQuestion(question) {
  const messages = support.send(question);
  if (!messages.length) return;
  const scope = dialog.open ? dialogBody : main;
  const log = scope.querySelector("#chat-log");
  log.insertAdjacentHTML("beforeend", messages.map(chatMessage).join(""));
  scope.querySelector("#chat-starters")?.remove();
  const input = scope.querySelector("#chat-message");
  input.value = "";
  input.focus({preventScroll: true});
  log.scrollTop = log.scrollHeight;
}

const routes = {
  inicio: ["Minha conta", renderHome],
  conta: ["Conta", renderAccount],
  pix: ["Área Pix", renderPix],
  "enviar-pix": ["Enviar Pix", renderTransfer],
  "pix-codigo": ["Pix Copia e Cola", renderPixCode],
  transferir: ["Transferir", renderTransfer],
  extrato: ["Extrato", renderStatement],
  rendimentos: ["Rendimentos", renderReturns],
  cartoes: ["Cartões", renderCards],
  ajuda: ["Suporte", renderHelp],
  chat: ["Bea", renderChat]
};
const flowRoutes = new Set(["pix", "enviar-pix", "pix-codigo", "transferir"]);
const accountRoutes = new Set(["conta", "extrato", "rendimentos"]);

function render() {
  document.body.classList.toggle("in-flow", flowRoutes.has(page));
  main.innerHTML = routes[page][1]();
  if (page === "inicio" && !beaIntroDismissed && beaIntroTimer === undefined) {
    beaIntroTimer = window.setTimeout(dismissBeaIntro, 7000);
  }
  const recipient = main.querySelector("#recipient-search");
  if (recipient) recipient.value = recipientQuery;
  const amount = main.querySelector("#transfer-amount");
  if (amount) amount.value = transferAmount;
  document.querySelector(".breadcrumb").textContent = routes[page][0];
  const search = main.querySelector("#support-search");
  if (search) search.value = helpQuery;
  const log = main.querySelector("#chat-log");
  if (log) log.scrollTop = log.scrollHeight;
  for (const link of document.querySelectorAll("[data-page]")) {
    if (link.dataset.page === page) link.setAttribute("aria-current", "page");
    else if ((link.dataset.page === "conta" && accountRoutes.has(page)) || (link.dataset.page === "ajuda" && page === "chat")) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}

function route(moveFocus) {
  const [next, contact] = location.hash.slice(1).split("/");
  if (next === "main") return;
  if (dialog.open && dialog.classList.contains("bea-dialog")) dialog.close();
  if (!flowRoutes.has(page) && flowRoutes.has(next)) flowReturn = page === "conta" ? "conta" : "inicio";
  if (next === "transferir" && page !== "transferir") transferReturn = page === "pix" ? "pix" : flowReturn;
  if (next !== page) recipientQuery = "";
  const nextContact = (next === "enviar-pix" || next === "transferir") && contacts.find(person => person.id === contact);
  if (nextContact !== routeContact) transferAmount = "";
  routeContact = nextContact || null;
  page = Object.hasOwn(routes, next) ? next : "inicio";
  render();
  if (moveFocus) {
    const heading = main.querySelector("h1");
    heading.setAttribute("tabindex", "-1");
    heading.focus({preventScroll: true});
    window.scrollTo(0, 0);
  }
}

const operations = {
  pix: {title: "Enviar Pix", type: "Pix enviado", prefix: "Pix para "},
  transferir: {title: "Transferir", type: "Transferência", prefix: "Transferência para "},
  pagar: {title: "Pagar conta", type: "Pagamento", people: ["Internet — R$ 89,90", "Energia — R$ 143,50"], bills: [8990, 14350]},
  adicionar: {title: "Depositar", type: "Depósito", name: "Depósito na conta"},
  fatura: {title: "Pagar fatura", type: "Pagamento de fatura", name: "Fatura do cartão"},
  "proximo-pagamento": {title: "Próximo pagamento", type: "Pagamento", name: upcomingPayment.name}
};

function operationForm(kind) {
  const operation = operations[kind];
  const people = operation.people ? '<label>Conta de exemplo<select name="person" required><option value="">Selecione uma opção</option>' +
    operation.people.map((person, i) => '<option value="' + i + '">' + person + '</option>').join("") + '</select></label>' : "";
  const hasFixedAmount = kind === "fatura" || kind === "proximo-pagamento";
  const amount = operation.bills || hasFixedAmount ? "" : '<label>Valor em reais<input name="amount" inputmode="decimal" placeholder="0,00" required autocomplete="off" maxlength="14" aria-describedby="operation-error"></label>';
  const billValue = kind === "fatura" ? '<div class="review"><span>Fatura atual</span><strong>' + money(state.bill) + '</strong></div>' : "";
  const upcomingValue = kind === "proximo-pagamento"
    ? '<div class="review"><span>' + upcomingPayment.name + '</span><strong>' + money(upcomingPayment.amount) +
      '</strong><span>' + upcomingDateFormat.format(new Date(upcomingPayment.date)) + '</span></div>'
    : '';
  return '<p>Operação simulada com dados fictícios.</p><form data-operation="' + kind + '">' + people + amount + billValue + upcomingValue + '<p class="error" id="operation-error" role="alert"></p><button class="primary" type="submit">Revisar operação</button></form>';
}

function writeDialog(title, content) {
  dialogTitle.textContent = title;
  dialogBody.innerHTML = content;
  if (!dialog.open) {
    dialogTrigger = document.activeElement;
    dialog.showModal();
  }
  dialogTitle.focus({preventScroll: true});
}

function openDialog(kind) {
  if (kind === "pagar") dialog.classList.add("payment-sheet");
  if (kind === "emprestimo") {
    writeDialog("Simular empréstimo", '<p>Simulação com juros fictícios de 2% ao mês.</p>' +
      '<form id="loan-form"><label>Valor em reais<input name="amount" required inputmode="decimal" maxlength="14" placeholder="0,00" aria-describedby="loan-error"></label>' +
      '<label>Parcelas<select name="months"><option value="6">6 meses</option><option value="12">12 meses</option><option value="24">24 meses</option></select></label>' +
      '<p class="error" id="loan-error" role="alert"></p><button type="submit" class="primary">Calcular parcelas</button>' +
      '<div class="review" id="loan-result" role="status" hidden></div></form>');
  } else if (Object.hasOwn(operations, kind)) {
    writeDialog(operations[kind].title, operationForm(kind));
  } else if (kind === "notificacoes") {
    document.querySelector(".notification span")?.remove();
    writeDialog("Notificações", '<div class="review"><strong>Conta disponível</strong><span>Você pode explorar os serviços da conta de demonstração.</span></div>');
  } else if (kind === "perfil") {
    writeDialog("Meu perfil", '<div class="review"><strong>Marina Silva</strong><span>Conta de demonstração</span></div><p>Os dados deste perfil são fictícios.</p>');
  } else if (kind === "bloquear") {
    writeDialog(state.frozen ? "Desbloquear cartão" : "Bloquear cartão",
      '<p>' + (state.frozen ? "O cartão volta ao estado ativo na demonstração." : "O cartão fica bloqueado até você reativá-lo nesta tela.") +
      '</p><button type="button" class="primary" data-freeze>Confirmar</button>');
  }
}

function parseAmount(value) {
  const trimmed = value.trim();
  const normalized = /^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(trimmed) ? trimmed.replaceAll(".", "") : trimmed;
  if (!/^\d{1,8}(?:[,.]\d{1,2})?$/.test(normalized)) return 0;
  const [whole, fraction = ""] = normalized.split(/[,.]/);
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

function review(form) {
  const data = new FormData(form);
  const kind = form.dataset.operation;
  const operation = operations[kind];
  const index = Number(data.get("person"));
  const party = operation.people?.[index] ?? routeContact?.name;
  const error = form.querySelector(".error");
  const fixedAmount = kind === "fatura" ? state.bill :
    kind === "proximo-pagamento" && !state.upcomingPaid ? upcomingPayment.amount : undefined;
  const amount = operation.bills?.[index] ?? fixedAmount ?? parseAmount(String(data.get("amount")));
  const credit = kind === "adicionar";
  if (!amount) {
    error.textContent = "Informe um valor maior que zero, com até duas casas decimais.";
    return;
  }
  if (!credit && amount > state.balance) {
    error.textContent = "Saldo insuficiente para esta operação.";
    return;
  }
  const name = operation.name ?? (operation.bills ? party.split(" — ")[0] : operation.prefix + party);
  editedValues = data;
  draft = {kind, fromFlow: form.id === "transfer-value", name, type: operation.type, amount: credit ? amount : -amount, icon: credit ? "in" : "out"};
  writeDialog("Revise a operação", '<div class="review"><span>' + escapeHtml(name) + '</span><strong>' + money(amount) + '</strong></div>' +
    '<p>Confira os dados antes de confirmar a simulação.</p><div class="dialog-actions"><button type="button" class="secondary" data-edit>Voltar</button><button type="button" class="primary" data-confirm>Confirmar simulação</button></div>');
}

function confirmOperation() {
  if (!draft) return;
  const {kind, fromFlow, ...entry} = draft;
  draft = null;
  state.balance += entry.amount;
  if (kind === "fatura") state.bill = 0;
  if (kind === "proximo-pagamento") state.upcomingPaid = true;
  state.activity.unshift({...entry, date: new Date().toISOString()});
  if (fromFlow) transferAmount = "";
  persist();
  refreshAfterDialog = true;
  render();
  writeDialog("Operação concluída", '<div class="review"><strong>' + icon("check") + ' ' + money(Math.abs(entry.amount)) + '</strong><span>' + escapeHtml(entry.name) + '</span></div><p>A movimentação já aparece no extrato.</p><div class="dialog-actions"><button type="button" class="primary" ' + (fromFlow ? 'data-complete-flow' : 'data-close') + '>Concluir</button><button type="button" class="secondary" data-view-statement>Ver no extrato</button></div>');
  announce("Simulação concluída.");
}

function showTransaction(index) {
  const entry = state.activity[index];
  if (!entry) return;
  writeDialog("Detalhes da movimentação", '<div class="review"><span>' + escapeHtml(entry.type) + '</span><strong>' + signed(entry.amount) + '</strong></div><p>' + escapeHtml(entry.name) + '<br>' + dateFormat.format(new Date(entry.date)) + '</p>');
}

document.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.hasAttribute("data-bea")) {
    openBea();
  } else if (button.hasAttribute("data-use-pix-code")) {
    const input = main.querySelector("#pix-code");
    input.value = "DEMO-CLARA";
    input.focus();
  } else if (button.hasAttribute("data-complete-flow")) {
    refreshAfterDialog = false;
    dialog.close();
    location.hash = page === "enviar-pix" ? "pix" : transferReturn;
  } else if (button.dataset.question) {
    submitQuestion(button.dataset.question);
  } else if (button.hasAttribute("data-view-statement")) {
    refreshAfterDialog = false;
    filter = "all";
    dialog.close();
    location.hash = "extrato";
  } else if (button.hasAttribute("data-toggle-balance")) {
    state.hidden = !state.hidden;
    persist();
    render();
    main.querySelector("[data-toggle-balance]").focus();
    announce(state.hidden ? "Valores ocultos." : "Valores visíveis.");
  } else if (button.dataset.filter) {
    filter = button.dataset.filter;
    render();
    main.querySelector('[data-filter="' + filter + '"]').focus();
  } else if (button.dataset.dialog) {
    openDialog(button.dataset.dialog);
  } else if (button.dataset.transaction !== undefined) {
    showTransaction(Number(button.dataset.transaction));
  } else if (button.hasAttribute("data-edit") && draft) {
    const {kind, fromFlow} = draft;
    draft = null;
    if (fromFlow) {
      dialog.close();
      main.querySelector("#transfer-amount").focus();
      return;
    }
    openDialog(kind);
    const form = dialogBody.querySelector("form");
    for (const [name, value] of editedValues) form.elements.namedItem(name).value = value;
    form.querySelector("input, select, button")?.focus();
  } else if (button.hasAttribute("data-confirm")) {
    confirmOperation();
  } else if (button.hasAttribute("data-freeze")) {
    state.frozen = !state.frozen;
    persist();
    refreshAfterDialog = true;
    render();
    dialog.close();
    announce(state.frozen ? "Cartão bloqueado." : "Cartão desbloqueado.");
  } else if (button.id === "close-dialog" || button.hasAttribute("data-close")) {
    dialog.close();
  }
});

main.addEventListener("input", event => {
  if (event.target.id === "recipient-search") {
    recipientQuery = event.target.value;
    main.querySelector("#recipient-results").innerHTML = recipientResults(recipientQuery);
    return;
  }
  if (event.target.id === "transfer-amount") {
    transferAmount = event.target.value;
    main.querySelector("#transfer-error").textContent = "";
    return;
  }
  if (event.target.id !== "support-search") return;
  helpQuery = event.target.value;
  const matches = support.results(helpQuery);
  main.querySelector("#support-results").innerHTML = articles(matches);
  const count = matches.length;
  main.querySelector("#support-count").textContent = count === 1 ? "1 artigo encontrado." : count + " artigos encontrados.";
});

main.addEventListener("submit", event => {
  const form = event.target;
  if (form.id === "transfer-value") {
    event.preventDefault();
    review(form);
  } else if (form.id === "pix-code-form") {
    event.preventDefault();
    const input = form.elements.code;
    if (input.value.trim().toUpperCase() === "DEMO-CLARA") location.hash = "enviar-pix/clara";
    else form.querySelector(".error").textContent = "Use o código de exemplo para continuar.";
  } else if (form.id === "chat-form") {
    event.preventDefault();
    submitQuestion(form.elements.message.value);
  }
});

main.addEventListener("change", event => {
  if (event.target.id !== "returns-period" || !Object.hasOwn(returns, event.target.value)) return;
  period = event.target.value;
  render();
  main.querySelector("#returns-period").focus();
  announce("Rendimento de " + returns[period].label.toLowerCase() + " atualizado.");
});

dialogBody.addEventListener("click", event => {
  if (dialog.classList.contains("bea-dialog") && event.target.closest("a[href]")) dialog.close();
});

function calculateLoan(form) {
  const amount = parseAmount(form.elements.amount.value);
  const months = Number(form.elements.months.value);
  const error = form.querySelector("#loan-error");
  const result = form.querySelector("#loan-result");
  if (amount < 100 || amount > loanLimit) {
    error.textContent = "Informe um valor entre R$ 1,00 e " + moneyFormat.format(loanLimit / 100) + ".";
    result.hidden = true;
    result.replaceChildren();
    return;
  }
  error.textContent = "";
  const payment = Math.round(amount * loanMonthlyRate / (1 - (1 + loanMonthlyRate) ** -months));
  result.innerHTML = '<strong>' + months + ' parcelas de ' + moneyFormat.format(payment / 100) +
    '</strong><span>Total estimado ' + moneyFormat.format(payment * months / 100) + '</span>';
  result.hidden = false;
}

dialog.addEventListener("submit", event => {
  if (event.target.id === "chat-form") {
    event.preventDefault();
    submitQuestion(event.target.elements.message.value);
    return;
  }
  if (event.target.id === "loan-form") {
    event.preventDefault();
    calculateLoan(event.target);
    return;
  }
  if (!event.target.dataset.operation) return;
  event.preventDefault();
  review(event.target);
});
dialog.addEventListener("close", () => {
  dialog.classList.remove("payment-sheet");
  if (dialog.classList.contains("bea-dialog")) {
    dialog.classList.remove("bea-dialog");
    dialogBody.replaceChildren();
  }
  draft = null;
  editedValues = null;
  const trigger = dialogTrigger;
  dialogTrigger = null;
  if (!refreshAfterDialog) return;
  refreshAfterDialog = false;
  const replacement = trigger?.id
    ? document.getElementById(trigger.id)
    : trigger?.dataset.dialog
      ? main.querySelector('[data-dialog="' + trigger.dataset.dialog + '"]')
      : null;
  (replacement && !replacement.disabled ? replacement : main).focus({preventScroll: true});
});
const themeToggle = document.querySelector("#theme-toggle");
themeToggle.setAttribute("aria-pressed", String(document.documentElement.dataset.theme === "dark"));
themeToggle.addEventListener("click", () => {
  const dark = document.documentElement.dataset.theme !== "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  themeToggle.setAttribute("aria-pressed", String(dark));
  try { localStorage.setItem("conta-em-vermelho-theme", dark ? "dark" : "light"); } catch {}
});

window.addEventListener("hashchange", () => route(true));
route(false);
