import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { Home } from './home';
import { WorkoutDatabaseService } from './workout-database.service';

function queryElement<T extends Element>(
  fixture: { nativeElement: unknown },
  selector: string,
): T {
  const element = (fixture.nativeElement as HTMLElement).querySelector<T>(selector);
  if (!element) throw new Error(`Expected element not found: ${selector}`);
  return element;
}

function queryElements<T extends Element>(
  fixture: { nativeElement: unknown },
  selector: string,
): NodeListOf<T> {
  return (fixture.nativeElement as HTMLElement).querySelectorAll<T>(selector);
}

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App, Home],
      providers: [provideRouter(routes)],
    }).compileComponents();

    const workoutDatabase = TestBed.inject(WorkoutDatabaseService);
    workoutDatabase.exerciseTemplates.set([]);
    workoutDatabase.workouts.set([]);
    workoutDatabase.completedWorkouts.set([]);
    workoutDatabase.loadExerciseTemplates = async () => {};
    workoutDatabase.loadWorkouts = async () => {};
    workoutDatabase.loadCompletedWorkouts = async () => {};
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the Ripped name and fitness header', async () => {
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent?.replace(/\s+/g, ' ').trim()).toContain('Ripped Start Workout');
    expect(compiled.querySelector('.app-name')).toBeNull();
    expect(compiled.querySelector('.app-icon')).toBeTruthy();
    expect(compiled.querySelector('h1')?.textContent?.trim()).toBe('Ripped');
    expect(compiled.querySelector('.workout-select')).toBeNull();
    expect(compiled.querySelector('.workout-trend')).toBeTruthy();
    expect(compiled.querySelectorAll<HTMLButtonElement>('.trend-range-selector button').length).toBe(4);
    expect(compiled.querySelector('.trend-empty')).toBeTruthy();
    expect(compiled.querySelector('.trend-chart-scroll')).toBeNull();
    expect(compiled.querySelector('.workout-history')).toBeTruthy();
    expect(compiled.querySelector('.history-empty')?.textContent).toContain('Completed workouts will appear here');
  });

  it('uses a Font Awesome back button to close the change log', () => {
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();

    const changeLogButton = [...queryElements<HTMLButtonElement>(fixture, '.data-tools .data-button')]
      .find((button) => button.textContent?.trim() === 'Change Log');
    changeLogButton?.click();
    fixture.detectChanges();

    const backButton = queryElement<HTMLButtonElement>(fixture, '.change-log-heading button');
    expect(backButton.getAttribute('aria-label')).toBe('Back from change log');
    expect(backButton.querySelector('.fa-arrow-left')).toBeTruthy();

    backButton.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });

  it('reveals the workout selector after starting', () => {
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    queryElement<HTMLButtonElement>(fixture, '.start-workout').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.workout-search-input')).toBeNull();
    expect(fixture.nativeElement.querySelector('.workout-search-empty')?.textContent)
      .toContain('No workouts available');
  });

  it('filters workout choices and starts the selected workout', () => {
    TestBed.inject(WorkoutDatabaseService).workouts.set([
      {
        id: 1,
        name: 'Lower Body',
        exercises: [],
        createdAt: '2026-12-30T00:00:00.000Z',
      },
      {
        id: 2,
        name: 'Upper Body',
        exercises: [],
        createdAt: '2026-12-30T00:00:00.000Z',
      },
    ]);
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    queryElement<HTMLButtonElement>(fixture, '.start-workout').click();
    fixture.detectChanges();

    const searchInput = queryElement<HTMLInputElement>(fixture, '.workout-search-input');
    searchInput.value = 'upper';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const results = queryElements<HTMLButtonElement>(fixture, '.workout-search-option');
    expect(results).toHaveLength(1);
    expect(results[0].textContent?.trim()).toBe('Upper Body');

    results[0].click();
    fixture.detectChanges();
    expect(fixture.componentInstance.selectedWorkoutId()).toBe('2');
    expect(fixture.componentInstance.workoutStartedAt()).not.toBe('');
    expect(fixture.nativeElement.querySelector('#selected-workout-title')?.textContent?.trim())
      .toBe('Upper Body');
    expect(fixture.nativeElement.querySelector('.workout-search-results')).toBeNull();
  });

  it('can complete individual exercises and expand history entries', async () => {
    const workoutDatabase = TestBed.inject(WorkoutDatabaseService);
    workoutDatabase.workouts.set([{
      id: 1,
      name: 'Strength Day',
      exercises: [{
        id: 10,
        name: 'Squats',
        sets: 4,
        repetitions: [12, 10, 8, 6],
        type: 'weight',
        amounts: [20, 20, 22.5, 22.5],
      }],
      createdAt: '2026-12-28T08:00:00.000Z',
    }]);
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    queryElement<HTMLButtonElement>(fixture, '.start-workout').click();
    fixture.detectChanges();

    expect(fixture.componentInstance.workoutStartedAt()).toBe('');
    expect(fixture.nativeElement.querySelector('.workout-status')).toBeNull();
    queryElement<HTMLButtonElement>(fixture, '.workout-search-option').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.workoutStartedAt()).not.toBe('');
    expect(fixture.nativeElement.querySelector('.workout-status')?.textContent).toContain('Workout started at');

    const exerciseSettings = queryElements<HTMLSelectElement>(
      fixture,
      '.active-exercise-settings select',
    );
    expect(exerciseSettings[0].value).toBe('weight');
    expect(exerciseSettings[1].value).toBe('4');
    const repetitionSettings = queryElements<HTMLSelectElement>(
      fixture,
      '.active-set-row select',
    );
    expect(fixture.componentInstance.activeExercises()[0].repetitions).toEqual([12, 10, 8, 6]);
    expect([...repetitionSettings].map((select) => select.value)).toEqual(['12', '10', '8', '6']);
    repetitionSettings[1].value = '5';
    repetitionSettings[1].dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const setButtons = queryElements<HTMLButtonElement>(fixture, '.complete-set');
    setButtons[0].click();
    fixture.detectChanges();
    expect(setButtons[0].disabled).toBe(true);
    expect(setButtons[0].querySelector('.fa-check')).toBeTruthy();
    expect(setButtons[0].getAttribute('aria-label')).toBe('Completed Squats set 1');
    expect(fixture.componentInstance.isExerciseCompleted(10)).toBe(false);
    setButtons[2].click();
    fixture.detectChanges();

    queryElement<HTMLButtonElement>(fixture, '.complete-workout').click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(workoutDatabase.completedWorkouts()[0].completedSets).toEqual([
      { exerciseId: 10, setIndex: 0 },
      { exerciseId: 10, setIndex: 2 },
    ]);
    const historyEntry = queryElement<HTMLDetailsElement>(fixture, '.history-entry');
    expect(historyEntry.querySelector('.history-exercises li span')?.textContent?.trim()).toBe('Squats');
    expect(historyEntry.querySelector('.exercise-prescription')?.textContent?.trim()).toBe('4 sets: 12 / 5 / 8 / 6 reps · 20 / 20 / 22.5 / 22.5 kg');
    expect(historyEntry.querySelector('.history-exercise-status')?.textContent?.trim()).toBe('2 of 4 sets completed');
    expect([...historyEntry.querySelectorAll('.history-set-completion span')].map((set) =>
      set.textContent?.replace(/\s+/g, ' ').trim(),
    )).toEqual([
      'Set 1: Completed',
      'Set 2: Not completed',
      'Set 3: Completed',
      'Set 4: Not completed',
    ]);
  });

  it('opens the Add Workout form from Manage Workouts', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    await TestBed.inject(Router).navigateByUrl('/manage-workouts');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.app-name')).toBeNull();
    queryElement<HTMLButtonElement>(fixture, '.add-workout').click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.create-workout-form-card')).toBeTruthy();
    queryElement<HTMLButtonElement>(fixture, '.add-exercise').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.exercise-template-picker')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('No exercise templates yet.');
  });

  it('renders accessible icon actions for each workout', async () => {
    TestBed.inject(WorkoutDatabaseService).workouts.set([{
      id: 321,
      name: 'Strength Day',
      exercises: [],
      createdAt: '2026-12-30T00:00:00.000Z',
    }]);

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    await TestBed.inject(Router).navigateByUrl('/manage-workouts');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const backButton = queryElement<HTMLButtonElement>(fixture, '.back-button');
    expect(backButton.getAttribute('aria-label')).toBe('Back from Manage Workouts');
    expect(backButton.getAttribute('title')).toBe('Back to home');
    expect(backButton.querySelector('.fa-arrow-left')).toBeTruthy();
    expect(backButton.textContent?.trim()).toBe('');
    const editButton = queryElement<HTMLButtonElement>(fixture, '.edit-button');
    const deleteButton = queryElement<HTMLButtonElement>(fixture, '.delete-button');
    expect(editButton.getAttribute('aria-label')).toBe('Edit Strength Day');
    expect(editButton.querySelector('.fa-pen-to-square')).toBeTruthy();
    expect(editButton.textContent?.trim()).toBe('');
    expect(deleteButton.getAttribute('aria-label')).toBe('Delete Strength Day');
    expect(deleteButton.querySelector('.fa-trash-can')).toBeTruthy();
    expect(deleteButton.textContent?.trim()).toBe('');
  });

  it('shows managed workout exercises in a flat list', async () => {
    TestBed.inject(WorkoutDatabaseService).workouts.set([{
      id: 321,
      name: 'Mixed Day',
      exercises: [
        { id: 10, name: 'Squats', sets: 1, repetitions: [10], type: 'weight', amounts: [20] },
        { id: 11, name: 'Push-Up', sets: 1, repetitions: [10], type: 'bodyweight', amounts: [0] },
      ],
      createdAt: '2026-12-30T00:00:00.000Z',
    }]);
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    await TestBed.inject(Router).navigateByUrl('/manage-workouts');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.workout-exercise-type-panels')).toBeNull();
    expect([...fixture.nativeElement.querySelectorAll('.workout-card ol li')]
      .map((item: Element) => item.textContent?.trim().split(/\s+/)[0]))
      .toEqual(['Squats', 'Push-Up']);
    queryElement<HTMLButtonElement>(fixture, '.edit-button').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.exercise-list .exercise-type-panel')).toBeNull();
    expect([...fixture.nativeElement.querySelectorAll('.exercise-row .exercise-name-row input')]
      .map((input: HTMLInputElement) => input.value))
      .toEqual(['Squats', 'Push-Up']);
  });

  it('prevents creating a workout with an existing name', async () => {
    const workoutDatabase = TestBed.inject(WorkoutDatabaseService);
    workoutDatabase.workouts.set([{
      id: 700,
      name: 'Strength Day',
      exercises: [],
      createdAt: '2026-12-30T00:00:00.000Z',
    }]);
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    await TestBed.inject(Router).navigateByUrl('/manage-workouts');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    queryElement<HTMLButtonElement>(fixture, '.add-workout').click();
    fixture.detectChanges();

    const nameInput = queryElement<HTMLInputElement>(
      fixture,
      '.create-workout-form-card input[aria-label="Workout name"]',
    );
    nameInput.value = ' strength DAY ';
    nameInput.dispatchEvent(new Event('input'));
    queryElement<HTMLButtonElement>(fixture, '.save-workout').click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.form-error')?.textContent?.trim())
      .toBe('A workout with this name already exists.');
    expect(workoutDatabase.workouts()).toHaveLength(1);
  });

  it('prevents renaming a workout to another workout name', async () => {
    const workoutDatabase = TestBed.inject(WorkoutDatabaseService);
    workoutDatabase.workouts.set([
      {
        id: 700,
        name: 'Strength Day',
        exercises: [],
        createdAt: '2026-12-30T00:00:00.000Z',
      },
      {
        id: 701,
        name: 'Recovery Day',
        exercises: [],
        createdAt: '2026-12-29T00:00:00.000Z',
      },
    ]);
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    await TestBed.inject(Router).navigateByUrl('/manage-workouts');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    queryElement<HTMLButtonElement>(fixture, '.edit-button').click();
    fixture.detectChanges();

    const nameInput = queryElement<HTMLInputElement>(fixture, '.edit-workout-form input[type="text"]');
    nameInput.value = ' recovery day ';
    nameInput.dispatchEvent(new Event('input'));
    queryElement<HTMLButtonElement>(fixture, '.edit-workout-form .save-button').click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.form-error')?.textContent?.trim())
      .toBe('A workout with this name already exists.');
    expect(workoutDatabase.workouts().map((workout) => workout.name))
      .toEqual(['Strength Day', 'Recovery Day']);
  });

  it('adds a saved exercise to a workout with copied defaults', async () => {
    const workoutDatabase = TestBed.inject(WorkoutDatabaseService);
    workoutDatabase.exerciseTemplates.set([
      {
        id: 900,
        name: 'Bench press',
        sets: 2,
        repetitions: [8, 10],
        type: 'weight',
        amounts: [20, 25],
        createdAt: '2026-12-30T00:00:00.000Z',
      },
      {
        id: 901,
        name: 'Deadlift',
        sets: 3,
        repetitions: [10, 8, 6],
        type: 'weight',
        amounts: [40, 50, 60],
        createdAt: '2026-12-30T00:00:00.000Z',
      },
    ]);

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    await TestBed.inject(Router).navigateByUrl('/manage-workouts');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    queryElement<HTMLButtonElement>(fixture, '.add-workout').click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.exercise-template-picker')).toBeNull();
    queryElement<HTMLButtonElement>(fixture, '.add-exercise').click();
    fixture.detectChanges();

    const exerciseSearch = queryElement<HTMLInputElement>(
      fixture,
      '.exercise-template-picker input[type="search"]',
    );
    exerciseSearch.value = 'unmatched';
    exerciseSearch.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.exercise-empty')?.textContent?.trim())
      .toBe('No exercises match your search.');

    exerciseSearch.value = 'bENch';
    exerciseSearch.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const matchingExercise = queryElement<HTMLButtonElement>(fixture, '.exercise-template-option');
    expect(matchingExercise.textContent?.trim()).toBe('Bench press');
    expect(queryElements<HTMLButtonElement>(fixture, '.exercise-template-option')).toHaveLength(1);
    matchingExercise.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.exercise-template-picker')).toBeNull();
    expect(queryElement<HTMLElement>(fixture, '.exercise-type-panel summary').textContent?.trim())
      .toBe('Weight');
    expect(queryElement<HTMLButtonElement>(fixture, '.remove-exercise').parentElement)
      .toBe(queryElement<HTMLElement>(fixture, '.exercise-fields'));
    expect(queryElement<HTMLInputElement>(fixture, '.exercise-row .exercise-name-row > input').value)
      .toBe('Bench press');
    const exerciseSettings = queryElements<HTMLSelectElement>(
      fixture,
      '.exercise-row .exercise-fields select',
    );
    expect([...exerciseSettings].map((select) => select.value)).toEqual(['weight', '2', '8', '10']);
    expect([...queryElements<HTMLInputElement>(fixture, '.exercise-row input[type="number"]')]
      .map((input) => input.value)).toEqual(['20', '25']);

    const originalTemplate = workoutDatabase.exerciseTemplates()[0];
    const templateSaveButton = queryElement<HTMLButtonElement>(fixture, '.save-template');
    expect(templateSaveButton.disabled).toBe(false);
    templateSaveButton.click();
    await fixture.whenStable();
    expect(workoutDatabase.exerciseTemplates()[0]).toBe(originalTemplate);

    const repetitionSelect = exerciseSettings[2];
    repetitionSelect.value = '6';
    repetitionSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(workoutDatabase.exerciseTemplates()[0].repetitions).toEqual([8, 10]);

    const exerciseNameInput = queryElement<HTMLInputElement>(
      fixture,
      '.exercise-row .exercise-name-row > input',
    );
    exerciseNameInput.value = 'Incline bench press';
    exerciseNameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    queryElement<HTMLButtonElement>(fixture, '.save-template').click();
    await fixture.whenStable();

    expect(workoutDatabase.exerciseTemplates()[0].name).toBe('Incline bench press');
    expect(workoutDatabase.exerciseTemplates()[0].repetitions).toEqual([6, 10]);
    expect(workoutDatabase.exerciseTemplates()[0].createdAt).toBe(originalTemplate.createdAt);

    queryElement<HTMLButtonElement>(fixture, '.remove-exercise').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.exercise-row')).toBeNull();
    expect(workoutDatabase.exerciseTemplates()).toHaveLength(2);
  });

  it('opens the Manage Exercises page', async () => {
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    await fixture.whenStable();
    await TestBed.inject(Router).navigateByUrl('/');
    fixture.detectChanges();
    await fixture.whenStable();
    compiled.querySelector<HTMLButtonElement>('.manage-exercises')?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(compiled.querySelector('.manage-exercises-page')).toBeTruthy();
    expect(compiled.querySelector('.app-name')).toBeNull();
    const backButton = queryElement<HTMLButtonElement>(fixture, '.back-button');
    expect(backButton.getAttribute('aria-label')).toBe('Back from Manage Exercises');
    expect(backButton.querySelector('.fa-arrow-left')).toBeTruthy();
    expect(backButton.textContent?.trim()).toBe('');
    expect(compiled.querySelector('#manage-exercises-title')?.textContent?.trim())
      .toBe('Manage Exercises');
  });

  it('saves an exercise template with its type and default set values', async () => {
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    await fixture.whenStable();
    await TestBed.inject(Router).navigateByUrl('/');
    fixture.detectChanges();
    await fixture.whenStable();
    compiled.querySelector<HTMLButtonElement>('.manage-exercises')?.click();
    await fixture.whenStable();
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('.add-exercise')?.click();
    fixture.detectChanges();

    const nameInput = compiled.querySelector<HTMLInputElement>('.exercise-form input[type="text"]');
    const typeSelect = compiled.querySelector<HTMLSelectElement>('.exercise-form select');
    if (!nameInput || !typeSelect) {
      throw new Error('Exercise form fields were not rendered.');
    }

    nameInput.value = 'Plank';
    nameInput.dispatchEvent(new Event('input'));
    typeSelect.value = 'time';
    typeSelect.dispatchEvent(new Event('change'));

    const kilogramsCheckbox = queryElement<HTMLInputElement>(
      fixture,
      '.exercise-form input[aria-label="Track kg"]',
    );
    kilogramsCheckbox.checked = false;
    kilogramsCheckbox.dispatchEvent(new Event('change'));
    const speedCheckbox = queryElement<HTMLInputElement>(
      fixture,
      '.exercise-form input[aria-label="Track km/h"]',
    );
    speedCheckbox.checked = true;
    speedCheckbox.dispatchEvent(new Event('change'));
    const minutesCheckbox = queryElement<HTMLInputElement>(
      fixture,
      '.exercise-form input[aria-label="Track min"]',
    );
    minutesCheckbox.checked = true;
    minutesCheckbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const speedInput = queryElement<HTMLInputElement>(fixture, '[aria-label="Set 1 km/h"]');
    speedInput.value = '8.2';
    speedInput.dispatchEvent(new Event('input'));
    const minutesInput = queryElement<HTMLInputElement>(fixture, '[aria-label="Set 1 min"]');
    minutesInput.value = '1.5';
    minutesInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(compiled.querySelector('.exercise-form')?.textContent).toContain('km/h');
    expect(compiled.querySelector('.exercise-form')?.textContent).toContain('min');

    compiled.querySelector<HTMLButtonElement>('.save-button')?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    const exerciseTemplate = TestBed.inject(WorkoutDatabaseService).exerciseTemplates()[0];
    expect(exerciseTemplate.name).toBe('Plank');
    expect(exerciseTemplate.type).toBe('time');
    expect(exerciseTemplate.sets).toBe(1);
    expect(exerciseTemplate.repetitions).toEqual([10]);
    expect(exerciseTemplate.trackedMeasurements).toEqual(['km/h', 'min']);
    expect(exerciseTemplate.measurements?.['km/h']).toEqual([8.2]);
    expect(exerciseTemplate.measurements?.min).toEqual([1.5]);
    expect(exerciseTemplate.amounts[0]).toBe(1.5);
    expect(compiled.querySelector('.exercise-template-card h3')?.textContent?.trim()).toBe('Plank');
  });

  it('saves bodyweight exercise templates without an amount field', async () => {
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    await fixture.whenStable();
    await TestBed.inject(Router).navigateByUrl('/');
    fixture.detectChanges();
    await fixture.whenStable();
    queryElement<HTMLButtonElement>(fixture, '.manage-exercises').click();
    await fixture.whenStable();
    fixture.detectChanges();
    queryElement<HTMLButtonElement>(fixture, '.add-exercise').click();
    fixture.detectChanges();

    const nameInput = queryElement<HTMLInputElement>(fixture, '.exercise-form input[type="text"]');
    nameInput.value = 'Push-ups';
    nameInput.dispatchEvent(new Event('input'));

    const typeSelect = queryElement<HTMLSelectElement>(fixture, '.exercise-form select');
    expect([...typeSelect.options].map((option) => option.textContent?.trim())).toContain('Bodyweight');
    typeSelect.value = 'bodyweight';
    typeSelect.dispatchEvent(new Event('change'));
    const kilogramsCheckbox = queryElement<HTMLInputElement>(
      fixture,
      '.exercise-form input[aria-label="Track kg"]',
    );
    kilogramsCheckbox.checked = false;
    kilogramsCheckbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(compiled.querySelector('.exercise-form input[type="number"]')).toBeNull();

    queryElement<HTMLButtonElement>(fixture, '.save-button').click();
    await fixture.whenStable();
    fixture.detectChanges();

    const exerciseTemplate = TestBed.inject(WorkoutDatabaseService).exerciseTemplates()[0];
    expect(exerciseTemplate.type).toBe('bodyweight');
    expect(exerciseTemplate.amounts).toEqual([0]);
    expect(compiled.querySelector('.exercise-type-panel summary')?.textContent?.trim()).toBe('Bodyweight');
  });

  it('saves exercise templates without repetition tracking', async () => {
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    await fixture.whenStable();
    await TestBed.inject(Router).navigateByUrl('/manage-exercises');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    queryElement<HTMLButtonElement>(fixture, '.add-exercise').click();
    fixture.detectChanges();

    const nameInput = queryElement<HTMLInputElement>(fixture, '.exercise-form input[type="text"]');
    nameInput.value = 'Easy Run';
    nameInput.dispatchEvent(new Event('input'));
    const repetitionCheckbox = queryElement<HTMLInputElement>(
      fixture,
      '.exercise-form input[aria-label="Track repetitions"]',
    );
    expect(repetitionCheckbox.checked).toBe(true);
    repetitionCheckbox.checked = false;
    repetitionCheckbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(compiled.querySelector('.exercise-form [aria-label="Set 1 repetitions"]')).toBeNull();
    queryElement<HTMLButtonElement>(fixture, '.exercise-form .save-button').click();
    await fixture.whenStable();
    fixture.detectChanges();

    const template = TestBed.inject(WorkoutDatabaseService).exerciseTemplates()[0];
    expect(template.tracksRepetitions).toBe(false);
    expect(compiled.querySelector('.exercise-template-card p')?.textContent).not.toContain('reps');
  });

  it('keeps repetition tracking disabled through workout completion and history', async () => {
    const workoutDatabase = TestBed.inject(WorkoutDatabaseService);
    workoutDatabase.workouts.set([{
      id: 8,
      name: 'Easy Run',
      exercises: [{
        id: 81,
        name: 'Treadmill',
        sets: 1,
        repetitions: [10],
        tracksRepetitions: false,
        type: 'time',
        amounts: [15],
      }],
      createdAt: '2026-12-30T00:00:00.000Z',
    }]);
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    queryElement<HTMLButtonElement>(fixture, '.start-workout').click();
    fixture.detectChanges();
    queryElement<HTMLButtonElement>(fixture, '.workout-search-option').click();
    fixture.detectChanges();

    expect(
      queryElement<HTMLInputElement>(fixture, '[aria-label="Track repetitions for Treadmill"]').checked,
    ).toBe(false);
    expect(fixture.nativeElement.querySelector('[aria-label="Treadmill set 1 repetitions"]'))
      .toBeNull();
    const speedCheckbox = queryElement<HTMLInputElement>(
      fixture,
      '[aria-label="Track km/h for Treadmill"]',
    );
    speedCheckbox.checked = true;
    speedCheckbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const speedInput = queryElement<HTMLInputElement>(
      fixture,
      '[aria-label="Treadmill set 1 km/h"]',
    );
    speedInput.value = '8.2';
    speedInput.dispatchEvent(new Event('input'));
    queryElement<HTMLButtonElement>(fixture, '.complete-set').click();
    fixture.detectChanges();
    queryElement<HTMLButtonElement>(fixture, '.complete-workout').click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(workoutDatabase.completedWorkouts()[0].exercises[0].tracksRepetitions).toBe(false);
    expect(workoutDatabase.completedWorkouts()[0].exercises[0].trackedMeasurements)
      .toEqual(['km/h', 'min']);
    expect(workoutDatabase.completedWorkouts()[0].exercises[0].measurements?.['km/h'])
      .toEqual([8.2]);
    const prescription = queryElement<HTMLElement>(fixture, '.exercise-prescription').textContent;
    expect(prescription).not.toContain('reps');
    expect(prescription).toContain('8.2 km/h');
  });

  it('edits an exercise template with accessible Font Awesome actions', async () => {
    const workoutDatabase = TestBed.inject(WorkoutDatabaseService);
    const template = {
      id: 456,
      name: 'Bench Press',
      sets: 2,
      repetitions: [8, 10],
      type: 'weight' as const,
      amounts: [20, 25],
      createdAt: '2026-12-30T00:00:00.000Z',
    };
    workoutDatabase.exerciseTemplates.set([template, {
      ...template,
      id: 457,
      name: 'Plank',
      type: 'time',
      amounts: [1],
    }]);

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    await TestBed.inject(Router).navigateByUrl('/manage-exercises');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect([...fixture.nativeElement.querySelectorAll('.exercise-template-list .exercise-type-panel summary')]
      .map((summary: Element) => summary.textContent?.trim()))
      .toEqual(['Weight', 'Time']);
    const editButton = queryElement<HTMLButtonElement>(fixture, '.edit-exercise');
    const deleteButton = queryElement<HTMLButtonElement>(fixture, '.delete-exercise');
    expect(editButton.getAttribute('aria-label')).toBe('Edit Bench Press');
    expect(editButton.querySelector('.fa-pen-to-square')).toBeTruthy();
    expect(deleteButton.getAttribute('aria-label')).toBe('Delete Bench Press');
    expect(deleteButton.querySelector('.fa-trash-can')).toBeTruthy();

    editButton.click();
    fixture.detectChanges();
    const nameInput = queryElement<HTMLInputElement>(fixture, '.exercise-form input[type="text"]');
    nameInput.value = 'Incline Press';
    nameInput.dispatchEvent(new Event('input'));
    queryElement<HTMLButtonElement>(fixture, '.exercise-form .save-button').click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(workoutDatabase.exerciseTemplates()[0].name).toBe('Incline Press');
    expect(workoutDatabase.exerciseTemplates()[0].createdAt).toBe(template.createdAt);
  });

  it('deletes an exercise template after confirmation', async () => {
    const workoutDatabase = TestBed.inject(WorkoutDatabaseService);
    const template = {
      id: 321,
      name: 'Old exercise',
      sets: 1,
      repetitions: [10],
      type: 'bodyweight' as const,
      amounts: [0],
      createdAt: '2026-12-30T00:00:00.000Z',
    };
    workoutDatabase.exerciseTemplates.set([template]);

    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    await fixture.whenStable();
    await TestBed.inject(Router).navigateByUrl('/manage-exercises');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      queryElement<HTMLButtonElement>(fixture, '.delete-exercise').click();
      await fixture.whenStable();
      fixture.detectChanges();
    } finally {
      window.confirm = originalConfirm;
    }

    expect(workoutDatabase.exerciseTemplates()).toEqual([]);
    expect(compiled.querySelector('.empty-exercises')?.textContent).toContain('No exercises');
  });

  it('opens workout selection without starting a workout', () => {
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    const button = queryElement<HTMLButtonElement>(fixture, '.start-workout');

    button.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.workoutStartedAt()).toBe('');
    expect(fixture.nativeElement.querySelector('.workout-search-input')).toBeNull();
    expect(fixture.nativeElement.querySelector('.workout-search-empty')?.textContent)
      .toContain('No workouts available');
    expect(fixture.nativeElement.querySelector('.workout-status')).toBeNull();
  });

  it('groups active workout exercises in collapsible panels by type', () => {
    TestBed.inject(WorkoutDatabaseService).workouts.set([{
      id: 1,
      name: 'Mixed Workout',
      exercises: [
        { id: 10, name: 'Squats', sets: 1, repetitions: [10], type: 'weight', amounts: [20] },
        { id: 11, name: 'Plank', sets: 1, repetitions: [10], type: 'time', amounts: [1] },
        { id: 12, name: 'Push-Up', sets: 1, repetitions: [10], type: 'bodyweight', amounts: [0] },
      ],
      createdAt: '2026-12-28T08:00:00.000Z',
    }]);
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    queryElement<HTMLButtonElement>(fixture, '.start-workout').click();
    fixture.detectChanges();
    queryElement<HTMLButtonElement>(fixture, '.workout-search-option').click();
    fixture.detectChanges();

    const panels = queryElements<HTMLDetailsElement>(fixture, '.exercise-type-panel');
    expect([...panels].map((panel) => panel.querySelector('summary')?.textContent?.trim()))
      .toEqual(['Weight', 'Time', 'Bodyweight']);
    expect([...fixture.nativeElement.querySelectorAll('.selected-exercises .exercise-name')]
      .map((name: Element) => name.textContent?.trim()))
      .toEqual(['Squats', 'Plank', 'Push-Up']);

    const pushUpType = queryElement<HTMLSelectElement>(fixture, '[aria-label="Push-Up exercise type"]');
    pushUpType.value = 'weight';
    pushUpType.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect([...fixture.nativeElement.querySelectorAll('.exercise-type-panel summary')]
      .map((summary: Element) => summary.textContent?.trim()))
      .toEqual(['Weight', 'Time']);

    const updatedWeightPanel = queryElement<HTMLDetailsElement>(fixture, '.exercise-type-panel');
    expect(updatedWeightPanel.querySelectorAll('.exercise-name')).toHaveLength(2);
    updatedWeightPanel.querySelector('summary')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(updatedWeightPanel.open).toBe(false);
    updatedWeightPanel.querySelector('summary')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(updatedWeightPanel.open).toBe(true);
  });

  it.skip('places backup controls before the weight-entry history', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const dataTools = compiled.querySelector('.data-tools');
    const history = compiled.querySelector('.history');

    expect(dataTools).toBeTruthy();
    expect(history).toBeTruthy();
    expect(dataTools!.compareDocumentPosition(history!)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it.skip('renders consistent import and export controls', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const exportButton = compiled.querySelector<HTMLButtonElement>('.data-tools .data-button');
    const importButton = compiled.querySelector<HTMLLabelElement>('.data-tools label.data-button.import');

    expect(exportButton?.textContent?.trim()).toBe('Export data');
    expect(importButton?.textContent?.trim()).toBe('Import data');
    expect(importButton?.querySelector('input[type="file"]')).toBeTruthy();
  });

  it.skip('shows the change log when requested', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const changeLogButton = [...compiled.querySelectorAll<HTMLButtonElement>('.data-tools .data-button')]
      .find((button) => button.textContent?.trim() === 'Change Log');

    changeLogButton?.click();
    fixture.detectChanges();

    expect(compiled.querySelector('[role="dialog"]')).toBeTruthy();
    expect(compiled.querySelector('.change-log-release')?.textContent).toContain('v1.3.3');
  });
});
