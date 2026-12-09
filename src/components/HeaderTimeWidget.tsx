import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, Spacing, Typography } from '../constants';
import { formatDisplayTime, localTimeOfDay } from '../constants/reminderPresentation';
import { speakCalmly } from '../services/speechService';
import { ActionButton } from './ActionButton';
import { usePlayback } from './usePlayback';

export function HeaderTimeWidget({ date }: { date: Date }) {
  const { isPlaying, start, stop } = usePlayback();
  const dateText = date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const timeText = formatDisplayTime(localTimeOfDay(date));

  return (
    <View style={styles.orientation}>
      <Text style={styles.date}>{dateText}</Text>
      <Text style={styles.time}>{timeText}</Text>
      <ActionButton
        label={isPlaying ? 'Stop reading' : 'Read date and time'}
        onPress={isPlaying ? stop : () => start((callbacks, signal) =>
          speakCalmly(`Today is ${dateText}. It is ${timeText}.`, callbacks, signal))}
        style={styles.action}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  orientation: { gap: Spacing.xs },
  date: { ...Typography.bodyLarge, color: Colors.textPrimary, fontWeight: '600' },
  time: { ...Typography.orientationDay, color: Colors.textPrimary },
  action: { alignSelf: 'flex-start', maxWidth: '100%', marginTop: Spacing.sm },
});
