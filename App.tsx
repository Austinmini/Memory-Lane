import { localDay } from './src/db/reminderRepository';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import type { Notification } from 'expo-notifications';
import {
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing } from './src/constants';
import { localTimeOfDay } from './src/constants/reminderPresentation';
import type { PatientTab } from './src/screens/PatientHomeScreen';
import {
  MemoryRepository,
  ReminderRepository,
  MemoryRecord,
  ReminderRecord,
  getSetting,
  setSetting,
} from './src/db';
import {
  ensureMemoriesDirectoryExists,
  setupNotificationHandler,
  setupNotificationChannel,
  requestNotificationPermissions,
  syncAllReminderNotifications,
  scheduleTestNotification,
  addNotificationReceivedListener,
  addNotificationResponseReceivedListener,
} from './src/services';
import { VoicePromptModal, OnboardingGuideModal } from './src/components';
import {
  EditMemoryScreen,
  EditReminderScreen,
  PatientHomeScreen,
  CaregiverDashboardScreen,
  PictureFrameScreen,
} from './src/screens';
import * as ScreenOrientation from 'expo-screen-orientation';

interface OpenReminder {
  reminder: ReminderRecord;
  day: string;
  autoPlay: boolean;
  preview?: boolean;
}

function previewReminder(id: string, title: string, message: string, time: string, category: ReminderRecord['category']): ReminderRecord {
  return {
    id, title, category, spokenMessage: message, timeOfDay: time, repeatDaily: 0,
    isEnabled: 1, isCompletedToday: 0, lastCompletedDate: null, notificationId: null,
    createdAt: Date.now(), updatedAt: Date.now(),
  };
}

// Configure notification presentation handler
setupNotificationHandler();

