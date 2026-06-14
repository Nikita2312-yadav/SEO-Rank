import cron from "node-cron";
import keywordTracking from "../models/keywordTracking.js";
import { keywordTracking as keywordTrackService } from "../services/keywordTrackingService.js";

export function startRankTrackingCron(){
    cron.schedule("0 6 * * *", async ()=>{
        console.log("Starting dialy rank tracking...")
        try {
            const activeTrackings = await keywordTracking.find({active: true})
            for(const tracking of activeTrackings){
                tracking.status = "checking";
                await tracking.save()

                const result = await keywordTrackService(tracking)
                //Delay between checks to avoid rate limiting
                await new Promise((r)=>setTimeout(r, 10000 + Math.random() * 5000))
            }
        } catch (error) {
            console.error("[CRON] Rank tracking cron error:", error.message);
        }
    })
    console.log("Rank Tracking cron job scheduled")
}