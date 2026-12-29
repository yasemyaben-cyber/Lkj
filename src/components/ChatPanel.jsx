import React, { memo, useEffect, useLayoutEffect, useRef, useState, useId } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icons.jsx';
import { COLOR_DEFS } from '../../server/game.js';
const ChatPanel = memo(function ChatPanel({
  open,
  onToggle,
  messages = [],
  phrases = [],
  onSend,
  myId,
  disabled = false,
  online: connected = true,
  chatKey = 'room'
}) {
  const [text, setText] = useState(''),
    [unread, setUnread] = useState(0),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [focused, setFocused] = useState(false),
    [panel, setPanel] = useState(null);
  const [browserOnline, setBrowserOnline] = useState(navigator.onLine !== false);
  const online = connected && browserOnline;
  useEffect(() => {
    const update = () => setBrowserOnline(navigator.onLine !== false);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  const input = useRef(null),
    anchor = useRef(null),
    list = useRef(null),
    popup = useRef(null),
    lastId = useRef(null),
    nearBottom = useRef(true),
    composing = useRef(false),
    locked = useRef(false),
    timer = useRef(null),
    ackTimer = useRef(null),
    pending = useRef(null),
    drafts = useRef(new Map()),
    currentKey = useRef(chatKey);
  const panelId = useId();
  useEffect(() => {
    if (currentKey.current !== chatKey) {
      drafts.current.set(currentKey.current, input.current?.value || '');
      currentKey.current = chatKey;
      setText(drafts.current.get(chatKey) || '');
      setUnread(0);
      setError('');
      pending.current = null;
    }
  }, [chatKey]);
  useEffect(() => () => {
    clearTimeout(timer.current);
    clearTimeout(ackTimer.current);
  }, []);
  useLayoutEffect(() => {
    const root = anchor.current?.closest('.reference-game');
    if (!root) return;
    const social = anchor.current.closest('.ludora-game-social');
    let frame;
    const place = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const vv = window.visualViewport,
          viewTop = vv?.offsetTop || 0,
          viewHeight = vv?.height || innerHeight;
        const inset = focused ? Math.max(0, innerHeight - viewHeight - viewTop) : 0;
        root.style.setProperty('--chat-keyboard-inset', inset + 'px');
        root.classList.toggle('chat-typing', focused);
        const r = anchor.current.getBoundingClientRect(),
          width = Math.min(innerWidth - 24, 460),
          left = Math.max(12, Math.min(innerWidth - width - 12, r.left));
        const bottom = Math.max(12, innerHeight - r.top + 9),
          maxHeight = Math.max(110, Math.min(330, r.top - viewTop - 18));
        setPanel({
          left,
          width,
          bottom,
          maxHeight
        });
      });
    };
    place();
    window.addEventListener('resize', place);
    window.visualViewport?.addEventListener('resize', place);
    window.visualViewport?.addEventListener('scroll', place);
    const ro = new ResizeObserver(place);
    ro.observe(social || anchor.current);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener('resize', place);
      window.visualViewport?.removeEventListener('resize', place);
      window.visualViewport?.removeEventListener('scroll', place);
      root.style.removeProperty('--chat-keyboard-inset');
      root.classList.remove('chat-typing');
    };
  }, [focused, open]);
  useEffect(() => {
    const last = messages[messages.length - 1];
    if (!last) return;
    const id = last.id || `${last.at}-${last.userId}-${last.text}`;
    if (id === lastId.current) return;
    lastId.current = id;
    if (pending.current && last.userId === myId && last.text === pending.current.text) {
      pending.current = null;
      clearTimeout(ackTimer.current);
      setError('');
    }
    if (open) {
      setUnread(0);
      if (nearBottom.current || last.userId === myId) requestAnimationFrame(() => {
        if (list.current) list.current.scrollTop = list.current.scrollHeight;
      });
    } else setUnread(n => n + 1);
  }, [messages, open, myId]);
  useEffect(() => {
    if (open) {
      setUnread(0);
      nearBottom.current = true;
      requestAnimationFrame(() => {
        if (list.current) list.current.scrollTop = list.current.scrollHeight;
      });
    }
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const close = e => {
      if (e.key === 'Escape') {
        onToggle();
        input.current?.focus({
          preventScroll: true
        });
      }
    };
    const outside = e => {
      if (!anchor.current?.contains(e.target) && !popup.current?.contains(e.target)) onToggle();
    };
    document.addEventListener('keydown', close);
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('keydown', close);
      document.removeEventListener('pointerdown', outside);
    };
  }, [open, onToggle]);
  const send = (value, quick, index) => {
    const clean = String(value || quick || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140);
    if (!clean || disabled || locked.current) return false;
    if (!online) {
      setError('Bağlantı yok. Mesajın burada duruyor.');
      return false;
    }
    const accepted = quick ? onSend(null, quick, index) : onSend(clean);
    if (accepted === false) {
      setError('Şu an gönderilemedi. Birazdan tekrar dene.');
      return false;
    }
    pending.current = {
      text: clean
    };
    clearTimeout(ackTimer.current);
    ackTimer.current = setTimeout(() => {
      if (pending.current?.text === clean) {
        pending.current = null;
        setText(draft => draft || clean);
        setError('Mesaj onayı alınamadı. Sohbeti kontrol edip tekrar dene.');
      }
    }, 4500);
    setError('');
    locked.current = true;
    setBusy(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      locked.current = false;
      setBusy(false);
    }, 800);
    return true;
  };
  const submit = e => {
    e.preventDefault();
    if (composing.current) return;
    if (send(text)) {
      setText('');
      drafts.current.set(chatKey, '');
      nearBottom.current = true;
    }
  };
  return <section ref={anchor} className={`chat-panel chat-v2 ${open ? 'open' : ''} ${focused ? 'is-writing' : ''}`} aria-label="Sohbet">
  <button type="button" className="chat-head" onPointerDown={e => e.preventDefault()} onClick={onToggle} aria-label={open ? 'Sohbeti kapat' : 'Sohbeti aç'} aria-controls={panelId} aria-expanded={open}><span className="chat-head-icon"><Icon name="chat" size={20} /></span>{unread > 0 && <span className="chat-unread" aria-label={`${unread} yeni mesaj`}>{unread > 9 ? '9+' : unread}</span>}</button>
  <form className="chat-input" onSubmit={submit}>
   <input ref={input} value={text} maxLength={140} disabled={disabled} placeholder={disabled ? 'Sohbet bu modda kapalı' : 'Bir şeyler yaz…'} aria-label="Mesaj" autoComplete="off" autoCorrect="on" enterKeyHint="send" onCompositionStart={() => composing.current = true} onCompositionEnd={() => composing.current = false} onKeyDown={e => {
        if (e.key === 'Enter' && (e.nativeEvent.isComposing || composing.current)) e.preventDefault();
      }} onChange={e => {
        setText(e.target.value);
        drafts.current.set(chatKey, e.target.value);
        if (error) setError('');
      }} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} />
   <button type="submit" disabled={disabled || busy || !online || !text.trim()} aria-label="Gönder" onPointerDown={e => e.preventDefault()}><Icon name="send" size={20} /></button>
  </form>
  {error && <div className="chat-inline-error" role="status">{error}</div>}
  {open && panel && createPortal(<aside className="chat-popover" id={panelId} ref={popup} style={panel} aria-label="Maç sohbeti">
   <header><span><i className={online ? 'online' : ''} /><b>Maç sohbeti</b><small>{online ? 'Oyun devam ediyor' : 'Bağlantı bekleniyor'}</small></span><button type="button" onPointerDown={e => e.preventDefault()} onClick={onToggle} aria-label="Sohbeti kapat"><Icon name="close" size={18} /></button></header>
   <div className="chat-messages" ref={list} role="log" aria-live="polite" aria-relevant="additions" onScroll={() => {
        const e = list.current;
        nearBottom.current = e.scrollHeight - e.scrollTop - e.clientHeight < 35;
      }}>
    {!messages.length && <p className="chat-empty">Sohbet burada başlar.<br />Bir mesaj yaz ya da hazır cümle seç.</p>}
    {messages.map((m, i) => m.system ? <div className="chat-system" key={m.id || i}>{m.text}</div> : <div className={`chat-msg ${m.userId === myId ? 'mine' : ''}`} key={m.id || i} style={{
          '--mc': COLOR_DEFS[m.seat]?.color || '#e5bd72'
        }}><span className="chat-who">{m.userId === myId ? 'Sen' : m.name}</span><span className="chat-bubble">{m.text}</span></div>)}
   </div>
   {phrases.length > 0 && <div className="chat-quick">{phrases.map((p, i) => <button type="button" key={p} disabled={disabled || busy || !online} onPointerDown={e => e.preventDefault()} onClick={() => send(null, p, i)}>{p}</button>)}</div>}
  </aside>, document.body)}
 </section>;
});
export default ChatPanel;
