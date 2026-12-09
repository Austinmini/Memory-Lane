import React, { useState, useEffect, useRef } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Image,
  Switch,
  Alert,
  Linking,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Colors, Typography, Spacing, Radius, TouchTargets, resolveMemoryImageSource } from '../constants';
import { MemoryRecord, ReminderRecord } from '../db/types';
import { formatDisplayTime } from '../constants/reminderPresentation';
import {
  speakCalmly,
  speakMemory,
  stopSpeaking,
  getVoiceGender,
  setVoiceGender,
  speakVoiceSample,
  VoiceGender,
} from '../services/speechService';
import { playReminderAudio, stopAllAudio } from '../services/audioService';
import { syncAllReminderNotifications } from '../services/notificationService';

export interface CaregiverDashboardScreenProps {
  memories: MemoryRecord[];
  reminders: ReminderRecord[];
  onReturnToPatientView: () => void;
  onAddMemory: () => void;
  onEditMemory: (memory: MemoryRecord) => void;
  onAddReminder: () => void;
  onEditReminder: (reminder: ReminderRecord) => void;
  onToggleReminder: (reminder: ReminderRecord) => Promise<void> | void;
  onRefreshData?: () => Promise<void> | void;
  statusLog?: string[];
  onTriggerTestAlarm?: () => Promise<void> | void;
  onTriggerTestModal?: () => void;
  onOpenPictureFrame?: () => void;
  onOpenOnboardingGuide?: () => void;
  onResetRemindersToDefault?: () => Promise<void> | void;
}

type DashboardTab = 'memories' | 'routines' | 'settings';
const dashboardTabs: { id: DashboardTab; label: string }[] = [
  { id: 'memories', label: 'Memories' },
  { id: 'routines', label: 'Routines' },
  { id: 'settings', label: 'Settings' },
];

