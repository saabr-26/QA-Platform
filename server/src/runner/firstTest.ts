import { chromium } from "playwright";

async function runtest() {
    const broswer = await chromium.launch({ headless: false });  // false = we can watch

    try {
        const page = await broswer.newPage();
        await page.goto("https://cpsgtm.com/");
        const title = await page.title();
        const heading = await page.locator("h1").textContent();
        console.log(title === heading ? "PASSED" : `FAILED : expected ${heading} got ${title}`);
        await page.screenshot({ path: "screenshots/cpsgtm.png" });
    }
    finally {
        await broswer.close();
    }
}

runtest().catch((error) => console.error("Test Error: ", error.message));

// This is my practice script may delete later