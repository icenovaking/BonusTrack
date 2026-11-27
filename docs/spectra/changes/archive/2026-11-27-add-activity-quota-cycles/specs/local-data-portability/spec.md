## ADDED Requirements

### Requirement: Durable and backward-compatible activity quota rules

The system SHALL persist activity quota rules in IndexedDB and include them in schemaVersion 1 JSON exports and confirmed full-replacement imports, including for archived activities. Local records and valid schemaVersion 1 backups missing the quota rule SHALL default to the card cycle while preserving all existing records and billing overrides. A present rule SHALL have a recognized mode and valid fields for that mode. Restoration SHALL reject a malformed rule, a purchase assigned outside a configured date range, or an unsafe cumulative amount for an activity quota period. Remaining allowances SHALL be derived after restoration from the restored rules and purchases.

#### Scenario: Restore a backup containing independent activity rules

- **WHEN** the user exports a dataset containing weekly, monthly, and date-range activities, including an archived activity, then confirms restoration of that backup
- **THEN** all activity rules, range dates, and purchase assignments SHALL survive and remaining amounts for the same reference date SHALL be recalculated to their pre-export values

#### Scenario: Load records without a quota rule

- **WHEN** the application loads older IndexedDB records or restores a valid schemaVersion 1 backup with activities that omit the quota rule
- **THEN** the activities SHALL use their card cycles, and their purchase assignments, manual overrides, and derived amounts SHALL be preserved for the same reference date

#### Scenario: Reject incompatible quota data before replacement

- **WHEN** the selected backup contains a malformed quota rule, an assigned purchase outside its date range, or an unsafe cumulative activity-period amount
- **THEN** the system SHALL report a validation error and retain all previously committed records
