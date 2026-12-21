import type { Dialog, Page } from '@playwright/test';

/**
 * Handles JavaScript alert, confirm and prompt dialogs.
 * Register the handler before the action that opens the dialog, then run that action.
 */
export class AlertActions {
  constructor(private readonly page: Page) {}

  /** Accepts the next dialog. For a prompt, `promptText` is typed in first. Returns the dialog message. */
  async acceptNext(promptText?: string): Promise<string> {
    return this.handleNext((dialog) => dialog.accept(promptText));
  }

  /** Dismisses (cancels) the next dialog. Returns the dialog message. */
  async dismissNext(): Promise<string> {
    return this.handleNext((dialog) => dialog.dismiss());
  }

  private handleNext(respond: (dialog: Dialog) => Promise<void>): Promise<string> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.page.off('dialog', onDialog);
        reject(new Error('No dialog appeared within 10 seconds'));
      }, 10_000);
      const onDialog = async (dialog: Dialog) => {
        clearTimeout(timer);
        try {
          await respond(dialog);
          resolve(dialog.message());
        } catch (err) {
          reject(err);
        }
      };
      this.page.once('dialog', onDialog);
    });
  }
}
