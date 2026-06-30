import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, StyleSheet, Dimensions, Platform, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { ModernCard, ModernInput, ModernButton, ModernBadge, SectionHeader, colors, spacing, borderRadius, shadows, typography } from './UIComponents';
import { useFadeInUp, useScalePress } from '../hooks/useAnimations';

const { width } = Dimensions.get('window');

export default function EmployeePayrollScreen({ user, currentMonth }) {
  const [payrollData, setPayrollData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [month, setMonth] = useState(currentMonth);
  const fadeAnim = useFadeInUp(400, 0);

  useEffect(() => {
    loadPayroll();
  }, [month]);

  const loadPayroll = async () => {
    setLoading(true);
    try {
      const res = await api.getPayrollHistory(month, user.username);
      if (res.payrolls && res.payrolls.length > 0) {
        const records = res.payrolls[0].records || [];
        if (records.length > 0) {
          setPayrollData(records[0]);
        } else {
          setPayrollData(null);
        }
      } else {
        setPayrollData(null);
      }
    } catch (err) {
      console.error(err);
      setPayrollData(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Animated.ScrollView contentContainerStyle={[styles.scrollPad, Platform.OS === 'web' && { maxWidth: 800, alignSelf: 'center' }]}>
      <Animated.View style={{ opacity: fadeAnim.opacity, transform: [{ translateY: fadeAnim.translateY }] }}>
      <ModernCard variant="elevated" light={true} style={shadows.medium} animDelay={0}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.lg }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.pageTitle}>My Payslip</Text>
            <Text style={typography.bodySmall}>Salary breakdown and attendance summary</Text>
          </View>
          <View style={{ width: 48, height: 48, borderRadius: borderRadius.lg, backgroundColor: `${colors.BLUE}15`, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="cash-outline" size={24} color={colors.BLUE} />
          </View>
        </View>

        <View style={styles.monthSelector}>
          <ModernInput
            placeholder="YYYY-MM"
            value={month}
            onChangeText={setMonth}
            icon="calendar-outline"
            style={{ flex: 1, marginRight: spacing.sm }}
          />
          <ModernButton title="Load" onPress={loadPayroll} loading={loading} size="medium" />
        </View>

        {loading ? (
          <View style={styles.centerLoader}>
            <ActivityIndicator color={colors.BLUE} size="large" />
          </View>
        ) : !payrollData ? (
          <View style={{ alignItems: 'center', paddingVertical: spacing.xxxl }}>
            <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: colors.GRAY_BG, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg }}>
              <Ionicons name="document-text-outline" size={40} color={colors.TEXT_LIGHT} />
            </View>
            <Text style={[typography.h3, { color: colors.TEXT_MUTED, marginBottom: spacing.sm }]}>No Payslip Available</Text>
            <Text style={[typography.bodySmall, { textAlign: 'center' }]}>No generated payroll for {month}.</Text>
          </View>
        ) : (
          <View style={styles.payrollContent}>
            {/* Personal Info Section */}
            <View style={styles.sectionDivider}>
              <Text style={styles.sectionLabel}>Personal Details</Text>
            </View>
            <View style={styles.infoGrid}>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Employee ID</Text>
                <Text style={styles.infoValue}>{payrollData.employee_id}</Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Gross Salary</Text>
                <Text style={[styles.infoValue, { color: colors.BLUE }]}>Rs {payrollData.gross_salary}</Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Payable Days</Text>
                <Text style={styles.infoValue}>{payrollData.actual_payable_working_days}</Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Daily Rate</Text>
                <Text style={styles.infoValue}>Rs {payrollData.daily_salary}</Text>
              </View>
            </View>

            {/* Attendance Summary */}
            <View style={styles.sectionDivider}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="time-outline" size={16} color={colors.BLUE} />
                <Text style={styles.sectionLabel}>Attendance Summary</Text>
              </View>
            </View>
            <View style={styles.summaryGrid}>
              <View style={[styles.summaryCard, { backgroundColor: colors.SUCCESS_LIGHT }]}>
                <Ionicons name="checkmark-circle-outline" size={20} color={colors.SUCCESS} />
                <Text style={styles.summaryValue}>{payrollData.attendance_summary.present_days}</Text>
                <Text style={styles.summaryLabel}>Present</Text>
              </View>
              <View style={[styles.summaryCard, { backgroundColor: colors.WARNING_LIGHT }]}>
                <Ionicons name="alert-circle-outline" size={20} color={colors.WARNING} />
                <Text style={styles.summaryValue}>{payrollData.attendance_summary.half_days}</Text>
                <Text style={styles.summaryLabel}>Half Days</Text>
              </View>
              <View style={[styles.summaryCard, { backgroundColor: colors.ERROR_LIGHT }]}>
                <Ionicons name="close-circle-outline" size={20} color={colors.ERROR} />
                <Text style={styles.summaryValue}>{payrollData.attendance_summary.absent_days}</Text>
                <Text style={styles.summaryLabel}>Absent</Text>
              </View>
            </View>
            <View style={styles.infoGrid}>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Paid Sick Leave</Text>
                <Text style={styles.infoValue}>{payrollData.attendance_summary.paid_sick_leaves} days</Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Unpaid Sick Leave</Text>
                <Text style={[styles.infoValue, { color: colors.ERROR }]}>{payrollData.attendance_summary.unpaid_sick_leaves} days</Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Casual Leaves</Text>
                <Text style={styles.infoValue}>{payrollData.attendance_summary.casual_leaves} days</Text>
              </View>
            </View>

            {/* Deductions */}
            <View style={styles.sectionDivider}>
              <Text style={[styles.sectionLabel, { color: colors.ERROR }]}>Deductions</Text>
            </View>
            <View style={styles.deductionRow}>
              <Text style={styles.deductionLabel}>Half Day Deductions</Text>
              <Text style={styles.deductionValue}>Rs {payrollData.deductions_breakdown.half_day}</Text>
            </View>
            <View style={styles.deductionRow}>
              <Text style={styles.deductionLabel}>Casual Leave Deductions</Text>
              <Text style={styles.deductionValue}>Rs {payrollData.deductions_breakdown.casual_leave}</Text>
            </View>
            <View style={styles.deductionRow}>
              <Text style={styles.deductionLabel}>Unpaid Sick Leave</Text>
              <Text style={styles.deductionValue}>Rs {payrollData.deductions_breakdown.additional_sick_leave}</Text>
            </View>
            <View style={styles.deductionRow}>
              <Text style={styles.deductionLabel}>Absent Deductions</Text>
              <Text style={styles.deductionValue}>Rs {payrollData.deductions_breakdown.absent}</Text>
            </View>

            {/* Totals */}
            <View style={[styles.totalBar, { backgroundColor: colors.ERROR_LIGHT }]}>
              <Text style={[styles.totalLabel, { color: colors.ERROR }]}>Total Deductions</Text>
              <Text style={[styles.totalValue, { color: colors.ERROR }]}>Rs {payrollData.total_deductions}</Text>
            </View>

            <View style={[styles.totalBar, { backgroundColor: colors.SUCCESS_LIGHT }]}>
              <Text style={[styles.totalLabel, { color: colors.SUCCESS, fontSize: 16, fontWeight: '800' }]}>NET SALARY</Text>
              <Text style={[styles.totalValue, { color: colors.SUCCESS, fontSize: 18, fontWeight: '800' }]}>Rs {payrollData.net_salary}</Text>
            </View>
          </View>
        )}
      </ModernCard>
      </Animated.View>
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollPad: { padding: spacing.lg, paddingBottom: 40 },
  pageTitle: { fontSize: 20, fontWeight: '800', color: colors.TEXT_DARK },
  monthSelector: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.lg },
  centerLoader: { alignItems: 'center', paddingVertical: spacing.xxxl },
  sectionDivider: { marginTop: spacing.lg, marginBottom: spacing.md },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: colors.TEXT_MUTED, letterSpacing: 0.5 },
  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.sm },
  infoItem: { width: '50%', paddingHorizontal: spacing.sm, marginBottom: spacing.md },
  infoLabel: { fontSize: 11, color: colors.TEXT_LIGHT, fontWeight: '600', marginBottom: 2 },
  infoValue: { fontSize: 14, fontWeight: '700', color: colors.TEXT_DARK },
  summaryGrid: { flexDirection: 'row', marginHorizontal: -spacing.sm, marginBottom: spacing.md },
  summaryCard: { flex: 1, marginHorizontal: spacing.sm, borderRadius: borderRadius.md, padding: spacing.md, alignItems: 'center', borderWidth: 1, borderColor: `${colors.SUCCESS}30` },
  summaryValue: { fontSize: 22, fontWeight: '800', color: colors.TEXT_DARK, marginTop: 4 },
  summaryLabel: { fontSize: 11, color: colors.TEXT_MUTED, fontWeight: '600', marginTop: 2 },
  deductionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing.sm, borderBottomWidth: 1, borderColor: colors.GRAY_LIGHT },
  deductionLabel: { fontSize: 13, color: colors.TEXT_MUTED },
  deductionValue: { fontSize: 13, fontWeight: '700', color: colors.TEXT_DARK },
  totalBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, borderRadius: borderRadius.md, marginTop: spacing.sm },
  totalLabel: { fontSize: 13, fontWeight: '700' },
  totalValue: { fontSize: 14, fontWeight: '800' },
  payrollContent: { marginTop: spacing.md },
});