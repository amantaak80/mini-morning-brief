const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

const signedPercent = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
});

// The date is a calendar day, so it is read and printed in UTC to stop the
// viewer's time zone from shifting it.
const calendarDay = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export const formatRupees = (value: number) => rupees.format(value);
export const formatPercent = (value: number) => `${signedPercent.format(value)}%`;
export const formatRatio = (value: number) => `${value.toFixed(2)}×`;
export const formatDate = (isoDate: string) => calendarDay.format(new Date(`${isoDate}T00:00:00Z`));
