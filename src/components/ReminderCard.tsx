import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, Radius, Spacing, Typography } from '../constants';
import { formatDisplayTime, reminderStatus } from '../constants/reminderPresentation';
import type { ReminderRecord } from '../db/types';
import { playReminderAudio } from '../services/audioService';
import { ActionButton } from './ActionButton';
import { usePlayback } from './usePlayback';

interface ReminderCardProps {
  reminder: ReminderRecord;
  now?: Date;
  autoPlay?: boolean;
  onSetCompleted?: (completed: boolean) => Promise<void>;
  onClose?: () => void;
  onInteract?: () => void;
}

export function ReminderCard({ reminder, now, autoPlay, onSetCompleted, onClose, onInteract }: ReminderCardProps) {
  const { isPlaying, start, stop } = usePlayback();
  const currentReminder = useRef(reminder);
  currentReminder.current = reminder;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const savingRef = useRef(false);
  const completed = reminder.isCompletedToday === 1;

  const listen = useCallback(() => {
    start((callbacks, signal) => playReminderAudio(currentReminder.current, callbacks, signal));
  }, [start]);

  useEffect(() => {
    if (autoPlay && !currentReminder.current.isCompletedToday) listen();
  }, [autoPlay, listen]);

  async function changeCompletion() {
    if (savingRef.current || !onSetCompleted) return;
    savingRef.current = true;
    setSaving(true);
    setError('');
    onInteract?.();
    stop();
    try {
      await onSetCompleted(!completed);
    } catch {
      setError('Could not save the reminder. Please try again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <View style={styles.card}>
      <View style={styles.instruction}>
        <Text style={styles.meta} accessibilityLiveRegion="polite">
          {formatDisplayTime(reminder.timeOfDay)}{now && ` · ${reminderStatus(reminder, now)}`}
        </Text>
        <Text accessibilityRole="header" style={styles.title}>{reminder.title}</Text>
        {!!reminder.spokenMessage && <Text style={styles.message}>{reminder.spokenMessage}</Text>}
      </View>

      <ActionButton
        label={isPlaying ? 'Stop audio' : 'Listen to reminder'}
        disabled={saving}
        onPress={() => {
          onInteract?.();
          if (isPlaying) stop();
          else listen();
        }}
      />
      {onSetCompleted && (
        <ActionButton
          label={saving ? 'Saving…' : completed ? 'Undo' : 'Mark as done'}
          variant={completed ? 'secondary' : 'primary'}
          disabled={saving}
          onPress={changeCompletion}
        />
      )}
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {onClose && <ActionButton label="Close for now" disabled={saving} onPress={onClose} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.sm },
  instruction: {
    gap: Spacing.sm,
    backgroundColor: Colors.primaryLight,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
  },
  title: { ...Typography.h1, color: Colors.textPrimary },
  meta: { ...Typography.caption, color: Colors.textSecondary, fontWeight: '700' },
  message: { ...Typography.bodyLarge, color: Colors.textPrimary },
  error: { ...Typography.caption, color: Colors.danger },
});
