import { mkdirSync } from 'node:fs';
import { devices, expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

const ARTIFACTS = '/opt/cursor/artifacts';

async function spinWheel(page: Page, deltaY: number, flick: boolean): Promise<string | null> {
  return page.locator('[data-font-wheel]').evaluate((el, opts) => {
    const rect = el.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    let y = rect.top + rect.height / 2;
    const fire = (type: string, clientY: number) => {
      el.dispatchEvent(new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 7,
        pointerType: 'touch',
        isPrimary: true,
        clientX: x,
        clientY,
        button: 0,
        buttons: type === 'pointerup' ? 0 : 1,
      }));
    };
    fire('pointerdown', y);
    const steps = 10;
    for (let i = 1; i <= steps; i += 1) {
      y += opts.deltaY / steps;
      fire('pointermove', y);
    }
    if (!opts.flick) fire('pointermove', y);
    fire('pointerup', y);
    return el.getAttribute('data-center');
  }, { deltaY, flick });
}

async function wheelCenter(page: Page): Promise<string> {
  return page.evaluate(() => {
      const drum = document.querySelector('[data-font-wheel]');
      const band = drum?.querySelector('.drum-window');
      const id = drum?.getAttribute('data-center') || '';
      const face = document.getElementById(`font-${id}`);
      const preview = document.querySelector('[data-preview]')?.getAttribute('data-font');
      if (!(drum instanceof HTMLElement) || !(band instanceof HTMLElement) || !(face instanceof HTMLElement)) {
        return '';
      }
      const bandBox = band.getBoundingClientRect();
      const faceBox = face.getBoundingClientRect();
      const bandMid = bandBox.top + bandBox.height / 2;
      const faceMid = faceBox.top + faceBox.height / 2;
      const dy = Math.abs(faceMid - bandMid);
      let intruders = 0;
      for (const other of drum.querySelectorAll('.drum-face')) {
        if (other === face || !(other instanceof HTMLElement)) continue;
        if (getComputedStyle(other).visibility === 'hidden') continue;
        const box = other.getBoundingClientRect();
        const mid = box.top + box.height / 2;
        if (Math.abs(mid - bandMid) < bandBox.height * 0.34) intruders += 1;
      }
      return dy < 6 && intruders === 0 && preview === id ? id : '';
  });
}

async function expectWheelSettled(page: Page) {
  await expect.poll(async () => {
    const spinning = await page.locator('[data-font-wheel]').getAttribute('data-spinning');
    const current = await wheelCenter(page);
    return spinning === '0' && current ? current : '';
  }, { timeout: 5000 }).not.toBe('');
}

async function noOverflow(page: Page) {
  const report = await page.evaluate(() => {
    const root = document.documentElement;
    const extra = root.scrollWidth - root.clientWidth;
    let worst = { tag: '', cls: '', scroll: 0, client: 0 };
    const walk = (el: Element) => {
      if (el instanceof HTMLElement && el.scrollWidth > worst.scroll) {
        worst = {
          tag: el.tagName,
          cls: el.className.toString().slice(0, 80),
          scroll: el.scrollWidth,
          client: el.clientWidth,
        };
      }
      for (const child of el.children) walk(child);
    };
    walk(document.body);
    return { extra, client: root.clientWidth, scroll: root.scrollWidth, worst };
  });
  expect(report.extra, JSON.stringify(report)).toBeLessThanOrEqual(1);
}

async function pdfFromLink(page: Page): Promise<Uint8Array> {
  const href = await page.getByRole('link', { name: /Open/ }).getAttribute('href');
  expect(href).toMatch(/^blob:/);
  const b64 = await page.evaluate(async (url) => {
    const res = await fetch(url!);
    const buf = new Uint8Array(await res.arrayBuffer());
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < buf.length; i += chunk) {
      binary += String.fromCharCode(...buf.subarray(i, i + chunk));
    }
    return btoa(binary);
  }, href);
  return Uint8Array.from(Buffer.from(b64, 'base64'));
}

