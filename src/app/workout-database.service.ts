import { Injectable, signal } from '@angular/core';
import { DEFAULT_EXERCISE_TEMPLATES } from './default-exercise-templates.const';
import { DEFAULT_WORKOUT } from './default-workout.const';

export type ExerciseType = 'weight' | 'time' | 'bodyweight';
export type ExerciseMeasurement = 'kg' | 'km/h' | 'min';

export const EXERCISE_MEASUREMENTS: {
  value: ExerciseMeasurement;
  label: string;
  step: string;
}[] = [
  { value: 'kg', label: 'kg', step: '0.5' },
  { value: 'km/h', label: 'km/h', step: '0.1' },
  { value: 'min', label: 'min', step: '0.5' },
];

export interface WorkoutExercise {
  id: number;
  name: string;
  sets: number;
  repetitions: number[];
  tracksRepetitions?: boolean;
  trackedMeasurements?: ExerciseMeasurement[];
  measurements?: Partial<Record<ExerciseMeasurement, number[]>>;
  type: ExerciseType;
  amounts: number[];
}

export type ExerciseMeasurementSettings = Pick<
  WorkoutExercise,
  'sets' | 'type' | 'trackedMeasurements' | 'measurements' | 'amounts'
>;

export interface ExerciseTemplate extends WorkoutExercise {
  createdAt: string;
}

export type NewExerciseTemplate = Omit<ExerciseTemplate, 'id' | 'createdAt'>;

export function exerciseTracksMeasurement(
  exercise: ExerciseMeasurementSettings,
  measurement: ExerciseMeasurement,
): boolean {
  if (exercise.trackedMeasurements) return exercise.trackedMeasurements.includes(measurement);
  return measurement === 'kg'
    ? exercise.type === 'weight'
    : measurement === 'min' && exercise.type === 'time';
}

export function exerciseMeasurementValues(
  exercise: ExerciseMeasurementSettings,
  measurement: ExerciseMeasurement,
): number[] {
  const values = exercise.measurements?.[measurement];
  if (Array.isArray(values)) return values;
  if ((measurement === 'kg' && exercise.type === 'weight')
    || (measurement === 'min' && exercise.type === 'time')) {
    return exercise.amounts;
  }
  return Array.from({ length: exercise.sets }, () => 0);
}

export function resizeExerciseMeasurements(
  exercise: ExerciseMeasurementSettings,
  setCount: number,
): Partial<Record<ExerciseMeasurement, number[]>> {
  return Object.fromEntries(EXERCISE_MEASUREMENTS.map(({ value }) => {
    const values = exerciseMeasurementValues(exercise, value);
    const lastValue = values[values.length - 1] ?? 0;
    return [value, Array.from({ length: setCount }, (_, index) => values[index] ?? lastValue)];
  })) as Partial<Record<ExerciseMeasurement, number[]>>;
}

export function updateExerciseMeasurement(
  exercise: ExerciseMeasurementSettings,
  measurement: ExerciseMeasurement,
  setIndex: number,
  value: string,
): Partial<WorkoutExercise> {
  const updatedValues = [...exerciseMeasurementValues(exercise, measurement)];
  const amount = Number(value);
  updatedValues[setIndex] = Number.isFinite(amount) && amount >= 0 ? amount : 0;
  const measurements = {
    ...resizeExerciseMeasurements(exercise, exercise.sets),
    [measurement]: updatedValues,
  };
  const legacyAmountMatches = (measurement === 'kg' && exercise.type === 'weight')
    || (measurement === 'min' && exercise.type === 'time');
  return {
    measurements,
    ...(legacyAmountMatches ? { amounts: [...updatedValues] } : {}),
  };
}

export function updateExerciseMeasurementTracking(
  exercise: ExerciseMeasurementSettings,
  measurement: ExerciseMeasurement,
  isTracked: boolean,
): ExerciseMeasurement[] {
  const trackedMeasurements = exercise.trackedMeasurements
    ? [...exercise.trackedMeasurements]
    : EXERCISE_MEASUREMENTS
      .filter(({ value }) => exerciseTracksMeasurement(exercise, value))
      .map(({ value }) => value);
  const selectedMeasurements = new Set(isTracked
    ? [...trackedMeasurements, measurement]
    : trackedMeasurements.filter((value) => value !== measurement));
  return EXERCISE_MEASUREMENTS
    .filter(({ value }) => selectedMeasurements.has(value))
    .map(({ value }) => value);
}

