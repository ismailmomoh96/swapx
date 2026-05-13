// Normalized status pill for all providers
const STATUS_META = {
  AWAITING_DEPOSIT: { label: 'Awaiting Deposit', className: 'bg-yellow-400/10 text-yellow-400' },
  RECEIVED:         { label: 'Received',          className: 'bg-blue-400/10 text-blue-400' },
  EXCHANGING:       { label: 'Exchanging',         className: 'bg-purple-400/10 text-purple-400' },
  SENDING:          { label: 'Sending',            className: 'bg-cyan-400/10 text-cyan-400' },
  DONE:             { label: 'Completed',          className: 'bg-green-400/10 text-green-400' },
  FAILED:           { label: 'Failed',             className: 'bg-red-400/10 text-red-400' },
  REFUNDED:         { label: 'Refunded',           className: 'bg-orange-400/10 text-orange-400' },
  EXPIRED:          { label: 'Expired',            className: 'bg-secondary text-muted-foreground' },
  PENDING:          { label: 'Pending',            className: 'bg-yellow-400/10 text-yellow-400' },
  // Legacy FF statuses
  NEW:      { label: 'New',       className: 'bg-yellow-400/10 text-yellow-400' },
  EXCHANGE: { label: 'Exchanging', className: 'bg-purple-400/10 text-purple-400' },
  WITHDRAW: { label: 'Sending',   className: 'bg-cyan-400/10 text-cyan-400' },
  EMERGENCY:{ label: 'Emergency', className: 'bg-red-400/10 text-red-400' },
};

export default function StatusPill({ status }) {
  const meta = STATUS_META[status] || { label: status || '—', className: 'bg-secondary text-muted-foreground' };
  return (
    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${meta.className} whitespace-nowrap`}>
      {meta.label}
    </span>
  );
}