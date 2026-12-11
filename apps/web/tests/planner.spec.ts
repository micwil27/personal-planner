import { expect, test } from "@playwright/test";

const lists = [
  { id: 1, name: "Home" },
  { id: 2, name: "Errands" },
];

const tidyTask = {
  id: 1,
  listId: 1,
  title: "Tidy desk",
  description: null,
  completed: false,
  dueAt: null,
};

test.beforeEach(async ({ page }) => {
  // Any API call that the scenario does not mock should never reach the database.
  await page.route("**/api/**", (route) => route.abort());
  await page.route("**/api/auth/session", (route) =>
    route.fulfill({ json: { id: 1, displayName: "Planner tester", email: "planner@example.test" } }),
  );
  await page.route("**/api/task-lists", (route) =>
    route.fulfill({ json: lists }),
  );
});

test("keeps the edit draft after a failed save and saves it on retry", async ({ page }) => {
  await page.route("**/api/tasks?listId=1", (route) =>
    route.fulfill({ json: [tidyTask] }),
  );

  const newTitle = "Tidy the whole desk";
  const notes = "Sort the papers first";
  const submitted: unknown[] = [];
  await page.route("**/api/tasks/1", async (route) => {
    expect(route.request().method()).toBe("PATCH");
    submitted.push(route.request().postDataJSON());
    if (submitted.length === 1) {
      await route.fulfill({ status: 503, json: { message: "Try again" } });
    } else {
      await route.fulfill({ json: { ...tidyTask, title: newTitle, description: notes } });
    }
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.getByRole("button", { name: "Edit Tidy desk", exact: true }).click();
  await page.getByLabel("Task title").fill(newTitle);
  await page.getByRole("textbox", { name: /^Notes\b/ }).fill(notes);
  await page.getByRole("button", { name: "Save", exact: true }).click();

  await expect(page.getByRole("alert")).toHaveText("Unable to save the task. Please try again.");
  await expect(page.getByLabel("Task title")).toHaveValue(newTitle);
  await expect(page.getByRole("textbox", { name: /^Notes\b/ })).toHaveValue(notes);
  await expect(page.getByText(tidyTask.title, { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("button", { name: `Edit ${newTitle}`, exact: true })).toBeVisible();
  await expect(page.getByText(notes, { exact: true })).toBeVisible();
  await expect(page.getByLabel("Task title")).toHaveCount(0);
  expect(submitted).toEqual([
    { title: newTitle, description: notes },
    { title: newTitle, description: notes },
  ]);
});

test("ignores a previous list's pending load after switching lists", async ({ page }) => {
  const releaseHome = Promise.withResolvers<void>();
  const homeResponse = Promise.withResolvers<void>();
  const errandsTask = { ...tidyTask, id: 2, listId: 2, title: "Buy pears" };

  await page.route("**/api/tasks?listId=1", async (route) => {
    await releaseHome.promise;
    try {
      await route.fulfill({ json: [tidyTask] });
    } finally {
      homeResponse.resolve();
    }
  });
  await page.route("**/api/tasks?listId=2", (route) =>
    route.fulfill({ json: [errandsTask] }),
  );

  await page.goto("/");
  try {
    const homeRequest = page.waitForRequest("**/api/tasks?listId=1");
    await page.getByRole("button", { name: "Home", exact: true }).click();
    await homeRequest;
    await expect(page.getByRole("status")).toHaveText("Loading tasks...");

    const homeCanceled = page.waitForEvent("requestfailed", {
      predicate: (request) => new URL(request.url()).searchParams.get("listId") === "1",
    });
    const errandsButton = page.getByRole("button", { name: "Errands", exact: true });
    await errandsButton.click();
    await homeCanceled;
    await expect(page.getByText(errandsTask.title, { exact: true })).toBeVisible();
    releaseHome.resolve();
    await homeResponse.promise;
    await expect(errandsButton).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText(tidyTask.title, { exact: true })).toHaveCount(0);
    await expect(page.getByText(errandsTask.title, { exact: true })).toBeVisible();
  } finally {
    releaseHome.resolve();
  }
});

test("blocks repeat submissions while adding, then lets a failed add be retried", async ({ page }) => {
  const releaseAdd = Promise.withResolvers<void>();
  const submitted: unknown[] = [];
  await page.route("**/api/tasks?listId=1", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/tasks", async (route) => {
    expect(route.request().method()).toBe("POST");
    submitted.push(route.request().postDataJSON());
    if (submitted.length === 1) {
      await releaseAdd.promise;
      await route.fulfill({ status: 503, json: { message: "Try again" } });
    } else {
      await route.fulfill({ status: 201, json: tidyTask });
    }
  });

  await page.goto("/");
  try {
    const homeButton = page.getByRole("button", { name: "Home", exact: true });
    await homeButton.click();
    await expect(page.getByText("This list doesn't have any tasks yet.")).toBeVisible();
    await page.getByRole("button", { name: "Add new task", exact: true }).click();
    const title = page.getByLabel("New task title");
    await title.fill(tidyTask.title);
    const add = page.getByRole("button", { name: "Add Task", exact: true });
    await add.click();
    await expect(page.getByRole("button", { name: "Adding...", exact: true })).toBeDisabled();
    await expect(homeButton).toBeDisabled();

    releaseAdd.resolve();
    await expect(page.getByRole("alert")).toHaveText("Unable to add task. Please try again.");
    await expect(title).toHaveValue(tidyTask.title);
    await expect(homeButton).toBeEnabled();
    await add.click();
    await expect(page.getByText(tidyTask.title, { exact: true })).toBeVisible();
    await expect(title).toHaveCount(0);
    expect(submitted).toEqual([
      { listId: 1, title: tidyTask.title },
      { listId: 1, title: tidyTask.title },
    ]);
  } finally {
    releaseAdd.resolve();
  }
});


test("groups incomplete dated tasks in Up Next and retries a failed completion", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 9, 12));
  const late = { ...tidyTask, title: "Return books", dueAt: "2026-12-08T00:00:00.000Z" };
  const today = { ...tidyTask, id: 2, listId: 2, title: "Pick up fruit", dueAt: "2026-12-09T00:00:00.000Z" };
  const future = { ...tidyTask, id: 3, title: "Water plants", dueAt: "2026-12-11T00:00:00.000Z" };
  await page.route("**/api/tasks?listId=1", (route) => route.fulfill({
    json: [
      future,
      late,
      { ...tidyTask, id: 4, title: "Undated task" },
      { ...late, id: 5, title: "Completed task", completed: true },
    ],
  }));
  await page.route("**/api/tasks?listId=2", (route) => route.fulfill({ json: [today] }));

  const submitted: unknown[] = [];
  await page.route("**/api/tasks/1", async (route) => {
    expect(route.request().method()).toBe("PATCH");
    submitted.push(route.request().postDataJSON());
    if (submitted.length === 1) {
      await route.fulfill({ status: 503, json: { message: "Try again" } });
    } else {
      await route.fulfill({ json: { ...late, completed: true } });
    }
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Up Next", exact: true }).click();
  const overview = page.getByRole("region", { name: "Up Next", exact: true });
  const overdue = overview.getByRole("region", { name: "Overdue", exact: true });
  const dueToday = overview.getByRole("region", { name: "Today", exact: true });
  const upcoming = overview.getByRole("region", { name: "Upcoming", exact: true });
  await expect(overdue.getByText(late.title)).toBeVisible();
  await expect(overdue.getByText(/Home/)).toBeVisible();
  await expect(dueToday.getByText(today.title)).toBeVisible();
  await expect(dueToday.getByText(/Errands/)).toBeVisible();
  await expect(upcoming.getByText(future.title)).toBeVisible();
  await expect(overview.getByText("Undated task")).toHaveCount(0);
  await expect(overview.getByText("Completed task")).toHaveCount(0);

  const complete = overdue.getByRole("checkbox", { name: "Complete Return books" });
  await complete.click();
  await expect(overdue.getByRole("alert")).toHaveText("Unable to complete this task. Please try again.");
  await expect(complete).not.toBeChecked();
  await expect(complete).toBeEnabled();
  await complete.click();
  await expect(overdue.getByText(late.title)).toHaveCount(0);
  await expect(dueToday.getByText(today.title)).toBeVisible();
  expect(submitted).toEqual([{ completed: true }, { completed: true }]);
});

test("lets Up Next recover from a list load failure", async ({ page }) => {
  let shouldFail = true;
  await page.route("**/api/tasks?listId=1", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/tasks?listId=2", (route) => {
    return shouldFail
      ? route.fulfill({ status: 503, json: { message: "Try again" } })
      : route.fulfill({ json: [] });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Up Next", exact: true }).click();
  const overview = page.getByRole("region", { name: "Up Next", exact: true });
  await expect(overview.getByRole("alert")).toHaveText("Unable to load Up Next. Please try again.");
  shouldFail = false;
  await overview.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(overview.getByText("No incomplete tasks have due dates.")).toBeVisible();
});


test("shows future repeats before completion and lets users skip or end the series", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 31, 12));
  let task = {
    ...tidyTask,
    recurrence: null as "weekly" | null,
    recurrenceEndsOn: null as string | null,
    occurrences: {} as Record<string, { status: "skipped" | "completed" }>,
  };
  await page.route("**/api/tasks?listId=1", (route) => route.fulfill({ json: [task] }));
  await page.route("**/api/tasks?listId=2", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/tasks/1", (route) => {
    const submitted = route.request().postDataJSON();
    expect(submitted).toEqual({ title: tidyTask.title, dueAt: "2026-12-31", recurrence: "weekly" });
    task = { ...task, ...submitted };
    return route.fulfill({ json: task });
  });
  const updates: string[] = [];
  await page.route("**/api/tasks/1/occurrences/**", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const date = url.pathname.split("/").at(-1)!;
    const scope = url.searchParams.get("scope");
    updates.push(`${request.method()} ${date} ${scope ?? ""}`.trim());
    if (scope === "future") task = { ...task, recurrenceEndsOn: date };
    else {
      const status = request.method() === "PATCH" ? "completed" : "skipped";
      if (request.method() === "PATCH") expect(request.postDataJSON()).toEqual({ completed: true });
      task = { ...task, occurrences: { ...task.occurrences, [date]: { status } } };
    }
    return route.fulfill({ json: task });
  });

  await page.goto("/");
  const home = page.getByRole("button", { name: "Home", exact: true });
  await home.click();
  await page.getByRole("button", { name: "Edit Tidy desk", exact: true }).click();
  await page.getByRole("combobox", { name: /^Repeat\b/ }).selectOption("weekly");
  const save = page.getByRole("button", { name: "Save", exact: true });
  await expect(save).toBeDisabled();
  await page.getByLabel("Due date", { exact: true }).fill("2026-12-31");
  await save.click();
  await expect(page.getByRole("checkbox")).toHaveCount(1);

  await page.getByRole("button", { name: "Up Next", exact: true }).click();
  const rowFor = (date: string) => page.getByRole("listitem").filter({
    has: page.locator(`time[datetime="${date}"]`),
  });
  const firstDate = rowFor("2026-12-31");
  const secondDate = rowFor("2027-01-07");
  await expect(firstDate).toBeVisible();
  await expect(secondDate).toBeVisible();
  expect(updates).toHaveLength(0);

  await secondDate.getByRole("button", { name: /^Delete/ }).click();
  await secondDate.getByRole("button", { name: "This occurrence only", exact: true }).click();
  await expect(secondDate).toHaveCount(0);
  await expect(rowFor("2027-01-14")).toBeVisible();
  await firstDate.getByRole("checkbox").click();
  await expect(firstDate).toHaveCount(0);

  await rowFor("2027-01-14").getByRole("button", { name: /^Delete/ }).click();
  await rowFor("2027-01-14").getByRole("button", { name: "This and future occurrences", exact: true }).click();
  await expect(page.getByText("No incomplete tasks have due dates.")).toBeVisible();

  await home.click();
  await page.getByRole("button", { name: "Completed", exact: true }).click();
  await expect(page.locator('time[datetime="2026-12-31"]')).toBeVisible();
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(1);
  expect(updates).toEqual([
    "DELETE 2027-01-07 one",
    "PATCH 2026-12-31",
    "DELETE 2027-01-14 future",
  ]);
});


