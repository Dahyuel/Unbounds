import {test,expect} from '@playwright/test';

test('mobile landing retains hero assets and exposes the login route',async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto(process.env.UNBOUNDS_TEST_LANDING ?? 'http://localhost:3001');
  await expect(page.getByRole('heading',{name:/Secure AI/})).toBeVisible();
  const images=await page.locator('.hero-sky picture img').evaluateAll(elements=>elements.map(element=>{
    const image=element as HTMLImageElement;
    return {src:image.currentSrc,loaded:image.complete&&image.naturalWidth>0};
  }));
  expect(images).toHaveLength(2);
  expect(images.every(image=>image.loaded&&image.src.includes('-mobile.png'))).toBe(true);
  await page.getByRole('button',{name:'Open navigation menu'}).click();
  await page.locator('header').getByRole('link',{name:'Login',exact:true}).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByLabel('Email address')).toBeVisible();
  await expect(page.getByLabel('Password',{exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:'Create an account'})).toHaveAttribute('href',/\/signup$/);
});