export function formatExercisePrescription(exercise: WorkoutExercise): string {
  const repetitionPrescription = exercise.tracksRepetitions === false
    ? ''
    : `: ${exercise.repetitions.join(' / ')} reps`;
  const measurementPrescription = EXERCISE_MEASUREMENTS
    .filter(({ value }) => exerciseTracksMeasurement(exercise, value))
    .map(({ value }) => ` · ${exerciseMeasurementValues(exercise, value).join(' / ')} ${value}`)
    .join('');
  return `${exercise.sets} sets${repetitionPrescription}${measurementPrescription}`;
}

export interface WorkoutRecord {
  id: number;
  name: string;
  exercises: WorkoutExercise[];
  createdAt: string;
}

export type NewWorkout = Omit<WorkoutRecord, 'id' | 'createdAt'>;

export class DuplicateWorkoutNameError extends Error {
  constructor() {
    super('A workout with this name already exists.');
    this.name = 'DuplicateWorkoutNameError';
  }
}

export interface CompletedWorkoutSet {
  exerciseId: number;
  setIndex: number;
}

export interface CompletedWorkoutRecord {
  id: number;
  workoutId: string;
  name: string;
  exercises: WorkoutExercise[];
  completedExerciseIds: number[];
  completedSets: CompletedWorkoutSet[];
  completedAt: string;
}

export type NewCompletedWorkout = Omit<CompletedWorkoutRecord, 'id' | 'completedAt'>;

export interface WorkoutBackup {
  app: 'Ripped';
  exportedAt: string;
  exerciseTemplates: ExerciseTemplate[];
  workouts: WorkoutRecord[];
  completedWorkouts: CompletedWorkoutRecord[];
}

@Injectable({ providedIn: 'root' })
export class WorkoutDatabaseService {
  private readonly databaseName = 'ripped';
  private readonly databaseVersion = 7;
  private databasePromise?: Promise<IDBDatabase>;
  readonly exerciseTemplates = signal<ExerciseTemplate[]>([]);
  readonly workouts = signal<WorkoutRecord[]>([]);
  readonly completedWorkouts = signal<CompletedWorkoutRecord[]>([]);

  async loadExerciseTemplates(): Promise<void> {
    if (typeof indexedDB === 'undefined') return;

    const database = await this.openDatabase();
    const storedTemplates = await this.loadAndSeedExerciseTemplates(database);
    const normalizedTemplates = storedTemplates.map((template) => ({
      ...this.normalizeExercises([template])[0],
      createdAt: template.createdAt,
    }));
    this.exerciseTemplates.set(this.sortExerciseTemplates(normalizedTemplates));
    await this.persistNormalizedExerciseTemplates(storedTemplates, normalizedTemplates);
  }

  async loadWorkouts(): Promise<void> {
    if (typeof indexedDB === 'undefined') return;

    const database = await this.openDatabase();
    const storedWorkouts = await this.loadAndSeedWorkouts(database);
    const normalizedWorkouts = storedWorkouts.map((workout) => ({
      ...workout,
      exercises: this.normalizeExercises(workout.exercises),
    }));
    this.workouts.set(this.sortWorkouts(normalizedWorkouts));
    await this.persistNormalizedWorkouts(storedWorkouts, normalizedWorkouts);
  }

  async loadCompletedWorkouts(): Promise<void> {
    if (typeof indexedDB === 'undefined') return;

    const database = await this.openDatabase();
    await new Promise<void>((resolve, reject) => {
      const request = database
        .transaction('completedWorkouts', 'readonly')
        .objectStore('completedWorkouts')
        .getAll();
      request.onsuccess = async () => {
        const storedWorkouts = request.result as CompletedWorkoutRecord[];
        const normalizedWorkouts = storedWorkouts.map((workout) => {
          const exercises = this.normalizeExercises(workout.exercises);
          const completedExerciseIds = Array.isArray(workout.completedExerciseIds)
            ? workout.completedExerciseIds.filter(Number.isInteger)
            : exercises.map((exercise) => exercise.id);
          return {
            ...workout,
            exercises,
            completedExerciseIds,
            completedSets: this.normalizeCompletedSets(
              workout.completedSets,
              exercises,
              completedExerciseIds,
            ),
          };
        });
        this.completedWorkouts.set(this.sortCompletedWorkouts(normalizedWorkouts));
        try {
          await this.persistNormalizedCompletedWorkouts(storedWorkouts, normalizedWorkouts);
          resolve();
        } catch (error) {
          reject(error);
        }
      };
      request.onerror = () => reject(request.error);
    });
  }

