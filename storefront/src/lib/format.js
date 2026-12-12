const wholeFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const decimalFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "৳1,250" for whole amounts, "৳1,250.50" when there are paisa. */
export const createMoneyFormatter = (symbol = '৳') => (value) => {
  const amount = Number(value) || 0;
  return `${symbol}${Number.isInteger(amount) ? wholeFormat.format(amount) : decimalFormat.format(amount)}`;
};

export const formatNumber = (value) => wholeFormat.format(Number(value) || 0);