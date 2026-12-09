# Memory Lane app improvement plan

This proposed ranking weighs how often a feature helps, how much independence it gives the person living with dementia, and the consequences for the household when something goes wrong. It reflects expected impact on families using the Android and iOS releases. Validate the order with households as feedback becomes available. Start with the first three as one routine-management update.

## 1. Next up

Answers a recurring question at a glance and lets the person check independently.

- [ ] Offer an optional Patient Home view with one upcoming event in large type, such as “Lunch with Sam at noon,” and a **Read aloud** button. Keep the full schedule available for people who prefer to see their whole day.

## 2. Move or skip today

Keeps reminders accurate when plans change and saves the caregiver from rebuilding a recurring schedule.

- [ ] Let caregivers reschedule or skip a single occurrence of a recurring reminder. Update Patient Home and the scheduled notification together. Confirm the scope in plain language, such as “Lunch moved to 1 pm today. Tomorrow is still noon.”

## 3. Undo

Lets the person recover from an accidental tap during everyday use and keeps the shared routine accurate.

- [ ] After a person marks a routine done, keep a visible **Undo** action beside it so they have time to hear the feedback and reverse an accidental tap.

## 4. Backup and restore

A device change is infrequent, but losing family recordings and personalized routines can be irreversible.

- [ ] Let caregivers transfer photos, captions, recordings, and routines to a replacement device. Display the last successful backup date. Test a restore by opening a photo, playing its story, and checking the restored routine schedule.

## 5. Call a familiar person

Gives the person a direct way to initiate contact when they want company or reassurance.

- [ ] Let the person and caregiver choose a contact together. Offer an optional button with the contact's photo and a specific label such as **Call Rosa**. Open the phone's call screen so the person can decide whether to place the call.

## 6. Hands-on caregiver walkthrough

Helps new households reach their first meaningful result, a familiar photo on Patient Home.

The existing slide guide opens on first launch, supports skipping, remembers dismissal through `has_seen_onboarding`, and can be reopened from Settings & Help. Build on those entry points. The first walkthrough succeeds when a caregiver sees a familiar photo on Patient Home.

1. Offer **Add your first memory** and **Skip for now**. Follow the normal caregiver access flow.
2. Show a short hint beside the add control on the Memories tab. Use the existing editor to choose a photo, add a name or caption, and save. A caregiver who cancels photo selection can retry or leave.
3. After saving, offer **View on Patient Home** so the caregiver can see the result.
4. Introduce reminders and Picture Frame with one dismissible hint when the caregiver first explores each feature.
5. Honor the existing dismissal setting on upgrade. Offer **Replay walkthrough** from Settings & Help and allow replay with an existing memory to avoid duplicates.

## 7. Dark mode

Gives households that find bright screens uncomfortable a choice that applies across the app.

- [ ] Add an **Appearance** selector to the caregiver dashboard’s **Settings & Help** tab with three choices: **Use device setting**, **Light**, and **Dark**.
- [ ] Default fresh installs to **Use device setting**. Preserve **Light** for existing households on upgrade so Patient Home remains familiar. Save the selection in the existing local settings store.
- [ ] Replace the forced light appearance in `app.json`. Use shared theme colors across Patient Home, Picture Frame, reminders, caregiver screens, editors, dialogs, and system bars. Preserve the original colors of family photos.
- [ ] Apply changes immediately and restore the selection on relaunch. In device mode, follow the device’s appearance schedule. Defer independent in-app scheduling until caregivers request different hours.
- [ ] On both platforms, test manual selection, a device theme change while the app is open, and a cold launch in dark mode. Check for a bright startup flash and verify that the clock, reminder text, and controls remain readable over light and dark photos.

## 8. Preview a reminder

Lets caregivers catch unclear wording or audio before a reminder reaches the person.

- [x] Preview the unsaved reminder in the caregiver editor using the Patient Home card and its recording or narration.
- [ ] Verify preview playback on physical devices and confirm closing the preview leaves the draft and scheduled alerts intact.

## 9. Stay on this photo

Gives the person control over the pace of a photo and its story during Picture Frame sessions.

- [ ] Add a visible control in Picture Frame to pause on a favorite photo, replay its story, and resume when ready. Offer descriptive captions such as “You and Rosa at the lake.” [Alzheimer's Society communication guidance](https://www.alzheimers.org.uk/sites/default/files/2020-03/communicating_500.pdf)

## 10. About me

Helps visiting caregivers personalize care, especially in households where several people share that role.

- [ ] Offer an optional card that the person and caregiver can write together for visiting caregivers. Include the person's preferred name, language, favorite topics, and everyday comforts in their own words.

## 11. Rate Memory Lane

Gives caregivers who want to leave a public review a reliable route from Settings.

- [ ] Add **Rate Memory Lane** alongside the existing caregiver help and feedback options. Keep direct support available for private questions.
- [ ] Open the published Google Play listing on Android and the App Store write-a-review page on iOS. Verify both production destinations on physical devices.

## 12. Native review requests

Primarily supports store visibility and introduces an interruption, even when timed carefully.

- [ ] Request a native review at a neutral milestone, such as returning to the caregiver dashboard after saving a memory following use on several separate days.
- [ ] Suppress requests during first launch, the walkthrough, patient use, and active reminders. Let the platform present and dismiss the prompt.
- [ ] Record the time of the request and apply a local cooldown. Verify that the save completes and the dashboard works whether the store shows a prompt, the caregiver dismisses it, or the platform suppresses it.
- [ ] Follow the official platform guidance. [Google Play In-App Reviews](https://developer.android.com/guide/playcore/in-app-review) · [Apple StoreKit reviews](https://developer.apple.com/documentation/storekit/requesting-app-store-reviews)

## Release validation

**Known iOS limitation accepted for this release on December 3, 2026.** If a caregiver moves or skips a reminder before its usual time and Memory Lane stays closed for more than four weeks, alerts for that routine on the affected weekday can lapse until the app reopens.

- [ ] On a new native Android build, retest moving and skipping a reminder with the phone locked. Verify the original alert is suppressed, the moved alert fires at the new time, and regular delivery resumes the next day.
- [x] Routine update validated on physical Android and iOS devices, as reported by the user on December 3, 2026. Step 2 covered upgrading with existing routines, locked-phone delivery for moved and skipped reminders, Next up, Read aloud, and Undo after relaunch.
- [ ] Verify the updated Android scheduler retains the recurring alarm through the fifth occurrence of the affected weekday while the app stays closed.

- [ ] Test a fresh install and an upgrade over the published version on both Android and iOS.
- [ ] Before upgrading, save a memory, schedule a reminder, and dismiss the guide. After upgrading, verify that the memory remains visible, the reminder fires as scheduled, the app opens in Light, and the guide stays dismissed.
- [ ] On a fresh install, exercise completion, skipping, photo-picker cancellation, and replay. Check that dismissed hints stay dismissed.
- [ ] Before shipping the walkthrough, ask a caregiver to complete two tasks without coaching: “Add a familiar photo so your family member can see it” and “Make the screen darker for tonight.” Revise any step where they need assistance, then retest.

**Test with a caregiver and the person living with dementia.** Ask the caregiver to move today's lunch from noon to 1 pm. Ask the person to find out when lunch is, mark it done, and undo the tap. Give each person time to try their part independently. Verify that the noon alert was canceled, the 1 pm alert is scheduled, and tomorrow's lunch is still at noon.
