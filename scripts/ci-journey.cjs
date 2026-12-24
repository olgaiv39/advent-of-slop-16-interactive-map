module.exports = async ({page,assert})=>{
  await page.locator('[data-action="begin"]').click();
  await page.locator('.map-marker').first().waitFor();
  await page.locator('[data-action="journal"]').click();
  assert.ok(await page.locator('#game-dialog').isVisible());
  await page.getByRole('button',{name:'Close dialog'}).click();
  assert.equal(await page.locator('#game-dialog').isVisible(),false);
  await page.locator('.map-marker').first().click();
  assert.ok(await page.locator('[data-action="map"]').isVisible());
};
