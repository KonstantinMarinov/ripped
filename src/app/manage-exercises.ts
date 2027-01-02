import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  EXERCISE_MEASUREMENTS,
  ExerciseMeasurement,
  ExerciseTemplate,
  ExerciseType,
  exerciseMeasurementValues,
  exerciseTracksMeasurement,
  formatExercisePrescription,
  NewExerciseTemplate,
  resizeExerciseMeasurements,
  updateExerciseMeasurement,
  updateExerciseMeasurementTracking,
  WorkoutDatabaseService,
} from './workout-database.service';

@Component({
  selector: 'app-manage-exercises',
  templateUrl: './manage-exercises.html',
  styleUrl: './manage-exercises.scss',
})
export class ManageExercises implements OnInit {
  private readonly router = inject(Router);
  private readonly workoutDatabase = inject(WorkoutDatabaseService);
  readonly exerciseTemplates = this.workoutDatabase.exerciseTemplates;
  readonly exerciseDraft = signal<NewExerciseTemplate>({
    name: '',
    sets: 1,
    repetitions: [10],
    tracksRepetitions: true,
    trackedMeasurements: ['kg'],
    measurements: { kg: [0], 'km/h': [0], min: [0] },
    type: 'weight',
    amounts: [0],
  });
  readonly isAddingExercise = signal(false);
  readonly editingExerciseId = signal<number | null>(null);
  readonly isSaving = signal(false);
  readonly deletingExerciseId = signal<number | null>(null);
  readonly errorMessage = signal('');
  readonly setOptions = Array.from({ length: 10 }, (_, index) => index + 1);
  readonly repetitionOptions = Array.from({ length: 30 }, (_, index) => index + 1);
  readonly exerciseMeasurements = EXERCISE_MEASUREMENTS;
  readonly exerciseTypes: { value: ExerciseType; label: string }[] = [
    { value: 'weight', label: 'Weight' },
    { value: 'time', label: 'Time' },
    { value: 'bodyweight', label: 'Bodyweight' },
  ];

  hasTemplatesOfType(type: ExerciseType) {
    return this.exerciseTemplates().some((template) => template.type === type);
  }

  templatesOfType(type: ExerciseType) {
    return this.exerciseTemplates().filter((template) => template.type === type);
  }

  ngOnInit() {
    void this.workoutDatabase.loadExerciseTemplates().catch(() => {
      this.errorMessage.set('Exercises could not be loaded.');
    });
  }

  back() { this.router.navigate(['/']); }

  startAddingExercise() {
    this.editingExerciseId.set(null);
    this.exerciseDraft.set({
      name: '',
      sets: 1,
      repetitions: [10],
      tracksRepetitions: true,
      trackedMeasurements: ['kg'],
      measurements: { kg: [0], 'km/h': [0], min: [0] },
      type: 'weight',
      amounts: [0],
    });
    this.errorMessage.set('');
    this.isAddingExercise.set(true);
  }

  startEditingExercise(template: ExerciseTemplate) {
    this.editingExerciseId.set(template.id);
    this.exerciseDraft.set({
      name: template.name,
      sets: template.sets,
      repetitions: [...template.repetitions],
      tracksRepetitions: template.tracksRepetitions !== false,
      trackedMeasurements: EXERCISE_MEASUREMENTS
        .filter(({ value }) => exerciseTracksMeasurement(template, value))
        .map(({ value }) => value),
      measurements: resizeExerciseMeasurements(template, template.sets),
      type: template.type,
      amounts: [...template.amounts],
    });
    this.errorMessage.set('');
    this.isAddingExercise.set(true);
  }

  cancelAddingExercise() {
    this.isAddingExercise.set(false);
    this.editingExerciseId.set(null);
    this.errorMessage.set('');
  }

  updateExerciseName(name: string) {
    this.exerciseDraft.update((exercise) => ({ ...exercise, name }));
  }

  updateExerciseType(type: ExerciseType) {
    this.exerciseDraft.update((exercise) => ({ ...exercise, type }));
  }

