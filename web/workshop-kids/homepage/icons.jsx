import React from 'react';

const icons = {
  home: <><path d="M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/></>,
  game: <><path d="M8 6h8c3 0 4 2 5 6l1 5c.4 3-2.2 4-4 2l-3-3H9l-3 3c-1.8 2-4.4 1-4-2l1-5c1-4 2-6 5-6Z"/><path d="M8 9v4m-2-2h4m5 1h.2m2.3-2.3h.2"/></>,
  brush: <><path d="M8 14C11 9 17 3 20 3c3 0-2 8-9 13Z"/><path d="M10.5 16C11 21 5 22 2 20c3-1 1-6 5.5-6 1.5 0 2.4.4 3 2Z"/></>,
  chat: <><path d="M20.8 12A9 8.5 0 0 1 12 20a12 12 0 0 1-4.2-.9L3 20.5 4.4 16A8.3 8.3 0 0 1 3 11.6 9 8.5 0 0 1 21 12Z"/><path d="M8.5 11.5h.1m3.4 0h.1m3.4 0h.1"/></>,
  shield: <><path d="M12 2 4 5v6q0 7 8 11 8-4 8-11V5Z"/><path d="m9 11.5 2 2 4-4"/></>,
  play: <path d="M6 4.5Q6 2 8.25 3.4l12 7.1q2.25 1.5 0 3l-12 7Q6 22 6 19.5Z" strokeWidth="1" fill="currentColor"/>,
  dice: <><g transform="rotate(14 12 12)"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7.5 7.5h.15m8.7 0h.15M12 12h.15M7.5 16.5h.15m8.7 0h.15" strokeWidth="3"/></g></>,
  grid: <>{[[3,3],[14,3],[3,14],[14,14]].map(([x,y])=><rect key={x+','+y} x={x} y={y} width="7" height="7" rx="2"/>)}</>,
  pause: <path strokeWidth="4.5" d="M8 5v14m8-14v14"/>,
  menu: <path d="M3 5h18M3 12h18M3 19h18"/>,
  close: <path d="m5 5 14 14M5 19 19 5"/>,
  check: <><circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.2 2.3L16 9"/></>,
  heart: <path d="M3 5h3V3h4v2h4V3h4v2h3v3h2v5h-3v3h-3v3h-3v3h-4v-3H7v-3H4v-3H1V8h2Z" fill="currentColor" stroke="none"/>,
  code: <path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/>,
  science: <><path d="M9 3h6m-5.5 0v6L3 19a1.4 1.4 0 0 0 1 2h16a1.4 1.4 0 0 0 1-2L14.5 9V3M7 14q2-1 5 0t5 0"/></>,
  puzzle: <path d="M5 5h5a2.5 2.5 0 1 1 5 0h5v5a2.5 2.5 0 1 0 0 5v5h-5a2.5 2.5 0 0 0-5 0H5v-5a2.5 2.5 0 1 1 0-5Z"/>,
  star: <><path d="M12 1.5 15.3 8l7.2 1.1-5.2 5.2 1.2 7.2L12 18l-6.5 3.5 1.2-7.2-5.2-5.2L8.7 8Z" fill="currentColor"/></>,
};
export function Icon({name,size=22}) {
  return <svg className={'icon icon-'+name} width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2.15" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>;
}

export function Emblem(){
  return <svg className="emblem" width="52" height="51" viewBox="0 0 56 54" aria-hidden="true">
    <defs><linearGradient id="shell" x1=".2" x2=".8" y1="0" y2="1"><stop stopColor="#9f84ff"/><stop offset="1" stopColor="#6138ee"/></linearGradient></defs>
    <g transform="rotate(-9 28 26)" stroke="#352166" strokeWidth="1.6" strokeLinejoin="round">
      <path d="m8 22 2-18Q11 1 14 4l11 11M48 22 46 4Q45 1 42 4L31 15" fill="#a384ff" stroke="#cfc1ff"/>
      <path d="M12 16l1-8 7 7M44 16l-1-8-7 7" fill="#ff83cc" stroke="none"/>
      <path d="M4 31C7 16 10 12 21 13h14q12-2 16 15l2 10c2 12-6 14-12 7l-6-6H21l-6 6C9 52 1 50 3 38Z" fill="url(#shell)" stroke="#d2c4ff" strokeWidth="2.3"/>
      <path d="M16 21v12m-6-6h12" stroke="#fff" strokeWidth="5.5" strokeLinecap="round"/>
      <circle cx="37" cy="29" r="3.9" fill="#65fff1"/><circle cx="43" cy="22" r="3.9" fill="#ffdc52"/>
      <path d="M25 32q3 4 6 0" fill="none" stroke="#fff" strokeLinecap="round" strokeWidth="2"/>
    </g>
  </svg>;
}
