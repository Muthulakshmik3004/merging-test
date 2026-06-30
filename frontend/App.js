import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Image,
  Dimensions,
  Platform,
  Alert,
  Animated,
  Easing,
  AppState,
  Modal
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as LocalAuthentication from 'expo-local-authentication';
import { api, setAuthToken, clearAuthToken } from './api';
import * as Location from 'expo-location';
import * as Network from 'expo-network';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Application from 'expo-application';

import EmployeePayrollScreen from './components/EmployeePayrollScreen';
import AdminPayrollScreen from './components/AdminPayrollScreen';
import ManagementPayrollScreen from './components/ManagementPayrollScreen';
import CompanyCalendarScreen from './components/CompanyCalendarScreen';
import SentEmailsScreen from './components/SentEmailsScreen';
import { ModernCard, ModernButton, ModernInput, ModernBadge, StatusPill, Avatar, StatCard, EmptyState, colors, spacing, borderRadius, shadows, typography, layout } from './components/UIComponents';
import { useFadeInUp, useScalePress, usePulse, useSlideInDown, useFadeInRight } from './hooks/useAnimations';

const { width, height } = Dimensions.get('window');
const isWeb = Platform.OS === 'web';
const isSmallScreen = height < 700;
const isVerySmallScreen = height < 600;
const isNarrowScreen = width < 380;
const isVeryNarrowScreen = width < 340;
const isTablet = width > 768;

const saveCredentialsLocally = async (username, password, role) => {
  try {
    const normUser = username.trim().toLowerCase();
    if (Platform.OS === 'web') {
      localStorage.setItem(`last_username_${role}`, normUser);
      localStorage.setItem(`saved_pwd_${role}_${normUser}`, password);
    } else {
      await FileSystem.writeAsStringAsync(`${FileSystem.documentDirectory}last_username_${role}.txt`, normUser);
      await FileSystem.writeAsStringAsync(`${FileSystem.documentDirectory}saved_pwd_${role}_${normUser}.txt`, password);
    }
  } catch (err) {
    console.error('Failed to save credentials locally:', err);
  }
};

const getSavedPasswordLocally = async (role, username) => {
  try {
    const normUser = username.trim().toLowerCase();
    if (Platform.OS === 'web') {
      return localStorage.getItem(`saved_pwd_${role}_${normUser}`);
    } else {
      const fileUri = `${FileSystem.documentDirectory}saved_pwd_${role}_${normUser}.txt`;
      const fileInfo = await FileSystem.getInfoAsync(fileUri);
      if (fileInfo.exists) {
        return await FileSystem.readAsStringAsync(fileUri);
      }
    }
  } catch (err) {
    console.error('Failed to read password locally:', err);
  }
  return null;
};

const getLastUsernameLocally = async (role) => {
  try {
    if (Platform.OS === 'web') {
      return localStorage.getItem(`last_username_${role}`);
    } else {
      const fileUri = `${FileSystem.documentDirectory}last_username_${role}.txt`;
      const fileInfo = await FileSystem.getInfoAsync(fileUri);
      if (fileInfo.exists) {
        return await FileSystem.readAsStringAsync(fileUri);
      }
    }
  } catch (err) {
    console.error('Failed to read last username locally:', err);
  }
  return null;
};

const buildAddressFromParts = (parts = {}) => {
  const addressParts = [
    parts.name, parts.streetNumber, parts.street,
    parts.subregion, parts.district, parts.city,
    parts.region, parts.postalCode, parts.country,
  ].filter(Boolean);
  return addressParts.join(', ');
};

const getLocationAddress = async (latitude, longitude) => {
  try {
    const addresses = await Location.reverseGeocodeAsync({ latitude, longitude });
    const address = addresses?.[0];
    if (!address) return 'Address unavailable';
    if (address.formattedAddress) return address.formattedAddress;
    return buildAddressFromParts(address) || 'Address unavailable';
  } catch (_) {
    return 'Address unavailable';
  }
};

const getWifiDetails = async () => {
  try {
    const state = await Network.getNetworkStateAsync();
    const isOnWifi = state?.type === Network.NetworkStateType.WIFI || state?.type === 'WIFI';
    return { isOnWifi, wifiSsid: '' };
  } catch (_) {
    return { isOnWifi: false, wifiSsid: '' };
  }
};

const generateUuid = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

const getDeviceId = async () => {
  try {
    let nativeId = null;
    if (Platform.OS === 'android') {
      nativeId = Application.getAndroidId ? Application.getAndroidId() : null;
    } else if (Platform.OS === 'ios') {
      nativeId = await Application.getIosIdForVendorAsync();
    }

    if (nativeId) {
      return nativeId;
    }

    // Fallback to generated UUID stored in persistent storage
    if (Platform.OS === 'web') {
      let webId = localStorage.getItem('tgs_device_id');
      if (!webId) {
        webId = generateUuid();
        localStorage.setItem('tgs_device_id', webId);
      }
      return webId;
    } else {
      const fileUri = `${FileSystem.documentDirectory}tgs_device_id.txt`;
      const fileInfo = await FileSystem.getInfoAsync(fileUri);
      if (fileInfo.exists) {
        const storedId = await FileSystem.readAsStringAsync(fileUri);
        if (storedId && storedId.trim()) {
          return storedId.trim();
        }
      }
      const newId = generateUuid();
      await FileSystem.writeAsStringAsync(fileUri, newId);
      return newId;
    }
  } catch (err) {
    console.error("Failed to get device ID", err);
    return 'unknown_device_' + Date.now();
  }
};

