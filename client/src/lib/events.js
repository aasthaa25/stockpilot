// Tiny app-wide event bus so any stock change refreshes alert counts, tables, etc.
const STOCK_CHANGED = 'stockpilot:stock-changed';

export const emitStockChanged = () => window.dispatchEvent(new Event(STOCK_CHANGED));

export const onStockChanged = (fn) => {
  window.addEventListener(STOCK_CHANGED, fn);
  return () => window.removeEventListener(STOCK_CHANGED, fn);
};
