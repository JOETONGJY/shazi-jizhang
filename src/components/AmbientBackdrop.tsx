import React, { useEffect, useState } from 'react';
import { Animated, Dimensions, Easing, StyleSheet, View } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { useApp } from '../state/AppStore';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

function GlowOrb({ id, size, color, opacity }: { id: string; size: number; color: string; opacity: number }) {
  const half = size / 2;
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor={color} stopOpacity={opacity} />
          <Stop offset="52%" stopColor={color} stopOpacity={opacity * 0.42} />
          <Stop offset="100%" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={half} cy={half} r={half} fill={`url(#${id})`} />
    </Svg>
  );
}

/**
 * 底层流动光场 + BlurTargetView：
 * - 放在主内容层下方，作为 Android SDK 31+ BlurView 的采样目标；
 * - 'flow' 模式下三枚主题色光斑在原生 UI 线程缓缓呼吸漂移；
 * - 'static' 模式下静止保留柔光层次；
 * - 'flat' 模式下退回纯色基底，零额外开销。
 */
export function AmbientBackdrop() {
  const { palette, dark, surface, blurTargetRef, markBlurTargetReady } = useApp();

  const [orbs] = useState(() => {
    const orb1 = new Animated.Value(0);
    const orb2 = new Animated.Value(0);
    const orb3 = new Animated.Value(0);
    return {
      orb1,
      orb2,
      orb3,
      transform1: [
        { translateX: orb1.interpolate({ inputRange: [0, 1], outputRange: [0, 34] }) },
        { translateY: orb1.interpolate({ inputRange: [0, 1], outputRange: [0, 26] }) },
        { scale: orb1.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }) },
      ],
      transform2: [
        { translateX: orb2.interpolate({ inputRange: [0, 1], outputRange: [0, -32] }) },
        { translateY: orb2.interpolate({ inputRange: [0, 1], outputRange: [0, -24] }) },
        { scale: orb2.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
      ],
      transform3: [
        { translateX: orb3.interpolate({ inputRange: [0, 1], outputRange: [0, 24] }) },
        { translateY: orb3.interpolate({ inputRange: [0, 1], outputRange: [0, -28] }) },
        { scale: orb3.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) },
      ],
    };
  });

  useEffect(() => {
    markBlurTargetReady();
  }, [markBlurTargetReady]);

  useEffect(() => {
    const { orb1, orb2, orb3 } = orbs;
    if (surface !== 'flow') {
      orb1.stopAnimation();
      orb2.stopAnimation();
      orb3.stopAnimation();
      orb1.setValue(0);
      orb2.setValue(0);
      orb3.setValue(0);
      return;
    }

    const makeLoop = (val: Animated.Value, duration: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(val, {
            toValue: 1,
            duration,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0,
            duration,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      );

    const l1 = makeLoop(orb1, 7000);
    const l2 = makeLoop(orb2, 9200);
    const l3 = makeLoop(orb3, 6200);
    l1.start();
    l2.start();
    l3.start();
    return () => {
      l1.stop();
      l2.stop();
      l3.stop();
    };
  }, [surface, orbs]);

  const [c1, c2, c3] = palette.orbColors;
  const op1 = dark ? 0.42 : palette.isEditorial ? 0.28 : 0.22;
  const op2 = dark ? 0.36 : palette.isEditorial ? 0.22 : 0.16;
  const op3 = dark ? 0.24 : palette.isEditorial ? 0.30 : 0.14;

  const size1 = Math.round(SCREEN_W * 0.92);
  const size2 = Math.round(SCREEN_W * 0.96);
  const size3 = Math.round(SCREEN_W * 0.84);

  return (
    <BlurTargetView
      ref={blurTargetRef}
      style={[StyleSheet.absoluteFill, { backgroundColor: palette.bg, overflow: 'hidden' }]}
      pointerEvents="none"
    >
      {surface !== 'flat' && (
        <>
          <Animated.View
            style={[
              st.orb,
              {
                top: -size1 * 0.34,
                left: -size1 * 0.26,
                transform: orbs.transform1,
              },
            ]}
          >
            <GlowOrb id="ambientOrb1" size={size1} color={c1} opacity={op1} />
          </Animated.View>

          <Animated.View
            style={[
              st.orb,
              {
                top: SCREEN_H * 0.24,
                right: -size2 * 0.36,
                transform: orbs.transform2,
              },
            ]}
          >
            <GlowOrb id="ambientOrb2" size={size2} color={c2} opacity={op2} />
          </Animated.View>

          <Animated.View
            style={[
              st.orb,
              {
                bottom: -size3 * 0.28,
                left: SCREEN_W * 0.04,
                transform: orbs.transform3,
              },
            ]}
          >
            <GlowOrb id="ambientOrb3" size={size3} color={c3} opacity={op3} />
          </Animated.View>
        </>
      )}
      <View style={StyleSheet.absoluteFill} />
    </BlurTargetView>
  );
}

const st = StyleSheet.create({
  orb: {
    position: 'absolute',
  },
});
