import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CreateWorkout } from './create-workout';
import {
  DuplicateWorkoutNameError,
  EXERCISE_MEASUREMENTS,
  ExerciseMeasurement,
  ExerciseType,
  exerciseMeasurementValues,
  exerciseTracksMeasurement,
  formatExercisePrescription,
  NewWorkout,
  resizeExerciseMeasurements,
  updateExerciseMeasurement,
  updateExerciseMeasurementTracking,
  WorkoutDatabaseService,
  WorkoutExercise,
} from './workout-database.service';

@Component({
  selector: 'app-manage-workouts',
  imports: [CreateWorkout],
  templateUrl: './manage-workouts.html',
  styleUrl: './manage-workouts.scss',
})
export class ManageWorkouts implements OnInit {
  private readonly router = inject(Router);
  private readonly workoutDatabase = inject(WorkoutDatabaseService);
  readonly workouts = this.workoutDatabase.workouts;
  readonly editingWorkoutId = signal<number | null>(null);
  readonly editingName = signal('');
  readonly editingExercises = signal<WorkoutExercise[]>([]);
  readonly isAddingWorkout = signal(false);
  readonly setOptions = Array.from({ length: 10 }, (_, index) => index + 1);
  readonly repetitionOptions = Array.from({ length: 30 }, (_, index) => index + 1);
  readonly exerciseMeasurements = EXERCISE_MEASUREMENTS;
  readonly exerciseTypes: { value: ExerciseType; label: string }[] = [
    { value: 'weight', label: 'Weight' },
    { value: 'time', label: 'Time' },
    { value: 'bodyweight', label: 'Bodyweight' },
  ];
  readonly isSaving = signal(false);
  readonly deletingWorkoutId = signal<number | null>(null);
  readonly errorMessage = signal('');
  private nextExerciseId = 0;

  isMeasurementTracked(exercise: WorkoutExercise, measurement: ExerciseMeasurement) {
    return exerciseTracksMeasurement(exercise, measurement);
  }

  measurementValue(
    exercise: WorkoutExercise,
    measurement: ExerciseMeasurement,
    setIndex: number,
  ) {
    return exerciseMeasurementValues(exercise, measurement)[setIndex] ?? 0;
  }

  ngOnInit() {
    void this.workoutDatabase.loadWorkouts().catch(() => {
      this.errorMessage.set('Workouts could not be loaded.');
    });
  }

  back() { this.router.navigate(['/']); }

  startAddingWorkout() {
    this.isAddingWorkout.set(true);
    this.errorMessage.set('');
  }

  finishAddingWorkout() {
    this.isAddingWorkout.set(false);
  }

  cancelAddingWorkout() {
    this.isAddingWorkout.set(false);
  }

  startEditing(workoutId: number) {
    const workout = this.workouts().find((candidate) => candidate.id === workoutId);
    if (!workout) return;
    this.editingWorkoutId.set(workoutId);
    this.editingName.set(workout.name);
    this.editingExercises.set(workout.exercises.map((exercise) => ({
      ...exercise,
      trackedMeasurements: EXERCISE_MEASUREMENTS
        .filter(({ value }) => exerciseTracksMeasurement(exercise, value))
        .map(({ value }) => value),
      measurements: resizeExerciseMeasurements(exercise, exercise.sets),
    })));
    this.errorMessage.set('');
  }

  cancelEditing() {
    this.editingWorkoutId.set(null);
    this.editingExercises.set([]);
  }

  addExercise() {
    const exerciseNumber = this.editingExercises().length + 1;
    this.editingExercises.update((exercises) => [
      ...exercises,
      {
        id: Date.now() + this.nextExerciseId++,
        name: `Exercise ${exerciseNumber}`,
        sets: 3,
        repetitions: [10, 10, 10],
        tracksRepetitions: true,
        trackedMeasurements: ['kg'],
        measurements: { kg: [0, 0, 0], 'km/h': [0, 0, 0], min: [0, 0, 0] },
        type: 'weight',
        amounts: [0, 0, 0],
      },
    ]);
  }

