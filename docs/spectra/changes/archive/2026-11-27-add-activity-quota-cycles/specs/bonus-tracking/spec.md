## MODIFIED Requirements

### Requirement: Cards and independent bonus activities

The system SHALL support multiple named cards, each with multiple named bonus activities. Each card SHALL use a calendar-month cycle or a closing day from 1 through 31. Each activity SHALL support the card cycle, a weekly cycle, a calendar-month cycle, or a single inclusive date range. New activities and legacy activities without a saved rule SHALL default to the card cycle. A date range SHALL use valid date-only values with start on or before end. Each activity SHALL have a nonnegative TWD reward cap and a bonus percentage greater than zero and at most 100, each with at most two decimal places. Names SHALL be nonempty after trimming. The system SHALL reject invalid numbers and unsafe integer arithmetic. Card numbers and security codes SHALL NOT be requested.

#### Scenario: Create a card with separate allowances

- **WHEN** a user creates a card with two activities using caps of TWD 500 and TWD 300 and bonus percentages of 6 and 3 respectively
- **THEN** both activities SHALL have independent spending limits of TWD 8333 and TWD 10000

#### Scenario: Reject invalid configuration

- **WHEN** a cap is negative, a percentage is zero or above 100, an amount exceeds two decimal places, a name is blank, or arithmetic exceeds safe integer bounds
- **THEN** the system SHALL identify the invalid field and SHALL NOT save the configuration

#### Scenario: Reject an invalid activity quota rule

- **WHEN** a user submits an unknown mode, omits a required range date, enters an invalid date, or sets the start after the end
- **THEN** the system SHALL explain the invalid setting and preserve the saved configuration

### Requirement: Remaining spending allowance

The system SHALL compute the spending limit as the reward cap divided by the bonus percentage expressed as a fraction, rounded down to a whole TWD. The remaining amount SHALL be the spending limit minus all purchases assigned to the activity in the applicable activity quota period, clamped to zero. Amounts SHALL use exact integer minor-unit arithmetic. The interface SHALL display spending limits and remaining spending for active and explicitly viewed historical quota periods, and SHALL NOT calculate or display earned, used, or remaining reward money. A zero remaining amount in the current active period SHALL display a textual next-purchase card-switch reminder.

#### Scenario: Deduct recorded spending

- **WHEN** purchases of TWD 100 and TWD 1000 are recorded against the same period of an activity with a TWD 500 reward cap and a 6 percent bonus
- **THEN** its limit SHALL be TWD 8333, its remaining amount after the first purchase SHALL be TWD 8233, and its final remaining amount SHALL be TWD 7233

#### Scenario: Preserve overspending and fractional purchases

- **WHEN** purchases total TWD 8333.50 against a limit of TWD 8333
- **THEN** the full purchase amounts SHALL be retained, the current active period's remaining amount SHALL be zero, and a next-purchase card-switch reminder SHALL be shown

#### Scenario: Isolate other activities and unassigned purchases

- **WHEN** a purchase is assigned to one activity or explicitly assigned to no activity
- **THEN** only the selected activity allowance SHALL decrease, or no activity allowance SHALL change respectively

#### Scenario: Keep one allowance over a multi-month date range

- **WHEN** an activity with a TWD 6000 limit runs from 2026-10-01 through 2026-12-31 and has TWD 4000 of October purchases with no November purchases
- **THEN** on 2026-11-01 its remaining amount SHALL be TWD 2000

### Requirement: Period boundaries and retained history

The system SHALL use date-only purchase values without UTC conversion. Calendar months SHALL include their first and last dates. A billing period SHALL include its closing date and start the day after the preceding closing date. A closing day absent from a month SHALL be clamped to that month's last day. A weekly quota period SHALL run Monday through Sunday. A monthly quota period SHALL follow the calendar month. A single date range SHALL include both endpoints, including when both dates are the same, and SHALL end without renewal. The home page SHALL use the device's current local date to display current activity periods and status. Previous records SHALL remain accessible when the current period changes.

#### Scenario: Closing-day inclusion

- **WHEN** a card closes on day 15 and purchases occur on 2026-11-15 and 2026-11-16
- **THEN** their default periods SHALL be 2026-10-16 through 2026-11-15 and 2026-11-16 through 2026-12-15 respectively

#### Scenario: Short months and leap years

- **WHEN** a card closes on day 31
- **THEN** its February closing dates SHALL be 2027-02-28 and 2028-02-29, with each following period starting on March 1

#### Scenario: Advance into an unused period

- **WHEN** the current local date enters a new period with no assigned purchases
- **THEN** the home page SHALL display full allowances for that period and historical purchases SHALL remain available

#### Scenario: Reset independent recurring allowances

- **WHEN** the device's local date moves from Sunday 2026-11-29 to Monday 2026-11-30 and then to Tuesday 2026-12-01, with no purchases in the new periods
- **THEN** the weekly activity SHALL show its full allowance on 2026-11-30 and the monthly activity SHALL show its full allowance on 2026-12-01, with prior-period records retained

### Requirement: Completed purchase maintenance and reassignment

