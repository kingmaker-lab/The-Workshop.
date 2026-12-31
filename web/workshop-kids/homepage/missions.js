export const missions = [
  {id:'robot', category:'Programação', icon:'code', title:'Robot Factory', url:'/jogos/robot-factory/', ages:'7 a 12 anos',
    text:'Monte uma sequência de comandos para guiar o robô pela fábrica.'},
  {id:'guardian', category:'Segurança', icon:'shield', title:'Cyber Guardian', url:'/jogos/cyber-guardian/', ages:'7 a 12 anos',
    text:'Investigue mensagens com o Blade e descubra quais são as armadilhas.'},
  {id:'circuit', category:'Ciência', icon:'science', title:'Mini Circuit Lab', url:'/jogos/mini-circuit/', ages:'7 a 12 anos',
    text:'Ligue uma bateria virtual e descubra como acender a luz.'},
  {id:'algo', category:'Programação', icon:'code', title:'Missão dos Algoritmos', url:'/jogar/', ages:'4 a 12 anos',
    text:'Programe os passos da Heart até os cristais do mapa.'},
  {id:'create', category:'Criação', icon:'brush', title:'Kids Create', url:'/criar/', ages:'Com a família',
    text:'Desenhe em pixels, escreva uma história ou invente algo novo.'},
  {id:'patterns', category:'Lógica', icon:'puzzle', title:'Detetive de Padrões', url:'#jogar', ages:'4 a 9 anos',
    text:'Descubra o que vem a seguir em quatro desafios de formas, cores e números.'},
];

export const categories = ['Todas', ...new Set(missions.map(m => m.category))];
export const matching = value => missions.filter(m => value === 'Todas' || m.category === value);

export function pickMission(previous, random = Math.random) {
  const pool = missions.filter(m => m !== previous);
  return pool[Math.floor(random() * pool.length)];
}

// The standalone preview keeps fragment links in the file and opens other routes on the live Worker.
export function href(path) {
  return typeof PREVIEW_ORIGIN !== 'undefined' && path.startsWith('/') ? PREVIEW_ORIGIN + path : path;
}
