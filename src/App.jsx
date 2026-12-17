import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Search, X, Volume2, ChevronLeft, ChevronRight, RotateCcw, BookOpen } from 'lucide-react';
import WORDS from './words.json';

// Treat every apostrophe variant the same so "o'qish" finds "oʻqish".
const norm = (s) => (s || '').toLowerCase().replace(/[`'‘’ʻʼ]/g, "'");
const SEC = { g: 'Umumiy', s: 'Maxsus taʼlim', b: 'Umumiy · Maxsus taʼlim' };
const FILTERS = [['all', 'Hammasi'], ['g', 'Umumiy'], ['s', 'Maxsus taʼlim'], ['uk', 'US / UK farqi']];

const ENTRIES = WORDS.map((w, i) => ({
  ...w,
  i,
  L: /[a-z]/i.test(w.t[0]) ? w.t[0].toUpperCase() : '#',
  hay: norm([w.t, w.uk, w.u, ...w.s.flatMap((s) => [s.e, s.z, s.zt])].join(' ')),
  tn: norm(w.t + ' ' + (w.uk || '') + ' ' + w.u),
}));
const LETTERS = [...new Set(ENTRIES.map((e) => e.L))];

/* ---------- Speech ---------- */
const tts = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
const speakable = (t) => t.replace(/\(([^)]*)\)/g, (m, x) => (/^[A-Z0-9 .-]{2,6}$/.test(x) ? '' : ', ' + x)).replace(/\//g, ' or ').trim();

function useVoices() {
  const [v, setV] = useState([]);
  useEffect(() => {
    if (!tts) return;
    const load = () => setV(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener?.('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', load);
  }, []);
  return v;
}

function SpeakBtn({ text, accent, voices, big }) {
  const [on, setOn] = useState(false);
  const lang = accent === 'UK' ? 'en-GB' : 'en-US';
  const re = accent === 'UK' ? /^en[-_]GB/i : /^en[-_]US/i;
  const say = (e) => {
    e.stopPropagation();
    if (!tts) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(speakable(text));
      u.lang = lang;
      u.rate = 0.85;
      const voice = voices.find((x) => re.test(x.lang));
      if (voice) u.voice = voice;
      u.onend = u.onerror = () => setOn(false);
      setOn(true);
      window.speechSynthesis.speak(u);
    } catch { setOn(false); }
  };
  return (
    <button
      type="button"
      onClick={say}
      disabled={!tts}
      title={tts ? `${accent} talaffuzini tinglash` : 'Bu brauzerda ovoz yoʻq'}
      aria-label={`${accent} pronunciation: ${text}`}
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold transition disabled:opacity-40 ${big ? 'h-11 px-4 text-sm' : 'h-9 px-3 text-xs'} ${
        on ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-stone-300 bg-white text-stone-700 hover:border-indigo-400 hover:text-indigo-700 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-200'
      }`}
    >
      <Volume2 className={big ? 'h-4 w-4' : 'h-3.5 w-3.5'} aria-hidden /> {accent}
    </button>
  );
}

function Pron({ w, voices, big }) {
  return (
    <div className="flex flex-wrap gap-2">
      <SpeakBtn text={w.t} accent="US" voices={voices} big={big} />
      <SpeakBtn text={w.uk || w.t} accent="UK" voices={voices} big={big} />
    </div>
  );
}

function Variants({ w, center }) {
  if (!w.uk) return null;
  return (
    <div className={`flex flex-wrap gap-x-3 gap-y-1 text-sm ${center ? 'justify-center' : ''}`}>
      <span><b className="text-xs font-semibold text-sky-700 dark:text-sky-300">US</b> {w.t}</span>
      <span><b className="text-xs font-semibold text-rose-700 dark:text-rose-300">UK</b> {w.uk}</span>
    </div>
  );
}

