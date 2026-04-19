export interface InvoiceResult {
  baseValue: number;
  platformFeePercent: number;
  platformFee: number;
  vatRate: number;
  vatAmount: number;
  totalInvoice: number;
  advancePercent: number;
  advanceAmount: number;
  dueAmount: number;
}

export function calculateInvoice(
  rate: number,
  quantity: number,
  platformFeePercent = 10,
  vatRate = 15,
  advancePercent = 25,
): InvoiceResult {
  const baseValue = Math.round(rate * quantity * 100) / 100;
  const platformFee = Math.round(baseValue * (platformFeePercent / 100) * 100) / 100;
  const vatAmount = Math.round(platformFee * (vatRate / 100) * 100) / 100;
  const totalInvoice = Math.round((baseValue + platformFee + vatAmount) * 100) / 100;
  const advanceAmount = Math.round(totalInvoice * (advancePercent / 100) * 100) / 100;
  const dueAmount = Math.round((totalInvoice - advanceAmount) * 100) / 100;

  return {
    baseValue,
    platformFeePercent,
    platformFee,
    vatRate,
    vatAmount,
    totalInvoice,
    advancePercent,
    advanceAmount,
    dueAmount,
  };
}
