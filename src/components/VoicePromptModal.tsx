import React, { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Radius, Spacing, Typography } from '../constants';
import type { ReminderRecord } from '../db/types';
import { ReminderCard } from './ReminderCard';

interface VoicePromptModalProps {
  reminder: ReminderRecord;
  autoPlay: boolean;
  autoClose?: boolean;
  onSetCompleted: (completed: boolean) => Promise<void>;
  onClose: () => void;
}

const FRAME_AUTO_CLOSE_MS = 60000;

export function VoicePromptModal({ reminder, autoPlay, autoClose, onSetCompleted, onClose }: VoicePromptModalProps) {
  const [interacted, setInteracted] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(interval);
  }, []);

  const willAutoClose = autoClose && !interacted && reminder.isCompletedToday !== 1;
  useEffect(() => {
    if (!willAutoClose) return;
    const timeout = setTimeout(onClose, FRAME_AUTO_CLOSE_MS);
    return () => clearTimeout(timeout);
  }, [onClose, willAutoClose]);

  return (
    <Modal
      transparent
      animationType="fade"
      supportedOrientations={['portrait', 'landscape']}
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.backdrop}>
        <ScrollView
          style={styles.panel}
          contentContainerStyle={styles.content}
          onScrollBeginDrag={() => setInteracted(true)}
          bounces={false}
        >
          <Text style={styles.title} accessibilityRole="header">Reminder</Text>
          <ReminderCard
            reminder={reminder}
            now={now}
            autoPlay={autoPlay}
            onSetCompleted={onSetCompleted}
            onClose={onClose}
            onInteract={() => setInteracted(true)}
          />
          {willAutoClose && <Text style={styles.notice}>The slideshow resumes after one minute.</Text>}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 30, 24, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
  },
  panel: {
    flexGrow: 0,
    flexShrink: 1,
    width: '100%',
    maxWidth: 480,
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
  },
  content: { padding: Spacing.md, gap: Spacing.md },
  title: { ...Typography.bodyMediumBold, color: Colors.textSecondary },
  notice: { ...Typography.caption, color: Colors.textSecondary, textAlign: 'center' },
});
