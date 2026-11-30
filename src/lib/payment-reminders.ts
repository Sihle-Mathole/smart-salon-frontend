export type ReminderState = 'Queued' | 'Accepted' | 'Previewed' | 'Failed' | 'Skipped'

export const reminderStatus: Record<ReminderState, string> = {
  Queued: 'Queued',
  Accepted: 'Accepted by email service',
  Previewed: 'Saved to local email preview',
  Failed: 'Delivery failed',
  Skipped: 'Skipped',
}
