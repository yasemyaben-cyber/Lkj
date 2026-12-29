import React from 'react';
const P = {
  bell: <><path d="M18 8a6 6 0 00-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4M12 2V1" /></>,
  crown: <><path d="M3 18l-1-11 6 4 4-7 4 7 6-4-1 11H3z" /><path d="M3 18h18v3H3z" /><circle cx="12" cy="4" r="1" /><circle cx="2" cy="6" r="1" /><circle cx="22" cy="6" r="1" /></>,
  dice: <><rect x="3" y="3" width="18" height="18" rx="4" /><circle cx="8" cy="8" r="1.15" /><circle cx="16" cy="8" r="1.15" /><circle cx="12" cy="12" r="1.15" /><circle cx="8" cy="16" r="1.15" /><circle cx="16" cy="16" r="1.15" /></>,
  users: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-1a6 6 0 0112 0v1" /><path d="M16 5.5a3 3 0 010 5.5" /><path d="M17 14a5 5 0 014 5v1h-4" /></>,
  user: <><circle cx="12" cy="8" r="3.5" /><path d="M4.5 20a7.5 7.5 0 0115 0" /></>,
  trophy: <><path d="M7 4h10v5a5 5 0 01-10 0V4z" /><path d="M7 6H4v2a3 3 0 003 3M17 6h3v2a3 3 0 01-3 3" /><path d="M12 14v4M9 20h6M10 18h4" /></>,
  bolt: <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />,
  shield: <><path d="M12 2l8 3v6c0 5-3.5 8.5-8 11-4.5-2.5-8-6-8-11V5l8-3z" /><path d="M9 12l2 2 4-4" /></>,
  star: <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9L12 2.5z" />,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.6 1.6 0 00.3 1.8l.1.1-2.8 2.8-.1-.1a1.6 1.6 0 00-1.8-.3 1.6 1.6 0 00-1 1.5V21h-4v-.2a1.6 1.6 0 00-1-1.5 1.6 1.6 0 00-1.8.3l-.1.1-2.8-2.8.1-.1a1.6 1.6 0 00.3-1.8 1.6 1.6 0 00-1.5-1H3v-4h.2a1.6 1.6 0 001.5-1 1.6 1.6 0 00-.3-1.8l-.1-.1 2.8-2.8.1.1a1.6 1.6 0 001.8.3H9a1.6 1.6 0 001-1.5V3h4v.2a1.6 1.6 0 001 1.5 1.6 1.6 0 001.8-.3l.1-.1 2.8 2.8-.1.1a1.6 1.6 0 00-.3 1.8V9a1.6 1.6 0 001.5 1H21v4h-.2a1.6 1.6 0 00-1.4 1z" /></>,
  sound: <><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M17 9a4 4 0 010 6M19.5 6.5a8 8 0 010 11" /></>,
  mute: <><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M17 9l5 6M22 9l-5 6" /></>,
  close: <path d="M5 5l14 14M19 5L5 19" />,
  back: <path d="M15 5l-7 7 7 7" />,
  arrow: <path d="M4 12h16M14 6l6 6-6 6" />,
  share: <><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="M8.3 10.8l7.4-4.3M8.3 13.2l7.4 4.3" /></>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2" /></>,
  check: <path d="M4 12l5 5L20 6" />,
  lock: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 018 0v3" /></>,
  bot: <><rect x="4" y="8" width="16" height="12" rx="3" /><path d="M12 4v4M9 14h.01M15 14h.01M8 18h8" /><circle cx="12" cy="3" r="1" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  flame: <path d="M12 22c4 0 7-2.7 7-6.5 0-3-2-5.5-3.5-7-.5 2-1.5 3-2.5 3.5C13 9 13.5 5 11 2c-.5 4-4.5 5.5-4.5 10C6.5 18 8 22 12 22z" />,
  coins: <><ellipse cx="12" cy="6" rx="8" ry="3" /><path d="M4 6v5c0 1.7 3.6 3 8 3s8-1.3 8-3V6" /><path d="M4 11v5c0 1.7 3.6 3 8 3s8-1.3 8-3v-5" /></>,
  home: <><path d="M3 10l9-7 9 7v10a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1V10z" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 115 .5c0 1.5-2.5 2-2.5 4" /><path d="M12 17.5h.01" /></>,
  spark: <><path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2z" /><path d="M19 16l.7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16z" /></>,
  medal: <><circle cx="12" cy="15" r="5" /><path d="M8 10L5 3h5l2 5M16 10l3-7h-5l-2 5" /><path d="M12 12.5l.8 1.6 1.7.2-1.2 1.2.3 1.7-1.6-.8-1.6.8.3-1.7-1.2-1.2 1.7-.2.8-1.6z" /></>,
  link: <><path d="M10 13a5 5 0 007.5.5l2-2a5 5 0 00-7-7l-1 1" /><path d="M14 11a5 5 0 00-7.5-.5l-2 2a5 5 0 007 7l1-1" /></>,
  chat: <><path d="M4 5h16v11H9l-5 4V5z" /><path d="M8 9h8M8 12h5" /></>,
  exit: <><path d="M10 4H5a2 2 0 00-2 2v12a2 2 0 002 2h5" /><path d="M14 8l4 4-4 4M8 12h10" /></>,
  refresh: <><path d="M20 11a8 8 0 10-2.3 6.3" /><path d="M20 4v7h-7" /></>,
  eye: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" /><circle cx="12" cy="12" r="2.6" /></>,
  chevron: <path d="M6 9l6 6 6-6" />,
  chevronUp: <path d="M6 15l6-6 6 6" />,
  send: <><path d="M4 12l16-8-6 16-3-6-7-2z" /><path d="M11 14l5-6" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  gift: <><rect x="3" y="9" width="18" height="12" rx="2" /><path d="M3 13h18M12 9v12" /><path d="M12 9S9 3 6.5 5.5 12 9 12 9zM12 9s3-6 5.5-3.5S12 9 12 9z" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>
};
export default function Icon({
  name,
  size = 22,
  strokeWidth = 1.7,
  className = '',
  style,
  fill = 'none'
}) {
  return <svg className={className} style={style} width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {P[name] || P.spark}
    </svg>;
}
export function CrownMark({
  size = 40,
  className = '',
  glow = false
}) {
  return <svg className={className} width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" style={glow ? {
    filter: 'drop-shadow(0 0 14px rgba(244,201,107,.6))'
  } : undefined}>
      <defs>
        <linearGradient id={`cr-${size}`} x1="6" y1="8" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF6D8" /><stop offset=".38" stopColor="#F4C96B" />
          <stop offset=".72" stopColor="#C88C27" /><stop offset="1" stopColor="#8A5712" />
        </linearGradient>
      </defs>
      <path d="M7 46L3.5 18.5 18 28 32 8l14 20 14.5-9.5L57 46H7z" fill={`url(#cr-${size})`} stroke="#FFE9AF" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M7 50h50v6H7z" fill={`url(#cr-${size})`} stroke="#FFE9AF" strokeWidth="1.6" />
      <circle cx="32" cy="6" r="3.2" fill="#FFF1C4" /><circle cx="4" cy="16" r="2.6" fill="#FFF1C4" /><circle cx="60" cy="16" r="2.6" fill="#FFF1C4" />
      <path d="M17 40h30" stroke="#FFF4D2" strokeWidth="1.4" opacity=".55" />
      <circle cx="32" cy="35" r="4" fill="#7A1E28" stroke="#FFF1C4" strokeWidth="1.2" />
    </svg>;
}
