import {rm} from "node:fs/promises";
import {ApiError} from "../utils/ApiError.js";

// Uploads are saved to disk first, so a refused request must clean up.
const removeUploads = (files) =>
  Promise.allSettled(
    Object.values(files ?? {})
      .flat()
      .map((file) => rm(file.path, {force: true}))
  );

export const errorHandler = async (err, req, res, next) => {
  await removeUploads(req.files);
  if (res.headersSent) return next(err);

  const isKnown = err instanceof ApiError;
  if (!isKnown) console.error(err);

  res.status(isKnown ? err.statusCode : 500).json({
    success: false,
    message: isKnown ? err.message : "Internal server error",
    errors: isKnown ? err.errors : [],
  });
};