/* ---------- Flashcard ---------- */
function Flashcard({ list, pos, setPos, onClose, voices }) {
  const [flip, setFlip] = useState(false);
  const w = list[pos];
  const touch = useRef(null);
  const go = (d) => { setFlip(false); setPos((p) => Math.min(list.length - 1, Math.max(0, p + d))); };

  useEffect(() => {
    const k = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setFlip((f) => !f); }
    };
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  });
  if (!w) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-stone-100 dark:bg-stone-950" role="dialog" aria-modal="true" aria-label={w.t}>
      <div className="mx-auto flex w-full max-w-xl items-center justify-between px-4 pt-[max(12px,env(safe-area-inset-top))] pb-2">
        <span className="text-sm text-stone-500 dark:text-stone-400">{pos + 1} / {list.length}</span>
        <button onClick={onClose} aria-label="Yopish" className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-stone-700 shadow-sm dark:bg-stone-800 dark:text-stone-200">
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>

      <div
        className="flex min-h-0 flex-1 items-stretch px-4 pb-3"
        onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touch.current == null) return;
          const dx = e.changedTouches[0].clientX - touch.current;
          touch.current = null;
          if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1);
        }}
      >
        <div className="flip-scene mx-auto w-full max-w-xl">
          <div className={`flip-card relative h-full w-full ${flip ? 'is-flipped' : ''}`}>
            {/* Front */}
            <div onClick={() => setFlip(true)} className="flip-face absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-5 overflow-y-auto rounded-3xl bg-white p-6 text-center shadow-xl ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800">
              <span className="rounded-full bg-stone-100 px-3 py-1 text-xs text-stone-600 dark:bg-stone-800 dark:text-stone-300">{SEC[w.s[0].c]}</span>
              <h2 className="text-[32px] font-semibold leading-tight text-stone-900 sm:text-4xl dark:text-white" style={{ fontFamily: 'var(--display)' }}>{w.t}</h2>
              <Variants w={w} center />
              <p className="text-lg text-emerald-700 dark:text-emerald-300">{w.u}</p>
              <Pron w={w} voices={voices} big />
              <p className="inline-flex items-center gap-1.5 text-sm text-stone-400"><RotateCcw className="h-4 w-4" aria-hidden /> Izohni koʻrish uchun bosing</p>
            </div>
            {/* Back */}
            <div onClick={() => setFlip(false)} className="flip-face flip-back absolute inset-0 cursor-pointer overflow-y-auto rounded-3xl bg-white p-6 shadow-xl ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-semibold text-indigo-700 dark:text-indigo-300" style={{ fontFamily: 'var(--display)' }}>{w.t}</h2>
                  <Variants w={w} />
                </div>
                <Pron w={w} voices={voices} />
              </div>
              {w.s.map((s, j) => (
                <div key={j} className="mt-5 space-y-3 border-t border-stone-100 pt-4 first:border-0 dark:border-stone-800">
                  {w.s.length > 1 && <p className="text-xs font-semibold text-stone-400">{j + 1}. {SEC[s.c]}</p>}
                  <div>
                    <p className="text-xs font-semibold text-stone-500 dark:text-stone-400">English</p>
                    <p className="mt-1 text-[16px] leading-relaxed text-stone-800 dark:text-stone-100">{s.e}</p>
                  </div>
                  <div className="rounded-2xl bg-emerald-50 p-3 dark:bg-emerald-400/10">
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Oʻzbekcha · {s.zt}</p>
                    <p className="mt-1 text-[16px] leading-relaxed text-stone-800 dark:text-stone-100">{s.z}</p>
                  </div>
                </div>
              ))}
              {w.n && <p className="mt-4 rounded-2xl bg-sky-50 p-3 text-sm text-sky-900 dark:bg-sky-400/10 dark:text-sky-100"><b>US / UK:</b> {w.n}</p>}
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
        <button onClick={() => go(-1)} disabled={pos === 0} className="btn"><ChevronLeft className="h-5 w-5" aria-hidden /> Oldingi</button>
        <button onClick={() => setFlip((f) => !f)} className="btn bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-indigo-500"><RotateCcw className="h-4 w-4" aria-hidden /> Aylantirish</button>
        <button onClick={() => go(1)} disabled={pos === list.length - 1} className="btn">Keyingi <ChevronRight className="h-5 w-5" aria-hidden /></button>
      </div>
    </div>
  );
}

