import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, StyleSheet, Dimensions, Platform, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import CompanyCalendarScreen from './CompanyCalendarScreen';
import { ModernCard, ModernInput, ModernButton, ModernBadge, colors, spacing, borderRadius, shadows, typography } from './UIComponents';

export default function AdminPayrollScreen({ user, currentMonth, openCalendarProp, notify, employees = [] }) {
  const [activeTab, setActiveTab] = useState('payroll');
  const [loading, setLoading] = useState(false);

  // Calendar Tab State
  const [holidays, setHolidays] = useState([]);
  const [newHolidayName, setNewHolidayName] = useState('');
  const [newHolidayDate, setNewHolidayDate] = useState('');
  const [weeklyOffConfig, setWeeklyOffConfig] = useState('sat_sun');

  // Calendar Override State
  const [overrideDate, setOverrideDate] = useState('');
  const [overrideType, setOverrideType] = useState('Company Holiday');
  const [overrideName, setOverrideName] = useState('');

  // Payroll Tab State
  const [month, setMonth] = useState(currentMonth);
  const [payrollData, setPayrollData] = useState([]);
  const [payrollStatus, setPayrollStatus] = useState(null);
  const [payrollDoc, setPayrollDoc] = useState(null);
  const [emailSending, setEmailSending] = useState(false);
  const [selectedPayslip, setSelectedPayslip] = useState(null);
  const [showPayslipModal, setShowPayslipModal] = useState(false);

  // Salary Management Tab State
  const [salaryList, setSalaryList] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [grossSalary, setGrossSalary] = useState('');
  const [editingSalaryId, setEditingSalaryId] = useState(null);
  const [showEmployeePicker, setShowEmployeePicker] = useState(false);

  useEffect(() => {
    if (activeTab === 'calendar') loadCalendarSettings();
    if (activeTab === 'payroll') loadPayroll();
    if (activeTab === 'salary') loadSalaries();
  }, [activeTab, month]);

  const loadCalendarSettings = async () => {
    setLoading(true);
    try {
      const hRes = await api.getHolidays();
      setHolidays(hRes.holidays || []);
    } catch (err) {
      notify('error', 'Failed to load calendar settings');
    } finally { setLoading(false); }
  };

  const handleAddHoliday = async () => {
    if (!newHolidayName || !newHolidayDate) { notify('error', 'Fill name and date YYYY-MM-DD'); return; }
    setLoading(true);
    try {
      await api.addHoliday(newHolidayName, newHolidayDate, 'Public');
      notify('success', 'Holiday added!');
      setNewHolidayName(''); setNewHolidayDate('');
      loadCalendarSettings();
    } catch (err) {
      notify('error', err.message || 'Failed to add holiday');
    } finally { setLoading(false); }
  };

  const handleAddOverride = async () => {
    if (!overrideDate) { notify('error', 'Date (YYYY-MM-DD) is required'); return; }
    setLoading(true);
    try {
      if (overrideType === 'Company Holiday' && overrideName) {
        await api.addHoliday(overrideName, overrideDate, overrideType);
      }
      await api.overrideCalendarDay(overrideDate, overrideType);
      notify('success', `${overrideType} set for ${overrideDate}!`);
      setOverrideDate(''); setOverrideName('');
      loadCalendarSettings();
    } catch (err) {
      notify('error', err.message || 'Failed to set override');
    } finally { setLoading(false); }
  };

  const loadPayroll = async () => {
    setLoading(true);
    try {
      const res = await api.getPayrollHistory(month);
      if (res.payrolls && res.payrolls.length > 0) {
        setPayrollData(res.payrolls[0].records || []);
        setPayrollStatus(res.payrolls[0].status);
        setPayrollDoc(res.payrolls[0]);
      } else {
        setPayrollData([]);
        setPayrollStatus(null);
        setPayrollDoc(null);
      }
    } catch (err) {
      notify('error', 'Failed to load payroll');
    } finally { setLoading(false); }
  };

  const handleGeneratePayroll = async () => {
    setLoading(true);
    try {
      await api.generatePayroll(month, user?.username || 'admin');
      notify('success', 'Payroll generated successfully!');
      loadPayroll();
    } catch (err) {
      notify('error', err.message || 'Failed to generate payroll');
    } finally { setLoading(false); }
  };

  const handleRegeneratePayroll = () => {
    Alert.alert(
      'Regenerate Payroll?',
      `This will overwrite the existing ${payrollStatus} payroll for ${month} with fresh calculations. This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Regenerate',
          style: 'destructive',
          onPress: handleGeneratePayroll,
        },
      ]
    );
  };

  const handleApprovePayroll = async () => {
    setLoading(true);
    try {
      await api.approvePayroll(month, 'Approved', user?.username || 'admin');
      notify('success', 'Payroll approved!');
      loadPayroll();
    } catch (err) {
      notify('error', err.message || 'Failed to approve payroll');
    } finally { setLoading(false); }
  };

  const handleSendPayslipsToAll = async () => {
    if (payrollData.length === 0) {
      notify('error', 'No payroll records to send');
      return;
    }
    setEmailSending(true);
    try {
      const res = await api.sendPayslipToAll(month, payrollData);
      if (res.failed > 0) {
        notify('warning', `Sent to ${res.sent} employees. Failed for: ${res.failed_employees.join(', ')}`);
      } else {
        notify('success', `Payslips emailed to all ${res.sent} employees successfully!`);
      }
    } catch (err) {
      notify('error', err.message || 'Failed to send bulk payslips');
    } finally {
      setEmailSending(false);
    }
  };

  const handleSendSinglePayslip = async (employeeRecord) => {
    setLoading(true);
    try {
      await api.sendPayslipEmail(employeeRecord.employee_id, month, employeeRecord);
      notify('success', `Payslip sent to ${employeeRecord.employee_name || employeeRecord.employee_id} successfully!`);
    } catch (err) {
      notify('error', err.message || 'Failed to send payslip email');
    } finally {
      setLoading(false);
    }
  };

  const handleViewPayslip = (employeeRecord) => {
    setSelectedPayslip(employeeRecord);
    setShowPayslipModal(true);
  };

  // ─── SALARY MANAGEMENT ──────────────────────────────────────────
  const loadSalaries = async () => {
    setLoading(true);
    try {
      const res = await api.getSalaries();
      setSalaryList(res.salaries || []);
    } catch (err) {
      notify('error', 'Failed to load salary data');
    } finally { setLoading(false); }
  };

  const handleSalarySubmit = async () => {
    if (!selectedEmployee || !grossSalary) {
      notify('error', 'Select an employee and enter gross salary');
      return;
    }
    setLoading(true);
    try {
      await api.setEmployeeSalary(selectedEmployee, grossSalary, user?.username || 'admin');
      notify('success', editingSalaryId ? 'Salary updated!' : 'Salary set!');
      setSelectedEmployee(''); setGrossSalary('');
      setEditingSalaryId(null);
      loadSalaries();
    } catch (err) {
      notify('error', err.message || 'Failed to save salary');
    } finally { setLoading(false); }
  };

  const handleEditSalary = (item) => {
    setSelectedEmployee(item.employee_id);
    setGrossSalary(String(item.gross_salary));
    setEditingSalaryId(item.id);
  };

  const handleDeleteSalary = async (employeeId) => {
    setLoading(true);
    try {
      await api.deleteEmployeeSalary(employeeId, user?.username || 'admin');
      notify('success', 'Salary record removed');
      loadSalaries();
    } catch (err) {
      notify('error', err.message || 'Failed to remove salary');
    } finally { setLoading(false); }
  };

  const statusVariant = payrollStatus === 'Approved' ? 'success' : payrollStatus === 'Generated' ? 'warning' : payrollStatus === 'Draft' ? 'info' : 'default';

  const tabs = [
    { k: 'calendar', i: 'calendar-outline', l: 'Calendar' },
    { k: 'payroll', i: 'calculator-outline', l: 'Run Payroll' },
    { k: 'salary', i: 'cash-outline', l: 'Salary' },
  ];

  return (
    <ScrollView contentContainerStyle={[styles.scrollPad, Platform.OS === 'web' && { maxWidth: 1000, alignSelf: 'center' }]}>
      {/* Header */}
      <ModernCard variant="elevated" light={true} style={shadows.medium}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.lg }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.pageTitle}>Payroll Management</Text>
            <Text style={typography.bodySmall}>Manage holidays and payroll processing</Text>
          </View>
          <View style={{ width: 48, height: 48, borderRadius: borderRadius.lg, backgroundColor: `${colors.BLUE}15`, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="cash" size={24} color={colors.BLUE} />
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
              <Ionicons name={t.i} size={15} color={activeTab === t.k ? colors.WHITE : colors.TEXT_MUTED} />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[styles.modernPillText, activeTab === t.k && styles.modernPillTextActive]}
              >{t.l}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ModernCard>

      {/* CALENDAR TAB */}
      {activeTab === 'calendar' && (
        <View>
          <CompanyCalendarScreen user={user} notify={notify} />
        </View>
      )}

      {/* PAYROLL TAB */}
      {activeTab === 'payroll' && (
        <ModernCard variant="elevated" light={true} style={shadows.light}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md }}>
            <Ionicons name="calculator-outline" size={18} color={colors.BLUE} />
            <Text style={styles.sectionTitle}>Payroll Generator</Text>
          </View>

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

          {payrollStatus && (
            <View style={{ marginBottom: spacing.md }}>
              <View style={styles.statusRow}>
                <Text style={typography.body}>Status: </Text>
                <ModernBadge label={payrollStatus} variant={statusVariant} size="large" />
              </View>
              {payrollDoc?.generated_by && (
                <Text style={[typography.caption, { color: colors.TEXT_MUTED, marginTop: 4 }]}>
                  Generated by: <Text style={{ fontWeight: '700', color: colors.TEXT_DARK }}>{payrollDoc.generated_by}</Text>
                  {payrollDoc.generated_at ? ` on ${new Date(payrollDoc.generated_at).toLocaleDateString()}` : ''}
                </Text>
              )}
              {payrollDoc?.approved_by && (
                <Text style={[typography.caption, { color: colors.TEXT_MUTED, marginTop: 2 }]}>
                  Approved by: <Text style={{ fontWeight: '700', color: colors.TEXT_DARK }}>{payrollDoc.approved_by}</Text>
                  {payrollDoc.approved_at ? ` on ${new Date(payrollDoc.approved_at).toLocaleDateString()}` : ''}
                </Text>
              )}
            </View>
          )}

          <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, flexWrap: 'wrap' }}>
            {!payrollStatus || payrollStatus === 'Draft' ? (
              <ModernButton title="Generate Payroll" onPress={handleGeneratePayroll} loading={loading} icon="play-circle" style={{ flex: 1, minWidth: 160 }} />
            ) : payrollStatus === 'Generated' ? (
              <ModernButton title="Approve Payroll" onPress={handleApprovePayroll} loading={loading} variant="success" icon="checkmark-circle" style={{ flex: 1, minWidth: 160 }} />
            ) : null}

            {payrollStatus && payrollStatus !== 'Locked' && payrollStatus !== 'Draft' && (
              <ModernButton title="Regenerate" onPress={handleRegeneratePayroll} loading={loading} variant="warning" icon="refresh" style={{ flex: 1, minWidth: 160 }} />
            )}

            {payrollStatus && (
              <ModernButton 
                title="Send Payslips" 
                onPress={handleSendPayslipsToAll} 
                loading={emailSending} 
                icon="mail" 
                style={{ flex: 1, minWidth: 160, backgroundColor: '#1D4ED8' }} 
              />
            )}
          </View>

          {loading ? <View style={styles.centerLoader}><ActivityIndicator color={colors.BLUE} size="large" /></View> :
            payrollData.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: spacing.xxxl }}>
                <Ionicons name="document-text-outline" size={48} color={colors.TEXT_LIGHT} />
                <Text style={[typography.bodySmall, { marginTop: spacing.md }]}>No payroll records.</Text>
              </View>
            ) : (
              <View style={styles.payrollList}>
                {payrollData.map((p, i) => (
                  <View key={i} style={styles.payrollCard}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
                      <View>
                        <Text style={styles.empName}>{p.employee_name || p.employee_id}</Text>
                        <Text style={[typography.caption, { color: '#4B5563' }]}>{p.employee_id}</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.netSalary}>Rs {p.net_salary}</Text>
                        <Text style={[styles.detailLabel, { color: colors.SUCCESS }]}>Net Salary</Text>
                      </View>
                    </View>
                    <View style={[styles.divider, { borderColor: colors.GRAY_LIGHT }]} />
                    <View style={styles.detailGrid}>
                      <View style={styles.detailItem}>
                        <Text style={styles.detailLabel}>Gross</Text>
                        <Text style={styles.detailValue}>Rs {p.gross_salary}</Text>
                      </View>
                      <View style={styles.detailItem}>
                        <Text style={styles.detailLabel}>Days</Text>
                        <Text style={styles.detailValue}>{p.actual_payable_working_days}</Text>
                      </View>
                      <View style={styles.detailItem}>
                        <Text style={styles.detailLabel}>Present</Text>
                        <Text style={styles.detailValue}>{p.attendance_summary.present_days}</Text>
                      </View>
                      <View style={styles.detailItem}>
                        <Text style={styles.detailLabel}>Absent</Text>
                        <Text style={[styles.detailValue, { color: colors.ERROR }]}>{p.attendance_summary.absent_days}</Text>
                      </View>
                      <View style={styles.detailItem}>
                        <Text style={styles.detailLabel}>Leaves</Text>
                        <Text style={styles.detailValue}>{p.attendance_summary.casual_leaves + p.attendance_summary.paid_sick_leaves + p.attendance_summary.unpaid_sick_leaves}</Text>
                      </View>
                      <View style={styles.detailItem}>
                        <Text style={styles.detailLabel}>Late</Text>
                        <Text style={styles.detailValue}>{p.attendance_summary.late_arrivals || 0}</Text>
                      </View>
                    </View>
                    <View style={[styles.divider, { borderColor: colors.GRAY_LIGHT }]} />
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.sm }}>
                      <Text style={[typography.bodySmall, { color: colors.ERROR }]}>Deductions: Rs {p.total_deductions}</Text>
                      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                        <TouchableOpacity
                          style={[styles.sendEmailBtn, { backgroundColor: `${colors.SUCCESS}15`, borderColor: colors.SUCCESS }]}
                          onPress={() => handleViewPayslip(p)}
                        >
                          <Ionicons name="eye-outline" size={14} color={colors.SUCCESS} style={{ marginRight: 4 }} />
                          <Text style={[styles.sendEmailBtnText, { color: colors.SUCCESS }]}>View Payslip</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.sendEmailBtn}
                          onPress={() => handleSendSinglePayslip(p)}
                        >
                          <Ionicons name="mail-outline" size={14} color={colors.BLUE} style={{ marginRight: 4 }} />
                          <Text style={styles.sendEmailBtnText}>Send Payslip</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            )
          }
        </ModernCard>
      )}

      {/* PAYSLIP MODAL */}
      {showPayslipModal && selectedPayslip && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Employee Payslip</Text>
              <TouchableOpacity onPress={() => setShowPayslipModal(false)}>
                <Ionicons name="close" size={24} color={colors.TEXT_DARK} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.payslipScroll}>
              <View style={styles.payslipSection}>
                <Text style={styles.payslipSectionTitle}>Personal Details</Text>
                <View style={styles.payslipDetailsGrid}>
                  <View style={styles.payslipDetailItem}>
                    <Text style={styles.payslipLabel}>Employee ID</Text>
                    <Text style={styles.payslipValue}>{selectedPayslip.employee_id}</Text>
                  </View>
                  <View style={styles.payslipDetailItem}>
                    <Text style={styles.payslipLabel}>Gross Salary</Text>
                    <Text style={[styles.payslipValue, { color: colors.BLUE }]}>Rs {selectedPayslip.gross_salary}</Text>
                  </View>
                  <View style={styles.payslipDetailItem}>
                    <Text style={styles.payslipLabel}>Payable Days</Text>
                    <Text style={styles.payslipValue}>{selectedPayslip.actual_payable_working_days}</Text>
                  </View>
                  <View style={styles.payslipDetailItem}>
                    <Text style={styles.payslipLabel}>Daily Rate</Text>
                    <Text style={styles.payslipValue}>Rs {selectedPayslip.daily_salary}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.payslipSection}>
                <Text style={styles.payslipSectionTitle}>Attendance Summary</Text>
                <View style={styles.payslipSummaryRow}>
                  <View style={[styles.payslipSummaryCard, { backgroundColor: `${colors.SUCCESS}20` }]}>
                    <Ionicons name="checkmark-circle-outline" size={20} color={colors.SUCCESS} />
                    <Text style={styles.payslipSummaryValue}>{selectedPayslip.attendance_summary.present_days}</Text>
                    <Text style={styles.payslipSummaryLabel}>Present</Text>
                  </View>
                  <View style={[styles.payslipSummaryCard, { backgroundColor: `${colors.WARNING}20` }]}>
                    <Ionicons name="alert-circle-outline" size={20} color={colors.WARNING} />
                    <Text style={styles.payslipSummaryValue}>{selectedPayslip.attendance_summary.half_days}</Text>
                    <Text style={styles.payslipSummaryLabel}>Half Days</Text>
                  </View>
                  <View style={[styles.payslipSummaryCard, { backgroundColor: `${colors.ERROR}20` }]}>
                    <Ionicons name="close-circle-outline" size={20} color={colors.ERROR} />
                    <Text style={styles.payslipSummaryValue}>{selectedPayslip.attendance_summary.absent_days}</Text>
                    <Text style={styles.payslipSummaryLabel}>Absent</Text>
                  </View>
                </View>
                <View style={styles.payslipDetailsGrid}>
                  <View style={styles.payslipDetailItem}>
                    <Text style={styles.payslipLabel}>Paid Sick Leave</Text>
                    <Text style={styles.payslipValue}>{selectedPayslip.attendance_summary.paid_sick_leaves} days</Text>
                  </View>
                  <View style={styles.payslipDetailItem}>
                    <Text style={styles.payslipLabel}>Unpaid Sick Leave</Text>
                    <Text style={[styles.payslipValue, { color: colors.ERROR }]}>{selectedPayslip.attendance_summary.unpaid_sick_leaves} days</Text>
                  </View>
                  <View style={styles.payslipDetailItem}>
                    <Text style={styles.payslipLabel}>Casual Leaves</Text>
                    <Text style={styles.payslipValue}>{selectedPayslip.attendance_summary.casual_leaves} days</Text>
                  </View>
                </View>
              </View>

              <View style={styles.payslipSection}>
                <Text style={[styles.payslipSectionTitle, { color: colors.ERROR }]}>Deductions</Text>
                <View style={styles.payslipDeductionRow}>
                  <Text style={styles.payslipDeductionLabel}>Half Day Deductions</Text>
                  <Text style={styles.payslipDeductionValue}>Rs {selectedPayslip.deductions_breakdown.half_day}</Text>
                </View>
                <View style={styles.payslipDeductionRow}>
                  <Text style={styles.payslipDeductionLabel}>Casual Leave Deductions</Text>
                  <Text style={styles.payslipDeductionValue}>Rs {selectedPayslip.deductions_breakdown.casual_leave}</Text>
                </View>
                <View style={styles.payslipDeductionRow}>
                  <Text style={styles.payslipDeductionLabel}>Unpaid Sick Leave</Text>
                  <Text style={styles.payslipDeductionValue}>Rs {selectedPayslip.deductions_breakdown.additional_sick_leave}</Text>
                </View>
                <View style={styles.payslipDeductionRow}>
                  <Text style={styles.payslipDeductionLabel}>Absent Deductions</Text>
                  <Text style={styles.payslipDeductionValue}>Rs {selectedPayslip.deductions_breakdown.absent}</Text>
                </View>
                <View style={[styles.payslipTotalRow, { backgroundColor: `${colors.ERROR}15` }]}>
                  <Text style={[styles.payslipTotalLabel, { color: colors.ERROR }]}>Total Deductions</Text>
                  <Text style={[styles.payslipTotalValue, { color: colors.ERROR }]}>Rs {selectedPayslip.total_deductions}</Text>
                </View>
              </View>

              <View style={[styles.payslipSection, { marginBottom: 24 }]}>
                <View style={[styles.payslipTotalRow, { backgroundColor: `${colors.SUCCESS}15` }]}>
                  <Text style={[styles.payslipTotalLabel, { color: colors.SUCCESS, fontSize: 16, fontWeight: '800' }]}>NET SALARY</Text>
                  <Text style={[styles.payslipTotalValue, { color: colors.SUCCESS, fontSize: 18, fontWeight: '800' }]}>Rs {selectedPayslip.net_salary}</Text>
                </View>
              </View>
            </ScrollView>
          </View>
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

            <View style={{ marginBottom: spacing.sm }}>
              <TouchableOpacity
                style={styles.employeeSelector}
                onPress={() => setShowEmployeePicker(!showEmployeePicker)}
              >
                <Ionicons name="person-outline" size={18} color={colors.TEXT_LIGHT} style={{ marginRight: 8 }} />
                <Text style={[styles.employeeSelectorText, !selectedEmployee && { color: colors.TEXT_LIGHT }]}>
                  {selectedEmployee
                    ? (employees.find(e => e.username === selectedEmployee)?.name || employees.find(e => e.employee_id === selectedEmployee)?.name || selectedEmployee)
                    : 'Select Employee'}
                </Text>
                <Ionicons name={showEmployeePicker ? 'chevron-up' : 'chevron-down'} size={16} color={colors.TEXT_LIGHT} />
              </TouchableOpacity>

              {showEmployeePicker && (
                <View style={styles.employeeDropdown}>
                  {employees.length === 0 ? (
                    <Text style={[typography.caption, { padding: spacing.md }]}>No employees loaded.</Text>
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
                loading={loading} 
                icon={editingSalaryId ? 'refresh-outline' : 'add'} 
                style={{ minWidth: 140 }} 
              />
            </View>
          </ModernCard>

          {/* Salary List */}
          <ModernCard variant="elevated" light={true} style={[shadows.light, { marginTop: spacing.lg }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="list-outline" size={16} color={colors.BLUE} />
                <Text style={styles.sectionTitle}>Employee Salary Records</Text>
              </View>
              <TouchableOpacity
                style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: `${colors.BLUE}10`, alignItems: 'center', justifyContent: 'center' }}
                onPress={loadSalaries}
                disabled={loading}
              >
                {loading
                  ? <ActivityIndicator color={colors.BLUE} size="small" />
                  : <Ionicons name="refresh" size={20} color={colors.BLUE} />
                }
              </TouchableOpacity>
            </View>

            {salaryList.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: spacing.xxxl }}>
                <Ionicons name="cash-outline" size={48} color={colors.TEXT_LIGHT} />
                <Text style={[typography.bodySmall, { marginTop: spacing.md }]}>No salary records found.</Text>
              </View>
            ) : (
              <View style={styles.salaryList}>
                {salaryList.map((s, i) => (
                  <View key={s.id || i} style={styles.salaryRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.empName}>{s.employee_name || s.employee_id}</Text>
                      <Text style={[typography.caption, { color: '#4B5563' }]}>{s.employee_id} {s.department ? `• ${s.department}` : ''}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', marginRight: spacing.md }}>
                      <Text style={styles.netSalary}>Rs {s.gross_salary}</Text>
                      <Text style={[styles.detailLabel, { color: colors.SUCCESS }]}>Gross Salary</Text>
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
    </ScrollView>
  );
}

const CTRL_HEIGHT = 48;

const styles = StyleSheet.create({
  scrollPad: { padding: 16, paddingBottom: 40 },
  pageTitle: { fontSize: 20, fontWeight: '800', color: colors.TEXT_DARK },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: colors.TEXT_DARK, marginLeft: 8 },
  centerLoader: { alignItems: 'center', paddingVertical: 32 },

  // ── TABS ──────────────────────────────────────────────────────────────
  modernPillRow: {
    flexDirection: 'row',
    backgroundColor: colors.GRAY_BG,
    borderRadius: borderRadius.lg,
    padding: 4,
    height: 48,
    alignItems: 'center',
  },
  modernPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
    borderRadius: borderRadius.md,
    paddingHorizontal: 8,
    gap: 5,
  },
  modernPillActive: { backgroundColor: colors.BLUE, ...shadows.medium },
  modernPillText: { fontSize: 11, fontWeight: '600', color: colors.TEXT_MUTED, flexShrink: 1 },
  modernPillTextActive: { color: colors.WHITE, fontWeight: '700' },

  // ── MONTH SELECTOR ────────────────────────────────────────────────────
  monthSelector: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 16 },

  // ── PAYROLL ACTION BUTTONS ────────────────────────────────────────────
  actionRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    borderRadius: borderRadius.md,
    paddingHorizontal: 14,
  },
  actionBtnIcon: { marginRight: 6 },
  actionBtnText: { color: colors.WHITE, fontSize: 13, fontWeight: '700' },

  // ── CALENDAR FORM ─────────────────────────────────────────────────────
  formRow: { flexDirection: 'row', alignItems: 'center' },
  typeSelector: { flexDirection: 'row', marginTop: 8, marginBottom: 8 },
  typePill: {
    flex: 1,
    height: CTRL_HEIGHT,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.BLUE_MUTED,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 4,
  },
  typePillActive: { backgroundColor: colors.BLUE, borderColor: colors.BLUE_LIGHT },
  typePillText: { fontSize: 12, fontWeight: '600', color: colors.TEXT_MUTED },
  typePillTextActive: { color: colors.WHITE },

  // ── PAYROLL CARDS ─────────────────────────────────────────────────────
  payrollList: { marginTop: 16 },
  payrollCard: {
    backgroundColor: colors.GRAY_BG,
    borderRadius: borderRadius.md,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.BLUE_MUTED,
  },

  // ── PAYSLIP MODAL ─────────────────────────────────────────────────────
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: colors.WHITE,
    borderRadius: borderRadius.xl,
    width: '100%',
    maxWidth: 500,
    maxHeight: '85%',
    ...shadows.strong,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.GRAY_LIGHT,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.TEXT_DARK,
  },
  payslipScroll: {
    padding: 20,
  },
  payslipSection: {
    marginBottom: 24,
  },
  payslipSectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.TEXT_MUTED,
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  payslipDetailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -8,
  },
  payslipDetailItem: {
    width: '50%',
    paddingHorizontal: 8,
    marginBottom: 12,
  },
  payslipLabel: {
    fontSize: 11,
    color: colors.TEXT_LIGHT,
    fontWeight: '600',
    marginBottom: 2,
  },
  payslipValue: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.TEXT_DARK,
  },
  payslipSummaryRow: {
    flexDirection: 'row',
    marginHorizontal: -6,
    marginBottom: 12,
  },
  payslipSummaryCard: {
    flex: 1,
    marginHorizontal: 6,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    alignItems: 'center',
    borderWidth: 1,
  },
  payslipSummaryValue: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.TEXT_DARK,
    marginTop: 4,
  },
  payslipSummaryLabel: {
    fontSize: 11,
    color: colors.TEXT_MUTED,
    fontWeight: '600',
    marginTop: 2,
  },
  payslipDeductionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.GRAY_LIGHT,
  },
  payslipDeductionLabel: {
    fontSize: 13,
    color: colors.TEXT_MUTED,
  },
  payslipDeductionValue: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.TEXT_DARK,
  },
  payslipTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginTop: spacing.sm,
  },
  payslipTotalLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  payslipTotalValue: {
    fontSize: 14,
    fontWeight: '800',
  },
  divider: { borderBottomWidth: 1, marginVertical: 8 },
  netSalary: { fontSize: 18, fontWeight: '800', color: colors.SUCCESS },
  detailGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  detailItem: { width: '25%', paddingHorizontal: 4, marginBottom: 4 },
  detailValue: { fontSize: 13, fontWeight: '700', color: colors.TEXT_DARK, marginTop: 2 },
  detailLabel: { fontSize: 12, fontWeight: '600', color: '#4B5563' },

  // ── SEND EMAIL BUTTON ─────────────────────────────────────────────────
  sendEmailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    height: 36,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.BLUE_MUTED,
    backgroundColor: `${colors.BLUE}10`,
  },
  sendEmailBtnText: { fontSize: 12, fontWeight: '600', color: colors.BLUE },

  // ── SALARY FORM ───────────────────────────────────────────────────────
  salaryForm: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  salarySubmitBtn: {
    height: CTRL_HEIGHT,
    minWidth: 110,
    backgroundColor: colors.BLUE,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  salarySubmitBtnText: {
    color: colors.WHITE,
    fontSize: 13,
    fontWeight: '700',
  },

  // ── SALARY LIST HEADER ────────────────────────────────────────────────
  salaryListHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    minHeight: 36,
  },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.sm,
    backgroundColor: `${colors.BLUE}10`,
    borderWidth: 1,
    borderColor: colors.BLUE_MUTED,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── SALARY ROWS ───────────────────────────────────────────────────────
  salaryList: { marginTop: 8 },
  salaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderColor: colors.GRAY_LIGHT,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.GRAY_BG,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── EMPLOYEE SELECTOR ─────────────────────────────────────────────────
  employeeSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.GRAY_BG,
    borderWidth: 1.5,
    borderColor: colors.BLUE_MUTED,
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    height: CTRL_HEIGHT,
    marginBottom: 8,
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
    paddingVertical: 10,
    paddingHorizontal: 16,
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
    marginRight: 8,
  },
  empOptionAvatarText: { color: colors.BLUE, fontWeight: '800', fontSize: 13 },
  empOptionName: { fontSize: 13, fontWeight: '700', color: colors.TEXT_DARK },
  empOptionId: { fontSize: 11, color: colors.TEXT_LIGHT, marginTop: 1 },
});
