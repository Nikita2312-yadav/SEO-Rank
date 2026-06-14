import keywordTracking from "../models/keywordTracking.js";
import { keywordTracking as keywordTrackingService} from "../services/keywordTrackingService.js";

// Add a keyword to track
export const addKeyword = async (req, res) => {
    try{
        const {keyword, url} = req.body;
        if(!keyword || !url) return res.status(400).json({ success: false,message: "Keyword and URL are required"});

        //Extract domain from URL
        let domain;
        try{
            const urlObj = new URL(url.startsWith("http") ? url : `http://${url}`);
            domain = urlObj.hostname.replace("www.", "")
        }
        catch(error){
            return res.status(400).json({ success: false, message: "Invalid URL format" });
        }

        //Check if keyword is already being tracked for this user and domain
        const existing = await keywordTracking.findOne({userId: req.userId, keyword: keyword.toLowerCase().trim(), domain});
        if(existing) {
            return res.status(400).json({ success: false, message: "You are already tracking this keyword for the specified domain" });
        }

        //Create Tracking Entry
        const tracking = await keywordTracking.create({
            userId: req.userId,
            keyword: keyword.toLowerCase().trim(),
            url: url.startsWith("http") ? url : `http://${url}`,
            domain,
            status: "checking"
        })

        res.status(201).json({ success: true, message: "Keyword added for tracking", tracking });
        keywordTrackingService(tracking)
        

    }catch(error){
        console.error("Add keyword error", error.message);
        if(error.code === 11000) return res.status(400).json({ success: false, message: "Already Tracking this keyword"});
        res.status(500).json({ success: false, message: "Server Error"});

    }

}

// Get all tracked keywords for a user
export const getKeywords = async (req, res) => {
     try{
        const keywords = await keywordTracking.find({userId: req.userId}).sort({createdAt: -1}).select("-rankHistory")
        res.json({success: true, keywords });

    }catch(error){
        console.error("Get keywords error", error.message);
        res.status(500).json({ success: false, message: "Server Error"});
    }

}

// Get single keyword with full history
export const getKeyword = async (req, res) => {
     try{
        const tracking = await keywordTracking.findOne({_id: req.params.id, userId: req.userId});
        if(!tracking) return res.status(404).json({ success: false, message: "Kyword tracking not found"});
        res.json({success: true, tracking });

    }catch(error){
        console.error("Get keyword error", error.message);
        res.status(500).json({ success: false, message: "Server Error"});
        
    }
    
}

// Manually refresh the rank for a keyword
export const refreshKeyword = async (req, res) => {
     try{
         const tracking = await keywordTracking.findOne({_id: req.params.id, userId: req.userId});
        if(!tracking) return res.status(404).json({ success: false, message: "Kyword tracking not found"});
        tracking.status = "checking";
        await tracking.save();
        res.json({success: true, message: "Rank check started" });
        keywordTrackingService(tracking)

    }catch(error){
        console.error("Refresh keyword error", error.message);
        res.status(500).json({ success: false, message: "Server Error"});
        
    }
    
}

// Delete Keyword tracking
export const deleteKeyword = async (req, res) => {
     try{
          const tracking = await keywordTracking.findByIdAndDelete({_id: req.params.id, userId: req.userId});
        if(!tracking) return res.status(404).json({ success: false, message: "Kyword tracking not found"});
        res.json({success: true, message: "Keyword Tracking Deleted" });
       

    }catch(error){
        console.error("Delete keyword error", error.message);
        res.status(500).json({ success: false, message: "Server Error"});
        
    }
    
}

// Toggle tracking active/inactive
export const toggleTracking = async (req, res) => {
     try{
         const tracking = await keywordTracking.findOne({_id: req.params.id, userId: req.userId});
        if(!tracking) return res.status(404).json({ success: false, message: "Kyword tracking not found"});
        tracking.active = !tracking.active;
        await tracking.save();
        res.json({success: true, tracking });
       

    }catch(error){
        console.error("Toggle tracking error", error.message);
        res.status(500).json({ success: false, message: "Server Error"});
        
        
    }
    
}