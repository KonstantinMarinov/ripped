import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CHANGE_LOG } from './change-log.const';
import {
  CompletedWorkoutRecord,
  CompletedWorkoutSet,
  EXERCISE_MEASUREMENTS,
  ExerciseMeasurement,
  ExerciseType,
  ExerciseTemplate,
  exerciseMeasurementValues,
  exerciseTracksMeasurement,
  formatExercisePrescription,
  resizeExerciseMeasurements,
  updateExerciseMeasurement,
  updateExerciseMeasurementTracking,
  WorkoutBackup,
  WorkoutDatabaseService,
  WorkoutExercise,
  WorkoutRecord,
} from './workout-database.service';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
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
  readonly workoutSearch = signal('');
  readonly filteredWorkouts = computed(() => {
    const query = this.workoutSearch().trim().toLowerCase();
    return this.workouts().filter((workout) =>
      workout.name.toLowerCase().includes(query),
    );
  });
  readonly completedWorkouts = this.workoutDatabase.completedWorkouts;
  readonly isChangeLogOpen = signal(false);
  readonly installPrompt = signal<BeforeInstallPromptEvent | null>(null);
  readonly isWorkoutSelectionOpen = signal(false);
  readonly workoutStartedAt = signal('');
  readonly selectedWorkoutId = signal('');
  readonly activeExercises = signal<WorkoutExercise[]>([]);
  readonly completedExerciseIds = signal<number[]>([]);
  readonly completedSets = signal<CompletedWorkoutSet[]>([]);
  readonly isCompletingWorkout = signal(false);
  readonly completionError = signal('');
  readonly setOptions = Array.from({ length: 10 }, (_, index) => index + 1);
  readonly repetitionOptions = Array.from({ length: 30 }, (_, index) => index + 1);
  readonly exerciseMeasurements = EXERCISE_MEASUREMENTS;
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
    const workout = this.workouts().find((candidate) => String(candidate.id) === workoutId);
    return workout ? { ...workout, exercises: this.activeExercises() } : undefined;
  });
  hasExercisesOfType(exercises: WorkoutExercise[], type: ExerciseType) {
    return exercises.some((exercise) => exercise.type === type);
  }
  exercisesOfType(exercises: WorkoutExercise[], type: ExerciseType) {
    return exercises.filter((exercise) => exercise.type === type);
  }
  isMeasurementTracked(exercise: WorkoutExercise, measurement: ExerciseMeasurement) {
    return exerciseTracksMeasurement(exercise, measurement);
  }
  measurementValue(exercise: WorkoutExercise, measurement: ExerciseMeasurement, setIndex: number) {
    return exerciseMeasurementValues(exercise, measurement)[setIndex] ?? 0;
  }
  formatExercise(exercise: WorkoutExercise) {
    return formatExercisePrescription(exercise);
  }
  readonly changeLog = CHANGE_LOG;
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
    this.isWorkoutSelectionOpen.set(true);
    this.selectedWorkoutId.set('');
    this.workoutSearch.set('');
    this.activeExercises.set([]);
    this.completedExerciseIds.set([]);
    this.completedSets.set([]);
    this.workoutStartedAt.set('');
  }

  selectWorkout(workoutId: number) {
    const workout = this.workouts().find((candidate) => candidate.id === workoutId);
    this.activeExercises.set(workout ? workout.exercises.map((exercise) => ({ ...exercise })) : []);
    this.completedExerciseIds.set([]);
    this.completedSets.set([]);
    this.selectedWorkoutId.set(workout ? String(workout.id) : '');
    this.workoutSearch.set('');
    if (workout && !this.workoutStartedAt()) {
      this.workoutStartedAt.set(
        new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date()),
      );
    } else if (!workout) {
      this.workoutStartedAt.set('');
    }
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
          measurements: resizeExerciseMeasurements(exercise, setCount),
        }
        : exercise,
      ),
    );
    this.completedSets.update((completedSets) =>
      completedSets.filter((set) => set.exerciseId !== exerciseId || set.setIndex < setCount),
    );
    this.syncExerciseCompletion(exerciseId);
  }

  updateExerciseType(exerciseId: number, type: ExerciseType) {
    this.activeExercises.update((exercises) =>
      exercises.map((exercise) => exercise.id === exerciseId ? { ...exercise, type } : exercise),
    );
  }

  updateRepetitionTracking(exerciseId: number, tracksRepetitions: boolean) {
    this.activeExercises.update((exercises) =>
      exercises.map((exercise) => exercise.id === exerciseId
        ? { ...exercise, tracksRepetitions }
        : exercise),
    );
  }

  updateMeasurementTracking(
    exerciseId: number,
    measurement: ExerciseMeasurement,
    isTracked: boolean,
  ) {
    const exercise = this.activeExercises().find((candidate) => candidate.id === exerciseId);
    if (!exercise) return;
    this.activeExercises.update((exercises) =>
      exercises.map((candidate) => candidate.id === exerciseId
        ? {
          ...candidate,
          trackedMeasurements: updateExerciseMeasurementTracking(
            exercise,
            measurement,
            isTracked,
          ),
        }
        : candidate),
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

  updateSetMeasurement(
    exerciseId: number,
    measurement: ExerciseMeasurement,
    setIndex: number,
    amount: string,
  ) {
    this.activeExercises.update((exercises) =>
      exercises.map((exercise) => {
        if (exercise.id !== exerciseId) return exercise;
        return {
          ...exercise,
          ...updateExerciseMeasurement(exercise, measurement, setIndex, amount),
        };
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

  completeSet(exerciseId: number, setIndex: number) {
    const exercise = this.activeExercises().find((item) => item.id === exerciseId);
    if (!exercise || setIndex < 0 || setIndex >= exercise.sets || this.isCompletingWorkout()) return;

    this.completedSets.update((completedSets) =>
      completedSets.some((set) => set.exerciseId === exerciseId && set.setIndex === setIndex)
        ? completedSets
        : [...completedSets, { exerciseId, setIndex }],
    );
    this.syncExerciseCompletion(exerciseId);
  }

  isSetCompleted(exerciseId: number, setIndex: number) {
    return this.completedSets().some((set) =>
      set.exerciseId === exerciseId && set.setIndex === setIndex,
    );
  }

  hasCompletedSet(exerciseId: number) {
    return this.completedSets().some((set) => set.exerciseId === exerciseId);
  }

  isExerciseCompleted(exerciseId: number) {
    return this.completedExerciseIds().includes(exerciseId);
  }

  isHistorySetCompleted(workout: CompletedWorkoutRecord, exerciseId: number, setIndex: number) {
    return workout.completedSets.some((set) =>
      set.exerciseId === exerciseId && set.setIndex === setIndex,
    );
  }

  completedSetCount(workout: CompletedWorkoutRecord, exerciseId: number) {
    return workout.completedSets.filter((set) => set.exerciseId === exerciseId).length;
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
        completedSets: this.completedSets(),
      });
      this.selectedWorkoutId.set('');
      this.activeExercises.set([]);
      this.completedExerciseIds.set([]);
      this.completedSets.set([]);
      this.isWorkoutSelectionOpen.set(false);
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

  private syncExerciseCompletion(exerciseId: number) {
    const exercise = this.activeExercises().find((item) => item.id === exerciseId);
    const isCompleted = Boolean(
      exercise
      && Array.from({ length: exercise.sets }, (_, setIndex) =>
        this.isSetCompleted(exerciseId, setIndex),
      ).every(Boolean),
    );
    this.completedExerciseIds.update((ids) =>
      isCompleted
        ? ids.includes(exerciseId) ? ids : [...ids, exerciseId]
        : ids.filter((id) => id !== exerciseId),
    );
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
      .map((workout) => {
        const exercises = this.normalizeBackupExercises(workout.exercises);
        const completedExerciseIds = workout.completedExerciseIds.filter(Number.isInteger);
        return {
          ...workout,
          exercises,
          completedExerciseIds,
          completedSets: this.normalizeBackupCompletedSets(
            workout.completedSets,
            exercises,
            completedExerciseIds,
          ),
        };
      });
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

  private normalizeBackupCompletedSets(
    completedSets: unknown,
    exercises: WorkoutExercise[],
    completedExerciseIds: number[],
  ): CompletedWorkoutSet[] {
    if (!Array.isArray(completedSets)) {
      return exercises.flatMap((exercise) =>
        completedExerciseIds.includes(exercise.id)
          ? Array.from({ length: exercise.sets }, (_, setIndex) => ({ exerciseId: exercise.id, setIndex }))
          : [],
      );
    }

    const validSets = completedSets.filter((set): set is CompletedWorkoutSet => {
      if (!set || typeof set !== 'object') return false;
      const candidate = set as Partial<CompletedWorkoutSet>;
      if (typeof candidate.exerciseId !== 'number' || !Number.isInteger(candidate.exerciseId)
        || typeof candidate.setIndex !== 'number' || !Number.isInteger(candidate.setIndex)
        || candidate.setIndex < 0) return false;
      const exercise = exercises.find((item) => item.id === candidate.exerciseId);
      return Boolean(exercise && candidate.setIndex < exercise.sets);
    });
    return [...new Map(validSets.map((set) => [`${set.exerciseId}:${set.setIndex}`, set])).values()];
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
        const sets = Number.isInteger(exercise.sets) && exercise.sets > 0 ? exercise.sets : 3;
        const amounts = Array.from(
          { length: sets },
          (_, index) => type !== 'bodyweight'
            && Number.isFinite(exercise.amounts?.[index])
            && (exercise.amounts?.[index] ?? 0) >= 0
            ? exercise.amounts[index]
            : 0,
        );
        const trackedMeasurements = Array.isArray(exercise.trackedMeasurements)
          ? exercise.trackedMeasurements.filter((value) =>
            EXERCISE_MEASUREMENTS.some((measurement) => measurement.value === value),
          )
          : type === 'weight'
            ? ['kg' as const]
            : type === 'time'
              ? ['min' as const]
              : [];
        const measurements = Object.fromEntries(EXERCISE_MEASUREMENTS.map(({ value }) => {
          const storedValues = exercise.measurements?.[value];
          const values = Array.isArray(storedValues)
            ? storedValues.map((amount) =>
              Number.isFinite(amount) && amount >= 0 ? amount : 0,
            )
            : value === 'kg' && type === 'weight'
              ? amounts
              : value === 'min' && type === 'time'
                ? amounts
                : [];
          const lastValue = values[values.length - 1] ?? 0;
          return [
            value,
            Array.from({ length: sets }, (_, index) => values[index] ?? lastValue),
          ];
        }));
        return {
          ...exercise,
          type,
          tracksRepetitions: exercise.tracksRepetitions !== false,
          trackedMeasurements,
          measurements,
          sets,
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
