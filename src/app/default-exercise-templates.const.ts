import type { NewExerciseTemplate } from './workout-database.service';

export const DEFAULT_EXERCISE_TEMPLATES: NewExerciseTemplate[] = [
  { name: 'Push-Up', sets: 3, repetitions: [10, 10, 10], type: 'bodyweight', amounts: [0, 0, 0] },
  { name: 'Bodyweight Squat', sets: 3, repetitions: [10, 10, 10], type: 'bodyweight', amounts: [0, 0, 0] },
  { name: 'Reverse Lunge', sets: 3, repetitions: [10, 10, 10], type: 'bodyweight', amounts: [0, 0, 0] },
  { name: 'Glute Bridge', sets: 3, repetitions: [10, 10, 10], type: 'bodyweight', amounts: [0, 0, 0] },
  { name: 'Pull-Up', sets: 3, repetitions: [10, 10, 10], type: 'bodyweight', amounts: [0, 0, 0] },
  { name: 'Kettlebell Swing', sets: 3, repetitions: [10, 10, 10], type: 'weight', amounts: [0, 0, 0] },
  { name: 'Kettlebell Goblet Squat', sets: 3, repetitions: [10, 10, 10], type: 'weight', amounts: [0, 0, 0] },
  { name: 'Kettlebell Deadlift', sets: 3, repetitions: [10, 10, 10], type: 'weight', amounts: [0, 0, 0] },
  { name: 'Kettlebell Overhead Press', sets: 3, repetitions: [10, 10, 10], type: 'weight', amounts: [0, 0, 0] },
  { name: 'Kettlebell Bent-Over Row', sets: 3, repetitions: [10, 10, 10], type: 'weight', amounts: [0, 0, 0] },
  { name: 'Dumbbell Bench Press', sets: 3, repetitions: [10, 10, 10], type: 'weight', amounts: [0, 0, 0] },
  { name: 'Dumbbell Shoulder Press', sets: 3, repetitions: [10, 10, 10], type: 'weight', amounts: [0, 0, 0] },
  { name: 'Dumbbell Bent-Over Row', sets: 3, repetitions: [10, 10, 10], type: 'weight', amounts: [0, 0, 0] },
  { name: 'Dumbbell Romanian Deadlift', sets: 3, repetitions: [10, 10, 10], type: 'weight', amounts: [0, 0, 0] },
  { name: 'Dumbbell Biceps Curl', sets: 3, repetitions: [10, 10, 10], type: 'weight', amounts: [0, 0, 0] },
];
