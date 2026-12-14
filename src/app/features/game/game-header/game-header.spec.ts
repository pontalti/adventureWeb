import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { GameStatus } from '../../../core/models/game';
import { GameHeader } from './game-header';

describe('GameHeader', () => {
  let fixture: ComponentFixture<GameHeader>;
  let element: HTMLElement;

  async function render(
    health: number,
    status: GameStatus = 'IN_PROGRESS',
    saved = false,
  ): Promise<void> {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(GameHeader);
    fixture.componentRef.setInput('bookTitle', 'The Lost Temple');
    fixture.componentRef.setInput('health', health);
    fixture.componentRef.setInput('status', status);
    fixture.componentRef.setInput('saved', saved);
    await fixture.whenStable();
    element = fixture.nativeElement as HTMLElement;
  }

  function meter(): HTMLElement {
    const found = element.querySelector<HTMLElement>('[role=meter]');
    if (!found) throw new Error('health meter not found');
    return found;
  }

  function pauseButton(): HTMLButtonElement {
    const found = element.querySelector<HTMLButtonElement>('button[aria-label="Pause the game"]');
    if (!found) throw new Error('pause button not found');
    return found;
  }

  it('shows the book and the health out of the initial points', async () => {
    await render(6);

    expect(element.textContent).toContain('The Lost Temple');
    expect(meter().textContent).toContain('6 / 10');
    expect(meter().getAttribute('aria-valuenow')).toBe('6');
    expect(meter().classList).not.toContain('health--low');
  });

  it('stretches the scale when health goes beyond the initial points', async () => {
    await render(13);

    expect(meter().textContent).toContain('13 / 13');
  });

  it('flags low health', async () => {
    await render(3);

    expect(meter().classList).toContain('health--low');
  });

  it('asks to pause', async () => {
    await render(10);
    let requested = 0;
    fixture.componentInstance.pauseRequested.subscribe(() => requested++);

    pauseButton().click();

    expect(requested).toBe(1);
  });

  it('cannot pause a finished game', async () => {
    await render(0, 'DEAD');

    expect(pauseButton().disabled).toBe(true);
  });

  it('asks to save', async () => {
    await render(10);
    let requested = 0;
    fixture.componentInstance.saveRequested.subscribe(() => requested++);

    element.querySelector<HTMLButtonElement>('button[aria-label="Save progress"]')?.click();

    expect(requested).toBe(1);
  });

  it('shows that the game is saved', async () => {
    await render(10, 'IN_PROGRESS', true);

    expect(element.querySelector('button[aria-label="Save progress"]')).toBeNull();
    expect(element.querySelector('.game-header__saved')?.textContent).toContain('Saved');
  });
});
