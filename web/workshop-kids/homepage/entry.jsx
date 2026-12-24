import React,{useState} from 'react';

const heart='/assets/heart.webp?v=00ff52e6';
const blade='/assets/blade.webp?v=e04bfb99';
const missions=[
 ['robot','⌘','Programação','Robot Factory','Monte comandos e guie o robô.','/jogos/robot-factory/','Heart'],
 ['guardian','♜','Segurança','Cyber Guardian','Ajude a proteger a cidade digital.','/jogos/cyber-guardian/','Blade'],
 ['circuit','⚡','Ciência','Mini Circuit Lab','Descubra como os circuitos funcionam.','/jogos/mini-circuit/','Heart'],
 ['algo','▦','Programação','Missão dos Algoritmos','Construa a sequência para atravessar o mapa.','/jogar/','Heart'],
 ['create','✦','Criação','Kids Create','Desenhe Pixel Art, crie histórias e imagine invenções.','/criar/','Heart'],
 ['patterns','◇','Lógica','Kids Play · Detetive de padrões','Quatro desafios de lógica, formas e números.','#jogar','Heart']
];
export function Home(){
 const [cat,C]=useState('Todas');
 const filtered=missions.filter(s=>cat==='Todas'||s[2]===cat);
 return <div className="kids-2027">
 <section className="kids-hero" id="inicio"><div className="stars" aria-hidden="true"/><div className="hero-copy"><div className="eyebrow">✦ BEM-VINDO À ESTAÇÃO DE DESCOBERTAS</div><h1>O universo<br/>começa com<br/><em>uma pergunta.</em></h1><p>Conheça a Heart e o Blade! Escolha uma missão, descubra como as coisas funcionam e crie algo seu.</p><a className="cta" href="#game-lab">▶ Iniciar missão</a><span className="kids-safe">Gratuito • Sem cadastro para jogar • Sem anúncios</span></div><div className="kid-visual"><div className="planet" aria-hidden="true"/><a className="kid-heart" href="/heart/" aria-label="Conheça a Heart, a lobinha exploradora"><img loading="lazy" src={heart} alt="Heart, a lobinha exploradora"/><span>💜 A HEART<br/><small>GUIA DAS DESCOBERTAS</small></span></a><a className="kid-blade" href="/blade/" aria-label="Conheça Blade, guardião digital"><img loading="lazy" src={blade} alt="Blade, Guardião Digital"/><span>🛡 BLADE<br/><small>GUARDIÃO DIGITAL</small></span></a><div className="satellite" aria-hidden="true">✧</div></div></section>
 <section className="kids-section" id="game-lab" aria-labelledby="game-lab-heading"><div className="heading" id="explorar"><div><div className="eyebrow">MAPA DE MISSÕES / 01</div><h2 id="game-lab-heading">Para onde vamos?</h2><p>Cada missão é uma maneira diferente de aprender brincando.</p></div><a href="/jogos/#filtros" className="softbutton">Ver todos os jogos ↗</a></div><div className="filters" role="group" aria-label="Tipo de missão">{['Todas','Programação','Segurança','Ciência','Criação','Lógica'].map(s=><button type="button" key={s} aria-pressed={cat===s} onClick={()=>C(s)}>{s}</button>)}</div><p className="count" role="status" aria-live="polite">{filtered.length} {filtered.length===1?'missão disponível':'missões disponíveis'}</p><div className="missions">{filtered.map(([id,icon,c,title,desc,url,mascot])=><article key={id} className={'mission '+id}><div className="mission-symbol" aria-hidden="true">{icon}</div><span className="mission-cat">{c.toUpperCase()} / {mascot.toUpperCase()}</span><h3>{title}</h3><p>{desc}</p><a href={url} className="missionlink" aria-label={'Jogar: '+title}>Jogar ↗</a></article>)}</div></section>
 </div>
}
