import type { NewWorkout } from './workout-database.service';

export const DEFAULT_WORKOUT: NewWorkout = {
  name: 'Basic Workout',
  exercises: [
    { id: 1, name: 'Push-Up', sets: 3, repetitions: [10, 10, 10], type: 'bodyweight', amounts: [0, 0, 0] },
    { id: 2, name: 'Kettlebell Swing', sets: 3, repetitions: [10, 10, 10], type: 'weight', amounts: [5, 5, 5] },
    { id: 3, name: 'Dumbbell Biceps Curl', sets: 3, repetitions: [10, 10, 10], type: 'weight', amounts: [3, 3, 3] },
  ],
};
