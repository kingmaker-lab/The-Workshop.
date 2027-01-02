const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
const matches=(index,query)=>normalize(query).split(/\s+/).every(word=>index.includes(word))
function save(k,v){try{localStorage.setItem('limiar:'+k,v)}catch{}}
function load(k){try{return localStorage.getItem('limiar:'+k)}catch{}}
function reveal(hash,scroll=false){
  if(!hash)return
  const target=document.getElementById(hash.slice(1)),fold=target?.closest('details')
  if(!fold)return
  if(!fold.open)fold.open=true
  if(scroll)requestAnimationFrame(()=>target.scrollIntoView({behavior:'instant',block:'start'}))
}
function navigation(){
  const bar=$('header'),nav=$('#links'),menu=$('#mobile'),labs=$('.labs')
  function show(open){
    nav.classList.toggle('open',open)
    menu.setAttribute('aria-expanded',open)
    menu.setAttribute('aria-label',open?'Fechar menu':'Abrir menu')
  }
  function adapt(){
    if(innerWidth<=570)nav.append(labs)
    else menu.before(labs)
    menu.hidden=innerWidth>980
    show(false)
  }
  adapt()
  for(const w of [570,980])matchMedia('(max-width:'+w+'px)').addEventListener('change',adapt)
  menu.onclick=()=>show(!nav.classList.contains('open'))
  document.addEventListener('click',e=>{
    if(!bar.contains(e.target)||e.target.closest('a,#search'))show(false)
    const a=e.target.closest('a[href^="#"]')
    if(a&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.shiftKey)reveal(a.hash)
  })
  document.addEventListener('focusin',e=>{if(!bar.contains(e.target))show(false)})
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&nav.classList.contains('open')){show(false);menu.focus()}
  })
  window.addEventListener('hashchange',()=>reveal(location.hash,true))
  const links=all('#links a[href^="#"]').map(a=>[a,$(a.hash)])
  let pending=false,last
  function update(){
    pending=false
    const y=bar.offsetHeight+Math.min(innerHeight*.28,218)
    let current=null
    for(const [a,section] of links)if(section&&section.getBoundingClientRect().top<=y)current=a
    const archive=$('#acervo')?.getBoundingClientRect()
    if(archive&&archive.top<=y&&archive.bottom>y)current=$('#links a[href="#protocolos"]')
    if(scrollY+innerHeight>=document.documentElement.scrollHeight-6)current=links.at(-1)?.[0]
    if(current===last)return
    last=current
    for(const [a] of links)if(a===current)a.setAttribute('aria-current','location')
    else a.removeAttribute('aria-current')
  }
  const queue=()=>{if(!pending){pending=true;requestAnimationFrame(update)}}
  addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue)
  update()
}
function catalog(){
  const input=$('#filter'),grid=$('.cards')
  if(!input)return
  const records=all('.entry').map(a=>[a,normalize(a.textContent)])
  function filter(){
    let count=0
    for(const [a,index] of records){a.hidden=!matches(index,input.value);if(!a.hidden)count++}
    $('#empty').hidden=count>0;$('#count').textContent=count+' de '+records.length+' protocolos'
  }
  function change(view){
    grid.classList.toggle('list',view==='list')
    all('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view))
  }
  all('[data-view]').forEach(b=>b.onclick=()=>{change(b.dataset.view);save('view',b.dataset.view)})
  if(load('view')==='list')change('list')
  input.oninput=filter
  $('#empty button').onclick=()=>{input.value='';filter();input.focus()}
  if(matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches){
    for(const [a] of records)a.onpointermove=e=>{
      const b=a.getBoundingClientRect()
      a.style.setProperty('--rx',(.5-(e.clientY-b.top)/b.height)*18+'deg')
      a.style.setProperty('--ry',((e.clientX-b.left)/b.width-.5)*22+'deg')
    }
  }
  $('.filters').hidden=false;filter()
}
function indexPage(){
  return all('main h2,main h3,main h4').map((node,i)=>{
    const link=node.closest('a.entry'),section=node.closest('section')
    const block=node.closest('article,li,.info')||node.parentElement
    const chapter=node.closest('details')?.querySelector('summary strong')?.textContent
    const title=node.textContent.trim()
    const category=link?'Protocolo':chapter||section?.querySelector('h2')?.textContent||''
    const extra=block.querySelector('.mark,.eyebrow')?.textContent||''
    const context=category!==title?category:''
    const description=[...block.querySelectorAll(':scope > p')].map(p=>p.textContent).join(' ')
    if(!link&&!node.id)node.id='titulo-'+i
    return {title,sub:[context,extra].filter(Boolean).join(' · '),url:link?.getAttribute('href')||'#'+node.id,
      terms:normalize([title,context,extra,description,section?.id,link?.textContent].join(' '))}
  })
}
const items=indexPage()
function search(){
  const {createElement:h,useRef,useState,useLayoutEffect}=React
  function Finder(){
    const modal=useRef(),input=useRef()
    const [query,setQuery]=useState(''),[active,setActive]=useState(0)
    const hits=items.filter(item=>matches(item.terms,query))
    if(query.trim()){
      const rank=hit=>Number(matches(normalize(hit.title),query))*2+Number(hit.url==='#'+normalize(query))
      hits.sort((a,b)=>rank(b)-rank(a))
    }
    function open(){
      setActive(0);setQuery('');modal.current.showModal();input.current.focus();$('.hits').scrollTop=0
    }
    function close(){modal.current.close()}
    useLayoutEffect(()=>{
      const trigger=$('#search')
      trigger.hidden=false;trigger.onclick=open
      function shortcut(e){
        if($('dialog[open]')||e.target.closest('input,textarea,select,[contenteditable]'))return
        if(e.key==='/'||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')){e.preventDefault();open()}
      }
      document.addEventListener('keydown',shortcut)
      return ()=>document.removeEventListener('keydown',shortcut)
    },[])
    function keys(e){
      if(!hits.length)return
      if(e.key==='Enter'){e.preventDefault();$('.hits a.selected')?.click()}
      if(e.key==='ArrowUp'||e.key==='ArrowDown'){
        e.preventDefault()
        const next=(active+(e.key==='ArrowUp'?-1:1)+hits.length)%hits.length
        setActive(next);$('#hit-'+next).scrollIntoView({block:'nearest'})
      }
    }
    return h('dialog',{className:'finder',ref:modal,'aria-labelledby':'finder-label',onClick:e=>{
      const b=modal.current.getBoundingClientRect()
      if(e.target===modal.current&&(e.clientX<b.left||e.clientY<b.top||e.clientX>b.right||e.clientY>b.bottom))close()
    }},
    h('button',{className:'close-search','aria-label':'Fechar busca',onClick:close},'×'),
    h('h2',{id:'finder-label'},'Buscar nesta página'),
    h('input',{ref:input,type:'search','aria-label':'Termo de busca',value:query,placeholder:'Protocolo, experimento ou resultado',onChange:e=>{setQuery(e.target.value);setActive(0);$('.hits').scrollTop=0},onKeyDown:keys}),
    h('span',{role:'status',className:'sr'},hits.length+' resultados. '+(hits[active]?.title||'')),
    h('div',{className:'hits'},hits.length?hits.map(({url,title,sub},i)=>h('a',{href:url,key:url+'-'+i,id:'hit-'+i,className:i===active?'selected':'',onClick:()=>{close();reveal(url)}},h('span',null,title,sub&&h('small',null,sub)))):h('p',null,'Nenhum resultado encontrado.')))
  }
  const root=ReactDOM.createRoot($('#find'))
  ReactDOM.flushSync(()=>root.render(h(Finder)))
}
document.documentElement.classList.add('js')
navigation();catalog();reveal(location.hash,true);search()
