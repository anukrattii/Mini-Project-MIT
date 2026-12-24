// Public and bank holidays in Madhya Pradesh. Every Saturday and Sunday is a holiday too.
// Sources: the Madhya Pradesh bank holiday list for 2026, DoPT O.M. 12/2/2023-JCA (16 July 2026)
// for national dates in 2027, and published Madhya Pradesh lists for state dates in 2027.
// Eid and Muharram follow the moon, so they can move by a day.
// The college can open on any of these, or add its own, from Organization > Holidays.
const EVERY_YEAR = {
  '01-26': 'Republic Day',
  '08-15': 'Independence Day',
  '10-02': 'Gandhi Jayanti',
  '12-25': 'Christmas',
}

const BY_DATE = {
  '2026-02-01': 'Sant Ravidas Jayanti',
  '2026-02-15': 'Maha Shivratri',
  '2026-03-03': 'Holi',
  '2026-03-21': 'Eid al-Fitr',
  '2026-03-26': 'Ram Navami',
  '2026-03-31': 'Mahavir Jayanti',
  '2026-04-03': 'Good Friday',
  '2026-04-14': 'Ambedkar Jayanti',
  '2026-05-01': 'Buddha Purnima',
  '2026-05-27': 'Eid al-Adha',
  '2026-06-26': 'Muharram',
  '2026-08-26': 'Milad-un-Nabi',
  '2026-08-28': 'Raksha Bandhan',
  '2026-09-04': 'Janmashtami',
  '2026-10-20': 'Dussehra',
  '2026-10-26': 'Valmiki Jayanti',
  '2026-11-08': 'Diwali',
  '2026-11-09': 'Govardhan Puja',
  '2026-11-24': 'Guru Nanak Jayanti',

  '2027-02-20': 'Sant Ravidas Jayanti',
  '2027-03-06': 'Maha Shivratri',
  '2027-03-10': 'Eid al-Fitr',
  '2027-03-23': 'Holi',
  '2027-03-26': 'Good Friday',
  '2027-04-14': 'Ambedkar Jayanti',
  '2027-04-15': 'Ram Navami',
  '2027-04-19': 'Mahavir Jayanti',
  '2027-05-17': 'Eid al-Adha',
  '2027-05-20': 'Buddha Purnima',
  '2027-06-16': 'Muharram',
  '2027-08-15': 'Independence Day and Milad-un-Nabi',
  '2027-08-17': 'Raksha Bandhan',
  '2027-08-25': 'Janmashtami',
  '2027-10-09': 'Dussehra',
  '2027-10-15': 'Valmiki Jayanti',
  '2027-10-29': 'Diwali',
  '2027-10-30': 'Govardhan Puja',
  '2027-11-01': 'Madhya Pradesh Foundation Day',
  '2027-11-14': 'Guru Nanak Jayanti',
}

/** The years with a full list. */
export const YEARS = [2026, 2027]

/** A festival or national day by name, or undefined. */
export const festivalOn = (key) => BY_DATE[key] ?? EVERY_YEAR[key.slice(5)]

/** "Saturday", "Sunday" or undefined. */
export function weekendOn(key) {
  const [y, m, d] = key.split('-').map(Number)
  return { 0: 'Sunday', 6: 'Saturday' }[new Date(y, m - 1, d).getDay()]
}

/** Why there is normally no class on this day, or undefined on a working day. */
export const holidayOn = (key) => festivalOn(key) ?? weekendOn(key)

/** Every named holiday of one year, in order, as "YYYY-MM-DD". */
export const festivalsIn = (year) =>
  [...new Set([...Object.keys(BY_DATE).filter((k) => k.startsWith(year)), ...Object.keys(EVERY_YEAR).map((d) => `${year}-${d}`)])].sort()
