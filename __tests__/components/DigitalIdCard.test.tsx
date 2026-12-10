import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';

import { DigitalIdCard } from '@components/common/DigitalIdCard';

const flatten = (node: unknown): string => {
  if (node == null) return '';
  if (Array.isArray(node)) return node.map(flatten).join(' ');
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  return '';
};

const normalize = (text: string): string => text.replace(/\s+/g, ' ').trim();

const renderTexts = async (element: React.ReactElement): Promise<string[]> => {
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(element);
  });
  return tree!.root
    .findAllByType(Text)
    .map(node => normalize(flatten(node.props.children)))
    .filter(Boolean);
};

describe('DigitalIdCard', () => {
  it('renders the provider identity, role and formatted joining date', async () => {
    const texts = await renderTexts(
      <DigitalIdCard
        name="Ayesha Rahman"
        roleTitle="Service Provider"
        employeeId="EMP-001"
        bloodGroup="B+"
        joiningDate="2026-01-15"
      />,
    );

    expect(texts).toContain('Ayesha Rahman');
    expect(texts).toContain('Service Provider');
    expect(texts).toContain('ID No. EMP-001');
    expect(texts).toContain('Blood group: B+');
    expect(texts).toContain('Joining: 15 Jan 2026');
    expect(texts).toContain('Ghore Seba Digital Service Limited');
  });

  it('shows initials when no photo is supplied', async () => {
    const texts = await renderTexts(
      <DigitalIdCard
        name="Ayesha Rahman"
        roleTitle="Service Partner"
        employeeId="EMP-002"
      />,
    );

    expect(texts).toContain('AR');
  });

  it('hides the blood group when requested', async () => {
    const texts = await renderTexts(
      <DigitalIdCard
        name="Rahim"
        roleTitle="Service Provider"
        employeeId="EMP-003"
        bloodGroup="O+"
        hideBloodGroup
      />,
    );

    expect(texts.some(text => text.startsWith('Blood group:'))).toBe(false);
  });

  it('passes non-ISO joining dates through unchanged and falls back to dashes', async () => {
    const custom = await renderTexts(
      <DigitalIdCard
        name="Rahim"
        roleTitle="Service Provider"
        employeeId="EMP-004"
        joiningDate="Joining soon"
      />,
    );
    expect(custom).toContain('Joining: Joining soon');

    const empty = await renderTexts(
      <DigitalIdCard name="" roleTitle="Service Provider" employeeId="" />,
    );
    expect(empty).toContain('Service Provider');
    expect(empty).toContain('ID No. —');
  });
});
