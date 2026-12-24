import jwt from "jsonwebtoken";
import {User} from "../models/user.model.js";
import {ApiError} from "../utils/ApiError.js";
import {asyncHandler} from "../utils/asyncHandler.js";

export const verifyJWT = asyncHandler(async (req, res, next) => {
  const token =
    req.cookies?.accessToken ||
    req.get("Authorization")?.replace(/^Bearer\s+/i, "");

  if (!token) throw new ApiError(401, "Unauthorized request");

  let payload;
  try {
    payload = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
  } catch {
    throw new ApiError(401, "Invalid or expired access token");
  }

  const user = await User.findById(payload.id);
  if (!user) throw new ApiError(401, "Invalid or expired access token");

  req.user = user;
  next();
});
