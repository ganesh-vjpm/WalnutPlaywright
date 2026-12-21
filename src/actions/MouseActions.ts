import type { Locator, Page } from '@playwright/test';

/** Mouse operations: hover, clicks and drag. */
export class MouseActions {
  constructor(private readonly page: Page) {}

  async hover(locator: Locator): Promise<void> {
    await locator.hover();
  }

  async doubleClick(locator: Locator): Promise<void> {
    await locator.dblclick();
  }

  async rightClick(locator: Locator): Promise<void> {
    await locator.click({ button: 'right' });
  }

  /** Drag and drop between two elements, using Playwright's drag support. */
  async dragAndDrop(source: Locator, target: Locator): Promise<void> {
    await source.dragTo(target);
  }

  /**
   * Drag with raw mouse movement, for libraries that ignore a single jump.
   * The drag starts with a small sideways move so the library registers the grab.
   */
  async dragWithMouse(source: Locator, target: Locator, steps = 20): Promise<void> {
    const from = await source.boundingBox();
    const to = await target.boundingBox();
    if (!from || !to) throw new Error('Drag source or target is not visible');

    const startX = from.x + from.width / 2;
    const startY = from.y + from.height / 2;
    await this.page.mouse.move(startX, startY);
    await this.page.mouse.down();
    await this.page.mouse.move(startX + 20, startY, { steps: 5 });
    await this.page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps });
    await this.page.mouse.up();
  }

  async clickAt(x: number, y: number): Promise<void> {
    await this.page.mouse.click(x, y);
  }

  async moveTo(x: number, y: number): Promise<void> {
    await this.page.mouse.move(x, y);
  }
}
