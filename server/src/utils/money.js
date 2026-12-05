/** Rounds to 2 decimals (taka/paisa) without floating point drift. */
export const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

/** Mongoose setter for money fields; keeps null/undefined as null. */
export const moneySetter = (value) => (value === null || value === undefined ? null : round2(value));
