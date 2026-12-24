import jwt from "jsonwebtoken";
import {User} from "../models/user.model.js";
import {ApiError} from "../utils/ApiError.js";
import {ApiResponse} from "../utils/ApiResponse.js";
import {asyncHandler} from "../utils/asyncHandler.js";
import {uploadOnCloudinary} from "../utils/cloudinary.js";

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
};

const isText = (value) => typeof value === "string" && value.trim() !== "";

const issueTokens = async (user) => {
  const accessToken = user.generateAccessToken();
  const refreshToken = user.generateRefreshToken();

  user.refreshToken = refreshToken;
  await user.save({validateBeforeSave: false});

  return {accessToken, refreshToken};
};

const sendTokens = (res, tokens, data, message) =>
  res
    .status(200)
    .cookie("accessToken", tokens.accessToken, cookieOptions)
    .cookie("refreshToken", tokens.refreshToken, cookieOptions)
    .json(new ApiResponse(200, {...data, ...tokens}, message));

const registerUser = asyncHandler(async (req, res) => {
  const {fullName, email, username, password} = req.body ?? {};

  if (![fullName, email, username, password].every(isText)) {
    throw new ApiError(400, "All fields are required");
  }

  const existingUser = await User.findOne({
    $or: [
      {email: email.trim().toLowerCase()},
      {username: username.trim().toLowerCase()},
    ],
  });

  if (existingUser) {
    throw new ApiError(409, "User with email or username already exists");
  }

  const avatarLocalPath = req.files?.avatar?.[0]?.path;
  const coverImageLocalPath = req.files?.coverImage?.[0]?.path;

  if (!avatarLocalPath) {
    throw new ApiError(400, "Avatar file is required");
  }

  const avatar = await uploadOnCloudinary(avatarLocalPath);
  const coverImage = await uploadOnCloudinary(coverImageLocalPath);

  if (!avatar) {
    throw new ApiError(502, "Avatar upload failed");
  }

  const user = await User.create({
    fullName,
    email,
    password,
    username,
    avatar: avatar.url,
    coverImage: coverImage?.url || "",
  });

  return res
    .status(201)
    .json(new ApiResponse(201, user, "User registered successfully"));
});

const loginUser = asyncHandler(async (req, res) => {
  const {email, username, password} = req.body ?? {};

  if (!(isText(email) || isText(username)) || !isText(password)) {
    throw new ApiError(400, "Username or email, and password are required");
  }

  const user = await User.findOne(
    isText(email)
      ? {email: email.trim().toLowerCase()}
      : {username: username.trim().toLowerCase()}
  );

  // Same answer for both cases, so it doesn't reveal which accounts exist.
  if (!user || !(await user.isPasswordCorrect(password))) {
    throw new ApiError(401, "Invalid user credentials");
  }

  return sendTokens(res, await issueTokens(user), {user}, "Logged in");
});

const logoutUser = asyncHandler(async (req, res) => {
  await User.updateOne({_id: req.user._id}, {$unset: {refreshToken: 1}});

  return res
    .status(200)
    .clearCookie("accessToken", cookieOptions)
    .clearCookie("refreshToken", cookieOptions)
    .json(new ApiResponse(200, {}, "Logged out"));
});

const refreshAccessToken = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken || req.body?.refreshToken;
  if (!isText(token)) throw new ApiError(401, "Refresh token is required");

  let payload;
  try {
    payload = jwt.verify(token, process.env.REFRESH_TOKEN_SECRET);
  } catch {
    throw new ApiError(401, "Invalid or expired refresh token");
  }

  // A refresh token works once: each refresh replaces the stored one.
  const user = await User.findById(payload.id);
  if (!user || user.refreshToken !== token) {
    throw new ApiError(401, "Invalid or expired refresh token");
  }

  return sendTokens(res, await issueTokens(user), {}, "Token refreshed");
});

const getCurrentUser = asyncHandler(async (req, res) =>
  res.status(200).json(new ApiResponse(200, req.user, "Current user"))
);

export {
  registerUser,
  loginUser,
  logoutUser,
  refreshAccessToken,
  getCurrentUser,
};
