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
        on ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-indigo-400 hover:text-indigo-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200'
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
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-100 dark:bg-slate-950" role="dialog" aria-modal="true" aria-label={w.t}>
      <div className="mx-auto flex w-full max-w-xl items-center justify-between px-4 pt-[max(12px,env(safe-area-inset-top))] pb-2">
        <span className="text-sm text-slate-500 dark:text-slate-400">{pos + 1} / {list.length}</span>
        <button onClick={onClose} aria-label="Yopish" className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-700 shadow-sm dark:bg-slate-800 dark:text-slate-200">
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
            <div onClick={() => setFlip(true)} className="flip-face hero on-ink absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-5 overflow-y-auto rounded-3xl p-6 text-center text-white shadow-2xl shadow-indigo-950/30">
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-indigo-100 ring-1 ring-white/15">{SEC[w.s[0].c]}</span>
              <h2 className="text-[34px] font-semibold leading-tight text-white sm:text-[44px]" style={{ fontFamily: 'var(--display)' }}>{w.t}</h2>
              <Variants w={w} center />
              <p className="text-lg font-medium text-amber-300">{w.u}</p>
              <Pron w={w} voices={voices} big />
              <p className="inline-flex items-center gap-1.5 text-sm text-indigo-200"><RotateCcw className="h-4 w-4" aria-hidden /> Izohni koʻrish uchun bosing</p>
            </div>
            {/* Back */}
            <div onClick={() => setFlip(false)} className="flip-face flip-back absolute inset-0 cursor-pointer overflow-y-auto rounded-3xl bg-white p-6 shadow-xl ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-semibold text-indigo-700 dark:text-indigo-300" style={{ fontFamily: 'var(--display)' }}>{w.t}</h2>
                  <Variants w={w} />
                </div>
                <Pron w={w} voices={voices} />
              </div>
              {w.s.map((s, j) => (
                <div key={j} className="mt-5 space-y-3 border-t border-slate-100 pt-4 first:border-0 dark:border-slate-800">
                  {w.s.length > 1 && <p className="text-xs font-semibold text-slate-400">{j + 1}. {SEC[s.c]}</p>}
                  <div>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">English</p>
                    <p className="mt-1 text-[16px] leading-relaxed text-slate-800 dark:text-slate-100">{s.e}</p>
                  </div>
                  <div className="rounded-2xl bg-emerald-50 p-3 dark:bg-emerald-400/10">
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Oʻzbekcha · {s.zt}</p>
                    <p className="mt-1 text-[16px] leading-relaxed text-slate-800 dark:text-slate-100">{s.z}</p>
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

  const wod = ENTRIES[Math.floor(Date.now() / 864e5) % ENTRIES.length];
  const openWord = (w) => { setQ(''); setF('all'); setOpen(w.i); };

  return (
    <div className="min-h-screen">
      <section className="hero relative overflow-hidden text-white">
        <div className="relative mx-auto grid max-w-5xl gap-6 px-4 pb-8 pt-8 sm:px-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:items-end md:pt-12">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-indigo-100 ring-1 ring-white/15">
              <BookOpen className="h-3.5 w-3.5" aria-hidden /> English — Oʻzbek
            </p>
            <h1 className="mt-4 text-[38px] font-semibold leading-[1.05] tracking-tight sm:text-5xl" style={{ fontFamily: 'var(--display)' }}>
              Taʼlim atamalari <span className="text-amber-300">lugʻati</span>
            </h1>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-indigo-100/90">
              Maktab va maxsus taʼlimga oid {ENTRIES.length} ta atama: inglizcha izoh, oʻzbekcha tarjima, US va UK talaffuzi.
            </p>
            <dl className="mt-5 flex gap-6 text-sm">
              <div><dt className="text-indigo-200/80">Atama</dt><dd className="text-2xl font-semibold" style={{ fontFamily: 'var(--display)' }}>{ENTRIES.length}</dd></div>
              <div><dt className="text-indigo-200/80">US / UK</dt><dd className="text-2xl font-semibold" style={{ fontFamily: 'var(--display)' }}>{ENTRIES.filter((e) => e.uk).length}</dd></div>
              <div><dt className="text-indigo-200/80">Boʻlim</dt><dd className="text-2xl font-semibold" style={{ fontFamily: 'var(--display)' }}>2</dd></div>
            </dl>
          </div>
          <button onClick={() => openWord(wod)} className="group rounded-3xl bg-white p-5 text-left text-slate-900 shadow-2xl shadow-indigo-950/40 transition hover:-translate-y-0.5 dark:bg-slate-900 dark:text-white">
            <p className="text-xs font-semibold text-amber-600 dark:text-amber-300">Kun soʻzi</p>
            <p className="mt-1 text-2xl font-semibold leading-tight" style={{ fontFamily: 'var(--display)' }}>{wod.t}</p>
            {wod.uk && <p className="text-sm text-slate-500 dark:text-slate-400"><b className="text-[11px] text-rose-600">UK</b> {wod.uk}</p>}
            <p className="mt-1 text-[15px] font-medium text-emerald-700 dark:text-emerald-300">{wod.u}</p>
            <p className="clamp mt-2 text-sm text-slate-600 dark:text-slate-300">{wod.s[0].e}</p>
            <p className="mt-3 text-sm font-semibold text-indigo-600 group-hover:underline dark:text-indigo-300">Kartani ochish →</p>
          </button>
        </div>
      </section>

      <header ref={hdr} className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto max-w-5xl px-4 pb-2 pt-3 sm:px-6">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-indigo-500" aria-hidden />
            <input
              id="q" type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off"
              placeholder="Soʻz qidirish — English yoki oʻzbekcha"
              aria-label="Search word"
              className="h-14 w-full rounded-2xl border-2 border-slate-200 bg-white pl-12 pr-24 text-[17px] outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-900"
            />
            <span className="pointer-events-none absolute right-12 top-1/2 -translate-y-1/2 text-xs text-slate-400">{list.length}</span>
            {q && (
              <button onClick={() => setQ('')} aria-label="Tozalash" className="absolute right-1.5 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" aria-hidden />
              </button>
            )}
          </div>
          <div className="noscroll -mx-4 mt-2.5 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            {FILTERS.map(([k, l]) => (
              <button key={k} onClick={() => setF(k)} aria-pressed={f === k}
                className={`h-9 shrink-0 rounded-full px-4 text-sm font-semibold transition ${f === k ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'}`}>
                {l}
              </button>
            ))}
          </div>
          {grouped && (
            <nav aria-label="Alifbo" className="noscroll -mx-4 mt-1.5 flex gap-0.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              {LETTERS.map((L) => (
                <button key={L} onClick={() => jump(L)} disabled={!present.has(L)}
                  className="h-9 w-9 shrink-0 rounded-full text-sm font-semibold text-slate-500 transition hover:bg-indigo-600 hover:text-white disabled:text-slate-300 disabled:hover:bg-transparent dark:text-slate-400 dark:disabled:text-slate-700">
                  {L}
                </button>
              ))}
            </nav>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-16 pt-2 sm:px-6">
        {!list.length && (
          <div className="py-16 text-center text-slate-500">
            <p className="font-medium">“{q}” topilmadi</p>
            <p className="text-sm">Boshqa soʻz bilan qidirib koʻring.</p>
          </div>
        )}
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((w, idx) => {
            const head = grouped && (idx === 0 || list[idx - 1].L !== w.L);
            return (
              <React.Fragment key={w.i}>
                {head && (
                  <li id={'L-' + w.L} className="letter flex items-center gap-3 pb-1 pt-6 md:col-span-2">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 text-xl font-semibold text-white" style={{ fontFamily: 'var(--display)' }}>{w.L}</span>
                    <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                  </li>
                )}
                <li>
                  <button onClick={() => setOpen(idx)} className="card flex h-full w-full flex-col items-start rounded-2xl bg-white p-4 text-left ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-indigo-900/5 hover:ring-indigo-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500 dark:bg-slate-900 dark:ring-slate-800 dark:hover:ring-indigo-500/50">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-[18px] font-semibold text-slate-900 dark:text-white" style={{ fontFamily: 'var(--display)' }}>{w.t}</span>
                      {w.uk && <span className="text-sm text-slate-500 dark:text-slate-400"><b className="text-[11px] font-semibold text-rose-600 dark:text-rose-300">UK</b> {w.uk}</span>}
                      {w.s.length > 1 && <span className="rounded-full bg-amber-100 px-2 text-[11px] font-semibold text-amber-800 dark:bg-amber-400/15 dark:text-amber-200">{w.s.length} maʼno</span>}
                    </div>
                    <p className="mt-0.5 text-[15px] font-medium text-emerald-700 dark:text-emerald-300">{w.u}</p>
                    <p className="clamp mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{w.s[0].e}</p>
                  </button>
                </li>
              </React.Fragment>
            );
          })}
        </ul>
        <footer className="mt-10 border-t border-slate-200 pt-5 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-400">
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
