import React from 'react';
import { View, Text, TouchableOpacity, TextInput, ActivityIndicator, StyleSheet, Platform, Animated } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius, shadows, layout } from '../theme/designSystem';
import { useScalePress, useFadeInUp, useBounce, usePulse } from '../hooks/useAnimations';

// ==================== MODERN CARD (NEUMORPHIC) ====================
// Neumorphic cards use nested double shadows (light top-left, dark bottom-right)
// over a base container to achieve the tactile embossed look.
export const ModernCard = ({ children, style, variant = 'elevated', onPress, light = false, animDelay = 0 }) => {
  const fadeAnim = useFadeInUp(450, animDelay);

  const outerStyle = light ? styles.neuOuterLight : styles.neuOuter;
  const highlightStyle = light ? styles.neuHighlightLight : styles.neuHighlight;
  const cardStyle = [
    light ? styles.cardBaseLight : styles.cardBase,
    style,
  ];

  const animatedWrapper = (
    <Animated.View style={{ opacity: fadeAnim.opacity, transform: [{ translateY: fadeAnim.translateY }] }}>
      <View style={outerStyle}>
        <View style={highlightStyle}>
          <View style={cardStyle}>
            {children}
          </View>
        </View>
      </View>
    </Animated.View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.9}>
        {animatedWrapper}
      </TouchableOpacity>
    );
  }

  return animatedWrapper;
};

// ==================== MODERN BUTTON (NEUMORPHIC) ====================
// Implements the exquisite neumorphic button style shown in the reference design,
// complete with inset/debossed left icon frames and soft right chevron indicators.
export const ModernButton = ({
  title,
  onPress,
  variant = 'primary',
  size = 'medium',
  disabled = false,
  loading = false,
  icon,
  iconPosition = 'left',
  style,
  subtitle, // Support subtitle for neumorphic options
}) => {
  const { scale, pressIn, pressOut } = useScalePress(0.96, 6);

  const buttonStyles = [
    styles.buttonBase,
    variant === 'primary' && styles.buttonPrimary,
    variant === 'success' && styles.buttonSuccess,
    variant === 'error' && styles.buttonError,
    variant === 'warning' && styles.buttonWarning,
    variant === 'outline' && styles.buttonOutline,
    size === 'small' && styles.buttonSmall,
    size === 'large' && styles.buttonLarge,
    size === 'compact' && styles.buttonCompact,
    disabled && styles.buttonDisabled,
    style,
  ];

  const textStyles = [
    styles.buttonText,
    variant === 'outline' && styles.buttonTextOutline,
    size === 'small' && styles.buttonTextSmall,
  ];

  const content = (
    <View style={buttonStyles}>
      {loading ? (
        <ActivityIndicator color={colors.WHITE} />
      ) : (
        <>
          {icon && iconPosition === 'left' && (
            <Ionicons name={icon} size={20} color={variant === 'outline' ? colors.WHITE : colors.WHITE} />
          )}
          
          <View style={styles.buttonTextCol}>
            <Text 
              style={textStyles} 
              numberOfLines={1} 
              adjustsFontSizeToFit={true} 
              minimumFontScale={0.85}
            >
              {title}
            </Text>
            {subtitle && <Text style={styles.buttonSubtitle} numberOfLines={1}>{subtitle}</Text>}
          </View>

          {icon && iconPosition === 'right' && (
            <Ionicons name={icon} size={20} color={variant === 'outline' ? colors.WHITE : colors.WHITE} />
          )}
        </>
      )}
    </View>
  );

  if (disabled || loading) {
    return <View style={[styles.neuOuterLight, { marginBottom: 0 }]}>{content}</View>;
  }

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8} onPressIn={pressIn} onPressOut={pressOut}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <View style={[styles.neuOuterLight, { marginBottom: 0, shadowOpacity: 0.08, shadowRadius: 8, elevation: 3 }]}>
          {content}
        </View>
      </Animated.View>
    </TouchableOpacity>
  );
};

