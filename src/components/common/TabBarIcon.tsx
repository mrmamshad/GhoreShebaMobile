import React from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * Zero-dependency icons for the bottom tab bar. Rendered from primitive
 * <View> shapes (borderRadius + borders) so they stay crisp on every device
 * and never rely on the host OS emoji font — which is what made the earlier
 * 🛒 📦 👤 glyphs look inconsistent between phones.
 *
 * All icons are drawn inside a 24x24 box centered on the tab. Stroke width,
 * corner radius, and proportions were tuned to feel like a lightweight
 * outline set (à la Feather / Lucide) that pairs well with the brand's warm
 * cream + wine-brown palette.
 */

export type TabIconName =
  | 'home'
  | 'cart'
  | 'orders'
  | 'user'
  | 'hospital'
  | 'dashboard'
  | 'calendar'
  | 'clipboard';

interface TabBarIconProps {
  name: TabIconName;
  color: string;
  focused: boolean;
  size?: number;
}

const DEFAULT_SIZE = 24;
const STROKE = 2;

export const TabBarIcon: React.FC<TabBarIconProps> = ({
  name,
  color,
  focused,
  size = DEFAULT_SIZE,
}) => {
  const box = { width: size, height: size };
  // Focused icons get a subtle pill behind them, mirroring modern tab bars.
  return (
    <View style={styles.wrap}>
      {focused ? (
        <View
          style={[
            styles.focusPill,
            { backgroundColor: color, opacity: 0.12 },
          ]}
        />
      ) : null}
      <View style={[styles.icon, box]}>{renderGlyph(name, size, color)}</View>
    </View>
  );
};

function renderGlyph(name: TabIconName, size: number, color: string) {
  switch (name) {
    case 'home':
      return <HomeGlyph size={size} color={color} />;
    case 'cart':
      return <CartGlyph size={size} color={color} />;
    case 'orders':
      return <OrdersGlyph size={size} color={color} />;
    case 'user':
      return <UserGlyph size={size} color={color} />;
    case 'hospital':
      return <HospitalGlyph size={size} color={color} />;
    case 'dashboard':
      return <DashboardGlyph size={size} color={color} />;
    case 'calendar':
      return <CalendarGlyph size={size} color={color} />;
    case 'clipboard':
      return <ClipboardGlyph size={size} color={color} />;
    default:
      return null;
  }
}

interface GlyphProps {
  size: number;
  color: string;
}

/* ---------- Individual icon glyphs ---------- */

const HomeGlyph: React.FC<GlyphProps> = ({ size, color }) => {
  const roof = size * 0.55;
  const bodyH = size * 0.45;
  const bodyW = size * 0.7;
  return (
    <View style={{ width: size, height: size, alignItems: 'center' }}>
      {/* Triangle roof — built from a rotated square */}
      <View
        style={{
          width: roof,
          height: roof,
          borderTopWidth: STROKE,
          borderLeftWidth: STROKE,
          borderColor: color,
          transform: [{ rotate: '45deg' }],
          position: 'absolute',
          top: size * 0.08,
        }}
      />
      {/* Rectangular body */}
      <View
        style={{
          width: bodyW,
          height: bodyH,
          borderWidth: STROKE,
          borderTopWidth: 0,
          borderColor: color,
          borderBottomLeftRadius: 2,
          borderBottomRightRadius: 2,
          position: 'absolute',
          bottom: size * 0.1,
        }}
      />
      {/* Door */}
      <View
        style={{
          width: size * 0.16,
          height: size * 0.22,
          borderWidth: STROKE,
          borderBottomWidth: 0,
          borderColor: color,
          borderTopLeftRadius: 2,
          borderTopRightRadius: 2,
          position: 'absolute',
          bottom: size * 0.1,
        }}
      />
    </View>
  );
};

const CartGlyph: React.FC<GlyphProps> = ({ size, color }) => {
  const basketW = size * 0.7;
  const basketH = size * 0.42;
  return (
    <View style={{ width: size, height: size }}>
      {/* Handle */}
      <View
        style={{
          position: 'absolute',
          top: size * 0.15,
          left: size * 0.05,
          width: size * 0.28,
          height: STROKE,
          backgroundColor: color,
          transform: [{ rotate: '-25deg' }],
          borderRadius: STROKE,
        }}
      />
      {/* Basket body */}
      <View
        style={{
          position: 'absolute',
          top: size * 0.25,
          left: (size - basketW) / 2,
          width: basketW,
          height: basketH,
          borderWidth: STROKE,
          borderColor: color,
          borderTopLeftRadius: 3,
          borderTopRightRadius: 3,
          borderBottomLeftRadius: 6,
          borderBottomRightRadius: 6,
        }}
      />
      {/* Left wheel */}
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.04,
          left: size * 0.22,
          width: size * 0.14,
          height: size * 0.14,
          borderRadius: size * 0.07,
          borderWidth: STROKE,
          borderColor: color,
        }}
      />
      {/* Right wheel */}
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.04,
          right: size * 0.22,
          width: size * 0.14,
          height: size * 0.14,
          borderRadius: size * 0.07,
          borderWidth: STROKE,
          borderColor: color,
        }}
      />
    </View>
  );
};

