import type { Locator } from '@playwright/test';

/**
 * Reads and clicks table data. Works with any <table> or grid of rows.
 * Pass the table locator, plus a row selector if the rows are not `tbody tr`.
 */
export class TableActions {
  constructor(private readonly rowSelector = 'tbody tr') {}

  rows(table: Locator): Locator {
    return table.locator(this.rowSelector);
  }

  /** Index (0-based) of the first row whose text contains `text`, or -1 if none. */
  async findRowIndex(table: Locator, text: string): Promise<number> {
    const texts = await this.rows(table).allTextContents();
    return texts.findIndex((t) => t.includes(text));
  }

  /** Text of one cell, by 0-based row and column index. */
  cellText(table: Locator, rowIndex: number, columnIndex: number): Promise<string> {
    return this.rows(table).nth(rowIndex).locator('td, [role="cell"]').nth(columnIndex).innerText();
  }

  /** Clicks a cell of the row that contains `rowText`. */
  async clickCellInRow(table: Locator, rowText: string, columnIndex: number): Promise<void> {
    const index = await this.findRowIndex(table, rowText);
    if (index < 0) throw new Error(`No row contains "${rowText}"`);
    await this.rows(table).nth(index).locator('td, [role="cell"]').nth(columnIndex).click();
  }

  async rowCount(table: Locator): Promise<number> {
    return this.rows(table).count();
  }

  async nextPage(nextButton: Locator): Promise<void> {
    await nextButton.click();
    await nextButton.page().waitForLoadState("domcontentloaded");
  }
}
