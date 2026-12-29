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
    if (action === "goto") await page.goto(value);
    else if (action === "click") await page.click(selector);
    else if (action === "fill") await page.fill(selector, value);
    else if (action === "expectTitle") {
        const title = await page.title();
        if (!title.includes(value)) throw new Error(`Title was "${title}"`);
    }
    else if (action === "expectText") {
        try {
            await page.getByText(value).filter({ visible: true }).first().waitFor();
        } catch {
            const text = await page.locator("body").innerText();
            throw new Error(`"${value}" not found. Page shows: ${text.slice(0, 200)}`);
        }
    }
    else throw new Error(`Unknown action: ${action}`);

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