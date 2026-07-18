import { ObjectId } from "mongodb";
import { getCollections } from "../lib/mongodb";
import {Request, Response, NextFunction } from "express";

export interface AuthRequest extends Request{
    user?:{
        _id:string;
        email:string;
        role:string;
        plane?:string;
        banned?:boolean
    }
}

export const verifyToken = async (req:AuthRequest, res:Response, next:NextFunction) => {
    const authHeader =
      req.headers.authorization || req.headers["x-token"] || req.headers.token;
    const rawValue = Array.isArray(authHeader) ? authHeader[0] : authHeader;

    if (!rawValue) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized Access" });
    }

    const token = rawValue.startsWith("Bearer ")
      ? rawValue.replace("Bearer ", "").trim()
      : rawValue.replace(/^token\s+/i, "").trim();

    if(!token){
        return res.status(401).json({success:false, message:"Unauthorized Access"});
    }
    try {
        const collections = await getCollections() 

        const session = await collections.session.findOne({token});
        if(!session){
            return res.status(401).json({success:false, message:"Unauthorized Access"});
        }
        const user = await collections.user.findOne({_id: new ObjectId(session.userId)});
if(!user){
    return res.status(403).json({
        error:"Your session has expired, please sign in again.",
        success:false
    })
}

if(user.banned && req.method !== "GET"){
    return res.status(403).json({
        error:"Your account has been suspended, please contact support.",
        blocked:true,
        success:false
    })
}

        req.user = {
            _id:user._id.toString(),
            email:user.email,
            role:String(user.role||'').toLocaleLowerCase(),
            banned:user.banned,
            plane:user.plane
        };
        next();
    } catch (error) {
        console.error(error);
        return res.status(500).json({success:false, message:"Unauthorized Access"});
    }
}

export const verifyAdmin = async (req: AuthRequest, res: Response, next: NextFunction) => {
    if(!req.user || req.user.role !== 'admin'){
        return res.status(403).json({success:false,error:"Forbidden Access"});
    }
    next();
}

export const verifyProUser = async (req: AuthRequest, res: Response, next: NextFunction) => {
    if(!req.user || req.user.role !== 'proUser'){
        return res.status(403).json({success:false,error:"Forbidden Access"});
    }
    next();
}