interface ChangeLogRelease {
  version: string;
  date: string;
  changes: string[];
}

export const CHANGE_LOG: ChangeLogRelease[] = [
  {
    version: '1.3.3',
    date: 'January 2, 2027',
    changes: [
      'Added configurable repetition, kg, km/h, and minute tracking with per-set inputs.',
      'Improved set layouts with full-width labels and dividers.',
    ],
  },
  {
    version: '1.3.2',
    date: 'January 1, 2027',
    changes: [
      'Added searchable workout and exercise pickers and expandable exercise categories by type.',
      'Replaced management-screen Back labels with accessible arrow icons and improved category headers.',
      'Prevented creating or renaming workouts with duplicate names.',
    ],
  },
  {
    version: '1.3.1',
    date: 'December 30, 2026',
    changes: ['Replaced the malformed Change Log back button glyph with a Font Awesome arrow icon.'],
  },
  {
    version: '1.3.0',
    date: 'December 30, 2026',
    changes: [
      'Added reusable Weight, Time, and Bodyweight exercise templates with editable defaults and backup support.',
      'Added template creation, editing, and deletion in Manage Exercises.',
      'Moved workout creation into Manage Workouts, where saved templates can be added and updated.',
      'Improved mobile workout forms and standardized management actions with Font Awesome icons.',
    ],
  },
  {
    version: '1.2.11',
    date: 'December 28, 2026',
    changes: ['Reduced the spacing between trend chart range options.'],
  },
  {
    version: '1.2.10',
    date: 'December 28, 2026',
    changes: ['Matched Import data typography exactly to the Export data and Change Log buttons.'],
  },
  {
    version: '1.2.9',
    date: 'December 28, 2026',
    changes: ['Standardized backup action font size and button height so Import data matches the other actions.'],
  },
  {
    version: '1.2.8',
    date: 'December 28, 2026',
    changes: ['Increased mobile control typography and prevented trend labels from being squeezed.'],
  },
  {
    version: '1.2.7',
    date: 'December 28, 2026',
    changes: ['Increased utility and trend control font sizes for clearer, more consistent reading on phone screens.'],
  },
  {
    version: '1.2.6',
    date: 'December 28, 2026',
    changes: ['Kept trend range and backup action options on a single row on narrow phone screens.'],
  },
  {
    version: '1.2.5',
    date: 'December 28, 2026',
    changes: ['Replaced the All-time trend option with a Custom date-range option.'],
  },
  {
    version: '1.2.4',
    date: 'December 28, 2026',
    changes: ['Matched the Install app button width to the other primary workout buttons.'],
  },
  {
    version: '1.2.3',
    date: 'December 28, 2026',
    changes: ['Placed the Install app button directly above Start Workout.'],
  },
  {
    version: '1.2.2',
    date: 'December 28, 2026',
    changes: ['Made exercise names required when creating a workout.'],
  },
  {
    version: '1.2.1',
    date: 'December 28, 2026',
    changes: ['Left new exercise names blank and reduced the exercise-name field font size in Create Workout.'],
  },
  {
    version: '1.2.0',
    date: 'December 28, 2026',
    changes: [
      'Added Weight and Time exercise types.',
      'Added per-set kilograms or minutes alongside repetitions.',
      'Spread set configuration into one row per set in Create Workout, Manage Workouts, and Start Workout.',
    ],
  },
  {
    version: '1.1.9',
    date: 'December 28, 2026',
    changes: ['Corrected the weekly trend marker shape in the responsive chart.'],
  },
  {
    version: '1.1.8',
    date: 'December 28, 2026',
    changes: ['Improved the all-time trend display when records exist in only one week.'],
  },
  {
    version: '1.1.7',
    date: 'December 28, 2026',
    changes: ['Set the workout trend default range to the last month.'],
  },
  {
    version: '1.1.6',
    date: 'December 28, 2026',
    changes: ['Updated the workout trend to show all records by week with one visible point per week.'],
  },
  {
    version: '1.1.5',
    date: 'December 28, 2026',
    changes: ['Moved the Install app button to the top of the home screen.'],
  },
  {
    version: '1.1.4',
    date: 'December 28, 2026',
    changes: ['Replaced the unclear header image with a recognizable dumbbell icon beside the Ripped headline.'],
  },
  {
    version: '1.1.3',
    date: 'December 28, 2026',
    changes: ['Simplified the home header to the Ripped headline and added the fitness app icon.'],
  },
  {
    version: '1.1.2',
    date: 'December 28, 2026',
    changes: ['Matched the backup section width and square corners to the other home sections.'],
  },
  {
    version: '1.1.1',
    date: 'December 28, 2026',
    changes: ['Refined the backup controls layout to keep the description and actions clear on small screens.'],
  },
  {
    version: '1.1.0',
    date: 'December 28, 2026',
    changes: ['Added JSON export and import for backing up workout templates and workout history.'],
  },
  {
    version: '1.0.16',
    date: 'December 28, 2026',
    changes: ['Fixed workout selectors displaying the first option instead of saved targets.'],
  },
  {
    version: '1.0.15',
    date: 'December 28, 2026',
    changes: ['Fixed Start Workout so saved set and repetition targets are preserved.'],
  },
  {
    version: '1.0.14',
    date: 'December 28, 2026',
    changes: ['Renamed the IndexedDB database from ontrack to ripped.'],
  },
  {
    version: '1.0.13',
    date: 'December 28, 2026',
    changes: ['Start Workout now initializes each exercise from the saved sets and per-set repetitions.'],
  },
  {
    version: '1.0.12',
    date: 'December 28, 2026',
    changes: [
      'Added individual repetition selectors for every set in Create Workout, Manage Workouts, and Start Workout.',
      'Migrated existing single-repetition exercise records to per-set repetition arrays.',
    ],
  },
  {
    version: '1.0.11',
    date: 'December 28, 2026',
    changes: [
      'Added editable set and repetition targets to exercises in the Start Workout flow.',
      'Saved adjusted targets to completed workout history.',
    ],
  },
  {
    version: '1.0.10',
    date: 'December 28, 2026',
    changes: [
      'Added per-exercise set and repetition targets to workout records and workout management forms.',
      'Displayed set and repetition targets in active workouts and workout history.',
    ],
  },
  {
    version: '1.0.9',
    date: 'December 28, 2026',
    changes: ['Simplified the workout trend chart to a responsive line chart without weekly scrolling.'],
  },
  {
    version: '1.0.8',
    date: 'December 28, 2026',
    changes: ['Added a weekly workout trend chart with selectable time ranges.'],
  },
  {
    version: '1.0.7',
    date: 'December 28, 2026',
    changes: ['Added completed exercise status to expandable workout history entries.'],
  },
  {
    version: '1.0.6',
    date: 'December 28, 2026',
    changes: ['Added per-exercise completion controls and expandable workout history entries.'],
  },
  {
    version: '1.0.5',
    date: 'December 28, 2026',
    changes: ['Placed workout history below the active workout form.'],
  },
  {
    version: '1.0.4',
    date: 'December 28, 2026',
    changes: ['Added a workout history that records completed workouts on the home page.'],
  },
  {
    version: '1.0.3',
    date: 'December 28, 2026',
    changes: ['Moved workout selection into the active workout exercise form.'],
  },
  {
    version: '1.0.2',
    date: 'December 28, 2026',
    changes: ['Added a Start to Select workout flow with exercise details and workout completion.'],
  },
  {
    version: '1.0.1',
    date: 'December 28, 2026',
    changes: [
      'Added the Start new workout button and active workout status.',
      'Added the built-in Freeform workout option; other workout options can be supplied by the local database.',
      'Added a Create Workout page with editable, reorderable exercises saved to the local database.',
      'Added a Manage Workouts page for editing and deleting created workouts.',
      'Optimized the home controls for a phone-friendly vertical layout.',
    ],
  },
  {
    version: '1.0.0',
    date: 'December 28, 2026',
    changes: ['Initial Ripped fitness app release.'],
  },
];
