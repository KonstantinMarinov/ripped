import { Component, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ExerciseType, WorkoutDatabaseService, WorkoutExercise } from './workout-database.service';

@Component({
  selector: 'app-create-workout',
  templateUrl: './create-workout.html',
  styleUrl: './create-workout.scss',
})
export class CreateWorkout {
  readonly workoutName = signal('');
  readonly exercises = signal<WorkoutExercise[]>([]);
  readonly setOptions = Array.from({ length: 10 }, (_, index) => index + 1);
  readonly repetitionOptions = Array.from({ length: 30 }, (_, index) => index + 1);
  readonly exerciseTypes: { value: ExerciseType; label: string }[] = [
    { value: 'weight', label: 'Weight' },
    { value: 'time', label: 'Time' },
  ];
  readonly isSaving = signal(false);
  readonly errorMessage = signal('');
  private nextExerciseId = 0;

  constructor(
    private readonly router: Router,
    private readonly workoutDatabase: WorkoutDatabaseService,
  ) {}

  addExercise() {
    this.exercises.update((existingExercises) => [
      ...existingExercises,
      {
        id: Date.now() + this.nextExerciseId++,
        name: '',
        sets: 3,
        repetitions: [10, 10, 10],
        type: 'weight',
        amounts: [0, 0, 0],
      },
    ]);
  }

  updateExerciseName(exerciseId: number, name: string) {
    this.exercises.update((existingExercises) =>
      existingExercises.map((exercise) =>
        exercise.id === exerciseId ? { ...exercise, name } : exercise,
      ),
    );
  }

  updateExerciseSets(exerciseId: number, sets: string) {
    const setCount = Number(sets);
    this.exercises.update((existingExercises) =>
      existingExercises.map((exercise) => exercise.id === exerciseId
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
    this.updateExercise(exerciseId, { type });
  }

  updateSetRepetitions(exerciseId: number, setIndex: number, repetitions: string) {
    const repetitionCount = Number(repetitions);
    this.exercises.update((existingExercises) =>
      existingExercises.map((exercise) => {
        if (exercise.id !== exerciseId) return exercise;
        const updatedRepetitions = [...exercise.repetitions];
        updatedRepetitions[setIndex] = repetitionCount;
        return { ...exercise, repetitions: updatedRepetitions };
      }),
    );
  }

  updateSetAmount(exerciseId: number, setIndex: number, amount: string) {
    const amountValue = Number(amount);
    this.exercises.update((existingExercises) =>
      existingExercises.map((exercise) => {
        if (exercise.id !== exerciseId) return exercise;
        const updatedAmounts = [...exercise.amounts];
        updatedAmounts[setIndex] = Number.isFinite(amountValue) && amountValue >= 0 ? amountValue : 0;
        return { ...exercise, amounts: updatedAmounts };
      }),
    );
  }

  moveExercise(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    const reorderedExercises = [...this.exercises()];
    if (targetIndex < 0 || targetIndex >= reorderedExercises.length) return;
    [reorderedExercises[index], reorderedExercises[targetIndex]] = [
      reorderedExercises[targetIndex],
      reorderedExercises[index],
    ];
    this.exercises.set(reorderedExercises);
  }

  async save(event: SubmitEvent) {
    event.preventDefault();
    const name = this.workoutName().trim();
    if (!name) {
      this.errorMessage.set('Enter a workout name.');
      return;
    }
    if (this.exercises().some((exercise) => !exercise.name.trim())) {
      this.errorMessage.set('Enter a name for every exercise.');
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set('');
    try {
      await this.workoutDatabase.saveWorkout({
        name,
        exercises: this.exercises().map((exercise) => ({
          ...exercise,
          name: exercise.name.trim(),
        })),
      });
      await this.router.navigate(['/']);
    } catch {
      this.errorMessage.set('The workout could not be saved. Please try again.');
    } finally {
      this.isSaving.set(false);
    }
  }

  cancel() {
    this.router.navigate(['/']);
  }

  private updateExercise(
    exerciseId: number,
    changes: Partial<WorkoutExercise>,
  ) {
    this.exercises.update((existingExercises) =>
      existingExercises.map((exercise) =>
        exercise.id === exerciseId ? { ...exercise, ...changes } : exercise,
      ),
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