// ==================== MODERN INPUT (NEUMORPHIC) ====================
export const ModernInput = ({
  label,
  placeholder,
  value,
  onChangeText,
  secureTextEntry = false,
  keyboardType = 'default',
  autoCapitalize = 'none',
  error,
  icon,
  style,
  multiline = false,
  maxLength,
}) => {
  const fadeAnim = useFadeInUp(300, 0);

  return (
    <Animated.View style={{ opacity: fadeAnim.opacity, transform: [{ translateY: fadeAnim.translateY }], ...style }}>
      <View style={styles.inputContainer}>
        {label && <Text style={styles.inputLabel}>{label}</Text>}
        {/* Input wrapper with a beautiful debossed inset look */}
        <View style={[styles.inputWrapper, error && styles.inputWrapperError]}>
          {icon && (
            <Ionicons name={icon} size={18} color={colors.TEXT_MUTED} style={{ marginRight: spacing.sm }} />
          )}
          <TextInput
            style={[styles.input, multiline && styles.inputMultiline]}
            placeholder={placeholder}
            placeholderTextColor={colors.TEXT_LIGHT}
            value={value}
            onChangeText={onChangeText}
            secureTextEntry={secureTextEntry}
            keyboardType={keyboardType}
            autoCapitalize={autoCapitalize}
            multiline={multiline}
            maxLength={maxLength}
          />
          {error && (
            <MaterialCommunityIcons name="alert-circle-outline" size={18} color={colors.ERROR} />
          )}
        </View>
        {error && <Text style={styles.inputError}>{error}</Text>}
      </View>
    </Animated.View>
  );
};

// ==================== MODERN BADGE ====================
export const ModernBadge = ({ label, variant = 'default', size = 'medium' }) => {
  const bounceAnim = useBounce(400);

  const badgeStyles = [
    styles.badgeBase,
    variant === 'success' && styles.badgeSuccess,
    variant === 'error' && styles.badgeError,
    variant === 'warning' && styles.badgeWarning,
    variant === 'info' && styles.badgeInfo,
    size === 'small' && styles.badgeSmall,
    size === 'large' && styles.badgeLarge,
  ];

  const textStyles = [
    styles.badgeText,
    variant === 'success' && styles.badgeTextSuccess,
    variant === 'error' && styles.badgeTextError,
    variant === 'warning' && styles.badgeTextWarning,
    variant === 'info' && styles.badgeTextInfo,
    size === 'small' && styles.badgeTextSmall,
    size === 'large' && styles.badgeTextLarge,
  ];

  return (
    <Animated.View style={{ transform: [{ scale: bounceAnim }] }}>
      <View style={badgeStyles}>
        <Text style={textStyles}>{label}</Text>
      </View>
    </Animated.View>
  );
};

// ==================== STATUS PILL ====================
export const StatusPill = ({ label, color = colors.BLUE, dotColor }) => {
  const pulseAnim = usePulse(2000, 1.05);

  return (
    <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
      <View style={[styles.statusPill, { borderColor: 'rgba(255,255,255,0.2)' }]}>
        <View style={[styles.statusDot, { backgroundColor: dotColor || color }]} />
        <Text style={[styles.statusText, { color: colors.WHITE }]}>{label}</Text>
      </View>
    </Animated.View>
  );
};

