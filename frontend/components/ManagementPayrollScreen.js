import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, StyleSheet, Dimensions, Platform, Animated } from 'react-native';
import { api } from '../api';
import { Ionicons } from '@expo/vector-icons';
import { ModernCard, ModernInput, ModernButton, ModernBadge, colors, spacing, borderRadius, shadows, typography } from './UIComponents';
import { useFadeInUp } from '../hooks/useAnimations';

export default function ManagementPayrollScreen({ user, currentMonth, notify, employees = [] }) {
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('payroll');
  const [month, setMonth] = useState(currentMonth);
  const [payrollData, setPayrollData] = useState([]);
  const [payrollStatus, setPayrollStatus] = useState(null);
  const fadeAnim = useFadeInUp(400, 0);

  // Salary Management State
  const [salaryList, setSalaryList] = useState([]);
  const [salaryLoading, setSalaryLoading] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [grossSalary, setGrossSalary] = useState('');
  const [editingSalaryId, setEditingSalaryId] = useState(null);
  const [showEmployeePicker, setShowEmployeePicker] = useState(false);

  useEffect(() => {
    if (activeTab === 'payroll') loadPayroll();
    if (activeTab === 'salary') loadSalaries();
  }, [activeTab, month]);

  const loadPayroll = async () => {
    setLoading(true);
    try {
      const res = await api.getPayrollHistory(month);
      if (res.payrolls && res.payrolls.length > 0) {
        setPayrollData(res.payrolls[0].records || []);
        setPayrollStatus(res.payrolls[0].status);
      } else {
        setPayrollData([]);
        setPayrollStatus(null);
      }
    } catch (err) {
      notify('error', 'Failed to load payroll reports');
    } finally { setLoading(false); }
  };

  const totalPayrollCost = payrollData.reduce((sum, p) => sum + p.net_salary, 0);

  const statusVariant = payrollStatus === 'Approved' ? 'success' : payrollStatus === 'Generated' ? 'warning' : payrollStatus === 'Draft' ? 'info' : 'default';

  // ─── SALARY MANAGEMENT ──────────────────────────────────────────
  const loadSalaries = async () => {
    setSalaryLoading(true);
    try {
      const res = await api.getSalaries();
      setSalaryList(res.salaries || []);
    } catch (err) {
      notify('error', 'Failed to load salary data');
    } finally { setSalaryLoading(false); }
  };

  const handleSalarySubmit = async () => {
    if (!selectedEmployee || !grossSalary) {
      notify('error', 'Select an employee and enter gross salary');
      return;
    }
    setSalaryLoading(true);
    try {
      await api.setEmployeeSalary(selectedEmployee, grossSalary, user?.username || 'management');
      notify('success', editingSalaryId ? 'Salary updated!' : 'Salary set!');
      setSelectedEmployee(''); setGrossSalary('');
      setEditingSalaryId(null);
      setShowEmployeePicker(false);
      loadSalaries();
    } catch (err) {
      notify('error', err.message || 'Failed to save salary');
    } finally { setSalaryLoading(false); }
  };

  const handleEditSalary = (item) => {
    setSelectedEmployee(item.employee_id);
    setGrossSalary(String(item.gross_salary));
    setEditingSalaryId(item.id);
  };

  const handleDeleteSalary = async (employeeId) => {
    setSalaryLoading(true);
    try {
      await api.deleteEmployeeSalary(employeeId, user?.username || 'management');
      notify('success', 'Salary record removed');
      loadSalaries();
    } catch (err) {
      notify('error', err.message || 'Failed to remove salary');
    } finally { setSalaryLoading(false); }
  };

  // Filter employees not yet in salary list
  const employeesWithSalaries = new Set(salaryList.map(s => s.employee_id));
  const availableEmployees = employees.filter(e => !employeesWithSalaries.has(e.username));

  const tabs = [
    { k: 'payroll', i: 'calculator-outline', l: 'Payroll Reports' },
    { k: 'salary', i: 'cash-outline', l: 'Salary Management' },
  ];

  return (
    <ScrollView contentContainerStyle={[styles.scrollPad, Platform.OS === 'web' && { maxWidth: 900, alignSelf: 'center' }]}>
      <Animated.View style={{ opacity: fadeAnim.opacity, transform: [{ translateY: fadeAnim.translateY }] }}>
      <ModernCard variant="elevated" light={true} style={shadows.medium}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.lg }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.pageTitle}>Payroll & Salary</Text>
            <Text style={typography.bodySmall}>Management overview of payroll and employee salaries</Text>
          </View>
          <View style={{ width: 48, height: 48, borderRadius: borderRadius.lg, backgroundColor: `${colors.BLUE}15`, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="cash-outline" size={24} color={colors.BLUE} />
          </View>
        </View>

        {/* Modern Pill Tabs */}
        <View style={styles.modernPillRow}>
          {tabs.map(t => (
            <TouchableOpacity
              key={t.k}
              style={[styles.modernPill, activeTab === t.k && styles.modernPillActive]}
              onPress={() => setActiveTab(t.k)}
            >
              <Ionicons name={t.i} size={16} color={activeTab === t.k ? colors.WHITE : colors.TEXT_MUTED} />
              <Text style={[styles.modernPillText, activeTab === t.k && styles.modernPillTextActive]}>{t.l}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* PAYROLL TAB */}
        {activeTab === 'payroll' && (
          <View>
            <View style={[styles.monthSelector, { flexDirection: 'row', alignItems: 'center' }]}>
              <ModernInput
                placeholder="YYYY-MM"
                value={month}
                onChangeText={setMonth}
                icon="calendar-outline"
                style={{ flex: 1, marginRight: spacing.sm, marginBottom: 0 }}
              />
              <ModernButton title="" icon="arrow-forward" onPress={loadPayroll} loading={loading} style={{ minWidth: 52, paddingHorizontal: 0 }} />
            </View>

            {loading ? (
              <View style={styles.centerLoader}>
                <ActivityIndicator color={colors.BLUE} size="large" />
              </View>
            ) : payrollData.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: spacing.xxxl }}>
                <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: colors.GRAY_BG, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg }}>
                  <Ionicons name="document-text-outline" size={40} color={colors.TEXT_LIGHT} />
                </View>
                <Text style={[typography.h3, { color: colors.TEXT_MUTED, marginBottom: spacing.sm }]}>No Payroll Records</Text>
                <Text style={[typography.bodySmall, { textAlign: 'center' }]}>No payroll generated for {month}.</Text>
              </View>
            ) : (
              <View>
                {/* Summary Card */}
                <View style={[styles.summaryCard, { backgroundColor: colors.SUCCESS_LIGHT }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={{ width: 44, height: 44, borderRadius: borderRadius.md, backgroundColor: colors.SUCCESS, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md }}>
                      <Ionicons name="cash" size={22} color={colors.WHITE} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.summaryLabel}>Total Payroll Cost</Text>
                      <Text style={styles.summaryValue}>Rs {totalPayrollCost.toLocaleString()}</Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: spacing.md }}>
                    <Text style={[typography.bodySmall, { flex: 1 }]}>Status:</Text>
                    <ModernBadge label={payrollStatus || 'Not Generated'} variant={statusVariant} size="large" />
                  </View>
                </View>

                {/* Employee Cards */}
                <View style={{ marginTop: spacing.lg }}>
                  <Text style={styles.sectionLabel}>Employee Breakdown</Text>
                  {payrollData.map((p, i) => (
                    <View key={i} style={styles.empCard}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.BLUE_MUTED, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md }}>
                            <Text style={{ color: colors.BLUE, fontWeight: '800', fontSize: 14 }}>{(p.employee_name || p.employee_id).charAt(0)}</Text>
                          </View>
                          <View>
                            <Text style={styles.empName}>{p.employee_name || p.employee_id}</Text>
                            <Text style={typography.caption}>{p.employee_id}</Text>
                          </View>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={styles.netSalary}>Rs {p.net_salary}</Text>
                          <Text style={[typography.caption, { color: colors.SUCCESS }]}>Net</Text>
                        </View>
                      </View>
                      <View style={[styles.divider, { borderColor: colors.GRAY_LIGHT }]} />
                      <View style={styles.detailGrid}>
                        <View style={styles.detailItem}>
                          <Text style={typography.caption}>Gross</Text>
                          <Text style={styles.detailValue}>Rs {p.gross_salary}</Text>
                        </View>
                        <View style={styles.detailItem}>
                          <Text style={typography.caption}>Days</Text>
                          <Text style={styles.detailValue}>{p.actual_payable_working_days}</Text>
                        </View>
                        <View style={styles.detailItem}>
                          <Text style={typography.caption}>Present</Text>
                          <Text style={styles.detailValue}>{p.attendance_summary?.present_days || 0}</Text>
                        </View>
                        <View style={styles.detailItem}>
                          <Text style={typography.caption}>Absent</Text>
                          <Text style={[styles.detailValue, { color: colors.ERROR }]}>{p.attendance_summary?.absent_days || 0}</Text>
                        </View>
                        <View style={styles.detailItem}>
                          <Text style={typography.caption}>Leaves</Text>
                          <Text style={styles.detailValue}>{(p.attendance_summary?.casual_leaves || 0) + (p.attendance_summary?.paid_sick_leaves || 0) + (p.attendance_summary?.unpaid_sick_leaves || 0)}</Text>
                        </View>
                        <View style={styles.detailItem}>
                          <Text style={typography.caption}>Late</Text>
                          <Text style={styles.detailValue}>{p.attendance_summary?.late_arrivals || 0}</Text>
                        </View>
                      </View>
                      <View style={[styles.divider, { borderColor: colors.GRAY_LIGHT }]} />
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.sm }}>
                        <Text style={[typography.bodySmall, { color: colors.ERROR }]}>Deductions: Rs {p.total_deductions}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </View>
        )}

        {/* SALARY MANAGEMENT TAB */}
        {activeTab === 'salary' && (
          <View>
            <ModernCard variant="elevated" light={true} style={shadows.light}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md }}>
                <Ionicons name="cash-outline" size={18} color={colors.BLUE} />
                <Text style={styles.sectionTitle}>Salary Management</Text>
              </View>
              <Text style={[typography.bodySmall, { marginBottom: spacing.md }]}>Set or update employee base salary</Text>

              {/* Employee Selector */}
              <View style={{ marginBottom: spacing.sm }}>
                <TouchableOpacity
                  style={styles.employeeSelector}
                  onPress={() => setShowEmployeePicker(!showEmployeePicker)}
                >
                  <Ionicons name="person-outline" size={18} color={colors.TEXT_LIGHT} style={{ marginRight: 8 }} />
                  <Text style={[styles.employeeSelectorText, !selectedEmployee && { color: colors.TEXT_LIGHT }]}>
                    {selectedEmployee
                      ? (employees.find(e => e.username === selectedEmployee)?.name || selectedEmployee)
                      : 'Select Employee'}
                  </Text>
                  <Ionicons name={showEmployeePicker ? 'chevron-up' : 'chevron-down'} size={16} color={colors.TEXT_LIGHT} />
                </TouchableOpacity>

                {showEmployeePicker && (
                  <View style={styles.employeeDropdown}>
                    {employees.length === 0 ? (
                      <Text style={[typography.caption, { padding: spacing.md }]}>No employees loaded. Refresh the page.</Text>
                    ) : (
                      employees.map(emp => (
                        <TouchableOpacity
                          key={emp.username}
                          style={[styles.employeeOption, selectedEmployee === emp.username && styles.employeeOptionActive]}
                          onPress={() => {
                            setSelectedEmployee(emp.username);
                            setShowEmployeePicker(false);
                          }}
                        >
                          <View style={styles.empOptionAvatar}>
                            <Text style={styles.empOptionAvatarText}>{(emp.name || emp.username).charAt(0)}</Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.empOptionName}>{emp.name}</Text>
                            <Text style={styles.empOptionId}>{emp.username} {emp.department ? `• ${emp.department}` : ''}</Text>
                          </View>
                          {selectedEmployee === emp.username && (
                            <Ionicons name="checkmark-circle" size={18} color={colors.BLUE} />
                          )}
                        </TouchableOpacity>
                      ))
                    )}
                  </View>
                )}
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <ModernInput
                  placeholder="Gross Salary (Rs)"
                  value={grossSalary}
                  onChangeText={setGrossSalary}
                  keyboardType="numeric"
                  icon="cash-outline"
                  style={{ flex: 1, marginRight: spacing.sm, marginBottom: 0 }}
                />

                <ModernButton
                  title={editingSalaryId ? 'Update' : 'Set Salary'}
                  onPress={handleSalarySubmit}
                  loading={salaryLoading}
                  icon={editingSalaryId ? 'refresh-outline' : 'add'}
                  style={{ minWidth: 140 }}
                />
              </View>
            </ModernCard>

            {/* Salary Records List */}
            <ModernCard variant="elevated" light={true} style={[shadows.light, { marginTop: spacing.lg }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name="list-outline" size={18} color={colors.BLUE} />
                  <Text style={styles.sectionTitle}>Employee Salary Records</Text>
                </View>
                <TouchableOpacity
                  style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: `${colors.BLUE}10`, alignItems: 'center', justifyContent: 'center' }}
                  onPress={loadSalaries}
                  disabled={salaryLoading}
                >
                  {salaryLoading
                    ? <ActivityIndicator color={colors.BLUE} size="small" />
                    : <Ionicons name="refresh" size={20} color={colors.BLUE} />
                  }
                </TouchableOpacity>
              </View>

              {salaryLoading ? (
                <View style={styles.centerLoader}>
                  <ActivityIndicator color={colors.BLUE} size="large" />
                </View>
              ) : salaryList.length === 0 ? (
                <View style={{ alignItems: 'center', paddingVertical: spacing.xxxl }}>
                  <Ionicons name="cash-outline" size={48} color={colors.TEXT_LIGHT} />
                  <Text style={[typography.bodySmall, { marginTop: spacing.md }]}>No salary records found.</Text>
                  <Text style={[typography.caption, { color: colors.TEXT_LIGHT, marginTop: spacing.xs }]}>Set salaries for employees above.</Text>
                </View>
              ) : (
                <View>
                  {salaryList.map((s, i) => (
                    <View key={s.id || i} style={styles.salaryRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.empName}>{s.employee_name || s.employee_id}</Text>
                        <Text style={[typography.caption, { color: '#4B5563' }]}>{s.employee_id} {s.department ? `• ${s.department}` : ''}</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end', marginRight: spacing.md }}>
                        <Text style={styles.netSalary}>Rs {s.gross_salary}</Text>
                        <Text style={[typography.caption, { color: colors.SUCCESS }]}>Gross Salary</Text>
                      </View>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TouchableOpacity style={styles.iconBtn} onPress={() => handleEditSalary(s)}>
                          <Ionicons name="create-outline" size={18} color={colors.BLUE} />
                        </TouchableOpacity>

                      </View>
                    </View>
                  ))}
                </View>
              )}
            </ModernCard>
          </View>
        )}
      </ModernCard>
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollPad: { padding: spacing.lg, paddingBottom: 40 },
  pageTitle: { fontSize: 20, fontWeight: '800', color: colors.TEXT_DARK },
  monthSelector: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.lg },
  centerLoader: { alignItems: 'center', paddingVertical: spacing.xxxl },
  summaryCard: { borderRadius: borderRadius.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.SUCCESS_BORDER },
  summaryLabel: { fontSize: 12, color: colors.TEXT_MUTED, fontWeight: '600' },
  summaryValue: { fontSize: 28, fontWeight: '800', color: colors.TEXT_DARK },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: colors.TEXT_MUTED, letterSpacing: 0.5, marginBottom: spacing.md },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.TEXT_DARK, marginLeft: spacing.sm },
  empCard: { backgroundColor: colors.WHITE, borderRadius: borderRadius.md, padding: spacing.md, marginBottom: spacing.md, borderWidth: 1, borderColor: colors.BLUE_MUTED },
  divider: { borderBottomWidth: 1, marginVertical: spacing.sm },
  empName: { fontSize: 14, fontWeight: '700', color: colors.TEXT_DARK },
  netSalary: { fontSize: 18, fontWeight: '800', color: colors.SUCCESS },
  detailGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs },
  detailItem: { width: '25%', paddingHorizontal: spacing.xs, marginBottom: spacing.xs },
  detailValue: { fontSize: 13, fontWeight: '700', color: colors.TEXT_DARK, marginTop: 2 },
  modernPillRow: { flexDirection: 'row', backgroundColor: colors.GRAY_BG, borderRadius: borderRadius.lg, padding: 4, marginBottom: spacing.lg },
  modernPill: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.sm, borderRadius: borderRadius.md, gap: 6 },
  modernPillActive: { backgroundColor: colors.BLUE, ...shadows.medium },
  modernPillText: { fontSize: 12, fontWeight: '600', color: colors.TEXT_MUTED },
  modernPillTextActive: { color: colors.WHITE, fontWeight: '700' },
  // Salary Management Styles
  employeeSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.GRAY_BG,
    borderWidth: 1.5,
    borderColor: colors.BLUE_MUTED,
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    height: 46,
  },
  employeeSelectorText: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.TEXT_DARK },
  employeeDropdown: {
    backgroundColor: colors.WHITE,
    borderWidth: 1,
    borderColor: colors.BLUE_MUTED,
    borderRadius: borderRadius.md,
    marginTop: 4,
    maxHeight: 200,
    overflow: 'hidden',
    ...shadows.medium,
  },
  employeeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.GRAY_LIGHT,
  },
  employeeOptionActive: { backgroundColor: `${colors.BLUE}08` },
  empOptionAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.BLUE_MUTED,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  empOptionAvatarText: { color: colors.BLUE, fontWeight: '800', fontSize: 13 },
  empOptionName: { fontSize: 13, fontWeight: '700', color: colors.TEXT_DARK },
  empOptionId: { fontSize: 11, color: colors.TEXT_LIGHT, marginTop: 1 },
  salaryRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md, borderBottomWidth: 1, borderColor: colors.GRAY_LIGHT },
  iconBtn: { padding: 6, borderRadius: borderRadius.sm, backgroundColor: colors.GRAY_BG },
});