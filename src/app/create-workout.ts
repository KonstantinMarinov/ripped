import { Component, EventEmitter, OnInit, Output, computed, signal } from '@angular/core';
import {
  DuplicateWorkoutNameError,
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
  WorkoutExercise,
} from './workout-database.service';

@Component({
  selector: 'app-create-workout',
  templateUrl: './create-workout.html',
  styleUrl: './create-workout.scss',
})
export class CreateWorkout implements OnInit {
  @Output() readonly saved = new EventEmitter<void>();
  @Output() readonly cancelled = new EventEmitter<void>();
  readonly workoutName = signal('');
  readonly exercises = signal<WorkoutExercise[]>([]);
  readonly exerciseTemplates: WorkoutDatabaseService['exerciseTemplates'];
  readonly exerciseSearch = signal('');
  readonly filteredExerciseTemplates = computed(() => {
    const query = this.exerciseSearch().trim().toLowerCase();
    return this.exerciseTemplates().filter((template) =>
      template.name.toLowerCase().includes(query),
    );
  });
  private readonly sourceTemplateIds = signal<Record<number, number>>({});
  readonly isChoosingExercise = signal(false);
  readonly setOptions = Array.from({ length: 10 }, (_, index) => index + 1);
  readonly repetitionOptions = Array.from({ length: 30 }, (_, index) => index + 1);
  readonly exerciseMeasurements = EXERCISE_MEASUREMENTS;
  readonly exerciseTypes: { value: ExerciseType; label: string }[] = [
    { value: 'weight', label: 'Weight' },
    { value: 'time', label: 'Time' },
    { value: 'bodyweight', label: 'Bodyweight' },
  ];
  readonly isSaving = signal(false);
  readonly errorMessage = signal('');
  private nextExerciseId = 0;

  hasExercisesOfType(type: ExerciseType) {
    return this.exercises().some((exercise) => exercise.type === type);
  }

  exercisesOfType(type: ExerciseType) {
    return this.exercises().filter((exercise) => exercise.type === type);
  }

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

  exercisePosition(exerciseId: number) {
    return this.exercises().findIndex((exercise) => exercise.id === exerciseId);
  }

  formatExercise(exercise: WorkoutExercise) {
    return formatExercisePrescription(exercise);
  }

  constructor(private readonly workoutDatabase: WorkoutDatabaseService) {
    this.exerciseTemplates = workoutDatabase.exerciseTemplates;
  }

  ngOnInit() {
    void this.workoutDatabase.loadExerciseTemplates().catch(() => {
      this.errorMessage.set('Exercises could not be loaded.');
    });
  }

  toggleExercisePicker() {
    this.isChoosingExercise.update((isChoosing) => !isChoosing);
    this.exerciseSearch.set('');
  }

