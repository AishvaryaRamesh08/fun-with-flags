/**
 * Land on the map that isn't one of the game's 195 countries (Natural Earth shape names as keys).
 * Territories name the country they belong to; disputed or unrecognised areas get neutral wording.
 */
export interface Territory {
  /** Full display name */
  name: string
  /** Country code of the country it belongs to, if any */
  of?: string
  /** How it relates, e.g. "Overseas territory of" (followed by the country's name) */
  relation?: string
  /** For places without a parent country */
  note?: string
}

const T = (name: string, of: string, relation: string): Territory => ({ name, of, relation })
const NOT_IN_GAME = 'Not one of the 195 countries in this game (the 193 UN members, Vatican City and Palestine).'

export const TERRITORIES: Record<string, Territory> = {
  // United States
  'Puerto Rico': T('Puerto Rico', 'US', 'Territory of'),
  'U.S. Virgin Is.': T('U.S. Virgin Islands', 'US', 'Territory of'),
  Guam: T('Guam', 'US', 'Territory of'),
  'American Samoa': T('American Samoa', 'US', 'Territory of'),
  'N. Mariana Is.': T('Northern Mariana Islands', 'US', 'Commonwealth in political union with'),
  // United Kingdom
  Anguilla: T('Anguilla', 'GB', 'British Overseas Territory of'),
  Bermuda: T('Bermuda', 'GB', 'British Overseas Territory of'),
  'British Virgin Is.': T('British Virgin Islands', 'GB', 'British Overseas Territory of'),
  'Cayman Is.': T('Cayman Islands', 'GB', 'British Overseas Territory of'),
  'Turks and Caicos Is.': T('Turks and Caicos Islands', 'GB', 'British Overseas Territory of'),
  Montserrat: T('Montserrat', 'GB', 'British Overseas Territory of'),
  'Falkland Is.': { name: 'Falkland Islands', of: 'GB', relation: 'British Overseas Territory of', note: 'Also claimed by Argentina, which calls them the Islas Malvinas.' },
  'S. Geo. and the Is.': T('South Georgia and the South Sandwich Islands', 'GB', 'British Overseas Territory of'),
  'Saint Helena': T('Saint Helena, Ascension and Tristan da Cunha', 'GB', 'British Overseas Territory of'),
  'Pitcairn Is.': T('Pitcairn Islands', 'GB', 'British Overseas Territory of'),
  'Br. Indian Ocean Ter.': T('British Indian Ocean Territory', 'GB', 'Administered by'),
  Jersey: T('Jersey', 'GB', 'Crown Dependency of'),
  Guernsey: T('Guernsey', 'GB', 'Crown Dependency of'),
  'Isle of Man': T('Isle of Man', 'GB', 'Crown Dependency of'),
  // France
  'New Caledonia': T('New Caledonia', 'FR', 'Special collectivity of'),
  'Fr. Polynesia': T('French Polynesia', 'FR', 'Overseas collectivity of'),
  'Wallis and Futuna Is.': T('Wallis and Futuna', 'FR', 'Overseas collectivity of'),
  'St. Pierre and Miquelon': T('Saint Pierre and Miquelon', 'FR', 'Overseas collectivity of'),
  'St-Martin': T('Saint Martin', 'FR', 'Overseas collectivity of'),
  'St-Barthélemy': T('Saint Barthélemy', 'FR', 'Overseas collectivity of'),
  'Fr. S. Antarctic Lands': T('French Southern and Antarctic Lands', 'FR', 'Overseas territory of'),
  // Netherlands (Kingdom of the Netherlands)
  Aruba: T('Aruba', 'NL', 'Constituent country of the Kingdom of the Netherlands:'),
  'Curaçao': T('Curaçao', 'NL', 'Constituent country of the Kingdom of the Netherlands:'),
  'Sint Maarten': T('Sint Maarten', 'NL', 'Constituent country of the Kingdom of the Netherlands:'),
  // Denmark
  Greenland: T('Greenland', 'DK', 'Autonomous territory of'),
  'Faeroe Is.': T('Faroe Islands', 'DK', 'Autonomous territory of'),
  // New Zealand
  'Cook Is.': T('Cook Islands', 'NZ', 'Self-governing, in free association with'),
  Niue: T('Niue', 'NZ', 'Self-governing, in free association with'),
  // Australia
  'Norfolk Island': T('Norfolk Island', 'AU', 'External territory of'),
  'Indian Ocean Ter.': T('Christmas Island and the Cocos (Keeling) Islands', 'AU', 'External territories of'),
  'Heard I. and McDonald Is.': T('Heard Island and McDonald Islands', 'AU', 'External territory of'),
  // China
  'Hong Kong': T('Hong Kong', 'CN', 'Special Administrative Region of'),
  Macao: T('Macao', 'CN', 'Special Administrative Region of'),
  // Finland
  'Åland': T('Åland Islands', 'FI', 'Autonomous region of'),
  // No parent country here; neutral wording
  Antarctica: { name: 'Antarctica', note: 'A continent set aside for peace and science by the Antarctic Treaty; no country owns it.' },
  Taiwan: { name: 'Taiwan', note: NOT_IN_GAME },
  Kosovo: { name: 'Kosovo', note: NOT_IN_GAME },
  'W. Sahara': { name: 'Western Sahara', note: `A disputed territory. ${NOT_IN_GAME}` },
  Somaliland: { name: 'Somaliland', note: NOT_IN_GAME },
  'N. Cyprus': { name: 'Northern Cyprus', note: NOT_IN_GAME },
  'Siachen Glacier': { name: 'Siachen Glacier', note: 'A disputed glacier region in the Karakoram mountains.' },
}

/** A country's name as it reads mid-sentence: "the United States", "the Netherlands", "France" */
export const inSentence = (name: string) => (/^(United |Netherlands$|Bahamas$|Philippines$|Gambia$)/.test(name) ? `the ${name}` : name)

export const territoryFor = (shapeName: string | undefined): Territory | null => (shapeName ? (TERRITORIES[shapeName] ?? { name: shapeName, note: NOT_IN_GAME }) : null)