test("archives the selected list, hides its schedule from Up Next, and restores it", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 9, 12));
  let home = { ...lists[0], archivedAt: null as string | null };
  const task = {
    ...tidyTask,
    description: "Keep these notes",
    dueAt: "2026-12-09T00:00:00.000Z",
    recurrence: "weekly",
    occurrences: { "2026-12-16": { status: "skipped" } },
  };
  await page.route("**/api/task-lists", (route) =>
    route.fulfill({ json: [home, { ...lists[1], archivedAt: null }] }),
  );
  await page.route("**/api/tasks?listId=1", (route) => route.fulfill({ json: [task] }));
  await page.route("**/api/tasks?listId=2", (route) => route.fulfill({ json: [] }));
  let failRestore = true;
  const changes: boolean[] = [];
  await page.route("**/api/task-lists/1", (route) => {
    expect(route.request().method()).toBe("PATCH");
    const { archived } = route.request().postDataJSON();
    changes.push(archived);
    if (!archived && failRestore) {
      return route.fulfill({ status: 503, json: { message: "Try again" } });
    }
    home = { ...home, archivedAt: archived ? "2026-12-09T12:00:00.000Z" : null };
    return route.fulfill({ json: home });
  });

  await page.goto("/");
  const homeButton = page.getByRole("button", { name: "Home", exact: true });
  const upNext = page.getByRole("button", { name: "Up Next", exact: true });
  await homeButton.click();
  await expect(page.getByText(task.title, { exact: true })).toBeVisible();
  const options = page.getByRole("button", { name: "Options for Home", exact: true });
  await options.focus();
  await page.keyboard.press("Enter");
  await expect(options).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Rename", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(options).toBeFocused();
  await expect(options).toHaveAttribute("aria-expanded", "false");

  await options.click();
  await page.getByRole("button", { name: "Rename", exact: true }).click();
  await expect(page.getByLabel("List name", { exact: true })).toBeFocused();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();

  await options.click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText('Delete "Home" and all of its tasks?')).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();

  await options.click();
  await page.getByRole("button", { name: "Archive", exact: true }).click();

  await expect(upNext).toHaveAttribute("aria-pressed", "true");
  await expect(homeButton).toHaveCount(0);
  await expect(page.getByText("No incomplete tasks have due dates.")).toBeVisible();

  await page.reload();
  await expect(homeButton).toHaveCount(0);
  await page.getByText("Archived lists (1)", { exact: true }).click();
  const restore = page.getByRole("button", { name: "Restore Home", exact: true });
  await restore.click();
  await expect(page.getByRole("alert")).toHaveText("Unable to restore the list. Please try again.");
  await expect(homeButton).toHaveCount(0);
  failRestore = false;
  await restore.click();
  await expect(homeButton).toBeVisible();
  await expect(page.getByText("Archived lists (1)", { exact: true })).toHaveCount(0);

  await upNext.click();
  await expect(page.locator('time[datetime="2026-12-09"]')).toBeVisible();
  await expect(page.locator('time[datetime="2026-12-16"]')).toHaveCount(0);
  await expect(page.locator('time[datetime="2026-12-23"]')).toBeVisible();
  await homeButton.click();
  await expect(page.getByText(task.description, { exact: true })).toBeVisible();
  expect(changes).toEqual([true, false, false]);
});


