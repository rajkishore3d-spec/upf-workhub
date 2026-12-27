// Team = city code derived from an employee's location (BLR, AMD, HYD, ...).
// Same codes that appear in employee codes, e.g. UPF_BLR_Rahul_01.

export const CITY_CODES: Record<string, string> = {
  'bengaluru': 'BLR', 'bangalore': 'BLR',
  'hyderabad': 'HYD',
  'mumbai': 'MUM', 'bombay': 'MUM',
  'delhi': 'DEL', 'new delhi': 'DEL',
  'chennai': 'MAA', 'madras': 'MAA',
  'kolkata': 'CCU', 'calcutta': 'CCU',
  'pune': 'PNQ',
  'ahmedabad': 'AMD',
  'jaipur': 'JAI',
  'lucknow': 'LKO',
  'chandigarh': 'IXC',
  'indore': 'IDR',
  'kochi': 'COK', 'cochin': 'COK',
  'visakhapatnam': 'VTZ', 'vizag': 'VTZ',
  'surat': 'STV',
  'nagpur': 'NAG',
  'patna': 'PAT',
  'bhopal': 'BHO',
  'vadodara': 'BDQ',
  'coimbatore': 'CJB',
  'ludhiana': 'LUH',
  'agra': 'AGR',
  'nashik': 'ISK',
  'ranchi': 'IXR',
  'meerut': 'MRT',
  'rajkot': 'RAJ',
  'varanasi': 'VNS',
  'madurai': 'IXM',
  'noida': 'NOD',
  'gurugram': 'GGN', 'gurgaon': 'GGN',
  'ghaziabad': 'GZB',
  'faridabad': 'FBD',
  'mysore': 'MYQ', 'mysuru': 'MYQ',
  'guwahati': 'GAU',
  'bhubaneswar': 'BBI',
  'dehradun': 'DED',
  'vijayawada': 'VGA',
  'mangaluru': 'IXE', 'mangalore': 'IXE',
  'jamshedpur': 'IXW',
  'amritsar': 'ATQ',
  'thiruvananthapuram': 'TRV', 'trivandrum': 'TRV',
};

export function getCityCode(location: string): string {
  const cityName = location.split(',')[0].trim().toLowerCase();
  if (CITY_CODES[cityName]) return CITY_CODES[cityName];
  const cleaned = cityName.replace(/[^a-zA-Z]/g, '').toUpperCase();
  return cleaned.length >= 3 ? cleaned.slice(0, 3) : (cleaned + 'XXX').slice(0, 3);
}

export function teamOf(location?: string | null): string | null {
  return location && location.trim() ? getCityCode(location) : null;
}
