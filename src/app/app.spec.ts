import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { Home } from './home';
import { WorkoutDatabaseService } from './workout-database.service';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App, Home],
      providers: [provideRouter(routes)],
    }).compileComponents();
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
    expect(compiled.querySelector('.trend-chart')?.getAttribute('viewBox')).toBe('0 0 100 100');
    expect(compiled.querySelector('.trend-chart-scroll')).toBeNull();
    expect(compiled.querySelector('.workout-history')).toBeTruthy();
    expect(compiled.querySelector('.history-empty')?.textContent).toContain('Completed workouts will appear here');
  });

  it('reveals the workout selector after starting', () => {
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    fixture.nativeElement.querySelector<HTMLButtonElement>('.start-workout')?.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.selected-workout .workout-select')).toBeTruthy();
    const options = [...fixture.nativeElement.querySelectorAll<HTMLOptionElement>('.workout-select option')]
      .map((option) => ({ value: option.value, label: option.textContent?.trim() }));

    expect(options).toEqual([
      { value: '', label: 'Select Workout' },
      { value: 'freeform', label: 'Freeform' },
    ]);
  });

  it('shows the selected workout, allows completion, and adds it to history', async () => {
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    fixture.nativeElement.querySelector<HTMLButtonElement>('.start-workout')?.click();
    fixture.detectChanges();

    const workoutSelect = fixture.nativeElement.querySelector<HTMLSelectElement>('.workout-select');
    workoutSelect.value = 'freeform';
    workoutSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.selected-workout h2')?.textContent?.trim()).toBe('Freeform');
    expect(fixture.nativeElement.querySelector<HTMLButtonElement>('.complete-workout')).toBeTruthy();

    fixture.nativeElement.querySelector<HTMLButtonElement>('.complete-workout')?.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.workout-select')).toBeNull();
    expect(fixture.nativeElement.querySelector('.selected-workout')).toBeNull();
    expect(fixture.nativeElement.querySelector('.history-entry h3')?.textContent?.trim()).toBe('Freeform');
    expect(fixture.nativeElement.querySelector('.trend-chart')).toBeTruthy();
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
    fixture.nativeElement.querySelector<HTMLButtonElement>('.start-workout')?.click();
    fixture.detectChanges();

    const workoutSelect = fixture.nativeElement.querySelector<HTMLSelectElement>('.workout-select');
    workoutSelect.value = '1';
    workoutSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const exerciseSettings = fixture.nativeElement.querySelectorAll<HTMLSelectElement>(
      '.active-exercise-settings select',
    );
    expect(exerciseSettings[0].value).toBe('weight');
    expect(exerciseSettings[1].value).toBe('4');
    const repetitionSettings = fixture.nativeElement.querySelectorAll<HTMLSelectElement>(
      '.active-set-row select',
    );
    expect([...repetitionSettings].map((select) => select.value)).toEqual(['12', '10', '8', '6']);
    repetitionSettings[1].value = '5';
    repetitionSettings[1].dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const exerciseButton = fixture.nativeElement.querySelector<HTMLButtonElement>('.complete-exercise');
    exerciseButton?.click();
    fixture.detectChanges();
    expect(exerciseButton?.disabled).toBe(true);
    expect(exerciseButton?.textContent?.trim()).toBe('Completed');

    fixture.nativeElement.querySelector<HTMLButtonElement>('.complete-workout')?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    const historyEntry = fixture.nativeElement.querySelector<HTMLDetailsElement>('.history-entry');
    expect(historyEntry).toBeTruthy();
    expect(historyEntry.querySelector('.history-exercises li span')?.textContent?.trim()).toBe('Squats');
    expect(historyEntry.querySelector('.exercise-prescription')?.textContent?.trim()).toBe('4 sets: 12 / 5 / 8 / 6 reps · 20 / 20 / 22.5 / 22.5 kg');
    expect(historyEntry.querySelector('.history-exercise-status')?.textContent?.trim()).toBe('Completed');
  });

  it('opens the Create Workout page', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    fixture.nativeElement.querySelector<HTMLButtonElement>('.create-workout')?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.create-workout-page')).toBeTruthy();
  });

  it('starts a new workout when the button is clicked', () => {
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector<HTMLButtonElement>('.start-workout');

    button.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.workoutStartedAt()).not.toBe('');
    expect(fixture.nativeElement.querySelector('.workout-status')?.textContent).toContain('Workout started at');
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
    expect(compiled.querySelector('.change-log-release')?.textContent).toContain('v1.0.3');
  });
});
