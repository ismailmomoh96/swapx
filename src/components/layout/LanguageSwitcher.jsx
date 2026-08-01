import { useState, useRef, useEffect } from 'react';
import { Globe, ChevronDown, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const LANGUAGES = [
  { id: 'en-us', code: 'en', flagCode: 'US', label: 'English' },
  { id: 'es', code: 'es', flagCode: 'ES', label: 'Español' },
  { id: 'fr', code: 'fr', flagCode: 'FR', label: 'Français' },
  { id: 'de', code: 'de', flagCode: 'DE', label: 'Deutsch' },
  { id: 'pt', code: 'pt', flagCode: 'PT', label: 'Português' },
  { id: 'it', code: 'it', flagCode: 'IT', label: 'Italiano' },
  { id: 'ru', code: 'ru', flagCode: 'RU', label: 'Русский' },
  { id: 'ar', code: 'ar', flagCode: 'SA', label: 'العربية' },
  { id: 'zh-CN', code: 'zh-CN', flagCode: 'CN', label: '中文' },
  { id: 'ja', code: 'ja', flagCode: 'JP', label: '日本語' },
  { id: 'ko', code: 'ko', flagCode: 'KR', label: '한국어' },
];

// Circular official flag (flagcdn SVG) with a globe fallback on error.
function LangFlag({ code, size = 18 }) {
  const [err, setErr] = useState(false);
  useEffect(() => { setErr(false); }, [code]);
  if (err || !code) return <Globe style={{ width: size, height: size }} className="text-muted-foreground flex-shrink-0" />;
  return (
    <img
      src={`https://flagcdn.com/${code.toLowerCase()}.svg`}
      alt={code}
      onError={() => setErr(true)}
      style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
      className="ring-1 ring-border bg-secondary"
    />
  );
}

const STORAGE_KEY = 'swapx_lang';
const DEFAULT_ID = 'en-us';

// Load GT script once, call onReady when the widget is initialized
function loadGoogleTranslate(onReady) {
  if (window._gtReady) { onReady(); return; }
  if (window._gtLoading) { window._gtCallbacks = window._gtCallbacks || []; window._gtCallbacks.push(onReady); return; }

  window._gtLoading = true;
  window.googleTranslateElementInit = () => {
    new window.google.translate.TranslateElement(
      { pageLanguage: 'en', autoDisplay: false },
      'google_translate_element'
    );
    window._gtReady = true;
    window._gtLoading = false;
    onReady();
    (window._gtCallbacks || []).forEach(cb => cb());
    window._gtCallbacks = [];
  };

  const script = document.createElement('script');
  script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
  script.async = true;
  document.head.appendChild(script);
}

// Switch language via the hidden GT select element
function applyLanguage(code) {
  const tryApply = () => {
    const select = document.querySelector('.goog-te-combo');
    if (!select) return false;
    select.value = code === 'en' ? '' : code;
    select.dispatchEvent(new Event('change'));
    return true;
  };
  if (!tryApply()) {
    let attempts = 0;
    const interval = setInterval(() => {
      if (tryApply() || ++attempts > 15) clearInterval(interval);
    }, 200);
  }
}

// Set cookie for a given lang (used when switching)
function setLangCookie(code) {
  const exp = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toUTCString();
  if (code && code !== 'en') {
    document.cookie = `googtrans=/en/${code}; expires=${exp}; path=/`;
    document.cookie = `googtrans=/en/${code}; expires=${exp}; path=/; domain=${location.hostname}`;
  } else {
    document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
    document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=${location.hostname};`;
  }
}

export default function LanguageSwitcher() {
  const [open, setOpen] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [gtReady, setGtReady] = useState(false);
  const [active, setActive] = useState(() => localStorage.getItem(STORAGE_KEY) || DEFAULT_ID);
  const ref = useRef(null);

  // Load GT on mount; since index.html already set the cookie, GT will auto-render in the correct language
  useEffect(() => {
    loadGoogleTranslate(() => setGtReady(true));
  }, []);

  // Close on outside click
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSelect = (idOrCode) => {
    const lang = LANGUAGES.find(l => l.id === idOrCode);
    const code = lang ? lang.code : idOrCode;
    setActive(idOrCode);
    setOpen(false);

    if (code === 'en') {
      localStorage.removeItem(STORAGE_KEY);
      setLangCookie(null);
      // Reload to cleanly restore English (GT has no clean "reset" API)
      location.reload();
    } else {
      localStorage.setItem(STORAGE_KEY, idOrCode);
      setLangCookie(code);
      applyLanguage(code);
    }
  };

  const activeLang = LANGUAGES.find(l => l.id === active) || LANGUAGES.find(l => l.code === active) || LANGUAGES[0];

  return (
    <>
      {/* Hidden GT mount point — required for the widget to attach */}
      <div id="google_translate_element" style={{ display: 'none' }} />

      <div className="relative" ref={ref}>
        <button
          onClick={() => setOpen(!open)}
          className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-all duration-200"
          title="Change language"
        >
          <LangFlag code={activeLang.flagCode} size={18} />
          <span className="text-xs font-medium hidden sm:block max-w-[140px] truncate">
            {activeLang.label}
          </span>
          <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="absolute right-0 mt-2 w-60 glass border border-border rounded-xl shadow-xl overflow-hidden z-50"
            >
              <div className="py-1">
                <p className="px-4 py-2 text-xs text-muted-foreground font-medium uppercase tracking-wider">Language</p>

                {LANGUAGES.map((lang) => (
                  <button
                    key={lang.id}
                    onClick={() => handleSelect(lang.id)}
                    className="w-full text-left px-4 py-2.5 text-sm text-foreground hover:bg-secondary transition-colors flex items-center justify-between group"
                  >
                    <span className="flex items-center gap-2.5">
                      <LangFlag code={lang.flagCode} size={18} />
                      <span>{lang.label}</span>
                    </span>
                    {active === lang.id && <Check className="w-3.5 h-3.5 text-primary flex-shrink-0" />}
                  </button>
                ))}

                <div className="border-t border-border my-1" />

                {!showMore ? (
                  <button
                    onClick={() => setShowMore(true)}
                    className="w-full text-left px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors flex items-center gap-2"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    More languages…
                  </button>
                ) : (
                  <div className="px-4 py-3">
                    {!gtReady ? (
                      <p className="text-xs text-muted-foreground">Loading…</p>
                    ) : (
                      <GoogleTranslateSelect onSelect={handleSelect} />
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}

function GoogleTranslateSelect({ onSelect }) {
  const [langs, setLangs] = useState([]);

  useEffect(() => {
    const sel = document.querySelector('.goog-te-combo');
    if (!sel) return;
    setLangs(
      Array.from(sel.options)
        .filter(o => o.value)
        .map(o => ({ code: o.value, label: o.text }))
    );
  }, []);

  if (!langs.length) return <p className="text-xs text-muted-foreground">No languages found</p>;

  return (
    <select
      onChange={(e) => { if (e.target.value) onSelect(e.target.value); }}
      defaultValue=""
      className="w-full bg-secondary border border-border rounded-lg px-2 py-1.5 text-xs text-foreground outline-none focus:border-primary/50"
    >
      <option value="" disabled>Select language…</option>
      {langs.map(l => (
        <option key={l.code} value={l.code}>{l.label}</option>
      ))}
    </select>
  );
}