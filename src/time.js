// Dates and times as the store sees them (India), whatever the computer's time zone is.
// functions/src/orders.js does the same on the server.
const IST_OFFSET = 330 * 60 * 1000;
const inIndia = (date) => new Date(new Date(date).getTime() + IST_OFFSET).toISOString();

/** 2026-12-30 */
export const istDate = (date = new Date()) => inIndia(date).slice(0, 10);

/** 2026-12-30 09:41, for order timelines */
export const istStamp = (date = new Date()) => inIndia(date).slice(0, 16).replace('T', ' ');

/** The day `days` after a 2026-12-30 date (negative: before it). */
export const addDays = (day, days) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
