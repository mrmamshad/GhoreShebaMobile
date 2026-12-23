import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@shared/theme';

/**
 * Horizontal numbered progress stepper used by the multi-step provider
 * registration flow. Rendered above every step so the user always knows
 * where they are and how far they have to go.
 *
 * Visual states per step:
 *   - completed:   filled brand-color circle with a check glyph
 *   - current:     filled brand-color circle with the step number
 *   - upcoming:    outlined grey circle with the step number
 *
 * Connector lines between circles are tinted using the same rule — a
 * connector between two completed circles is brand-colored, everything
 * else is neutral. This mirrors the multi-step "New Device Sale" pattern
 * commonly seen in Bangladeshi POS apps (see reference).
 *
 * The "Now editing: {step}" pill under the row gives screen-reader users
 * (and quick scanners) an unmissable label for the active step.
 */

export interface RegistrationStepperStep {
  /** Machine-readable id — used for keys, not shown. */
  key: string;
  /** Human-readable label, already translated by the caller. */
  label: string;
}

interface Props {
  steps: RegistrationStepperStep[];
  /** Zero-based index of the currently-visible step. */
  currentIndex: number;
}

export const RegistrationStepper: React.FC<Props> = ({
  steps,
  currentIndex,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();

  const activeStep = steps[currentIndex];

  return (
    <View style={styles.container} accessibilityRole="progressbar">
      <View style={styles.row}>
        {steps.map((step, index) => {
          const isCompleted = index < currentIndex;
          const isCurrent = index === currentIndex;
          const isUpcoming = index > currentIndex;

          const circleBackground = isUpcoming
            ? 'transparent'
            : theme.colors.primary;
          const circleBorder = isUpcoming
            ? theme.colors.border
            : theme.colors.primary;
          const numberColor = isUpcoming
            ? theme.colors.textMuted
            : theme.colors.textOnBrand;
          const labelColor = isCurrent
            ? theme.colors.text
            : theme.colors.textMuted;
          const labelWeight = isCurrent ? '700' : '500';

          return (
            <React.Fragment key={step.key}>
              <View style={styles.stepColumn}>
                <View
                  style={[
                    styles.circle,
                    {
                      backgroundColor: circleBackground,
                      borderColor: circleBorder,
                    },
                  ]}
                  accessibilityLabel={`${step.label} — ${
                    isCompleted
                      ? 'completed'
                      : isCurrent
                      ? 'current'
                      : 'upcoming'
                  }`}
                >
                  <Text
                    style={[
                      styles.circleText,
                      {
                        color: numberColor,
                        fontWeight: isCurrent ? '700' : '600',
                      },
                    ]}
                  >
                    {isCompleted ? '✓' : String(index + 1)}
                  </Text>
                </View>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.stepLabel,
                    { color: labelColor, fontWeight: labelWeight },
                  ]}
                >
                  {step.label}
                </Text>
              </View>

              {index < steps.length - 1 ? (
                <View
                  style={[
                    styles.connector,
                    {
                      backgroundColor:
                        index < currentIndex
                          ? theme.colors.primary
                          : theme.colors.border,
                    },
                  ]}
                />
              ) : null}
            </React.Fragment>
          );
        })}
      </View>

      {activeStep ? (
        <View
          style={[
            styles.editingPill,
            {
              backgroundColor: `${theme.colors.primary}12`,
              borderRadius: theme.radius.pill,
              borderColor: `${theme.colors.primary}33`,
            },
          ]}
        >
          <Text
            style={[styles.editingText, { color: theme.colors.primary }]}
            numberOfLines={1}
          >
            {t('register.nowEditing', { step: activeStep.label })}
          </Text>
        </View>
      ) : null}
    </View>
  );
};

const CIRCLE_SIZE = 32;

const styles = StyleSheet.create({
  container: {
    paddingVertical: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  stepColumn: {
    alignItems: 'center',
    // Five steps have to fit a 360dp wide phone.
    width: 62,
  },
  circle: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleText: {
    fontSize: 13,
  },
  stepLabel: {
    fontSize: 10,
    marginTop: 6,
    textAlign: 'center',
  },
  connector: {
    flex: 1,
    height: 2,
    marginTop: CIRCLE_SIZE / 2 - 1,
    marginHorizontal: 0,
    borderRadius: 1,
  },
  editingPill: {
    alignSelf: 'flex-start',
    marginTop: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
  },
  editingText: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
});
