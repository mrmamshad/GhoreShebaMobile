import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';

import type { CustomerServiceRequest } from '@features/customer/api';
import { LiveTrackingCard } from '@features/customer/components/LiveTrackingCard';

jest.mock('@shared/theme', () => ({
  useTheme: () => ({
    theme: {
      colors: {
        surfaceElevated: '#ffffff',
        surface: '#ffffff',
        border: '#dddddd',
        text: '#111111',
        textMuted: '#777777',
        success: '#00aa00',
        primary: '#e91e63',
      },
    },
  }),
}));

jest.mock('@i18n/LanguageContext', () => ({
  useLanguage: () => ({ language: 'en' }),
}));

const flatten = (node: unknown): string => {
  if (node == null) return '';
  if (Array.isArray(node)) return node.map(flatten).join(' ');
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  return '';
};

const makeRequest = (
  overrides: Partial<Record<string, unknown>>,
): CustomerServiceRequest =>
  ({
    latitude: null,
    longitude: null,
    address: null,
    notes: null,
    status: 'assigned',
    assigned_user: null,
    ...overrides,
  } as unknown as CustomerServiceRequest);

describe('LiveTrackingCard', () => {
  it('renders the destination map and address when only a customer location exists', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(
        <LiveTrackingCard
          request={makeRequest({
            latitude: 23.8103,
            longitude: 90.4125,
            address: 'House 1, Road 2, Dhaka',
          })}
        />,
      );
    });

    const root = tree!.root;
    const texts = root
      .findAllByType(Text)
      .map(node => flatten(node.props.children))
      .filter(Boolean);

    expect(texts).toContain('SERVICE LOCATION');
    expect(texts).toContain('📍 Confirmed Destination');
    expect(texts).toContain('House 1, Road 2, Dhaka');
    expect(texts).toContain('View Map');
    expect(root.findAllByProps({ testID: 'MapView' }).length).toBeGreaterThan(0);
  });

  it('renders nothing when there is no GPS and no address', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(
        <LiveTrackingCard request={makeRequest({})} />,
      );
    });

    expect(tree!.toJSON()).toBeNull();
  });
});
