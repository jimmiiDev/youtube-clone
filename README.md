# YouTube Clone: Backend

Backend for a video platform, built with Express and MongoDB. **Work in progress.**

## Status

| Area | State |
|:--|:--|
| User registration with avatar and cover image upload | Built |
| Password hashing, access and refresh token helpers | Built |
| User and video data models | Built |
| Login | In progress, no route yet |
| Video upload and playback endpoints | Planned |

## Tech stack

Node.js, Express, MongoDB with Mongoose, JWT, bcrypt, Multer and Cloudinary.

## Run it locally

```bash
git clone https://github.com/jimmiiDev/youtube-clone.git
cd youtube-clone
npm install
```

Create `.env`:

```env
PORT=8000
MONGODB_URI=your_mongodb_uri_without_database_name
CORS_ORIGIN=http://localhost:3000
ACCESS_TOKEN_SECRET=your_secret
ACCESS_TOKEN_EXPIRY=1d
REFRESH_TOKEN_SECRET=your_other_secret
REFRESH_TOKEN_EXPIRY=10d
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

Then run `npm run dev`.

## API

`POST /api/v1/users/register` takes multipart form data: `fullName`, `email`, `username`, `password`, `avatar` and `coverImage` (both images are needed).
