import type { ReminderRecord } from '../db/types';

export function formatDisplayTime(timeOfDay: string): string {
  const parts = timeOfDay.split(':');
  if (parts.length !== 2) return timeOfDay;
  const [hours, minutes] = parts.map(Number);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return timeOfDay;
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours >= 12 ? 'PM' : 'AM'}`;
}

export function localTimeOfDay(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function reminderStatus(reminder: ReminderRecord, now: Date): string {
  if (reminder.isCompletedToday) return 'Done';
  const currentTime = localTimeOfDay(now);
  if (reminder.timeOfDay < currentTime) return 'Still due';
  if (reminder.timeOfDay === currentTime) return 'Due now';
  return 'Upcoming';
}

// The repository returns today's reminders in order, including one-day time changes.
export function nextPendingReminder(reminders: ReminderRecord[]): ReminderRecord | undefined {
  return reminders.find(reminder => reminder.isEnabled === 1 && reminder.isCompletedToday === 0);
}
