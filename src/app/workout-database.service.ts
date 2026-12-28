import { Injectable, signal } from '@angular/core';

export type ExerciseType = 'weight' | 'time';

export interface WorkoutExercise {
  id: number;
  name: string;
  sets: number;
  repetitions: number[];
  type: ExerciseType;
  amounts: number[];
}

export interface WorkoutRecord {
  id: number;
  name: string;
  exercises: WorkoutExercise[];
  createdAt: string;
}

export type NewWorkout = Omit<WorkoutRecord, 'id' | 'createdAt'>;

export interface CompletedWorkoutRecord {
  id: number;
  workoutId: string;
  name: string;
  exercises: WorkoutExercise[];
  completedExerciseIds: number[];
  completedAt: string;
}

export type NewCompletedWorkout = Omit<CompletedWorkoutRecord, 'id' | 'completedAt'>;

export interface WorkoutBackup {
  app: 'Ripped';
  exportedAt: string;
  workouts: WorkoutRecord[];
  completedWorkouts: CompletedWorkoutRecord[];
}

@Injectable({ providedIn: 'root' })
export class WorkoutDatabaseService {
  private readonly databaseName = 'ripped';
  private readonly databaseVersion = 5;
  private databasePromise?: Promise<IDBDatabase>;
  readonly workouts = signal<WorkoutRecord[]>([]);
  readonly completedWorkouts = signal<CompletedWorkoutRecord[]>([]);

  async loadWorkouts(): Promise<void> {
    if (typeof indexedDB === 'undefined') return;

    const database = await this.openDatabase();
    await new Promise<void>((resolve, reject) => {
      const request = database.transaction('workouts', 'readonly').objectStore('workouts').getAll();
      request.onsuccess = async () => {
        const storedWorkouts = request.result as WorkoutRecord[];
        const normalizedWorkouts = storedWorkouts.map((workout) => ({
            ...workout,
            exercises: this.normalizeExercises(workout.exercises),
          }));
        this.workouts.set(this.sortWorkouts(normalizedWorkouts));
        try {
          await this.persistNormalizedWorkouts(storedWorkouts, normalizedWorkouts);
          resolve();
        } catch (error) {
          reject(error);
        }
      };
      request.onerror = () => reject(request.error);
    });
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
          return {
            ...workout,
            exercises,
            completedExerciseIds: Array.isArray(workout.completedExerciseIds)
              ? workout.completedExerciseIds
              : exercises.map((exercise) => exercise.id),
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

  async saveWorkout(newWorkout: NewWorkout): Promise<WorkoutRecord> {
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

  async updateWorkout(workoutId: number, changes: NewWorkout): Promise<WorkoutRecord> {
    const existingWorkout = this.workouts().find((workout) => workout.id === workoutId);
    if (!existingWorkout) throw new Error('Workout not found.');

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

  async importBackup(workouts: WorkoutRecord[], completedWorkouts: CompletedWorkoutRecord[]): Promise<void> {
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
      return;
    }

    const database = await this.openDatabase();

    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(['workouts', 'completedWorkouts'], 'readwrite');
      const workoutsStore = transaction.objectStore('workouts');
      const completedWorkoutsStore = transaction.objectStore('completedWorkouts');
      workouts.forEach((workout) => workoutsStore.put(workout));
      completedWorkouts.forEach((workout) => completedWorkoutsStore.put(workout));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error('Backup import was aborted.'));
    });

    await Promise.all([this.loadWorkouts(), this.loadCompletedWorkouts()]);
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
      const type: ExerciseType = storedExercise.type === 'time' ? 'time' : 'weight';
      const storedAmounts = Array.isArray(storedExercise.amounts)
        ? storedExercise.amounts.map((value) => this.normalizeNonNegativeNumber(value, 0))
        : [];

      return {
        ...exercise,
        sets,
        repetitions: Array.from(
          { length: sets },
          (_, index) => repetitions[index] ?? lastRepetition,
        ),
        type,
        amounts: Array.from(
          { length: sets },
          (_, index) => storedAmounts[index] ?? 0,
        ),
      };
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

  private sortCompletedWorkouts(workouts: CompletedWorkoutRecord[]): CompletedWorkoutRecord[] {
    return workouts.sort((firstWorkout, secondWorkout) =>
      secondWorkout.completedAt.localeCompare(firstWorkout.completedAt),
    );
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