const OrdersGlyph: React.FC<GlyphProps> = ({ size, color }) => {
  // Stylized package / clipboard: a rounded rectangle with a "tape" band.
  const boxW = size * 0.75;
  const boxH = size * 0.75;
  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          width: boxW,
          height: boxH,
          borderWidth: STROKE,
          borderColor: color,
          borderRadius: 4,
        }}
      >
        {/* Horizontal tape */}
        <View
          style={{
            position: 'absolute',
            top: boxH / 2 - STROKE / 2,
            left: -STROKE,
            right: -STROKE,
            height: STROKE,
            backgroundColor: color,
          }}
        />
        {/* Vertical tape */}
        <View
          style={{
            position: 'absolute',
            top: -STROKE,
            bottom: -STROKE,
            left: boxW / 2 - STROKE / 2,
            width: STROKE,
            backgroundColor: color,
          }}
        />
      </View>
    </View>
  );
};

const UserGlyph: React.FC<GlyphProps> = ({ size, color }) => {
  const headSize = size * 0.36;
  const bodyW = size * 0.7;
  const bodyH = size * 0.4;
  return (
    <View style={{ width: size, height: size, alignItems: 'center' }}>
      {/* Head */}
      <View
        style={{
          width: headSize,
          height: headSize,
          borderRadius: headSize / 2,
          borderWidth: STROKE,
          borderColor: color,
          marginTop: size * 0.06,
        }}
      />
      {/* Shoulders (semicircle via top-only radius) */}
      <View
        style={{
          width: bodyW,
          height: bodyH,
          borderWidth: STROKE,
          borderBottomWidth: 0,
          borderColor: color,
          borderTopLeftRadius: bodyW / 2,
          borderTopRightRadius: bodyW / 2,
          marginTop: size * 0.05,
        }}
      />
    </View>
  );
};

const HospitalGlyph: React.FC<GlyphProps> = ({ size, color }) => {
  const boxW = size * 0.8;
  const boxH = size * 0.7;
  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          width: boxW,
          height: boxH,
          borderWidth: STROKE,
          borderColor: color,
          borderRadius: 3,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* Plus sign */}
        <View
          style={{
            width: boxW * 0.5,
            height: STROKE,
            backgroundColor: color,
            position: 'absolute',
          }}
        />
        <View
          style={{
            width: STROKE,
            height: boxH * 0.55,
            backgroundColor: color,
            position: 'absolute',
          }}
        />
      </View>
    </View>
  );
};

const DashboardGlyph: React.FC<GlyphProps> = ({ size, color }) => {
  const cell = size * 0.38;
  const gap = size * 0.08;
  const containerSize = cell * 2 + gap;
  const Cell = () => (
    <View
      style={{
        width: cell,
        height: cell,
        borderWidth: STROKE,
        borderColor: color,
        borderRadius: 3,
      }}
    />
  );
  return (
    <View
      style={{
        width: containerSize,
        height: containerSize,
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignContent: 'space-between',
      }}
    >
      <Cell />
      <Cell />
      <Cell />
      <Cell />
    </View>
  );
};

const CalendarGlyph: React.FC<GlyphProps> = ({ size, color }) => {
  const boxW = size * 0.8;
  const boxH = size * 0.7;
  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {/* Two hanging rings */}
      <View
        style={{
          position: 'absolute',
          top: size * 0.06,
          left: size * 0.28,
          width: STROKE,
          height: size * 0.14,
          backgroundColor: color,
          borderRadius: STROKE,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.06,
          right: size * 0.28,
          width: STROKE,
          height: size * 0.14,
          backgroundColor: color,
          borderRadius: STROKE,
        }}
      />
      {/* Body */}
      <View
        style={{
          width: boxW,
          height: boxH,
          borderWidth: STROKE,
          borderColor: color,
          borderRadius: 3,
          marginTop: size * 0.12,
        }}
      >
        {/* Top divider under the header */}
        <View
          style={{
            position: 'absolute',
            top: boxH * 0.28,
            left: -STROKE,
            right: -STROKE,
            height: STROKE,
            backgroundColor: color,
          }}
        />
      </View>
    </View>
  );
};

const ClipboardGlyph: React.FC<GlyphProps> = ({ size, color }) => {
  const boxW = size * 0.7;
  const boxH = size * 0.78;
  const clipW = size * 0.34;
  const clipH = size * 0.14;
  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
      }}
    >
      {/* Clip at the top */}
      <View
        style={{
          width: clipW,
          height: clipH,
          borderWidth: STROKE,
          borderColor: color,
          borderRadius: 2,
          position: 'absolute',
          top: size * 0.06,
          zIndex: 2,
          backgroundColor: 'transparent',
        }}
      />
      {/* Board */}
      <View
        style={{
          width: boxW,
          height: boxH,
          borderWidth: STROKE,
          borderColor: color,
          borderRadius: 3,
          marginTop: size * 0.12,
          paddingHorizontal: size * 0.12,
          paddingTop: size * 0.28,
          justifyContent: 'flex-start',
        }}
      >
        {/* Lines representing text */}
        <View
          style={{
            height: STROKE,
            backgroundColor: color,
            borderRadius: STROKE,
            marginBottom: size * 0.08,
            opacity: 0.85,
          }}
        />
        <View
          style={{
            height: STROKE,
            width: '70%',
            backgroundColor: color,
            borderRadius: STROKE,
            opacity: 0.85,
          }}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    width: 44,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusPill: {
    position: 'absolute',
    width: 44,
    height: 28,
    borderRadius: 14,
  },
  icon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
