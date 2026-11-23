import { Check, ChevronDown, Search } from 'lucide-react';
import {
  AsYouType,
  type CountryCode,
  parsePhoneNumberFromString,
} from 'libphonenumber-js';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  type CountryOption,
  detectDefaultCountry,
  getAllCountries,
} from '../data/countries';

export interface PhoneValueState {
  country: CountryCode;
  nationalInput: string;
  e164: string;
  isValid: boolean;
}

interface InternationalPhoneInputProps {
  id?: string;
  label: string;
  error?: string;
  disabled?: boolean;
  onChange: (state: PhoneValueState) => void;
  onBlur?: () => void;
}

export function InternationalPhoneInput({
  id,
  label,
  error,
  disabled = false,
  onChange,
  onBlur,
}: InternationalPhoneInputProps) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const listboxId = `${inputId}-country-listbox`;

  const countries = useMemo(() => getAllCountries(), []);
  const [selectedCountry, setSelectedCountry] = useState<CountryCode>(() =>
    detectDefaultCountry()
  );
  const [nationalInput, setNationalInput] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);

  const activeCountryOption: CountryOption = useMemo(
    () =>
      countries.find((c) => c.code === selectedCountry) ??
      countries.find((c) => c.code === 'US') ??
      countries[0],
    [countries, selectedCountry]
  );

  const filteredCountries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return countries;
    const digitsOnly = q.replace(/^\+/, '');
    return countries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.dialCode.includes(q) ||
        c.dialCode.slice(1).startsWith(digitsOnly)
    );
  }, [countries, searchQuery]);

  // Close dropdown on outside click
  useEffect(() => {
    if (!dropdownOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
        setSearchQuery('');
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [dropdownOpen]);

  // Auto-focus search input when dropdown opens
  useEffect(() => {
    if (dropdownOpen) {
      setHighlightedIndex(0);
      requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
    }
  }, [dropdownOpen]);

  const computeAndEmit = (country: CountryCode, rawValue: string) => {
    const trimmed = rawValue.trim();
    if (!trimmed) {
      onChange({
        country,
        nationalInput: '',
        e164: '',
        isValid: false,
      });
      return;
    }

    const parsed = parsePhoneNumberFromString(trimmed, country);
    const isValid = Boolean(parsed && parsed.isValid());
    const e164 = parsed && isValid ? parsed.number : '';

    onChange({
      country,
      nationalInput: rawValue,
      e164,
      isValid,
    });
  };

  const handleSelectCountry = (option: CountryOption) => {
    setSelectedCountry(option.code);
    setDropdownOpen(false);
    setSearchQuery('');

    // Reformat any existing digits under the newly chosen country
    const digits = nationalInput.replace(/[^\d]/g, '');
    const reformatted = digits
      ? new AsYouType(option.code).input(digits)
      : '';
    setNationalInput(reformatted);
    computeAndEmit(option.code, reformatted);
    phoneInputRef.current?.focus();
  };

  const handlePhoneInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;

    // If user pastes or types a full international number starting with '+'
    if (raw.trim().startsWith('+')) {
      const parsedIntl = parsePhoneNumberFromString(raw.trim());
      if (parsedIntl?.country) {
        setSelectedCountry(parsedIntl.country);
        const formattedNational = parsedIntl.formatNational();
        setNationalInput(formattedNational);
        onChange({
          country: parsedIntl.country,
          nationalInput: formattedNational,
          e164: parsedIntl.isValid() ? parsedIntl.number : '',
          isValid: parsedIntl.isValid(),
        });
        return;
      }
    }

    // Strip non-phone characters while keeping clean live formatting
    const cleaned = raw.replace(/[^\d\s()+-]/g, '');
    const formatter = new AsYouType(selectedCountry);
    const formatted = cleaned.length > 0 ? formatter.input(cleaned) : '';
    setNationalInput(formatted);
    computeAndEmit(selectedCountry, formatted);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        filteredCountries.length > 0
          ? Math.min(prev + 1, filteredCountries.length - 1)
          : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = filteredCountries[highlightedIndex];
      if (chosen) {
        handleSelectCountry(chosen);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setDropdownOpen(false);
      setSearchQuery('');
    }
  };

  const parsedPreview = useMemo(() => {
    if (!nationalInput.trim()) return null;
    const parsed = parsePhoneNumberFromString(nationalInput, selectedCountry);
    return parsed && parsed.isValid() ? parsed.number : null;
  }, [nationalInput, selectedCountry]);

  return (
    <div ref={containerRef} className="relative">
      <label
        htmlFor={inputId}
        className="block text-sm font-medium text-[#0B1B48] mb-1.5"
      >
        {label} <span className="text-[#3978D8]" aria-hidden="true">*</span>
      </label>

      <div
        className={`flex items-stretch rounded-xl border bg-white transition-all duration-150 ${
          error
            ? 'border-red-500 ring-2 ring-red-500/15'
            : 'border-[#3978D8]/22 focus-within:border-[#3978D8] focus-within:ring-2 focus-within:ring-[#3978D8]/18'
        } ${disabled ? 'opacity-65 bg-[#F8FAFF]' : ''}`}
      >
        {/* Country Selector Trigger */}
        <button
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={dropdownOpen}
          aria-controls={listboxId}
          aria-label={`Select country calling code, currently ${activeCountryOption.name} ${activeCountryOption.dialCode}`}
          onClick={() => setDropdownOpen((prev) => !prev)}
          className="flex items-center gap-1.5 pl-3.5 pr-2.5 py-3 border-r border-[#3978D8]/15 rounded-l-xl hover:bg-[#F1F6FF]/75 transition-colors text-sm font-medium text-[#0B1B48] shrink-0 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#3978D8]"
        >
          <span className="text-base leading-none select-none" aria-hidden="true">
            {activeCountryOption.flag}
          </span>
          <span className="font-mono text-xs sm:text-sm tabular-nums">
            {activeCountryOption.dialCode}
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-[#4F6080] transition-transform duration-150 ${
              dropdownOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {/* National Phone Input */}
        <input
          ref={phoneInputRef}
          id={inputId}
          name="phone"
          type="tel"
          autoComplete="tel-national"
          inputMode="tel"
          required
          disabled={disabled}
          value={nationalInput}
          onChange={handlePhoneInputChange}
          onBlur={onBlur}
          placeholder="Phone number"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : `${inputId}-hint`}
          className="w-full min-w-0 px-3.5 py-3 text-sm sm:text-[15px] text-[#0B1B48] placeholder:text-[#94A3B8] bg-transparent rounded-r-xl focus:outline-none tabular-nums"
        />
      </div>

      {/* Searchable Country Dropdown */}
      {dropdownOpen && (
        <div className="absolute left-0 right-0 mt-1.5 z-40 rounded-xl bg-white border border-[#3978D8]/20 shadow-[0_18px_40px_-10px_rgba(11,27,72,0.18)] overflow-hidden">
          <div className="p-2.5 border-b border-[#3978D8]/12 bg-[#F8FAFF]">
            <div className="relative">
              <Search className="w-4 h-4 text-[#4F6080] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setHighlightedIndex(0);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search country or dial code (e.g. +44, +20, Germany)"
                aria-label="Search countries by name or dial code"
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border border-[#3978D8]/18 rounded-lg text-[#0B1B48] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#3978D8]"
              />
            </div>
          </div>

          <ul
            id={listboxId}
            role="listbox"
            aria-label="Country calling codes"
            className="max-h-60 overflow-y-auto py-1 divide-y divide-[#3978D8]/6"
          >
            {filteredCountries.length === 0 ? (
              <li className="px-4 py-3 text-xs text-[#4F6080] text-center">
                No matching countries found.
              </li>
            ) : (
              filteredCountries.map((option, idx) => {
                const isSelected = option.code === selectedCountry;
                const isHighlighted = idx === highlightedIndex;
                return (
                  <li key={option.code} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => handleSelectCountry(option)}
                      className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 text-sm transition-colors ${
                        isHighlighted
                          ? 'bg-[#F1F6FF] text-[#0B1B48]'
                          : 'text-[#0B1B48] hover:bg-[#F1F6FF]/70'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="text-base leading-none shrink-0" aria-hidden="true">
                          {option.flag}
                        </span>
                        <span className="truncate font-medium">
                          {option.name}
                        </span>
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-xs text-[#4F6080] tabular-nums">
                          {option.dialCode}
                        </span>
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 text-[#3978D8]" />
                        )}
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}

      {/* Validation Error or Normalized E.164 Confirmation */}
      {error ? (
        <p
          id={`${inputId}-error`}
          role="alert"
          className="mt-1.5 text-xs font-medium text-red-600"
        >
          {error}
        </p>
      ) : (
        <p id={`${inputId}-hint`} className="mt-1.5 text-xs text-[#4F6080]">
          {parsedPreview ? (
            <span>
              International format:{' '}
              <span className="font-mono text-[#0B1B48] tabular-nums">
                {parsedPreview}
              </span>
            </span>
          ) : (
            'Select your country code and enter a valid phone number.'
          )}
        </p>
      )}
    </div>
  );
}