  updateExerciseName(exerciseId: number, name: string) {
    this.editingExercises.update((exercises) =>
      exercises.map((exercise) => exercise.id === exerciseId ? { ...exercise, name } : exercise),
    );
  }

  updateExerciseSets(exerciseId: number, sets: string) {
    const setCount = Number(sets);
    this.editingExercises.update((exercises) =>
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
  }

  updateExerciseType(exerciseId: number, type: ExerciseType) {
    this.updateExercise(exerciseId, { type });
  }

  updateRepetitionTracking(exerciseId: number, tracksRepetitions: boolean) {
    this.updateExercise(exerciseId, { tracksRepetitions });
  }

  updateMeasurementTracking(
    exerciseId: number,
    measurement: ExerciseMeasurement,
    isTracked: boolean,
  ) {
    const exercise = this.editingExercises().find((candidate) => candidate.id === exerciseId);
    if (!exercise) return;
    this.updateExercise(exerciseId, {
      trackedMeasurements: updateExerciseMeasurementTracking(exercise, measurement, isTracked),
    });
  }

  updateSetRepetitions(exerciseId: number, setIndex: number, repetitions: string) {
    const repetitionCount = Number(repetitions);
    this.editingExercises.update((exercises) =>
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
    this.editingExercises.update((exercises) =>
      exercises.map((exercise) => {
        if (exercise.id !== exerciseId) return exercise;
        return {
          ...exercise,
          ...updateExerciseMeasurement(exercise, measurement, setIndex, amount),
        };
      }),
    );
  }

  formatExercise(exercise: WorkoutExercise) {
    return formatExercisePrescription(exercise);
  }

  removeExercise(exerciseId: number) {
    this.editingExercises.update((exercises) =>
      exercises.filter((exercise) => exercise.id !== exerciseId),
    );
  }

  moveExercise(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    const exercises = [...this.editingExercises()];
    if (targetIndex < 0 || targetIndex >= exercises.length) return;
    [exercises[index], exercises[targetIndex]] = [exercises[targetIndex], exercises[index]];
    this.editingExercises.set(exercises);
  }

  async saveEditing() {
    if (this.isSaving()) return;
    const workoutId = this.editingWorkoutId();
    const name = this.editingName().trim();
    if (workoutId === null || !name) {
      this.errorMessage.set('Enter a workout name.');
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set('');
    const changes: NewWorkout = {
      name,
      exercises: this.editingExercises().map((exercise) => ({
        ...exercise,
        name: exercise.name.trim(),
      })),
    };
    try {
      await this.workoutDatabase.updateWorkout(workoutId, changes);
      this.cancelEditing();
    } catch (error) {
      this.errorMessage.set(error instanceof DuplicateWorkoutNameError
        ? error.message
        : 'The workout could not be saved. Please try again.');
    } finally {
      this.isSaving.set(false);
    }
  }

  async deleteWorkout(workoutId: number) {
    const workout = this.workouts().find((candidate) => candidate.id === workoutId);
    if (!workout || !window.confirm(`Delete "${workout.name}"?`)) return;

    this.deletingWorkoutId.set(workoutId);
    try {
      await this.workoutDatabase.deleteWorkout(workoutId);
      if (this.editingWorkoutId() === workoutId) this.cancelEditing();
    } catch {
      this.errorMessage.set('The workout could not be deleted. Please try again.');
    } finally {
      this.deletingWorkoutId.set(null);
    }
  }

  private updateExercise(exerciseId: number, changes: Partial<WorkoutExercise>) {
    this.editingExercises.update((exercises) =>
      exercises.map((exercise) => exercise.id === exerciseId ? { ...exercise, ...changes } : exercise),
    );
  }

  private resizeRepetitions(repetitions: number[], setCount: number): number[] {
    const lastRepetition = repetitions[repetitions.length - 1] ?? 10;
    return Array.from({ length: setCount }, (_, index) => repetitions[index] ?? lastRepetition);
  }

  private resizeAmounts(amounts: number[], setCount: number): number[] {
    return Array.from({ length: setCount }, (_, index) => amounts[index] ?? amounts[amounts.length - 1] ?? 0);
  }
}