The system SHALL allow adding, editing, and deleting completed purchases containing a card, a purchase date, a positive TWD amount with at most two decimal places, an optional note, and at most one activity belonging to that card. New or edited purchase dates SHALL NOT be later than the current local date. With one eligible activity the form SHALL preselect it. With multiple eligible activities, the user SHALL choose one or explicitly choose no activity. A purchase SHALL default to its date-derived card billing period. The user SHALL be able to override it to the preceding or following billing period or restore automatic assignment. Inherited activity quotas SHALL follow the assigned billing period. Independent activity quotas SHALL use the actual purchase date. A nonarchived date-range activity SHALL be eligible for dates inside its range even when the offer has since ended. Existing archive rules SHALL still apply. Deletion SHALL require confirmation. No pre-purchase simulation SHALL be provided.

#### Scenario: Save and return to the actual period

- **WHEN** a user selects a card on the home page and successfully saves a TWD 100 purchase
- **THEN** the card detail SHALL show the saved purchase in its actual assigned billing period, the home page SHALL retain its current-period view, and both SHALL reflect recalculated remaining amounts

#### Scenario: Edit, delete, and move purchases

- **WHEN** a purchase is changed from TWD 100 to TWD 200, deleted after confirmation, or moved from its default period to the next period
- **THEN** the affected activity and all affected periods SHALL be recomputed from retained records without duplicate deductions

#### Scenario: Cancel deletion

- **WHEN** the user cancels purchase deletion
- **THEN** the purchase and all remaining amounts SHALL remain unchanged

#### Scenario: Reject invalid or mismatched purchase input

- **WHEN** an amount is zero, negative, nonnumeric, unsafe, or excessively precise, a date is invalid or future, an activity belongs to another card, or an override is outside the adjacent allowed periods
- **THEN** the system SHALL reject the change, explain the error, and preserve the form and stored records

#### Scenario: Backdate a purchase into a completed offer

- **WHEN** on 2027-01-01 a user records a 2026-12-31 purchase for a nonarchived offer that ran from 2026-10-01 through 2026-12-31
- **THEN** the activity SHALL be selectable and its historical allowance SHALL include that purchase

#### Scenario: Move a purchase between billing periods

- **WHEN** a user manually moves a purchase to an adjacent card billing period
- **THEN** the purchase SHALL move in card history, an inherited activity SHALL deduct it in the new billing period, and an independent activity SHALL continue to deduct it in the period containing its actual purchase date

#### Scenario: Reject out-of-range attribution

- **WHEN** the purchase date falls outside the selected activity's date range
- **THEN** the form SHALL prevent selecting that activity or clear it and prompt for a new selection after a date edit, and storage SHALL reject any out-of-range assignment while accepting a valid unassigned purchase

### Requirement: Preserve configuration history

The system SHALL allow renaming cards and activities. Cycle settings SHALL be locked for cards with purchase history. Quota rules, date-range endpoints, caps, and percentages SHALL be locked for activities referenced by purchases. Referenced cards and activities SHALL support archiving instead of direct deletion. Archived items SHALL remain accessible in history and SHALL reject new purchases and incoming reassignment. Existing purchases SHALL remain editable or deletable. Unreferenced items SHALL be editable and deletable, with card deletion also removing its unreferenced activities after confirmation.

#### Scenario: Change an offer after purchases exist

- **WHEN** a user attempts to change the cap, quota rule, or date-range endpoints of an activity referenced by a purchase
- **THEN** the system SHALL preserve its quota and offer settings and explain how to archive the old activity and create a new activity

#### Scenario: Archive while preserving history

- **WHEN** a referenced activity or card is archived
- **THEN** its history SHALL remain accessible, it SHALL leave the active selection, and creating or moving purchases into it SHALL be rejected

### Requirement: Responsive mobile-first operation

The system SHALL provide a Traditional Chinese minimal interface with the remaining spending amount as the primary information. The home page SHALL list all active cards and the limit, remaining amount, and period of each current activity. Upcoming and ended date-range activities SHALL show status and range. Archived cards SHALL be accessible separately. Selecting a card SHALL open its allowances and purchase history with an add-purchase action. Card detail SHALL identify the selected card billing period and show the date boundaries of each displayed allowance. The billing-period selector SHALL drive card purchase history and inherited activity allowances. Independent activities SHALL default to their current status and SHALL allow inspection of past weekly and monthly periods with purchases and completed date ranges. Narrow screens SHALL use a single-column card list and wider screens SHALL adapt to multiple columns. Touch, keyboard, screen-reader feedback, and text labels for errors and exhaustion SHALL be supported.

#### Scenario: Complete the mobile workflow

- **WHEN** a user opens a card, adds a completed purchase, and returns home
- **THEN** the allowance and history SHALL reflect the persisted change without a manual reload, and success SHALL be announced accessibly

#### Scenario: Empty state and long content

- **WHEN** there are no cards, a card has no activities, or names are long
- **THEN** the interface SHALL present relevant creation actions or readable wrapping content without hiding essential actions

#### Scenario: Operate across viewport sizes

- **WHEN** the interface is exercised at viewport widths of 320, 390, 768, and 1280 CSS pixels and at 200 percent text scaling
- **THEN** essential content and controls SHALL remain available without whole-page horizontal scrolling, and primary actions SHALL remain reachable above safe areas and the mobile keyboard

#### Scenario: Show an inactive date-range activity

- **WHEN** the device's current local date is before an activity's start or after its end
- **THEN** the home page and the current allowance view SHALL label the activity as upcoming or ended, show the configured dates, and omit the current spendable balance

#### Scenario: Inspect an independent activity's history

- **WHEN** a user opens a completed date range or a weekly or monthly period containing past purchases from card detail
- **THEN** the view SHALL show that period's dates and historical remaining amount independently of the selected card billing period
