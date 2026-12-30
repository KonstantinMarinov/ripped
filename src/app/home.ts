import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  CompletedWorkoutRecord,
  ExerciseType,
  ExerciseTemplate,
  WorkoutBackup,
  WorkoutDatabaseService,
  WorkoutExercise,
  WorkoutRecord,
} from './workout-database.service';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
}

interface ChangeLogRelease {
  version: string;
  date: string;
  changes: string[];
}

type TrendRange = '1m' | '6m' | '1y' | 'custom';

interface TrendWeek {
  key: number;
  label: string;
  count: number;
}

interface TrendChartPoint extends TrendWeek {
  x: number;
  y: number;
}

@Component({
  selector: 'app-home',
  templateUrl: './home.html',
  styleUrls: ['./home.scss', './home-workout.scss', './home-history.scss', './home-dialog.scss'],
})
export class Home implements OnInit {
  private readonly router = inject(Router);
  private readonly workoutDatabase = inject(WorkoutDatabaseService);
  readonly exerciseTemplates = this.workoutDatabase.exerciseTemplates;
  readonly workouts = this.workoutDatabase.workouts;
  readonly completedWorkouts = this.workoutDatabase.completedWorkouts;
  readonly isChangeLogOpen = signal(false);
  readonly installPrompt = signal<BeforeInstallPromptEvent | null>(null);
  readonly workoutStartedAt = signal('');
  readonly selectedWorkoutId = signal('');
  readonly activeExercises = signal<WorkoutExercise[]>([]);
  readonly completedExerciseIds = signal<number[]>([]);
  readonly isCompletingWorkout = signal(false);
  readonly completionError = signal('');
  readonly setOptions = Array.from({ length: 10 }, (_, index) => index + 1);
  readonly repetitionOptions = Array.from({ length: 30 }, (_, index) => index + 1);
  readonly exerciseTypes: { value: ExerciseType; label: string }[] = [
    { value: 'weight', label: 'Weight' },
    { value: 'time', label: 'Time' },
    { value: 'bodyweight', label: 'Bodyweight' },
  ];
  readonly trendRanges: { value: TrendRange; label: string }[] = [
    { value: '1m', label: 'Last month' },
    { value: '6m', label: '6 months' },
    { value: '1y', label: '1 year' },
    { value: 'custom', label: 'Custom' },
  ];
  readonly selectedTrendRange = signal<TrendRange>('1m');
  readonly customTrendStart = signal(this.dateInputValue(this.monthsAgo(new Date(), 1)));
  readonly customTrendEnd = signal(this.today());
  readonly customTrendRangeError = computed(() => {
    if (this.selectedTrendRange() !== 'custom') return '';
    const start = this.parseDateInput(this.customTrendStart());
    const end = this.parseDateInput(this.customTrendEnd());
    if (!start || !end || start > end) return 'Choose a valid date range.';
    return '';
  });
  readonly selectedWorkout = computed(() => {
    const workoutId = this.selectedWorkoutId();
    if (workoutId === 'freeform') {
      return { name: 'Freeform', exercises: [] };
    }
    const workout = this.workouts().find((candidate) => String(candidate.id) === workoutId);
    return workout ? { ...workout, exercises: this.activeExercises() } : undefined;
  });
  readonly changeLog: ChangeLogRelease[] = [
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
  readonly trendWeeks = computed(() => this.buildTrendWeeks());
  readonly trendTotal = computed(() =>
    this.trendWeeks().reduce((total, trendWeek) => total + trendWeek.count, 0),
  );
  readonly trendDirection = computed(() => {
    const trendWeeks = this.trendWeeks();
    if (this.customTrendRangeError()) return 'Choose a valid range';
    if (!this.trendTotal()) return 'Waiting for more data';
    if (trendWeeks.length < 2) return 'One week recorded';

    const midpoint = Math.ceil(trendWeeks.length / 2);
    const firstHalf = trendWeeks.slice(0, midpoint);
    const secondHalf = trendWeeks.slice(midpoint);
    const firstAverage = firstHalf.reduce((total, week) => total + week.count, 0) / firstHalf.length;
    const secondAverage = secondHalf.reduce((total, week) => total + week.count, 0) / secondHalf.length;
    if (secondAverage > firstAverage) return 'Trending up';
    if (secondAverage < firstAverage) return 'Trending down';
    return 'Holding steady';
  });
  readonly trendChartPoints = computed<TrendChartPoint[]>(() => {
    const trendWeeks = this.trendWeeks();
    if (!trendWeeks.length) return [];

    const maximumCount = Math.max(...trendWeeks.map((trendWeek) => trendWeek.count), 1);
    return trendWeeks.map((trendWeek, index) => ({
      ...trendWeek,
      x: trendWeeks.length === 1
        ? 50
        : (index / (trendWeeks.length - 1)) * 100,
      y: 88 - (trendWeek.count / maximumCount) * 70,
    }));
  });
  readonly trendChartPolyline = computed(() =>
    this.trendChartPoints().map((point) => `${point.x},${point.y}`).join(' '),
  );

  openManageWorkouts() { this.router.navigate(['/manage-workouts']); }

  openManageExercises() { this.router.navigate(['/manage-exercises']); }

  exportData() {
    const backup: WorkoutBackup = {
      app: 'Ripped',
      exportedAt: new Date().toISOString(),
      exerciseTemplates: this.exerciseTemplates(),
      workouts: this.workouts(),
      completedWorkouts: this.completedWorkouts(),
    };
    const backupFile = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const downloadLink = document.createElement('a');
    const downloadUrl = URL.createObjectURL(backupFile);
    downloadLink.href = downloadUrl;
    downloadLink.download = `ripped-backup-${this.today()}.json`;
    downloadLink.click();
    URL.revokeObjectURL(downloadUrl);
  }

  async importData(importEvent: Event) {
    const fileInput = importEvent.target as HTMLInputElement;
    const backupFile = fileInput.files?.[0];
    if (!backupFile) return;

    try {
      const parsedBackup: unknown = JSON.parse(await backupFile.text());
      const importedBackup = this.readBackup(parsedBackup);
      await this.workoutDatabase.importBackup(
        importedBackup.workouts,
        importedBackup.completedWorkouts,
        importedBackup.exerciseTemplates,
      );
    } catch {
      window.alert('That file is not a valid Ripped backup.');
    } finally {
      fileInput.value = '';
    }
  }

  startNewWorkout() {
    this.selectedWorkoutId.set('');
    this.activeExercises.set([]);
    this.completedExerciseIds.set([]);
    this.workoutStartedAt.set(
      new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date()),
    );
  }

