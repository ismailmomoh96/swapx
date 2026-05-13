import QuidaxOrderModal from '@/components/quidax/QuidaxOrderModal';

export default function QuidaxSellModal({
  orderId,
  depositAddress,
  depositMemo,
  cryptoCurrency,
  cryptoAmount,
  onClose,
  onComplete,
}) {
  return (
    <QuidaxOrderModal
      orderId={orderId}
      type="sell"
      cryptoCurrency={cryptoCurrency}
      fiatCurrency="NGN"
      cryptoAmount={cryptoAmount}
      depositAddress={depositAddress}
      depositMemo={depositMemo}
      onClose={onClose}
    />
  );
}