// ==================== DATE HELPERS ====================
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const isValidDate = (str) => {
  if (!DATE_REGEX.test(str)) return false;
  const d = new Date(str);
  return !isNaN(d.getTime());
};
const formatDateInput = (raw) => {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const formatTime = (iso) => {
  if (!iso) return '--:--';
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  if (isNaN(d.getTime())) return '--:--';
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const s = String(d.getSeconds()).padStart(2, '0');
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${String(h).padStart(2, '0')}:${m}:${s} ${ap}`;
};
const formatDate = (iso) => {
  if (!iso) return '';
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  if (isNaN(d.getTime())) return '';
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
};

// ==================== ANIMATED COMPONENTS ====================
const AnimatedCard = ({ children, style, delay = 0 }) => {
  const anim = useFadeInUp(400, delay);
  return (
    <Animated.View style={[{ opacity: anim.opacity, transform: [{ translateY: anim.translateY }] }, style]}>
      {children}
    </Animated.View>
  );
};

const AnimatedNotification = ({ visible, type, message }) => {
  const slideAnim = useSlideInDown(350, 0);

  if (!visible || !message) return null;

  const isSuccess = type === 'success';
  return (
    <Animated.View
      style={[
        {
          opacity: slideAnim.opacity,
          transform: [{ translateY: slideAnim.translateY }],
        },
        isSuccess ? styles.successNotif : styles.errorNotif,
      ]}
    >
      <Ionicons
        name={isSuccess ? 'checkmark-circle' : 'alert-circle'}
        size={18}
        color={isSuccess ? colors.SUCCESS : colors.ERROR}
      />
      <Text style={[styles.notifText, { color: isSuccess ? colors.SUCCESS : colors.ERROR }]}>
        {message}
      </Text>
    </Animated.View>
  );
};

// ==================== MODULE SELECTION ====================
function ModuleSelectionScreen({ onSelectEmployee, onSelectAdmin, onSelectManagement }) {
  const titleAnim = useFadeInUp(500, 0);
  const card1Anim = useFadeInUp(400, 150);
  const card2Anim = useFadeInUp(400, 250);
  const card3Anim = useFadeInUp(400, 350);

  const moduleOptions = [
    { key: 'employee', icon: 'person-outline', title: 'Employee Login', desc: 'Clock in/out, apply leaves', color: colors.BLUE },
    { key: 'admin', icon: 'shield-checkmark-outline', title: 'Admin Login', desc: 'Manage attendance & users', color: '#6366F1' },
    { key: 'management', icon: 'briefcase-outline', title: 'Management Login', desc: 'View reports & insights', color: '#8B5CF6' },
  ];

  return (
    <View style={styles.authOuter}>
      <StatusBar style="light" />
      <LinearGradient
        colors={['#3A4DFA', '#0A0BA4']}
        style={styles.authGradient}
      >
        <ScrollView
          contentContainerStyle={styles.moduleScroll}
          showsVerticalScrollIndicator={false}
        >
           {/* Logo Section */}
           <Animated.View style={[{ opacity: titleAnim.opacity, transform: [{ translateY: titleAnim.translateY }] }, styles.logoSection]}>
             <View style={styles.logoCircle}>
               <Image source={require('./assets/TGS_LOGO.png')} style={styles.logoImage} resizeMode="contain" />
             </View>
             <Text style={styles.authTitle}>TGS Tap</Text>
             <Text style={styles.authSubtitle}>ATTENDANCE MANAGEMENT</Text>
           </Animated.View>

          {/* Options */}
          <View style={styles.moduleContainer}>
            {moduleOptions.map((opt, i) => {
              const cardAnims = [card1Anim, card2Anim, card3Anim];
              const anim = cardAnims[i];
              return (
                <Animated.View key={opt.key} style={[{ opacity: anim.opacity, transform: [{ translateY: anim.translateY }] }, styles.moduleCardWrapper]}>
                  <ModernCard
                    variant="elevated"
                    light={true}
                    onPress={() => {
                      if (opt.key === 'employee') onSelectEmployee();
                      else if (opt.key === 'admin') onSelectAdmin();
                      else onSelectManagement();
                    }}
                    style={styles.moduleCard}
                  >
                    <View style={styles.moduleIconBox}>
                      <Ionicons name={opt.icon} size={24} color={opt.color} />
                    </View>
                    <View style={{ flex: 1, marginLeft: spacing.md }}>
                      <Text style={styles.moduleTitle}>{opt.title}</Text>
                      <Text style={styles.moduleDesc}>{opt.desc}</Text>
                    </View>
                    <View style={styles.moduleArrow}>
                      <Ionicons name="chevron-forward" size={18} color={opt.color} />
                    </View>
                  </ModernCard>
                </Animated.View>
              );
            })}
          </View>

          {/* Bottom Security Info */}
          <Text style={styles.bottomInfoText}>Tap a role to continue securely</Text>
        </ScrollView>
      </LinearGradient>
    </View>
  );
}

// ==================== COMMON LOGIN SCREEN ====================
function LoginScreen({
  title, subtitle, role, loginRole, onBack,
  username, setUsername, password, setPassword, showPassword, setShowPassword,
  onLogin, loading, error, biometricAvailable, onBiometricLogin, biometricLoading,
  mode, onModeChange, modeProps,
  showResetNewPassword, setShowResetNewPassword,
  showResetConfirmPassword, setShowResetConfirmPassword,
  showFirstLoginNewPw, setShowFirstLoginNewPw,
  showFirstLoginConfirmPw, setShowFirstLoginConfirmPw
}) {
  const isForgot = mode === 'forgot_password';
  const isFirstLogin = mode === 'first_login_reset';
  const headerAnim = useFadeInUp(400, 0);
  const formAnim = useFadeInUp(400, 100);
  const bioAnim = usePulse(1500);

  return (
    <View style={styles.authOuter}>
      <StatusBar style="light" />
      <LinearGradient
        colors={['#3A4DFA', '#0A0BA4']}
        style={styles.authGradient}
      >
        <ScrollView
          contentContainerStyle={styles.loginScroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Back Button */}
          <Animated.View style={{ opacity: headerAnim.opacity, transform: [{ translateY: headerAnim.translateY }], width: '100%', maxWidth: 420, alignSelf: 'center' }}>
            <TouchableOpacity onPress={onBack} style={styles.floatingBackBtn} activeOpacity={0.7}>
              <Ionicons name="arrow-back" size={20} color={colors.WHITE} />
            </TouchableOpacity>
          </Animated.View>

           {/* Header */}
           <Animated.View style={[{ opacity: headerAnim.opacity, transform: [{ translateY: headerAnim.translateY }] }, styles.loginHeader]}>
             <View style={styles.logoCircleSmall}>
               <Image source={require('./assets/TGS_LOGO.png')} style={styles.logoImageSmall} resizeMode="contain" />
             </View>
             <Text style={styles.authTitle}>{title}</Text>
             <Text style={styles.authSubtitle}>{subtitle}</Text>
           </Animated.View>

          {/* Form Card */}
          <Animated.View style={[{ opacity: formAnim.opacity, transform: [{ translateY: formAnim.translateY }] }, styles.formCardWrapper]}>
            <View style={styles.formCard}>
              {error ? (
                <View style={styles.errorBanner}>
                  <Ionicons name="alert-circle-outline" size={18} color={colors.ERROR} />
                  <Text style={styles.errorBannerText}>{error}</Text>
                </View>
              ) : null}

              {!isFirstLogin && !isForgot ? (
                <>
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>
                      {role === 'employee' ? 'Employee ID' : role === 'management' ? 'Management ID' : 'Admin ID'}
                    </Text>
                    <View style={styles.modernField}>
                      <Ionicons name="person-outline" size={18} color={colors.TEXT_LIGHT} />
                      <TextInput
                        style={styles.modernInp}
                        placeholder={role === 'employee' ? 'Enter employee ID' : role === 'management' ? 'Enter management ID' : 'Enter admin ID'}
                        placeholderTextColor={colors.TEXT_LIGHT}
                        value={username}
                        onChangeText={setUsername}
                        autoCapitalize="none"
                      />
                    </View>
                  </View>
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Password</Text>
                    <View style={styles.modernField}>
                      <Ionicons name="lock-closed-outline" size={18} color={colors.TEXT_LIGHT} />
                      <TextInput
                        style={styles.modernInp}
                        placeholder="Enter password"
                        placeholderTextColor={colors.TEXT_LIGHT}
                        secureTextEntry={!showPassword}
                        value={password}
                        onChangeText={setPassword}
                      />
                      <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                        <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.TEXT_LIGHT} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </>
              ) : null}

              {isFirstLogin && modeProps && (
                <>
                  <View style={[styles.welcomeBanner, { backgroundColor: `${colors.BLUE}08`, borderColor: colors.BLUE_MUTED }]}>
                    <Avatar name={modeProps.user?.name} size="medium" />
                    <View style={{ flex: 1, marginLeft: spacing.md }}>
                      <Text style={styles.welcomeTitle}>Welcome, {modeProps.user?.name}!</Text>
                      <Text style={styles.welcomeSubtitle}>For security, create your personal password</Text>
                    </View>
                  </View>
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>New Password</Text>
                    <View style={styles.modernField}>
                      <Ionicons name="lock-closed-outline" size={18} color={colors.TEXT_LIGHT} />
                      <TextInput
                        style={styles.modernInp}
                        placeholder="Min 6 chars, letters & numbers"
                        placeholderTextColor={colors.TEXT_LIGHT}
                        secureTextEntry={!showFirstLoginNewPw}
                        value={modeProps.newPw}
                        onChangeText={modeProps.onNewPwChange}
                      />
                      <TouchableOpacity onPress={() => setShowFirstLoginNewPw(!showFirstLoginNewPw)} style={styles.eyeBtn}>
                        <Ionicons name={showFirstLoginNewPw ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.TEXT_LIGHT} />
                      </TouchableOpacity>
                    </View>
                    {modeProps.strength > 0 && (
                      <View style={styles.strengthBar}>
                        <View style={[styles.strengthFill, { width: `${(modeProps.strength / 5) * 100}%`, backgroundColor: modeProps.strengthColor }]} />
                      </View>
                    )}
                    {modeProps.strength > 0 && (
                      <Text style={[styles.strengthText, { color: modeProps.strengthColor }]}>
                        {modeProps.strengthLabel}
                      </Text>
                    )}
                  </View>
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Confirm Password</Text>
                    <View style={styles.modernField}>
                      <Ionicons name="lock-closed-outline" size={18} color={colors.TEXT_LIGHT} />
                      <TextInput
                        style={styles.modernInp}
                        placeholder="Re-enter password"
                        placeholderTextColor={colors.TEXT_LIGHT}
                        secureTextEntry={!showFirstLoginConfirmPw}
                        value={modeProps.confirmPw}
                        onChangeText={modeProps.onConfirmPwChange}
                      />
                      <TouchableOpacity onPress={() => setShowFirstLoginConfirmPw(!showFirstLoginConfirmPw)} style={styles.eyeBtn}>
                        <Ionicons name={showFirstLoginConfirmPw ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.TEXT_LIGHT} />
                      </TouchableOpacity>
                    </View>
                  </View>
                  <ModernButton title="Save & Continue" onPress={modeProps.onSubmit} loading={loading} style={{ marginTop: spacing.md }} />
                </>
              )}

              {isForgot && modeProps && (
                <>
                  <View style={[styles.infoBanner, { backgroundColor: `${colors.BLUE}08`, borderColor: colors.BLUE_MUTED }]}>
                    <Ionicons name="information-circle-outline" size={20} color={colors.BLUE} />
                    <Text style={styles.infoBannerText}>Enter your registered email address to verify your account and reset your password.</Text>
                  </View>
                  {modeProps.step === 1 ? (
                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>Registered Email</Text>
                      <View style={styles.modernField}>
                        <Ionicons name="mail-outline" size={18} color={colors.TEXT_LIGHT} />
                        <TextInput
                          style={styles.modernInp}
                          placeholder="Enter your email"
                          placeholderTextColor={colors.TEXT_LIGHT}
                          value={modeProps.email}
                          onChangeText={modeProps.onEmailChange}
                          keyboardType="email-address"
                          autoCapitalize="none"
                        />
                      </View>
                      <ModernButton title="Verify Account" onPress={modeProps.onVerify} loading={loading} style={{ marginTop: spacing.md }} />
                    </View>
                  ) : (
                    <>
                      <View style={styles.inputGroup}>
                        <Text style={styles.inputLabel}>New Password</Text>
                        <View style={styles.modernField}>
                          <Ionicons name="lock-closed-outline" size={18} color={colors.TEXT_LIGHT} />
                          <TextInput
                            style={styles.modernInp}
                            placeholder="Enter new password"
                            placeholderTextColor={colors.TEXT_LIGHT}
                            secureTextEntry={!showResetNewPassword}
                            value={modeProps.newPw}
                            onChangeText={modeProps.onNewPwChange}
                          />
                          <TouchableOpacity onPress={() => setShowResetNewPassword(!showResetNewPassword)} style={styles.eyeBtn}>
                            <Ionicons name={showResetNewPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.TEXT_LIGHT} />
                          </TouchableOpacity>
                        </View>
                      </View>
                      <View style={styles.inputGroup}>
                        <Text style={styles.inputLabel}>Confirm Password</Text>
                        <View style={styles.modernField}>
                          <Ionicons name="lock-closed-outline" size={18} color={colors.TEXT_LIGHT} />
                          <TextInput
                            style={styles.modernInp}
                            placeholder="Re-enter password"
                            placeholderTextColor={colors.TEXT_LIGHT}
                            secureTextEntry={!showResetConfirmPassword}
                            value={modeProps.confirmPw}
                            onChangeText={modeProps.onConfirmPwChange}
                          />
                          <TouchableOpacity onPress={() => setShowResetConfirmPassword(!showResetConfirmPassword)} style={styles.eyeBtn}>
                            <Ionicons name={showResetConfirmPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.TEXT_LIGHT} />
                          </TouchableOpacity>
                        </View>
                      </View>
                      <ModernButton title="Update Password" onPress={modeProps.onReset} loading={loading} style={{ marginTop: spacing.md }} />
                    </>
                  )}
                </>
              )}

              {!isForgot && !isFirstLogin && (
                <>
                  <ModernButton title="Sign in" onPress={onLogin} loading={loading} style={{ marginTop: spacing.md }} />

                  {biometricAvailable && (
                    <Animated.View style={[{ opacity: bioAnim, transform: [{ scale: bioAnim.interpolate({ inputRange: [1, 1.08], outputRange: [1, 1.08] }) }] }, { marginTop: spacing.lg, alignItems: 'center' }]}>
                      <Text style={styles.orText}>Or</Text>
                      <TouchableOpacity onPress={onBiometricLogin} disabled={biometricLoading} style={styles.bioCircle}>
                        {biometricLoading ? (
                          <ActivityIndicator color={colors.BLUE} />
                        ) : (
                          <MaterialCommunityIcons name="fingerprint" size={48} color={colors.BLUE} />
                        )}
                      </TouchableOpacity>
                      <Text style={styles.bioText}>Sign in with Biometrics</Text>
                    </Animated.View>
                  )}

                  {!isForgot && (
                    <TouchableOpacity onPress={() => onModeChange('forgot_password')} style={styles.forgotBtn}>
                      <Text style={styles.forgotText}>Forgot Password?</Text>
                    </TouchableOpacity>
                  )}
                </>
              )}
            </View>
          </Animated.View>
        </ScrollView>
      </LinearGradient>
    </View>
  );
}

// ==================== MAIN APP ====================
export default function App() {
  const [screen, setScreen] = useState('modules');
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('home');

  // Login State
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricLoading, setBiometricLoading] = useState(false);
  const [loginRole, setLoginRole] = useState('employee');
  const [loginMode, setLoginMode] = useState('login');

  const handleUsernameChange = async (val) => {
    setLoginUsername(val);
    const trimmed = val.trim().toLowerCase();
    if (trimmed) {
      const pwd = await getSavedPasswordLocally(loginRole, trimmed);
      if (pwd) {
        setLoginPassword(pwd);
      } else {
        setLoginPassword('');
      }
    } else {
      setLoginPassword('');
    }
  };

  // Management Login
  const [mgmtUsername, setMgmtUsername] = useState('');
  const [mgmtPassword, setMgmtPassword] = useState('');
  const [mgmtError, setMgmtError] = useState('');
  const [mgmtLoading, setMgmtLoading] = useState(false);
  const [showMgmtPassword, setShowMgmtPassword] = useState(false);
  const [mgmtMode, setMgmtMode] = useState('login');

  // First Login
  const [firstLoginUser, setFirstLoginUser] = useState(null);
  const [firstLoginTempPassword, setFirstLoginTempPassword] = useState('');
  const [firstLoginNewPw, setFirstLoginNewPw] = useState('');
  const [firstLoginConfirmPw, setFirstLoginConfirmPw] = useState('');
  const [pwStrength, setPwStrength] = useState(0);
  const [showFirstLoginNewPw, setShowFirstLoginNewPw] = useState(false);
  const [showFirstLoginConfirmPw, setShowFirstLoginConfirmPw] = useState(false);

  // Forgot Password
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState('');
  const [resetStep, setResetStep] = useState(1);
  const [resetUsername, setResetUsername] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [showResetNewPassword, setShowResetNewPassword] = useState(false);
  const [showResetConfirmPassword, setShowResetConfirmPassword] = useState(false);

  // Mgmt Forgot
  const [mgmtForgotEmail, setMgmtForgotEmail] = useState('');
  const [mgmtForgotLoading, setMgmtForgotLoading] = useState(false);

  // Data
  const [attendance, setAttendance] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Employee
  const [currentTime, setCurrentTime] = useState(new Date());
  const [checkInNote, setCheckInNote] = useState('');
  const [locationAddress, setLocationAddress] = useState('');
  const [locationStatus, setLocationStatus] = useState('idle');

  // Life-Based Penalty System
  const [penaltyLives, setPenaltyLives] = useState(null); // { lives_remaining, max_lives, violations }

  // Leave
  const [leaveType, setLeaveType] = useState('Casual');
  const [leaveStart, setLeaveStart] = useState('');
  const [leaveEnd, setLeaveEnd] = useState('');
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveLoading, setLeaveLoading] = useState(false);
  const [sickLeaveUsed, setSickLeaveUsed] = useState(false);
  const [showCalendar, setShowCalendar] = useState(null);
  const [calendarYear, setCalendarYear] = useState(new Date().getFullYear());
  const [calendarMonth, setCalendarMonth] = useState(new Date().getMonth());

  // Admin
  const [newEmployeeId, setNewEmployeeId] = useState('');
  const [newName, setNewName] = useState('');
  const [newDept, setNewDept] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newDesignation, setNewDesignation] = useState('');
  const [addEmpLoading, setAddEmpLoading] = useState(false);
  const [userMgmtTab, setUserMgmtTab] = useState('active');
  const [generatedCredentials, setGeneratedCredentials] = useState(null);
  
  // Device Change State (Employee & Admin)
  const [deviceRequests, setDeviceRequests] = useState([]);
  const [showDeviceChangeModal, setShowDeviceChangeModal] = useState(false);
  const [deviceChangeReason, setDeviceChangeReason] = useState('');
  const [deviceChangeDetails, setDeviceChangeDetails] = useState(null);
  const [deviceChangeLoading, setDeviceChangeLoading] = useState(false);
  const [showReasonDropdown, setShowReasonDropdown] = useState(false);
  // Reject device request modal (cross-platform replacement for Alert.prompt)
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectTargetId, setRejectTargetId] = useState(null);
  const [rejectRemarks, setRejectRemarks] = useState('');
  const [rejectLoading, setRejectLoading] = useState(false);

  // Admin Dashboard
  const [dashboardRecords, setDashboardRecords] = useState([]);
  const [dashboardSummary, setDashboardSummary] = useState(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [filtDate, setFiltDate] = useState('');
  const [filtStartDate, setFiltStartDate] = useState('');
  const [filtEndDate, setFiltEndDate] = useState('');
  const [filtDepartment, setFiltDepartment] = useState('');
  const [filtEmployeeId, setFiltEmployeeId] = useState('');
  const [exporting, setExporting] = useState(false);
  const [payrollMonth, setPayrollMonth] = useState(new Date().toISOString().slice(0, 7));

  // Admin Leave
  const [adminComments, setAdminComments] = useState({});

  // Office Settings
  const [officeSettings, setOfficeSettings] = useState(null);
  const [officeSettingsLoading, setOfficeSettingsLoading] = useState(false);
  const [offName, setOffName] = useState('Head Office');
  const [offLat, setOffLat] = useState('');
  const [offLng, setOffLng] = useState('');
  const [offRadius, setOffRadius] = useState('50');
  const [offSsid, setOffSsid] = useState('');
  const [offStartTime, setOffStartTime] = useState('09:30');
  const [offEndTime, setOffEndTime] = useState('17:30');
  const [offFetching, setOffFetching] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [timePickerTarget, setTimePickerTarget] = useState('start');
  const [clockHour, setClockHour] = useState(9);
  const [clockMinute, setClockMinute] = useState(30);
  const [isClockAM, setIsClockAM] = useState(true);
  const [clockMode, setClockMode] = useState('hour'); // 'hour' or 'minute'

  // Profile
  const [profileEditMode, setProfileEditMode] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [profileEmail, setProfileEmail] = useState('');
  const [profileDesignation, setProfileDesignation] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);

  // Management Create Admin
  const [showCreateAdminForm, setShowCreateAdminForm] = useState(false);
  const [newAdminUsername, setNewAdminUsername] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminDept, setNewAdminDept] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminDesignation, setNewAdminDesignation] = useState('');
  const [createAdminLoading, setCreateAdminLoading] = useState(false);
  const [createAdminError, setCreateAdminError] = useState('');

  // Effects
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => { checkBiometricAvailability(); }, []);

  useEffect(() => {
    const loadSavedCreds = async () => {
      const lastUsername = await getLastUsernameLocally(loginRole);
      if (lastUsername) {
        setLoginUsername(lastUsername);
        const savedPassword = await getSavedPasswordLocally(loginRole, lastUsername);
        if (savedPassword) {
          setLoginPassword(savedPassword);
        } else {
          setLoginPassword('');
        }
      } else {
        setLoginUsername('');
        setLoginPassword('');
      }
    };
    if (screen === 'login') {
      loadSavedCreds();
    }
  }, [screen, loginRole]);

  const checkBiometricAvailability = async () => {
    try {
      const compatible = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      setBiometricAvailable(compatible && enrolled);
    } catch (e) { setBiometricAvailable(false); }
  };

  const handleBiometricLogin = async () => {
    try {
      setBiometricLoading(true);
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Authenticate to sign in',
        fallbackLabel: 'Use password instead',
      });
      if (result.success) {
        await performBiometricLogin();
      }
    } catch (e) { } finally { setBiometricLoading(false); }
  };

  const performBiometricLogin = async () => {
    try {
      let username = loginUsername.trim().toLowerCase();
      if (!username) {
        username = await getLastUsernameLocally(loginRole);
      }
      if (!username) {
        setAuthError('Please enter your Employee ID first.');
        setAuthLoading(false);
        return;
      }

      const password = await getSavedPasswordLocally(loginRole, username);
      if (!password) {
        setAuthError(`No saved credentials for "${username}". Please log in manually first.`);
        setAuthLoading(false);
        return;
      }

      setLoginUsername(username);
      setLoginPassword(password);
      setAuthLoading(true);
      
      const deviceId = await getDeviceId();
      const res = await api.login(username, password, loginRole, deviceId);
      
      if (res.user.role === 'employee' && res.user.firstLoginCompleted === false) {
        setFirstLoginUser(res.user);
        setFirstLoginTempPassword(password);
        setLoginMode('first_login_reset');
        setAuthLoading(false);
        return;
      }
      // Store auth token and set user
      if (res.user.token) setAuthToken(res.user.token);
      setUser(res.user);
      setActiveTab(res.user.dashboard === 'admin' ? 'dashboard' : 'home');
      setScreen('app');
      setAuthLoading(false);
    } catch (err) {
      setAuthLoading(false);
      if (err.deviceData) {
        setDeviceChangeDetails({
          username,
          password,
          ...err.deviceData
        });
        setShowDeviceChangeModal(true);
      } else if (err.message && (err.message.includes("Device identifier") || err.message.includes("already registered"))) {
        Alert.alert("Device Access Required", err.message, [{ text: "OK" }]);
      } else {
        setAuthError(err.message || 'Biometric auth failed to login');
      }
    }
  };

  // Data Loading
  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setErrorMsg('');
    try {
      if (user.role === 'employee') {
        const attRes = await api.getAttendance('employee', user.username);
        setAttendance(attRes.records || []);
        const leaveRes = await api.getLeaves('employee', user.username);
        const empLeaves = leaveRes.leaves || [];
        setLeaves(empLeaves);
        const usedSick = empLeaves.some(l => l.type === 'Sick' && l.status !== 'Rejected');
        setSickLeaveUsed(usedSick);
        // Load penalty lives for employee
        try {
          const penRes = await api.getPenaltyLives(user.username);
          setPenaltyLives(penRes.penalty || null);
        } catch (_) {}
      } else {
        const empRes = await api.getEmployees('active', 'employee');
        setEmployees(empRes.employees || []);
        const leaveRes = await api.getLeaves('admin', user.username);
        setLeaves(leaveRes.leaves || []);
        const attRes = await api.getAttendance('admin', user.username);
        setAttendance(attRes.records || []);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to fetch data from backend');
    } finally { setLoading(false); }
  }, [user]);

  useEffect(() => {
    if (user && screen === 'app') loadData();
  }, [user, activeTab, screen, loadData]);

  // Refresh when app comes to foreground
  useEffect(() => {
    const handler = AppState.addEventListener('change', state => {
      if (state === 'active' && user && screen === 'app' && activeTab === 'home') {
        loadData();
      }
    });
    return () => handler.remove();
  }, [user, screen, activeTab, loadData]);

  useEffect(() => {
    if (user && activeTab === 'payroll' && screen === 'app') {
      if (user.role === 'employee') loadPayrollForUser(payrollMonth, user.username);
      else loadPayrollForUser(payrollMonth);
    }
  }, [user, activeTab, payrollMonth, screen]);

  useEffect(() => {
    if (user && user.role === 'admin' && activeTab === 'directory' && screen === 'app') {
      loadOfficeSettings();
    }
  }, [user, activeTab, screen]);

  useEffect(() => {
    if (user && (user.role === 'admin' || user.role === 'management') && activeTab === 'dashboard' && screen === 'app') {
      const today = new Date().toISOString().slice(0, 10);
      setFiltDate(today);
      loadDashboardWithDate(today);
    }
  }, [user, activeTab, screen]);

  const loadOfficeSettings = async () => {
    try {
      const res = await api.getOfficeSettings();
      const s = res.settings;
      setOfficeSettings(s);
      setOffName(s.office_name || 'Head Office');
      setOffLat(s.latitude != null ? String(s.latitude) : '');
      setOffLng(s.longitude != null ? String(s.longitude) : '');
      setOffRadius(String(s.radius_meters || 50));
      setOffSsid(s.wifi_ssid || '');
      setOffStartTime(s.start_time || '09:30');
      setOffEndTime(s.end_time || '17:30');
    } catch (_) { }
  };

  const loadUsers = async (status = 'active') => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await api.getEmployees(status, 'employee');
      setEmployees(res.employees || []);
    } catch (err) {
      notify('error', err.message || 'Failed to load users');
    } finally { setLoading(false); }
  };

  const loadDeviceRequests = async (status = '') => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await api.getDeviceRequests(status);
      setDeviceRequests(res.requests || []);
    } catch (err) {
      notify('error', err.message || 'Failed to load device requests');
    } finally { setLoading(false); }
  };

  const handleApproveDeviceRequest = async (requestId) => {
    try {
      await api.approveDeviceRequest(requestId);
      notify('success', 'Device request approved.');
      loadDeviceRequests(userMgmtTab === 'device_requests_pending' ? 'Pending' : '');
    } catch (err) {
      notify('error', err.message || 'Failed to approve request');
    }
  };

  const handleRejectDeviceRequest = (requestId) => {
    setRejectTargetId(requestId);
    setRejectRemarks('');
    setShowRejectModal(true);
  };

  const handleRejectConfirm = async () => {
    if (!rejectRemarks || rejectRemarks.trim().length === 0) {
      notify('error', 'Remarks are required to reject.');
      return;
    }
    setRejectLoading(true);
    try {
      await api.rejectDeviceRequest(rejectTargetId, rejectRemarks.trim());
      notify('success', 'Device request rejected.');
      setShowRejectModal(false);
      setRejectTargetId(null);
      setRejectRemarks('');
      loadDeviceRequests(userMgmtTab === 'device_requests_pending' ? 'Pending' : '');
    } catch (err) {
      notify('error', err.message || 'Failed to reject request');
    } finally {
      setRejectLoading(false);
    }
  };


  const loadDashboardWithDate = async (dateVal, startVal, endVal, deptVal, empIdVal) => {
    setDashboardLoading(true);
    try {
      const res = await api.getAdminDashboard(
        dateVal || '', startVal || '', endVal || '',
        deptVal || '', empIdVal || ''
      );
      setDashboardRecords(res.records || []);
      setDashboardSummary(res.summary || null);
    } catch (err) {
      notify('error', err.message || 'Failed to load dashboard');
    } finally { setDashboardLoading(false); }
  };

  const loadDashboard = async () => {
    loadDashboardWithDate(filtDate, filtStartDate, filtEndDate, filtDepartment, filtEmployeeId);
  };

  const loadPayrollForUser = async (monthStr, empId = '') => {
    setPayrollMonth(monthStr);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const response = await api.exportAttendance(
        filtDate, filtStartDate, filtEndDate,
        filtDepartment, filtEmployeeId
      );
      const blob = await response.blob();
      if (isWeb) {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `attendance_report.xlsx`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        notify('success', 'Report downloaded!');
      } else {
        const reader = new FileReader();
        reader.onload = async () => {
          const base64 = reader.result.split(',')[1];
          const fileUri = FileSystem.cacheDirectory + 'attendance_report.xlsx';
          await FileSystem.writeAsStringAsync(fileUri, base64, { encoding: FileSystem.EncodingType.Base64 });
          await Sharing.shareAsync(fileUri);
        };
        reader.readAsDataURL(blob);
      }
    } catch (err) {
      notify('error', err.message || 'Export failed');
    } finally { setExporting(false); }
  };

  const handleUseMyLocation = async () => {
    setOffFetching(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        setOffLat(String(pos.coords.latitude));
        setOffLng(String(pos.coords.longitude));
        notify('success', 'Location captured!');
      } else {
        notify('error', 'Location permission denied');
      }
    } catch { notify('error', 'Could not get location'); }
    finally { setOffFetching(false); }
  };

  const handleSaveOfficeSettings = async () => {
    if (!offLat || !offLng) { notify('error', 'Latitude and Longitude are required'); return; }
    setOfficeSettingsLoading(true);
    try {
      const res = await api.saveOfficeSettings(offName, parseFloat(offLat), parseFloat(offLng), parseInt(offRadius, 10), offSsid, offStartTime, offEndTime);
      setOfficeSettings(res.settings);
      notify('success', 'Office settings saved! Geofencing is now ACTIVE.');
    } catch (err) { notify('error', err.message || 'Failed to save settings'); }
    finally { setOfficeSettingsLoading(false); }
  };

  const notify = (type, msg) => {
    if (type === 'success') { setSuccessMsg(msg); setTimeout(() => setSuccessMsg(''), 3000); }
    else { setErrorMsg(msg); setTimeout(() => setErrorMsg(''), 3000); }
  };

  const handleTimeSelect = (time) => {
    const hour24 = time.hour + (time.isAM ? 0 : 12);
    const formattedTime = `${String(hour24).padStart(2, '0')}:${String(time.minute).padStart(2, '0')}`;
    if (timePickerTarget === 'start') {
      setOffStartTime(formattedTime);
    } else {
      setOffEndTime(formattedTime);
    }
    setShowTimePicker(false);
  };

  const parseTimeToState = (timeStr) => {
    if (!timeStr) return;
    const [h, m] = timeStr.split(':').map(Number);
    setClockHour(h);
    setClockMinute(m);
    setIsClockAM(h < 12);
    setClockMode('hour');
  };

  const handleClockNumberSelect = (num) => {
    if (clockMode === 'hour') {
      const hour24 = isClockAM ? (num === 12 ? 0 : num) : (num === 12 ? 12 : num + 12);
      setClockHour(hour24);
      setClockMode('minute');
    } else {
      setClockMinute(num * 5);
      const time = {
        hour: clockHour,
        minute: num * 5,
        isAM: isClockAM
      };
      handleTimeSelect(time);
    }
  };

  const toggleAMPM = () => {
    setIsClockAM(!isClockAM);
  };

  const getDisplayHour = () => {
    if (clockHour === 0) return 12;
    if (clockHour > 12) return clockHour - 12;
    return clockHour;
  };

  // Auth Handlers
  const calcStrength = (pw) => {
    let s = 0;
    if (pw.length >= 6) s++;
    if (pw.length >= 10) s++;
    if (/[A-Z]/.test(pw)) s++;
    if (/[0-9]/.test(pw)) s++;
    if (/[^A-Za-z0-9]/.test(pw)) s++;
    return s;
  };
  const STRENGTH_LABELS = ['', 'Very Weak', 'Weak', 'Fair', 'Strong', 'Very Strong'];
  const STRENGTH_COLORS = ['#ef4444', '#ef4444', '#f97316', '#eab308', '#22c55e', '#16a34a'];

  const handleLogin = async () => {
    if (!loginUsername || !loginPassword) { setAuthError('Please fill in all fields'); return; }
    setAuthLoading(true);
    setAuthError('');
    try {
      const deviceId = await getDeviceId();
      const res = await api.login(loginUsername, loginPassword, loginRole, deviceId);
      if (res.user.role === 'employee' && res.user.firstLoginCompleted === false) {
        setFirstLoginUser(res.user);
        setFirstLoginTempPassword(loginPassword);
        setLoginMode('first_login_reset');
        setAuthLoading(false);
        return;
      }
      // Store auth token and set user
      if (res.user.token) setAuthToken(res.user.token);
      setUser(res.user);
      const dashboardTab = res.user.dashboard === 'admin' ? 'dashboard' : 'home';
      setActiveTab(dashboardTab);

      // Save credentials locally for biometric login
      await saveCredentialsLocally(loginUsername, loginPassword, loginRole);

      setLoginUsername('');
      setLoginPassword('');
      setScreen('app');
    } catch (err) {
      setAuthLoading(false);
      if (err.deviceData) {
        setDeviceChangeDetails({
          username: loginUsername,
          password: loginPassword,
          ...err.deviceData
        });
        setShowDeviceChangeModal(true);
      } else if (err.message && (err.message.includes("Device identifier") || err.message.includes("already registered"))) {
        Alert.alert("Device Access Required", err.message, [{ text: "OK" }]);
      } else {
        setAuthError(err.message || 'Login failed');
      }
    } finally { setAuthLoading(false); }
  };

  const handleDeviceChangeSubmit = async () => {
    setDeviceChangeLoading(true);
    setAuthError('');
    try {
      await api.submitDeviceRequest(
        deviceChangeDetails.username,
        deviceChangeDetails.password,
        deviceChangeDetails.current_device_id,
        'Device change requested'
      );
      setShowDeviceChangeModal(false);
      setDeviceChangeDetails(null);
      setAuthError('');
      alert('Device change request submitted successfully. Please wait for admin approval.');
    } catch (err) {
      setAuthError(err.message || 'Failed to submit request');
    } finally {
      setDeviceChangeLoading(false);
    }
  };

  const handleManagementLogin = async () => {
    if (!mgmtUsername || !mgmtPassword) { setMgmtError('Please fill in all fields'); return; }
    setMgmtLoading(true);
    setMgmtError('');
    try {
      const res = await api.managementLogin(mgmtUsername, mgmtPassword);
      // Store auth token and set user
      if (res.user.token) setAuthToken(res.user.token);
      setUser(res.user);
      setMgmtUsername('');
      setMgmtPassword('');
      setActiveTab('dashboard');
      setScreen('app');
    } catch (err) {
      setMgmtError(err.message || 'Login failed');
    } finally { setMgmtLoading(false); }
  };

  const handleLogout = () => {
    // Revoke session on server
    api.logout().catch(() => {});
    // Clear auth token and user state
    clearAuthToken();
    setUser(null);
    setAttendance([]);
    setLeaves([]);
    setEmployees([]);
    setDashboardRecords([]);
    setDashboardSummary(null);
    setLoginMode('login');
    setMgmtMode('login');
    setScreen('modules');
  };

  const handleFirstLoginReset = async () => {
    if (!firstLoginNewPw || !firstLoginConfirmPw) { setAuthError('Please fill in all fields'); return; }
    if (firstLoginNewPw !== firstLoginConfirmPw) { setAuthError('Passwords do not match'); return; }
    if (firstLoginNewPw.length < 6) { setAuthError('Password must be at least 6 characters'); return; }
    if (!/[A-Za-z]/.test(firstLoginNewPw) || !/[0-9]/.test(firstLoginNewPw)) {
      setAuthError('Password must contain at least one letter and one number');
      return;
    }
    setAuthLoading(true);
    setAuthError('');
    try {
      await api.resetPassword(firstLoginUser.username, firstLoginTempPassword, firstLoginNewPw);
      const deviceId = await getDeviceId();
      const loginRes = await api.login(firstLoginUser.username, firstLoginNewPw, 'employee', deviceId);
      if (loginRes.user.token) setAuthToken(loginRes.user.token);
      setUser(loginRes.user);
      setActiveTab('home');

      // Save credentials locally for biometric login
      await saveCredentialsLocally(firstLoginUser.username, firstLoginNewPw, 'employee');

      setLoginUsername('');
      setLoginPassword('');
      setFirstLoginNewPw('');
      setFirstLoginConfirmPw('');
      setFirstLoginUser(null);
      setFirstLoginTempPassword('');
      setPwStrength(0);
      setLoginMode('login');
      setScreen('app');
      notify('success', 'Password created! Welcome aboard.');
    } catch (err) {
      setAuthError(err.message || 'Password update failed');
    } finally { setAuthLoading(false); }
  };

  const handleVerifyAccount = async (email, expectedRole, setLoadingState, setErrorState) => {
    if (!email) { setErrorState('Please enter your registered email address'); return; }
    setLoadingState(true);
    setErrorState('');
    try {
      const res = await api.verifyResetAccount(email, expectedRole);
      setResetUsername(res.username);
      setResetStep(2);
    } catch (err) {
      setErrorState(err.message || 'Account verification failed. Check email and role.');
    } finally { setLoadingState(false); }
  };

  const handleDirectResetPassword = async (expectedRole, setLoadingState, setErrorState, successCallback) => {
    if (!resetNewPassword || !resetConfirmPassword) { setErrorState('Both password fields are required.'); return; }
    if (resetNewPassword !== resetConfirmPassword) { setErrorState('Passwords do not match.'); return; }
    if (resetNewPassword.length < 6) { setErrorState('Password must be at least 6 characters.'); return; }
    if (!/[A-Za-z]/.test(resetNewPassword) || !/[0-9]/.test(resetNewPassword)) {
      setErrorState('Password must contain at least one letter and one number.'); return;
    }
    setLoadingState(true);
    setErrorState('');
    try {
      await api.directResetPassword(resetUsername, expectedRole, resetNewPassword);
      successCallback();
    } catch (err) {
      setErrorState(err.message || 'Password update failed.');
    } finally { setLoadingState(false); }
  };

  // Employee Handlers
  const handleCheckIn = async () => {
    try {
      setLoading(true);
      setLocationStatus('fetching');
      setLocationAddress('');

      let lat = null;
      let lng = null;
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
          lat = pos.coords.latitude;
          lng = pos.coords.longitude;
          const address = await getLocationAddress(lat, lng);
          setLocationAddress(address);
          setLocationStatus('ok');
        } else {
          setLocationStatus('error');
        }
      } catch (locErr) {
        setLocationStatus('error');
      }

      if (lat === null || lng === null) {
        setLoading(false);
        notify('error', 'GPS location is required to clock in');
        return;
      }

      const { isOnWifi, wifiSsid } = await getWifiDetails();
      if (!isOnWifi) {
        setLoading(false);
        notify('error', 'You must be connected to office WiFi to clock in.');
        return;
      }

      const checkInRes = await api.checkIn(user.username, lat, lng, checkInNote, isOnWifi, locationAddress, wifiSsid);
      setCheckInNote('');

      const record = checkInRes?.record;
      const penaltyInfo = checkInRes?.penalty_info;

      // ── Life-Based Penalty Notifications ──────────────────────────
      if (penaltyInfo) {
        if (penaltyInfo.notification_type === 'half_day') {
          Alert.alert(
            '🚨 Half-Day Penalty Applied',
            penaltyInfo.message,
            [{ text: 'Understood' }]
          );
        } else if (penaltyInfo.notification_type === 'lives_exhausted') {
          Alert.alert(
            '❌ All Lives Exhausted',
            penaltyInfo.message,
            [{ text: 'OK' }]
          );
        } else if (penaltyInfo.notification_type === 'life_consumed') {
          Alert.alert(
            '⚠️ Late Arrival – Life Used',
            penaltyInfo.message,
            [{ text: 'OK' }]
          );
        }
      } else {
        notify('success', 'Checked in successfully! ✅');
      }

      loadData();
    } catch (err) {
      notify('error', err.message || 'Check-in failed');
    } finally { setLoading(false); }
  };

  const handleCheckOut = async () => {
    try {
      setLoading(true);
      setLocationStatus('fetching');
      setLocationAddress('');

      let lat = null;
      let lng = null;
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
          lat = pos.coords.latitude;
          lng = pos.coords.longitude;
          const address = await getLocationAddress(lat, lng);
          setLocationAddress(address);
          setLocationStatus('ok');
        } else {
          setLocationStatus('error');
        }
      } catch (locErr) {
        setLocationStatus('error');
      }

      if (lat === null || lng === null) {
        setLoading(false);
        notify('error', 'GPS location is required to clock out');
        return;
      }

      const { isOnWifi, wifiSsid } = await getWifiDetails();
      if (!isOnWifi) {
        setLoading(false);
        notify('error', 'You must be connected to office WiFi to clock out.');
        return;
      }

      const checkOutRes = await api.checkOut(user.username, lat, lng, isOnWifi, locationAddress, wifiSsid);

      const penaltyInfo = checkOutRes?.penalty_info;

      // ── Life-Based Penalty Notifications ──────────────────────────
      if (penaltyInfo) {
        if (penaltyInfo.notification_type === 'half_day') {
          Alert.alert(
            '🚨 Half-Day Penalty Applied',
            penaltyInfo.message,
            [{ text: 'Understood' }]
          );
        } else if (penaltyInfo.notification_type === 'lives_exhausted') {
          Alert.alert(
            '❌ All Lives Exhausted',
            penaltyInfo.message,
            [{ text: 'OK' }]
          );
        } else if (penaltyInfo.notification_type === 'life_consumed') {
          Alert.alert(
            '⚠️ Early Check-Out – Life Used',
            penaltyInfo.message,
            [{ text: 'OK' }]
          );
        } else {
          notify('success', 'Checked out successfully!');
        }
      } else {
        notify('success', 'Checked out successfully!');
      }

      loadData();
    } catch (err) {
      notify('error', err.message || 'Check-out failed');
    } finally { setLoading(false); }
  };

  // Leave
  const openCalendar = (target) => {
    setShowCalendar(target);
    let existing = null;
    if (target === 'start' || target === 'end') {
      existing = target === 'start' ? leaveStart : leaveEnd;
    } else if (target === 'dashboard') {
      existing = filtDate;
    } else if (target === 'startRange') {
      existing = filtStartDate;
    } else if (target === 'endRange') {
      existing = filtEndDate;
    }
    if (existing && isValidDate(existing)) {
      const d = new Date(existing);
      setCalendarYear(d.getFullYear());
      setCalendarMonth(d.getMonth());
    } else {
      const d = new Date();
      setCalendarYear(d.getFullYear());
      setCalendarMonth(d.getMonth());
    }
  };

  const calendarPrevMonth = () => {
    if (calendarMonth === 0) { setCalendarMonth(11); setCalendarYear(calendarYear - 1); }
    else { setCalendarMonth(calendarMonth - 1); }
  };
  const calendarNextMonth = () => {
    if (calendarMonth === 11) { setCalendarMonth(0); setCalendarYear(calendarYear + 1); }
    else { setCalendarMonth(calendarMonth + 1); }
  };

  const checkSickLeaveUsed = async () => {
    if (leaveType !== 'Sick') return false;
    const startMonth = leaveStart.slice(0, 7);
    try {
      const res = await api.getLeaves('employee', user.username);
      const usedSick = (res.leaves || []).some(
        l => l.type === 'Sick' && l.status !== 'Rejected' && l.start_date.slice(0, 7) === startMonth
      );
      setSickLeaveUsed(usedSick);
      return usedSick;
    } catch { return false; }
  };

  const handleApplyLeave = async () => {
    if (!leaveStart || !leaveEnd || !leaveReason) { notify('error', 'Fill all leave fields'); return; }
    if (!isValidDate(leaveStart)) { notify('error', 'Start date must be YYYY-MM-DD'); return; }
    if (!isValidDate(leaveEnd)) { notify('error', 'End date must be YYYY-MM-DD'); return; }
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const start = new Date(leaveStart);
    const end = new Date(leaveEnd);
    if (start < today) { notify('error', 'Start date cannot be in the past'); return; }
    if (end < start) { notify('error', 'End date cannot be before start date'); return; }
    if (leaveType === 'Sick' && leaveStart !== leaveEnd) {
      notify('error', 'Sick leave can only be taken for 1 day. Start and End date must be the same.');
      return;
    }
    if (leaveType === 'Sick') {
      const alreadyUsed = await checkSickLeaveUsed();
      if (alreadyUsed) {
        notify('error', 'You have already used your Sick Leave this month. Only 1 Sick leave per month is allowed.');
        return;
      }
    }
    setLeaveLoading(true);
    try {
      await api.applyLeave(user.username, leaveType, leaveStart, leaveEnd, leaveReason);
      setLeaveStart(''); setLeaveEnd(''); setLeaveReason('');
      if (leaveType === 'Sick') setSickLeaveUsed(true);
      notify('success', 'Leave submitted!');
      loadData();
    } catch (err) {
      notify('error', err.message || 'Failed to apply leave');
    } finally { setLeaveLoading(false); }
  };

  // Admin Handlers
  const handleAddEmployee = async () => {
    if (!newEmployeeId || !newName || !newDept) { notify('error', 'Fill all required fields'); return; }
    if (!newEmail) { notify('error', 'Email ID is required.'); return; }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newEmail)) { notify('error', 'Please enter a valid email address.'); return; }
    setAddEmpLoading(true);
    setGeneratedCredentials(null);
    try {
      const actor = user ? { id: user.username, name: user.name, role: user.role } : null;
      const res = await api.addEmployee(newEmployeeId, newName, newDept, newEmail, newDesignation, actor);
      setNewEmployeeId(''); setNewName(''); setNewDept(''); setNewEmail(''); setNewDesignation('');
      setGeneratedCredentials({
        employee_id: res.generated_employee_id,
        password: res.generated_password
      });
      notify('success', 'Employee created! Check credentials below.');
      loadData();
    } catch (err) {
      notify('error', err.message || 'Failed to add employee');
    } finally { setAddEmpLoading(false); }
  };

  const handleRemoveEmployee = async (username) => {
    try {
      setLoading(true);
      const actor = user ? { id: user.username, name: user.name, role: user.role } : null;
      await api.removeEmployee(username, actor);
      notify('success', `Employee '${username}' removed`);
      loadData();
    } catch (err) {
      notify('error', err.message || 'Failed to remove');
    } finally { setLoading(false); }
  };

  const handleRestoreEmployee = async (username) => {
    try {
      setLoading(true);
      const actor = user ? { id: user.username, name: user.name, role: user.role } : null;
      await api.restoreEmployee(username, actor);
      notify('success', `Employee '${username}' restored`);
      loadData();
    } catch (err) {
      notify('error', err.message || 'Failed to restore');
    } finally { setLoading(false); }
  };

  const handleDecideLeave = async (leaveId, decision) => {
    const comment = adminComments[leaveId] || '';
    try {
      setLoading(true);
      const actor = user ? { id: user.username, name: user.name, role: user.role } : null;
      await api.approveLeave(leaveId, decision, comment, actor);
      notify('success', `Leave ${decision.toLowerCase()}!`);
      setAdminComments(prev => ({ ...prev, [leaveId]: '' }));
      loadData();
    } catch (err) {
      notify('error', err.message || 'Action failed');
    } finally { setLoading(false); }
  };

  // Profile
  const openProfileEdit = async () => {
    setProfileName(user.name || '');
    setProfileEmail(user.email || '');
    setProfileDesignation(user.designation || '');
    setProfileEditMode(true);
  };

  const saveProfile = async () => {
    if (!profileName) { notify('error', 'Name is required'); return; }
    setProfileSaving(true);
    setUser(prev => ({ ...prev, name: profileName, email: profileEmail, designation: profileDesignation }));
    setProfileEditMode(false);
    setProfileSaving(false);
    notify('success', 'Profile updated!');
  };

  // Management Create Admin
  const handleCreateAdmin = async () => {
    if (!newAdminUsername || !newAdminPassword || !newAdminName || !newAdminDept) {
      setCreateAdminError('Fill all required fields');
      return;
    }
    setCreateAdminLoading(true);
    setCreateAdminError('');
    try {
      const actor = user ? { id: user.username, name: user.name, role: user.role } : null;
      const res = await api.createAdmin(newAdminUsername, newAdminPassword, newAdminName, newAdminDept, newAdminEmail, newAdminDesignation, actor);
      setNewAdminUsername(''); setNewAdminPassword(''); setNewAdminName(''); setNewAdminDept('');
      setNewAdminEmail(''); setNewAdminDesignation('');
      setShowCreateAdminForm(false);
      notify('success', `Admin account '${res.user?.username || newAdminUsername}' created successfully!`);
      loadUsers();
    } catch (err) {
      setCreateAdminError(err.message || 'Failed to create admin');
    } finally { setCreateAdminLoading(false); }
  };

  // Today Status
  const getTodayStatus = () => {
    const todayStr = currentTime.toISOString().split('T')[0];
    const todayRec = attendance.find(r => r.date === todayStr);
    if (!todayRec) return { checkedIn: false, checkedOut: false, label: 'Not Checked In', color: colors.ERROR };
    if (todayRec.check_out) return { checkedIn: true, checkedOut: true, label: 'Checked Out', color: colors.BLUE_LIGHT, rec: todayRec };
    return { checkedIn: true, checkedOut: false, label: 'Checked In', color: colors.SUCCESS, rec: todayRec };
  };
  const todayStatus = getTodayStatus();

  const showAdminFeatures = user && (user.role === 'admin' || user.role === 'management');
  const showManagementFeatures = user && user.role === 'management';

  // Password strength for first login
  const firstLoginStrength = calcStrength(firstLoginNewPw);

  // ==============================================
  // ============= RENDER ========================
  // ==============================================

  if (screen === 'modules') {
    return (
      <ModuleSelectionScreen
        onSelectEmployee={() => { setLoginRole('employee'); setScreen('login'); }}
        onSelectAdmin={() => { setLoginRole('admin'); setScreen('login'); }}
        onSelectManagement={() => { setLoginRole('management'); setScreen('management_login'); }}
      />
    );
  }

  if (screen === 'login') {
    return (
      <>
        <LoginScreen
          title={loginRole === 'employee' ? 'Employee Login' : 'Admin Login'}
        subtitle={loginRole === 'employee' ? 'Welcome back, Employee' : 'Welcome back, Admin'}
        role={loginRole}
        loginRole={loginRole}
        onBack={() => { setScreen('modules'); setAuthError(''); setLoginMode('login'); }}
        username={loginUsername} setUsername={handleUsernameChange}
        password={loginPassword} setPassword={setLoginPassword}
        showPassword={showLoginPassword} setShowPassword={setShowLoginPassword}
        onLogin={handleLogin}
        loading={authLoading}
        error={authError}
        biometricAvailable={biometricAvailable}
        onBiometricLogin={handleBiometricLogin}
        biometricLoading={biometricLoading}
        mode={loginMode}
        onModeChange={(m) => { setLoginMode(m); setAuthError(''); setForgotEmail(''); setResetStep(1); }}
        showResetNewPassword={showResetNewPassword}
        setShowResetNewPassword={setShowResetNewPassword}
        showResetConfirmPassword={showResetConfirmPassword}
        setShowResetConfirmPassword={setShowResetConfirmPassword}
        showFirstLoginNewPw={showFirstLoginNewPw}
        setShowFirstLoginNewPw={setShowFirstLoginNewPw}
        showFirstLoginConfirmPw={showFirstLoginConfirmPw}
        setShowFirstLoginConfirmPw={setShowFirstLoginConfirmPw}
        modeProps={
          loginMode === 'first_login_reset' ? {
            user: firstLoginUser,
            newPw: firstLoginNewPw,
            onNewPwChange: (v) => { setFirstLoginNewPw(v); setPwStrength(calcStrength(v)); },
            confirmPw: firstLoginConfirmPw,
            onConfirmPwChange: setFirstLoginConfirmPw,
            strength: firstLoginStrength,
            strengthColor: STRENGTH_COLORS[firstLoginStrength],
            strengthLabel: STRENGTH_LABELS[firstLoginStrength],
            onSubmit: handleFirstLoginReset
          } : loginMode === 'forgot_password' ? {
            step: resetStep,
            email: forgotEmail,
            onEmailChange: setForgotEmail,
            onVerify: () => handleVerifyAccount(forgotEmail, loginRole, setForgotLoading, setAuthError),
            loading: forgotLoading,
            newPw: resetNewPassword,
            onNewPwChange: setResetNewPassword,
            confirmPw: resetConfirmPassword,
            onConfirmPwChange: setResetConfirmPassword,
            onReset: () => handleDirectResetPassword(loginRole, setForgotLoading, setAuthError, () => {
              setLoginMode('login'); setAuthError(''); setForgotEmail(''); setResetStep(1); setResetNewPassword(''); setResetConfirmPassword('');
              notify('success', 'Password updated successfully. You can now log in.');
            })
          } : null
        }
        />
        <Modal
          visible={showDeviceChangeModal}
          transparent={true}
          animationType="fade"
          onRequestClose={() => { setShowDeviceChangeModal(false); setDeviceChangeDetails(null); }}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Ionicons name="hardware-chip-outline" size={36} color={colors.BLUE} style={styles.modalIcon} />
                <Text style={styles.modalTitle}>New Device Detected</Text>
              </View>
              
              {deviceChangeDetails?.request_status ? (
                <View style={styles.modalStatusContainer}>
                  <Text style={styles.modalStatusText}>
                    You have a device change request with status: <Text style={{ fontWeight: 'bold', color: deviceChangeDetails.request_status === 'Rejected' ? colors.ERROR : colors.WARNING }}>{deviceChangeDetails.request_status}</Text>
                  </Text>
                  {deviceChangeDetails.request_status === 'Rejected' && deviceChangeDetails.admin_remarks && (
                    <View style={styles.adminRemarksBox}>
                      <Text style={styles.adminRemarksLabel}>Reason for rejection:</Text>
                      <Text style={styles.adminRemarksText}>{deviceChangeDetails.admin_remarks}</Text>
                    </View>
                  )}
                  {deviceChangeDetails.request_status !== 'Rejected' && (
                    <Text style={styles.modalStatusInstruction}>
                      Please wait for an admin to approve your request before you can log in from this new device.
                    </Text>
                  )}
                  {deviceChangeDetails.request_status === 'Rejected' && (
                    <Text style={[styles.modalStatusInstruction, { marginTop: 10 }]}>
                      You can submit a new request below.
                    </Text>
                  )}
                </View>
              ) : (
                <Text style={styles.modalSub}>
                  Your account is registered to another device. To log in from this new device, you must submit a request for admin approval.
                </Text>
              )}

              {(!deviceChangeDetails?.request_status || deviceChangeDetails?.request_status === 'Rejected') && (
                <View style={styles.modalForm}>
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Registered Device ID</Text>
                    <View style={[styles.modernField, styles.disabledField]}>
                      <Ionicons name="lock-closed-outline" size={16} color={colors.TEXT_LIGHT} />
                      <TextInput
                        style={[styles.modernInp, styles.disabledInp]}
                        value={deviceChangeDetails?.registered_device_id || ''}
                        editable={false}
                      />
                    </View>
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Current Device ID</Text>
                    <View style={[styles.modernField, styles.disabledField]}>
                      <Ionicons name="phone-portrait-outline" size={16} color={colors.TEXT_LIGHT} />
                      <TextInput
                        style={[styles.modernInp, styles.disabledInp]}
                        value={deviceChangeDetails?.current_device_id || ''}
                        editable={false}
                      />
                    </View>
                  </View>



                  <ModernButton
                    title="Submit Request"
                    onPress={handleDeviceChangeSubmit}
                    loading={deviceChangeLoading}
                    style={styles.modalSubmitBtn}
                  />
                </View>
              )}
              <ModernButton
                title={deviceChangeDetails?.request_status && deviceChangeDetails?.request_status !== 'Rejected' ? "Close" : "Cancel"}
                onPress={() => { setShowDeviceChangeModal(false); setDeviceChangeDetails(null); }}
                variant="outlined"
              />
            </View>
          </View>
        </Modal>


      </>
    );
  }

  if (screen === 'management_login') {
    return (
      <LoginScreen
        title="Management Portal"
        subtitle="Welcome back, Manager"
        role="management"
        onBack={() => { setScreen('modules'); setMgmtError(''); }}
        username={mgmtUsername} setUsername={setMgmtUsername}
        password={mgmtPassword} setPassword={setMgmtPassword}
        showPassword={showMgmtPassword} setShowPassword={setShowMgmtPassword}
        onLogin={handleManagementLogin}
        loading={mgmtLoading}
        error={mgmtError}
        biometricAvailable={false}
        mode={mgmtMode}
        onModeChange={(m) => { setMgmtMode(m); setMgmtError(''); setMgmtForgotEmail(''); setResetStep(1); }}
        showResetNewPassword={showResetNewPassword}
        setShowResetNewPassword={setShowResetNewPassword}
        showResetConfirmPassword={showResetConfirmPassword}
        setShowResetConfirmPassword={setShowResetConfirmPassword}
        showFirstLoginNewPw={showFirstLoginNewPw}
        setShowFirstLoginNewPw={setShowFirstLoginNewPw}
        showFirstLoginConfirmPw={showFirstLoginConfirmPw}
        setShowFirstLoginConfirmPw={setShowFirstLoginConfirmPw}
        modeProps={
          mgmtMode === 'forgot_password' ? {
            step: resetStep,
            email: mgmtForgotEmail,
            onEmailChange: setMgmtForgotEmail,
            onVerify: () => handleVerifyAccount(mgmtForgotEmail, 'management', setMgmtForgotLoading, setMgmtError),
            loading: mgmtForgotLoading,
            newPw: resetNewPassword,
            onNewPwChange: setResetNewPassword,
            confirmPw: resetConfirmPassword,
            onConfirmPwChange: setResetConfirmPassword,
            onReset: () => handleDirectResetPassword('management', setMgmtForgotLoading, setMgmtError, () => {
              setMgmtMode('login'); setMgmtError(''); setMgmtForgotEmail(''); setResetStep(1); setResetNewPassword(''); setResetConfirmPassword('');
              notify('success', 'Password updated successfully. You can now log in.');
            })
          } : null
        }
      />
    );
  }

  // ==============================================
  // ============= MAIN APP ======================
  // ==============================================
  const containerWidth = isTablet ? (user?.role === 'admin' || user?.role === 'management' ? layout.maxAdminWidth : layout.maxContentWidth) : '100%';

  return (
    <View style={styles.appOuter}>
      <StatusBar style="light" />
      <LinearGradient
        colors={['#3A4DFA', '#0A0BA4']}
        style={[styles.appWrap, { width: containerWidth }]}
      >
        {/* Top Bar */}
        <View style={styles.topBarGradient}>
          <View style={styles.topBarRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
              <Avatar name={user.name} size="small" backgroundColor={colors.WHITE} />
              <View style={{ marginLeft: spacing.md, flex: 1 }}>
                <Text style={styles.topName} numberOfLines={1}>{user.name}</Text>
                <Text style={styles.topRole}>{user.role.toUpperCase()} {user.department}</Text>
              </View>
            </View>
            <TouchableOpacity onPress={handleLogout} style={styles.logBtn}>
              <Ionicons name="log-out-outline" size={18} color={colors.WHITE} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Notifications */}
        {errorMsg ? (
          <View style={[styles.notifBadge, { backgroundColor: colors.ERROR_LIGHT, borderColor: colors.ERROR_BORDER }]}>
            <Ionicons name="alert-circle-outline" size={16} color={colors.ERROR} />
            <Text style={[styles.notifTxt, { color: colors.ERROR }]}>{errorMsg}</Text>
          </View>
        ) : null}
        {successMsg ? (
          <View style={[styles.notifBadge, { backgroundColor: colors.SUCCESS_LIGHT, borderColor: colors.SUCCESS_BORDER }]}>
            <Ionicons name="checkmark-circle-outline" size={16} color={colors.SUCCESS} />
            <Text style={[styles.notifTxt, { color: colors.TEXT_DARK }]}>{successMsg}</Text>
          </View>
        ) : null}

        {/* Content */}
        <View style={styles.contentArea}>
          {/* ===== EMPLOYEE VIEW ===== */}
          {user.role === 'employee' && (
            <>
              {activeTab === 'home' && (
                <ScrollView contentContainerStyle={styles.scrollPad} showsVerticalScrollIndicator={false}>
                  <AnimatedCard delay={0}>
                    <ModernCard variant="elevated" light={true} style={shadows.medium}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md }}>
                        <View>
                          <Text style={[typography.bodySmall, { color: colors.TEXT_MUTED }]}>Welcome back,</Text>
                          <Text style={[typography.h2, { marginVertical: 2 }]}>{user.name}</Text>
                        </View>
                        <StatusPill label={todayStatus.label} color={todayStatus.color} />
                      </View>
                      <View style={styles.quickStatsRow}>
                        <View style={[styles.quickStat, { backgroundColor: colors.SUCCESS_LIGHT }]}>
                          <Text style={[styles.quickStatVal, { color: colors.SUCCESS }]}>{attendance.filter(r => ['Present', 'Late', 'Half Day'].includes(r.status)).length}</Text>
                          <Text style={styles.quickStatLbl}>Present</Text>
                        </View>
                        <View style={[styles.quickStat, { backgroundColor: colors.WARNING_LIGHT }]}>
                          <Text style={[styles.quickStatVal, { color: colors.WARNING }]}>{attendance.filter(r => r.status === 'Late').length}</Text>
                          <Text style={styles.quickStatLbl}>Late</Text>
                        </View>
                        <View style={[styles.quickStat, { backgroundColor: colors.ERROR_LIGHT }]}>
                          <Text style={[styles.quickStatVal, { color: colors.ERROR }]}>{attendance.filter(r => r.status === 'Absent').length}</Text>
                          <Text style={styles.quickStatLbl}>Absent</Text>
                        </View>
                      </View>
                    </ModernCard>
                   </AnimatedCard>

                   <AnimatedCard delay={200}>
                     <ModernCard variant="elevated" light={true} style={shadows.light}>
                       <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md }}>
                         <Ionicons name="time-outline" size={18} color={colors.BLUE} />
                         <Text style={[typography.h3, { marginLeft: spacing.sm }]}>Recent Activity</Text>
                       </View>
                       {loading ? <ActivityIndicator color={colors.BLUE} style={{ marginVertical: 16 }} /> :
                         attendance.length === 0 ? (
                           <View style={{ alignItems: 'center', paddingVertical: spacing.xxl }}>
                             <Ionicons name="calendar-outline" size={40} color={colors.TEXT_LIGHT} />
                             <Text style={[typography.bodySmall, { marginTop: spacing.sm }]}>No records found.</Text>
                           </View>
                         ) : (
                           attendance.slice(0, 5).map((rec, i) => (
                             <View key={rec.id || i} style={[styles.historyRow, { borderBottomColor: colors.GRAY_LIGHT }]}>
                                <View style={{ flex: 1 }}>
                                  <Text style={styles.historyDate}>{formatDate(rec.check_in)}</Text>
                                  <Text style={typography.caption}>{formatTime(rec.check_in)} - {formatTime(rec.check_out)}</Text>
                                  {rec.note ? <Text style={typography.caption}>Note: {rec.note}</Text> : null}
                                </View>
                              </View>
                           ))
                         )
                       }
                     </ModernCard>
                   </AnimatedCard>
                 </ScrollView>
                )}

                {activeTab === 'punch' && (
                <ScrollView contentContainerStyle={styles.scrollPad} showsVerticalScrollIndicator={false}>
                  <AnimatedCard delay={0}>
                    <ModernCard variant="elevated" light={true} style={shadows.medium}>
                      <View style={{ alignItems: 'center', paddingVertical: spacing.lg }}>
                        <Text style={styles.clockTime}>{currentTime.toLocaleTimeString()}</Text>
                        <Text style={styles.clockDate}>
                          {currentTime.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                        </Text>
                      </View>
                    </ModernCard>
                  </AnimatedCard>

                  <AnimatedCard delay={100}>
                    <ModernCard variant="elevated" light={true} style={shadows.light}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md }}>
                        <Ionicons name="finger-print-outline" size={18} color={colors.BLUE} />
                        <Text style={[typography.h3, { marginLeft: spacing.sm }]}>Attendance</Text>
                      </View>

                      {!todayStatus.checkedIn ? (
                        <View>
                          <ModernInput
                            placeholder="Note (optional)"
                            value={checkInNote}
                            onChangeText={setCheckInNote}
                            multiline
                            style={{ marginBottom: spacing.md }}
                          />
                          <ModernButton title="CLOCK IN" onPress={handleCheckIn} loading={loading} variant="success" icon="arrow-forward" />
                        </View>
                      ) : !todayStatus.checkedOut ? (
                        <ModernButton title="CLOCK OUT" onPress={handleCheckOut} loading={loading} variant="error" icon="exit-outline" />
                      ) : (
                        <View style={{ alignItems: 'center', paddingVertical: spacing.xxxl }}>
                          <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: colors.SUCCESS_LIGHT, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md }}>
                            <Ionicons name="checkmark-circle" size={48} color={colors.SUCCESS} />
                          </View>
                          <Text style={typography.h3}>Shift Complete</Text>
                          <Text style={typography.bodySmall}>Great work today!</Text>
                        </View>
                      )}
                    </ModernCard>
                  </AnimatedCard>

                  <AnimatedCard delay={200}>
                    <ModernCard variant="elevated" light={true} style={shadows.light}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md }}>
                        <Ionicons name="location-outline" size={18} color={colors.BLUE} />
                        <Text style={[typography.h3, { marginLeft: spacing.sm }]}>Location</Text>
                      </View>
                      {locationStatus === 'fetching' && (
                        <View style={styles.locationRow}>
                          <ActivityIndicator size="small" color={colors.BLUE} />
                          <Text style={[typography.bodySmall, { marginLeft: spacing.sm }]}>Fetching GPS...</Text>
                        </View>
                      )}
                      {locationStatus === 'ok' && locationAddress && (
                        <View style={{ backgroundColor: colors.SUCCESS_LIGHT, padding: spacing.md, borderRadius: borderRadius.md, borderWidth: 1, borderColor: colors.SUCCESS_BORDER }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Ionicons name="location" size={16} color={colors.SUCCESS} />
                            <Text style={[typography.bodySmall, { marginLeft: spacing.sm, color: colors.SUCCESS, fontWeight: '700' }]}>GPS Acquired</Text>
                          </View>
                          <Text style={[typography.bodySmall, { marginTop: spacing.sm, color: colors.TEXT_DARK }]}>{locationAddress}</Text>
                        </View>
                      )}
                      {locationStatus === 'error' && (
                        <View style={styles.locationRow}>
                          <Ionicons name="warning-outline" size={16} color={colors.ERROR} />
                          <Text style={[typography.bodySmall, { marginLeft: spacing.sm, color: colors.ERROR }]}>Location permission denied</Text>
                        </View>
                      )}
                      {locationStatus === 'idle' && (
                        <Text style={typography.bodySmall}>Location will be captured on Clock In</Text>
                      )}
                    </ModernCard>
                  </AnimatedCard>
                </ScrollView>
              )}

              {activeTab === 'leave' && (
                <ScrollView contentContainerStyle={styles.scrollPad} showsVerticalScrollIndicator={false}>
                  <AnimatedCard delay={0}>
                    <ModernCard variant="elevated" light={true} style={shadows.light}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md }}>
                        <Ionicons name="calendar-outline" size={18} color={colors.BLUE} />
                        <Text style={[typography.h3, { marginLeft: spacing.sm }]}>Apply Leave</Text>
                      </View>
                      <View style={styles.typeSelector}>
                        {['Casual', 'Sick'].map(t => {
                          const isSickDisabled = t === 'Sick' && sickLeaveUsed;
                          return (
                            <TouchableOpacity
                              key={t}
                              style={[styles.typePill, leaveType === t && styles.typePillActive, isSickDisabled && { opacity: 0.4 }]}
                              onPress={() => { if (!isSickDisabled) setLeaveType(t); }}
                              disabled={isSickDisabled}
                            >
                              <Text style={[styles.typePillText, leaveType === t && styles.typePillTextActive]}>{t}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                      {sickLeaveUsed && (
                        <View style={[styles.warningBanner, { backgroundColor: colors.WARNING_LIGHT, borderColor: colors.WARNING_BORDER }]}>
                          <Ionicons name="warning-outline" size={16} color={colors.WARNING} />
                          <Text style={[typography.bodySmall, { marginLeft: spacing.sm, color: colors.WARNING }]}>Sick Leave Already Utilized</Text>
                        </View>
                      )}
                      <View style={styles.dateRow}>
                        <TouchableOpacity style={[styles.dateBtn, { flex: 1, marginRight: spacing.sm }]} onPress={() => openCalendar('start')}>
                          <Ionicons name="calendar-outline" size={16} color={colors.BLUE} />
                          <Text style={[styles.dateBtnText, !leaveStart && { color: colors.TEXT_LIGHT }]}>{leaveStart || 'Start Date'}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.dateBtn, { flex: 1, marginLeft: spacing.sm }]} onPress={() => openCalendar('end')}>
                          <Ionicons name="calendar-outline" size={16} color={colors.BLUE} />
                          <Text style={[styles.dateBtnText, !leaveEnd && { color: colors.TEXT_LIGHT }]}>{leaveEnd || 'End Date'}</Text>
                        </TouchableOpacity>
                      </View>
                      <CalendarPicker
                        show={showCalendar === 'start'}
                        target="start"
                        currentDate={leaveStart}
                        onSelect={(d) => { setLeaveStart(d); setShowCalendar(null); }}
                        onClose={() => setShowCalendar(null)}
                        calendarYear={calendarYear}
                        calendarMonth={calendarMonth}
                        onPrevMonth={calendarPrevMonth}
                        onNextMonth={calendarNextMonth}
                      />
                      <CalendarPicker
                        show={showCalendar === 'end'}
                        target="end"
                        currentDate={leaveEnd}
                        onSelect={(d) => { setLeaveEnd(d); setShowCalendar(null); }}
                        onClose={() => setShowCalendar(null)}
                        calendarYear={calendarYear}
                        calendarMonth={calendarMonth}
                        onPrevMonth={calendarPrevMonth}
                        onNextMonth={calendarNextMonth}
                      />
                      <ModernInput
                        placeholder="Reason for leave"
                        value={leaveReason}
                        onChangeText={setLeaveReason}
                        multiline
                        style={{ marginBottom: spacing.md }}
                      />
                      <ModernButton title="Submit Request" onPress={handleApplyLeave} loading={leaveLoading} icon="send" />
                    </ModernCard>
                  </AnimatedCard>

                  <AnimatedCard delay={100}>
                    <ModernCard variant="elevated" light={true} style={shadows.light}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md }}>
                        <Ionicons name="list-outline" size={18} color={colors.BLUE} />
                        <Text style={[typography.h3, { marginLeft: spacing.sm }]}>Leave History</Text>
                      </View>
                      {loading ? <ActivityIndicator color={colors.BLUE} style={{ marginVertical: 16 }} /> :
                        leaves.length === 0 ? (
                          <View style={{ alignItems: 'center', paddingVertical: spacing.xxl }}>
                            <Ionicons name="calendar-outline" size={40} color={colors.TEXT_LIGHT} />
                            <Text style={[typography.bodySmall, { marginTop: spacing.sm }]}>No leaves applied.</Text>
                          </View>
                        ) : (
                          leaves.map((l, i) => (
                            <View key={l.id || i} style={[styles.leaveCard, { marginBottom: spacing.md }]}>
                              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                                <Text style={[typography.h3, { fontSize: 14 }]}>{l.type} Leave</Text>
                                <ModernBadge label={l.status} variant={l.status === 'Approved' ? 'success' : l.status === 'Pending' ? 'warning' : 'error'} />
                              </View>
                              <Text style={typography.bodySmall}>{l.start_date} → {l.end_date}</Text>
                              <Text style={[typography.bodySmall, { color: colors.TEXT_MUTED, marginTop: 2 }]}>Reason: {l.reason}</Text>
                              {l.admin_comment ? <Text style={[typography.caption, { color: colors.BLUE, marginTop: 4 }]}>Admin: {l.admin_comment}</Text> : null}
                              {l.approvedBy && (
                                <View style={[styles.approvalBox, { backgroundColor: colors.SUCCESS_LIGHT, borderColor: colors.SUCCESS_BORDER }]}>
                                  <Text style={[typography.caption, { color: colors.SUCCESS }]}>Approved by {l.approvedBy.name} ({l.approvedBy.role})</Text>
                                </View>
                              )}
                              {l.rejectedBy && (
                                <View style={[styles.approvalBox, { backgroundColor: colors.ERROR_LIGHT, borderColor: colors.ERROR_BORDER }]}>
                                  <Text style={[typography.caption, { color: colors.ERROR }]}>Rejected by {l.rejectedBy.name} ({l.rejectedBy.role})</Text>
                                </View>
                              )}
                            </View>
                          ))
                        )
                      }
                    </ModernCard>
                  </AnimatedCard>
                </ScrollView>
               )}

               {activeTab === 'payroll' && user.role === 'employee' && (
                <EmployeePayrollScreen user={user} currentMonth={payrollMonth} />
              )}

              {activeTab === 'profile' && (
                <ScrollView contentContainerStyle={styles.scrollPad} showsVerticalScrollIndicator={false}>
                  <AnimatedCard delay={0}>
                    <ModernCard variant="elevated" light={true} style={shadows.medium}>
                      <View style={{ alignItems: 'center', marginBottom: spacing.lg }}>
                        <Avatar name={user.name} size="large" backgroundColor={colors.BLUE} />
                        <Text style={[typography.h2, { marginTop: spacing.md }]}>{user.name}</Text>
                        <Text style={[typography.bodySmall, { color: colors.TEXT_MUTED }]}>Employee ID: {user.username}</Text>
                      </View>

                      {profileEditMode ? (
                        <View>
                          <ModernInput label="Name" value={profileName} onChangeText={setProfileName} />
                          <ModernInput label="Email" value={profileEmail} onChangeText={setProfileEmail} keyboardType="email-address" />
                          <ModernInput label="Designation" value={profileDesignation} onChangeText={setProfileDesignation} />
                          <View style={styles.buttonRow}>
                            <ModernButton title="Cancel" onPress={() => setProfileEditMode(false)} variant="outline" style={{ flex: 1, marginRight: spacing.sm }} />
                            <ModernButton title="Save" onPress={saveProfile} loading={profileSaving} style={{ flex: 1, marginLeft: spacing.sm }} />
                          </View>
                        </View>
                      ) : (
                        <View>
                          {[
                            { l: 'Department', v: user.department },
                            { l: 'Role', v: user.role.toUpperCase() },
                            { l: 'Email', v: user.email },
                            { l: 'Designation', v: user.designation },
                          ].map((item, i) => (
                            <View key={i} style={[styles.profileRow, { borderBottomColor: colors.GRAY_LIGHT }]}>
                              <Text style={styles.profileLbl}>{item.l}</Text>
                              <Text style={styles.profileVal}>{item.v}</Text>
                            </View>
                          ))}
                          <ModernButton title="Edit Profile" onPress={openProfileEdit} icon="create-outline" style={{ marginTop: spacing.md }} />
                        </View>
                      )}
                    </ModernCard>
                  </AnimatedCard>
                </ScrollView>
              )}

              {/* Employee Tab Bar */}
              <View style={styles.modernTabBar}>
                {[
                  { k: 'home', i: 'home-outline' },
                  { k: 'punch', i: 'finger-print-outline' },
                  { k: 'leave', i: 'calendar-outline' },
                  { k: 'payroll', i: 'cash-outline' },
                  { k: 'profile', i: 'person-outline' },
                ].map(t => (
                  <TouchableOpacity
                    key={t.k}
                    style={[styles.modernTabItem, activeTab === t.k && styles.modernTabItemActive]}
                    onPress={() => setActiveTab(t.k)}
                  >
                    <View style={{ alignItems: 'center' }}>
                      <Ionicons name={t.i} size={20} color={activeTab === t.k ? colors.BLUE : colors.TEXT_LIGHT} />
                      <Text style={[styles.modernTabLabel, activeTab === t.k && styles.modernTabLabelActive]}>
                        {t.k === 'logs' ? 'Logs' : t.k.charAt(0).toUpperCase() + t.k.slice(1)}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          {/* ===== ADMIN / MANAGEMENT VIEW ===== */}
          {(user.role === 'admin' || user.role === 'management') && (
            <>
              {activeTab === 'dashboard' && (
                <ScrollView contentContainerStyle={styles.scrollPad} showsVerticalScrollIndicator={false}>
                  {/* Dashboard Header */}
                  <AnimatedCard delay={0}>
                    <View style={styles.dashHeaderCard}>
                      <View style={styles.dashHeaderRow}>
                        <View style={styles.dashHeaderIcon}>
                          <Ionicons name="bar-chart" size={28} color={colors.WHITE} />
                        </View>
                        <View style={{ flex: 1, marginLeft: spacing.md }}>
                          <Text style={styles.dashHeaderTitle}>Attendance Dashboard</Text>
                          <Text style={styles.dashHeaderSub}>{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</Text>
                        </View>
                        <TouchableOpacity onPress={loadDashboard} style={styles.dashRefreshBtn}>
                          <Ionicons name="refresh" size={20} color={colors.WHITE} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </AnimatedCard>

                  {/* Filters Card with Action Buttons */}
                  <AnimatedCard delay={80}>
                    <ModernCard variant="elevated" light={true} style={styles.dashFilterCard}>
                      <View style={styles.sectionHeaderRow}>
                        <Ionicons name="filter-outline" size={18} color={colors.BLUE} />
                        <Text style={styles.sectionTitle}>Filters</Text>
                      </View>
                      <View style={styles.filterGrid}>
                        <View style={styles.filterHalf}>
                          <Text style={styles.filterLabel}>Select Date</Text>
                          <TouchableOpacity style={styles.dateBtn} onPress={() => openCalendar('dashboard')}>
                            <Ionicons name="calendar-outline" size={16} color={colors.BLUE} />
                            <Text style={[styles.dateBtnText, !filtDate && { color: colors.TEXT_LIGHT }]}>{filtDate || 'Select Date'}</Text>
                          </TouchableOpacity>
                        </View>
                        <View style={styles.filterHalf}>
                          <Text style={styles.filterLabel}>Employee ID</Text>
                          <ModernInput icon="person-outline" placeholder="Employee ID" value={filtEmployeeId} onChangeText={setFiltEmployeeId} />
                        </View>
                      </View>
                      <AdminCalendarPicker show={showCalendar === 'dashboard'} target="dashboard" currentDate={filtDate} onSelect={(d) => { setFiltDate(d); setShowCalendar(null); setFiltStartDate(''); setFiltEndDate(''); }} onClose={() => setShowCalendar(null)} calendarYear={calendarYear} calendarMonth={calendarMonth} onPrevMonth={calendarPrevMonth} onNextMonth={calendarNextMonth} />
                      <Text style={[styles.orTextSmall, { marginTop: spacing.sm }]}>Or select Date Range:</Text>
                      <View style={styles.filterGrid}>
                        <View style={styles.filterHalf}>
                          <TouchableOpacity style={styles.dateBtn} onPress={() => openCalendar('startRange')}>
                            <Ionicons name="calendar-outline" size={16} color={colors.BLUE} />
                            <Text style={[styles.dateBtnText, !filtStartDate && { color: colors.TEXT_LIGHT }]}>{filtStartDate || 'Start Date'}</Text>
                          </TouchableOpacity>
                        </View>
                        <View style={styles.filterHalf}>
                          <TouchableOpacity style={styles.dateBtn} onPress={() => openCalendar('endRange')}>
                            <Ionicons name="calendar-outline" size={16} color={colors.BLUE} />
                            <Text style={[styles.dateBtnText, !filtEndDate && { color: colors.TEXT_LIGHT }]}>{filtEndDate || 'End Date'}</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                      <AdminCalendarPicker show={showCalendar === 'startRange'} target="startRange" currentDate={filtStartDate} onSelect={(d) => { setFiltStartDate(d); setShowCalendar(null); setFiltDate(''); }} onClose={() => setShowCalendar(null)} calendarYear={calendarYear} calendarMonth={calendarMonth} onPrevMonth={calendarPrevMonth} onNextMonth={calendarNextMonth} />
                      <AdminCalendarPicker show={showCalendar === 'endRange'} target="endRange" currentDate={filtEndDate} onSelect={(d) => { setFiltEndDate(d); setShowCalendar(null); }} onClose={() => setShowCalendar(null)} calendarYear={calendarYear} calendarMonth={calendarMonth} onPrevMonth={calendarPrevMonth} onNextMonth={calendarNextMonth} />
                      <ModernInput icon="business-outline" placeholder="Department" value={filtDepartment} onChangeText={setFiltDepartment} />
                      <View style={styles.actionBtnColumn}>
                        <View style={styles.actionBtnRow}>
                          <TouchableOpacity style={styles.applyBtn} onPress={loadDashboard} disabled={dashboardLoading}>
                            <View style={styles.applyBtnInner}>
                              <Ionicons name="filter-outline" size={16} color={colors.WHITE} />
                              <Text style={styles.applyBtnText}>Apply Filters</Text>
                            </View>
                          </TouchableOpacity>
                          <TouchableOpacity style={styles.resetBtn} onPress={() => {
                            const today = new Date().toISOString().slice(0, 10);
                            setFiltDate(today); setFiltStartDate(''); setFiltEndDate('');
                            setFiltDepartment(''); setFiltEmployeeId('');
                            loadDashboardWithDate(today, '', '', '', '');
                          }}>
                            <Ionicons name="refresh-outline" size={16} color={colors.TEXT_MUTED} />
                            <Text style={styles.resetBtnText}>Reset</Text>
                          </TouchableOpacity>
                        </View>
                        <ModernButton title="Export to Excel" onPress={handleExport} loading={exporting} variant="success" icon="download-outline" size="small" style={styles.exportBtnFull} />
                      </View>
                    </ModernCard>
                  </AnimatedCard>

                  {/* Summary Stats */}
                  {dashboardSummary && (
                    <AnimatedCard delay={160}>
                      <ModernCard variant="elevated" light={true} style={shadows.light}>
                        <View style={styles.sectionHeaderRow}>
                          <Ionicons name="stats-chart-outline" size={18} color={colors.BLUE} />
                          <Text style={styles.sectionTitle}>Summary Stats</Text>
                        </View>
                        <View style={styles.statGrid}>
                          <View style={[styles.statItem, { backgroundColor: `${colors.BLUE}10` }]}>
                            <Ionicons name="people-outline" size={24} color={colors.BLUE} />
                            <Text style={[styles.statNumber, { color: colors.BLUE }]}>{dashboardSummary.total}</Text>
                            <Text style={styles.statLabelSmall}>Total</Text>
                          </View>
                          <View style={[styles.statItem, { backgroundColor: `${colors.SUCCESS}15` }]}>
                            <Ionicons name="checkmark-circle-outline" size={24} color={colors.SUCCESS} />
                            <Text style={[styles.statNumber, { color: colors.SUCCESS }]}>{dashboardSummary.present}</Text>
                            <Text style={styles.statLabelSmall}>Present</Text>
                          </View>
                          <View style={[styles.statItem, { backgroundColor: `${colors.ERROR}15` }]}>
                            <Ionicons name="close-circle-outline" size={24} color={colors.ERROR} />
                            <Text style={[styles.statNumber, { color: colors.ERROR }]}>{dashboardSummary.absent || 0}</Text>
                            <Text style={styles.statLabelSmall}>Absent</Text>
                          </View>
                          <View style={[styles.statItem, { backgroundColor: `${colors.WARNING}15` }]}>
                            <Ionicons name="alert-circle-outline" size={24} color={colors.WARNING} />
                            <Text style={[styles.statNumber, { color: colors.WARNING }]}>{dashboardSummary.late}</Text>
                            <Text style={styles.statLabelSmall}>Late</Text>
                          </View>
                          <View style={[styles.statItem, { backgroundColor: `${colors.ORANGE}15` }]}>
                            <Ionicons name="time-outline" size={24} color={colors.ORANGE} />
                            <Text style={[styles.statNumber, { color: colors.ORANGE }]}>{dashboardSummary.half_day || 0}</Text>
                            <Text style={styles.statLabelSmall}>Half Day</Text>
                          </View>
                          <View style={[styles.statItem, { backgroundColor: `${colors.BLUE_LIGHT}15` }]}>
                            <Ionicons name="location-outline" size={24} color={colors.BLUE_LIGHT} />
                            <Text style={[styles.statNumber, { color: colors.BLUE_LIGHT }]}>{dashboardSummary.active || 0}</Text>
                            <Text style={styles.statLabelSmall}>Active</Text>
                          </View>
                        </View>
                      </ModernCard>
                    </AnimatedCard>
                  )}

                  {/* Records */}
                  <AnimatedCard delay={240}>
                    <ModernCard variant="elevated" light={true} style={shadows.light}>
                      <View style={styles.sectionHeaderRow}>
                        <Ionicons name="list-outline" size={18} color={colors.BLUE} />
                        <Text style={styles.sectionTitle}>Attendance Records</Text>
                      </View>
                      {dashboardLoading ? <ActivityIndicator color={colors.BLUE} style={{ marginVertical: 16 }} /> :
                        dashboardRecords.length === 0 ? (
                          <View style={{ alignItems: 'center', paddingVertical: spacing.xxl }}>
                            <Ionicons name="document-outline" size={40} color={colors.TEXT_LIGHT} />
                            <Text style={[typography.bodySmall, { marginTop: spacing.sm }]}>No records found.</Text>
                          </View>
                        ) : (
                          dashboardRecords.map((rec, i) => (
                            <View key={rec.id || i} style={styles.recordRow}>
                              <View style={styles.recordAvatar}>
                                <Text style={styles.recordAvatarText}>{(rec.employee_name || rec.employee_id || '?').charAt(0).toUpperCase()}</Text>
                              </View>
                              <View style={{ flex: 1, marginLeft: spacing.md }}>
                                <Text style={styles.recordName}>{rec.employee_name || rec.employee_id}</Text>
                                <Text style={styles.recordMeta}>
                                  {rec.date} | {formatTime(rec.check_in)} - {formatTime(rec.check_out)}
                                </Text>
                                {rec.department ? <Text style={styles.recordDept}>{rec.department}</Text> : null}
                              </View>
                              <ModernBadge
                                label={rec.status}
                                variant={rec.status === 'Present' ? 'success' : rec.status === 'Late' || rec.status === 'Half Day' ? 'warning' : 'default'}
                              />
                            </View>
                          ))
                        )
                      }
                    </ModernCard>
                  </AnimatedCard>
                </ScrollView>
              )}

              {activeTab === 'directory' && (
                <ScrollView contentContainerStyle={styles.scrollPad} showsVerticalScrollIndicator={false}>
                  {/* Directory Header */}
                  <AnimatedCard delay={0}>
                    <View style={styles.dashHeaderCard}>
                      <View style={styles.dashHeaderRow}>
                        <View style={styles.dashHeaderIcon}>
                          <Ionicons name="location" size={28} color={colors.WHITE} />
                        </View>
                        <View style={{ flex: 1, marginLeft: spacing.md }}>
                          <Text style={styles.dashHeaderTitle}>Directory</Text>
                          <Text style={styles.dashHeaderSub}>Configure office location & geofencing</Text>
                        </View>
                      </View>
                    </View>
                  </AnimatedCard>

                  <AnimatedCard delay={80}>
                    <ModernCard variant="elevated" light={true} style={shadows.light}>
                      <View style={styles.sectionHeaderRow}>
                        <Ionicons name="location-outline" size={18} color={colors.BLUE} />
                        <Text style={styles.sectionTitle}>Office Location Settings</Text>
                      </View>
                      {officeSettings?.geofence_enabled && (
                        <View style={styles.geoActiveBanner}>
                          <View style={styles.geoActiveRow}>
                            <Ionicons name="shield-checkmark" size={20} color={colors.SUCCESS} />
                            <Text style={styles.geoActiveText}>Geofencing ACTIVE</Text>
                          </View>
                          <Text style={styles.geoDetail}>Radius: {officeSettings.radius_meters}m | LAT: {officeSettings.latitude} | LNG: {officeSettings.longitude}</Text>
                          {officeSettings.wifi_ssid ? <Text style={styles.geoDetail}>WiFi: {officeSettings.wifi_ssid}</Text> : null}
                          <Text style={styles.geoDetail}>Office Hours: {officeSettings.start_time || '09:30'} – {officeSettings.end_time || '17:30'}</Text>
                        </View>
                      )}
                      <View style={styles.inputGroup}>
                        <ModernInput label="Office Name" value={offName} onChangeText={setOffName} />
                      </View>
                      <View style={styles.filterGrid}>
                        <View style={styles.filterHalf}>
                          <ModernInput label="Latitude" value={offLat} onChangeText={setOffLat} keyboardType="numeric" icon="map-outline" />
                        </View>
                        <View style={styles.filterHalf}>
                          <ModernInput label="Longitude" value={offLng} onChangeText={setOffLng} keyboardType="numeric" icon="map-outline" />
                        </View>
                      </View>
                      <View style={styles.filterGrid}>
                        <View style={styles.filterHalf}>
                          <ModernInput label="Radius (meters)" value={offRadius} onChangeText={setOffRadius} keyboardType="numeric" icon="resize" />
                        </View>
                        <View style={styles.filterHalf}>
                          <ModernInput label="WiFi SSID (optional)" value={offSsid} onChangeText={setOffSsid} icon="wifi-outline" />
                        </View>
                      </View>
                      <View style={styles.filterGrid}>
                        <View style={styles.filterHalf}>
                          <TouchableOpacity style={styles.timeSelectorTrigger} onPress={() => { setTimePickerTarget('start'); setShowTimePicker(true); }}>
                            <Ionicons name="time-outline" size={18} color={colors.BLUE} />
                            <Text style={styles.timeSelectorLabel}>Start Time</Text>
                            <Text style={styles.timeSelectorValue}>{offStartTime || '09:30'}</Text>
                          </TouchableOpacity>
                        </View>
                        <View style={styles.filterHalf}>
                          <TouchableOpacity style={styles.timeSelectorTrigger} onPress={() => { setTimePickerTarget('end'); setShowTimePicker(true); }}>
                            <Ionicons name="time-outline" size={18} color={colors.BLUE} />
                            <Text style={styles.timeSelectorLabel}>End Time</Text>
                            <Text style={styles.timeSelectorValue}>{offEndTime || '17:30'}</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                        <View style={styles.dirBtnRow}>
                          <ModernButton title="Use My Location" onPress={handleUseMyLocation} loading={offFetching} variant="primary" icon="locate" size="small" style={styles.dirBtnLeft} />
                          <ModernButton title="Save & Activate" onPress={handleSaveOfficeSettings} loading={officeSettingsLoading} icon="checkmark-circle" size="small" style={styles.dirBtnRight} />
                        </View>
                    </ModernCard>
                  </AnimatedCard>
                </ScrollView>
              )}

              {activeTab === 'users' && (
                <ScrollView contentContainerStyle={styles.scrollPad} showsVerticalScrollIndicator={false}>
                  {showManagementFeatures && (
                    <AnimatedCard delay={0}>
                      <ModernCard variant="elevated" light={true} style={[shadows.medium, { paddingBottom: 24 }]}>
                        {/* Card Header */}
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
                          <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: `${colors.BLUE}15`, alignItems: 'center', justifyContent: 'center', marginRight: 10 }}>
                            <Ionicons name="person-add-outline" size={18} color={colors.BLUE} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={[typography.h3, { fontSize: 15, fontWeight: '700' }]}>Create Admin Account</Text>
                            <Text style={[typography.caption, { color: colors.TEXT_MUTED, marginTop: 1 }]}>Add a new administrator to the system</Text>
                          </View>
                        </View>

                        {!showCreateAdminForm ? (
                          /* Collapsed — single outline trigger button */
                          <TouchableOpacity
                            style={styles.createAdminTriggerBtn}
                            onPress={() => setShowCreateAdminForm(true)}
                          >
                            <Ionicons name="add-circle-outline" size={18} color={colors.BLUE} style={{ marginRight: 8 }} />
                            <Text numberOfLines={1} style={styles.createAdminTriggerText}>Create New Admin</Text>
                          </TouchableOpacity>
                        ) : (
                          /* Expanded form */
                          <View>
                            {/* Required fields */}
                            <ModernInput placeholder="Admin Username *" value={newAdminUsername} onChangeText={setNewAdminUsername} autoCapitalize="none" icon="person-outline" />
                            <ModernInput placeholder="Password *" value={newAdminPassword} onChangeText={setNewAdminPassword} secureTextEntry icon="lock-closed-outline" />
                            <ModernInput placeholder="Full Name *" value={newAdminName} onChangeText={setNewAdminName} icon="text-outline" />
                            <ModernInput placeholder="Department *" value={newAdminDept} onChangeText={setNewAdminDept} icon="business-outline" />

                            {/* Optional fields row */}
                            <View style={{ flexDirection: 'row', marginHorizontal: -4 }}>
                              <View style={{ flex: 1, paddingHorizontal: 4 }}>
                                <ModernInput placeholder="Email (optional)" value={newAdminEmail} onChangeText={setNewAdminEmail} keyboardType="email-address" icon="mail-outline" />
                              </View>
                              <View style={{ flex: 1, paddingHorizontal: 4 }}>
                                <ModernInput placeholder="Designation" value={newAdminDesignation} onChangeText={setNewAdminDesignation} icon="briefcase-outline" />
                              </View>
                            </View>

                            {/* Error */}
                            {createAdminError ? (
                              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.ERROR_LIGHT, borderWidth: 1, borderColor: colors.ERROR_BORDER, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 16 }}>
                                <Ionicons name="alert-circle-outline" size={15} color={colors.ERROR} style={{ marginRight: 6 }} />
                                <Text style={{ color: colors.ERROR, fontSize: 13, fontWeight: '600', flex: 1 }}>{createAdminError}</Text>
                              </View>
                            ) : null}

                            {/* Primary CTA */}
                            <View style={{ marginTop: 24 }}>
                              <TouchableOpacity
                                style={[styles.createAdminCTA, createAdminLoading && { opacity: 0.7 }]}
                                onPress={handleCreateAdmin}
                                disabled={createAdminLoading}
                                activeOpacity={0.85}
                              >
                                {createAdminLoading ? (
                                  <ActivityIndicator color={colors.WHITE} size="small" />
                                ) : (
                                  <>
                                    <Ionicons name="person-add" size={18} color={colors.WHITE} style={{ marginRight: 8 }} />
                                    <Text numberOfLines={1} style={styles.createAdminCTAText}>Create Admin Account</Text>
                                  </>
                                )}
                              </TouchableOpacity>

                              {/* Cancel link */}
                              <TouchableOpacity
                                style={styles.createAdminCancelLink}
                                onPress={() => setShowCreateAdminForm(false)}
                              >
                                <Text style={styles.createAdminCancelText}>Cancel</Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        )}
                      </ModernCard>
                    </AnimatedCard>
                  )}

                  <AnimatedCard delay={100}>
                    <ModernCard variant="elevated" light={true} style={shadows.light}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md }}>
                        <Ionicons name="people-outline" size={18} color={colors.BLUE} />
                        <Text style={[typography.h3, { marginLeft: spacing.sm }]}>Add Employee</Text>
                      </View>
                      <ModernInput placeholder="Employee ID *" value={newEmployeeId} onChangeText={setNewEmployeeId} autoCapitalize="none" />
                      <ModernInput placeholder="Full Name *" value={newName} onChangeText={setNewName} />
                      <ModernInput placeholder="Department *" value={newDept} onChangeText={setNewDept} />
                      <View style={styles.filterGrid}>
                        <View style={{ width: '50%', paddingHorizontal: spacing.xs }}>
                          <ModernInput placeholder="Email ID *" value={newEmail} onChangeText={setNewEmail} keyboardType="email-address" />
                        </View>
                        <View style={{ width: '50%', paddingHorizontal: spacing.xs }}>
                          <ModernInput placeholder="Designation" value={newDesignation} onChangeText={setNewDesignation} />
                        </View>
                      </View>
                      <ModernButton title="Register Employee" onPress={handleAddEmployee} loading={addEmpLoading} icon="person-add" />
                      {generatedCredentials && (
                        <View style={[styles.infoBox, { backgroundColor: colors.SUCCESS_LIGHT, borderColor: colors.SUCCESS_BORDER, marginTop: spacing.md }]}>
                          <Text style={[typography.bodySmall, { color: colors.SUCCESS, fontWeight: '700', marginBottom: spacing.xs }]}>✅ Employee Created</Text>
                          <Text style={typography.bodySmall}>Employee ID: <Text style={{ fontWeight: '700' }}>{generatedCredentials.employee_id}</Text></Text>
                          <Text style={typography.bodySmall}>Password: <Text style={{ fontWeight: '700' }}>{generatedCredentials.password}</Text></Text>
                          <Text style={[typography.caption, { color: colors.TEXT_LIGHT }]}>Share these credentials. Password must be reset on first login.</Text>
                        </View>
                      )}
                    </ModernCard>
                  </AnimatedCard>

                  <View style={styles.typeSelector}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      <TouchableOpacity style={[styles.typePill, userMgmtTab === 'active' && styles.typePillActive]} onPress={() => { setUserMgmtTab('active'); loadUsers('active'); }}>
                        <Text style={[styles.typePillText, userMgmtTab === 'active' && styles.typePillTextActive]}>Active Users</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.typePill, userMgmtTab === 'removed' && styles.typePillActive]} onPress={() => { setUserMgmtTab('removed'); loadUsers('removed'); }}>
                        <Text style={[styles.typePillText, userMgmtTab === 'removed' && styles.typePillTextActive]}>Removed Users</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.typePill, userMgmtTab === 'device_requests_pending' && styles.typePillActive]} onPress={() => { setUserMgmtTab('device_requests_pending'); loadDeviceRequests('Pending'); }}>
                        <Text style={[styles.typePillText, userMgmtTab === 'device_requests_pending' && styles.typePillTextActive]}>Device Requests</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.typePill, userMgmtTab === 'device_requests_history' && styles.typePillActive]} onPress={() => { setUserMgmtTab('device_requests_history'); loadDeviceRequests('Processed'); }}>
                        <Text style={[styles.typePillText, userMgmtTab === 'device_requests_history' && styles.typePillTextActive]}>Device History</Text>
                      </TouchableOpacity>
                    </ScrollView>
                  </View>

                  {loading ? <ActivityIndicator color={colors.BLUE} style={{ marginVertical: 16 }} /> : 
                  
                  userMgmtTab === 'device_requests_pending' || userMgmtTab === 'device_requests_history' ? (
                    deviceRequests.length === 0 ? (
                      <View style={{ alignItems: 'center', paddingVertical: spacing.xxl }}>
                        <Ionicons name="hardware-chip-outline" size={40} color={colors.TEXT_LIGHT} />
                        <Text style={[typography.bodySmall, { marginTop: spacing.sm }]}>
                          {userMgmtTab === 'device_requests_pending' ? 'No pending device requests.' : 'No device history found.'}
                        </Text>
                      </View>
                    ) : (
                      deviceRequests.map((req, i) => (
                        <ModernCard key={req.id || i} variant="elevated" light={true} style={shadows.light}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
                            <Ionicons name="phone-portrait-outline" size={24} color={colors.BLUE} />
                            <View style={{ flex: 1, marginLeft: spacing.md }}>
                              <Text style={[typography.body, { fontWeight: '700' }]}>{req.employee_name} ({req.employee})</Text>
                              <Text style={typography.caption}>Requested: {new Date(req.requested_at).toLocaleDateString()}</Text>
                            </View>
                            <ModernBadge label={req.status} variant={req.status === 'Pending' ? 'warning' : req.status === 'Approved' ? 'success' : 'error'} />
                          </View>
                          <View style={{ backgroundColor: '#f9fafb', padding: 8, borderRadius: 6, marginBottom: 10 }}>
                            <Text style={[typography.caption, { color: colors.TEXT_LIGHT }]}><Text style={{ fontWeight: '600' }}>Old Device:</Text> {req.old_device_id || 'None'}</Text>
                            <Text style={[typography.caption, { color: colors.TEXT_LIGHT }]}><Text style={{ fontWeight: '600' }}>New Device:</Text> {req.new_device_id}</Text>
                          </View>
                          
                          {req.status === 'Rejected' && req.admin_remarks && (
                            <View style={{ backgroundColor: colors.ERROR_LIGHT, padding: 8, borderRadius: 6, marginBottom: 10, borderWidth: 1, borderColor: colors.ERROR_BORDER }}>
                              <Text style={[typography.caption, { color: colors.ERROR }]}><Text style={{ fontWeight: '600' }}>Rejection Reason:</Text> {req.admin_remarks}</Text>
                            </View>
                          )}
                          
                          {(req.status === 'Approved' || req.status === 'Rejected') && req.reviewed_by && (
                            <Text style={[typography.caption, { color: colors.TEXT_MUTED, fontStyle: 'italic', marginBottom: 5 }]}>
                              Reviewed by {req.reviewed_by} on {req.reviewed_at ? new Date(req.reviewed_at).toLocaleDateString() : ''}
                            </Text>
                          )}

                          {req.status === 'Pending' && (
                            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 5 }}>
                              <TouchableOpacity onPress={() => handleRejectDeviceRequest(req.id)} style={{ padding: 8, marginRight: 10 }}>
                                <Text style={[typography.bodySmall, { color: colors.ERROR, fontWeight: '700' }]}>Reject</Text>
                              </TouchableOpacity>
                              <TouchableOpacity onPress={() => handleApproveDeviceRequest(req.id)} style={{ padding: 8, backgroundColor: colors.SUCCESS_LIGHT, borderRadius: 6 }}>
                                <Text style={[typography.bodySmall, { color: colors.SUCCESS, fontWeight: '700' }]}>Approve</Text>
                              </TouchableOpacity>
                            </View>
                          )}
                        </ModernCard>
                      ))
                    )
                  ) : (
                    employees.length === 0 ? (
                      <View style={{ alignItems: 'center', paddingVertical: spacing.xxl }}>
                        <Ionicons name="people-outline" size={40} color={colors.TEXT_LIGHT} />
                        <Text style={[typography.bodySmall, { marginTop: spacing.sm }]}>No employees found.</Text>
                      </View>
                    ) : (
                      employees.map((emp, i) => (
                        <ModernCard key={emp.id || i} variant="elevated" light={true} style={shadows.light}>
                          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Avatar name={emp.name} size="medium" />
                            <View style={{ flex: 1, marginLeft: spacing.md }}>
                              <Text style={[typography.body, { fontWeight: '700' }]}>{emp.name}</Text>
                              <Text style={typography.bodySmall}>{emp.department} {emp.employee_id ? `• ${emp.employee_id}` : ''}</Text>
                              {emp.designation ? <Text style={[typography.caption, { color: colors.TEXT_LIGHT }]}>{emp.designation}</Text> : null}
                            </View>
                            <View style={{ alignItems: 'flex-end' }}>
                              <ModernBadge
                                label={emp.stats?.today_status || '-'}
                                variant={
                                  emp.stats?.today_status === 'Checked In' ? 'success' :
                                    emp.stats?.today_status === 'Checked Out' ? 'info' : 'error'
                                }
                              />
                              <TouchableOpacity onPress={() => userMgmtTab === 'removed' ? handleRestoreEmployee(emp.username) : handleRemoveEmployee(emp.username)} style={{ marginTop: 6 }}>
                                <Text style={[typography.caption, { color: colors.ERROR, fontWeight: '700' }]}>
                                  {userMgmtTab === 'removed' ? 'Restore' : 'Remove'}
                                </Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        </ModernCard>
                      ))
                    )
                  )}
                </ScrollView>
              )}

              {activeTab === 'tickets' && (
                <ScrollView contentContainerStyle={styles.scrollPad} showsVerticalScrollIndicator={false}>
                  <AnimatedCard delay={0}>
                    <ModernCard variant="elevated" light={true} style={shadows.medium}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md }}>
                        <Ionicons name="mail-unread-outline" size={18} color={colors.BLUE} />
                        <Text style={[typography.h3, { marginLeft: spacing.sm }]}>Pending Requests</Text>
                      </View>
                      {loading ? <ActivityIndicator color={colors.BLUE} style={{ marginVertical: 16 }} /> :
                        leaves.filter(l => l.status === 'Pending').length === 0 ? (
                          <View style={{ alignItems: 'center', paddingVertical: spacing.xxl }}>
                            <Ionicons name="checkmark-done-circle-outline" size={40} color={colors.SUCCESS} />
                            <Text style={[typography.bodySmall, { marginTop: spacing.sm }]}>No pending requests.</Text>
                          </View>
                        ) : (
                          leaves.filter(l => l.status === 'Pending').map((l, i) => (
                            <View key={l.id || i} style={[styles.ticketCard, { marginBottom: spacing.md }]}>
                              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                                <Text style={[typography.body, { fontWeight: '700' }]}>{l.employee_name || l.employee_id || 'Unknown Employee'}</Text>
                                <ModernBadge label={l.status} variant="warning" />
                              </View>
                              <Text style={typography.bodySmall}>{l.type} Leave | {l.start_date} to {l.end_date}</Text>
                              {l.department ? <Text style={[typography.caption, { color: colors.TEXT_LIGHT }]}>{l.department}</Text> : null}
                              <Text style={[typography.caption, { marginTop: 4, color: colors.TEXT_MUTED }]}>Reason: {l.reason}</Text>
                              <ModernInput
                                placeholder="Admin comment (optional)"
                                value={adminComments[l.id] || ''}
                                onChangeText={t => setAdminComments(p => ({ ...p, [l.id]: t }))}
                                style={{ marginVertical: spacing.sm }}
                              />
                              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }}>
                                <TouchableOpacity
                                  style={[styles.actionBtn, { backgroundColor: colors.ERROR_LIGHT, borderColor: colors.ERROR_BORDER }]}
                                  onPress={() => handleDecideLeave(l.id, 'Rejected')}
                                >
                                  <Text style={{ color: colors.ERROR, fontSize: 12, fontWeight: '700' }}>Reject</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                  style={[styles.actionBtn, { backgroundColor: colors.SUCCESS_LIGHT, borderColor: colors.SUCCESS_BORDER }]}
                                  onPress={() => handleDecideLeave(l.id, 'Approved')}
                                >
                                  <Text style={{ color: colors.SUCCESS, fontSize: 12, fontWeight: '700' }}>Approve</Text>
                                </TouchableOpacity>
                              </View>
                            </View>
                          ))
                        )
                      }
                    </ModernCard>
                  </AnimatedCard>

                  <AnimatedCard delay={100}>
                    <ModernCard variant="elevated" light={true} style={shadows.light}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md }}>
                        <Ionicons name="checkmark-done-outline" size={18} color={colors.BLUE} />
                        <Text style={[typography.h3, { marginLeft: spacing.sm }]}>Processed</Text>
                      </View>
                      {loading ? <ActivityIndicator color={colors.BLUE} /> :
                        leaves.filter(l => l.status !== 'Pending').length === 0 ? (
                          <Text style={[typography.bodySmall, { textAlign: 'center' }]}>None processed.</Text>
                        ) : (
                          leaves.filter(l => l.status !== 'Pending').map((l, i) => (
                            <View key={l.id || i} style={[styles.processedRow, { borderBottomColor: colors.GRAY_LIGHT }]}>
                              <View style={{ flex: 1 }}>
                                <Text style={[typography.body, { fontWeight: '700' }]}>{l.employee_name || 'Unknown Employee'}</Text>
                                <Text style={typography.caption}>{l.type} Leave | {l.start_date} {l.end_date && l.start_date !== l.end_date ? `to ${l.end_date}` : ''}</Text>
                                {l.admin_comment ? <Text style={[typography.caption, { color: colors.TEXT_LIGHT }]}>Comment: {l.admin_comment}</Text> : null}
                                {l.approvedBy && (
                                  <View style={[styles.approvalBox, { backgroundColor: colors.SUCCESS_LIGHT, borderColor: colors.SUCCESS_BORDER, marginTop: 4 }]}>
                                    <Text style={[typography.caption, { color: colors.SUCCESS }]}>Approved by {l.approvedBy.name} ({l.approvedBy.role})</Text>
                                  </View>
                                )}
                                {l.rejectedBy && (
                                  <View style={[styles.approvalBox, { backgroundColor: colors.ERROR_LIGHT, borderColor: colors.ERROR_BORDER, marginTop: 4 }]}>
                                    <Text style={[typography.caption, { color: colors.ERROR }]}>Rejected by {l.rejectedBy.name} ({l.rejectedBy.role})</Text>
                                  </View>
                                )}
                              </View>
                              <ModernBadge label={l.status} variant={l.status === 'Approved' ? 'success' : 'error'} />
                            </View>
                          ))
                        )
                      }
                    </ModernCard>
                  </AnimatedCard>
                </ScrollView>
              )}

              {activeTab === 'payroll' && (
                user.role === 'admin' ? (
                  <AdminPayrollScreen
                    user={user}
                    currentMonth={payrollMonth}
                    openCalendarProp={openCalendar}
                    notify={notify}
                    employees={employees}
                  />
                ) : (
                  <ManagementPayrollScreen
                    currentMonth={payrollMonth}
                    notify={notify}
                    employees={employees}
                  />
                )
              )}

              {activeTab === 'emails' && (
                <SentEmailsScreen user={user} notify={notify} />
              )}

              {/* Admin/Management Tab Bar */}
              <View style={styles.modernTabBar}>
                {(user.role === 'admin' ? [
                  { k: 'dashboard', i: 'bar-chart-outline', l: 'Dashboard' },
                  { k: 'directory', i: 'location-outline', l: 'Directory' },
                  { k: 'users', i: 'people-outline', l: 'Users' },
                  { k: 'tickets', i: 'mail-unread-outline', l: 'Requests' },
                  { k: 'emails', i: 'mail-outline', l: 'Emails' },
                  { k: 'payroll', i: 'cash-outline', l: 'Payroll' },
                ] : [
                  { k: 'dashboard', i: 'bar-chart-outline', l: 'Dashboard' },
                  { k: 'users', i: 'people-outline', l: 'Users' },
                  { k: 'tickets', i: 'mail-unread-outline', l: 'Requests' },
                  { k: 'emails', i: 'mail-outline', l: 'Emails' },
                  { k: 'payroll', i: 'cash-outline', l: 'Payroll' },
                ]).map(t => (
                  <TouchableOpacity
                    key={t.k}
                    style={[styles.modernTabItem, activeTab === t.k && styles.modernTabItemActive]}
                    onPress={() => setActiveTab(t.k)}
                  >
                    <View style={{ alignItems: 'center' }}>
                      <Ionicons name={t.i} size={20} color={activeTab === t.k ? colors.BLUE : colors.TEXT_LIGHT} />
                      <Text style={[styles.modernTabLabel, activeTab === t.k && styles.modernTabLabelActive]}>{t.l}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}
        </View>
      </LinearGradient>

      {/* ── TIME PICKER MODAL ───────────────────────────────────── */}
      <Modal
        visible={showTimePicker}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowTimePicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.timePickerModal}>
            <View style={styles.modalHeader}>
              <Ionicons name="time-outline" size={36} color={colors.BLUE} style={styles.modalIcon} />
              <Text style={styles.modalTitle}>{timePickerTarget === 'start' ? 'Start Time' : 'End Time'}</Text>
            </View>

            {/* Clock Display */}
            <View style={styles.clockDisplay}>
              <Text style={styles.clockDisplayTime}>
                {String(getDisplayHour()).padStart(2, '0')}:{String(clockMinute).padStart(2, '0')}
              </Text>
              <TouchableOpacity onPress={toggleAMPM} style={styles.ampmBtn}>
                <Text style={styles.ampmText}>{isClockAM ? 'AM' : 'PM'}</Text>
              </TouchableOpacity>
            </View>

            {/* Clock Face */}
            <View style={styles.clockFace}>
              {clockMode === 'hour' ? (
                <>
                  <Text style={styles.clockModeLabel}>Select Hour</Text>
                  <View style={styles.clockNumbersGrid}>
                    {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(num => (
                      <TouchableOpacity
                        key={num}
                        style={[
                          styles.clockNumberBtn,
                          getDisplayHour() === num && styles.clockNumberActive
                        ]}
                        onPress={() => handleClockNumberSelect(num)}
                      >
                        <Text style={[
                          styles.clockNumberText,
                          getDisplayHour() === num && styles.clockNumberTextActive
                        ]}>{num}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              ) : (
                <>
                  <Text style={styles.clockModeLabel}>Select Minute</Text>
                  <View style={styles.clockNumbersGrid}>
                    {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map(num => (
                      <TouchableOpacity
                        key={num}
                        style={[
                          styles.clockNumberBtn,
                          clockMinute === num && styles.clockNumberActive
                        ]}
                        onPress={() => handleClockNumberSelect(num / 5)}
                      >
                        <Text style={[
                          styles.clockNumberText,
                          clockMinute === num && styles.clockNumberTextActive
                        ]}>{String(num).padStart(2, '0')}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}
            </View>

            <View style={styles.clockModeRow}>
              <TouchableOpacity
                style={[styles.clockModeBtn, clockMode === 'hour' && styles.clockModeActive]}
                onPress={() => setClockMode('hour')}
              >
                <Text style={[styles.clockModeBtnText, clockMode === 'hour' && styles.clockModeBtnTextActive]}>Hour</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.clockModeBtn, clockMode === 'minute' && styles.clockModeActive]}
                onPress={() => setClockMode('minute')}
              >
                <Text style={[styles.clockModeBtnText, clockMode === 'minute' && styles.clockModeBtnTextActive]}>Minute</Text>
              </TouchableOpacity>
            </View>

            <ModernButton title="Cancel" onPress={() => setShowTimePicker(false)} variant="outlined" />
          </View>
        </View>
      </Modal>

        {/* ── REJECT DEVICE REQUEST MODAL ──────────────────────────────── */}
        <Modal
          visible={showRejectModal}
          transparent={true}
          animationType="fade"
          onRequestClose={() => { setShowRejectModal(false); setRejectRemarks(''); }}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { maxWidth: 360 }]}>
              <View style={styles.modalHeader}>
                <Ionicons name="close-circle-outline" size={36} color={colors.ERROR} style={styles.modalIcon} />
                <Text style={[styles.modalTitle, { color: colors.ERROR }]}>Reject Request</Text>
              </View>
              <Text style={styles.modalSub}>
                Please provide a reason for rejecting this device change request. The employee will be notified.
              </Text>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Rejection Remarks <Text style={{ color: colors.ERROR }}>*</Text></Text>
                <View style={[styles.modernField, styles.textAreaField]}>
                  <Ionicons name="chatbox-ellipses-outline" size={16} color={colors.TEXT_LIGHT} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
                  <TextInput
                    style={[styles.modernInp, styles.textAreaInp]}
                    placeholder="e.g. Request does not follow policy..."
                    placeholderTextColor={colors.TEXT_LIGHT}
                    value={rejectRemarks}
                    onChangeText={setRejectRemarks}
                    multiline
                    autoFocus
                  />
                </View>
              </View>
              <ModernButton
                title="Confirm Rejection"
                onPress={handleRejectConfirm}
                loading={rejectLoading}
                style={[styles.modalSubmitBtn, { backgroundColor: colors.ERROR }]}
              />
              <ModernButton
                title="Cancel"
                onPress={() => { setShowRejectModal(false); setRejectRemarks(''); }}
                variant="outlined"
              />
            </View>
          </View>
        </Modal>

    </View>
  );
}

// ==================== CALENDAR PICKERS ====================
function CalendarPicker({ show, target, currentDate, onSelect, onClose, calendarYear, calendarMonth, onPrevMonth, onNextMonth }) {
  if (!show) return null;
  const firstDay = new Date(calendarYear, calendarMonth, 1).getDay();
  const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
  const todayStr = new Date().toISOString().slice(0, 10);
  const cells = [];
  for (let i = 0; i < firstDay; i++) {
    cells.push(<View key={`e${i}`} style={styles.calDayCell} />);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isPast = dateStr < todayStr;
    const isSelected = dateStr === currentDate;
    cells.push(
      <TouchableOpacity
        key={d}
        style={[styles.calDayCell, isSelected && styles.calDaySelected, isPast && styles.calDayPast]}
        onPress={() => !isPast && onSelect(dateStr)}
        disabled={isPast}
      >
        <Text style={[styles.calDayNum, isPast && styles.calDayNumPast, isSelected && styles.calDayNumSelected]}>{d}</Text>
      </TouchableOpacity>
    );
  }
  return (
    <View style={styles.calendarWrap}>
      <View style={styles.calendarHeader}>
        <TouchableOpacity onPress={onPrevMonth}><Ionicons name="chevron-back" size={18} color={colors.BLUE} /></TouchableOpacity>
        <Text style={styles.calendarTitle}>{MONTHS[calendarMonth]} {calendarYear}</Text>
        <TouchableOpacity onPress={onNextMonth}><Ionicons name="chevron-forward" size={18} color={colors.BLUE} /></TouchableOpacity>
      </View>
      <View style={styles.calendarDays}>
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => <Text key={d} style={styles.calDayLbl}>{d}</Text>)}
      </View>
      <View style={styles.calendarGrid}>{cells}</View>
      <TouchableOpacity style={styles.calendarClose} onPress={onClose}>
        <Text style={{ color: colors.BLUE, fontWeight: '600', fontSize: 13 }}>Close</Text>
      </TouchableOpacity>
    </View>
  );
}

function AdminCalendarPicker({ show, target, currentDate, onSelect, onClose, calendarYear, calendarMonth, onPrevMonth, onNextMonth }) {
  if (!show) return null;
  const firstDay = new Date(calendarYear, calendarMonth, 1).getDay();
  const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
  const todayStr = new Date().toISOString().slice(0, 10);
  const cells = [];
  for (let i = 0; i < firstDay; i++) {
    cells.push(<View key={`e${i}`} style={styles.calDayCell} />);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isToday = dateStr === todayStr;
    const isSelected = dateStr === currentDate;
    cells.push(
      <TouchableOpacity
        key={d}
        style={[styles.calDayCell, isSelected && styles.calDaySelected, isToday && !isSelected && styles.calDayToday]}
        onPress={() => onSelect(dateStr)}
      >
        <Text style={[styles.calDayNum, isSelected && styles.calDayNumSelected, isToday && !isSelected && { color: colors.BLUE, fontWeight: '800' }]}>{d}</Text>
      </TouchableOpacity>
    );
  }
  return (
    <View style={styles.calendarWrap}>
      <View style={styles.calendarHeader}>
        <TouchableOpacity onPress={onPrevMonth}><Ionicons name="chevron-back" size={18} color={colors.BLUE} /></TouchableOpacity>
        <Text style={styles.calendarTitle}>{MONTHS[calendarMonth]} {calendarYear}</Text>
        <TouchableOpacity onPress={onNextMonth}><Ionicons name="chevron-forward" size={18} color={colors.BLUE} /></TouchableOpacity>
      </View>
      <View style={styles.calendarDays}>
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => <Text key={d} style={styles.calDayLbl}>{d}</Text>)}
      </View>
      <View style={styles.calendarGrid}>{cells}</View>
      <TouchableOpacity style={styles.calendarClose} onPress={onClose}>
        <Text style={{ color: colors.BLUE, fontWeight: '600', fontSize: 13 }}>Close</Text>
      </TouchableOpacity>
    </View>
  );
}

// =============================================
// ============= STYLES =========================
// =============================================
const styles = StyleSheet.create({
  // AUTH SCREENS
  authOuter: { flex: 1, backgroundColor: '#0A0BA4' },
  authGradient: { flex: 1 },
  moduleScroll: { flexGrow: 1, alignItems: 'center', paddingTop: isSmallScreen ? 40 : 60, paddingBottom: 40 },
  logoSection: { alignItems: 'center', marginBottom: 56 },
  logoCircle: {
    width: 100,
    height: 100,
    borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  logoImage: { width: 64, height: 64 },
  logoCircleSmall: { width: 64, height: 64, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  logoImageSmall: { width: 40, height: 40 },
  authTitle: { color: '#FFFFFF', fontSize: 32, fontWeight: '800', letterSpacing: 0.5 },
  authSubtitle: { color: 'rgba(255,255,255,0.8)', fontSize: 15, fontWeight: '600', marginTop: 8, letterSpacing: 0.5 },
  moduleContainer: { width: '100%', maxWidth: 400, paddingHorizontal: 24 },
  moduleCardWrapper: { marginBottom: 20 },
  moduleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    shadowColor: colors.BLUE,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  moduleIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF0FF',
  },
  moduleTitle: { fontSize: 16, fontWeight: '800', color: '#1E293B', letterSpacing: 0.3 },
  moduleDesc: { fontSize: 12, color: '#64748B', marginTop: 3, fontWeight: '500' },
  moduleArrow: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  loginScroll: { flexGrow: 1, alignItems: 'center', paddingTop: 20, paddingBottom: 40 },
  loginHeader: { alignItems: 'center', marginBottom: 32, width: '100%', maxWidth: 420, paddingHorizontal: 20 },
  floatingBackBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  formCardWrapper: { width: '100%', maxWidth: 420, paddingHorizontal: 20 },
  formCard: { backgroundColor: colors.WHITE, borderRadius: borderRadius.xxl, padding: 24, ...shadows.strong, borderWidth: 1, borderColor: colors.GRAY_LIGHT },
  inputGroup: { marginBottom: 16 },
  inputLabel: { fontSize: 12, fontWeight: '600', color: colors.TEXT_MUTED, marginBottom: 6 },
  modernField: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.GRAY_BG, borderWidth: 1.5, borderColor: colors.BLUE_MUTED, borderRadius: borderRadius.md, paddingHorizontal: 12, height: 46 },
  modernInp: { flex: 1, color: colors.TEXT_DARK, fontSize: 14, height: 44, marginLeft: 8 },
  eyeBtn: { padding: 6 },
  forgotBtn: { alignItems: 'center', marginTop: 16, padding: 8 },
  forgotText: { color: colors.BLUE, fontSize: 14, fontWeight: '700', textDecorationLine: 'underline', letterSpacing: 0.3 },
  backBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  backBtnText: { color: colors.BLUE, fontSize: 14, fontWeight: '600', marginLeft: 8 },
  orText: { textAlign: 'center', color: 'rgba(255,255,255,0.7)', fontSize: 13, marginVertical: 8 },
  bioCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', marginVertical: 8 },
  bioText: { color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: '500', textAlign: 'center' },
  errorBanner: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.ERROR_LIGHT, borderWidth: 1, borderColor: colors.ERROR_BORDER, padding: 10, borderRadius: borderRadius.md, marginBottom: 12 },
  errorBannerText: { color: colors.ERROR, fontSize: 13, fontWeight: '600', marginLeft: 8 },
  welcomeBanner: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: borderRadius.md, borderWidth: 1, borderColor: colors.BLUE_MUTED, marginBottom: 16 },
  welcomeTitle: { fontSize: 14, fontWeight: '700', color: colors.BLUE },
  welcomeSubtitle: { fontSize: 12, color: colors.TEXT_MUTED, marginTop: 2 },
  infoBanner: { flexDirection: 'row', alignItems: 'flex-start', padding: 12, borderRadius: borderRadius.md, borderWidth: 1, borderColor: colors.BLUE_MUTED, marginBottom: 16 },
  infoBannerText: { flex: 1, fontSize: 13, color: colors.TEXT_DARK, marginLeft: spacing.sm },
  strengthBar: { height: 5, borderRadius: 3, backgroundColor: colors.GRAY_LIGHT, overflow: 'hidden', marginTop: 4 },
  strengthFill: { height: '100%', borderRadius: 3 },
  strengthText: { fontSize: 11, fontWeight: '700', marginTop: 3 },

  // MAIN APP
  appOuter: { flex: 1, backgroundColor: colors.BLUE, alignItems: 'center', justifyContent: 'center' },
  appWrap: { backgroundColor: 'transparent', height: '100%', overflow: 'hidden', width: '100%' },
  topBarGradient: { paddingTop: Platform.OS === 'ios' ? 44 : 36, paddingBottom: 12, paddingHorizontal: 16 },
  topBarRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  topName: { color: colors.WHITE, fontSize: 15, fontWeight: '600' },
  topRole: { color: 'rgba(255,255,255,0.8)', fontSize: 10, fontWeight: '700', marginTop: 1 },
  logBtn: { padding: 8, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' },
  notifBadge: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 12, marginTop: 8, padding: 10, borderRadius: borderRadius.md },
  notifTxt: { fontSize: 13, fontWeight: '500', marginLeft: 8 },
  successNotif: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.SUCCESS_LIGHT, borderWidth: 1, borderColor: colors.SUCCESS_BORDER, marginHorizontal: 12, marginTop: 8, padding: 12, borderRadius: borderRadius.md },
  errorNotif: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.ERROR_LIGHT, borderWidth: 1, borderColor: colors.ERROR_BORDER, marginHorizontal: 12, marginTop: 8, padding: 12, borderRadius: borderRadius.md },
  notifText: { fontSize: 13, fontWeight: '600', marginLeft: 10, flex: 1 },
  contentArea: { flex: 1, backgroundColor: 'transparent' },
  scrollPad: { padding: spacing.lg, paddingBottom: 40 },

  // Employee Home
  quickStatsRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, marginTop: spacing.sm },
  quickStat: { flex: 1, alignItems: 'center', padding: spacing.md, borderRadius: borderRadius.lg, backgroundColor: colors.WHITE, ...shadows.light },
  quickStatVal: { fontSize: 22, fontWeight: '800' },
  quickStatLbl: { fontSize: 11, color: colors.TEXT_DARK, fontWeight: '700', marginTop: 2 },
  historyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.GRAY_LIGHT },
  historyDate: { fontSize: 13, fontWeight: '600', color: colors.TEXT_DARK },
  clockTime: { fontSize: 36, fontWeight: '800', color: colors.BLUE, fontFamily: Platform.OS === 'web' ? 'monospace' : undefined },
  clockDate: { color: colors.TEXT_MUTED, fontSize: 13, marginTop: 4 },
  locationRow: { flexDirection: 'row', alignItems: 'center' },

  // ADMIN DASHBOARD - ENHANCED
  dashHeaderCard: {
    backgroundColor: colors.BLUE,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    ...shadows.glow,
    marginBottom: spacing.md,
  },
  dashHeaderRow: { flexDirection: 'row', alignItems: 'center' },
  dashHeaderIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dashHeaderTitle: { color: colors.WHITE, fontSize: 20, fontWeight: '800', letterSpacing: 0.3 },
  dashHeaderSub: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '500', marginTop: 2 },
  dashFilterCard: { ...shadows.medium, borderWidth: 1, borderColor: 'rgba(0,0,0,0.04)' },
  dashRefreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.TEXT_DARK, marginLeft: spacing.sm },
  filterGrid: { flexDirection: 'row', marginHorizontal: -spacing.xs, marginBottom: spacing.sm },
  filterHalf: { width: '50%', paddingHorizontal: spacing.xs },
  filterLabel: { fontSize: 11, fontWeight: '600', color: colors.TEXT_MUTED, marginBottom: spacing.xs },
  orTextSmall: { fontSize: 12, fontWeight: '500', color: colors.TEXT_MUTED, textAlign: 'center' },
  actionBtnColumn: { gap: spacing.sm },
  actionBtnRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  applyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.BLUE,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  applyBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  applyBtnText: {
    color: colors.WHITE,
    fontSize: 14,
    fontWeight: '700',
    numberOfLines: 1,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.GRAY_BG,
    borderWidth: 1,
    borderColor: colors.BLUE_MUTED,
    gap: 4,
  },
  resetBtnText: { fontSize: 13, fontWeight: '600', color: colors.TEXT_MUTED },
  exportBtnFull: { width: '100%' },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  statItem: {
    width: '30%',
    flexGrow: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    alignItems: 'center',
    minWidth: 100,
  },
  statNumber: { fontSize: 26, fontWeight: '800', marginTop: spacing.xs },
  statLabelSmall: { fontSize: 11, color: colors.TEXT_MUTED, fontWeight: '600', marginTop: 2 },
  recordRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.GRAY_LIGHT },
  recordAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: `${colors.BLUE}15`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordAvatarText: { color: colors.BLUE, fontWeight: '700', fontSize: 16 },
  recordName: { fontSize: 14, fontWeight: '700', color: colors.TEXT_DARK },
  recordMeta: { fontSize: 12, color: colors.TEXT_MUTED, marginTop: 1 },
  recordDept: { fontSize: 11, color: colors.TEXT_LIGHT, marginTop: 1 },

  // DIRECTORY / GEO ENHANCED
  geoActiveBanner: {
    backgroundColor: colors.SUCCESS_LIGHT,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.SUCCESS_BORDER,
    marginBottom: spacing.md,
  },
  geoActiveRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.xs },
  geoActiveText: { color: colors.SUCCESS, fontSize: 14, fontWeight: '700', marginLeft: spacing.sm },
  geoDetail: { color: colors.SUCCESS, fontSize: 11, fontWeight: '500', marginTop: 2 },

  // Modern Tab Navigation
  typeSelector: { marginBottom: spacing.md },
  typePill: { 
    paddingVertical: spacing.md, 
    paddingHorizontal: spacing.lg, 
    borderRadius: borderRadius.lg, 
    borderWidth: 1.5, 
    borderColor: colors.GRAY_LIGHT,
    backgroundColor: colors.WHITE,
    alignItems: 'center', 
    justifyContent: 'center',
    minHeight: 48,
    marginHorizontal: spacing.xs,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  typePillActive: { 
    backgroundColor: colors.BLUE, 
    borderColor: colors.BLUE,
    shadowColor: colors.BLUE,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  typePillText: { fontSize: 13, fontWeight: '600', color: colors.TEXT_MUTED },
  typePillTextActive: { color: colors.WHITE, fontWeight: '700' },
  dateRow: { flexDirection: 'row', marginBottom: 8 },
  dateBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.GRAY_BG, borderWidth: 1, borderColor: colors.BLUE_MUTED, borderRadius: borderRadius.md, height: 44, paddingHorizontal: 10, flex: 1 },
  dateBtnText: { color: colors.TEXT_DARK, fontSize: 13, fontWeight: '600', marginLeft: 6, flex: 1 },
  warningBanner: { flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: borderRadius.md, borderWidth: 1, borderColor: colors.WARNING_BORDER, marginBottom: 12 },
  leaveCard: { backgroundColor: colors.GRAY_BG, borderRadius: borderRadius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.BLUE_MUTED },
  approvalBox: { padding: 8, borderRadius: borderRadius.sm, borderWidth: 1, marginTop: 6 },

  // Directory
  infoBox: { padding: spacing.md, borderRadius: borderRadius.md, borderWidth: 1, borderColor: colors.GRAY_LIGHT, marginBottom: 12 },

  // Users
  ticketCard: { backgroundColor: colors.GRAY_BG, borderRadius: borderRadius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.BLUE_MUTED },
  actionBtn: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: borderRadius.sm, borderWidth: 1, borderColor: colors.BLUE_MUTED },
  processedRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.GRAY_LIGHT },

  // Dashboard Filter Buttons
  filterBtnRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md, gap: spacing.sm },
  filterBtnLeft: { flex: 1, alignSelf: 'center' },
  filterBtnRight: { flex: 1, alignSelf: 'center' },

  // Profile
  buttonRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md },
  profileRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.GRAY_LIGHT },
  profileLbl: { fontSize: 12, fontWeight: '600', color: colors.TEXT_MUTED, flex: 1 },
  profileVal: { fontSize: 13, fontWeight: '700', color: colors.TEXT_DARK, flex: 1, textAlign: 'right' },

  // TAB BAR
  modernTabBar: { 
    flexDirection: 'row', 
    backgroundColor: 'rgba(255,255,255,0.98)', 
    borderTopWidth: 1, 
    borderColor: colors.GRAY_LIGHT, 
    justifyContent: 'space-around', 
    alignItems: 'center', 
    paddingBottom: Platform.OS === 'ios' ? 20 : 0, 
    paddingTop: 8,
    height: 68, 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: -2 }, 
    shadowOpacity: 0.08, 
    shadowRadius: 8, 
    elevation: 12 
  },
  modernTabItem: { 
    flex: 1, 
    alignItems: 'center', 
    justifyContent: 'center', 
    paddingVertical: 6,
    paddingHorizontal: 4,
    minWidth: 60,
  },
  modernTabItemActive: { 
    backgroundColor: `${colors.BLUE}12`,
    borderRadius: borderRadius.md,
    marginHorizontal: 4,
  },
  modernTabLabel: { fontSize: 10, fontWeight: '600', color: colors.TEXT_MUTED, marginTop: 3 },
  modernTabLabelActive: { color: colors.BLUE, fontWeight: '800' },

  // Calendar
  calendarWrap: { backgroundColor: colors.GRAY_BG, borderWidth: 1, borderColor: colors.BLUE_MUTED, borderRadius: borderRadius.md, padding: 12, marginBottom: 12 },
  calendarHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  calendarTitle: { color: colors.TEXT_DARK, fontSize: 14, fontWeight: '700', flex: 1, textAlign: 'center' },
  calendarDays: { flexDirection: 'row', marginBottom: 4 },
  calDayLbl: { flex: 1, textAlign: 'center', color: colors.TEXT_MUTED, fontSize: 10, fontWeight: '700' },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calDayCell: { width: '14.28%', alignItems: 'center', justifyContent: 'center', height: 36 },
  calDaySelected: { backgroundColor: colors.BLUE, borderRadius: borderRadius.full },
  calDayToday: { borderWidth: 1.5, borderColor: colors.BLUE, borderRadius: borderRadius.full },
  calDayPast: { opacity: 0.35 },
  calDayNum: { color: colors.TEXT_DARK, fontSize: 12, fontWeight: '600' },
  calDayNumPast: { color: colors.TEXT_LIGHT },
  calDayNumSelected: { color: colors.WHITE, fontWeight: '700' },
  calendarClose: { alignItems: 'center', marginTop: 8, padding: 6 },
  bottomInfoText: { color: 'rgba(255,255,255,0.65)', fontSize: 12, fontWeight: '700', marginTop: 32, textAlign: 'center', letterSpacing: 0.5 },

  // ── CLOCK TIME PICKER ───────────────────────────────────────────────────
  clockDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    gap: 12,
  },
  clockDisplayTime: {
    fontSize: 36,
    fontWeight: '800',
    color: colors.TEXT_DARK,
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
    letterSpacing: 1,
  },
  ampmBtn: {
    backgroundColor: colors.BLUE,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    minWidth: 50,
    alignItems: 'center',
  },
  ampmText: {
    color: colors.WHITE,
    fontSize: 14,
    fontWeight: '700',
  },
  clockFace: {
    marginBottom: 16,
  },
  clockModeLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.TEXT_MUTED,
    textAlign: 'center',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  clockNumbersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
  },
  clockNumberBtn: {
    width: 70,
    height: 56,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.BLUE_MUTED,
    backgroundColor: colors.GRAY_BG,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clockNumberActive: {
    backgroundColor: colors.BLUE,
    borderColor: colors.BLUE,
    shadowColor: colors.BLUE,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  clockNumberText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.TEXT_DARK,
  },
  clockNumberTextActive: {
    color: colors.WHITE,
    fontWeight: '800',
  },
  clockModeRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  clockModeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.BLUE_MUTED,
    backgroundColor: colors.GRAY_BG,
    alignItems: 'center',
  },
  clockModeActive: {
    backgroundColor: colors.BLUE,
    borderColor: colors.BLUE,
  },
  clockModeBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.TEXT_MUTED,
  },
  clockModeBtnTextActive: {
    color: colors.WHITE,
    fontWeight: '700',
  },

  // ── TIME PICKER ─────────────────────────────────────────────────────────
  timeSelectorTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.GRAY_BG,
    borderWidth: 1.5,
    borderColor: colors.BLUE_MUTED,
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 8,
  },
  timeSelectorLabel: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: colors.TEXT_MUTED,
  },
  timeSelectorValue: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.TEXT_DARK,
  },
  timePickerModal: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.WHITE,
    borderRadius: 24,
    paddingVertical: 24,
    paddingHorizontal: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 12,
    maxHeight: height * 0.7,
  },
  timeOptionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    marginBottom: 20,
    maxHeight: 280,
  },
  timeOptionBtn: {
    width: 70,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.BLUE_MUTED,
    backgroundColor: colors.GRAY_BG,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeOptionActive: {
    backgroundColor: colors.BLUE,
    borderColor: colors.BLUE,
  },
  timeOptionText: {
    color: colors.TEXT_DARK,
    fontSize: 13,
    fontWeight: '600',
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
  },
  timeOptionTextActive: {
    color: colors.WHITE,
    fontWeight: '800',
  },

  // ── CREATE ADMIN CARD ─────────────────────────────────────────────────
  createAdminTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.BLUE,
    backgroundColor: `${colors.BLUE}08`,
    paddingHorizontal: 20,
    width: '100%',
  },
  createAdminTriggerText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.BLUE,
  },
  createAdminCTA: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.BLUE,
    paddingHorizontal: 24,
    width: '100%',
    shadowColor: colors.BLUE,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  createAdminCTAText: {
    color: colors.WHITE,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  createAdminCancelLink: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
    paddingVertical: 8,
  },
  createAdminCancelText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.TEXT_MUTED,
    textDecorationLine: 'underline',
  },

  // ── DEVICE CHANGE MODAL ───────────────────────────────────────────────────
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.WHITE,
    borderRadius: 24,
    paddingVertical: 28,
    paddingHorizontal: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 12,
  },
  modalHeader: {
    alignItems: 'center',
    marginBottom: 16,
  },
  modalIcon: {
    marginBottom: 10,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.TEXT_DARK,
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  modalSub: {
    fontSize: 13,
    color: colors.TEXT_LIGHT,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  modalStatusContainer: {
    backgroundColor: `${colors.BLUE}08`,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.BLUE_MUTED,
    padding: 14,
    marginBottom: 16,
  },
  modalStatusText: {
    fontSize: 14,
    color: colors.TEXT_DARK,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 8,
  },
  modalStatusInstruction: {
    fontSize: 13,
    color: colors.TEXT_LIGHT,
    textAlign: 'center',
    lineHeight: 19,
  },
  adminRemarksBox: {
    backgroundColor: `${colors.ERROR}10`,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: `${colors.ERROR}30`,
    padding: 10,
    marginTop: 8,
  },
  adminRemarksLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.ERROR,
    marginBottom: 3,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  adminRemarksText: {
    fontSize: 13,
    color: colors.ERROR,
    lineHeight: 18,
  },
  modalForm: {
    marginBottom: 8,
  },
  disabledField: {
    backgroundColor: '#F8F9FB',
    borderColor: '#E2E8F0',
  },
  disabledInp: {
    color: colors.TEXT_MUTED,
  },
  textAreaField: {
    height: 'auto',
    minHeight: 80,
    alignItems: 'flex-start',
    paddingVertical: 10,
  },
  textAreaInp: {
    height: 'auto',
    minHeight: 60,
    textAlignVertical: 'top',
  },
  modalSubmitBtn: {
    marginBottom: 10,
    marginTop: 4,
  },

  // ── REASON DROPDOWN ──────────────────────────────────────────────────────
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.GRAY_BG,
    borderWidth: 1.5,
    borderColor: colors.BLUE_MUTED,
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 8,
  },
  dropdownTriggerText: {
    flex: 1,
    fontSize: 14,
    color: colors.TEXT_DARK,
    fontWeight: '500',
  },
  dropdownList: {
    marginTop: 4,
    borderWidth: 1.5,
    borderColor: colors.BLUE_MUTED,
    borderRadius: borderRadius.md,
    backgroundColor: colors.WHITE,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 6,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  dropdownItemActive: {
    backgroundColor: `${colors.BLUE}10`,
  },
  dropdownItemText: {
    fontSize: 13,
    color: colors.TEXT_DARK,
    fontWeight: '500',
    flex: 1,
  },
  dropdownItemTextActive: {
    color: colors.BLUE,
    fontWeight: '700',
  },
});