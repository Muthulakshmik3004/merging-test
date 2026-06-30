import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, Dimensions, Platform, Modal, TextInput, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { colors, spacing, borderRadius, shadows, typography } from '../theme/designSystem';
import { useFadeInUp, useScalePress, useBounce } from '../hooks/useAnimations';

const { height } = Dimensions.get('window');
const isSmallScreen = height < 700;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function CompanyCalendarScreen({ user, notify }) {
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth() + 1); // 1-12
  const [calendarData, setCalendarData] = useState([]);
  const [loading, setLoading] = useState(false);
  
  // Modal state
  const [selectedDay, setSelectedDay] = useState(null);
  const [showModal, setShowModal] = useState(false);
  
  // Form state
  const [formStatus, setFormStatus] = useState('Working Day');
  const [formHolidayName, setFormHolidayName] = useState('');
  const [formHolidayType, setFormHolidayType] = useState('Company Holiday');
  const [formPayrollStatus, setFormPayrollStatus] = useState('Paid');
  const [formDescription, setFormDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const fadeAnim = useFadeInUp(400, 0);
  const modalFadeAnim = useFadeInUp(300, 0);
  const bounceAnim = useBounce(400);

  useEffect(() => {
    loadCalendar();
  }, [year, month]);

  const loadCalendar = async () => {
    setLoading(true);
    try {
      const res = await api.getCalendarMonth(year, month);
      setCalendarData(res.calendar || []);
    } catch (err) {
      if (notify) notify('error', err.message || 'Failed to load calendar');
    } finally {
      setLoading(false);
    }
  };

  const handlePrevMonth = () => {
    if (month === 1) {
      setMonth(12);
      setYear(year - 1);
    } else {
      setMonth(month - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 12) {
      setMonth(1);
      setYear(year + 1);
    } else {
      setMonth(month + 1);
    }
  };

  const handleToday = () => {
    const d = new Date();
    setYear(d.getFullYear());
    setMonth(d.getMonth() + 1);
  };

  const onDayPress = (dayInfo) => {
    if (user?.role !== 'admin') return; // Read-only for non-admins
    
    setSelectedDay(dayInfo);
    setFormStatus(dayInfo.status);
    setFormHolidayName(dayInfo.holidayName || '');
    setFormHolidayType(dayInfo.holidayType || 'Company Holiday');
    setFormPayrollStatus(dayInfo.payrollStatus || 'Paid');
    setFormDescription(dayInfo.description || '');
    setShowModal(true);
  };

  const handleSaveOverride = async () => {
    if (!selectedDay) return;
    setSaving(true);
    try {
      await api.overrideCalendarDay(
        selectedDay.date,
        formStatus,
        formHolidayName,
        formHolidayType,
        formPayrollStatus,
        formDescription
      );
      if (notify) notify('success', 'Calendar updated successfully');
      setShowModal(false);
      loadCalendar();
    } catch (err) {
      if (notify) notify('error', err.message || 'Failed to override calendar');
    } finally {
      setSaving(false);
    }
  };

  // Build grid
  const firstDay = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const todayStr = new Date().toISOString().slice(0, 10);
  
  const cells = [];
  for (let i = 0; i < firstDay; i++) {
    cells.push(<View key={`empty-${i}`} style={styles.calDayCell} />);
  }
  
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const dayInfo = calendarData.find(c => c.date === dateStr) || { date: dateStr, status: 'Working Day', payrollStatus: 'Paid' };
    const isToday = dateStr === todayStr;
    
    let cellStyle = [styles.calDayCell, styles.calDayBorder];
    let txtStyle = [styles.calDayNum];
    
    if (isToday) {
      cellStyle.push(styles.calDayToday);
    }
    
    if (dayInfo.status === 'Weekly Off') {
      cellStyle.push(styles.bgGray);
    } else if (dayInfo.status === 'Holiday') {
      cellStyle.push(dayInfo.payrollStatus === 'Paid' ? styles.bgGreen : styles.bgOrange);
    } else if (dayInfo.status === 'Emergency Working Day') {
      cellStyle.push(styles.bgBlue);
      txtStyle.push({ color: colors.WHITE });
    }

    cells.push(
      <TouchableOpacity 
        key={dateStr} 
        style={cellStyle} 
        onPress={() => onDayPress(dayInfo)}
        activeOpacity={user?.role === 'admin' ? 0.6 : 1}
      >
        <Text style={txtStyle}>{d}</Text>
        {dayInfo.status !== 'Working Day' && (
          <Text style={[styles.dayStatus, dayInfo.status === 'Emergency Working Day' && { color: colors.WHITE }]} numberOfLines={2}>
            {dayInfo.status === 'Holiday' ? (dayInfo.holidayName || 'Holiday') : dayInfo.status}
          </Text>
        )}
      </TouchableOpacity>
    );
  }

  return (
    <Animated.ScrollView contentContainerStyle={styles.scrollPad} style={{ opacity: fadeAnim.opacity, transform: [{ translateY: fadeAnim.translateY }] }}>
      <View style={styles.card}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.iconBtn} onPress={handlePrevMonth}>
            <Ionicons name="chevron-back" size={24} color={colors.BLUE} />
          </TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Text style={styles.title}>{MONTHS[month - 1]} {year}</Text>
            <TouchableOpacity onPress={handleToday}>
              <Text style={styles.todayTxt}>Today</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={styles.iconBtn} onPress={handleNextMonth}>
            <Ionicons name="chevron-forward" size={24} color={colors.BLUE} />
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator color={colors.BLUE} style={{ marginVertical: 40 }} />
        ) : (
          <>
            <View style={styles.calHeaderRow}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                <Text key={d} style={styles.calHeaderTxt}>{d}</Text>
              ))}
            </View>
            <View style={styles.calGrid}>
              {cells}
            </View>
          </>
        )}
        
        {/* Legend */}
        <View style={styles.legend}>
          <Text style={styles.legendTitle}>Legend:</Text>
          <View style={styles.legendItem}><View style={[styles.legendBox, { backgroundColor: colors.WHITE, borderWidth: 1 }]} /><Text style={styles.legendTxt}>Working Day</Text></View>
          <View style={styles.legendItem}><View style={[styles.legendBox, styles.bgGray]} /><Text style={styles.legendTxt}>Weekly Off</Text></View>
          <View style={styles.legendItem}><View style={[styles.legendBox, styles.bgGreen]} /><Text style={styles.legendTxt}>Paid Holiday</Text></View>
          <View style={styles.legendItem}><View style={[styles.legendBox, styles.bgOrange]} /><Text style={styles.legendTxt}>Unpaid Holiday</Text></View>
          <View style={styles.legendItem}><View style={[styles.legendBox, styles.bgBlue]} /><Text style={styles.legendTxt}>Emergency Work</Text></View>
        </View>
      </View>

      {/* Edit Day Modal */}
      {showModal && selectedDay && (
        <Modal transparent visible={showModal} animationType="fade">
          <Animated.View style={[styles.modalBg, { opacity: modalFadeAnim.opacity, transform: [{ translateY: modalFadeAnim.translateY }] }]}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Edit Day: {selectedDay.date}</Text>
                <TouchableOpacity onPress={() => setShowModal(false)}>
                  <Ionicons name="close" size={24} color={colors.TEXT_DARK} />
                </TouchableOpacity>
              </View>
              
              <Text style={styles.label}>Day Status</Text>
              <View style={styles.radioGroup}>
                {['Working Day', 'Weekly Off', 'Holiday', 'Emergency Working Day'].map(s => (
                  <TouchableOpacity 
                    key={s} 
                    style={[styles.radioBtn, formStatus === s && styles.radioActive]}
                    onPress={() => setFormStatus(s)}
                  >
                    <Text style={[styles.radioTxt, formStatus === s && styles.radioTxtActive]}>{s}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {formStatus === 'Holiday' && (
                <>
                  <Text style={styles.label}>Holiday Name</Text>
                  <TextInput 
                    style={styles.inp} 
                    value={formHolidayName} 
                    onChangeText={setFormHolidayName} 
                    placeholder="e.g. Independence Day"
                  />
                  
                  <Text style={styles.label}>Payroll Status</Text>
                  <View style={styles.radioGroup}>
                    {['Paid', 'Unpaid'].map(s => (
                      <TouchableOpacity 
                        key={s} 
                        style={[styles.radioBtn, formPayrollStatus === s && styles.radioActive]}
                        onPress={() => setFormPayrollStatus(s)}
                      >
                        <Text style={[styles.radioTxt, formPayrollStatus === s && styles.radioTxtActive]}>{s}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}
              
              <Text style={styles.label}>Reason / Description</Text>
              <TextInput 
                style={styles.inp} 
                value={formDescription} 
                onChangeText={setFormDescription} 
                placeholder="Optional explanation"
              />

              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveOverride} disabled={saving}>
                {saving ? <ActivityIndicator color={colors.WHITE} /> : <Text style={styles.saveBtnTxt}>Save Changes</Text>}
              </TouchableOpacity>
            </View>
          </Animated.View>
        </Modal>
      )}
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollPad: { padding: spacing.lg, paddingBottom: 40 },
  card: { backgroundColor: colors.WHITE, borderRadius: borderRadius.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.BLUE_MUTED, ...shadows.medium },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg },
  iconBtn: { padding: spacing.md, backgroundColor: colors.GRAY_BG, borderRadius: borderRadius.md, borderWidth: 1, borderColor: colors.BLUE_MUTED },
  title: { fontSize: 20, fontWeight: '800', color: colors.TEXT_DARK },
  todayTxt: { color: colors.BLUE, fontSize: 13, fontWeight: '600', marginTop: spacing.xs },
  
  calHeaderRow: { flexDirection: 'row', marginBottom: spacing.sm },
  calHeaderTxt: { flex: 1, textAlign: 'center', color: colors.TEXT_MUTED, fontSize: 12, fontWeight: '700' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap', borderWidth: 1, borderColor: colors.BLUE_MUTED, borderBottomWidth: 0, borderRightWidth: 0 },
  calDayCell: { width: '14.28%', height: isSmallScreen ? 60 : 70, padding: 4, borderRightWidth: 1, borderBottomWidth: 1, borderColor: colors.BLUE_MUTED, alignItems: 'center', justifyContent: 'center' },
  calDayNum: { fontSize: 12, fontWeight: '700', color: colors.TEXT_DARK },
  dayStatus: { fontSize: 9, marginTop: 2, color: colors.TEXT_MUTED, lineHeight: 11, textAlign: 'center' },
  
  calDayToday: { borderWidth: 2, borderColor: colors.BLUE },
  bgGray: { backgroundColor: colors.GRAY_BG },
  bgGreen: { backgroundColor: '#DCFCE7' },
  bgOrange: { backgroundColor: '#FFEDD5' },
  bgBlue: { backgroundColor: '#DBEAFE' },
  
  legend: { marginTop: spacing.lg, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', padding: spacing.md, backgroundColor: colors.GRAY_BG, borderRadius: borderRadius.md },
  legendTitle: { fontSize: 12, fontWeight: '700', color: colors.TEXT_DARK, marginRight: spacing.md, width: '100%', marginBottom: spacing.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', marginRight: spacing.md, marginBottom: spacing.xs },
  legendBox: { width: 12, height: 12, borderRadius: 3, marginRight: spacing.xs, borderColor: colors.BLUE_MUTED },
  legendTxt: { fontSize: 11, color: colors.TEXT_MUTED },

  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: spacing.lg },
  modalCard: { backgroundColor: colors.WHITE, borderRadius: borderRadius.lg, padding: spacing.lg, ...shadows.strong },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.lg },
  modalTitle: { fontSize: 16, fontWeight: '700', color: colors.TEXT_DARK },
  label: { fontSize: 12, fontWeight: '600', color: colors.TEXT_MUTED, marginBottom: spacing.sm, marginTop: spacing.md },
  inp: { height: 44, backgroundColor: colors.GRAY_BG, borderWidth: 1, borderColor: colors.BLUE_MUTED, borderRadius: borderRadius.md, paddingHorizontal: spacing.md, color: colors.TEXT_DARK, fontSize: 14, alignItems: 'center' },
  radioGroup: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs },
  radioBtn: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md, backgroundColor: colors.GRAY_BG, borderWidth: 1, borderColor: colors.BLUE_MUTED, borderRadius: borderRadius.md, marginHorizontal: spacing.xs, marginBottom: spacing.sm },
  radioActive: { backgroundColor: colors.BLUE, borderColor: colors.BLUE_LIGHT },
  radioTxt: { fontSize: 12, color: colors.TEXT_MUTED, fontWeight: '600' },
  radioTxtActive: { color: colors.WHITE, fontWeight: '700' },
  
  saveBtn: { backgroundColor: colors.BLUE, height: 48, borderRadius: borderRadius.md, alignItems: 'center', justifyContent: 'center', marginTop: spacing.lg, ...shadows.medium },
  saveBtnTxt: { color: colors.WHITE, fontSize: 15, fontWeight: '700' }
});