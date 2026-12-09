import React, { useEffect, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Colors, Radius, Spacing, TouchTargets, Typography } from '../constants';
import { formatDisplayTime, nextPendingReminder, reminderStatus } from '../constants/reminderPresentation';
import type { MemoryRecord, ReminderRecord } from '../db/types';
import { ActionButton } from '../components/ActionButton';
import { CaregiverLockModal } from '../components/CaregiverLockModal';
import { HeaderTimeWidget } from '../components/HeaderTimeWidget';
import { MemoryCarousel } from '../components/MemoryCarousel';

export type PatientTab = 'today' | 'memories';

interface PatientHomeScreenProps {
  memories: MemoryRecord[];
  reminders: ReminderRecord[];
  tab: PatientTab;
  onSelectTab: (tab: PatientTab) => void;
  onOpenReminder: (reminder: ReminderRecord) => void;
  onOpenCaregiverMode: () => void;
  onOpenPictureFrame: () => void;
  onRefresh?: () => Promise<void> | void;
}

export function PatientHomeScreen({
  memories, reminders, tab, onSelectTab, onOpenReminder, onOpenCaregiverMode,
  onOpenPictureFrame, onRefresh,
}: PatientHomeScreenProps) {
  const [showSchedule, setShowSchedule] = useState(false);
  const [lockVisible, setLockVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const scroll = useRef<React.ElementRef<typeof ScrollView>>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);

  const activeReminders = reminders.filter(reminder => reminder.isEnabled === 1);
  const nextReminder = nextPendingReminder(activeReminders);
  const nextStatus = nextReminder ? reminderStatus(nextReminder, now) : '';

  const changePage = (nextTab: PatientTab, schedule = false) => {
    setShowSchedule(schedule);
    onSelectTab(nextTab);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

  const refresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh?.();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.brand}>Memory Lane</Text>
        <ActionButton
          label="Caregiver"
          accessibilityLabel="Open caregiver access"
          onPress={() => setLockVisible(true)}
        />
      </View>

      <ScrollView
        ref={scroll}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={onRefresh && (
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.primary} />
        )}
      >
        {tab === 'memories' ? (
          <>
            <Text accessibilityRole="header" style={styles.title}>Memories</Text>
            {memories.length > 0 ? (
              <>
                <MemoryCarousel
                  memories={memories}
                  onPhotoChange={() => scroll.current?.scrollTo({ y: 0, animated: false })}
                />
                <ActionButton label="Start slideshow" onPress={onOpenPictureFrame} />
              </>
            ) : (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>No memories yet</Text>
                <Text style={styles.body}>Your caregiver can add photos and stories.</Text>
              </View>
            )}
          </>
        ) : showSchedule ? (
          <>
            <ActionButton label="‹ Back to Today" onPress={() => changePage('today')} style={styles.back} />
            <Text accessibilityRole="header" style={styles.title}>Today's reminders</Text>
            {activeReminders.map(reminder => (
              <View key={reminder.id} style={styles.card}>
                <Text style={styles.meta}>
                  {formatDisplayTime(reminder.timeOfDay)} · {reminderStatus(reminder, now)}
                </Text>
                <Text accessibilityRole="header" style={styles.cardTitle}>{reminder.title}</Text>
                <ActionButton
                  label="View reminder"
                  accessibilityLabel={`View reminder for ${reminder.title}`}
                  onPress={() => onOpenReminder(reminder)}
                />
              </View>
            ))}
            {activeReminders.length === 0 && <Text style={styles.body}>No reminders scheduled today.</Text>}
          </>
        ) : (
          <>
            <Text accessibilityRole="header" style={styles.title}>Today</Text>
            <HeaderTimeWidget date={now} />
            {nextReminder ? (
              <View style={[styles.card, styles.nextCard]}>
                <Text style={styles.meta}>
                  {nextStatus === 'Upcoming' ? 'Next reminder' : nextStatus}
                  {' · '}{formatDisplayTime(nextReminder.timeOfDay)}
                </Text>
                <Text accessibilityRole="header" style={styles.cardTitle}>{nextReminder.title}</Text>
                <ActionButton label="View reminder" variant="primary" onPress={() => onOpenReminder(nextReminder)} />
              </View>
            ) : (
              <View style={styles.card} accessibilityLiveRegion="polite">
                <Text style={styles.cardTitle}>
                  {activeReminders.length ? 'All reminders done for today' : 'No reminders scheduled today'}
                </Text>
              </View>
            )}
            {activeReminders.length > 0 && (
              <ActionButton label="See all reminders today" onPress={() => changePage('today', true)} />
            )}
          </>
        )}
      </ScrollView>

      <View accessibilityRole="tablist" style={styles.navigation}>
        {(['today', 'memories'] as const).map(destination => (
          <TouchableOpacity
            key={destination}
            accessibilityRole="tab"
            accessibilityState={{ selected: destination === tab }}
            style={[styles.tab, destination === tab && styles.selectedTab]}
            onPress={() => changePage(destination)}
          >
            <Text style={styles.tabLabel}>{destination === 'today' ? 'Today' : 'Memories'}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <CaregiverLockModal
        visible={lockVisible}
        onUnlock={() => {
          setLockVisible(false);
          onOpenCaregiverMode();
        }}
        onClose={() => setLockVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  brand: { ...Typography.h3, color: Colors.primary, flexShrink: 1 },
  scroll: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    padding: Spacing.md,
    gap: Spacing.md,
  },
  title: { ...Typography.orientationDay, color: Colors.textPrimary },
  card: {
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  nextCard: { backgroundColor: Colors.primaryLight },
  meta: { ...Typography.caption, color: Colors.textSecondary, fontWeight: '700' },
  cardTitle: { ...Typography.h2, color: Colors.textPrimary },
  body: { ...Typography.body, color: Colors.textSecondary },
  back: { alignSelf: 'flex-start', maxWidth: '100%' },
  navigation: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderTopWidth: 1,
    borderColor: Colors.border,
  },
  tab: {
    flex: 1,
    minWidth: 0,
    minHeight: TouchTargets.minHeight,
    justifyContent: 'center',
    padding: Spacing.sm,
    borderRadius: Radius.sm,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  selectedTab: { backgroundColor: Colors.primaryLight, borderColor: Colors.primary },
  tabLabel: { ...Typography.button, color: Colors.textPrimary, textAlign: 'center' },
});
