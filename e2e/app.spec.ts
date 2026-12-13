import { expect, test } from '@playwright/test';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@eventpulse.local';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'AdminPassword123!';

test.describe('Full-Stack Event Ticket Booking End-to-End Workflows', () => {
  test('verifies complete admin, interactive seat selection, booking, cancellation, RBAC, concurrency, and responsive workflows', async ({
    page,
    request,
  }) => {
    const suffix = Date.now();
    const eventCode = `E2E-${suffix}`;
    const eventName = `Playwright Live Summit ${suffix}`;
    const userEmail = `e2e.user.${suffix}@example.com`;
    const otherEmail = `e2e.other.${suffix}@example.com`;
    const password = 'UserPassword123!';

    // 1. Verify seeded discovery, dark/light theme toggle & responsive mobile navbar
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Upcoming Events', exact: true })).toBeVisible();
    await expect(page.getByText('Aurora Synthwave Live Tour')).toBeVisible();

    await page.getByRole('button', { name: /switch to dark mode/i }).first().click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.getByRole('button', { name: /switch to light mode/i }).first().click();
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByLabel('Open navigation menu')).toBeVisible();
    await page.setViewportSize({ width: 1440, height: 900 });

    // 2. Admin logs in via UI
    await page.goto('/login');
    await page.getByLabel('Email').fill(ADMIN_EMAIL);
    await page.getByLabel(/^Password$/i).fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /log in/i }).click();

    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('heading', { name: 'Admin Dashboard' })).toBeVisible();

    // 3. Admin creates an event
    await page.getByRole('button', { name: /create event/i }).click();
    const createDialog = page.getByRole('dialog', { name: 'Create New Event' });
    await createDialog.getByLabel('Event Code').fill(eventCode);
    await createDialog.getByLabel('Category').selectOption('conference');
    await createDialog.getByLabel('Event Name').fill(eventName);
    await createDialog.getByLabel('Description').fill('End-to-end verified engineering showcase.');
    await createDialog.getByLabel('Venue').fill('Tech Pavilion, Bengaluru');

    const futureDate = new Date(Date.now() + 14 * 86400_000);
    const localIso = new Date(futureDate.getTime() - futureDate.getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, 16);
    await createDialog.getByLabel('Date & Time').fill(localIso);
    await createDialog.getByLabel(/ticket price/i).fill('125');
    await createDialog.getByLabel('Total Seats').fill('10');
    await createDialog.getByRole('button', { name: /create event/i }).click();

    await expect(page.getByText(`Created event "${eventName}"`)).toBeVisible();
    const row = page.locator('tr', { hasText: eventCode });
    await expect(row).toBeVisible();

    // 4. Admin adds 5 seats -> 15 / 15
    await row.getByRole('button', { name: /seats/i }).click();
    const seatsDialog = page.getByRole('dialog', { name: 'Add Event Seats' });
    await seatsDialog.getByLabel('Seats to Add').fill('5');
    await seatsDialog.getByRole('button', { name: /add seats/i }).click();

    await expect(page.getByText(/updated capacity/i)).toBeVisible();
    await expect(row).toContainText('15 / 15');

    // Admin logs out
    await page.getByRole('button', { name: /log out/i }).click();

    // 5. Regular user registers via UI
    await page.goto('/register');
    await page.getByLabel('Full Name').fill('E2E Test User');
    await page.getByLabel('Email').fill(userEmail);
    await page.getByLabel(/^Password$/i).fill(password);
    await page.getByLabel(/^Confirm Password$/i).fill(password);
    await page.getByRole('button', { name: /create account/i }).click();

    await expect(page).toHaveURL(/\/login\?registered=1/);
    await expect(page.getByText(/account created successfully/i)).toBeVisible();

    // 6. Regular user logs in via UI
    await page.getByLabel('Email').fill(userEmail);
    await page.getByLabel(/^Password$/i).fill(password);
    await page.getByRole('button', { name: /log in/i }).click();
    await expect(page).toHaveURL(/\/$/);

    // 7. Regular user cannot access Admin Dashboard (RBAC protection)
    await page.goto('/admin');
    await expect(page.getByText(/access restricted/i)).toBeVisible();

    // 8. User searches for the newly created event
    await page.goto('/');
    await page.getByLabel('Search events').fill(eventCode);
    await page.getByRole('button', { name: /^search$/i }).click();
    await expect(page.getByText(eventName)).toBeVisible();

    // 9. User opens Event Details and proceeds to Interactive Seat Selection page
    await page.getByRole('link', { name: eventName }).click();
    await expect(page.getByRole('heading', { name: eventName })).toBeVisible();
    await expect(page.getByText('15 / 15 available')).toBeVisible();

    const eventUrl = page.url();
    const eventId = eventUrl.split('/events/')[1];

    await page.getByRole('button', { name: /book now — select seats/i }).click();
    await expect(page).toHaveURL(new RegExp(`/events/${eventId}/seats$`));
    await expect(page.getByLabel('Seat status legend')).toBeVisible();

    // 10. User interactively selects 4 available seats and confirms booking
    const availableSeatButtons = page.getByRole('button', { name: /seat .* available/i });
    await expect(availableSeatButtons).toHaveCount(15);
    for (let i = 0; i < 4; i++) {
      await availableSeatButtons.first().click();
    }
    await expect(page.getByText('4 selected')).toBeVisible();
    await expect(page.getByText('$500.00')).toBeVisible();

    await page.getByRole('button', { name: /confirm booking \(4\)/i }).click();
    await expect(page.getByText('Confirm Ticket Booking')).toBeVisible();
    await page.getByRole('button', { name: /^confirm booking$/i }).click();

    // 11. Available seats decrease from 15 to 11 (and 4 seats become occupied)
    await expect(page.getByText(/booking confirmed!/i)).toBeVisible();
    await expect(page.getByText('11 / 15 seats open')).toBeVisible();
    await expect(page.getByRole('button', { name: /seat .* occupied/i })).toHaveCount(4);

    // 12. Booking appears in My Bookings with historical price & CONFIRMED badge
    await page.getByRole('link', { name: /view my bookings/i }).click();
    await expect(page).toHaveURL(/\/my-bookings$/);
    await expect(page.getByText(eventName)).toBeVisible();
    await expect(page.getByText('$500.00')).toBeVisible();
    await expect(page.getByText('CONFIRMED', { exact: true })).toBeVisible();

    const bookingIdText = await page.getByText(/^ID: /).first().innerText();
    const bookingId = bookingIdText.replace('ID: ', '').trim();

    // 13. Another user cannot cancel the original user's booking, and regular user cannot create events
    await request.post('http://localhost:5000/api/auth/register', {
      data: { name: 'Other User', email: otherEmail, password },
    });
    const otherLogin = await request.post('http://localhost:5000/api/auth/login', {
      data: { email: otherEmail, password },
    });
    const otherToken = (await otherLogin.json()).data.token as string;

    const intruderCancel = await request.post(
      `http://localhost:5000/api/bookings/${bookingId}/cancel`,
      { headers: { Authorization: `Bearer ${otherToken}` } },
    );
    expect(intruderCancel.status()).toBe(403);

    const regularCreateEvent = await request.post('http://localhost:5000/api/events', {
      headers: { Authorization: `Bearer ${otherToken}` },
      data: {
        eventCode: `FORBID-${suffix}`,
        name: 'Forbidden',
        venue: 'Nowhere',
        category: 'concert',
        dateTime: futureDate.toISOString(),
        ticketPrice: 10,
        totalSeats: 10,
      },
    });
    expect(regularCreateEvent.status()).toBe(403);

    // 14. Original user cancels booking via UI
    await page.getByRole('button', { name: /cancel booking/i }).click();
    await expect(page.getByText(/are you sure you want to cancel/i)).toBeVisible();
    await page.getByRole('button', { name: /yes, cancel booking/i }).click();

    await expect(page.getByText('CANCELLED', { exact: true })).toBeVisible();
    await expect(page.getByText(/4 seats restored/i)).toBeVisible();

    // 15. Verify double cancellation is rejected (409)
    const userLogin = await request.post('http://localhost:5000/api/auth/login', {
      data: { email: userEmail, password },
    });
    const userToken = (await userLogin.json()).data.token as string;

    const doubleCancel = await request.post(
      `http://localhost:5000/api/bookings/${bookingId}/cancel`,
      { headers: { Authorization: `Bearer ${userToken}` } },
    );
    expect(doubleCancel.status()).toBe(409);

    // 16. Verify seats were restored to 15 on Event Details
    await page.goto(`/events/${eventId}`);
    await expect(page.getByText('15 / 15 available')).toBeVisible();

    // 17. Verify overbooking protection across concurrent live HTTP requests (15 available, 9 & 8 concurrent)
    const [raceA, raceB] = await Promise.all([
      request.post(`http://localhost:5000/api/events/${eventId}/book`, {
        headers: { Authorization: `Bearer ${userToken}` },
        data: { tickets: 9 },
      }),
      request.post(`http://localhost:5000/api/events/${eventId}/book`, {
        headers: { Authorization: `Bearer ${otherToken}` },
        data: { tickets: 8 },
      }),
    ]);
    const raceStatuses = [raceA.status(), raceB.status()].sort((a, b) => a - b);
    expect(raceStatuses).toEqual([201, 409]);

    const eventCheck = await request.get(`http://localhost:5000/api/events/${eventId}`);
    const remaining = (await eventCheck.json()).data.event.availableSeats as number;
    expect(remaining === 6 || remaining === 7).toBe(true);
  });
});
