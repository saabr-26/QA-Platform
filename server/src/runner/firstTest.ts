import { chromium } from "playwright";

async function runtest() {
    const broswer = await chromium.launch({ headless: false });  // false = we can watch

    try {
        const page = await broswer.newPage();
        await page.goto("https://cpsgtm.com/");
        const title = await page.title();
        const expected = "Cheena Public School | Ghatampur, Kanpur Nagar";
        console.log(title === expected ? "PASSED" : `FAILED : expected ${expected} got ${title}`);
        await page.screenshot({ path: "screenshots/cpsgtm.png" });
    }
    finally {
        await broswer.close();
    }
}

runtest().catch((error) => console.error("Test Error: ", error.message));