  selectWorkout(workoutId: string) {
    const workout = this.workouts().find((candidate) => String(candidate.id) === workoutId);
    this.activeExercises.set(workout ? workout.exercises.map((exercise) => ({ ...exercise })) : []);
    this.completedExerciseIds.set([]);
    this.selectedWorkoutId.set(workoutId);
  }

  updateExerciseSets(exerciseId: number, sets: string) {
    const setCount = Number(sets);
    this.activeExercises.update((exercises) =>
      exercises.map((exercise) => exercise.id === exerciseId
        ? {
          ...exercise,
          sets: setCount,
          repetitions: this.resizeRepetitions(exercise.repetitions, setCount),
          amounts: this.resizeAmounts(exercise.amounts, setCount),
        }
        : exercise,
      ),
    );
  }

  updateExerciseType(exerciseId: number, type: ExerciseType) {
    this.activeExercises.update((exercises) =>
      exercises.map((exercise) => exercise.id === exerciseId ? { ...exercise, type } : exercise),
    );
  }

  updateSetRepetitions(exerciseId: number, setIndex: number, repetitions: string) {
    const repetitionCount = Number(repetitions);
    this.activeExercises.update((exercises) =>
      exercises.map((exercise) => {
        if (exercise.id !== exerciseId) return exercise;
        const updatedRepetitions = [...exercise.repetitions];
        updatedRepetitions[setIndex] = repetitionCount;
        return { ...exercise, repetitions: updatedRepetitions };
      }),
    );
  }

  updateSetAmount(exerciseId: number, setIndex: number, amount: string) {
    const amountValue = Number(amount);
    this.activeExercises.update((exercises) =>
      exercises.map((exercise) => {
        if (exercise.id !== exerciseId) return exercise;
        const updatedAmounts = [...exercise.amounts];
        updatedAmounts[setIndex] = Number.isFinite(amountValue) && amountValue >= 0 ? amountValue : 0;
        return { ...exercise, amounts: updatedAmounts };
      }),
    );
  }

  selectTrendRange(trendRange: TrendRange) {
    this.selectedTrendRange.set(trendRange);
  }

  updateCustomTrendStart(start: string) {
    this.customTrendStart.set(start);
  }

  updateCustomTrendEnd(end: string) {
    this.customTrendEnd.set(end);
  }

  completeExercise(exerciseId: number) {
    this.completedExerciseIds.update((completedExerciseIds) =>
      completedExerciseIds.includes(exerciseId)
        ? completedExerciseIds
        : [...completedExerciseIds, exerciseId],
    );
  }

  isExerciseCompleted(exerciseId: number) {
    return this.completedExerciseIds().includes(exerciseId);
  }