  updateRepetitionTracking(tracksRepetitions: boolean) {
    this.exerciseDraft.update((exercise) => ({ ...exercise, tracksRepetitions }));
  }

  updateMeasurementTracking(measurement: ExerciseMeasurement, isTracked: boolean) {
    this.exerciseDraft.update((exercise) => ({
      ...exercise,
      trackedMeasurements: updateExerciseMeasurementTracking(exercise, measurement, isTracked),
    }));
  }

  isMeasurementTracked(measurement: ExerciseMeasurement) {
    return exerciseTracksMeasurement(this.exerciseDraft(), measurement);
  }

  measurementValue(measurement: ExerciseMeasurement, setIndex: number) {
    return exerciseMeasurementValues(this.exerciseDraft(), measurement)[setIndex] ?? 0;
  }

  updateExerciseSets(sets: string) {
    const setCount = Number(sets);
    this.exerciseDraft.update((exercise) => ({
      ...exercise,
      sets: setCount,
      repetitions: this.resizeRepetitions(exercise.repetitions, setCount),
      amounts: this.resizeAmounts(exercise.amounts, setCount),
      measurements: resizeExerciseMeasurements(exercise, setCount),
    }));
  }

  updateSetRepetitions(setIndex: number, repetitions: string) {
    const repetitionCount = Number(repetitions);
    this.exerciseDraft.update((exercise) => {
      const updatedRepetitions = [...exercise.repetitions];
      updatedRepetitions[setIndex] = repetitionCount;
      return { ...exercise, repetitions: updatedRepetitions };
    });
  }

  updateSetMeasurement(measurement: ExerciseMeasurement, setIndex: number, amount: string) {
    this.exerciseDraft.update((exercise) => {
      return {
        ...exercise,
        ...updateExerciseMeasurement(exercise, measurement, setIndex, amount),
      };
    });
  }

  async saveExercise(event: SubmitEvent) {
    event.preventDefault();
    const name = this.exerciseDraft().name.trim();
    if (!name) {
      this.errorMessage.set('Enter an exercise name.');
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set('');
    try {
      const draft: NewExerciseTemplate = {
        ...this.exerciseDraft(),
        name,
      };
      const editingExerciseId = this.editingExerciseId();
      if (editingExerciseId === null) {
        await this.workoutDatabase.saveExerciseTemplate(draft);
      } else {
        await this.workoutDatabase.updateExerciseTemplate(editingExerciseId, draft);
      }
      this.isAddingExercise.set(false);
      this.editingExerciseId.set(null);
    } catch {
      this.errorMessage.set(this.editingExerciseId() === null
        ? 'The exercise could not be saved. Please try again.'
        : 'The exercise could not be updated. Please try again.');
    } finally {
      this.isSaving.set(false);
    }
  }

  async deleteExerciseTemplate(templateId: number) {
    const template = this.exerciseTemplates().find((candidate) => candidate.id === templateId);
    if (!template || !window.confirm(`Delete "${template.name}"?`)) return;

    this.deletingExerciseId.set(templateId);
    this.errorMessage.set('');
    try {
      await this.workoutDatabase.deleteExerciseTemplate(templateId);
    } catch {
      this.errorMessage.set('The exercise could not be deleted. Please try again.');
    } finally {
      this.deletingExerciseId.set(null);
    }
  }

  formatExerciseTemplate(template: ExerciseTemplate) {
    return formatExercisePrescription(template);
  }

  private resizeRepetitions(repetitions: number[], setCount: number): number[] {
    const lastRepetition = repetitions[repetitions.length - 1] ?? 10;
    return Array.from({ length: setCount }, (_, index) => repetitions[index] ?? lastRepetition);
  }

  private resizeAmounts(amounts: number[], setCount: number): number[] {
    return Array.from({ length: setCount }, (_, index) => amounts[index] ?? amounts[amounts.length - 1] ?? 0);
  }
}
