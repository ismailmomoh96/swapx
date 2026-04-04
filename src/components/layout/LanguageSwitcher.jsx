import { useState, useRef, useEffect } from 'react';
import { Globe, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const TOP_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'ru', label: 'Русский' },
  { code: 'ar', label: 'العربية' },
  { code: 'fr', label: 'Français' },
];

function loadGoogleTranslate(callback) {
  if (window.google?.translate) {
    callback();
    return;
  }
  window.googleTranslateElementInit = callback;
  const script = document.createElement('script');
  script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
  script.async = true;
  document.head.appendChild(script);
}

function initGoogleWidget() {
  if (window.google?.translate && !document.getElementById('google_translate_element')._initialized) {
    new window.google.translate.TranslateElement(
      { pageLanguage: 'en', layout: window.google.translate.TranslateElement.InlineLayout.SIMPLE },
      'google_translate_element'
    );
    document.getElementById('google_translate_element')._initialized = true;
  }
}

export default function LanguageSwitcher() {
  const [open, setOpen] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [gtLoaded, setGtLoaded] = useState(false);
  const ref = useRef(null);

  // Close on outside click
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleLanguage = (code) => {
    // Use Google Translate cookie approach for fast switching
    const expires = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toUTCString();
    document.cookie = `googtrans=/en/${code}; expires=${expires}; path=/`;
    document.cookie = `googtrans=/en/${code}; expires=${expires}; path=/; domain=${location.hostname}`;
    location.reload();
  };

  const handleMoreLanguages = () => {
    setShowMore(true);
    if (!gtLoaded) {
      loadGoogleTranslate(() => {
        setGtLoaded(true);
        setTimeout(initGoogleWidget, 100);
      });
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-all duration-200"
        title="Change language"
      >
        <Globe className="w-4 h-4" />
        <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 mt-2 w-48 glass border border-border rounded-xl shadow-xl overflow-hidden z-50"
          >
            <div className="py-1">
              {TOP_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  onClick={() => handleLanguage(lang.code)}
                  className="w-full text-left px-4 py-2.5 text-sm text-foreground hover:bg-secondary transition-colors flex items-center justify-between group"
                >
                  <span>{lang.label}</span>
                  <span className="text-xs text-muted-foreground uppercase group-hover:text-primary transition-colors">{lang.code}</span>
                </button>
              ))}

              <div className="border-t border-border my-1" />

              {!showMore ? (
                <button
                  onClick={handleMoreLanguages}
                  className="w-full text-left px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors flex items-center gap-2"
                >
                  <Globe className="w-3.5 h-3.5" />
                  More languages…
                </button>
              ) : (
                <div className="px-3 py-2">
                  {!gtLoaded ? (
                    <p className="text-xs text-muted-foreground">Loading…</p>
                  ) : (
                    <div id="google_translate_element" className="text-xs" />
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}