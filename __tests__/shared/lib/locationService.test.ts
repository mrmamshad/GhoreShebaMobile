import {
  calculateDistanceKm,
  formatDistance,
  estimateDurationMinutes,
  formatDuration,
  encodeGpsInNotes,
  extractGpsFromNotes,
  reverseGeocode,
  clearGeocodeCache,
} from '@shared/lib';

describe('locationService utility suite', () => {
  beforeEach(() => {
    clearGeocodeCache();
    jest.clearAllMocks();
  });
  describe('calculateDistanceKm', () => {
    it('calculates distance between two known coordinates accurately', () => {
      // Dhaka (Gulshan 1: 23.7788, 90.4168) to (Banani 11: 23.7925, 90.4078)
      const p1 = { latitude: 23.7788, longitude: 90.4168 };
      const p2 = { latitude: 23.7925, longitude: 90.4078 };
      const dist = calculateDistanceKm(p1, p2);
      expect(dist).toBeGreaterThan(1.4);
      expect(dist).toBeLessThan(2.0);
    });

    it('returns 0 for the identical point', () => {
      const p = { latitude: 23.8103, longitude: 90.4125 };
      expect(calculateDistanceKm(p, p)).toBe(0);
    });
  });

  describe('formatDistance', () => {
    it('formats distances under 1 km as meters', () => {
      expect(formatDistance(0.45, true)).toBe('450 মিটার');
      expect(formatDistance(0.45, false)).toBe('450 m');
    });

    it('formats distances 1 km and above as kilometers', () => {
      expect(formatDistance(2.34, true)).toBe('2.3 কিমি');
      expect(formatDistance(2.34, false)).toBe('2.3 km');
    });
  });

  describe('estimateDurationMinutes & formatDuration', () => {
    it('estimates duration based on distance', () => {
      // 5 km at 20 km/h = 15 minutes
      expect(estimateDurationMinutes(5, 20)).toBe(15);
      // 10 km at 20 km/h = 30 minutes
      expect(estimateDurationMinutes(10, 20)).toBe(30);
    });

    it('formats duration in Bengali and English', () => {
      expect(formatDuration(15, true)).toBe('15 মিনিট');
      expect(formatDuration(15, false)).toBe('15 mins');
      expect(formatDuration(60, true)).toBe('1 ঘণ্টা');
      expect(formatDuration(60, false)).toBe('1 hr');
      expect(formatDuration(75, true)).toBe('1 ঘণ্টা 15 মিনিট');
      expect(formatDuration(75, false)).toBe('1 hr 15 min');
    });
  });

  describe('encodeGpsInNotes & extractGpsFromNotes', () => {
    it('encodes lat and lng cleanly into notes', () => {
      const notes = 'Please knock twice.';
      const encoded = encodeGpsInNotes(notes, 23.8103, 90.4125);
      expect(encoded).toContain('Please knock twice.');
      expect(encoded).toContain('[GPS: 23.810300, 90.412500]');
    });

    it('extracts GPS accurately from notes', () => {
      const notes = 'Please knock twice.\n[GPS: 23.810300, 90.412500]';
      const extracted = extractGpsFromNotes(notes);
      expect(extracted).not.toBeNull();
      expect(extracted?.latitude).toBeCloseTo(23.8103, 4);
      expect(extracted?.longitude).toBeCloseTo(90.4125, 4);
    });

    it('returns null if no GPS tag is present in notes', () => {
      expect(extractGpsFromNotes('Just normal notes without gps')).toBeNull();
      expect(extractGpsFromNotes(null)).toBeNull();
      expect(extractGpsFromNotes(undefined)).toBeNull();
    });

    it('replaces old GPS tag if re-encoded', () => {
      const initial = 'Door code 1234\n[GPS: 22.000000, 89.000000]';
      const updated = encodeGpsInNotes(initial, 23.8103, 90.4125);
      expect(updated).not.toContain('22.000000');
      expect(updated).toContain('[GPS: 23.810300, 90.412500]');
      expect(updated).toContain('Door code 1234');
    });
  });

  describe('reverseGeocode', () => {
    it('formats detailed address and shortName correctly from OSM address response', async () => {
      const mockFetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          place_id: 242814985,
          display_name: 'মদন, মদন উপজেলা, নেত্রকোনা জেলা, ময়মনসিংহ বিভাগ, 2490, বাংলাদেশ',
          address: {
            town: 'মদন',
            county: 'মদন উপজেলা',
            state_district: 'নেত্রকোনা জেলা',
            state: 'ময়মনসিংহ বিভাগ',
            postcode: '2490',
            country: 'বাংলাদেশ',
          },
        }),
      });
      globalThis.fetch = mockFetch as unknown as typeof fetch;

      const result = await reverseGeocode({ latitude: 24.719, longitude: 90.946 });

      expect(result.address).toBe('মদন, মদন উপজেলা, নেত্রকোনা জেলা');
      expect(result.shortName).toBe('মদন, নেত্রকোনা জেলা');
      expect(result.fullAddress).toContain('ময়মনসিংহ বিভাগ');
      expect(result.fullAddress).toContain('পোস্ট কোড: 2490');
      expect(result.district).toBe('নেত্রকোনা জেলা');
    });

    it('returns fallback address on network failure', async () => {
      globalThis.fetch = jest.fn().mockRejectedValue(new Error('Network error'));
      const result = await reverseGeocode({ latitude: 24.719, longitude: 90.946 });
      expect(result.address).toContain('Lat: 24.71900, Lng: 90.94600');
    });
  });
});
