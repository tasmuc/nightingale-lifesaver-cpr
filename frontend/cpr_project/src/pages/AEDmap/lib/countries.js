export const COUNTRIES = [
  { code: 'FR', name: 'France', bbox: [41.2632, -5.4534, 51.2683, 9.8678] },
  { code: 'BE', name: 'Belgique', bbox: [49.4967, 2.3889, 51.5508, 6.4081] },
  { code: 'CH', name: 'Suisse', bbox: [45.7179, 5.9559, 47.9167, 10.4921] },
  { code: 'LU', name: 'Luxembourg', bbox: [49.4477, 4.7687, 50.1828, 6.5309] },
  { code: 'DE', name: 'Allemagne', bbox: [47.2701, 5.8663, 55.0992, 15.0419] },
  { code: 'ES', name: 'Espagne', bbox: [27.4335, -18.3937, 43.9933, 4.5919] },
  { code: 'IT', name: 'Italie', bbox: [35.2889, 6.6273, 47.0921, 18.7845] },
  { code: 'GB', name: 'Royaume-Uni', bbox: [49.6740, -8.8180, 60.9096, 1.7633] },
  { code: 'US', name: 'États-Unis', bbox: [24.3963, -125.0000, 49.3844, -66.9346] },
  { code: 'CA', name: 'Canada', bbox: [41.6751, -141.0018, 83.3362, -52.3248] },
  { code: 'WORLD', name: 'Monde', bbox: [-85.0, -180.0, 85.0, 180.0] }
];

export function getCountryByCode(code) {
  return COUNTRIES.find(c => c.code === code) || COUNTRIES[0]; 
}

export function getCountryBoundingBox(countryCode) {
  const country = getCountryByCode(countryCode);
  return country ? country.bbox : [-85.0, -180.0, 85.0, 180.0];
}
