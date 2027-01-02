export const mark='<svg viewBox="0 0 58 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path fill="#f1f7ff" d="M0 45 25 2h8l-4 8L9 45Z"/><path fill="#57dfff" d="M30 14l4-8 23 39H13l4.5-7.7h26z"/><path fill="#5a95ff" d="M20 33.5 29 18l9 15.5Z"/></svg>'
const paths={
  out:'M5.5 18.5 18 6M6 6h12v12',arrow:'M3.5 12H20m-6.5-6.5L20 12l-6.5 6.5',
  down:'M12 3.5v17M5.5 14l6.5 6.5 6.5-6.5',up:'M12 21V4m6.5 6.5L12 4l-6.5 6.5',
  menu:'M3 6h18M3 12h18M3 18h18',close:'M5 5l14 14M19 5 5 19',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  list:'M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12',
  expand:'M3.5 9V3.5H9M15 3.5h5.5V9M3.5 15v5.5H9m6 0h5.5V15',
  pause:'M8.5 5v14M15.5 5v14',play:'M6 4l13 8-13 8Z',
  chart:'M4 20V4m0 16h17M9 16v-5m5 5V5m5 11V8',
  pulse:'M1.5 12h5l3-8 4.7 16 3.3-8h5',
  chip:'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3ZM8 8h8v8H8ZM8 1v3m4-3v3m4-3v3M8 20v3m4-3v3m4-3v3M1 8h3m-3 4h3m-3 4h3M20 8h3m-3 4h3m-3 4h3',
  cores:'m2 7 10-5 10 5-10 5Zm0 5 10 5 10-5M2 17l10 5 10-5',
  ram:'M2 6h20v6l-1.4 1.5L22 15v1H2v-1l1.4-1.5L2 12ZM5 9v3m3-3v3m4-3v3m4-3v3m3-3v3M4 16v3m3-3v3m3-3v3m4-3v3m3-3v3m3-3v3',
  drive:'M1.8 13 5.3 5a1.6 1.6 0 0 1 1.5-1h10.4a1.6 1.6 0 0 1 1.5 1l3.5 8M4 12h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2ZM6 16h.3m3.7 0h.3',
  compass:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM16.3 7.7l-2.5 6.1-6.1 2.5 2.5-6.1Z',
  target:'M17.2 4.5A9.4 9.4 0 1 0 20 7.3M12 7a5 5 0 1 0 5 5m-5 0 9.5-9.5',
  diamond:'M2 9l5-6h10l5 6-10 12ZM2 9h20M12 3 8 9l4 12 4-12Z',
  mountain:'M2 20 12 3l10 17ZM7 12l3.5 1.5 3-3 4 2.5',
  shield:'M12 2 4 5v6c0 5 3 8.5 8 11 5-2.5 8-6 8-11V5Zm-4 9 3 3 5-5',
  plus:'M4 12h16M12 4v16',search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5'
}
function icon(name,size=18,stroke=1.75){
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="${paths[name]}"/></svg>`
}
const title=`<h1 id="limiar-title"><span>Projeto</span> <b class="sr">Limiar</b>
<svg viewBox="0 0 581 101" aria-hidden="true">
  <defs><linearGradient id="frost" x1="0" y1="0" x2=".12" y2="1"><stop stop-color="white"/><stop offset=".45" stop-color="#f3f9ff"/><stop offset="1" stop-color="#b4d6ff"/></linearGradient></defs>
  <g fill="url(#frost)" fill-rule="evenodd">
    <path d="M0 1h22v80h68v19H0Z"/><path d="M105 1h22v99h-22Z"/>
    <path d="M151 100V1h24l40 53 40-53h24v99h-22V33l-41 53h-2l-41-53v67Z"/>
    <path d="M304 1h22v99h-22Z"/><path d="M341 100 396 1h23l55 99h-26l-40.5-76-41 76Z"/>
    <path d="M391 90 407.5 60 424 90Z"/><path d="M486 100V1h58q35 0 35 33 0 24-22.5 30L581 100h-26l-21-33h-26v33Zm22-80v29h34q15 0 15-15 0-14-15-14Z"/>
  </g>
</svg></h1>`
const labs='https://workshop-labs.pages.dev/'
const repo='https://github.com/kingmaker-lab/Projeto-Limiar'
const links=[['#inicio','Início'],['#protocolos','Protocolos'],['#resultados','Resultados'],['#manifesto','Manifesto'],['/hades','HADES']]
const hlinks=[['/','Portal LIMIAR'],['#validacao','Validação'],['#evidencias','Evidências'],['#metodo','Metodologia'],['#limites','Limites']]
const sky='<div class="sky" aria-hidden="true"><div class="field"><canvas></canvas></div></div>'
const motion=`<button class="motion" aria-label="Pausar animação">${icon('pause',17,3)}${icon('play',17)}</button>`
const bench=`<section class="bench" aria-label="Perfil de referência"><div class="wrap">${[
    ['chip','Bancada 001','Intel Celeron N4020'],['cores','Processador','2 núcleos'],['ram','Memória RAM','4 GB'],['drive','Armazenamento','128 GB NVMe']
  ].map(([symbol,label,value],i)=>`<div class="spec"${i?'':' id="hardware-title"'}>${icon(symbol,31,1.45)}<div><span>${label}</span><strong>${value}</strong></div></div>`).join('')}</div></section>`
const groups=[
 ['Primeiro ciclo e experimentos',['icarus','feather','daedalus','ascension','helios','prometheus','solaris','icaro-final','roadmap','cycle-results']],
 ['Segundo ciclo e avaliação final',['athena']],['Campanhas de checkpoints',['prometheus-checkpoints']],
 ['Piloto Mercurius',['hermes']],['Arquitetura e políticas de recuperação',['cerberus-fase-ii']],
 ['Linguagem e representação de significado',['janus']],['Validação online e medições locais',[]],
 ['Resiliência e continuidade do serviço',['helios-2027']]
]
const helios=`<section class="section" id="helios-2027"><div class="wrap">
  <p class="eyebrow">EXP-001 · 22/12/2026 · N4020</p>
  <h2>Hélios 2027 · Recuperação do consumidor</h2>
  <p>Quanto custa continuar atendendo enquanto uma parte do sistema se recupera? O ensaio interrompeu o consumidor depois de gravar o efeito e antes de confirmar o recebimento. O produtor continuou atendendo.</p>
  <p>Em 48 rodadas com 9.600 eventos e 96 mil consultas locais, houve 12 duplicações em 12 falhas sem proteção, zero em 12 falhas com deduplicação e nenhuma perda. Duas recuperações ultrapassaram a janela de 1,99 s. O efeito sobre a latência p95 permanece inconclusivo.</p>
  <p>Este ensaio trata de recuperação de falhas. A seleção de orçamento por telemetria faz parte do <a href="#helios">HELIOS do ciclo ICARUS</a>.</p>
  <a class="btn" href="https://helios-limiar.vercel.app/">Portal Hélios 2027</a>
  <a class="btn" href="${repo}/tree/40845862ab6cb61cd96efb9c06465489dad47246/pesquisa/helios/exp-001/replica">Conferir dados e reprodução</a>
</div></section>`
function heading(n,label,id,text){
  return `<div><p class="eyebrow"><span>0${n}</span> / ${label}</p><h2 id="${id}-title">${text}<span>.</span></h2></div>`
}
function home(body){
  const original=body.split(/(?=<section class="section")/).slice(1)
  const sections=Object.fromEntries(original.slice(1,-1).map(s=>[s.match(/id="([^"]+)"/)[1],s]))
  sections['helios-2027']=helios
  const items=[...body.matchAll(/<a class="jump-card" href="(.*?)"><p class="mark">\d+ \/ (.*?)<\/p><h3>(.*?)<\/h3><p>(.*?)<\/p>/g)]
    .map(([,href,status,name,desc])=>({href,status,name,desc}))
  items.push({href:'#helios-2027',name:'HÉLIOS',status:'Ciclo 2027',desc:'Continuidade do serviço durante a recuperação de falhas.'})
  const reports=[...body.matchAll(/<article class="signal-card"><p class="mark">(.*?)<\/p><h3>(.*?)<\/h3><p class="explain">(.*?)<\/p><a href="(.*?)">(.*?) →<\/a>/g)]
    .map(([,mark,title,body,href,cta])=>({mark,body,href,cta,title}))
  reports.push({mark:'HÉLIOS 2027 / EXP-001',title:'12 → 0 duplicações',body:'O consumidor repetiu o efeito nas 12 falhas sem proteção. Com deduplicação persistente, nenhuma repetição. A latência segue inconclusiva.',href:'#helios-2027',cta:'Ver as três campanhas'})
  const values=[...original[0].matchAll(/<h3>(.*?)<\/h3><p>(.*?)<\/p>/g)].map(([,h,p])=>[h,p])
  if(items.length!==8||reports.length!==4||values.length!==5||groups.flatMap(g=>g[1]).some(id=>!sections[id]))throw Error('Fonte inesperada')
  const cards=items.map(({href,status,name,desc},i)=>`<a href="${href}" class="entry color${i}">
    <div class="object" aria-hidden="true"><div class="sigil"></div></div>
    <span class="serial">0${i+1}</span>${icon(href==='/hades'?'out':'arrow',20)}
    <div class="info"><h3>${name}</h3><p>${desc}</p></div><span class="state">${status}</span></a>`).join('')
  const archive=groups.map(([subtitle,ids],i)=>{
    const label=`<span class="mini" aria-hidden="true"><i class="sigil"></i></span><strong>${items[i].name}</strong><span>${subtitle}</span>`
    if(!ids.length)return `<a href="/hades" class="record color6">${label}${icon('out',22)}</a>`
    const chapters=ids.length===1?'':`<nav class="chapters" aria-label="Experimentos de ICARUS">${['WAX','FEATHER','DAEDALUS','ASCENSION','HELIOS','PROMETHEUS','SOLARIS','ÍCARO','Trajetória','Síntese'].map((t,j)=>`<a href="#${ids[j]}">${t}</a>`).join('')}</nav>`
    return `<details class="record color${i}"><summary>${label}${icon('plus',23)}</summary>
      <div class="reading">${chapters}${ids.map(id=>sections[id]).join('')}
      <a class="link" href="#protocolos">${icon('up')} Todos os protocolos</a></div></details>`
  }).join('')
  return `${bench}<section class="block wrap" id="protocolos" aria-labelledby="protocolos-title">
    <div class="row">${heading(1,'Catálogo','protocolos','Protocolos de pesquisa')}
      <div class="filters" hidden><label>${icon('search')}<input type="search" id="filter" aria-label="Filtrar protocolos" placeholder="Filtrar protocolos" autocomplete="off"></label>
        <div class="switch" role="group" aria-label="Exibição dos protocolos">
        <button data-view="grid" aria-pressed="true" title="Grade" aria-label="Grade">${icon('grid')}</button>
        <button data-view="list" aria-pressed="false" title="Lista" aria-label="Lista">${icon('list')}</button></div>
        <span class="sr" role="status" id="count"></span></div></div>
    <div class="cards">${cards}</div><div id="empty" hidden>Nenhum protocolo encontrado. <button>Limpar filtro</button></div></section>
  <section class="block" id="resultados" aria-labelledby="resultados-title"><div class="wrap">
    <div class="row">${heading(2,'Resultados','resultados','O que a bancada mostrou')}<a class="link" href="${repo}">Ver no GitHub ${icon('out')}</a></div>
    <div class="reports">${reports.map((r,i)=>`<article><p class="mark">${icon(['cores','pulse','shield','chart'][i])}${r.mark}</p><h3>${r.title}</h3><p>${r.body}</p><a class="link" href="${r.href}">${r.cta}${icon('arrow')}</a></article>`).join('')}</div>
  </div></section>
  <section class="block wrap" id="acervo" aria-labelledby="acervo-title"><div class="row">${heading(3,'Acervo','acervo','Caderno de experimentos')}</div>${archive}</section>
  <section class="block" id="manifesto" aria-labelledby="manifesto-title"><div class="wrap">
    ${heading(4,'Manifesto','manifesto','O desconhecido não é uma barreira')}
    <p class="intro">${original[0].match(/class="intro">(.*?)<\/p>/)[1]}</p>
    <div class="values">${values.map(([name,p],i)=>`<article>${icon(['target','diamond','compass','shield','mountain'][i],28)}<h3>${name}</h3><p>${p}</p></article>`).join('')}</div>
    <blockquote>${original.at(-1).match(/class="quote">(.*?)<\/p>/)[1]}</blockquote>
  </div></section>`
}
export function render(source,hades){
  const body=source.split('<main id="main">')[1].split('</main>')[0]
  const hero=hades?body.slice(body.indexOf('<p class="eyebrow">'),body.indexOf('</div></section>')).replace('<h1>','<h1 id="hades-title">'):
    `${title}<p class="tagline">Beyond Limits.</p>${body.match(/<p class="intro">.*?<\/p>/)[0]}
    <div class="cta"><a class="btn primary" href="#protocolos">Explorar protocolos ${icon('down',19,2.1)}</a><a class="btn secondary" href="#resultados">${icon('chart')} Ver resultados</a></div>`
  const content=hades?`<div id="studies">${body.slice(body.indexOf('<section class="vitrine" id="evidencias">'))}</div>`:home(body)
  return `<body id="inicio" class="${hades?'hades':'limiar'}"><a class="skip" href="#main">Ir para o conteúdo</a>
  <header><div class="wrap bar">
    <a class="brand" href="/" aria-label="The Workshop · Projeto Limiar">${mark}<span>THE WORKSHOP</span></a>
    <nav aria-label="Navegação principal" id="links">${(hades?hlinks:links).map(([href,text])=>`<a href="${href}">${text}${href==='/hades'?icon('out',14):''}</a>`).join('')}</nav>
    <div class="actions"><button id="search" hidden title="Buscar ( / )" aria-label="Buscar no portal" aria-keyshortcuts="/ Control+k Meta+k">${icon('search',22)}</button>
    <a class="labs" href="${labs}">Workshop Labs ${icon('out',17)}</a>
    <button id="mobile" aria-expanded="false" aria-controls="links" aria-label="Abrir menu" hidden>${icon('menu',23)}${icon('close',23)}</button></div>
  </div></header>
  <main id="main"><section class="hero" aria-labelledby="${hades?'hades':'limiar'}-title">${sky}
    <div class="wrap opener"><div class="lead">${hero}</div><div class="tools" hidden>${motion}<button id="expand" aria-label="Ampliar cena" title="Ampliar cena">${icon('expand',17)}</button></div></div>
  </section>${content}</main>
  <footer><div class="wrap"><a class="top" href="#inicio" aria-label="Voltar ao topo">${icon('up')}</a><span>Project Limiar · The Workshop · ${hades?'HADES':'Era II'}</span>
  <a href="${hades?'/#protocolos':labs}">${hades?'Voltar ao catálogo de protocolos':'Retornar ao Workshop Labs'}${icon('out',15)}</a></div></footer>
  <dialog id="viewer" aria-label="Horizonte de eventos">${sky}<div class="tools">${motion}<button id="exit" aria-label="Fechar cena" title="Fechar cena">${icon('close')}</button></div></dialog>
  <div id="find"></div></body></html>`
}
