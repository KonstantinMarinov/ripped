import { Routes } from '@angular/router';
import { Home } from './home';
import { ManageExercises } from './manage-exercises';
import { ManageWorkouts } from './manage-workouts';

export const routes: Routes = [
  { path: '', component: Home, pathMatch: 'full' },
  { path: 'manage-workouts', component: ManageWorkouts },
  { path: 'manage-exercises', component: ManageExercises },
];