/* ---------- App ---------- */
function App({ init }) {
  const [q, setQ] = useState(init.q || '');
  const [f, setF] = useState(init.f || 'all');
  const [open, setOpen] = useState(null);
  const voices = useVoices();
  const hdr = useRef(null);
  useEffect(() => {
    const ro = new ResizeObserver(() => root.style.setProperty('--hh', hdr.current.offsetHeight + 'px'));
    ro.observe(hdr.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => { window.claude?.hot?.snapshot?.(() => ({ q, f })); }, [q, f]);

  const list = useMemo(() => {
    const nq = norm(q.trim());
    let r = ENTRIES.filter((e) => (f === 'all' ? true : f === 'uk' ? !!e.uk : e.s.some((s) => s.c === f || s.c === 'b')));
    if (nq) {
      r = r.filter((e) => e.hay.includes(nq));
      // Words whose name matches come first, then matches inside definitions.
      r = [...r.filter((e) => e.tn.startsWith(nq)), ...r.filter((e) => !e.tn.startsWith(nq) && e.tn.includes(nq)), ...r.filter((e) => !e.tn.includes(nq))];
    }
    return r;
  }, [q, f]);

  const grouped = !q.trim();
  const present = new Set(list.map((e) => e.L));
  const jump = (L) => document.getElementById('L-' + L)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="min-h-screen">
      <header ref={hdr} className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur dark:border-stone-800 dark:bg-stone-900/95">
        <div className="mx-auto max-w-3xl px-4 pt-3 pb-2">
          <div className="mb-2 flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-indigo-600 dark:text-indigo-400" aria-hidden />
            <h1 className="text-[17px] font-semibold" style={{ fontFamily: 'var(--display)' }}>Taʼlim atamalari lugʻati</h1>
            <span className="ml-auto text-xs text-stone-500 dark:text-stone-400">{list.length} / {ENTRIES.length}</span>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" aria-hidden />
            <input
              id="q" type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off"
              placeholder="Soʻz qidirish — English yoki oʻzbekcha"
              aria-label="Search word"
              className="h-12 w-full rounded-2xl border border-stone-300 bg-stone-50 pl-11 pr-11 text-base outline-none placeholder:text-stone-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/25 dark:border-stone-700 dark:bg-stone-800 dark:focus:bg-stone-800"
            />
            {q && (
              <button onClick={() => setQ('')} aria-label="Tozalash" className="absolute right-1 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl text-stone-400 hover:text-stone-700">
                <X className="h-5 w-5" aria-hidden />
              </button>
            )}
          </div>
          <div className="noscroll -mx-4 mt-2 flex gap-2 overflow-x-auto px-4">
            {FILTERS.map(([k, l]) => (
              <button key={k} onClick={() => setF(k)} aria-pressed={f === k}
                className={`h-9 shrink-0 rounded-full border px-3.5 text-sm font-medium ${f === k ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-stone-300 text-stone-700 dark:border-stone-700 dark:text-stone-300'}`}>
                {l}
              </button>
            ))}
          </div>
          {grouped && (
            <nav aria-label="Alifbo" className="noscroll -mx-4 mt-2 flex gap-1 overflow-x-auto px-4">
              {LETTERS.map((L) => (
                <button key={L} onClick={() => jump(L)} disabled={!present.has(L)}
                  className="h-9 w-9 shrink-0 rounded-lg text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:text-stone-300 dark:text-indigo-300 dark:hover:bg-indigo-400/10 dark:disabled:text-stone-700">
                  {L}
                </button>
              ))}
            </nav>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-16 pt-2">
        {!list.length && (
          <div className="py-16 text-center text-stone-500">
            <p className="font-medium">“{q}” topilmadi</p>
            <p className="text-sm">Boshqa soʻz bilan qidirib koʻring.</p>
          </div>
        )}
        <ul>
          {list.map((w, idx) => {
            const head = grouped && (idx === 0 || list[idx - 1].L !== w.L);
            return (
              <React.Fragment key={w.i}>
                {head && <li id={'L-' + w.L} className="letter pb-1 pt-5 text-2xl font-semibold text-indigo-700 backdrop-blur dark:bg-stone-950/95 dark:text-indigo-300" style={{ fontFamily: 'var(--display)' }}>{w.L}</li>}
                <li>
                  <button onClick={() => setOpen(idx)} className="w-full border-b border-stone-200 py-3.5 text-left transition hover:bg-white focus-visible:bg-white dark:border-stone-800 dark:hover:bg-stone-900">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-[17px] font-semibold text-stone-900 dark:text-white">{w.t}</span>
                      {w.uk && <span className="text-sm text-stone-500 dark:text-stone-400"><b className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">UK</b> {w.uk}</span>}
                      {w.s.length > 1 && <span className="text-xs text-stone-400">{w.s.length} maʼno</span>}
                    </div>
                    <p className="text-[15px] text-emerald-700 dark:text-emerald-300">{w.u}</p>
                    <p className="clamp mt-1 text-sm text-stone-600 dark:text-stone-400"><span className="font-semibold text-stone-400">EN </span>{w.s[0].e}</p>
                    <p className="clamp mt-0.5 text-sm text-stone-700 dark:text-stone-300"><span className="font-semibold text-emerald-600/70">UZ </span>{w.s[0].z}</p>
                  </button>
                </li>
              </React.Fragment>
            );
          })}
        </ul>
        <footer className="mt-8 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
          Manba: “Family Dictionary of Education Terms” (Office of the Education Ombudsman, Washington, 2010–2011) — umumiy va maxsus taʼlim boʻlimlaridagi barcha atamalar. Oʻzbekcha izohlar va US/UK farqlari qoʻshimcha ravishda yozilgan.
          {tts ? ' Talaffuz brauzerning ovoz sintezatori orqali ishlaydi.' : ' Bu brauzerda ovozli talaffuz mavjud emas.'}
        </footer>
      </main>

      {open != null && <Flashcard list={list} pos={open} setPos={setOpen} onClose={() => setOpen(null)} voices={voices} />}
    </div>
  );
}

/* ---------- Theme + boot ---------- */
const root = document.documentElement;
const mq = window.matchMedia('(prefers-color-scheme: dark)');
const applyTheme = () => {
  const t = root.getAttribute('data-theme');
  root.classList.toggle('dark', t === 'dark' || (t !== 'light' && mq.matches));
};
applyTheme();
mq.addEventListener?.('change', applyTheme);
new MutationObserver(applyTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

const start = (d) => createRoot(document.getElementById('root')).render(<App init={d || {}} />);
const hot = window.claude?.hot;
if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
