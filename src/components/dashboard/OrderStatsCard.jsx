export default function OrderStatsCard({ label, value, icon: Icon, color }) {
  return (
    <div className="bg-secondary/40 border border-border rounded-xl p-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-muted-foreground font-medium mb-1">{label}</p>
          <p className={`text-2xl font-space font-bold ${color}`}>{value}</p>
        </div>
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center bg-secondary/60 ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}