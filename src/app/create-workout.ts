import { Component, signal } from '@angular/core';
import { Router } from '@angular/router';
import { WorkoutDatabaseService, WorkoutExercise } from './workout-database.service';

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
  readonly isSaving = signal(false);
  readonly errorMessage = signal('');
  private nextExerciseId = 0;

  constructor(
    private readonly router: Router,
    private readonly workoutDatabase: WorkoutDatabaseService,
  ) {}

  addExercise() {
    const exerciseNumber = this.exercises().length + 1;
    this.exercises.update((existingExercises) => [
      ...existingExercises,
      {
        id: Date.now() + this.nextExerciseId++,
        name: `Exercise ${exerciseNumber}`,
        sets: 3,
        repetitions: [10, 10, 10],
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
        }
        : exercise,
      ),
    );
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
}