  addExerciseFromTemplate(templateId: number) {
    const template = this.exerciseTemplates().find((candidate) => candidate.id === templateId);
    if (!template) {
      this.errorMessage.set('Choose an exercise from your library.');
      return;
    }

    this.errorMessage.set('');
    const exerciseId = Date.now() + this.nextExerciseId++;
    this.exercises.update((existingExercises) => [
      ...existingExercises,
      {
        id: exerciseId,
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
      },
    ]);
    this.sourceTemplateIds.update((templateIds) => ({
      ...templateIds,
      [exerciseId]: template.id,
    }));
    this.isChoosingExercise.set(false);
    this.exerciseSearch.set('');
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
    const exercise = this.exercises().find((candidate) => candidate.id === exerciseId);
    if (!exercise) return;
    this.updateExercise(exerciseId, {
      trackedMeasurements: updateExerciseMeasurementTracking(exercise, measurement, isTracked),
    });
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

  updateSetMeasurement(
    exerciseId: number,
    measurement: ExerciseMeasurement,
    setIndex: number,
    amount: string,
  ) {
    this.exercises.update((existingExercises) =>
      existingExercises.map((exercise) => {
        if (exercise.id !== exerciseId) return exercise;
        return {
          ...exercise,
          ...updateExerciseMeasurement(exercise, measurement, setIndex, amount),
        };
      }),
    );
  }

  removeExercise(exerciseId: number) {
    this.exercises.update((existingExercises) =>
      existingExercises.filter((exercise) => exercise.id !== exerciseId),
    );
    this.sourceTemplateIds.update((templateIds) => {
      const updatedTemplateIds = { ...templateIds };
      delete updatedTemplateIds[exerciseId];
      return updatedTemplateIds;
    });
  }

  async updateExerciseTemplate(exerciseId: number) {
    const templateId = this.sourceTemplateIds()[exerciseId];
    const exercise = this.exercises().find((candidate) => candidate.id === exerciseId);
    const template = this.exerciseTemplates().find((candidate) => candidate.id === templateId);
    if (!exercise || !template) {
      this.errorMessage.set('The exercise template could not be found.');
      return;
    }

    const changes: NewExerciseTemplate = {
      name: exercise.name.trim(),
      sets: exercise.sets,
      repetitions: [...exercise.repetitions],
      tracksRepetitions: exercise.tracksRepetitions !== false,
      trackedMeasurements: EXERCISE_MEASUREMENTS
        .filter(({ value }) => exerciseTracksMeasurement(exercise, value))
        .map(({ value }) => value),
      measurements: resizeExerciseMeasurements(exercise, exercise.sets),
      type: exercise.type,
      amounts: exercise.type === 'bodyweight'
        ? Array.from({ length: exercise.sets }, () => 0)
        : [...exercise.amounts],
    };
    if (!changes.name) {
      this.errorMessage.set('Enter an exercise name before updating its template.');
      return;
    }
    if (!this.templateHasChanges(template, changes)) return;

    this.errorMessage.set('');
    try {
      await this.workoutDatabase.updateExerciseTemplate(template.id, changes);
    } catch {
      this.errorMessage.set('The exercise template could not be updated. Please try again.');
    }
  }

  canMoveExercise(exerciseId: number, direction: -1 | 1) {
    const exercise = this.exercises().find((candidate) => candidate.id === exerciseId);
    if (!exercise) return false;
    const group = this.exercises().filter((candidate) => candidate.type === exercise.type);
    const groupIndex = group.findIndex((candidate) => candidate.id === exerciseId);
    return groupIndex + direction >= 0 && groupIndex + direction < group.length;
  }

  moveExercise(exerciseId: number, direction: -1 | 1) {
    const reorderedExercises = [...this.exercises()];
    const index = reorderedExercises.findIndex((exercise) => exercise.id === exerciseId);
    if (index < 0) return;
    const type = reorderedExercises[index].type;
    const groupIndices = reorderedExercises
      .map((exercise, exerciseIndex) => exercise.type === type ? exerciseIndex : -1)
      .filter((exerciseIndex) => exerciseIndex !== -1);
    const groupPosition = groupIndices.indexOf(index);
    const targetIndex = groupIndices[groupPosition + direction];
    if (targetIndex === undefined) return;
    [reorderedExercises[index], reorderedExercises[targetIndex]] = [
      reorderedExercises[targetIndex],
      reorderedExercises[index],
    ];
    this.exercises.set(reorderedExercises);
  }

  async save(event: SubmitEvent) {
    event.preventDefault();
    if (this.isSaving()) return;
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
      this.saved.emit();
    } catch (error) {
      this.errorMessage.set(error instanceof DuplicateWorkoutNameError
        ? error.message
        : 'The workout could not be saved. Please try again.');
    } finally {
      this.isSaving.set(false);
    }
  }

  cancel() {
    this.cancelled.emit();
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

  private templateHasChanges(
    template: ExerciseTemplate,
    changes: NewExerciseTemplate,
  ): boolean {
    return template.name !== changes.name
      || template.sets !== changes.sets
      || template.type !== changes.type
      || (template.tracksRepetitions !== false) !== (changes.tracksRepetitions !== false)
      || EXERCISE_MEASUREMENTS.some(({ value }) =>
        exerciseTracksMeasurement(template, value) !== exerciseTracksMeasurement(changes, value)
        || !this.arraysEqual(
          exerciseMeasurementValues(template, value),
          exerciseMeasurementValues(changes, value),
        ),
      )
      || !this.arraysEqual(template.repetitions, changes.repetitions)
      || !this.arraysEqual(template.amounts, changes.amounts);
  }

  private arraysEqual(first: number[], second: number[]): boolean {
    return first.length === second.length
      && first.every((value, index) => value === second[index]);
  }

  private resizeAmounts(amounts: number[], setCount: number): number[] {
    return Array.from({ length: setCount }, (_, index) => amounts[index] ?? amounts[amounts.length - 1] ?? 0);
  }
}
