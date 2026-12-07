import React from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useApp } from '../state/AppStore';

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  radius?: number;
  variant?: 'card' | 'bar' | 'sheet';
  intensity?: number;
}

/**
 * 透光磨砂容器：
 * - 'flow' / 'static'：叠加 BlurView（Android 12+ 原生模糊，老版本平滑降级）+ 半透明色层 + 斜向镜面高光 + 顶部 1px 透光折射边；
 * - 'flat'：退回干净的纸感/极简纯色卡片。
 */
export function GlassCard({
  children,
  style,
  contentStyle,
  radius = 22,
  variant = 'card',
  intensity,
}: GlassCardProps) {
  const { palette, dark, surface, blurTargetRef, blurTargetReady } = useApp();
  const useGlass = surface !== 'flat';
  const isBar = variant === 'bar';
  const isSheet = variant === 'sheet';

  const borderRadiusStyle: ViewStyle = isBar
    ? { borderRadius: 0 }
    : isSheet
      ? { borderTopLeftRadius: radius, borderTopRightRadius: radius }
      : { borderRadius: radius };

  const blurIntensity = intensity ?? (isBar ? (dark ? 42 : 52) : isSheet ? (dark ? 44 : 50) : dark ? 32 : 42);
  const bgFill = useGlass
    ? isBar
      ? palette.tabBg
      : palette.glassBg
    : palette.card;

  const rimColor = useGlass ? palette.glassBorder : palette.cardBorder;

  return (
    <View
      style={[
        st.outer,
        borderRadiusStyle,
        isBar
          ? { borderTopWidth: 1, borderTopColor: rimColor }
          : isSheet
            ? { borderTopWidth: 1, borderLeftWidth: 1, borderRightWidth: 1, borderColor: rimColor }
            : { borderWidth: 1, borderColor: rimColor },
        !isBar && Platform.select({
          ios: {
            shadowColor: palette.shadow,
            shadowOpacity: 1,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 6 },
          },
          android: {
            elevation: useGlass ? 0 : 2,
          },
        }),
        style,
      ]}
    >
      {useGlass && (Platform.OS !== 'android' || blurTargetReady) && (
        <BlurView
          intensity={blurIntensity}
          tint={dark ? 'dark' : 'light'}
          blurMethod="dimezisBlurViewSdk31Plus"
          blurReductionFactor={4}
          blurTarget={Platform.OS === 'android' ? blurTargetRef : undefined}
          style={StyleSheet.absoluteFill}
        />
      )}

      {/* 半透明主题色涂层 */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: bgFill }]} pointerEvents="none" />

      {/* 斜向透光镜面渐变 + 顶部 1px 高光线 */}
      {useGlass && (
        <>
          <LinearGradient
            colors={[palette.glassSpecFrom, palette.glassSpecTo]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <View
            style={[
              st.topGlossLine,
              { backgroundColor: dark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.58)' },
            ]}
            pointerEvents="none"
          />
        </>
      )}

      <View style={contentStyle}>{children}</View>
    </View>
  );
}

const st = StyleSheet.create({
  outer: {
    overflow: 'hidden',
  },
  topGlossLine: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
    height: StyleSheet.hairlineWidth,
  },
});
