import { expect, type Page } from '@playwright/test';
import { workboardLocators } from '../../locators/workboard.locators';

/**
 * First Kanban column that is neither the current status nor an excluded column.
 * Used so a drag always lands on a column with a different status.
 */
export function pickTargetColumn(columns: string[], current: string, excluded: string[] = []): string {
  const target = columns.find((c) => c !== current && !excluded.includes(c));
  if (!target) throw new Error(`No drop column left: current "${current}", excluded ${excluded.join(', ')}`);
  return target;
}

export class WorkboardPage {
  private readonly locators;

  constructor(private readonly page: Page) {
    this.locators = workboardLocators(page);
  }

  async open(): Promise<void> {
    await this.page.goto('/workboard');
    await expect(this.locators.heading).toBeVisible();
    await expect(this.locators.columnHeadings.first()).toBeVisible();
  }

  /** Column names as shown on the board, in display order. */
  async columnNames(): Promise<string[]> {
    const names = (await this.locators.columnHeadings.allTextContents()).map((t) => t.trim()).filter(Boolean);
    if (names.length < 2) throw new Error(`Expected at least two Kanban columns, found ${names.length}`);
    return names;
  }

  /** The search box is a picker: type the key, let the results load, then close the list. */
  async search(key: string): Promise<void> {
    if (!key) throw new Error('Cannot search the Workboard without an item key');
    await this.locators.search.fill(key);
    await expect(this.page.getByText('Searching...')).toBeHidden();
    await this.page.keyboard.press('Escape');
    await expect(this.locators.card(key)).toBeVisible();
  }

  /** Name of the Kanban column that holds the card for this key, or null if none is found. */
  async columnOf(key: string): Promise<string | null> {
    const names = await this.columnNames();
    return this.page.evaluate(
      ({ k, names }) => {
        const cards = [...document.querySelectorAll('button, [role="button"]')].filter(
          (b) => (b.textContent ?? '').includes(k) && b.querySelector('h4'),
        );
        for (const card of cards) {
          let el: HTMLElement | null = card.parentElement;
          while (el) {
            const heading = [...el.querySelectorAll('h3')].find((h) => names.includes((h.textContent ?? '').trim()));
            if (heading) return (heading.textContent ?? '').trim();
            el = el.parentElement;
          }
        }
        return null;
      },
      { k: key, names },
    );
  }

  /**
   * Drags the card onto the named column with the mouse. The cards are dnd-kit sortable items,
   * so the drag starts with a small sideways move to get past the activation distance.
   */
  async dragTo(key: string, columnName: string): Promise<void> {
    const source = this.locators.sortableCard(key);
    const target = this.locators.dropArea(columnName);

    const sourceBox = await source.boundingBox();
    const targetBox = await target.boundingBox();
    if (!sourceBox || !targetBox) {
      throw new Error(`Source card ${key} or the ${columnName} drop area is not visible`);
    }

    const startX = sourceBox.x + sourceBox.width / 2;
    const startY = sourceBox.y + sourceBox.height / 2;
    await this.page.mouse.move(startX, startY);
    await this.page.mouse.down();
    await this.page.mouse.move(startX + 20, startY, { steps: 5 });
    await this.page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + Math.min(120, targetBox.height / 2), {
      steps: 20,
    });
    await this.page.mouse.up();
  }

  /**
   * Drags the card to the column and returns true only if the card is now in that column.
   * Returns false instead of throwing, so the caller can try another column.
   */
  async moveCardTo(key: string, columnName: string): Promise<boolean> {
    await this.dragTo(key, columnName);
    try {
      await expect.poll(() => this.columnOf(key), { timeout: 8000 }).toBe(columnName);
      return true;
    } catch {
      return false;
    }
  }

  /** Clicks the item's key on its card, which opens the action item detail view. */
  async openItem(key: string): Promise<void> {
    await this.locators.card(key).getByText(key, { exact: true }).click();
    await this.page.waitForURL(/\/action-items\/[^/?]+/);
  }
}
