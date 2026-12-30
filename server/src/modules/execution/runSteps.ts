// My real test engine 

import { chromium, type Page } from "playwright";
import { lookup } from "node:dns/promises";
import { BlockList } from "node:net";
import { error } from "node:console";

export type Step = { action: string; selector?: string; value?: string };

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
        const found = await lookup(hostname.replace(/[\[\]]/g, ""), { all: true });
        return found.every((a) => !blocked.check(a.address, a.family === 6 ? "ipv6" : "ipv4"));
    }
    catch {
        return false;
    }
}

async function runStep(page: Page, { action, selector = "", value = "" }: Step) {
    if (["expectTitle", "expectText", "expectUrl"].includes(action) && !value) {
        throw new Error(`${action} needs a value`);
    }

    switch (action) {
        // Actions
        case "goto": await page.goto(value); break;
        case "click": await page.click(selector); break;
        case "doubleClick": await page.dblclick(selector); break;
        case "fill": await page.fill(selector, value); break;
        case "press": await page.press(selector, value); break;
        case "hover": await page.hover(selector); break;
        case "check": await page.check(selector); break;
        case "uncheck": await page.uncheck(selector); break;
        case "select": await page.selectOption(selector, value); break;
        case "reload": await page.reload(); break;

        // Assertions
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
        case "expectVisible":
            await page.locator(selector).filter({ visible: true }).first().waitFor();
            break;
        case "expectHidden":
            await page.locator(selector).filter({ visible: true }).first().waitFor({ state: "hidden" });
            break;

        default:
            throw new Error(`Unknown action: ${action}`);
    }
}

export async function runSteps(steps: Step[]) {
    const browser = await chromium.launch();
    const results: { action: string, status: string, error?: string }[] = [];

    try {
        const page = await browser.newPage();
        page.setDefaultTimeout(10000);
        await page.route("**/*", async (route) => {
            await (isPublic(route.request().url())) ? route.continue() : route.abort()
        });

        for (const step of steps) {
            try {
                await runStep(page, step);
                results.push({ action: step.action, status: "passed" });
            }
            catch (error: any) {
                results.push({ action: step.action, status: "fialed", error: error.message });
                break;
            }
        }
    }
    finally {
        await browser.close();
    }
    const passed = results.every((r) => r.status === "passed");
    return { passed, results };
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