  async saveExerciseTemplate(newTemplate: NewExerciseTemplate): Promise<ExerciseTemplate> {
    const id = Date.now();
    const [normalizedExercise] = this.normalizeExercises([{ ...newTemplate, id }]);
    const template: ExerciseTemplate = {
      ...normalizedExercise,
      createdAt: new Date().toISOString(),
    };

    if (typeof indexedDB === 'undefined') {
      this.exerciseTemplates.update((existingTemplates) => [template, ...existingTemplates]);
      return template;
    }

    const database = await this.openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('exerciseTemplates', 'readwrite');
      transaction.objectStore('exerciseTemplates').put(template);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error('Exercise save was aborted.'));
    });

    this.exerciseTemplates.update((existingTemplates) => [template, ...existingTemplates]);
    return template;
  }

  async updateExerciseTemplate(
    templateId: number,
    changes: NewExerciseTemplate,
  ): Promise<ExerciseTemplate> {
    const existingTemplate = this.exerciseTemplates().find((template) => template.id === templateId);
    if (!existingTemplate) throw new Error('Exercise template not found.');

    const [normalizedExercise] = this.normalizeExercises([{ ...changes, id: templateId }]);
    const updatedTemplate: ExerciseTemplate = {
      ...normalizedExercise,
      id: templateId,
      createdAt: existingTemplate.createdAt,
    };

    if (typeof indexedDB !== 'undefined') {
      const database = await this.openDatabase();
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction('exerciseTemplates', 'readwrite');
        transaction.objectStore('exerciseTemplates').put(updatedTemplate);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error ?? new Error('Exercise update was aborted.'));
      });
    }

    this.exerciseTemplates.update((existingTemplates) =>
      existingTemplates.map((template) => template.id === templateId ? updatedTemplate : template),
    );
    return updatedTemplate;
  }

  async saveWorkout(newWorkout: NewWorkout): Promise<WorkoutRecord> {
    this.ensureUniqueWorkoutName(newWorkout.name);
    const workout: WorkoutRecord = {
      ...newWorkout,
      exercises: this.normalizeExercises(newWorkout.exercises),
      id: Date.now(),
      createdAt: new Date().toISOString(),
    };
    const database = await this.openDatabase();

    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('workouts', 'readwrite');
      transaction.objectStore('workouts').put(workout);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error('Workout save was aborted.'));
    });

    this.workouts.update((existingWorkouts) => [workout, ...existingWorkouts]);
    return workout;
  }

  async saveCompletedWorkout(newWorkout: NewCompletedWorkout): Promise<CompletedWorkoutRecord> {
    const completedWorkout: CompletedWorkoutRecord = {
      ...newWorkout,
      exercises: this.normalizeExercises(newWorkout.exercises),
      id: Date.now(),
      completedAt: new Date().toISOString(),
    };

    if (typeof indexedDB === 'undefined') {
      this.completedWorkouts.update((existingWorkouts) => [completedWorkout, ...existingWorkouts]);
      return completedWorkout;
    }

    const database = await this.openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('completedWorkouts', 'readwrite');
      transaction.objectStore('completedWorkouts').put(completedWorkout);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error('Workout completion save was aborted.'));
    });

    this.completedWorkouts.update((existingWorkouts) => [completedWorkout, ...existingWorkouts]);
    return completedWorkout;
  }

  async deleteWorkout(workoutId: number): Promise<void> {
    const database = await this.openDatabase();

    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('workouts', 'readwrite');
      transaction.objectStore('workouts').delete(workoutId);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error('Workout deletion was aborted.'));
    });

    this.workouts.update((existingWorkouts) =>
      existingWorkouts.filter((workout) => workout.id !== workoutId),
    );
  }

  async deleteExerciseTemplate(templateId: number): Promise<void> {
    if (typeof indexedDB !== 'undefined') {
      const database = await this.openDatabase();
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction('exerciseTemplates', 'readwrite');
        transaction.objectStore('exerciseTemplates').delete(templateId);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error ?? new Error('Exercise deletion was aborted.'));
      });
    }

    this.exerciseTemplates.update((existingTemplates) =>
      existingTemplates.filter((template) => template.id !== templateId),
    );
  }

  async updateWorkout(workoutId: number, changes: NewWorkout): Promise<WorkoutRecord> {
    const existingWorkout = this.workouts().find((workout) => workout.id === workoutId);
    if (!existingWorkout) throw new Error('Workout not found.');
    this.ensureUniqueWorkoutName(changes.name, workoutId);

    const updatedWorkout: WorkoutRecord = {
      ...changes,
      exercises: this.normalizeExercises(changes.exercises),
      id: workoutId,
      createdAt: existingWorkout.createdAt,
    };
    const database = await this.openDatabase();

    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('workouts', 'readwrite');
      transaction.objectStore('workouts').put(updatedWorkout);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error('Workout update was aborted.'));
    });

    this.workouts.update((existingWorkouts) =>
      existingWorkouts.map((workout) => workout.id === workoutId ? updatedWorkout : workout),
    );
    return updatedWorkout;
  }

  async importBackup(
    workouts: WorkoutRecord[],
    completedWorkouts: CompletedWorkoutRecord[],
    exerciseTemplates: ExerciseTemplate[],
  ): Promise<void> {
    if (typeof indexedDB === 'undefined') {
      this.workouts.update((existingWorkouts) => {
        const mergedWorkouts = new Map(existingWorkouts.map((workout) => [workout.id, workout]));
        workouts.forEach((workout) => mergedWorkouts.set(workout.id, workout));
        return this.sortWorkouts([...mergedWorkouts.values()]);
      });
      this.completedWorkouts.update((existingWorkouts) => {
        const mergedWorkouts = new Map(existingWorkouts.map((workout) => [workout.id, workout]));
        completedWorkouts.forEach((workout) => mergedWorkouts.set(workout.id, workout));
        return this.sortCompletedWorkouts([...mergedWorkouts.values()]);
      });
      this.exerciseTemplates.update((existingTemplates) => {
        const mergedTemplates = new Map(existingTemplates.map((template) => [template.id, template]));
        exerciseTemplates.forEach((template) => mergedTemplates.set(template.id, template));
        return this.sortExerciseTemplates([...mergedTemplates.values()]);
      });
      return;
    }

    const database = await this.openDatabase();

    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(
        ['workouts', 'completedWorkouts', 'exerciseTemplates'],
        'readwrite',
      );
      const workoutsStore = transaction.objectStore('workouts');
      const completedWorkoutsStore = transaction.objectStore('completedWorkouts');
      const exerciseTemplatesStore = transaction.objectStore('exerciseTemplates');
      workouts.forEach((workout) => workoutsStore.put(workout));
      completedWorkouts.forEach((workout) => completedWorkoutsStore.put(workout));
      exerciseTemplates.forEach((template) => exerciseTemplatesStore.put(template));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error('Backup import was aborted.'));
    });

    await Promise.all([
      this.loadExerciseTemplates(),
      this.loadWorkouts(),
      this.loadCompletedWorkouts(),
    ]);
  }

  private openDatabase(): Promise<IDBDatabase> {
    if (this.databasePromise) return this.databasePromise;

    this.databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(this.databaseName, this.databaseVersion);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains('workouts')) {
          database.createObjectStore('workouts', { keyPath: 'id' });
        }
        if (!database.objectStoreNames.contains('completedWorkouts')) {
          database.createObjectStore('completedWorkouts', { keyPath: 'id' });
        }
        if (!database.objectStoreNames.contains('exerciseTemplates')) {
          database.createObjectStore('exerciseTemplates', { keyPath: 'id' });
        }
        if (!database.objectStoreNames.contains('appMetadata')) {
          database.createObjectStore('appMetadata', { keyPath: 'key' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    return this.databasePromise;
  }

  private normalizeExercises(exercises: WorkoutExercise[] | undefined): WorkoutExercise[] {
    if (!Array.isArray(exercises)) return [];

    return exercises.map((exercise) => {
      const storedExercise = exercise as unknown as {
        sets?: unknown;
        repetitions?: unknown;
        reps?: unknown;
        tracksRepetitions?: unknown;
        trackedMeasurements?: unknown;
        measurements?: unknown;
        type?: unknown;
        amounts?: unknown;
      };
      const storedRepetitions = storedExercise.repetitions ?? storedExercise.reps;
      const repetitions = Array.isArray(storedRepetitions)
        ? storedRepetitions.map((value) => this.normalizePositiveInteger(value, 10))
        : [this.normalizePositiveInteger(storedRepetitions, 10)];
      const sets = this.normalizePositiveInteger(
        storedExercise.sets,
        Array.isArray(storedRepetitions) ? repetitions.length || 3 : 3,
      );
      const lastRepetition = repetitions[repetitions.length - 1] ?? 10;
      const type: ExerciseType = storedExercise.type === 'time'
        ? 'time'
        : storedExercise.type === 'bodyweight'
          ? 'bodyweight'
          : 'weight';
      const storedAmounts = Array.isArray(storedExercise.amounts)
        ? storedExercise.amounts.map((value) => this.normalizeNonNegativeNumber(value, 0))
        : [];
      const measurementObject = storedExercise.measurements
        && typeof storedExercise.measurements === 'object'
        ? storedExercise.measurements as Partial<Record<ExerciseMeasurement, unknown>>
        : {};
      const trackedMeasurements = Array.isArray(storedExercise.trackedMeasurements)
        ? storedExercise.trackedMeasurements.filter(
          (value): value is ExerciseMeasurement => EXERCISE_MEASUREMENTS
            .some((measurement) => measurement.value === value),
        )
        : type === 'weight'
          ? ['kg' as const]
          : type === 'time'
            ? ['min' as const]
            : [];
      const measurements = Object.fromEntries(EXERCISE_MEASUREMENTS.map(({ value }) => {
        const storedValues = measurementObject[value];
        const values = Array.isArray(storedValues)
          ? storedValues.map((amount) => this.normalizeNonNegativeNumber(amount, 0))
          : value === 'kg' && type === 'weight'
            ? storedAmounts
            : value === 'min' && type === 'time'
              ? storedAmounts
              : [];
        const lastValue = values[values.length - 1] ?? 0;
        return [
          value,
          Array.from({ length: sets }, (_, index) => values[index] ?? lastValue),
        ];
      })) as Partial<Record<ExerciseMeasurement, number[]>>;

      return {
        ...exercise,
        sets,
        repetitions: Array.from(
          { length: sets },
          (_, index) => repetitions[index] ?? lastRepetition,
        ),
        tracksRepetitions: storedExercise.tracksRepetitions !== false,
        trackedMeasurements,
        measurements,
        type,
        amounts: Array.from(
          { length: sets },
          (_, index) => type === 'bodyweight' ? 0 : storedAmounts[index] ?? 0,
        ),
      };
    });
  }

  private normalizeCompletedSets(
    completedSets: unknown,
    exercises: WorkoutExercise[],
    completedExerciseIds: number[],
  ): CompletedWorkoutSet[] {
    const sets = Array.isArray(completedSets)
      ? completedSets
        .filter((completedSet): completedSet is CompletedWorkoutSet => {
          if (!completedSet || typeof completedSet !== 'object') return false;
          const candidate = completedSet as Partial<CompletedWorkoutSet>;
          if (typeof candidate.exerciseId !== 'number' || !Number.isInteger(candidate.exerciseId)
            || typeof candidate.setIndex !== 'number' || !Number.isInteger(candidate.setIndex)
            || candidate.setIndex < 0) return false;
          const exercise = exercises.find((item) => item.id === candidate.exerciseId);
          return Boolean(exercise && candidate.setIndex < exercise.sets);
        })
      : exercises.flatMap((exercise) =>
        completedExerciseIds.includes(exercise.id)
          ? Array.from({ length: exercise.sets }, (_, setIndex) => ({ exerciseId: exercise.id, setIndex }))
          : [],
      );

    return [...new Map(sets.map((set) => [`${set.exerciseId}:${set.setIndex}`, set])).values()];
  }

  private loadAndSeedExerciseTemplates(database: IDBDatabase): Promise<ExerciseTemplate[]> {
    return new Promise<ExerciseTemplate[]>((resolve, reject) => {
      const transaction = database.transaction(['exerciseTemplates', 'appMetadata'], 'readwrite');
      const templatesStore = transaction.objectStore('exerciseTemplates');
      const metadataStore = transaction.objectStore('appMetadata');
      const templatesRequest = templatesStore.getAll();
      const initializationRequest = metadataStore.get('exerciseTemplatesSeeded');
      let storedTemplates: ExerciseTemplate[] | undefined;
      let isInitialized: boolean | undefined;
      let templatesToLoad: ExerciseTemplate[] = [];

      const seedIfNeeded = () => {
        if (!storedTemplates || isInitialized === undefined) return;

        if (isInitialized) {
          templatesToLoad = storedTemplates;
          return;
        }

        const existingNames = new Set(storedTemplates.map((template) => template.name.trim().toLowerCase()));
        const existingIds = new Set(storedTemplates.map((template) => template.id));
        const createdAt = new Date().toISOString();
        let nextId = Date.now();
        const defaultTemplates = DEFAULT_EXERCISE_TEMPLATES
          .filter((template) => !existingNames.has(template.name.trim().toLowerCase()))
          .map((template): ExerciseTemplate => {
            while (existingIds.has(nextId)) nextId++;
            const seededTemplate = {
              ...template,
              repetitions: [...template.repetitions],
              amounts: [...template.amounts],
              id: nextId,
              createdAt,
            };
            existingIds.add(nextId);
            nextId++;
            templatesStore.put(seededTemplate);
            return seededTemplate;
          });

        templatesToLoad = [...storedTemplates, ...defaultTemplates];
        metadataStore.put({ key: 'exerciseTemplatesSeeded', value: true });
      };

      templatesRequest.onsuccess = () => {
        storedTemplates = templatesRequest.result as ExerciseTemplate[];
        seedIfNeeded();
      };
      initializationRequest.onsuccess = () => {
        isInitialized = Boolean(initializationRequest.result);
        seedIfNeeded();
      };
      templatesRequest.onerror = () => reject(templatesRequest.error);
      initializationRequest.onerror = () => reject(initializationRequest.error);
      transaction.oncomplete = () => resolve(templatesToLoad);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error('Exercise template seeding was aborted.'));
    });
  }

  private loadAndSeedWorkouts(database: IDBDatabase): Promise<WorkoutRecord[]> {
    return new Promise<WorkoutRecord[]>((resolve, reject) => {
      const transaction = database.transaction(['workouts', 'appMetadata'], 'readwrite');
      const workoutsStore = transaction.objectStore('workouts');
      const metadataStore = transaction.objectStore('appMetadata');
      const workoutsRequest = workoutsStore.getAll();
      const initializationRequest = metadataStore.get('defaultWorkoutSeeded');
      let storedWorkouts: WorkoutRecord[] | undefined;
      let isInitialized: boolean | undefined;
      let workoutsToLoad: WorkoutRecord[] = [];

      const seedIfNeeded = () => {
        if (!storedWorkouts || isInitialized === undefined) return;

        if (isInitialized) {
          workoutsToLoad = storedWorkouts;
          return;
        }

        const alreadyExists = storedWorkouts.some((workout) =>
          workout.name.trim().toLowerCase() === DEFAULT_WORKOUT.name.toLowerCase(),
        );
        if (alreadyExists) {
          workoutsToLoad = storedWorkouts;
        } else {
          const existingIds = new Set(storedWorkouts.map((workout) => workout.id));
          let id = Date.now();
          while (existingIds.has(id)) id++;
          const defaultWorkout: WorkoutRecord = {
            ...DEFAULT_WORKOUT,
            exercises: DEFAULT_WORKOUT.exercises.map((exercise) => ({
              ...exercise,
              repetitions: [...exercise.repetitions],
              amounts: [...exercise.amounts],
            })),
            id,
            createdAt: new Date().toISOString(),
          };
          workoutsStore.put(defaultWorkout);
          workoutsToLoad = [...storedWorkouts, defaultWorkout];
        }
        metadataStore.put({ key: 'defaultWorkoutSeeded', value: true });
      };

      workoutsRequest.onsuccess = () => {
        storedWorkouts = workoutsRequest.result as WorkoutRecord[];
        seedIfNeeded();
      };
      initializationRequest.onsuccess = () => {
        isInitialized = Boolean(initializationRequest.result);
        seedIfNeeded();
      };
      workoutsRequest.onerror = () => reject(workoutsRequest.error);
      initializationRequest.onerror = () => reject(initializationRequest.error);
      transaction.oncomplete = () => resolve(workoutsToLoad);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error('Workout seeding was aborted.'));
    });
  }

  private normalizePositiveInteger(value: unknown, fallback: number): number {
    const numberValue = typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number(value)
        : NaN;
    return Number.isInteger(numberValue) && numberValue > 0 ? numberValue : fallback;
  }

  private normalizeNonNegativeNumber(value: unknown, fallback: number): number {
    const numberValue = typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number(value)
        : NaN;
    return Number.isFinite(numberValue) && numberValue >= 0 ? numberValue : fallback;
  }

  private sortWorkouts(workouts: WorkoutRecord[]): WorkoutRecord[] {
    return workouts.sort((firstWorkout, secondWorkout) =>
      secondWorkout.createdAt.localeCompare(firstWorkout.createdAt),
    );
  }

  private ensureUniqueWorkoutName(name: string, excludedWorkoutId?: number): void {
    const normalizedName = name.trim().toLowerCase();
    const duplicate = this.workouts().some((workout) =>
      workout.id !== excludedWorkoutId
      && workout.name.trim().toLowerCase() === normalizedName,
    );
    if (duplicate) throw new DuplicateWorkoutNameError();
  }

  private sortCompletedWorkouts(workouts: CompletedWorkoutRecord[]): CompletedWorkoutRecord[] {
    return workouts.sort((firstWorkout, secondWorkout) =>
      secondWorkout.completedAt.localeCompare(firstWorkout.completedAt),
    );
  }

  private sortExerciseTemplates(templates: ExerciseTemplate[]): ExerciseTemplate[] {
    return templates.sort((firstTemplate, secondTemplate) =>
      secondTemplate.createdAt.localeCompare(firstTemplate.createdAt),
    );
  }

  private async persistNormalizedExerciseTemplates(
    storedTemplates: ExerciseTemplate[],
    normalizedTemplates: ExerciseTemplate[],
  ): Promise<void> {
    if (!normalizedTemplates.some((template, index) =>
      JSON.stringify(template) !== JSON.stringify(storedTemplates[index]),
    )) return;

    const database = await this.openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('exerciseTemplates', 'readwrite');
      normalizedTemplates.forEach((template) => transaction.objectStore('exerciseTemplates').put(template));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error('Exercise migration was aborted.'));
    });
  }

  private async persistNormalizedWorkouts(
    storedWorkouts: WorkoutRecord[],
    normalizedWorkouts: WorkoutRecord[],
  ): Promise<void> {
    if (!normalizedWorkouts.some((workout, index) =>
      JSON.stringify(workout) !== JSON.stringify(storedWorkouts[index]),
    )) return;

    const database = await this.openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('workouts', 'readwrite');
      normalizedWorkouts.forEach((workout) => transaction.objectStore('workouts').put(workout));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error('Workout migration was aborted.'));
    });
  }

  private async persistNormalizedCompletedWorkouts(
    storedWorkouts: CompletedWorkoutRecord[],
    normalizedWorkouts: CompletedWorkoutRecord[],
  ): Promise<void> {
    if (!normalizedWorkouts.some((workout, index) =>
      JSON.stringify(workout) !== JSON.stringify(storedWorkouts[index]),
    )) return;

    const database = await this.openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('completedWorkouts', 'readwrite');
      normalizedWorkouts.forEach((workout) => transaction.objectStore('completedWorkouts').put(workout));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error('Workout history migration was aborted.'));
    });
  }
}
