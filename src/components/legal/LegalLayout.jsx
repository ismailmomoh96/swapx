import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { motion } from 'framer-motion';

export default function LegalLayout({ icon, title, subtitle, lastUpdated, children }) {
  return (
    <div className="min-h-screen pt-24 pb-20 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Back */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to SwapX
          </Link>
        </motion.div>

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="glass rounded-2xl p-6 border border-border mb-8"
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              {icon}
            </div>
            <div>
              <h1 className="text-2xl font-space font-bold gradient-text">{title}</h1>
              <p className="text-xs text-muted-foreground mt-0.5">Last Updated: {lastUpdated}</p>
            </div>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">{subtitle}</p>
        </motion.div>

        {/* Content */}
        <div className="glass rounded-2xl p-6 md:p-8 border border-border">
          {children}
        </div>

        {/* Footer Links */}
        <div className="mt-8 text-center text-xs text-muted-foreground flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
          <Link to="/terms" className="hover:text-foreground transition-colors whitespace-nowrap">Terms of Service</Link>
          <span className="text-border">·</span>
          <Link to="/privacy" className="hover:text-foreground transition-colors whitespace-nowrap">Privacy Policy</Link>
          <span className="text-border">·</span>
          <Link to="/aml" className="hover:text-foreground transition-colors whitespace-nowrap">AML Policy</Link>
          <span className="text-border hidden sm:inline">·</span>
          <a href="mailto:support@swapx.pro" className="hover:text-foreground transition-colors whitespace-nowrap w-full sm:w-auto text-center sm:text-left">support@swapx.pro</a>
        </div>
      </div>
    </div>
  );
}