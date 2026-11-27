export const formatPrice = (price: number, currency = 'GBP'): string => {
  const symbol = currency === 'GBP' ? '£' : currency === 'USD' ? '$' : '€';
  return `${symbol}${price.toFixed(2)}`;
};
export const calcSavings = (original: number, current: number): number =>
  parseFloat((original - current).toFixed(2));
export const formatDate = (date: string): string =>
  new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
export const slugify = (str: string): string =>
  str.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
export const generateOrderId = (): string =>
  'HR' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase();
export const maskEmail = (email: string): string => {
  const [user, domain] = email.split('@');
  return user.slice(0, 3) + '••••@' + domain.slice(0, 2) + '••••' + domain.slice(-4);
};
export const maskCardNumber = (num: string): string =>
  '•••• •••• •••• ' + num.replace(/\s/g, '').slice(-4);