export default function App() {
  const [loading, setLoading] = useState(true);
  const [appMode, setAppMode] = useState<'patient' | 'caregiver' | 'frame'>('caregiver');
  const [statusLog, setStatusLog] = useState<string[]>([]);
  const [memories, setMemories] = useState<MemoryRecord[]>([]);
  const [reminders, setReminders] = useState<ReminderRecord[]>([]);
  const [sandboxDir, setSandboxDir] = useState<string>('');
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [selectedMemoryForEdit, setSelectedMemoryForEdit] = useState<MemoryRecord | null>(null);
  const [patientTab, setPatientTab] = useState<PatientTab>('today');
  const [openReminder, setOpenReminder] = useState<OpenReminder | null>(null);
  const [todayReminders, setTodayReminders] = useState<ReminderRecord[]>([]);
  const automaticAlerts = useRef({ day: localDay(), keys: new Set<string>() });
  const [isReminderEditorOpen, setIsReminderEditorOpen] = useState(false);
  const [selectedReminderForEdit, setSelectedReminderForEdit] = useState<ReminderRecord | null>(null);
  const [isOnboardingGuideOpen, setIsOnboardingGuideOpen] = useState(false);

  const refreshReminders = async () => {
    setTodayReminders(await ReminderRepository.forToday());
    setReminders(await ReminderRepository.getAll());
  };

  const refreshPatient = async () => {
    await refreshReminders();
    setMemories(await MemoryRepository.getAll());
  };

  const showReminder = useCallback((reminder: ReminderRecord, autoPlay: boolean, preview = false) => {
    const day = localDay();
    setOpenReminder(current => current?.day === day && current.reminder.id === reminder.id
      ? current
      : { reminder, day, autoPlay, preview });
  }, []);

  const closeReminder = useCallback(() => setOpenReminder(null), []);

  const showScheduledReminder = useCallback((reminder: ReminderRecord) => {
    const day = localDay();
    if (automaticAlerts.current.day !== day) automaticAlerts.current = { day, keys: new Set() };
    const key = `${reminder.id}:${reminder.timeOfDay}`;
    if (automaticAlerts.current.keys.has(key) || reminder.isCompletedToday || !reminder.isEnabled) return;
    automaticAlerts.current.keys.add(key);
    showReminder(reminder, true);
  }, [showReminder]);

  const runDiagnostics = async () => {
    setLoading(true);
    const logs: string[] = [];

    try {
      logs.push('⏳ Initializing SQLite & Running Migrations...');
      await MemoryRepository.seedIfEmpty();
      await ReminderRepository.seedIfEmpty();
      logs.push('✅ SQLite tables & indexes verified.');

      logs.push('⏳ Checking Sandbox File System...');
      try {
        const dir = await ensureMemoriesDirectoryExists();
        setSandboxDir(dir);
        logs.push(`✅ Sandbox Directory: ${dir}`);
      } catch (err: any) {
        logs.push(`⚠️ Storage note: ${err?.message || 'File system active'}`);
      }

      logs.push('⏳ Fetching memories from SQLite...');
      const loadedMemories = await MemoryRepository.getAll();
      setMemories(loadedMemories);
      logs.push(`✅ Loaded ${loadedMemories.length} memories from DB.`);

      logs.push('⏳ Fetching reminders from SQLite...');
      setTodayReminders(await ReminderRepository.forToday());
      const loadedReminders = await ReminderRepository.getAll();
      setReminders(loadedReminders);
      logs.push(`✅ Loaded ${loadedReminders.length} routine reminders.`);

      logs.push('⏳ Configuring Safe Local Notifications...');
      try {
        await setupNotificationChannel();
        const granted = await requestNotificationPermissions();
        logs.push(granted ? '✅ Notification Permissions: Granted (POST_NOTIFICATIONS)' : 'ℹ️ Notification Permissions: Pending / Web');
        const count = await syncAllReminderNotifications();
        logs.push(`✅ Scheduled ${count} daily routine alarms safely (0 dangerous exact alarms).`);
      } catch (notifErr: any) {
        logs.push(`⚠️ Notification note: ${notifErr?.message || String(notifErr)}`);
      }

      // Check if caregiver has completed initial setup; fresh install lands in Caregiver Mode
      const hasCompletedSetup = await getSetting('has_completed_initial_setup');
      if (hasCompletedSetup === 'true') {
        setAppMode('patient');
      } else {
        setAppMode('caregiver');
      }

      // Check if user has seen onboarding guide
      const seenGuide = await getSetting('has_seen_onboarding');
      if (seenGuide !== 'true') {
        setIsOnboardingGuideOpen(true);
      }

      logs.push('🎉 Phase 5D Sensible Defaults & Caregiver Setup Ready!');
    } catch (err: any) {
      logs.push(`❌ Error: ${err?.message || String(err)}`);
    } finally {
      setStatusLog(logs);
      setLoading(false);
    }
  };

  // Enforce Portrait lock for Patient and Caregiver views to prevent disorientation from accidental tilts
  useEffect(() => {
    if (appMode !== 'frame') {
      try {
        ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
      } catch {
        // Safe fallback on web
      }
    }
  }, [appMode]);

  useEffect(() => {
    runDiagnostics();

    const showNotification = async (notification: Notification, openedByUser = false) => {
      const { identifier, content } = notification.request;
      const id = content.data?.reminderId;
      if (typeof id === 'string') {
        const reminder = (await ReminderRepository.forToday()).find(item => item.id === id && item.isEnabled);
        if (!reminder) return;
        if (openedByUser) {
          showReminder(reminder, true);
        } else if (!content.data?.timeOfDay || content.data.timeOfDay === reminder.timeOfDay) {
          showScheduledReminder(reminder);
        }
      } else {
        showReminder(previewReminder(
          identifier,
          content.title || 'Daily reminder',
          content.body || 'It is time for your routine.',
          localTimeOfDay(new Date()),
          'custom',
        ), true, true);
      }
    };

    const handleNotification = (notification: Notification, openedByUser?: boolean) => {
      void showNotification(notification, openedByUser).catch(error => {
        console.warn('Could not open reminder', error);
      });
    };
    const subReceived = addNotificationReceivedListener(notification => handleNotification(notification));
    const subResponse = addNotificationResponseReceivedListener(response => handleNotification(response.notification, true));

    return () => {
      subReceived.remove();
      subResponse.remove();
    };
  }, [showReminder, showScheduledReminder]);

  const handleToggleReminder = async (item: ReminderRecord) => {
    await ReminderRepository.setCompleted(item.id, !item.isCompletedToday);
    await refreshReminders();
  };

  const changeOpenReminderCompletion = async (completed: boolean) => {
    if (!openReminder || openReminder.day !== localDay()) throw new Error('Reminder day changed');

    if (openReminder.preview) {
      setOpenReminder(current => current === openReminder
        ? { ...current, reminder: { ...current.reminder, isCompletedToday: completed ? 1 : 0 } }
        : current);
      return;
    }

    await ReminderRepository.setCompleted(openReminder.reminder.id, completed, openReminder.day);
    await refreshReminders();
  };

  const handleOpenAddMemory = () => {
    setSelectedMemoryForEdit(null);
    setIsEditorOpen(true);
  };

  const handleOpenEditMemory = (mem: MemoryRecord) => {
    setSelectedMemoryForEdit(mem);
    setIsEditorOpen(true);
  };

  const handleSaveOrDeleteMemory = async () => {
    setIsEditorOpen(false);
    setSelectedMemoryForEdit(null);
    const updated = await MemoryRepository.getAll();
    setMemories(updated);
  };

  const handleTriggerTestNotification = async () => {
    await scheduleTestNotification(
      5,
      '💊 Reminder: Afternoon Hydration',
      'Time for a nice glass of cool water or warm herbal tea to keep you feeling refreshed.'
    );
  };

  const handleOpenTestVoiceModal = () => {
    showReminder(previewReminder(
      'rem_modal_test',
      'Morning Medication',
      'Take your morning medication with a glass of water.',
      '08:30',
      'medication',
    ), true, true);
  };

  const handleOpenAddReminder = () => {
    setSelectedReminderForEdit(null);
    setIsReminderEditorOpen(true);
  };

  const handleOpenEditReminder = (item: ReminderRecord) => {
    setSelectedReminderForEdit(item);
    setIsReminderEditorOpen(true);
  };

  const handleSaveOrDeleteReminder = async () => {
    setIsReminderEditorOpen(false);
    setSelectedReminderForEdit(null);
    await refreshReminders();
  };

  const handleCloseOnboardingGuide = async () => {
    setIsOnboardingGuideOpen(false);
    await setSetting('has_seen_onboarding', 'true');
  };

  const handleResetRemindersToDefault = async () => {
    await ReminderRepository.resetToDefaults();
    await refreshReminders();
    await syncAllReminderNotifications();
  };

  const handleReturnToPatientView = async () => {
    await setSetting('has_completed_initial_setup', 'true');
    setPatientTab('today');
    setAppMode('patient');
  };

  useEffect(() => {
    if (loading) return;
    let day = localDay();
    const timer = setInterval(() => {
      const currentDay = localDay();
      if (day === currentDay) return;
      day = currentDay;
      setOpenReminder(current => current?.day === currentDay ? current : null);
      void refreshReminders().catch(error => console.warn('Could not refresh today’s reminders', error));
      void syncAllReminderNotifications();
    }, 10000);
    return () => clearInterval(timer);
  }, [loading]);

  if (loading) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.safeArea}>
          <StatusBar style="dark" />
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={[Typography.body, { color: Colors.textSecondary, marginTop: Spacing.md }]}>
              Loading Memory Lane...
            </Text>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  const promptReminder = openReminder && (
    openReminder.preview ? openReminder.reminder
      : todayReminders.find(reminder => reminder.id === openReminder.reminder.id) || openReminder.reminder
  );

  return (
    <SafeAreaProvider>
      {appMode === 'frame' ? (
        <View style={styles.frameContainer}>
          <StatusBar hidden />
          <PictureFrameScreen
            memories={memories}
            reminders={todayReminders}
            isReminderOpen={!!openReminder}
            onExit={() => setAppMode('patient')}
            onOpenReminder={reminder => showReminder(reminder, false)}
            onScheduledReminder={showScheduledReminder}
          />
        </View>
      ) : (
        <SafeAreaView style={styles.safeArea}>
          <StatusBar style="dark" />

          {appMode === 'patient' ? (
            <PatientHomeScreen
              memories={memories}
              reminders={todayReminders}
              tab={patientTab}
              onSelectTab={setPatientTab}
              onOpenReminder={reminder => showReminder(reminder, false)}
              onOpenCaregiverMode={() => setAppMode('caregiver')}
              onOpenPictureFrame={() => setAppMode('frame')}
              onRefresh={refreshPatient}
            />
          ) : (
            <CaregiverDashboardScreen
              memories={memories}
              reminders={reminders}
              onReturnToPatientView={handleReturnToPatientView}
              onOpenPictureFrame={() => setAppMode('frame')}
              onAddMemory={handleOpenAddMemory}
              onEditMemory={handleOpenEditMemory}
              onAddReminder={handleOpenAddReminder}
              onEditReminder={handleOpenEditReminder}
              onToggleReminder={handleToggleReminder}
              onRefreshData={runDiagnostics}
              statusLog={statusLog}
              onTriggerTestAlarm={handleTriggerTestNotification}
              onTriggerTestModal={handleOpenTestVoiceModal}
              onOpenOnboardingGuide={() => setIsOnboardingGuideOpen(true)}
              onResetRemindersToDefault={handleResetRemindersToDefault}
            />
          )}

          {/* Caregiver Memory Add/Edit Modal (Phase 3C) */}
          <Modal
            visible={isEditorOpen}
            animationType="slide"
            onRequestClose={() => setIsEditorOpen(false)}
          >
            <SafeAreaView style={{ flex: 1, backgroundColor: Colors.background }}>
              <EditMemoryScreen
                memory={selectedMemoryForEdit}
                onSave={handleSaveOrDeleteMemory}
                onCancel={() => setIsEditorOpen(false)}
                onDelete={handleSaveOrDeleteMemory}
              />
            </SafeAreaView>
          </Modal>

          {/* Caregiver Reminder Add/Edit Modal (Phase 4D) */}
          <Modal
            visible={isReminderEditorOpen}
            animationType="slide"
            onRequestClose={() => setIsReminderEditorOpen(false)}
          >
            <SafeAreaView style={{ flex: 1, backgroundColor: Colors.background }}>
              <EditReminderScreen
                reminder={selectedReminderForEdit}
                onSave={handleSaveOrDeleteReminder}
                onCancel={() => setIsReminderEditorOpen(false)}
                onDelete={handleSaveOrDeleteReminder}
              />
            </SafeAreaView>
          </Modal>

          {/* Onboarding Guide Modal (Phase 5D) */}
          <OnboardingGuideModal
            visible={isOnboardingGuideOpen}
            onClose={handleCloseOnboardingGuide}
            onOpenPictureFrame={() => {
              handleCloseOnboardingGuide();
              setAppMode('frame');
            }}
          />
        </SafeAreaView>
      )}
      {openReminder && promptReminder && (
        <VoicePromptModal
          key={openReminder.day + ':' + promptReminder.id}
          reminder={promptReminder}
          autoPlay={openReminder.autoPlay}
          autoClose={appMode === 'frame' && openReminder.autoPlay}
          onSetCompleted={changeOpenReminderCompletion}
          onClose={closeReminder}
        />
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  frameContainer: {
    flex: 1,
    backgroundColor: '#000000',
  },
  loadingBox: {
    flex: 1,
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

