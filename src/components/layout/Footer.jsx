export default function Footer() {
  return (
    <footer className="border-t border-border/40 py-8 mt-auto">
      <div className="max-w-6xl mx-auto px-4 flex flex-col items-center gap-4">
        {/* Legal links */}
        <div className="flex flex-wrap justify-center gap-4 text-xs text-muted-foreground">
          <a href="/terms" className="hover:text-foreground transition-colors">Terms of Service</a>
          <a href="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</a>
          <a href="/aml" className="hover:text-foreground transition-colors">AML Policy</a>
          <a href="/faq" className="hover:text-foreground transition-colors">FAQ</a>
        </div>

        {/* Trust Badge */}
        <div className="flex flex-col items-center gap-1.5 mt-1">
          <p className="text-[11px] text-muted-foreground/60 tracking-wide uppercase font-medium">
            Trusted Exchange Listings
          </p>
          <a
            href="http://www.okchanger.com/?a=70531"
            target="_blank"
            rel="noopener noreferrer"
            className="block opacity-60 hover:opacity-100 transition-all duration-300 hover:scale-105"
          >
            <img
              src="http://www.okchanger.com/images/banners/90x32.png"
              alt="OKChanger — Verified Exchange Listing"
              className="h-8 w-auto"
            />
          </a>
        </div>

        <p className="text-[11px] text-muted-foreground/40 mt-1">
          © {new Date().getFullYear()} SwapX. All rights reserved.
        </p>
      </div>
    </footer>
  );
}