  async completeWorkout() {
    const workout = this.selectedWorkout();
    if (!workout || this.isCompletingWorkout()) return;

    this.isCompletingWorkout.set(true);
    this.completionError.set('');
    try {
      await this.workoutDatabase.saveCompletedWorkout({
        workoutId: this.selectedWorkoutId(),
        name: workout.name,
        exercises: workout.exercises,
        completedExerciseIds: this.completedExerciseIds(),
      });
      this.selectedWorkoutId.set('');
      this.activeExercises.set([]);
      this.completedExerciseIds.set([]);
      this.workoutStartedAt.set('');
    } catch {
      this.completionError.set('The workout could not be added to your history. Please try again.');
    } finally {
      this.isCompletingWorkout.set(false);
    }
  }

  formatCompletedAt(completedAt: string) {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(completedAt));
  }

  private buildTrendWeeks(): TrendWeek[] {
    const completedWorkouts = this.completedWorkouts();
    if (!completedWorkouts.length) return [];

    const currentWeek = this.startOfWeek(new Date());
    const selectedTrendRange = this.selectedTrendRange();
    const rangeStart = new Date(currentWeek);
    let rangeEnd = new Date(currentWeek);
    if (selectedTrendRange === '1m') rangeStart.setMonth(rangeStart.getMonth() - 1);
    if (selectedTrendRange === '6m') rangeStart.setMonth(rangeStart.getMonth() - 6);
    if (selectedTrendRange === '1y') rangeStart.setFullYear(rangeStart.getFullYear() - 1);
    if (selectedTrendRange === 'custom') {
      const customStart = this.parseDateInput(this.customTrendStart());
      const customEnd = this.parseDateInput(this.customTrendEnd());
      if (!customStart || !customEnd || customStart > customEnd) return [];
      rangeStart.setTime(customStart.getTime());
      rangeEnd.setTime(customEnd.getTime());
      rangeEnd.setHours(23, 59, 59, 999);
    }

    const workoutCounts = new Map<number, number>();
    for (const completedWorkout of completedWorkouts) {
      const completedAt = new Date(completedWorkout.completedAt);
      if (Number.isNaN(completedAt.getTime())) continue;
      if (selectedTrendRange === 'custom') {
        const customStart = this.parseDateInput(this.customTrendStart());
        const customEnd = this.parseDateInput(this.customTrendEnd());
        if (!customStart || !customEnd || completedAt < customStart || completedAt > rangeEnd) continue;
      }
      const week = this.startOfWeek(completedAt);
      workoutCounts.set(week.getTime(), (workoutCounts.get(week.getTime()) ?? 0) + 1);
    }

    let firstWeek = this.startOfWeek(rangeStart);
    const lastWeek = this.startOfWeek(rangeEnd);

    const trendWeeks: TrendWeek[] = [];
    for (let week = new Date(firstWeek); week <= lastWeek; week.setDate(week.getDate() + 7)) {
      trendWeeks.push({
        key: week.getTime(),
        label: new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(week),
        count: workoutCounts.get(week.getTime()) ?? 0,
      });
    }
    return trendWeeks;
  }

  private startOfWeek(date: Date) {
    const week = new Date(date);
    week.setHours(0, 0, 0, 0);
    const day = week.getDay();
    week.setDate(week.getDate() + (day === 0 ? -6 : 1 - day));
    return week;
  }

  openChangeLog() { this.isChangeLogOpen.set(true); }

  closeChangeLog() { this.isChangeLogOpen.set(false); }

  ngOnInit() {
    void Promise.all([
      this.workoutDatabase.loadExerciseTemplates(),
      this.workoutDatabase.loadWorkouts(),
      this.workoutDatabase.loadCompletedWorkouts(),
    ]).catch(() => undefined);
    window.addEventListener('beforeinstallprompt', (installEvent) => {
      installEvent.preventDefault();
      this.installPrompt.set(installEvent as BeforeInstallPromptEvent);
    });
  }

  async install() {
    const installPrompt = this.installPrompt();
    if (!installPrompt) return;
    await installPrompt.prompt();
    this.installPrompt.set(null);
  }

  private resizeRepetitions(repetitions: number[], setCount: number): number[] {
    const lastRepetition = repetitions[repetitions.length - 1] ?? 10;
    return Array.from({ length: setCount }, (_, index) => repetitions[index] ?? lastRepetition);
  }

  private resizeAmounts(amounts: number[], setCount: number): number[] {
    return Array.from({ length: setCount }, (_, index) => amounts[index] ?? amounts[amounts.length - 1] ?? 0);
  }

  private readBackup(parsedBackup: unknown): WorkoutBackup {
    if (!parsedBackup || typeof parsedBackup !== 'object') {
      throw new Error('Invalid backup');
    }

    const backup = parsedBackup as Partial<WorkoutBackup>;
    if (!Array.isArray(backup.workouts)
      || !Array.isArray(backup.completedWorkouts)
      || !Array.isArray(backup.exerciseTemplates)
      || backup.app !== 'Ripped'
      || typeof backup.exportedAt !== 'string') {
      throw new Error('Invalid backup');
    }

    const workouts = backup.workouts
      .filter((workout): workout is WorkoutRecord => this.isWorkoutRecord(workout))
      .map((workout) => ({
        ...workout,
        exercises: this.normalizeBackupExercises(workout.exercises),
      }));
    const importedCompletedWorkouts = backup.completedWorkouts;
    const completedWorkouts = importedCompletedWorkouts
      .filter((workout): workout is CompletedWorkoutRecord => this.isCompletedWorkoutRecord(workout))
      .map((workout) => ({
        ...workout,
        exercises: this.normalizeBackupExercises(workout.exercises),
        completedExerciseIds: workout.completedExerciseIds.filter((id) => Number.isInteger(id)),
      }));
    const importedExerciseTemplates = backup.exerciseTemplates
      .filter((template): template is ExerciseTemplate => this.isExerciseTemplate(template));
    const exerciseTemplates = importedExerciseTemplates.map((template) => ({
      ...this.normalizeBackupExercises([template])[0],
      createdAt: template.createdAt,
    }));

    if (backup.workouts.length && !workouts.length) throw new Error('No valid workouts');
    if (importedCompletedWorkouts.length && !completedWorkouts.length) {
      throw new Error('No valid completed workouts');
    }
    if (backup.exerciseTemplates.length && !exerciseTemplates.length) {
      throw new Error('No valid exercise templates');
    }

    return {
      app: backup.app,
      exportedAt: backup.exportedAt,
      exerciseTemplates,
      workouts,
      completedWorkouts,
    };
  }

  private isWorkoutRecord(workout: unknown): workout is WorkoutRecord {
    if (!workout || typeof workout !== 'object') return false;
    const candidate = workout as Partial<WorkoutRecord>;
    return Number.isInteger(candidate.id)
      && typeof candidate.name === 'string'
      && Array.isArray(candidate.exercises)
      && typeof candidate.createdAt === 'string';
  }

  private isCompletedWorkoutRecord(workout: unknown): workout is CompletedWorkoutRecord {
    if (!workout || typeof workout !== 'object') return false;
    const candidate = workout as Partial<CompletedWorkoutRecord>;
    return Number.isInteger(candidate.id)
      && typeof candidate.workoutId === 'string'
      && typeof candidate.name === 'string'
      && Array.isArray(candidate.exercises)
      && Array.isArray(candidate.completedExerciseIds)
      && typeof candidate.completedAt === 'string';
  }

  private isExerciseTemplate(template: unknown): template is ExerciseTemplate {
    if (!template || typeof template !== 'object') return false;
    const candidate = template as Partial<ExerciseTemplate>;
    return Number.isInteger(candidate.id)
      && typeof candidate.name === 'string'
      && typeof candidate.createdAt === 'string';
  }

  private normalizeBackupExercises(exercises: WorkoutExercise[]): WorkoutExercise[] {
    return exercises
      .filter((exercise) => exercise && Number.isInteger(exercise.id) && typeof exercise.name === 'string')
      .map((exercise) => {
        const type: ExerciseType = exercise.type === 'time'
          ? 'time'
          : exercise.type === 'bodyweight'
            ? 'bodyweight'
            : 'weight';
        return {
          ...exercise,
          type,
          sets: Number.isInteger(exercise.sets) && exercise.sets > 0 ? exercise.sets : 3,
          repetitions: Array.isArray(exercise.repetitions) && exercise.repetitions.length
            ? exercise.repetitions.map((repetitions) => Number.isInteger(repetitions) && repetitions > 0 ? repetitions : 10)
            : [10, 10, 10],
        };
      })
      .map((exercise) => ({
        ...exercise,
        repetitions: Array.from(
          { length: exercise.sets },
          (_, index) => exercise.repetitions[index] ?? exercise.repetitions[exercise.repetitions.length - 1] ?? 10,
        ),
        amounts: Array.from(
          { length: exercise.sets },
          (_, index) => exercise.type !== 'bodyweight'
            && Number.isFinite(exercise.amounts?.[index])
            && (exercise.amounts?.[index] ?? 0) >= 0
            ? exercise.amounts[index]
            : 0,
        ),
      }));
  }

  today() {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private monthsAgo(date: Date, months: number) {
    const result = new Date(date);
    result.setMonth(result.getMonth() - months);
    return result;
  }

  private dateInputValue(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private parseDateInput(value: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    if (
      date.getFullYear() !== year
      || date.getMonth() !== month - 1
      || date.getDate() !== day
    ) return null;
    date.setHours(0, 0, 0, 0);
    return date;
  }
}
