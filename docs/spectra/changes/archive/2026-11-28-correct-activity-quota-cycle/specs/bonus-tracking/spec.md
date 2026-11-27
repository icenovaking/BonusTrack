## MODIFIED Requirements

### Requirement: Preserve configuration history

The system SHALL allow renaming cards and activities. Cycle settings SHALL be locked for cards with purchase history. Caps and percentages SHALL be locked for activities referenced by purchases. Users SHALL be able to correct the quota cycle and range endpoints of the original activity through a confirmed retroactive correction. Referenced cards and activities SHALL support archiving instead of direct deletion. Archived items SHALL remain accessible in history and SHALL reject new purchases and incoming reassignment. Existing purchases SHALL remain editable or deletable. Unreferenced items SHALL be editable and deletable, with card deletion also removing its unreferenced activities after confirmation.

#### Scenario: Change an offer after purchases exist

- **WHEN** a user attempts to change the cap or percentage of an activity referenced by a purchase
- **THEN** the system SHALL preserve its offer settings and explain how to archive the old activity and create a new activity

#### Scenario: Archive while preserving history

- **WHEN** a referenced activity or card is archived
- **THEN** its history SHALL remain accessible, it SHALL leave the active selection, and creating or moving purchases into it SHALL be rejected

#### Scenario: Preview and confirm a retroactive correction

- **WHEN** a user proposes a different card, weekly, monthly or single-range quota rule for an activity with linked purchases
- **THEN** before saving, the activity editor SHALL show the count of all linked purchases and require confirmation. On confirmation, current and historical spending and remaining allowances SHALL reflect the new rule for every linked purchase. Independent cycles SHALL use the original purchase date and card cycles SHALL honor its assigned billing period including manual overrides.

##### Example: Split spending across two weeks

- **GIVEN** a monthly activity with a TWD 1000 limit and purchases of TWD 300 on Sunday 2026-11-29 and TWD 200 on Monday 2026-11-30
- **WHEN** the user previews a weekly rule and confirms the displayed count of two purchases
- **THEN** the weeks ending December 6 and November 29 show remaining allowances of TWD 800 and TWD 700 respectively

#### Scenario: Resolve purchases outside an inclusive range

- **WHEN** the proposed range is October 1 through December 31 and linked purchases fall on September 30, October 1 and December 31 of that year
- **THEN** the system SHALL list only the September 30 purchase for resolution, allow revising the range or explicitly consenting to unlink that purchase, and require resolution of every listed purchase before saving. On confirmation it SHALL save the rule and all approved unlinks together, preserve every purchase and billing assignment, and retain both endpoint purchases on the activity.

#### Scenario: Cancel or invalidate a correction

- **WHEN** the user cancels, a relevant purchase or rule changes after preview, or validation or persistence fails
- **THEN** the correction SHALL apply no changes to the saved rule or purchases. A stale preview SHALL require fresh review and confirmation. A failed save SHALL display the reason and retain the draft for retry.
