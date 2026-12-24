# YouTube Clone: Backend

Backend for a video platform, built with Express and MongoDB. **Work in progress.**

## Status

| Area | State |
|:--|:--|
| Registration with avatar and cover image upload | Built |
| Login, logout and current user | Built |
| Access tokens and single-use refresh tokens | Built |
| User and video data models | Built |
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

## Tests

`npm test` runs the user API over HTTP with a stubbed database, so you don't need MongoDB or a Cloudinary account.

## API

All routes start with `/api/v1/users`. Protected routes accept the access token as a cookie or a `Bearer` header.

| Method | Route | Purpose | Protected |
|:--|:--|:--|:--|
| POST | `/register` | Create an account. Multipart form: `fullName`, `email`, `username`, `password`, `avatar`, optional `coverImage` | No |
| POST | `/login` | Log in with `email` or `username`, and `password` | No |
| POST | `/refresh-token` | Swap a refresh token for a new pair | No |
| POST | `/logout` | Log out and revoke the refresh token | Yes |
| GET | `/me` | Get the current user | Yes |