test('iPhone flow keeps addresses on the device and builds a letter PDF', async ({ page }, info) => {
  test.skip(info.project.name !== 'iphone', 'iPhone only');
  mkdirSync(ARTIFACTS, { recursive: true });
  const outside: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin !== 'http://127.0.0.1:4173') outside.push(request.url());
  });

  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/');
  await noOverflow(page);
  await page.setViewportSize({ width: 390, height: 844 });

  const viewport = await page.locator('meta[name="viewport"]').getAttribute('content');
  expect(viewport).toContain('viewport-fit=cover');
  expect(viewport).not.toContain('maximum-scale');
  const searchSize = await page.getByRole('searchbox', { name: 'Search label types' }).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(searchSize).toBeGreaterThanOrEqual(16);
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);

  const search = page.getByRole('searchbox', { name: 'Search label types' });
  await search.fill('8160');
  await expect(page.getByRole('button', { name: /8160/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /5163/ })).toHaveCount(0);
  await search.evaluate((el) => {
    const input = el as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(input, '18160');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.getByRole('button', { name: /18160/ })).toBeVisible();
  await search.fill('shipping');
  await expect(page.getByRole('button', { name: /5163/ })).toBeVisible();
  await search.fill('return');
  await expect(page.getByRole('button', { name: /5167/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /5195/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^5160/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear search' }).tap();
  await page.getByRole('button', { name: /5160/ }).tap();
  await noOverflow(page);
  await page.screenshot({ path: `${ARTIFACTS}/iphone-1-labels.png` });

  const dock = page.getByRole('button', { name: 'Continue' });
  expect((await dock.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await dock.tap();

  const accept = await page.locator('input[type="file"]').getAttribute('accept');
  expect(accept).toContain('.xlsx');
  expect(accept).toContain('.csv');
  expect(accept).toContain('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  const fileSize = await page.locator('input[type="file"]').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(fileSize).toBeGreaterThanOrEqual(16);
  await page.locator('input[type="file"]').setInputFiles('tests/fixtures/messy.csv');
  await expect(page.getByText('Pat Lee')).toBeVisible();
  await expect(page.getByText(/02134/)).toBeVisible();

  await page.getByRole('button', { name: 'Try with sample data' }).tap();
  await page.getByRole('button', { name: 'Use the sample' }).tap();
  await expect(page.getByRole('button', { name: 'Cards' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Supplies' })).toBeVisible();
  await expect(page.getByText('Jane Doe')).toBeVisible();
  await noOverflow(page);
  await page.screenshot({ path: `${ARTIFACTS}/iphone-2-addresses.png` });
  await page.getByRole('button', { name: 'Continue' }).tap();

  await expect(page.locator('[data-preview]')).toContainText('Jane Doe', { timeout: 15000 });
  const wheel = page.locator('[data-font-wheel]');
  await expect(wheel).toBeVisible();
  const kinds = page.getByRole('group', { name: 'Font kinds' });
  await kinds.getByRole('button', { name: 'Script', exact: true }).tap();
  await expect(wheel).toHaveAttribute('data-center', 'caveat');
  await expect(page.locator('[data-preview]')).toHaveAttribute('data-font', 'caveat');
  await expect(page.locator('[data-preview] .label-line').first()).toHaveCSS('font-family', /Caveat/);
  await page.locator('#font-caveat').tap();
  await expect(page.locator('[data-preview]')).toHaveAttribute('data-font', 'caveat');
  await kinds.getByRole('button', { name: 'Holiday', exact: true }).tap();
  await expect(wheel).toHaveAttribute('data-center', 'cinzel');
  await expect(page.locator('[data-preview]')).toHaveAttribute('data-font', 'cinzel');
  await expect(page.locator('[data-preview] .label-line').first()).toHaveCSS('font-family', /Cinzel/);
  await page.getByRole('button', { name: 'This line', exact: true }).tap();
  await kinds.getByRole('button', { name: 'Mono', exact: true }).tap();
  await expect(wheel).toHaveAttribute('data-center', 'plex-mono');
  await expect(page.locator('[data-preview] .label-line').first()).toHaveCSS('font-family', /Plex Mono/);
  await page.getByRole('button', { name: 'Every line', exact: true }).tap();
  await kinds.getByRole('button', { name: 'All', exact: true }).tap();
  await expect(page.locator('[data-preview]')).toHaveAttribute('data-font', 'plex-mono');
  await expect(page.locator('[data-preview] .label-line').first()).toHaveCSS('font-family', /Plex Mono/);
  await expect(page.getByRole('button', { name: 'Every line' })).toHaveAttribute('aria-pressed', 'true');
  expect(await wheel.evaluate((el) => getComputedStyle(el).touchAction)).toBe('none');
  expect(await wheel.locator('.drum-face').first().evaluate((el) => getComputedStyle(el).touchAction)).toBe('none');
  const beforeFont = await page.locator('[data-preview]').getAttribute('data-font');
  const scrollBefore = await page.evaluate(() => window.scrollY);
  const atRelease = await spinWheel(page, -280, true);
  await expect.poll(async () => page.locator('[data-preview]').getAttribute('data-font'), { timeout: 4000 }).not.toBe(atRelease);
  await expect.poll(async () => {
    const font = await page.locator('[data-preview]').getAttribute('data-font');
    const center = await page.locator('[data-font-wheel]').getAttribute('data-center');
    return font && font === center && font !== beforeFont ? font : '';
  }, { timeout: 4000 }).not.toBe('');
  await expectWheelSettled(page);
  await page.waitForTimeout(280);
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);
  const landed = await page.locator('[data-preview]').getAttribute('data-font');
  await spinWheel(page, 280, false);
  await expectWheelSettled(page);
  await page.waitForTimeout(280);
  const turned = await page.locator('[data-preview]').getAttribute('data-font');
  expect(turned).not.toBe(landed);
  await spinWheel(page, -280, false);
  await expectWheelSettled(page);
  await page.waitForTimeout(280);
  await expect(page.locator('[data-preview]')).toHaveAttribute('data-font', landed ?? '');
  await page.screenshot({ path: `${ARTIFACTS}/iphone-font-wheel.png` });
  await spinWheel(page, -224, false);
  await expectWheelSettled(page);
  await page.screenshot({ path: `${ARTIFACTS}/iphone-font-wheel-2.png` });
  await page.getByRole('button', { name: 'Burgundy', exact: true }).first().tap();
  const ink = await page.locator('[data-preview] .label-line').first().evaluate((el) => getComputedStyle(el).color);
  expect(ink.replace(/\s/g, '')).toBe('rgb(143,45,58)');
  await expect(page.locator('[data-preview]')).toContainText('Apt 4');
  await expect(page.locator('[data-preview]')).toContainText('02134');
  await page.getByRole('button', { name: 'Add a line' }).tap();
  await page.getByRole('button', { name: 'Notes', exact: true }).tap();
  await expect(page.locator('[data-preview]')).toContainText('Neighbor');
  await noOverflow(page);
  await page.screenshot({ path: `${ARTIFACTS}/iphone-3-design.png` });

  const next = page.getByRole('button', { name: 'Next address' });
  for (let i = 0; i < 8; i += 1) {
    const text = await page.locator('[data-preview]').innerText();
    if (text.includes('Mary Ann Lee')) break;
    await next.tap();
  }
  await expect(page.locator('[data-preview]')).toContainText('Mary Ann Lee');
  await expect(page.locator('[data-preview]')).toContainText('9 Elm Street');
  await expect(page.locator('[data-preview]')).toContainText('Austin, TX 78701');
  const maryText = await page.locator('[data-preview]').innerText();
  expect(maryText).not.toMatch(/ {2,}/);

  for (let i = 0; i < 8; i += 1) {
    const text = await page.locator('[data-preview]').innerText();
    if (text.includes('Worthington-Smythe')) break;
    await next.tap();
  }
  await expect(page.getByRole('status')).toContainText(/smaller|easier to read/);
  await page.screenshot({ path: `${ARTIFACTS}/iphone-4-long-name.png` });

  for (let i = 0; i < 8; i += 1) {
    const text = await page.locator('[data-preview]').innerText();
    if (text.includes('Holly')) break;
    await next.tap();
  }
  await expect(page.locator('[data-preview]')).toContainText('Holly Jolly');
  await expect(page.locator('[data-preview]')).toContainText('02134');

  await page.getByRole('button', { name: 'Continue' }).tap();
  await page.getByRole('button', { name: 'Later starting label' }).tap();
  await page.getByRole('button', { name: 'Later starting label' }).tap();
  await page.getByRole('checkbox', { name: /John Smith/ }).tap();
  await expect(page.locator('[data-print-summary]')).toHaveText('6 addresses on 1 sheet.');
  await expect(page.getByText('Starts at label 3.')).toBeVisible();
  await noOverflow(page);
  await page.screenshot({ path: `${ARTIFACTS}/iphone-5-print.png` });

  await page.getByRole('button', { name: 'Make the labels' }).tap();
  await expect(page.getByRole('link', { name: 'Open PDF' })).toBeVisible();
  await page.screenshot({ path: `${ARTIFACTS}/iphone-6-ready.png` });
  const labels = await pdfFromLink(page);
  expect(Buffer.from(labels.subarray(0, 5)).toString()).toBe('%PDF-');
  const labelDoc = await PDFDocument.load(labels);
  expect(labelDoc.getPageCount()).toBe(1);
  expect(labelDoc.getPage(0).getWidth()).toBe(612);
  expect(labelDoc.getPage(0).getHeight()).toBe(792);

  await page.getByRole('button', { name: 'Print a test page' }).tap();
  await expect(page.getByRole('heading', { name: 'Test page ready' })).toBeVisible();
  const testPdf = await pdfFromLink(page);
  const testDoc = await PDFDocument.load(testPdf);
  expect(testDoc.getPageCount()).toBe(1);
  expect(testDoc.getPage(0).getWidth()).toBe(612);

  const dump = await page.evaluate(() => JSON.stringify(localStorage));
  expect(dump).not.toContain('Boston');
  expect(dump).not.toContain('02134');
  expect(dump).not.toContain('Main Street');
  expect(dump).not.toContain('Neighbor');
  expect(outside).toEqual([]);
});


test('iPad landscape keeps the design step in two columns', async ({ page }, info) => {
  test.skip(info.project.name !== 'ipad', 'iPad only');
  mkdirSync(ARTIFACTS, { recursive: true });
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue' }).tap();
  await page.getByRole('button', { name: 'Try with sample data' }).tap();
  await page.getByRole('button', { name: 'Continue' }).tap();
  await expect(page.locator('[data-preview]')).toContainText('Jane Doe', { timeout: 15000 });
  const padWheel = page.locator('[data-font-wheel]');
  await expect(padWheel).toBeVisible();
  await page.getByRole('group', { name: 'Font kinds' }).getByRole('button', { name: 'Serif', exact: true }).tap();
  await expect(padWheel).toHaveAttribute('data-center', 'baskerville');
  await expect(page.locator('[data-preview]')).toHaveAttribute('data-font', 'baskerville');
  await expect(page.locator('[data-preview] .label-line').first()).toHaveCSS('font-family', /Libre Baskerville/);
  await page.locator('#font-baskerville').tap();
  await expect(page.locator('[data-preview]')).toHaveAttribute('data-font', 'baskerville');
  await page.getByRole('group', { name: 'Font kinds' }).getByRole('button', { name: 'All', exact: true }).tap();
  const padBefore = await page.locator('[data-preview]').getAttribute('data-font');
  const released = await spinWheel(page, 260, true);
  await expect.poll(async () => page.locator('[data-preview]').getAttribute('data-font'), { timeout: 4000 }).not.toBe(released);
  await expect.poll(async () => page.locator('[data-preview]').getAttribute('data-font')).not.toBe(padBefore);
  await expect.poll(async () => {
    const font = await page.locator('[data-preview]').getAttribute('data-font');
    const center = await page.locator('[data-font-wheel]').getAttribute('data-center');
    return font === center ? font : '';
  }).not.toBe('');
  await page.waitForTimeout(400);
  await expectWheelSettled(page);
  const labelBox = await page.locator('[data-preview]').boundingBox();
  const dockBox = await page.locator('.dock').boundingBox();
  const wheelBox = await page.locator('[data-font-wheel]').boundingBox();
  expect(labelBox && dockBox && wheelBox).toBeTruthy();
  expect(wheelBox!.y + wheelBox!.height).toBeLessThanOrEqual(labelBox!.y + 1);
  expect(labelBox!.y + labelBox!.height).toBeLessThanOrEqual(dockBox!.y + 1);
  await page.screenshot({ path: `${ARTIFACTS}/ipad-font-wheel.png` });
  await spinWheel(page, -240, false);
  await page.waitForTimeout(450);
  await expectWheelSettled(page);
  await page.screenshot({ path: `${ARTIFACTS}/ipad-font-wheel-2.png` });
  const columns = await page.locator('.design').evaluate((el) => getComputedStyle(el).gridTemplateColumns);
  expect(columns.split(' ').filter(Boolean).length).toBeGreaterThanOrEqual(2);
  await noOverflow(page);
  await page.screenshot({ path: `${ARTIFACTS}/ipad-design.png` });
});

test('records a finger spin of the font wheel', async ({ browser }, info) => {
  test.skip(info.project.name !== 'iphone', 'iPhone recording');
  const context = await browser.newContext({
    ...devices['iPhone 13'],
    baseURL: 'http://127.0.0.1:4173',
    recordVideo: { dir: ARTIFACTS, size: { width: 390, height: 844 } },
  });
  const page = await context.newPage();
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue' }).tap();
  await page.getByRole('button', { name: 'Try with sample data' }).tap();
  await page.getByRole('button', { name: 'Continue' }).tap();
  const wheel = page.locator('[data-font-wheel]');
  await expect(wheel).toBeVisible({ timeout: 15000 });
  const before = await page.locator('[data-preview]').getAttribute('data-font');
  const released = await spinWheel(page, -320, true);
  await expect.poll(async () => page.locator('[data-preview]').getAttribute('data-font'), { timeout: 4000 }).not.toBe(released);
  await expect.poll(async () => page.locator('[data-preview]').getAttribute('data-font')).not.toBe(before);
  await expect.poll(async () => {
    const font = await page.locator('[data-preview]').getAttribute('data-font');
    const center = await page.locator('[data-font-wheel]').getAttribute('data-center');
    return font === center ? font : '';
  }).not.toBe('');
  await page.screenshot({ path: `${ARTIFACTS}/iphone-font-wheel-landed.png` });
  const video = page.video();
  await context.close();
  if (video) await video.saveAs(`${ARTIFACTS}/font-wheel-iphone.webm`);
});
