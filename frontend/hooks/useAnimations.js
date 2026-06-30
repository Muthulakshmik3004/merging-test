import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';

// ==================== ANIMATION HOOKS ====================

// Fade + Slide from bottom
export const useFadeInUp = (duration = 400, delay = 0) => {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [duration, delay]);

  return {
    opacity: anim,
    translateY: anim.interpolate({
      inputRange: [0, 1],
      outputRange: [20, 0],
    }),
  };
};

// Fade in from right
export const useFadeInRight = (duration = 400, delay = 0) => {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [duration, delay]);

  return {
    opacity: anim,
    translateX: anim.interpolate({
      inputRange: [0, 1],
      outputRange: [30, 0],
    }),
  };
};

// Fade in from left
export const useFadeInLeft = (duration = 400, delay = 0) => {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [duration, delay]);

  return {
    opacity: anim,
    translateX: anim.interpolate({
      inputRange: [0, 1],
      outputRange: [-30, 0],
    }),
  };
};

// Stagger children with custom delay multiplier
export const useStagger = (count, duration = 300, delayStep = 80, startDelay = 0) => {
  return Array.from({ length: count }, (_, i) =>
    useFadeInUp(duration, startDelay + i * delayStep)
  );
};

// Scale press animation with spring physics
export const useScalePress = (scaleTo = 0.96, friction = 5) => {
  const scale = useRef(new Animated.Value(1)).current;

  const pressIn = () => {
    Animated.spring(scale, {
      toValue: scaleTo,
      friction,
      useNativeDriver: true,
    }).start();
  };

  const pressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      friction,
      useNativeDriver: true,
    }).start();
  };

  return { scale, pressIn, pressOut };
};

// Pulse animation for biometric button
export const usePulse = (duration = 1500, maxScale = 1.08) => {
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: maxScale,
          duration,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, duration, maxScale]);

  return pulse;
};

// Success checkmark animation
export const useSuccessAnim = () => {
  const scale = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  const show = () => {
    scale.setValue(0);
    opacity.setValue(0);
    Animated.sequence([
      Animated.delay(100),
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]),
    ]).start();
  };

  return { scale, opacity, show };
};

// Modal slide up
export const useSlideUp = (visible, height = 300) => {
  const translateY = useRef(new Animated.Value(visible ? 0 : height)).current;

  useEffect(() => {
    Animated.timing(translateY, {
      toValue: visible ? 0 : height,
      duration: 300,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [visible]);

  return translateY;
};

// Drawer slide from right
export const useSlideFromRight = (visible, width = 300) => {
  const translateX = useRef(new Animated.Value(visible ? 0 : width)).current;

  useEffect(() => {
    Animated.timing(translateX, {
      toValue: visible ? 0 : width,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [visible]);

  return translateX;
};

// Smooth value counter animation
export const useCountUp = (targetValue, duration = 800) => {
  const count = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    count.setValue(0);
    Animated.timing(count, {
      toValue: targetValue,
      duration,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    }).start();
  }, [targetValue, duration]);

  return count;
};

// Shimmer loading animation
export const useShimmer = (duration = 1200) => {
  const shimmer = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, {
          toValue: 1,
          duration,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(shimmer, {
          toValue: 0,
          duration,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [shimmer, duration]);

  return shimmer;
};

// Smooth background color transition
export const useColorTransition = (color, duration = 300) => {
  const anim = useRef(new Animated.Value(0)).current;
  const [displayColor, setDisplayColor] = useRef(color).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1,
      duration,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    }).start();
    setDisplayColor(color);
  }, [color, duration]);

  return displayColor;
};

// Bounce scale for badges/status indicators
export const useBounce = (duration = 500) => {
  const bounce = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(bounce, {
        toValue: 1.2,
        duration: duration * 0.3,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(bounce, {
        toValue: 0.9,
        duration: duration * 0.3,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(bounce, {
        toValue: 1,
        duration: duration * 0.4,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
  }, [bounce, duration]);

  return bounce;
};

// Slide in from top
export const useSlideInDown = (duration = 400, delay = 0) => {
  const anim = useRef(new Animated.Value(-40)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: 0,
      duration,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [duration, delay]);

  return {
    translateY: anim,
    opacity: anim.interpolate({
      inputRange: [-40, 0],
      outputRange: [0, 1],
      extrapolate: 'clamp',
    }),
  };
};

export default {
  useFadeInUp,
  useFadeInRight,
  useFadeInLeft,
  useStagger,
  useScalePress,
  usePulse,
  useSuccessAnim,
  useSlideUp,
  useSlideFromRight,
  useCountUp,
  useShimmer,
  useColorTransition,
  useBounce,
  useSlideInDown,
};