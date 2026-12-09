"use strict";

const support = (() => {
  const topics = [
    {id:"pix", title:"Como faço um Pix?", category:"Pix e transferências",
      answer:"Na tela inicial, abra Pix e escolha Enviar Pix. Selecione um contato de exemplo, informe o valor e revise os dados. Ao confirmar a simulação, o saldo e o extrato são atualizados.",
      examples:"como enviar pix fazer pix chave destinatário receber pix mandar pix transferência instantânea",
      href:"#pix", link:"Abrir Área Pix"},
    {id:"saldo", title:"O que fazer se o saldo for insuficiente?", category:"Conta",
      answer:"Confira o saldo disponível na tela inicial. Você pode ajustar o valor da operação ou escolher Depositar para adicionar um valor fictício à conta e tentar novamente.",
      examples:"saldo insuficiente sem dinheiro não tenho saldo pix falhou transferência recusada valor maior que o saldo como depositar adicionar dinheiro",
      href:"#conta", link:"Ver saldo da conta"},
    {id:"extrato", title:"Onde vejo minhas movimentações?", category:"Conta",
      answer:"Abra Conta e toque em Extrato completo. Use os filtros Entradas e Saídas para encontrar uma movimentação. Toque em uma linha para ver os detalhes da operação.",
      examples:"onde fica extrato histórico comprovante recibo movimentação lista de transações entradas saídas achar pagamento",
      href:"#extrato", link:"Abrir extrato"},
    {id:"cartao", title:"Como bloqueio ou desbloqueio o cartão?", category:"Cartões",
      answer:"Abra Cartões, toque em Bloquear cartão e confirme. Para voltar a usar o cartão na demonstração, selecione Desbloquear cartão nessa mesma tela.",
      examples:"bloquear cartão desbloquear cartão perdi meu cartão roubo cartão perdido travar reativar cancelar cartão",
      href:"#cartoes", link:"Abrir cartões"},
    {id:"fatura", title:"Como consulto ou pago a fatura?", category:"Cartões",
      answer:"Abra Cartões para ver o valor e o vencimento. Em Pagar fatura, revise o valor e confirme a simulação. O pagamento usa o saldo da conta e aparece no extrato.",
      examples:"consultar fatura pagar fatura vencimento cartão de crédito fatura atual data vence",
      href:"#cartoes", link:"Abrir cartões"},
    {id:"pagamento", title:"Como simulo um pagamento de conta?", category:"Pagamentos",
      answer:"Na tela inicial, toque em Pagar e selecione uma das contas de exemplo. Confira o valor antes de confirmar. Você pode consultar o registro no extrato.",
      examples:"pagar conta boleto código de barras luz energia internet pagamento simular boleto",
      href:"#inicio", link:"Ir para o início"},
    {id:"privacidade", title:"Como oculto ou mostro os valores?", category:"Conta",
      answer:"Na tela inicial ou em Conta, toque no ícone de olho ao lado de Saldo disponível. O botão oculta também os valores do extrato e da fatura. Toque novamente para mostrar.",
      examples:"ocultar saldo esconder valores privacidade olho mostrar saldo invisível bolinhas",
      href:"#conta", link:"Abrir conta"},
    {id:"rendimentos", title:"Onde vejo meus rendimentos?", category:"Conta",
      answer:"Na área Conta, toque em Rendimentos e escolha o período. A tela mostra o rendimento líquido e o detalhamento de rendimento bruto, imposto de renda e IOF.",
      examples:"rendimento dinheiro rendeu rendimento bruto líquido imposto iof juros período mês",
      href:"#rendimentos", link:"Ver rendimentos"},
    {id:"transferencia", title:"Como faço uma transferência?", category:"Pix e transferências",
      answer:"Na tela inicial, toque em Transferir. Busque pelo nome ou pela chave Pix de exemplo, ou selecione um contato da lista. Digite o valor e confira o resumo antes de confirmar. A transferência simulada aparece no extrato.",
      examples:"transferir transferência mandar dinheiro enviar dinheiro para outra conta ted",
      href:"#transferir", link:"Abrir transferência"},
    {id:"simulacao", title:"As operações são reais?", category:"Sobre o protótipo",
      answer:"Os valores, contatos e operações deste protótipo são fictícios. Para assuntos da sua conta real, use os canais oficiais do seu banco.",
      examples:"real fictício verdadeiro de verdade protótipo bradesco banco atendimento humano atendente falar com pessoa dinheiro real cpf senha agência",
      href:"#ajuda", link:"Abrir central de suporte"},
    {id:"estorno", title:"Posso desfazer uma operação já confirmada?", category:"Pagamentos",
      answer:"Antes de confirmar, use Voltar para corrigir os dados ou Fechar para sair. Depois de confirmar, a movimentação fica registrada na demonstração. Para uma movimentação real, consulte os canais oficiais do seu banco.",
      examples:"cancelar pix desfazer estornar reembolso devolução errado errado destinatário cancelar operação arrependi cancelar pagamento",
      href:"#extrato", link:"Conferir movimentações"}
  ];
  const ignored = new Set("a o as os um uma de do da dos das e em no na meu minha eu como onde quem qual que se com para por foi tem faz faço fazer pode posso quero voces estou mais aqui isso esse essa nessa nesse".split(" "));
  const starters = [
    {query:"Como faço um Pix?", label:"Fazer um Pix"},
    {query:"Como pago a fatura?", label:"Pagar a fatura"},
    {query:"Onde consulto meu extrato?", label:"Consultar extrato"}
  ];
  const messages = [{from:"bot", text:"Olá! Sou a Bea, sua assistente virtual. Posso ajudar com Pix, pagamentos, cartão e extrato."}];

  function words(text) {
    return text.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "")
      .match(/[a-z]{2,}/g)?.filter(word => !ignored.has(word)) ?? [];
  }

  const index = topics.map(topic => ({
    topic,
    terms: new Set(words(topic.title + " " + topic.examples))
  }));
  const frequency = new Map();
  for (const {terms} of index) {
    for (const term of terms) frequency.set(term, (frequency.get(term) ?? 0) + 1);
  }

  function rank(text) {
    const query = [...new Set(words(text))];
    return index.map(({topic, terms}) => {
      const score = query.reduce((sum, term) => {
        if (terms.has(term)) return sum + 1 / frequency.get(term);
        const related = term.length >= 5 && [...terms].some(candidate =>
          candidate.length >= 5 && candidate.slice(0, 5) === term.slice(0, 5));
        return sum + (related ? 0.35 : 0);
      }, 0);
      return {topic, score: score + (query.length === 1 && query[0] === topic.id ? 0.5 : 0)};
    }).filter(item => item.score > 0).sort((a,b) => b.score - a.score);
  }

  function respond(question) {
    const matches = rank(question);
    const best = matches[0];
    const second = matches[1];
    const terms = words(question);
    if (best && (best.score >= 0.6 || (best.score >= 0.35 && !second))) {
      if (!second || best.score > second.score) {
        return {from:"bot", text:best.topic.answer, href:best.topic.href, link:best.topic.link};
      }
      return {from:"bot", text:"Sua pergunta pode ter mais de uma resposta. Qual ação você quer fazer ou qual erro apareceu?"};
    }
    if (terms.some(term => ["oi","ola","obrigado","obrigada"].includes(term))) {
      return {from:"bot", text:"Estou aqui para ajudar. Qual função do protótipo você quer usar?"};
    }
    return {from:"bot", text:"Não encontrei uma resposta para essa pergunta. Tente citar a função, como Pix, fatura ou extrato. Você também pode buscar na Central de suporte.", href:"#ajuda", link:"Buscar na central"};
  }

  function results(query) {
    return query.trim() ? rank(query).map(item => item.topic) : topics;
  }

  function send(question) {
    const text = question.trim();
    if (!text) return [];
    const next = [{from:"user", text}, respond(text)];
    messages.push(...next);
    return next;
  }

  return {results, send, messages, starters};
})();
