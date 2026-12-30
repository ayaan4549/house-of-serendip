// Sri Lankan National Identity Card numbers.
//  Old format: 9 digits + V or X   YY DDD SSS C  (e.g. 853400937V)
//  New format: 12 digits           YYYY DDD 0SSS C (e.g. 198534000937)
// DDD is the day of the year of birth (counted as if every year had 29 February), plus 500 for women.
// Both formats are normalised to the 12-digit form, so one person can never hold two accounts.

export type NicInfo = { canonical: string; birthYear: number; dayOfYear: number; female: boolean };

const CUMULATIVE = [0, 31, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335]; // fixed 366-day calendar

/** Returns the normalised 12-digit NIC, or null when the number is not a valid NIC. */
export function parseNic(input: string): NicInfo | null {
  const raw = String(input ?? "")
    .replace(/[\s-]/g, "")
    .toUpperCase();
  let canonical: string;
  if (/^\d{9}[VX]$/.test(raw)) canonical = `19${raw.slice(0, 5)}0${raw.slice(5, 9)}`;
  else if (/^\d{12}$/.test(raw)) canonical = raw;
  else return null;
  const birthYear = Number(canonical.slice(0, 4));
  let day = Number(canonical.slice(4, 7));
  const female = day > 500;
  if (female) day -= 500;
  const thisYear = new Date().getUTCFullYear();
  if (birthYear < 1900 || birthYear > thisYear || day < 1 || day > 366) return null;
  return { canonical, birthYear, dayOfYear: day, female };
}

/** True when the date of birth (YYYY-MM-DD) matches the birth date encoded in the NIC. */
export function nicMatchesBirthDate(nic: NicInfo, dob: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob);
  if (!m) return false;
  const [, y, mo, d] = m.map(Number) as [number, number, number, number];
  if (y !== nic.birthYear || mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  return CUMULATIVE[mo - 1]! + d === nic.dayOfYear;
}

/** Shown on ordinary screens: never more than the last three digits. */
export const maskNic = (hint: string) => `•••••••••${hint.slice(-3)}`;
