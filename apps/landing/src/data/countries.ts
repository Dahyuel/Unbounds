import {
  type CountryCode,
  getCountries,
  getCountryCallingCode,
} from 'libphonenumber-js';

export interface CountryOption {
  code: CountryCode;
  name: string;
  dialCode: string;
  flag: string;
}

function countryCodeToFlag(iso2: string): string {
  return iso2
    .toUpperCase()
    .split('')
    .map((char) => String.fromCodePoint(0x1f1e6 + char.charCodeAt(0) - 65))
    .join('');
}

let cachedCountries: CountryOption[] | null = null;

export function getAllCountries(): CountryOption[] {
  if (cachedCountries) return cachedCountries;

  let displayNames: Intl.DisplayNames | null = null;
  try {
    displayNames = new Intl.DisplayNames(['en'], { type: 'region' });
  } catch {
    displayNames = null;
  }

  const options: CountryOption[] = getCountries().map((code) => {
    const name = displayNames?.of(code) || code;
    const dialCode = `+${getCountryCallingCode(code)}`;
    return {
      code,
      name,
      dialCode,
      flag: countryCodeToFlag(code),
    };
  });

  options.sort((a, b) => a.name.localeCompare(b.name));
  cachedCountries = options;
  return options;
}

export function detectDefaultCountry(): CountryCode {
  try {
    if (typeof navigator !== 'undefined' && navigator.language) {
      const parts = navigator.language.split('-');
      const region = parts[1]?.toUpperCase();
      if (region && getCountries().includes(region as CountryCode)) {
        return region as CountryCode;
      }
    }
  } catch {
    // Fall back to US if browser locale parsing is unavailable
  }
  return 'US';
}