test("shows scheduled dates in Calendar, excludes archived lists, and returns to the selected list", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2028, 0, 31, 12));
  await page.route("**/api/task-lists", (route) => route.fulfill({
    json: [...lists, { id: 3, name: "Old list", archivedAt: "2028-01-01T00:00:00.000Z" }],
  }));
  await page.route("**/api/tasks?listId=1", (route) => route.fulfill({ json: [
    { ...tidyTask, title: "Sort the papers", dueAt: "2028-01-31T00:00:00.000Z" },
    { ...tidyTask, id: 2, title: "Water plants", dueAt: "2028-01-31T00:00:00.000Z",
      recurrence: "weekly", recurrenceEndsOn: "2028-02-28", occurrences: {
        "2028-02-07": { status: "completed", title: "Water the plants" },
        "2028-02-14": { status: "skipped" },
      } },
  ] }));
  await page.route("**/api/tasks?listId=2", (route) => route.fulfill({ json: [
    { ...tidyTask, id: 3, listId: 2, title: "Leap day errand", dueAt: "2028-02-29T00:00:00.000Z" },
    { ...tidyTask, id: 4, listId: 2, title: "Undated errand" },
  ] }));
  const archivedRequests: string[] = [];
  await page.route("**/api/tasks?listId=3", (route) => {
    archivedRequests.push(route.request().url());
    return route.fulfill({ json: [{ ...tidyTask, id: 5, listId: 3, title: "Archived task", dueAt: "2028-01-31T00:00:00.000Z" }] });
  });

  await page.goto("/");
  const home = page.getByRole("button", { name: "Home", exact: true });
  await home.click();
  await expect(page.getByText("Sort the papers", { exact: true })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Planner views" });
  await nav.getByRole("button", { name: "Calendar", exact: true }).click();
  await expect(home).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "January 2028", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /January 31, 2028, 2 tasks/ })).toHaveAttribute("aria-current", "date");
  await expect(page.getByText("Sort the papers", { exact: true })).toBeVisible();
  await expect(page.getByText("Archived task", { exact: true })).toHaveCount(0);

  const dates = page.getByRole("group", { name: "Choose a day with the arrow keys" });
  await dates.getByRole("button", { name: /January 31, 2028/ }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("heading", { name: "February 2028", exact: true })).toBeVisible();
  await expect(dates.getByRole("button", { name: /February 1, 2028/ })).toBeFocused();
  await dates.getByRole("button", { name: /February 7, 2028, 1 task/ }).click();
  await expect(page.getByText("Water the plants", { exact: true })).toBeVisible();
  await expect(page.getByText("Home ? Completed", { exact: true })).toBeVisible();
  await dates.getByRole("button", { name: /February 14, 2028/ }).click();
  await expect(page.getByText("No tasks due on this date.")).toBeVisible();
  await dates.getByRole("button", { name: /February 21, 2028, 1 task/ }).click();
  await expect(page.getByText("Water plants", { exact: true })).toBeVisible();
  await dates.getByRole("button", { name: /February 28, 2028/ }).click();
  await expect(page.getByText("No tasks due on this date.")).toBeVisible();
  await dates.getByRole("button", { name: /February 29, 2028, 1 task/ }).click();
  await expect(page.getByText("Leap day errand", { exact: true })).toBeVisible();
  await expect(page.getByText("Undated errand", { exact: true })).toHaveCount(0);

  await page.setViewportSize({ width: 320, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: "Next month", exact: true }).click();
  await expect(page.getByRole("heading", { name: "March 2028", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Previous month", exact: true }).click();
  await expect(page.getByRole("heading", { name: "February 2028", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await expect(page.getByRole("heading", { name: "January 2028", exact: true })).toBeVisible();

  await nav.getByRole("button", { name: "Tasks", exact: true }).click();
  await expect(home).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Sort the papers", { exact: true })).toBeVisible();
  expect(archivedRequests).toEqual([]);
});


test("signs in and out and shows a failed sign-in", async ({ page }) => {
  let session = false;
  let loginAttempts = 0;
  await page.route("**/api/auth/session", (route) => session
    ? route.fulfill({ json: { id: 2, displayName: "Second user", email: "second@example.test" } })
    : route.fulfill({ status: 401, json: { message: "Sign in to continue." } }));
  await page.route("**/api/auth/login", (route) => {
    if (++loginAttempts === 1) {
      return route.fulfill({ status: 401, json: { message: "Email or password is incorrect." } });
    }
    session = true;
    return route.fulfill({ json: { id: 2, displayName: "Second user", email: "second@example.test" } });
  });
  await page.route("**/api/auth/logout", (route) => {
    session = false;
    return route.fulfill({ status: 204 });
  });

  await page.goto("/");
  const signIn = page.getByRole("button", { name: "Sign in", exact: true });
  await expect(page.getByRole("heading", { name: "My Task Lists" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Create an account", exact: true })).toBeHidden();
  await page.getByLabel("Email", { exact: true }).fill("second@example.test");
  await page.getByLabel("Password", { exact: true }).fill("a local test passphrase");
  await signIn.click();
  await expect(page.getByRole("alert")).toHaveText("Email or password is incorrect.");
  await signIn.click();
  await expect(page.getByText("Second user", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Second user", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(signIn).toBeVisible();
  await expect(page.getByRole("heading", { name: "My Task Lists" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Create an account", exact: true })).toBeHidden();
});


test("requires matching passwords before sending account registration", async ({ page }) => {
  await page.route("**/api/auth/session", (route) =>
    route.fulfill({ status: 401, json: { message: "Sign in to continue.", registrationEnabled: true } }),
  );
  const submissions: unknown[] = [];
  await page.route("**/api/auth/register", (route) => {
    submissions.push(route.request().postDataJSON());
    return route.fulfill({ status: 201, json: { id: 2, displayName: "New user", email: "new@example.test" } });
  });

  await page.goto("/");
  const confirmation = page.getByLabel("Confirm password", { exact: true });
  await expect(confirmation).toHaveCount(0);
  await page.getByRole("button", { name: "Create an account", exact: true }).click();
  await page.getByLabel("Name", { exact: true }).fill("New user");
  await page.getByLabel("Email", { exact: true }).fill("new@example.test");
  const password = "a local test passphrase";
  await page.getByLabel("Password", { exact: true }).fill(password);
  await confirmation.fill("a different passphrase");
  const submit = page.getByRole("button", { name: "Create account", exact: true });
  await submit.click();
  await expect(page.getByRole("alert")).toHaveText("Passwords do not match.");
  expect(submissions).toEqual([]);

  await confirmation.fill(password);
  await submit.click();
  await expect(page.getByText("New user", { exact: true })).toBeVisible();
  expect(submissions).toEqual([{ displayName: "New user", email: "new@example.test", password }]);
});


test("creates a scheduled task with its optional notes and repeat", async ({ page }) => {
  await page.route("**/api/tasks?listId=1", (route) => route.fulfill({ json: [] }));
  const submissions: unknown[] = [];
  await page.route("**/api/tasks", (route) => {
    submissions.push(route.request().postDataJSON());
    if (submissions.length === 1) return route.fulfill({ status: 503, json: {} });
    return route.fulfill({ status: 201, json: {
      ...tidyTask, dueAt: "2028-02-29T00:00:00.000Z", description: "Bring supplies", recurrence: "weekly",
    } });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.getByText("This list doesn't have any tasks yet.")).toBeVisible();
  await page.getByRole("button", { name: "Add new task", exact: true }).click();
  const form = page.locator(".add-task-form");
  const notes = form.getByRole("textbox", { name: /^Notes/ });
  await expect(notes).toBeHidden();
  await form.getByLabel("New task title").fill(tidyTask.title);
  await form.getByText("More options", { exact: true }).click();
  await notes.fill("Bring supplies");
  await form.getByRole("combobox", { name: /^Repeat/ }).selectOption("weekly");
  const add = form.getByRole("button", { name: "Add Task", exact: true });
  await expect(add).toBeDisabled();
  const date = form.getByLabel(/^Due date/);
  await date.fill("2028-02-29");
  await add.click();
  await expect(form.getByRole("alert")).toHaveText("Unable to add task. Please try again.");
  await expect(notes).toHaveValue("Bring supplies");
  await expect(date).toHaveValue("2028-02-29");
  await add.click();
  await expect(form).toHaveCount(0);
  await expect(page.getByText("Bring supplies", { exact: true })).toBeVisible();
  await expect(page.locator('time[datetime="2028-02-29"]')).toBeVisible();
  const expected = {
    listId: 1, title: tidyTask.title, dueAt: "2028-02-29", description: "Bring supplies", recurrence: "weekly",
  };
  expect(submissions).toEqual([expected, expected]);
});
