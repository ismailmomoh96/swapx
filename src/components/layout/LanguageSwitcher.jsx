import { useState, useRef, useEffect } from 'react';
import { Globe, ChevronDown, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const TOP_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'ru', label: 'Русский' },
  { code: 'ar', label: 'العربية' },
  { code: 'fr', label: 'Français' },
];

const STORAGE_KEY = 'swapx_lang';

// Inject CSS to hide the Google Translate toolbar/banner
function injectHideStyles() {
  if (document.getElementById('gt-hide-style')) return;
  const style = document.createElement('style');
  style.id = 'gt-hide-style';
  style.innerHTML = `
    .goog-te-banner-frame, .goog-te-balloon-frame { display: none !important; }
    body { top: 0 !important; }
    .goog-te-gadget { display: none !important; }
    .skiptranslate { display: none !important; }
    #goog-gt-tt { display: none !important; }
    .goog-tooltip { display: none !important; }
  `;
  document.head.appendChild(style);
}

function loadGoogleTranslate(onReady) {
  if (window._gtLoaded) { onReady(); return; }

  injectHideStyles();

  // Clear any auto-set googtrans cookies before initializing
  document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
  document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=${location.hostname}`;

  window.googleTranslateElementInit = () => {
    new window.google.translate.TranslateElement(
      { pageLanguage: 'en', autoDisplay: false, includedLanguages: '' },
      'google_translate_element'
    );
    window._gtLoaded = true;
    onReady();
  };

  const script = document.createElement('script');
  script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
  script.async = true;
  document.head.appendChild(script);
}

function applyLanguage(langCode) {
  // Use the doGTranslate method exposed by the GT widget
  const tryApply = () => {
    const select = document.querySelector('.goog-te-combo');
    if (select) {
      select.value = langCode === 'en' ? '' : langCode;
      select.dispatchEvent(new Event('change'));
      return true;
    }
    return false;
  };

  if (!tryApply()) {
    // Retry a few times if widget isn't ready yet
    let attempts = 0;
    const interval = setInterval(() => {
      if (tryApply() || ++attempts > 10) clearInterval(interval);
    }, 300);
  }
}

export default function LanguageSwitcher() {
  const [open, setOpen] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [gtReady, setGtReady] = useState(false);
  // Only use saved lang if it was explicitly set by the user (not auto-detected)
  const [active, setActive] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved || 'en';
  });
  const ref = useRef(null);

  // Load Google Translate on mount — only restore if user previously chose a language
  useEffect(() => {
    loadGoogleTranslate(() => {
      setGtReady(true);
      const saved = localStorage.getItem(STORAGE_KEY);
      // Only apply if user explicitly saved a non-English language
      if (saved && saved !== 'en') {
        setTimeout(() => applyLanguage(saved), 600);
      } else {
        // Ensure English / no translation is active
        localStorage.removeItem(STORAGE_KEY);
        setActive('en');
      }
    });
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSelect = (code) => {
    setActive(code);
    if (code === 'en') {
      localStorage.removeItem(STORAGE_KEY);
      // Clear googtrans cookies and reload to restore English
      document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
      document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=${location.hostname}`;
      location.reload();
    } else {
      localStorage.setItem(STORAGE_KEY, code);
      applyLanguage(code);
    }
    setOpen(false);
  };

  const activeLang = TOP_LANGUAGES.find(l => l.code === active);

  return (
    <>
      {/* Hidden GT container — must be in DOM for the widget to work */}
      <div id="google_translate_element" style={{ display: 'none' }} />

      <div className="relative" ref={ref}>
        <button
          onClick={() => setOpen(!open)}
          className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-all duration-200"
          title="Change language"
        >
          <Globe className="w-4 h-4" />
          <span className="text-xs font-medium uppercase hidden sm:block">
            {activeLang?.code || 'EN'}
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
              className="absolute right-0 mt-2 w-52 glass border border-border rounded-xl shadow-xl overflow-hidden z-50"
            >
              <div className="py-1">
                <p className="px-4 py-2 text-xs text-muted-foreground font-medium uppercase tracking-wider">Language</p>

                {TOP_LANGUAGES.map((lang) => (
                  <button
                    key={lang.code}
                    onClick={() => handleSelect(lang.code)}
                    className="w-full text-left px-4 py-2.5 text-sm text-foreground hover:bg-secondary transition-colors flex items-center justify-between group"
                  >
                    <span>{lang.label}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-muted-foreground uppercase group-hover:text-primary transition-colors">{lang.code}</span>
                      {active === lang.code && <Check className="w-3 h-3 text-primary" />}
                    </div>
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
                      <GoogleTranslateSelect onSelect={(code) => handleSelect(code)} />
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

// Renders the native GT <select> in a styled wrapper
function GoogleTranslateSelect({ onSelect }) {
  const [langs, setLangs] = useState([]);

  useEffect(() => {
    const sel = document.querySelector('.goog-te-combo');
    if (!sel) return;
    const options = Array.from(sel.options)
      .filter(o => o.value)
      .map(o => ({ code: o.value, label: o.text }));
    setLangs(options);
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