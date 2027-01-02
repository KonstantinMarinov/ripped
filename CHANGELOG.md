# Changelog

All notable changes to Ripped are documented in this file.

## [1.3.3] - 2027-01-02

### Added

- Added configurable repetition, kg, km/h, and minute tracking with per-set inputs.

### Changed

- Improved set layouts with full-width labels and dividers.

## [1.3.2] - 2027-01-01

### Added

- Added searchable workout and exercise pickers and expandable exercise categories by type.

### Changed

- Replaced management-screen Back labels with accessible arrow icons and improved category headers.

### Fixed

- Prevented creating or renaming workouts with duplicate names.

## [1.3.1] - 2026-12-30

### Fixed

- Replaced the malformed Change Log back button glyph with a Font Awesome arrow icon.

## [1.3.0] - 2026-12-30

### Added

- Added reusable exercise templates with Weight, Time, and Bodyweight types, editable defaults, and backup support.
- Added Manage Exercises controls to create, edit, and delete templates.
- Added template selection and template updates while creating workouts in Manage Workouts.

### Changed

- Moved workout creation from the home page into Manage Workouts and removed the standalone Create Workout route.
- Improved mobile workout forms and standardized workout/exercise management actions with Font Awesome icons.

## [1.2.11] - 2026-12-28

### Changed

- Reduced the spacing between trend chart range options.

## [1.2.10] - 2026-12-28

### Fixed

- Matched Import data typography exactly to the Export data and Change Log buttons.

## [1.2.9] - 2026-12-28

### Changed

- Standardized backup action font size and button height so Import data matches the other actions.

## [1.2.8] - 2026-12-28

### Changed

- Increased mobile control typography and prevented trend labels from being squeezed.

## [1.2.7] - 2026-12-28

### Changed

- Increased utility and trend control font sizes for clearer, more consistent reading on phone screens.

## [1.2.6] - 2026-12-28

### Changed

- Kept trend range and backup action options on a single row on narrow phone screens.

## [1.2.5] - 2026-12-28

### Changed

- Replaced the All-time trend option with a Custom date-range option.

## [1.2.4] - 2026-12-28

### Changed

- Matched the Install app button width to the other primary workout buttons.

## [1.2.3] - 2026-12-28

### Changed

- Placed the Install app button directly above Start Workout.

## [1.2.2] - 2026-12-28

### Changed

- Made exercise names required when creating a workout.

## [1.2.1] - 2026-12-28

### Changed

- Left new exercise names blank and reduced the exercise-name field font size in Create Workout.

## [1.2.0] - 2026-12-28

### Added

- Added Weight and Time exercise types.
- Added per-set kilograms or minutes alongside repetitions.
- Spread set configuration into one row per set in Create Workout, Manage Workouts, and Start Workout.

## [1.1.9] - 2026-12-28

### Fixed

- Corrected the weekly trend marker shape in the responsive chart.

## [1.1.8] - 2026-12-28

### Changed

- Improved the all-time trend display when records exist in only one week.

## [1.1.7] - 2026-12-28

### Changed

- Set the workout trend default range to the last month.

## [1.1.6] - 2026-12-28

### Changed

- Updated the workout trend to show all records by week with one visible point per week.

## [1.1.5] - 2026-12-28

### Changed

- Moved the Install app button to the top of the home screen.

## [1.1.4] - 2026-12-28

### Changed

- Replaced the unclear header image with a recognizable dumbbell icon beside the Ripped headline.

## [1.1.3] - 2026-12-28

### Changed

- Simplified the home header to the Ripped headline and added the fitness app icon.

## [1.1.2] - 2026-12-28

### Changed

- Matched the backup section width and square corners to the other home sections.

## [1.1.1] - 2026-12-28

### Changed

- Refined the backup controls layout to keep the description and actions clear on small screens.

## [1.1.0] - 2026-12-28

### Added

- Added JSON export and import for backing up workout templates and workout history.

## [1.0.16] - 2026-12-28

### Fixed

- Fixed workout selectors displaying the first option instead of saved targets.

## [1.0.15] - 2026-12-28

### Fixed

- Preserved saved set and per-set repetition targets when starting a workout.

## [1.0.14] - 2026-12-28

### Changed

- Renamed the IndexedDB database from `ontrack` to `ripped`.

## [1.0.13] - 2026-12-28

### Fixed

- Start Workout now initializes each exercise from the sets and per-set repetitions saved in the selected workout.

## [1.0.12] - 2026-12-28

### Added

- Added individual repetition selectors for every set in Create Workout, Manage Workouts, and Start Workout.
- Migrated existing single-repetition exercise records to per-set repetition arrays.

## [1.0.11] - 2026-12-28

### Added

- Added editable set and repetition targets to exercises in the Start Workout flow.
- Saved adjusted targets to completed workout history.

## [1.0.10] - 2026-12-28

### Added

- Added per-exercise set and repetition targets to workout records, with selectors in workout creation and management.
- Added set and repetition targets to active workout and workout history displays.

## [1.0.9] - 2026-12-28

### Changed

- Simplified the workout trend chart to a responsive line chart without weekly scrolling.

## [1.0.8] - 2026-12-28

### Added

- Added a weekly workout trend chart with selectable time ranges.

## [1.0.7] - 2026-12-28

### Changed

- Added completed exercise status to expandable workout history entries.

## [1.0.6] - 2026-12-28

### Added

- Added per-exercise completion controls and expandable workout history entries.

## [1.0.5] - 2026-12-28

### Changed

- Placed workout history below the active workout form.

## [1.0.4] - 2026-12-28

### Added

- Added a workout history that records completed workouts on the home page.

## [1.0.3] - 2026-12-28

### Changed

- Moved workout selection into the active workout exercise form.

## [1.0.2] - 2026-12-28

### Changed

- Added a Start to Select workout flow with exercise details and workout completion.

## [1.0.1] - 2026-12-28

### Changed

- Added the Start new workout button and active workout status.
- Added the built-in Freeform workout option; other workout options can be supplied by the local database.
- Added a Create Workout page with editable, reorderable exercises saved to the local database.
- Added a Manage Workouts page for editing and deleting created workouts.
- Optimized the home controls for a phone-friendly vertical layout.

## [1.0.0] - 2026-12-28

### Added

- Initial Ripped fitness app release.
