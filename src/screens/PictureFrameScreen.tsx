import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Image,
  Animated,
  Platform,
  StatusBar as RNStatusBar,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useKeepAwake } from 'expo-keep-awake';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Colors, Typography, Spacing, Radius, resolveMemoryImageSource } from '../constants';
import { MemoryRecord, ReminderRecord } from '../db/types';
import { speakMemory } from '../services/speechService';
import { localDay } from '../db/reminderRepository';
import { formatDisplayTime, localTimeOfDay, nextPendingReminder, reminderStatus } from '../constants/reminderPresentation';

export interface PictureFrameScreenProps {
  memories: MemoryRecord[];
  reminders: ReminderRecord[];
  onExit: () => void;
  isReminderOpen: boolean;
  onOpenReminder: (reminder: ReminderRecord) => void;
  onScheduledReminder: (reminder: ReminderRecord) => void;
  slideDurationSeconds?: number;
}

const DEFAULT_SLIDE_INTERVAL_SEC = 12;

export const PictureFrameScreen: React.FC<PictureFrameScreenProps> = ({
  memories,
  reminders,
  onExit,
  isReminderOpen,
  onOpenReminder,
  onScheduledReminder,
  slideDurationSeconds = DEFAULT_SLIDE_INTERVAL_SEC,
}) => {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isLandscape = windowWidth > windowHeight;

  // Skinny wing width: stays strictly within the blurred pillarbox margin without bleeding into the photo
  const wingWidth = isLandscape
    ? Math.min(132, Math.max(92, Math.floor((windowWidth - windowHeight) / 2 - 20)))
    : 120;

  // Keep the device screen awake indefinitely while Picture Frame Mode is active
  useKeepAwake();

  // Hide system status bar (time, battery, signal) completely while in Picture Frame Mode
  useEffect(() => {
    RNStatusBar.setHidden(true, 'fade');
    return () => {
      RNStatusBar.setHidden(false, 'fade');
    };
  }, []);

  // Allow dynamic auto-rotation (portrait & landscape) while in Picture Frame Mode
  useEffect(() => {
    const unlock = async () => {
      try {
        await ScreenOrientation.unlockAsync();
      } catch {
        // Safe fallback on web or unsupported environments
      }
    };
    unlock();

    return () => {
      const lock = async () => {
        try {
          await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
        } catch {
          // Safe fallback
        }
      };
      lock();
    };
  }, []);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [currentTimeStr, setCurrentTimeStr] = useState('');
  const [currentDateStr, setCurrentDateStr] = useState('');

  const shownReminders = useRef({ day: localDay(), ids: new Set<string>() });

  // Cross-fade animation for photos
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const controlsTimeoutRef = useRef<any>(null);

  // Format ambient clock
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const hours24 = now.getHours();
      const minutes = now.getMinutes();
      const ampm = hours24 >= 12 ? 'PM' : 'AM';
      const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
      const minutesStr = minutes < 10 ? `0${minutes}` : `${minutes}`;
      setCurrentTimeStr(`${hours12}:${minutesStr} ${ampm}`);

      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const months = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
      ];
      setCurrentDateStr(`${days[now.getDay()]}, ${months[now.getMonth()]} ${now.getDate()}`);
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const upcomingReminder = nextPendingReminder(reminders);
  const upcomingStatus = upcomingReminder ? reminderStatus(upcomingReminder, new Date()) : '';

  const openUpcomingReminder = () => {
    if (upcomingReminder) onOpenReminder(upcomingReminder);
  };

  // Auto-hide controls after 5 seconds of inactivity
  const showControlsTemporarily = () => {
    setControlsVisible(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    controlsTimeoutRef.current = setTimeout(() => {
      setControlsVisible(false);
    }, 5000);
  };

  useEffect(() => {
    showControlsTemporarily();
    return () => {
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
    };
  }, []);

  // Slideshow advance timer (only runs when no reminder is active and not paused)
  useEffect(() => {
    if (memories.length <= 1 || isPaused || isReminderOpen) return;

    const interval = setInterval(() => {
      // Smooth fade transition
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }).start(() => {
        setCurrentIndex((prev) => (prev + 1) % memories.length);
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }).start();
      });
    }, slideDurationSeconds * 1000);

    return () => clearInterval(interval);
  }, [memories.length, isPaused, isReminderOpen, slideDurationSeconds]);

  // Keep the in-frame schedule working when OS notifications are delayed or unavailable.
  useEffect(() => {
    if (isReminderOpen) return;
    const checkSchedule = () => {
      const day = localDay();
      if (shownReminders.current.day !== day) shownReminders.current = { day, ids: new Set() };
      const time = localTimeOfDay(new Date());
      const matching = reminders.find(reminder =>
        reminder.isEnabled === 1 && !reminder.isCompletedToday &&
        reminder.timeOfDay === time && !shownReminders.current.ids.has(reminder.id));
      if (!matching) return;
      shownReminders.current.ids.add(matching.id);
      onScheduledReminder(matching);
    };
    const interval = setInterval(checkSchedule, 2000);
    return () => clearInterval(interval);
  }, [reminders, isReminderOpen, onScheduledReminder]);

  const currentMemory = memories[currentIndex] || null;

  const handleNextPhoto = () => {
    if (memories.length <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % memories.length);
    showControlsTemporarily();
  };

  const handlePrevPhoto = () => {
    if (memories.length <= 1) return;
    setCurrentIndex((prev) => (prev - 1 + memories.length) % memories.length);
    showControlsTemporarily();
  };

  const handleSpeakCurrentMemory = () => {
    if (currentMemory) {
      void speakMemory(currentMemory.title, currentMemory.relationship, currentMemory.story);
    }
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

  return (
    <View style={styles.container}>
      <StatusBar hidden={true} />

      {/* Background & Main Photo with Cross-Fade */}
      <TouchableOpacity
        style={StyleSheet.absoluteFill}
        activeOpacity={1}
        onPress={showControlsTemporarily}
      >
        {currentMemory ? (
          <Animated.View style={[StyleSheet.absoluteFill, styles.imageContainer, { opacity: fadeAnim }]}>
            {/* Ambient blurred backdrop fills letterbox space seamlessly */}
            {resolveMemoryImageSource(currentMemory.localImageUri) ? (
              <Image
                source={resolveMemoryImageSource(currentMemory.localImageUri)!}
                style={styles.ambientBlurredBackground}
                resizeMode="cover"
                blurRadius={Platform.OS === 'ios' ? 25 : 12}
              />
            ) : (
              <View style={[styles.ambientBlurredBackground, { backgroundColor: '#1e2920' }]} />
            )}
            <View style={styles.ambientDarkFilter} />

            {/* Foreground Main Photo: 100% visible, centered, zero cropping */}
            {resolveMemoryImageSource(currentMemory.localImageUri) ? (
              <Image
                source={resolveMemoryImageSource(currentMemory.localImageUri)!}
                style={styles.centeredPhoto}
                resizeMode="contain"
              />
            ) : (
              <View style={[styles.centeredPhoto, { alignItems: 'center', justifyContent: 'center' }]}>
                <Text style={{ fontSize: 64 }}>🖼️</Text>
              </View>
            )}

            {/* Subtle Gradient Shadow at bottom for title legibility */}
            <View style={styles.scrimOverlay} pointerEvents="none" />
          </Animated.View>
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyEmoji}>🖼️</Text>
            <Text style={[Typography.h2, { color: Colors.primary, textAlign: 'center' }]}>
              Memory Lane Picture Frame
            </Text>
            <Text style={[Typography.body, { color: Colors.textSecondary, textAlign: 'center', marginTop: Spacing.sm }]}>
              Add photos in Caregiver Mode to display them in this slideshow.
            </Text>
          </View>
        )}
      </TouchableOpacity>

      {/* ========================================================= */}
      {/* LANDSCAPE AMBIENT SIDE WINGS (Fuzzy pillarbox sections)   */}
      {/* Left Wing: Big Clock & Date | Right Wing: Big Upcoming    */}
      {/* ========================================================= */}
      {isLandscape && (
        <>
          {/* Left Fuzzy Wing: Skinny Time & Date */}
          <View
            style={[
              styles.landscapeLeftWing,
              { width: wingWidth },
            ]}
            pointerEvents="box-none"
          >
            <View style={styles.largeClockCard}>
              <Text style={styles.skinnyClockTime}>{currentTimeStr}</Text>
              <View style={styles.skinnyDivider} />
              <Text style={styles.skinnyClockDate}>{currentDateStr}</Text>
            </View>
          </View>

          {/* Right Fuzzy Wing: Skinny Upcoming Reminder */}
          <View
            style={[
              styles.landscapeRightWing,
              { width: wingWidth },
            ]}
            pointerEvents="box-none"
          >
            {upcomingReminder ? (
              <TouchableOpacity
                style={styles.largeUpcomingCard}
                onPress={openUpcomingReminder}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={`${upcomingStatus}: ${upcomingReminder.title} at ${formatDisplayTime(upcomingReminder.timeOfDay)}`}
              >
                <View style={styles.skinnyUpcomingEmojiCircle}>
                  <Text style={styles.skinnyUpcomingEmoji}>
                    {getCategoryEmoji(upcomingReminder.category)}
                  </Text>
                </View>

                <Text style={styles.skinnyUpcomingTag}>{upcomingStatus}</Text>
                <Text style={styles.skinnyUpcomingTime}>
                  {formatDisplayTime(upcomingReminder.timeOfDay)}
                </Text>

                <Text style={styles.skinnyUpcomingTitle} numberOfLines={2}>
                  {upcomingReminder.title}
                </Text>

                <View style={styles.skinnyListenBadge}>
                  <Text style={styles.skinnyListenText}>View reminder</Text>
                </View>
              </TouchableOpacity>
            ) : (
              <View style={styles.allDoneCard}>
                <Text style={styles.allDoneEmoji}>✨</Text>
                <Text style={styles.allDoneTitle}>All Done</Text>
                <Text style={styles.allDoneSubtitle}>No routines left</Text>
              </View>
            )}
          </View>
        </>
      )}

      {/* Top Ambient Bar (Always subtle, visible on touch) */}
      <SafeAreaView style={styles.topSafeArea} pointerEvents="box-none">
        <View style={styles.topBar}>
          {/* In Portrait: Show top-left clock & reminder badge */}
          {!isLandscape ? (
            <View style={styles.topLeftCluster} pointerEvents="box-none">
              {/* Clock & Date Orientation Badge */}
              <View style={styles.ambientClockBadge}>
                <Text style={styles.ambientClockText}>{currentTimeStr}</Text>
                <Text style={styles.ambientDateText}>{currentDateStr}</Text>
              </View>

              {/* Ambient Upcoming Reminder Glance Chip */}
              {upcomingReminder && (
                <TouchableOpacity
                  style={styles.upcomingReminderChip}
                  onPress={openUpcomingReminder}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={`${upcomingStatus}: ${upcomingReminder.title} at ${formatDisplayTime(upcomingReminder.timeOfDay)}`}
                >
                  <Text style={styles.upcomingEmoji}>
                    {getCategoryEmoji(upcomingReminder.category)}
                  </Text>
                  <View style={styles.upcomingTextWrap}>
                    <View style={styles.upcomingTimeRow}>
                      <Text style={styles.upcomingPrefix}>{upcomingStatus} ·</Text>
                      <Text style={styles.upcomingTimeText}>
                        {formatDisplayTime(upcomingReminder.timeOfDay)}
                      </Text>
                    </View>
                    <Text style={styles.upcomingTitleText} numberOfLines={2}>
                      {upcomingReminder.title}
                    </Text>
                  </View>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <View style={{ flex: 1 }} />
          )}

          {/* Discreet Control Buttons */}
          {controlsVisible && (
            <View style={styles.topActionsRow}>
              {currentMemory && (
                <TouchableOpacity
                  style={styles.iconButton}
                  onPress={handleSpeakCurrentMemory}
                  activeOpacity={0.8}
                  accessibilityLabel="Read current memory story"
                >
                  <Text style={styles.iconButtonText}>🔊</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.iconButton}
                onPress={() => setIsPaused((prev) => !prev)}
                activeOpacity={0.8}
                accessibilityLabel={isPaused ? 'Resume auto-play' : 'Pause slideshow'}
              >
                <Text style={styles.iconButtonText}>{isPaused ? '▶️' : '⏸️'}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.exitButton}
                onPress={onExit}
                activeOpacity={0.8}
                accessibilityLabel="Exit picture frame mode"
              >
                <Text style={styles.exitButtonText}>Exit</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </SafeAreaView>

      {/* Navigation Chevrons (Visible when controls shown) */}
      {controlsVisible && memories.length > 1 && (
        <View style={styles.chevronsOverlay} pointerEvents="box-none">
          <TouchableOpacity
            style={styles.navChevronButton}
            onPress={handlePrevPhoto}
            activeOpacity={0.7}
          >
            <Text style={styles.chevronText}>‹</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.navChevronButton}
            onPress={handleNextPhoto}
            activeOpacity={0.7}
          >
            <Text style={styles.chevronText}>›</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Bottom Photo Title Overlay (Only picture title, no tag or description) */}
      {currentMemory && !isReminderOpen && (
        <View style={styles.bottomCaptionContainer} pointerEvents="box-none">
          <View style={styles.titleCard}>
            <Text style={[Typography.h1, styles.captionTitle]}>
              {currentMemory.isFavorite === 1 ? '⭐ ' : ''}{currentMemory.title}
            </Text>
          </View>
        </View>
      )}

    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  imageContainer: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000000',
    overflow: 'hidden',
  },
  ambientBlurredBackground: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
    transform: [{ scale: 1.15 }],
  },
  ambientDarkFilter: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  centeredPhoto: {
    width: '100%',
    height: '100%',
    zIndex: 2,
  },
  scrimOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 140,
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
    backgroundColor: Colors.background,
  },
  emptyEmoji: {
    fontSize: 54,
    marginBottom: Spacing.md,
  },
  topSafeArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  topBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  topLeftCluster: {
    alignItems: 'flex-start',
    gap: 6,
    flexGrow: 1,
    flexBasis: 120,
    minWidth: 0,
  },
  ambientClockBadge: {
    backgroundColor: 'rgba(15, 23, 19, 0.82)',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  ambientClockText: {
    ...Typography.bodyMediumBold,
    color: Colors.textInverse,
    fontSize: 18,
    fontWeight: '700',
  },
  ambientDateText: {
    ...Typography.caption,
    color: '#D2DDD5',
    fontSize: 13,
  },
  upcomingReminderChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 19, 0.85)',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radius.full,
    borderWidth: 1.2,
    borderColor: 'rgba(244, 180, 26, 0.45)', // Soft warm amber border
    gap: Spacing.xs + 2,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 3,
  },
  upcomingEmoji: {
    fontSize: 16,
  },
  upcomingTextWrap: {
    flexShrink: 1,
  },
  upcomingTimeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 3,
  },
  upcomingPrefix: {
    ...Typography.caption,
    color: '#C3D0C6',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  upcomingTimeText: {
    ...Typography.caption,
    color: Colors.accentWarm,
    fontSize: 11,
    fontWeight: '700',
  },
  upcomingTitleText: {
    ...Typography.caption,
    color: Colors.textInverse,
    fontSize: 13,
    fontWeight: '600',
    marginTop: -1,
  },
  topActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginLeft: 'auto',
    maxWidth: '100%',
    gap: Spacing.sm,
  },
  iconButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(15, 23, 19, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  iconButtonText: {
    fontSize: 26,
  },
  exitButton: {
    minHeight: 56,
    backgroundColor: 'rgba(15, 23, 19, 0.90)',
    paddingHorizontal: Spacing.md,
    maxWidth: '100%',
    paddingVertical: Spacing.xs,
    borderRadius: Radius.full,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  exitButtonText: {
    ...Typography.button,
    color: Colors.textInverse,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  chevronsOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '45%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    zIndex: 5,
  },
  navChevronButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(15, 23, 19, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  chevronText: {
    color: Colors.textInverse,
    fontSize: 36,
    fontWeight: '300',
    marginTop: -4,
  },
  landscapeLeftWing: {
    position: 'absolute',
    left: 8,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 7,
  },
  largeClockCard: {
    width: '100%',
    backgroundColor: 'rgba(15, 23, 19, 0.88)',
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.xs + 2,
    paddingVertical: Spacing.md,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 5,
  },
  skinnyClockTime: {
    color: Colors.textInverse,
    fontSize: 21,
    fontWeight: '700',
    letterSpacing: 0.3,
    textAlign: 'center',
  },
  skinnyDivider: {
    width: '60%',
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    marginVertical: Spacing.xs + 2,
  },
  skinnyClockDate: {
    ...Typography.caption,
    color: '#D2DDD5',
    fontSize: 13,
    textAlign: 'center',
    fontWeight: '500',
    lineHeight: 18,
  },
  landscapeRightWing: {
    position: 'absolute',
    right: 8,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 7,
  },
  largeUpcomingCard: {
    width: '100%',
    backgroundColor: 'rgba(15, 23, 19, 0.90)',
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.xs + 2,
    paddingVertical: Spacing.sm + 2,
    borderWidth: 1.5,
    borderColor: 'rgba(244, 180, 26, 0.55)',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 5,
  },
  skinnyUpcomingEmojiCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(244, 180, 26, 0.22)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(244, 180, 26, 0.45)',
    marginBottom: 4,
  },
  skinnyUpcomingEmoji: {
    fontSize: 18,
  },
  skinnyUpcomingTag: {
    ...Typography.caption,
    color: '#C3D0C6',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  skinnyUpcomingTime: {
    ...Typography.caption,
    color: Colors.accentWarm,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 1,
    marginBottom: 2,
    textAlign: 'center',
  },
  skinnyUpcomingTitle: {
    ...Typography.caption,
    color: Colors.textInverse,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
    textAlign: 'center',
  },
  skinnyListenBadge: {
    marginTop: Spacing.xs + 2,
    backgroundColor: 'rgba(244, 180, 26, 0.2)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  skinnyListenText: {
    ...Typography.caption,
    color: Colors.accentWarm,
    fontSize: 10,
    fontWeight: '700',
  },
  allDoneCard: {
    width: '100%',
    backgroundColor: 'rgba(15, 23, 19, 0.80)',
    borderRadius: Radius.lg,
    padding: Spacing.sm,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
  },
  allDoneEmoji: {
    fontSize: 22,
    marginBottom: 2,
  },
  allDoneTitle: {
    ...Typography.caption,
    color: Colors.textInverse,
    fontSize: 13,
    fontWeight: '700',
  },
  allDoneSubtitle: {
    ...Typography.caption,
    color: '#D2DDD5',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 1,
  },
  bottomCaptionContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: Spacing.lg,
    paddingBottom: Spacing.xl * 1.2,
    alignItems: 'center',
    zIndex: 8,
  },
  titleCard: {
    alignSelf: 'center',
    backgroundColor: 'rgba(15, 23, 19, 0.85)',
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm + 2,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
    maxWidth: '85%',
  },
  captionTitle: {
    color: Colors.textInverse,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 0.3,
    textAlign: 'center',
  },
});
