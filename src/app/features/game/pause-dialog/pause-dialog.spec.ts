import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

import { PauseDialog } from './pause-dialog';

describe('PauseDialog', () => {
  const close = vi.fn();

  beforeEach(() => close.mockClear());

  async function render(saved = false): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      imports: [PauseDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { bookTitle: 'The Lost Temple', saved } },
        { provide: MatDialogRef, useValue: { close } },
      ],
    });
    const fixture = TestBed.createComponent(PauseDialog);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  function button(element: HTMLElement, label: string): HTMLButtonElement {
    const found = Array.from(element.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(label),
    );
    if (!found) throw new Error(`button "${label}" not found`);
    return found;
  }

  it('names the paused book', async () => {
    const element = await render();

    expect(element.textContent).toContain('The Lost Temple');
  });

  it('closes with "resume"', async () => {
    const element = await render();

    button(element, 'Resume').click();

    expect(close).toHaveBeenCalledWith('resume');
  });

  it('offers to save an unsaved game on the way out', async () => {
    const element = await render(false);

    button(element, 'Save & quit').click();

    expect(close).toHaveBeenCalledWith('save-and-quit');
  });

  it('quits an unsaved game without saving', async () => {
    const element = await render(false);

    button(element, 'Quit without saving').click();

    expect(close).toHaveBeenCalledWith('quit');
  });

  it('just quits a saved game', async () => {
    const element = await render(true);

    expect(element.textContent).not.toContain('Save & quit');
    button(element, 'Quit to library').click();

    expect(close).toHaveBeenCalledWith('quit');
  });
});
