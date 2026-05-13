/**
 * PayoutDetailsForm
 * Renders the right fields based on selected payout method.
 * Modular: add new methods by extending PAYOUT_FIELDS.
 */

const PAYOUT_FIELDS = {
  CARD: [],  // TransFi widget handles card payout in-flow

  ACH: [
    { key: 'accountNumber', label: 'Account Number', placeholder: '000000000', type: 'text' },
    { key: 'routingNumber', label: 'Routing Number', placeholder: '021000021', type: 'text' },
    { key: 'accountType',   label: 'Account Type',   placeholder: 'checking',  type: 'select', options: ['checking', 'savings'] },
    { key: 'accountName',   label: 'Account Holder Name', placeholder: 'John Doe', type: 'text' },
  ],
  WIRE: [
    { key: 'bankName',      label: 'Bank Name',     placeholder: 'Chase Bank', type: 'text' },
    { key: 'swiftCode',     label: 'SWIFT/BIC',     placeholder: 'CHASUS33',   type: 'text' },
    { key: 'accountNumber', label: 'Account Number',placeholder: '0000000000', type: 'text' },
    { key: 'accountName',   label: 'Account Holder Name', placeholder: 'John Doe', type: 'text' },
  ],
  BANK_TRANSFER: [
    { key: 'bankName',      label: 'Bank Name',     placeholder: 'e.g. GTBank', type: 'text' },
    { key: 'accountNumber', label: 'Account Number',placeholder: '0000000000',  type: 'text' },
    { key: 'accountName',   label: 'Account Name',  placeholder: 'John Doe',    type: 'text' },
  ],
  SEPA: [
    { key: 'iban',          label: 'IBAN',          placeholder: 'DE89 3704 0044 0532 0130 00', type: 'text' },
    { key: 'bicSwift',      label: 'BIC / SWIFT',   placeholder: 'COBADEFFXXX',  type: 'text' },
    { key: 'accountName',   label: 'Account Holder',placeholder: 'John Doe',     type: 'text' },
  ],
  OPEN_BANKING: [
    { key: 'sortCode',      label: 'Sort Code',     placeholder: '00-00-00',  type: 'text' },
    { key: 'accountNumber', label: 'Account Number',placeholder: '12345678',  type: 'text' },
    { key: 'accountName',   label: 'Account Holder',placeholder: 'John Doe', type: 'text' },
  ],
  UPI: [
    { key: 'upiId', label: 'UPI ID', placeholder: 'name@upi', type: 'text' },
  ],
  NEFT: [
    { key: 'accountNumber', label: 'Account Number', placeholder: '0000000000', type: 'text' },
    { key: 'ifsc',          label: 'IFSC Code',      placeholder: 'HDFC0001234', type: 'text' },
    { key: 'accountName',   label: 'Account Holder', placeholder: 'John Doe',   type: 'text' },
  ],
  PIX: [
    { key: 'pixKey', label: 'Pix Key (CPF, phone, email or random)', placeholder: 'yourname@email.com', type: 'text' },
  ],
  BOLETO: [],  // Handled by TransFi widget
  MPESA: [
    { key: 'phone', label: 'M-Pesa Phone Number', placeholder: '+254712345678', type: 'tel' },
    { key: 'name',  label: 'Registered Name',     placeholder: 'John Doe',      type: 'text' },
  ],
  AIRTEL: [
    { key: 'phone', label: 'Airtel Money Number', placeholder: '+254712345678', type: 'tel' },
  ],
  GCASH: [
    { key: 'phone', label: 'GCash Mobile Number', placeholder: '+63912345678', type: 'tel' },
    { key: 'name',  label: 'Account Name',        placeholder: 'Juan dela Cruz', type: 'text' },
  ],
  PAYMAYA: [
    { key: 'phone', label: 'PayMaya Mobile Number', placeholder: '+63912345678', type: 'tel' },
  ],
  QRPH:  [],  // QR-based, handled by widget
  QRIS:  [],  // QR-based, handled by widget
  OVO: [
    { key: 'phone', label: 'OVO Phone Number', placeholder: '+628123456789', type: 'tel' },
  ],
  DANA: [
    { key: 'phone', label: 'DANA Phone Number', placeholder: '+628123456789', type: 'tel' },
  ],
  PROMPTPAY: [
    { key: 'phone', label: 'PromptPay Number or ID', placeholder: '+66812345678', type: 'tel' },
  ],
  TRUEMONEY: [
    { key: 'phone', label: 'True Money Phone', placeholder: '+66812345678', type: 'tel' },
  ],
  VIETTELPAY: [
    { key: 'phone', label: 'Viettel Pay Phone', placeholder: '+84912345678', type: 'tel' },
  ],
  MOMO: [
    { key: 'phone', label: 'MoMo Phone Number', placeholder: '+84912345678', type: 'tel' },
  ],
  BPAY: [
    { key: 'billerCode', label: 'Biller Code',     placeholder: '12345',   type: 'text' },
    { key: 'reference',  label: 'Reference Number',placeholder: '0000000', type: 'text' },
  ],
  POLi: [],  // Redirect-based
};

export default function PayoutDetailsForm({ payoutMethod, value, onChange }) {
  const fields = PAYOUT_FIELDS[payoutMethod] || [];

  if (fields.length === 0) return null;

  const handleChange = (key, val) => {
    onChange({ ...value, [key]: val });
  };

  return (
    <div className="space-y-3">
      <label className="text-xs font-medium text-muted-foreground block">Payout Details</label>
      {fields.map(field => (
        <div key={field.key}>
          <label className="text-xs text-muted-foreground mb-1 block">{field.label}</label>
          {field.type === 'select' ? (
            <select
              value={value[field.key] || ''}
              onChange={e => handleChange(field.key, e.target.value)}
              className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground"
            >
              <option value="">Select…</option>
              {field.options.map(opt => (
                <option key={opt} value={opt}>{opt.charAt(0).toUpperCase() + opt.slice(1)}</option>
              ))}
            </select>
          ) : (
            <input
              type={field.type}
              value={value[field.key] || ''}
              onChange={e => handleChange(field.key, e.target.value)}
              placeholder={field.placeholder}
              className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-primary/50 transition-colors text-foreground placeholder:text-muted-foreground"
            />
          )}
        </div>
      ))}
    </div>
  );
}