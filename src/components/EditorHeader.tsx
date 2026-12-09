import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Colors, Radius, Spacing, TouchTargets, Typography } from '../constants';

interface EditorHeaderProps {
  title: string;
  isSaving: boolean;
  onCancel?: () => void;
  onSave: () => void;
}

export function EditorHeader({ title, isSaving, onCancel, onSave }: EditorHeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={onCancel}
          disabled={isSaving}
          accessibilityRole="button"
        >
          <Text style={styles.cancelText}>✕ Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.saveButton}
          onPress={onSave}
          disabled={isSaving}
          accessibilityRole="button"
          accessibilityLabel={isSaving ? 'Saving' : 'Save'}
        >
          {isSaving
            ? <ActivityIndicator size="small" color={Colors.textInverse} />
            : <Text style={styles.saveText}>Save</Text>}
        </TouchableOpacity>
      </View>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  cancelButton: {
    flexShrink: 1,
    minHeight: TouchTargets.minHeight,
    justifyContent: 'center',
  },
  cancelText: {
    ...Typography.bodyMediumBold,
    color: Colors.textSecondary,
  },
  saveButton: {
    minWidth: 88,
    minHeight: TouchTargets.minHeight,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
  },
  saveText: {
    ...Typography.button,
    color: Colors.textInverse,
  },
  title: {
    ...Typography.h1,
    color: Colors.primary,
  },
});
