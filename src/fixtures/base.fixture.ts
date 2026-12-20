import { test as base } from '@playwright/test';
import { LoginPage } from '../pages/login/LoginPage';
import { DashboardPage } from '../pages/dashboard/DashboardPage';
import { UsersPage } from '../pages/users/UsersPage';
import { ProfilePage } from '../pages/profile/ProfilePage';

type PageFixtures = {
  loginPage: LoginPage;
  dashboardPage: DashboardPage;
  usersPage: UsersPage;
  profilePage: ProfilePage;
};

export const test = base.extend<PageFixtures>({
  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  dashboardPage: async ({ page }, use) => use(new DashboardPage(page)),
  usersPage: async ({ page }, use) => use(new UsersPage(page)),
  profilePage: async ({ page }, use) => use(new ProfilePage(page)),
});

export { expect } from '@playwright/test';
