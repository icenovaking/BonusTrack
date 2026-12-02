## ADDED Requirements

### Requirement: Manual reset of the current activity allowance

The system SHALL provide a manual reset in the activity panel's management controls on the card detail page when the activity has a current allowance period containing at least one purchase attributed to that activity. The system SHALL determine that period from the current local date and the activity's quota rule. The reset SHALL require confirmation identifying the activity, the start and end dates of the current allowance period, and the number of purchases to be deleted. On a successful save, the system SHALL delete only purchases attributed to that activity in the confirmed current allowance period and recalculate the remaining allowance on the home and card detail pages.

#### Scenario: Open confirmation for a nonempty current activity period

- **WHEN** the user opens management for an activity with purchases attributed to its current allowance period and chooses to reset it
- **THEN** the confirmation SHALL show the activity name, the current allowance period start and end dates, and the number of purchases in that period
- **AND** a historical period selection SHALL still target the activity's current allowance period

#### Scenario: Hide reset when no current purchases qualify

- **WHEN** the activity has no purchases attributed to its current allowance period or its fixed date range is before or after the current local date
- **THEN** its management controls SHALL omit the reset action

#### Scenario: Reset one activity's current allowance

- **WHEN** the user confirms a reset and storage succeeds
- **THEN** the system SHALL remove the confirmed purchases from storage and from the card's purchase records, and the other activities, other periods, and unassigned purchases SHALL retain their records
- **AND** the card detail SHALL show the activity's current allowance at its full spending limit, the home page SHALL display the same amount wherever that activity appears, and the result SHALL persist after a reload

##### Example: Restore a TWD 10,000 limit

- **GIVEN** a visible activity with a TWD 10,000 spending limit, two current purchases totaling TWD 3,000, and one previous-period purchase
- **WHEN** the user confirms the current reset and storage succeeds
- **THEN** the two confirmed purchases SHALL disappear, the previous-period purchase SHALL remain, and both current allowance displays SHALL show TWD 10,000

#### Scenario: Use the period rule that determined the deduction

- **WHEN** a purchase date and its manually assigned billing period differ, or an activity uses an independent quota rule spanning different days from the card billing period
- **THEN** reset eligibility SHALL follow the assigned billing period for an inherited quota and the purchase date for an independent quota

##### Example: Compare a weekly quota with an inherited quota

- **GIVEN** the local date is 2026-11-17, the card closes on the fifteenth, and a purchase dated 2026-11-16 is manually assigned to the billing period ending 2026-11-15
- **WHEN** otherwise identical purchases are evaluated for the card-inherited quota and a weekly quota
- **THEN** the inherited reset SHALL retain the purchase in the earlier billing period, and the weekly reset SHALL include the purchase in the current Monday-to-Sunday period

#### Scenario: Cancel a pending reset

- **WHEN** the user dismisses or cancels the confirmation
- **THEN** all purchases and allowance amounts SHALL remain as they were before the action

#### Scenario: Reject a changed reset target

- **WHEN** the current allowance period or the identities of the qualifying purchases change before the confirmed reset is saved
- **THEN** the system SHALL reject the reset, preserve the stored purchases, and tell the user to reload and review the target before trying again

#### Scenario: Recover from a failed reset write

- **WHEN** storage fails while saving a confirmed reset
- **THEN** the system SHALL preserve all purchases and displayed amounts, show a storage error, and permit retry