export const CaregiverDashboardScreen: React.FC<CaregiverDashboardScreenProps> = ({
  memories,
  reminders,
  onReturnToPatientView,
  onAddMemory,
  onEditMemory,
  onAddReminder,
  onEditReminder,
  onToggleReminder,
  onRefreshData,
  statusLog = [],
  onTriggerTestAlarm,
  onTriggerTestModal,
  onOpenPictureFrame,
  onOpenOnboardingGuide,
  onResetRemindersToDefault,
}) => {
  const [activeTab, setActiveTab] = useState<DashboardTab>('memories');
  const { width, fontScale } = useWindowDimensions();
  const stackTabs = (width - 2 * Spacing.md) / fontScale < 275;
  const stackActions = (width - 4 * Spacing.md) / fontScale < 275;
  const stackSettingsActions = (width - 4 * Spacing.md) / fontScale < 380;
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const [syncingNotifications, setSyncingNotifications] = useState(false);
  const [syncSuccessMessage, setSyncSuccessMessage] = useState<string>('');
  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState(false);
  const [resettingRoutines, setResettingRoutines] = useState(false);
  const [isChecklistDismissed, setIsChecklistDismissed] = useState(false);
  const [selectedVoiceGender, setSelectedVoiceGender] = useState<VoiceGender>('female');
  const [isPlayingVoiceSample, setIsPlayingVoiceSample] = useState<VoiceGender | null>(null);
  const [playingRoutineId, setPlayingRoutineId] = useState<string | null>(null);

  useEffect(() => {
    getVoiceGender().then((gender) => {
      setSelectedVoiceGender(gender);
    });

    return () => {
      stopAllAudio();
    };
  }, []);

  const handleToggleRoutineVoice = async (r: ReminderRecord) => {
    if (playingRoutineId === r.id) {
      await stopAllAudio();
      setPlayingRoutineId(null);
      return;
    }

    await stopAllAudio();
    setPlayingRoutineId(r.id);
    await playReminderAudio(r, {
      onStart: () => setPlayingRoutineId(r.id),
      onDone: () => setPlayingRoutineId(null),
      onStopped: () => setPlayingRoutineId(null),
      onError: () => setPlayingRoutineId(null),
    });
  };

  const handleSelectVoiceGender = async (gender: VoiceGender) => {
    setSelectedVoiceGender(gender);
    await setVoiceGender(gender);
  };

  const handleTestVoiceGender = async (gender: VoiceGender) => {
    setIsPlayingVoiceSample(gender);
    await speakVoiceSample(gender, {
      onDone: () => setIsPlayingVoiceSample(null),
      onStopped: () => setIsPlayingVoiceSample(null),
      onError: () => setIsPlayingVoiceSample(null),
    });
  };

  const handleSyncNotifications = async () => {
    setSyncingNotifications(true);
    setSyncSuccessMessage('');
    try {
      const count = await syncAllReminderNotifications();
      setSyncSuccessMessage(`Successfully re-synchronized ${count} scheduled notifications.`);
      if (onRefreshData) {
        await onRefreshData();
      }
    } catch (err: any) {
      setSyncSuccessMessage(`Sync note: ${err?.message || 'Completed'}`);
    } finally {
      setSyncingNotifications(false);
    }
  };

  const handleSendFeedback = async () => {
    const email = 'unemployedasiandad@gmail.com';
    const subject = encodeURIComponent('Memory Lane Caregiver Feedback');
    const body = encodeURIComponent(
      `Hello Memory Lane Team,\n\n[Please write your feedback, feature requests, or questions here]\n\n---\nDiagnostic Context:\nApp: Memory Lane v1.0.0\nPlatform: ${Platform.OS} (${Platform.Version})\nMode: Caregiver Dashboard`
    );
    const mailtoUrl = `mailto:${email}?subject=${subject}&body=${body}`;

    try {
      const canOpen = await Linking.canOpenURL(mailtoUrl);
      if (canOpen) {
        await Linking.openURL(mailtoUrl);
      } else {
        Alert.alert(
          'Caregiver Support Email',
          `Direct contact email:\n${email}\n\nSubject: Memory Lane Caregiver Feedback\n\nPlease email us directly with any suggestions or questions!`,
          [{ text: 'OK' }]
        );
      }
    } catch {
      Alert.alert(
        'Caregiver Support Email',
        `Direct contact email:\n${email}\n\nSubject: Memory Lane Caregiver Feedback\n\nPlease email us directly with any suggestions or questions!`,
        [{ text: 'OK' }]
      );
    }
  };

  const handleCopyEmail = () => {
    Alert.alert(
      'Caregiver Support Contact',
      `Our dedicated email is:\nunemployedasiandad@gmail.com\n\nSubject: Memory Lane Caregiver Feedback\n\nWe respond to all caregiver inquiries and suggestions!`,
      [{ text: 'Got It' }]
    );
  };

  const handleConfirmResetSchedule = () => {
    Alert.alert(
      'Reset Routine Schedule?',
      'This will reset your daily schedule to the recommended 7 routine reminders (Morning Meds, Mid-day Hydration, Warm Lunch, Afternoon Walk, Afternoon Tea, Evening Meds & Dinner, Gentle Wind Down).',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset to Defaults',
          style: 'destructive',
          onPress: async () => {
            if (onResetRemindersToDefault) {
              setResettingRoutines(true);
              try {
                await onResetRemindersToDefault();
                setSyncSuccessMessage('Recommended 7 daily routines restored and synchronized.');
              } catch (err: any) {
                Alert.alert('Reset Note', err?.message || 'Could not reset routines');
              } finally {
                setResettingRoutines(false);
              }
            }
          },
        },
      ]
    );
  };

  const getCategoryEmoji = (category: ReminderRecord['category']) => {
    switch (category) {
      case 'medication':
        return '💊';
      case 'meal':
        return '🍲';
      case 'hydration':
        return '💧';
      case 'call':
        return '📞';
      case 'rest':
        return '🌙';
      default:
        return '⏰';
    }
  };

  const handlePressReturnToPatient = () => {
    if (memories.length <= 1 || reminders.length <= 1) {
      Alert.alert(
        'Switch to Patient View?',
        `You currently have ${memories.length} ${memories.length === 1 ? 'sample memory' : 'memories'} and ${reminders.length} ${reminders.length === 1 ? 'sample routine' : 'routines'} configured.\n\nBe sure to add your loved one's real family photos and daily schedule before handing them the device.\n\nReady to switch to Patient View now?`,
        [
          { text: 'Keep Setting Up', style: 'cancel' },
          {
            text: 'Switch to Patient View',
            onPress: () => onReturnToPatientView(),
          },
        ]
      );
    } else {
      onReturnToPatientView();
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.container}>
        {/* Navigation & Status Header */}
        <TouchableOpacity
          style={styles.backButton}
          onPress={handlePressReturnToPatient}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Return to Patient Home View"
        >
          <Text style={styles.backButtonText}>← Patient View</Text>
        </TouchableOpacity>

        {/* Dashboard Title */}
        <View style={styles.titleSection}>
          <Text accessibilityRole="header" style={[Typography.h1, { color: Colors.primary }]}>
            Caregiver Dashboard
          </Text>
        </View>

        <View accessibilityRole="tablist" style={[styles.tabContainer, stackTabs && styles.stackedTabs]}>
          {dashboardTabs.map(({ id, label }) => (
            <TouchableOpacity
              key={id}
              style={[styles.tabButton, !stackTabs && styles.equalWidth, activeTab === id && styles.tabButtonActive]}
              onPress={() => setActiveTab(id)}
              activeOpacity={0.8}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === id }}
            >
              <Text style={[styles.tabButtonText, activeTab === id && styles.tabButtonTextActive]}>
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {!isChecklistDismissed && activeTab === 'memories' && (
          <View style={styles.setupCalloutCard}>
            <Text accessibilityRole="header" style={styles.setupTitle}>Set up Memory Lane</Text>
            <Text style={styles.setupDescription}>
              Add familiar photos and daily reminders before switching to Patient View.
            </Text>
            <View style={[styles.setupActionsRow, stackActions && styles.stackedActions]}>
              <TouchableOpacity
                style={[styles.outlineButton, !stackActions && styles.equalWidth]}
                onPress={onAddMemory}
                accessibilityRole="button"
              >
                <Text style={styles.outlineButtonText}>Add photo</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.outlineButton, !stackActions && styles.equalWidth]}
                onPress={onAddReminder}
                accessibilityRole="button"
              >
                <Text style={styles.outlineButtonText}>Add routine</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={styles.dismissSetupButton}
              onPress={() => setIsChecklistDismissed(true)}
              accessibilityRole="button"
            >
              <Text style={styles.dismissSetupText}>Hide setup</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ========================================================== */}
        {/* TAB 1: MEMORIES MANAGER                                    */}
        {/* ========================================================== */}
        {activeTab === 'memories' && (
          <View>
            <View style={[styles.sectionHeaderRow, stackActions && styles.stackedActions]}>
              <View style={styles.sectionHeaderTitleWrap}>
                <Text style={[Typography.h2, { color: Colors.primary }]}>
                  Family Memories
                </Text>
                <Text style={[Typography.caption, { color: Colors.textSecondary }]}>
                  Photos & voice stories shared with your loved one.
                </Text>
              </View>

              {isChecklistDismissed && memories.length > 0 && (
                <TouchableOpacity
                  style={styles.primaryActionButton}
                  onPress={onAddMemory}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Add new family photo memory"
                >
                  <Text style={styles.primaryActionButtonText}>+ Add Memory</Text>
                </TouchableOpacity>
              )}
            </View>

            {memories.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyEmoji}>🖼️</Text>
                <Text style={[Typography.h2, { color: Colors.primary }]}>
                  No Memories Added Yet
                </Text>
                <Text style={[Typography.body, { color: Colors.textSecondary, textAlign: 'center', marginVertical: Spacing.sm }]}>
                  Add photos of loved ones, pets, and happy moments to spark recognition.
                </Text>
                {isChecklistDismissed && (
                  <TouchableOpacity
                    style={[styles.primaryActionButton, { marginTop: Spacing.sm }]}
                    onPress={onAddMemory}
                    accessibilityRole="button"
                  >
                    <Text style={styles.primaryActionButtonText}>+ Add First Memory</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              memories.map((m) => {
                const imageSource = resolveMemoryImageSource(m.localImageUri);
                return (
                  <View key={m.id} style={styles.cardItem}>
                    <View style={styles.memoryCardTopRow}>
                      {imageSource ? (
                        <Image
                          source={imageSource}
                          style={styles.memoryThumbnail}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={styles.memoryThumbnailFallback}>
                          <Text style={{ fontSize: 24 }}>🖼️</Text>
                        </View>
                      )}

                      <View style={styles.memoryCardDetails}>
                        <View style={styles.cardTitleWrap}>
                          {m.isFavorite === 1 && (
                            <Text accessibilityLabel="Favorite" style={styles.favoriteIcon}>⭐</Text>
                          )}
                          <Text style={styles.memoryCardTitle}>{m.title}</Text>
                        </View>
                        {!!m.relationship && (
                          <Text style={styles.relationshipText}>{m.relationship}</Text>
                        )}

                        <Text
                          style={[Typography.body, { color: Colors.textSecondary, marginTop: Spacing.xs }]}
                          numberOfLines={2}
                        >
                          {m.story}
                        </Text>
                      </View>
                    </View>

                    {/* Card Actions */}
                    <View style={styles.cardActionsRow}>
                      <TouchableOpacity
                        style={styles.outlineButton}
                        onPress={() => speakMemory(m.title, m.relationship, m.story)}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.outlineButtonText}>🔊 Listen</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.editButton}
                        onPress={() => onEditMemory(m)}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.editButtonText}>✏️ Edit Memory</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* ========================================================== */}
        {/* TAB 2: ROUTINES MANAGER                                    */}
        {/* ========================================================== */}
        {activeTab === 'routines' && (
          <View>
            <View style={[styles.sectionHeaderRow, stackActions && styles.stackedActions]}>
              <View style={styles.sectionHeaderTitleWrap}>
                <Text style={[Typography.h2, { color: Colors.primary }]}>
                  Daily Routines & Alarms
                </Text>
                <Text style={[Typography.caption, { color: Colors.textSecondary }]}>
                  Times and voice announcements spoken aloud.
                </Text>
              </View>

              <TouchableOpacity
                style={styles.primaryActionButton}
                onPress={onAddReminder}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Add new daily reminder"
              >
                <Text style={styles.primaryActionButtonText}>+ Add Routine</Text>
              </TouchableOpacity>
            </View>

            {reminders.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyEmoji}>⏰</Text>
                <Text style={[Typography.h2, { color: Colors.primary }]}>
                  No Daily Routines Set
                </Text>
                <Text style={[Typography.body, { color: Colors.textSecondary, textAlign: 'center', marginVertical: Spacing.sm }]}>
                  Set up medication, meal, and hydration reminders with spoken prompts.
                </Text>
                <TouchableOpacity
                  style={[styles.primaryActionButton, { marginTop: Spacing.sm }]}
                  onPress={onAddReminder}
                >
                  <Text style={styles.primaryActionButtonText}>+ Add Routine</Text>
                </TouchableOpacity>
              </View>
            ) : (
              reminders.map((r) => (
                <View key={r.id} style={styles.cardItem}>
                  <View style={styles.cardHeaderRow}>
                    <View style={styles.routineTitleWrap}>
                      <Text style={styles.categoryEmoji}>{getCategoryEmoji(r.category)}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={[Typography.h3, { color: Colors.textPrimary }]}>
                          {r.title}
                        </Text>
                        <Text style={[Typography.caption, { color: Colors.primary, fontWeight: '700' }]}>
                          🕒 {formatDisplayTime(r.timeOfDay)} {r.repeatDaily ? '• Daily' : '• Once'}
                        </Text>
                      </View>
                    </View>

                    {/* Completion and Voice Note badges */}
                    <View style={styles.routineBadges}>
                      {r.audioUri ? (
                        <View style={styles.voiceNotePill}>
                          <Text style={styles.voiceNotePillText}>🎙️ Voice Note</Text>
                        </View>
                      ) : null}

                      <View
                        style={[
                          styles.statusPill,
                          r.isCompletedToday ? styles.statusPillDone : styles.statusPillPending,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusPillText,
                            r.isCompletedToday ? styles.statusPillTextDone : styles.statusPillTextPending,
                          ]}
                        >
                          {r.isCompletedToday ? '✓ Done' : 'Pending'}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Spoken voice message */}
                  <View style={styles.speechQuoteBox}>
                    <Text style={styles.speechQuoteText}>
                      💬 "{r.spokenMessage}"
                    </Text>
                  </View>

                  {/* Actions */}
                  <View style={styles.cardActionsRow}>
                    <TouchableOpacity
                      style={[
                        styles.outlineButton,
                        r.audioUri ? styles.voiceOutlineButton : undefined,
                        playingRoutineId === r.id ? styles.playingOutlineButton : undefined,
                      ]}
                      onPress={() => handleToggleRoutineVoice(r)}
                      activeOpacity={0.7}
                      accessibilityRole="button"
                      accessibilityLabel={playingRoutineId === r.id ? "Stop voice" : "Hear routine voice"}
                    >
                      <Text
                        style={[
                          styles.outlineButtonText,
                          r.audioUri ? styles.voiceOutlineButtonText : undefined,
                          playingRoutineId === r.id ? styles.playingOutlineButtonText : undefined,
                        ]}
                      >
                        {playingRoutineId === r.id
                          ? '⏹ Stop'
                          : r.audioUri
                          ? '🎙️ Hear Voice'
                          : '🔊 Hear Voice'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.outlineButton}
                      onPress={() => onToggleReminder(r)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.outlineButtonText}>
                        {r.isCompletedToday ? '↩ Mark Pending' : '✓ Mark Done'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.editButton}
                      onPress={() => onEditReminder(r)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.editButtonText}>✏️ Edit</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {/* ========================================================== */}
        {/* TAB 3: SETTINGS & CAREGIVER RESOURCES                      */}
        {/* ========================================================== */}
        {activeTab === 'settings' && (
          <View>
            {/* 1. Preferences & Audio Previews */}
            <View style={styles.settingsSectionCard}>
              <Text style={[Typography.h3, { color: Colors.primary, marginBottom: Spacing.xs }]}>
                🔊 Automated Voice Narration & Speech
              </Text>
              <Text style={[Typography.caption, { color: Colors.textSecondary, marginBottom: Spacing.md, lineHeight: 19 }]}>
                Used to gently read aloud daily routines, reminders, and family stories when no custom voice recording is attached. Tuned for dementia care with relaxed pacing (0.85 rate).
              </Text>

              {/* Voice Gender Choice Row */}
              <Text style={[Typography.caption, { color: Colors.textPrimary, fontWeight: '700', marginBottom: Spacing.xs }]}>
                Select Voice Tone:
              </Text>
              <View style={styles.voiceGenderToggleRow}>
                <TouchableOpacity
                  style={[
                    styles.voiceGenderButton,
                    selectedVoiceGender === 'female' && styles.voiceGenderButtonActive,
                  ]}
                  onPress={() => handleSelectVoiceGender('female')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.voiceGenderEmoji}>👩</Text>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        Typography.bodyMediumBold,
                        { color: selectedVoiceGender === 'female' ? Colors.textInverse : Colors.textPrimary },
                      ]}
                    >
                      Female Voice
                    </Text>
                    <Text
                      style={[
                        Typography.caption,
                        { color: selectedVoiceGender === 'female' ? 'rgba(255,255,255,0.85)' : Colors.textSecondary },
                      ]}
                    >
                      Warm, gentle, and comforting
                    </Text>
                  </View>
                  {selectedVoiceGender === 'female' && (
                    <Text style={{ color: Colors.textInverse, fontWeight: '700' }}>✓</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.voiceGenderButton,
                    selectedVoiceGender === 'male' && styles.voiceGenderButtonActive,
                  ]}
                  onPress={() => handleSelectVoiceGender('male')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.voiceGenderEmoji}>👨</Text>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        Typography.bodyMediumBold,
                        { color: selectedVoiceGender === 'male' ? Colors.textInverse : Colors.textPrimary },
                      ]}
                    >
                      Male Voice
                    </Text>
                    <Text
                      style={[
                        Typography.caption,
                        { color: selectedVoiceGender === 'male' ? 'rgba(255,255,255,0.85)' : Colors.textSecondary },
                      ]}
                    >
                      Calm, deeper, and grounding
                    </Text>
                  </View>
                  {selectedVoiceGender === 'male' && (
                    <Text style={{ color: Colors.textInverse, fontWeight: '700' }}>✓</Text>
                  )}
                </TouchableOpacity>
              </View>

              {/* Action Buttons: Sample Voice Narration */}
              <View style={[styles.settingsActions, stackSettingsActions && styles.stackedActions, { marginTop: Spacing.md }]}>
                <TouchableOpacity
                  style={styles.primaryActionButton}
                  onPress={() => handleTestVoiceGender(selectedVoiceGender)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.primaryActionButtonText}>
                    {isPlayingVoiceSample === selectedVoiceGender ? '⏹ Stop Voice' : `▶ Listen to ${selectedVoiceGender === 'female' ? 'Female' : 'Male'} Voice`}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.outlineButton,
                    isPlayingVoiceSample === (selectedVoiceGender === 'female' ? 'male' : 'female') && {
                      borderColor: Colors.primary,
                    },
                  ]}
                  onPress={() => handleTestVoiceGender(selectedVoiceGender === 'female' ? 'male' : 'female')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.outlineButtonText}>
                    ▶ Sample {selectedVoiceGender === 'female' ? 'Male' : 'Female'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.outlineButton, { borderColor: Colors.textMuted }]}
                  onPress={() => {
                    stopSpeaking();
                    setIsPlayingVoiceSample(null);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.outlineButtonText, { color: Colors.textMuted }]}>⏹ Stop</Text>
                </TouchableOpacity>
              </View>

              <View style={[styles.alarmInfoBox, { marginTop: Spacing.md }]}>
                <Text style={[Typography.caption, { color: Colors.textSecondary, lineHeight: 18 }]}>
                  💡 <Text style={{ fontWeight: '700' }}>Caregiver Tip:</Text> Many individuals experiencing age-related high-frequency hearing loss find the lower resonance of the Male voice easier to recognize and comprehend.
                </Text>
              </View>
            </View>

            {/* 2. Routine Alarms & Sound Testing */}
            <View style={styles.settingsSectionCard}>
              <Text style={[Typography.h3, { color: Colors.primary, marginBottom: Spacing.xs }]}>
                🔔 Routine Alarms & Sound Testing
              </Text>
              <Text style={[Typography.caption, { color: Colors.textSecondary, marginBottom: Spacing.md, lineHeight: 19 }]}>
                When scheduled times arrive, Memory Lane rings a gentle chime and announces the routine out loud. Use these tools to test your device's speaker volume and verify that alarms trigger properly before placing the tablet with your loved one.
              </Text>

              <View style={[styles.settingsActions, stackSettingsActions && styles.stackedActions]}>
                {onTriggerTestAlarm && (
                  <TouchableOpacity
                    style={styles.outlineButton}
                    onPress={onTriggerTestAlarm}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.outlineButtonText}>Test 5-second alarm</Text>
                  </TouchableOpacity>
                )}

                {onTriggerTestModal && (
                  <TouchableOpacity
                    style={styles.outlineButton}
                    onPress={onTriggerTestModal}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.outlineButtonText}>Preview reminder alert</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={styles.outlineButton}
                  onPress={handleSyncNotifications}
                  disabled={syncingNotifications}
                  activeOpacity={0.8}
                >
                  <Text style={styles.outlineButtonText}>
                    {syncingNotifications ? '⏳ Syncing...' : '🔄 Re-sync Alarms'}
                  </Text>
                </TouchableOpacity>

                {onResetRemindersToDefault && (
                  <TouchableOpacity
                    style={styles.outlineButton}
                    onPress={handleConfirmResetSchedule}
                    disabled={resettingRoutines}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.outlineButtonText}>
                      {resettingRoutines ? '⏳ Restoring...' : '♻️ Populate Recommended Schedule'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.alarmInfoBox}>
                <Text style={[Typography.caption, { color: Colors.textSecondary, lineHeight: 18 }]}>
                  • <Text style={{ fontWeight: '700' }}>Test 5-second alarm:</Text> Rings a sample alarm in 5 seconds so you can check device volume.{'\n'}
                  • <Text style={{ fontWeight: '700' }}>Preview reminder alert:</Text> Displays the voice reminder your loved one sees.{'\n'}
                  • <Text style={{ fontWeight: '700' }}>Re-sync Alarms:</Text> Re-registers all routines with Android's system clock (useful after traveling or changing time zones).
                </Text>
              </View>

              {syncSuccessMessage ? (
                <Text style={[Typography.caption, { color: Colors.success, marginTop: Spacing.sm, fontWeight: '700' }]}>
                  ✓ {syncSuccessMessage}
                </Text>
              ) : null}
            </View>

            {/* 3. Help, Guides & Caregiver Feedback */}
            <View style={styles.settingsSectionCard}>
              <Text style={[Typography.h3, { color: Colors.primary, marginBottom: Spacing.xs }]}>
                📖 Help & Caregiver Feedback
              </Text>
              <Text style={[Typography.caption, { color: Colors.textSecondary, marginBottom: Spacing.md }]}>
                Guides, setup instructions, and direct support for family caregivers.
              </Text>

              {/* Onboarding Guide Launch */}
              {onOpenOnboardingGuide && (
                <TouchableOpacity
                  style={[styles.primaryActionButton, { backgroundColor: Colors.primary, marginBottom: Spacing.sm }]}
                  onPress={onOpenOnboardingGuide}
                  activeOpacity={0.8}
                >
                  <Text style={styles.primaryActionButtonText}>📖 How to Use Memory Lane (App Tour)</Text>
                </TouchableOpacity>
              )}

              {/* Show Setup Checklist If Dismissed */}
              {isChecklistDismissed && (
                <TouchableOpacity
                  style={[styles.outlineButton, { marginBottom: Spacing.md }]}
                  onPress={() => {
                    setIsChecklistDismissed(false);
                    setActiveTab('memories');
                    scrollRef.current?.scrollTo({ y: 0, animated: false });
                  }}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                >
                  <Text style={styles.outlineButtonText}>
                    Show setup
                  </Text>
                </TouchableOpacity>
              )}

              {/* Caregiver Feedback Box */}
              <View style={styles.feedbackCard}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.xs }}>
                  <Text style={{ fontSize: 22, marginRight: Spacing.xs }}>💬</Text>
                  <Text style={[Typography.h3, { color: Colors.primary }]}>Send Caregiver Feedback</Text>
                </View>
                <Text style={[Typography.caption, { color: Colors.textSecondary, marginBottom: Spacing.sm, lineHeight: 18 }]}>
                  Have a suggestion, request for dementia care features, or need assistance? We would love to hear from you.
                </Text>
                <View style={[styles.settingsActions, stackSettingsActions && styles.stackedActions]}>
                  <TouchableOpacity
                    style={[styles.primaryActionButton, { backgroundColor: Colors.primary, paddingHorizontal: Spacing.lg }]}
                    onPress={handleSendFeedback}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.primaryActionButtonText}>✉️ Email Feedback</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.outlineButton}
                    onPress={handleCopyEmail}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.outlineButtonText}>📋 View Support Email</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* 4. Offline Privacy & Data Safety */}
            <View style={styles.settingsSectionCard}>
              <Text style={[Typography.h3, { color: Colors.primary, marginBottom: Spacing.xs }]}>
                🛡️ Offline Privacy & Data Safety
              </Text>
              <Text style={[Typography.caption, { color: Colors.textSecondary, marginBottom: Spacing.sm }]}>
                Memory Lane operates 100% locally on your device with zero cloud tracking.
              </Text>
              <View style={styles.privacyBulletRow}>
                <Text style={styles.privacyCheck}>✓</Text>
                <Text style={[Typography.caption, { color: Colors.textPrimary, flex: 1 }]}>
                  Zero personal photos or memories transmitted to any external server or cloud.
                </Text>
              </View>
              <View style={styles.privacyBulletRow}>
                <Text style={styles.privacyCheck}>✓</Text>
                <Text style={[Typography.caption, { color: Colors.textPrimary, flex: 1 }]}>
                  Zero third-party trackers, analytics libraries, or advertisements.
                </Text>
              </View>
              <View style={styles.privacyBulletRow}>
                <Text style={styles.privacyCheck}>✓</Text>
                <Text style={[Typography.caption, { color: Colors.textPrimary, flex: 1 }]}>
                  All photos and memory notes remain sandboxed securely on this device.
                </Text>
              </View>

              <View style={styles.disclaimerBox}>
                <Text style={[Typography.caption, { color: Colors.textMuted, fontStyle: 'italic' }]}>
                  Medical Disclaimer: Memory Lane is an assistive lifestyle and memory companion designed to help caregivers organize daily schedules and share comforting family memories. It is not intended for medical diagnosis, clinical treatment, or critical emergency dispatch.
                </Text>
              </View>
            </View>

            {/* 5. Advanced Troubleshooting / System Log (Collapsed Accordion) */}
            <View style={styles.settingsSectionCard}>
              <TouchableOpacity
                style={styles.accordionHeader}
                onPress={() => setIsDiagnosticsOpen(!isDiagnosticsOpen)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Toggle Advanced System Diagnostics"
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <Text style={{ fontSize: 20, marginRight: Spacing.sm }}>🔧</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[Typography.h3, { color: Colors.textPrimary }]}>
                      Advanced Troubleshooting
                    </Text>
                    <Text style={[Typography.caption, { color: Colors.textMuted }]}>
                      System health status & SQLite logs
                    </Text>
                  </View>
                </View>
                <View style={styles.accordionBadge}>
                  <Text style={styles.accordionBadgeText}>
                    {isDiagnosticsOpen ? '▲ Hide Logs' : '▼ View Logs'}
                  </Text>
                </View>
              </TouchableOpacity>

              {isDiagnosticsOpen && (
                <View style={styles.accordionBody}>
                  <Text style={[Typography.caption, { color: Colors.textMuted, marginBottom: Spacing.sm }]}>
                    Internal SQLite migration & service health status:
                  </Text>
                  {statusLog.length > 0 ? (
                    statusLog.map((log, i) => (
                      <Text
                        key={i}
                        style={[
                          Typography.caption,
                          {
                            color: Colors.textSecondary,
                            marginVertical: 2,
                            fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
                          },
                        ]}
                      >
                        {log}
                      </Text>
                    ))
                  ) : (
                    <Text style={[Typography.caption, { color: Colors.textMuted }]}>
                      No diagnostic events logged yet.
                    </Text>
                  )}
                </View>
              )}
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  container: {
    padding: Spacing.md,
    paddingBottom: Spacing.xxl * 2,
  },
  backButton: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    paddingRight: Spacing.sm,
    paddingVertical: Spacing.sm,
    minHeight: TouchTargets.minHeight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backButtonText: {
    ...Typography.button,
    color: Colors.primary,
    fontSize: 16,
  },
  titleSection: {
    marginBottom: Spacing.md,
  },
  tabContainer: {
    flexDirection: 'row',
    gap: Spacing.xs,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radius.md,
    padding: Spacing.xs,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  stackedTabs: {
    flexDirection: 'column',
  },
  equalWidth: {
    flex: 1,
    minWidth: 0,
  },
  tabButton: {
    paddingHorizontal: Spacing.xs,
    paddingVertical: Spacing.sm,
    minHeight: TouchTargets.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
  },
  tabButtonActive: {
    backgroundColor: Colors.primaryLight,
  },
  tabButtonText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  tabButtonTextActive: {
    color: Colors.primary,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  sectionHeaderTitleWrap: {
    flexShrink: 1,
    minWidth: 0,
  },
  stackedActions: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  settingsActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  primaryActionButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.sm,
    minHeight: TouchTargets.minHeight,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
    maxWidth: '100%',
  },
  primaryActionButtonText: {
    ...Typography.button,
    color: Colors.textInverse,
    fontSize: 15,
    textAlign: 'center',
  },
  cardItem: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  memoryCardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  memoryCardDetails: {
    flex: 1,
    minWidth: 0,
  },
  memoryThumbnail: {
    width: 64,
    height: 64,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surfaceElevated,
  },
  memoryThumbnailFallback: {
    width: 64,
    height: 64,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitleWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.xs,
  },
  memoryCardTitle: {
    ...Typography.h3,
    flexShrink: 1,
    color: Colors.textPrimary,
  },
  favoriteIcon: {
    fontSize: 18,
  },
  relationshipText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  routineTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexGrow: 1,
    flexBasis: 180,
    minWidth: 0,
  },
  routineBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.xs,
    maxWidth: '100%',
  },
  categoryEmoji: {
    fontSize: 26,
  },
  statusPill: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  statusPillDone: {
    backgroundColor: Colors.successLight,
    borderColor: Colors.success,
  },
  statusPillPending: {
    backgroundColor: Colors.surfaceTonal,
    borderColor: Colors.border,
  },
  statusPillText: {
    ...Typography.caption,
    fontWeight: '700',
    fontSize: 13,
  },
  statusPillTextDone: {
    color: Colors.success,
  },
  statusPillTextPending: {
    color: Colors.textSecondary,
  },
  voiceNotePill: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  voiceNotePillText: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    fontSize: 12,
  },
  speechQuoteBox: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    marginVertical: Spacing.sm,
    borderLeftWidth: 3,
    borderLeftColor: Colors.primary,
  },
  speechQuoteText: {
    ...Typography.body,
    fontSize: 16,
    color: Colors.textSecondary,
    fontStyle: 'italic',
  },
  cardActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
    flexWrap: 'wrap',
  },
  outlineButton: {
    backgroundColor: Colors.surfaceElevated,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    minHeight: 48,
    maxWidth: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  voiceOutlineButton: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  playingOutlineButton: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  outlineButtonText: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    textAlign: 'center',
  },
  voiceOutlineButtonText: {
    color: Colors.primary,
    fontWeight: '700',
  },
  playingOutlineButtonText: {
    color: Colors.textInverse,
    fontWeight: '700',
  },
  editButton: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.primary,
    minHeight: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  editButtonText: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    textAlign: 'center',
  },
  settingsSectionCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  feedbackCard: {
    backgroundColor: Colors.primaryLight,
    borderRadius: Radius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.primaryMuted,
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.xs,
  },
  accordionBadge: {
    backgroundColor: Colors.surfaceElevated,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  accordionBadgeText: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
  },
  accordionBody: {
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  privacyBulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    marginVertical: 3,
  },
  privacyCheck: {
    color: Colors.success,
    fontWeight: '700',
    fontSize: 16,
  },
  disclaimerBox: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    marginTop: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: Spacing.xl,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.borderLight,
    marginVertical: Spacing.md,
  },
  emptyEmoji: {
    fontSize: 44,
    marginBottom: Spacing.sm,
  },
  setupCalloutCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.sm,
  },
  setupTitle: {
    ...Typography.h3,
    color: Colors.textPrimary,
  },
  setupDescription: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  setupActionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  dismissSetupButton: {
    minHeight: 44,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  dismissSetupText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    textDecorationLine: 'underline',
  },
  alarmInfoBox: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    marginTop: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  voiceGenderToggleRow: {
    gap: Spacing.sm,
    marginVertical: Spacing.xs,
  },
  voiceGenderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  voiceGenderButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  voiceGenderEmoji: {
    fontSize: 26,
    marginRight: Spacing.md,
  },
});
