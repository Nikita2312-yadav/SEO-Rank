import { chromium } from "playwright";
import Browserbase from "@browserbasehq/sdk";
import { getKeywords } from "../controllers/rankControllers.js";

const bb = new Browserbase({
  apiKey: process.env.BROWSERBASE_API_KEY,
});

// Helper: domain matching fix
function isMatch(domain, targetDomain) {
domain = domain.replace(/^www\./, "").toLowerCase();
targetDomain = targetDomain.replace(/^www\./, "").toLowerCase();

return (
domain === targetDomain ||
domain.endsWith("." + targetDomain)
);
}

//Search for a keyword and return the rank of the website
export async function rankTracker(keyword, targetDomain){
    let browser;
    try{
        //1. Initialize browserbase session and connect playwright
        const session = await bb.sessions.create({browserSettings: {blockAds: true}});
        console.log(session);
        
        browser = await chromium.connectOverCDP(session.connectUrl);
        const context = browser.contexts()[0];
        const page = await context.newPage();
        page.setDefaultNavigationTimeout(45000); 

        // 2. Initial google visits and consent handling
        await page.goto("https://www.google.com", { waitUntil: "domcontentloaded" });
        try{
            const btn = await page.$('button[id="L2AGLb"], form[action*="consent"] button')
            if(btn){
                await btn.click();
                await page.waitForTimeout(1500);
            }
        }catch{ }

        let found = null,
         allResults = [];

        const cleanTarget = targetDomain.replace("www.", "").toLowerCase();

        console.log("TARGET=", cleanTarget);
        
        // 3. Search Loop: Iterate through up to 5 pages of the google search results
        for(let gPage = 0; gPage < 5; gPage++){
            await page.goto(`https://www.google.com/search?q=${encodeURIComponent(keyword)}&start=${gPage*10}&num=10&hl=en&gl=us`, { waitUntil: "domcontentloaded" })

            console.log("PAGE TITLE =", await page.title());
console.log("PAGE URL =", page.url());

const h3count = await page.locator("h3").count();
console.log("H3 COUNT =", h3count);

        // 4. Page extraction: Retry upto 3 times if result are missing
        let pageResults = [];
        for(let retry = 0; retry < 3; retry++){  
            try{
                await page.waitForSelector('h3', { timeout: 8000 });
                await page.waitForTimeout(1500)
                pageResults = await page.evaluate(()=> Array.from(document.querySelectorAll("h3")).map((h3)=>{
                    let a = h3.closest('a');
                    if(!a){
                        let p = h3.parentElement;
                        for(let j = 0; j < 5 && p; j++, p = p.parentElement){
                            if(p.tagName === "A"){
                                a = p;
                                break;
                            }

                            const sub = p.querySelector("a[href]");
                            if(sub && sub.contains(h3)){
                                a = sub;
                                break;
                            }

                        }
                    }
                    if(!a || !a.href.startsWith("http") || a.href.includes('google.')) return null;
                    let s = "",
                    c = a.parentElement;
                    for(let j = 0; j < 6 && c; j++, c = c.parentElement){
                        const txt = c.innerText || "";
                        if(txt.length > h3.innerText.length + 50){
                            s = (txt.split("\n").find((l)=> l.length > 30 && !l.includes(h3.innerText.substring(0,20))) || "").trim().substring(0,300);
                            break;
                        }
                    }
                    return {url: a.href, domain: new URL(a.href).hostname.replace("www.", ""), title: h3.innerText.trim(), snippet: s}
                }).filter(Boolean));

                if(pageResults.length > 0) break;
                await page.reload({ waitUntil: "networkidle" });

            }catch(err){
                if(retry === 2) break;
                await page.reload({ waitUntil: "networkidle" })
            } 
        }

        if(!pageResults.length) break;

        // 5. Result synthesis: Update global result and check for target domain

        for( const r of pageResults){
            
            r.position = allResults.length + 1;
            allResults.push(r)
            console.log("RESULT DOMAIN=", r.domain);
           if (!found && isMatch(r.domain, cleanTarget)) {
            found = {...r,page: gPage + 1,position: allResults.length};
            console.log("FOUND MATCH =", found);
           }
        }

        if (found) break;

        await page.waitForTimeout(2000 + Math.random() * 2000);
        }
        
       
    

        // 6. Finalization: Close browser and extract competitors
        await browser.close();
         console.log("FOUND", found);
          console.log("TOTAL RESULTS=", allResults.length);
        const competitors = allResults.filter((r)=> !r.domain.toLowerCase().includes(cleanTarget) && !cleanTarget.includes(r.domain.toLowerCase())).slice(0,10);

        return {
            success: true,
            data: {
                keyword,
                targetDomain,
                position: found?.position || null,
                page: found?.page || null,
                title: found?.title || "",
                snippet: found?.snippet || "",
                competitors,
                totalResultsScanned: allResults.length
            }
        }
    }catch(error){
        console.error("Rank check error:" , error);
        if(browser) await browser.close().catch(()=>{})
            return { success: false, message: error.message }

    }
}