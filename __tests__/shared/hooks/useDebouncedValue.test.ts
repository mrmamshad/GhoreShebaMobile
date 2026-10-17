import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';

import { useDebouncedValue } from '@shared/hooks';

interface ProbeProps {
  value: string;
  delay: number;
  onRender: (current: string) => void;
}

const Probe: React.FC<ProbeProps> = ({ value, delay, onRender }) => {
  const debounced = useDebouncedValue(value, delay);
  onRender(debounced);
  return null;
};

function mountProbe(initialValue: string, delay: number) {
  let current = initialValue;
  const onRender = (value: string) => {
    current = value;
  };

  let renderer!: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(
      React.createElement(Probe, {
        value: initialValue,
        delay,
        onRender,
      }),
    );
  });

  return {
    read: () => current,
    update(next: string) {
      act(() => {
        renderer.update(
          React.createElement(Probe, {
            value: next,
            delay,
            onRender,
          }),
        );
      });
    },
    unmount() {
      act(() => {
        renderer.unmount();
      });
    },
  };
}

describe('useDebouncedValue', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('returns the initial value immediately', () => {
    const probe = mountProbe('hello', 200);
    expect(probe.read()).toBe('hello');
    probe.unmount();
  });

  it('debounces value updates by the given delay', () => {
    const probe = mountProbe('a', 300);
    probe.update('b');
    expect(probe.read()).toBe('a');

    act(() => {
      jest.advanceTimersByTime(299);
    });
    expect(probe.read()).toBe('a');

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(probe.read()).toBe('b');
    probe.unmount();
  });

  it('cancels a pending update when the value changes again', () => {
    const probe = mountProbe('a', 200);
    probe.update('b');
    act(() => {
      jest.advanceTimersByTime(100);
    });

    probe.update('c');
    act(() => {
      jest.advanceTimersByTime(199);
    });
    expect(probe.read()).toBe('a');

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(probe.read()).toBe('c');
    probe.unmount();
  });
});
