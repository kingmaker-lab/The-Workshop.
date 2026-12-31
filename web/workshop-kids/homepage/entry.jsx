import React, { useEffect, useRef, useState } from 'react';
import { Emblem, Icon } from './icons.jsx';
import { categories, href, matching, pickMission } from './missions.js';

const links = [
  ['home', 'Início', '#inicio'],
  ['game', 'Jogos', '/jogos/'],
  ['brush', 'Criar', '/criar/'],
  ['chat', 'Guias', '#conversar']
];

function Header({ready, paused, toggleMotion}) {
  const [open, setOpen] = useState(false);
  const [fragment, setFragment] = useState('');
  const menu = useRef(null);
  const top = useRef(null);
  useEffect(() => {
    const update = () => setFragment(location.hash || '#inicio');
    const outside = e => { if (!top.current?.contains(e.target)) setOpen(false); };
    update();
    window.addEventListener('hashchange', update);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      window.removeEventListener('hashchange',update);
      document.removeEventListener('pointerdown',outside);
      document.removeEventListener('focusin',outside);
    };
  }, []);
  const active = ['#jogar','#explorar','#game-lab'].includes(fragment) ? '/jogos/'
    : ['#blade','#novidades-mascotes'].includes(fragment) ? '#conversar' : fragment;
  const motionLabel = paused ? 'Ativar animações' : 'Pausar animações';
  return <header className="top" ref={top} id="inicio" onKeyDown={e=>{
    if (open && e.key === 'Escape') { setOpen(false); menu.current?.focus(); }
  }}>
    <div className="wrap nav-line">
      <a className="brand" href="#inicio" aria-label="Workshop Kids, início" onClick={()=>setOpen(false)}>
        <Emblem/>
        <span>Workshop <b><i>K</i><i>i</i><i>d</i><i>s</i></b></span>
      </a>
      <button className="circle menu" hidden={!ready} ref={menu} onClick={()=>setOpen(v=>!v)}
        aria-expanded={open} aria-controls="primary" aria-label={open?'Fechar menu':'Abrir menu'}>
        <Icon name={open?'close':'menu'}/>
      </button>
      <nav className={open?'expanded':''} id="primary" aria-label="Navegação principal">
        {links.map(([icon,name,url])=><a key={url} href={href(url)} aria-current={(active || '#inicio')===url?'location':undefined}
          onClick={()=>setOpen(false)}><Icon name={icon} size={20}/>{name}</a>)}
      </nav>
      <div className="utilities">
        <button className="circle motion" hidden={!ready} title={motionLabel} aria-label={motionLabel}
          onClick={toggleMotion}><Icon name={paused?'play':'pause'} size={17}/></button>
        <a className="families" href="#responsaveis" title="Para famílias" onClick={()=>setOpen(false)}>
          <Icon name="shield" size={20}/><span>Para famílias</span>
        </a>
      </div>
    </div>
  </header>;
}

function Surprise({ready}) {
  const modal = useRef(null);
  const [mission, setMission] = useState(null);
  function draw() {
    const next = pickMission(mission);
    if (!modal.current?.showModal) { window.location.assign(href(next.url)); return; }
    setMission(next);
    if (!modal.current.open) modal.current.showModal();
  }
  return <>
    <button className="button secondary" hidden={!ready} type="button" aria-haspopup="dialog" onClick={draw}>
      <Icon name="dice" size={23}/>Sortear missão
    </button>
    <dialog ref={modal} aria-labelledby="prize" onClick={e=>{if(e.target===modal.current)modal.current.close();}}>
      <div className="lottery">
        <button type="button" className="circle close" onClick={()=>modal.current.close()} aria-label="Fechar sorteio">
          <Icon name="close"/>
        </button>
        <div aria-live="polite" aria-atomic="true">
          {mission && <>
            <div key={mission.id} className={'prize-art picture '+mission.id} aria-hidden="true"/>
            <p className="kicker">Missão sorteada</p>
            <h2 id="prize">{mission.title}</h2>
            <p>{mission.text}</p><p className="age">{mission.ages}</p>
          </>}
        </div>
        {mission && <a className="button gold" href={href(mission.url)} onClick={()=>modal.current.close()}>
          <Icon name="play" size={20}/>{mission.id==='create'?'Começar a criar':'Jogar agora'}</a>}
        <button className="another" type="button" onClick={draw}><Icon name="dice" size={19}/>Sortear outra</button>
      </div>
    </dialog>
  </>;
}

