import { Routes } from '@angular/router';
import { CreateWorkout } from './create-workout';
import { Home } from './home';
import { ManageWorkouts } from './manage-workouts';

export const routes: Routes = [
  { path: '', component: Home, pathMatch: 'full' },
  { path: 'create-workout', component: CreateWorkout },
  { path: 'manage-workouts', component: ManageWorkouts },
];
