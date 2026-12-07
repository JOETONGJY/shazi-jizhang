import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../state/AppStore';

type IonName = React.ComponentProps<typeof Ionicons>['name'];

/**
 * 将数据库存储的内置 Emoji 映射为统一的 Ionicons 精细线性矢量图标；
 * 若用户自定义了列表之外的 Emoji，则平滑兜底直接渲染原字符，100% 兼容旧数据。
 */
const EMOJI_TO_ICON: Record<string, IonName> = {
  '🍚': 'restaurant-outline',
  '🚕': 'car-outline',
  '🛍️': 'bag-handle-outline',
  '💊': 'medkit-outline',
  '🎮': 'game-controller-outline',
  '🧩': 'grid-outline',
  '🏠': 'home-outline',
  '📱': 'phone-portrait-outline',
  '🎁': 'gift-outline',
  '🛡️': 'shield-checkmark-outline',
  '📚': 'book-outline',
  '🐾': 'paw-outline',
  '✈️': 'airplane-outline',
  '💰': 'wallet-outline',
  '💼': 'briefcase-outline',
  '📈': 'trending-up-outline',
  '🧧': 'cash-outline',
  '💵': 'cash-outline',
  '💚': 'chatbubble-ellipses-outline',
  '💙': 'card-outline',
  '💳': 'card-outline',
  '🏦': 'business-outline',
  '🪙': 'logo-bitcoin',
  '🎫': 'ticket-outline',
  '📷': 'camera-outline',
  '🏋️': 'barbell-outline',
  '🎧': 'headset-outline',
  '🧴': 'sparkles-outline',
  '🎬': 'film-outline',
  '🏷️': 'pricetag-outline',
  '📦': 'cube-outline',
};

export function CategoryGlyph({
  icon,
  size = 16,
  color,
}: {
  icon: string;
  size?: number;
  color?: string;
}) {
  const { palette } = useApp();
  const mapped = EMOJI_TO_ICON[icon];
  if (mapped) {
    return <Ionicons name={mapped} size={size} color={color ?? palette.primary} />;
  }
  return <Text style={{ fontSize: size }}>{icon}</Text>;
}

export function CategoryBadge({
  icon,
  size = 34,
  iconSize = 16,
  tone = 'default',
}: {
  icon: string;
  size?: number;
  iconSize?: number;
  tone?: 'default' | 'income' | 'primary';
}) {
  const { palette } = useApp();
  const bg = tone === 'income'
    ? (palette.fitness ? 'rgba(94,201,167,0.16)' : 'rgba(42,110,92,0.11)')
    : tone === 'primary'
      ? palette.primarySoft
      : palette.bubble;
  const fg = tone === 'income' ? palette.income : palette.primary;

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.36),
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <CategoryGlyph icon={icon} size={iconSize} color={fg} />
    </View>
  );
}