function Hero({ready, paused}) {
  const sky = useRef(null);
  const scene = useRef(null);
  useEffect(() => {
    if (paused || !ready || !window.matchMedia?.('(pointer:fine)').matches) return;
    const hero = scene.current, layer = sky.current;
    let frame;
    function move(e) {
      if (frame) return;
      frame = requestAnimationFrame(()=>{
        const r = hero.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - .5;
        const y = (e.clientY - r.top) / r.height - .5;
        layer.style.transform = 'translate3d('+x*24+'px,'+y*16+'px,0)';
        frame = null;
      });
    }
    function reset() { cancelAnimationFrame(frame); frame = null; layer.style.transform = ''; }
    hero.addEventListener('pointermove',move);
    hero.addEventListener('pointerleave',reset);
    return ()=>{reset();hero.removeEventListener('pointermove',move);hero.removeEventListener('pointerleave',reset);};
  }, [ready,paused]);
  return <section className="hero" aria-labelledby="welcome" ref={scene}>
    <div className="cosmos" aria-hidden="true"/>
    <div className="art">
      <div className="crew" role="img" aria-label="A Heart e o Blade acenam em frente a uma galáxia colorida."/>
      <a className="pilot heart" href={href('/heart/')} aria-label="Conversar com a Heart, a exploradora">
        <Icon name="heart" size={17}/>Heart</a>
      <a className="pilot blade" href={href('/blade/')} aria-label="Conhecer o Blade, guardião digital">
        <Icon name="shield" size={18}/>Blade</a>
    </div>
    <div className="sky" aria-hidden="true" ref={sky}>
      {Array.from({length:13},(_,i)=><i key={i}/>)}
    </div>
    <div className="wrap opening" id="conteudo" tabIndex="-1">
      <div className="intro">
        <div className="kicker"><span className="orbit" aria-hidden="true"/>Estação de descobertas</div>
        <h1 id="welcome">Aprender é<br/><em>uma aventura!</em></h1>
        <p>Programe robôs, resolva enigmas e crie suas próprias histórias com a Heart e o Blade.</p>
        <div className="buttons">
          <a className="button gold" href="#game-lab"><Icon name="play" size={20}/>Explorar missões</a>
          <Surprise ready={ready}/>
        </div>
        <ul className="promise" aria-label="Sobre o site">
          {['Gratuito','Sem cadastro','Sem anúncios'].map(item=><li key={item}><Icon name="check" size={17}/>{item}</li>)}
        </ul>
      </div>
    </div>
  </section>;
}

function MissionBoard({ready}) {
  const [category, setCategory] = useState('Todas');
  const list = matching(category);
  return <section className="board wrap" id="game-lab" aria-labelledby="game-lab-heading">
    <div className="board-heading" id="explorar">
      <h2 id="game-lab-heading"><span className="twinkle"><Icon name="star" size={32}/></span>Escolha sua missão</h2>
      <div className="filters" role="group" aria-label="Tipo de missão" hidden={!ready}>
        {categories.map(name=><button type="button" key={name} aria-pressed={category===name} onClick={()=>setCategory(name)}>
          {name==='Todas'&&<Icon name="grid" size={16}/>}{name}
        </button>)}
      </div>
    </div>
    <p className="visually-hidden" role="status">{list.length} {list.length===1?'missão disponível':'missões disponíveis'}</p>
    <div className="missions">
      {list.map(item=><article key={item.id} className={'mission '+item.id}>
        <a className="missionlink" href={href(item.url)}>
          <div className="illustration picture" aria-hidden="true"/>
          <div className="card-info">
            <span className="subject"><Icon name={item.icon} size={17}/>{item.category}</span>
            <h3>{item.title}</h3>
            <p>{item.text}</p>
            <span className="launch"><Icon name="play" size={15}/>{item.id==='create'?'Criar':'Jogar'}</span>
          </div>
        </a>
      </article>)}
    </div>
    <a className="catalog" href={href('/jogos/#filtros')}><Icon name="game"/>Ver jogos por idade</a>
  </section>;
}

export function Home() {
  const [ready,setReady] = useState(false);
  const [paused,setPaused] = useState(false);
  useEffect(()=>{
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const update = ()=>setPaused(Boolean(media?.matches));
    update();
    setReady(true);
    media?.addEventListener?.('change',update);
    return ()=>media?.removeEventListener?.('change',update);
  },[]);
  return <div className={'station'+(ready?' ready':'')+(paused?' paused':'')}>
    <Header ready={ready} paused={paused} toggleMotion={()=>setPaused(p=>!p)}/>
    <Hero ready={ready} paused={paused}/>
    <MissionBoard ready={ready}/>
  </div>;
}