// ==================== SECTION HEADER ====================
export const SectionHeader = ({ title, subtitle, action }) => {
  const fadeAnim = useFadeInUp(350, 0);

  return (
    <Animated.View style={{ opacity: fadeAnim.opacity, transform: [{ translateY: fadeAnim.translateY }] }}>
      <View style={styles.sectionHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>{title}</Text>
          {subtitle && <Text style={styles.headerSubtitle}>{subtitle}</Text>}
        </View>
        {action}
      </View>
    </Animated.View>
  );
};

// ==================== AVATAR ====================
export const Avatar = ({ name, size = 'medium', backgroundColor }) => {
  const { scale, pressIn, pressOut } = useScalePress(0.9, 5);
  const avatarSize = size === 'small' ? 36 : size === 'medium' ? 48 : size === 'large' ? 72 : 36;
  const fontSize = size === 'small' ? 14 : size === 'medium' ? 18 : size === 'large' ? 26 : 14;

  return (
    <TouchableOpacity onPressIn={pressIn} onPressOut={pressOut} disabled={!name}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <View style={styles.neuOuter}>
          <View style={styles.neuHighlight}>
            <View
              style={[
                styles.avatar,
                {
                  width: avatarSize,
                  height: avatarSize,
                  borderRadius: avatarSize / 2,
                  backgroundColor: backgroundColor || colors.BLUE_LIGHT,
                },
              ]}
            >
              <Text style={[styles.avatarText, { fontSize }]}>
                {name ? name.charAt(0).toUpperCase() : '?'}
              </Text>
            </View>
          </View>
        </View>
      </Animated.View>
    </TouchableOpacity>
  );
};

// ==================== STAT CARD ====================
export const StatCard = ({ label, value, icon, color = colors.BLUE, trend }) => {
  const fadeAnim = useFadeInUp(400, 0);

  return (
    <Animated.View style={{ opacity: fadeAnim.opacity, transform: [{ translateY: fadeAnim.translateY }] }}>
      <ModernCard style={styles.statCard}>
        <View style={styles.statCardContent}>
          <View style={[styles.statIcon, { backgroundColor: color }]}>
            <Ionicons name={icon} size={22} color={colors.WHITE} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.statValue}>{value}</Text>
            <Text style={styles.statLabel}>{label}</Text>
          </View>
          {trend && (
            <View style={[styles.trendBadge, trend > 0 ? styles.trendUp : styles.trendDown]}>
              <Ionicons name={trend > 0 ? 'trending-up' : 'trending-down'} size={12} color={trend > 0 ? colors.SUCCESS : colors.ERROR} />
              <Text style={[styles.trendText, { color: trend > 0 ? colors.SUCCESS : colors.ERROR }]}>
                {Math.abs(trend)}%
              </Text>
            </View>
          )}
        </View>
      </ModernCard>
    </Animated.View>
  );
};

