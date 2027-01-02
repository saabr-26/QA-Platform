// My real test engine 

import { chromium, type Page, type Locator } from "playwright";
import { lookup } from "node:dns/promises";
import { BlockList } from "node:net";
import { error } from "node:console";
import { randomUUID } from "node:crypto";
import path from "node:path";

export type Step = { action: string; by?: string; selector?: string; name?: string; value?: string };

// Block private and internal addresses
const blocked = new BlockList();
const ranges: [string, number][] = [
    ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
    ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.168.0.0", 16],
];

ranges.forEach(([ip, bits]) => blocked.addSubnet(ip, bits, "ipv4"));
blocked.addAddress("::1", "ipv6");
blocked.addSubnet("fc00::", 7, "ipv6");
blocked.addSubnet("fe80::", 10, "ipv6");

async function isPublic(url: string) {
    try {
        const { protocol, hostname } = new URL(url);
        if (protocol !== "http:" && protocol !== "https:") return false;
        if ((process.env.ALLOWED_HOSTS ?? "").split(",").includes(hostname)) return true;
        const found = await lookup(hostname.replace(/[\[\]]/g, ""), { all: true });
        return found.every((a) => !blocked.check(a.address, a.family === 6 ? "ipv6" : "ipv4"));
    }
    catch {
        return false;
    }
}

function find(page: Page, { by = "css", selector = "", name }: Step): Locator {
    if (!selector) throw new Error("Selector is required");
    switch (by) {
        case "css": return page.locator(selector);
        case "xpath": return page.locator(`xpath=${selector}`);
        case "role": return page.getByRole(selector as any, name ? { name } : {});
        case "label": return page.getByLabel(selector);
        case "placeholder": return page.getByPlaceholder(selector);
        case "testId": return page.getByTestId(selector);
        case "text": return page.getByText(selector);
        default: throw new Error(`Unknown locator: ${by}`);
    }
}

async function runStep(page: Page, step: Step) {
    const { action, value = "" } = step;
    if (["expectTitle", "expectText", "expectUrl"].includes(action) && !value) {
        throw new Error(`${action} needs a value`);
    }
    const visible = () => find(page, step).filter({ visible: true }).first();

    switch (action) {
        case "goto": await page.goto(value); break;
        case "reload": await page.reload(); break;
        case "click": await find(page, step).click(); break;
        case "doubleClick": await find(page, step).dblclick(); break;
        case "fill": await find(page, step).fill(value); break;
        case "press": await find(page, step).press(value); break;
        case "hover": await find(page, step).hover(); break;
        case "check": await find(page, step).check(); break;
        case "uncheck": await find(page, step).uncheck(); break;
        case "select": await find(page, step).selectOption(value); break;
        case "drag": await find(page, step).dragTo(page.locator(value)); break;
        case "upload":
            // only files from test-files can be uploaded
            await find(page, step).setInputFiles(path.join("test-files", path.basename(value)));
            break;
        case "download": {
            const [file] = await Promise.all([
                page.waitForEvent("download"),
                find(page, step).click(),
            ]);
            const problem = await file.failure();
            if (problem) throw new Error(`Download failed: ${problem}`);
            if (!file.suggestedFilename().includes(value)) {
                throw new Error(`Downloaded "${file.suggestedFilename()}"`);
            }
            break;
        }
        case "expectTitle": {
            const title = await page.title();
            if (!title.includes(value)) throw new Error(`Title was "${title}"`);
            break;
        }
        case "expectText":
            await page.getByText(value).filter({ visible: true }).first().waitFor();
            break;
        case "expectUrl":
            await page.waitForURL((url) => url.href.includes(value));
            break;
        case "expectVisible": await visible().waitFor(); break;
        case "expectHidden": await visible().waitFor({ state: "hidden" }); break;
        default: throw new Error(`Unknown action: ${action}`);
    }
}

export async function runSteps(steps: Step[], onStep?: (action: string, status: string) => void) {
    const browser = await chromium.launch();
    const results: { action: string, status: string, error?: string }[] = [];
    let screenshot: string | undefined;

    try {
        const page = await browser.newPage();
        page.setDefaultTimeout(10000);
        await page.route("**/*", async (route) => {
            const url = route.request().url();
            if (await isPublic(url)) return route.continue();
            console.log("Blocked:", new URL(url).host);
            return route.abort();
        });

        for (const step of steps) {
            try {
                await runStep(page, step);
                results.push({ action: step.action, status: "passed" });
                onStep?.(step.action, "passed");
            }
            catch (error: any) {
                results.push({ action: step.action, status: "fialed", error: error.message });
                onStep?.(step.action, "failed");
                break;
            }
        }
        try {
            const file = `${randomUUID()}.png`;
            await page.waitForLoadState("load", { timeout: 10000 }).catch(() => { });
            const text = await page.locator("body").innerText().catch(() => "");
            console.log("Screenshot of:", page.url(), "| text:", text.slice(0, 100));
            await page.waitForTimeout(1000); // give the page a moment to draw
            await page.screenshot({ path: `screenshots/${file}`, fullPage: true, timeout: 300000 });
            screenshot = file;
        } catch (error) {
            console.error("Screenshot failed:", error);
        }
    }
    finally {
        await browser.close();
    }
    const passed = results.every((r) => r.status === "passed");
    return { passed, results, ...(screenshot ? { screenshot } : {}) };
}


export async function getPageElements(url: string) {
    if (!(await isPublic(url))) throw new Error("URL not allowed");
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        await page.route("**/*", async (route) =>
            (await isPublic(route.request().url())) ? route.continue() : route.abort()
        );
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20000 });
        const items = await page.locator("h1, h2, input, button, a, select, textarea")
            .evaluateAll((els) => els.slice(0, 50).map((el) => el.outerHTML.slice(0, 200)));
        return items.join("\n");
    } finally {
        await browser.close();
    }
}