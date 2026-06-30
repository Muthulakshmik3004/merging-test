import React, { useState, useEffect, useRef } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { ModernCard, ModernBadge, colors, spacing, typography, shadows } from './UIComponents';

export default function SentEmailsScreen({ notify }) {
  const [emails, setEmails] = useState([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filterType, setFilterType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const mountedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    loadEmails(1);
    return () => { mountedRef.current = false; };
  }, []);

  useEffect(() => {
    if (!mountedRef.current) return;
    loadEmails(1);
  }, [filterType, filterStatus]);

  const loadEmails = async (pageNum = 1) => {
    setLoading(true);
    try {
      const res = await api.getSentEmails(pageNum, 50, filterType, filterStatus);
      setEmails(res.emails || []);
      setPage(res.page || 1);
      setTotalPages(res.total_pages || 1);
    } catch (err) {
      notify('error', err.message || 'Failed to load sent emails');
    } finally { setLoading(false); }
  };

  const applyFilters = () => {
    loadEmails(1);
  };

  const clearFilters = () => {
    setFilterType('');
    setFilterStatus('');
    setTimeout(() => loadEmails(1), 0);
  };

  const fmtDate = (iso) => {
    if (!iso) return '--';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '--';
    return d.toLocaleString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  };

  const statusVariant = (s) => {
    if (s === 'sent') return 'success';
    if (s === 'failed') return 'error';
    return 'default';
  };

  return (
    <ScrollView contentContainerStyle={[styles.scrollPad, Platform.OS === 'web' && { maxWidth: 900, alignSelf: 'center' }]}>
      <ModernCard variant="elevated" light={true} style={shadows.medium}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.lg }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.pageTitle}>Sent Emails</Text>
            <Text style={typography.bodySmall}>History of all automated emails sent from the system</Text>
          </View>
          <TouchableOpacity onPress={() => loadEmails(page)} style={{ padding: 8 }}>
            <Ionicons name="refresh" size={22} color={colors.BLUE} />
          </TouchableOpacity>
        </View>

        {/* Filters */}
        <View style={styles.filterRow}>
          <TouchableOpacity
            style={[styles.filterPill, !filterType && styles.filterPillActive]}
            onPress={() => { setFilterType(''); }}
          >
            <Text style={[styles.filterPillText, !filterType && styles.filterPillTextActive]}>All Types</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterPill, filterType === 'welcome_credentials' && styles.filterPillActive]}
            onPress={() => { setFilterType('welcome_credentials'); }}
          >
            <Text style={[styles.filterPillText, filterType === 'welcome_credentials' && styles.filterPillTextActive]}>Welcome</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterPill, filterType === 'payslip' && styles.filterPillActive]}
            onPress={() => { setFilterType('payslip'); }}
          >
            <Text style={[styles.filterPillText, filterType === 'payslip' && styles.filterPillTextActive]}>Payslip</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterPill, filterType === 'payslip_bulk' && styles.filterPillActive]}
            onPress={() => { setFilterType('payslip_bulk'); }}
          >
            <Text style={[styles.filterPillText, filterType === 'payslip_bulk' && styles.filterPillTextActive]}>Bulk Payslip</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.filterRow}>
          <TouchableOpacity
            style={[styles.filterPill, !filterStatus && styles.filterPillActive]}
            onPress={() => { setFilterStatus(''); }}
          >
            <Text style={[styles.filterPillText, !filterStatus && styles.filterPillTextActive]}>All Status</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterPill, filterStatus === 'sent' && styles.filterPillActive]}
            onPress={() => { setFilterStatus('sent'); }}
          >
            <Text style={[styles.filterPillText, filterStatus === 'sent' && styles.filterPillTextActive]}>Sent</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterPill, filterStatus === 'failed' && styles.filterPillActive]}
            onPress={() => { setFilterStatus('failed'); }}
          >
            <Text style={[styles.filterPillText, filterStatus === 'failed' && styles.filterPillTextActive]}>Failed</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.centerLoader}>
            <Text style={typography.bodySmall}>Loading...</Text>
          </View>
        ) : emails.length === 0 ? (
          <View style={styles.centerEmpty}>
            <Ionicons name="mail-outline" size={40} color={colors.TEXT_LIGHT} />
            <Text style={[typography.bodySmall, { marginTop: spacing.sm, textAlign: 'center' }]}>No emails sent yet.</Text>
          </View>
        ) : (
          <View style={styles.emailList}>
            {emails.map((mail, i) => (
              <View key={mail.id || i} style={[styles.emailRow, { borderBottomColor: colors.GRAY_LIGHT }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.emailSubject} numberOfLines={1}>{mail.subject}</Text>
                  <Text style={typography.caption}>
                    To: {mail.recipient_name} &lt;{mail.recipient_email}&gt;
                  </Text>
                  <Text style={[typography.caption, { color: colors.TEXT_LIGHT }]}>
                    {fmtDate(mail.sent_at)}
                  </Text>
                  {mail.error_message ? (
                    <Text style={[typography.caption, { color: colors.ERROR, marginTop: 2 }]}>
                      Error: {mail.error_message}
                    </Text>
                  ) : null}
                </View>
                <View style={{ marginLeft: spacing.sm }}>
                  <ModernBadge label={mail.status} variant={statusVariant(mail.status)} />
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <View style={styles.paginationRow}>
            <TouchableOpacity
              disabled={page <= 1}
              onPress={() => loadEmails(page - 1)}
              style={[styles.pageBtn, page <= 1 && styles.pageBtnDisabled]}
            >
              <Ionicons name="chevron-back" size={16} color={page <= 1 ? colors.TEXT_LIGHT : colors.BLUE} />
            </TouchableOpacity>
            <Text style={typography.bodySmall}>Page {page} of {totalPages}</Text>
            <TouchableOpacity
              disabled={page >= totalPages}
              onPress={() => loadEmails(page + 1)}
              style={[styles.pageBtn, page >= totalPages && styles.pageBtnDisabled]}
            >
              <Ionicons name="chevron-forward" size={16} color={page >= totalPages ? colors.TEXT_LIGHT : colors.BLUE} />
            </TouchableOpacity>
          </View>
        )}
      </ModernCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollPad: { padding: spacing.lg, paddingBottom: 40 },
  pageTitle: { fontSize: 20, fontWeight: '800', color: colors.TEXT_DARK },
  centerLoader: { alignItems: 'center', paddingVertical: spacing.xxxl },
  centerEmpty: { alignItems: 'center', paddingVertical: spacing.xxxl },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm },
  filterPill: {
    paddingVertical: 6, paddingHorizontal: 14, borderRadius: 20,
    borderWidth: 1, borderColor: colors.BLUE_MUTED, marginRight: 8, marginBottom: 8
  },
  filterPillActive: { backgroundColor: colors.BLUE, borderColor: colors.BLUE_LIGHT },
  filterPillText: { fontSize: 12, fontWeight: '600', color: colors.TEXT_MUTED },
  filterPillTextActive: { color: colors.WHITE, fontWeight: '700' },
  emailList: { marginTop: spacing.md },
  emailRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 12,
    borderBottomWidth: 1
  },
  emailSubject: { fontSize: 14, fontWeight: '700', color: colors.TEXT_DARK },
  paginationRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    marginTop: spacing.lg, gap: 16
  },
  pageBtn: { padding: 8 },
  pageBtnDisabled: { opacity: 0.4 },
});