// ==================== EMPTY STATE ====================
export const EmptyState = ({ icon, title, description }) => {
  const fadeAnim = useFadeInUp(500, 0);

  return (
    <Animated.View style={{ opacity: fadeAnim.opacity, transform: [{ translateY: fadeAnim.translateY }], alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xxxl, paddingHorizontal: spacing.xl }}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={48} color="rgba(255,255,255,0.6)" />
      </View>
      <Text style={styles.headerTitle}>{title}</Text>
      {description && <Text style={[typography.bodySmall, { textAlign: 'center', marginTop: spacing.sm, color: 'rgba(255,255,255,0.7)' }]}>{description}</Text>}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  // NEUMORPHIC CONTAINERS (Nested Double Shadows)
  neuOuter: {
    shadowColor: colors.NEU_SHADOW,
    shadowOffset: { width: 5, height: 5 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
    elevation: 5,
    borderRadius: borderRadius.xl,
    backgroundColor: colors.BLUE,
    marginBottom: spacing.md,
  },
  neuHighlight: {
    shadowColor: colors.NEU_HIGHLIGHT,
    shadowOffset: { width: -5, height: -5 },
    shadowOpacity: 0.8,
    shadowRadius: 8,
    elevation: 4,
    borderRadius: borderRadius.xl,
  },

  // CARD BASE
  cardBase: {
    backgroundColor: colors.BLUE,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  neuOuterLight: {
    shadowColor: 'rgba(0, 0, 0, 0.08)',
    shadowOffset: { width: 5, height: 5 },
    shadowOpacity: 0.8,
    shadowRadius: 8,
    elevation: 4,
    borderRadius: borderRadius.xl,
    backgroundColor: colors.WHITE,
    marginBottom: spacing.md,
  },
  neuHighlightLight: {
    shadowColor: 'rgba(255, 255, 255, 1)',
    shadowOffset: { width: -5, height: -5 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 3,
    borderRadius: borderRadius.xl,
  },
  cardBaseLight: {
    backgroundColor: colors.WHITE,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.04)',
  },

  // BUTTON BASE
  buttonBase: {
    backgroundColor: colors.BLUE,
    borderRadius: 16,
    height: 52,
    paddingHorizontal: 20,
    minWidth: 160,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  buttonTextCol: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonText: {
    color: colors.WHITE,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
    textAlign: 'center',
  },
  buttonSubtitle: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
    textAlign: 'center',
  },

  buttonPrimary: {},
  buttonSuccess: {
    backgroundColor: colors.SUCCESS,
  },
  buttonError: {
    backgroundColor: colors.ERROR,
  },
  buttonWarning: {
    backgroundColor: colors.WARNING,
  },
  buttonOutline: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: colors.WHITE,
  },
  buttonSmall: {
    minHeight: 44,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.xs,
  },
  buttonCompact: {
    minHeight: 40,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  buttonLarge: {
    minHeight: 64,
    borderRadius: borderRadius.xxl,
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  buttonTextOutline: {
    color: colors.WHITE,
  },
  buttonTextSmall: {
    fontSize: 13,
  },

  // INPUT
  inputContainer: {
    marginBottom: spacing.md,
  },
  inputLabel: {
    fontSize: 12,
    color: colors.TEXT_MUTED,
    fontWeight: '700',
    marginBottom: spacing.sm,
    alignSelf: 'flex-start',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.GRAY_BG,
    borderWidth: 1.5,
    borderColor: colors.BLUE_MUTED,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    height: 46,
  },
  inputWrapperError: {
    borderColor: colors.ERROR,
  },
  input: {
    flex: 1,
    color: colors.TEXT_DARK,
    fontSize: 14,
    height: 44,
  },
  inputMultiline: {
    height: 72,
    textAlignVertical: 'center',
    paddingTop: spacing.sm,
  },
  inputError: {
    color: colors.ERROR,
    fontSize: 11,
    fontWeight: '600',
    marginTop: spacing.xs,
  },

  // BADGE
  badgeBase: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    alignSelf: 'flex-start',
  },
  badgeSuccess: {
    backgroundColor: colors.SUCCESS_LIGHT,
    borderWidth: 1,
    borderColor: colors.SUCCESS_BORDER,
  },
  badgeError: {
    backgroundColor: colors.ERROR_LIGHT,
    borderWidth: 1,
    borderColor: colors.ERROR_BORDER,
  },
  badgeWarning: {
    backgroundColor: colors.WARNING_LIGHT,
    borderWidth: 1,
    borderColor: colors.WARNING_BORDER,
  },
  badgeInfo: {
    backgroundColor: colors.BLUE_LIGHT,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  badgeSmall: {
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
  },
  badgeLarge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.TEXT_DARK,
  },
  badgeTextSuccess: {
    color: colors.SUCCESS,
  },
  badgeTextError: {
    color: colors.ERROR,
  },
  badgeTextWarning: {
    color: colors.WARNING,
  },
  badgeTextInfo: {
    color: colors.WHITE,
  },
  badgeTextSmall: {
    fontSize: 10,
  },
  badgeTextLarge: {
    fontSize: 13,
  },

  // STATUS PILL
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.BLUE,
    borderWidth: 1,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.full,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: spacing.sm,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },

  // SECTION HEADER
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.WHITE,
  },
  headerSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.7)',
    fontWeight: '500',
  },

  // AVATAR
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  avatarText: {
    color: colors.WHITE,
    fontWeight: '800',
  },

  // STAT CARD
  statCard: {
    padding: spacing.md,
    borderRadius: borderRadius.lg,
  },
  statCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statIcon: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.TEXT_DARK,
  },
  statLabel: {
    fontSize: 12,
    color: colors.TEXT_MUTED,
    fontWeight: '600',
    marginTop: 2,
  },
  trendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  trendUp: {
    backgroundColor: colors.SUCCESS_LIGHT,
  },
  trendDown: {
    backgroundColor: colors.ERROR_LIGHT,
  },
  trendText: {
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 2,
  },

  // EMPTY STATE
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxxl,
    paddingHorizontal: spacing.xl,
  },
  emptyIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.BLUE_LIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
});

export { colors, typography, spacing, borderRadius, shadows, layout };