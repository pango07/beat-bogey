// Which archive a course is packed in: its US state or Canadian province, or a code for a country we keep in one piece.
const COUNTRIES = { 'New Zealand': 'NZ' };
export const archive = (city) => { const r = city.split(', ').pop(); return COUNTRIES[r] || r; };
