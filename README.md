# Notes API

A REST API for user accounts and private notes, built with Node.js, Express, MongoDB, and Mongoose. Users register and log in, then use a JWT Bearer token to create, view, update, archive, and restore their own notes.

## Features

- Registration with bcrypt password hashing.
- Login with a JSON Web Token (JWT).
- Authenticated note operations with ownership checks.
- Separate active and archived note lists.
- Archive and restore behavior with timestamps.
- User and note data stored in separate MongoDB collections.

## Requirements

- Node.js and npm.
- MongoDB Community Server or another MongoDB connection string.

## Setup

1. Install dependencies:

   ```powershell
   npm install
   ```

2. Create a `.env` file in the project root. Example:

   ```env
   MONGODB_URI=mongodb://localhost:27017/syntecxhub_project_db
   JWT_SECRET=replace-with-a-private-random-secret
   PORT=3000
   ```

   Keep `.env` private. It is excluded by `.gitignore`.

3. Start the development server:

   ```powershell
   npm run dev
   ```

   The server connects to MongoDB before listening. The default base URL is `http://localhost:3000`.

## API reference

Send JSON request bodies with `Content-Type: application/json`. Every `/notes` endpoint requires a valid JWT in the Authorization header:

```text
Authorization: Bearer YOUR_TOKEN
```

| Method | Endpoint | Authentication | Purpose |
| --- | --- | --- | --- |
| GET | `/` | No | Health check |
| POST | `/auth/register` | No | Register an account |
| POST | `/auth/login` | No | Log in and receive a token |
| POST | `/notes` | Yes | Create a note |
| GET | `/notes` | Yes | List active notes for the signed-in user |
| GET | `/notes/archived` | Yes | List archived notes for the signed-in user |
| GET | `/notes/:id` | Yes | Get one owned note by ID, active or archived |
| PATCH | `/notes/:id` | Yes | Update heading and/or content of an active note |
| PATCH | `/notes/:id/archive` | Yes | Archive an active note |
| PATCH | `/notes/:id/restore` | Yes | Restore an archived note |

### Request examples

Register:

```json
{
  "username": "Mickey",
  "email": "mickey@example.com",
  "password": "your-password"
}
```

Login:

```json
{
  "email": "mickey@example.com",
  "password": "your-password"
}
```

Create a note:

```json
{
  "heading": "My first note",
  "content": "A little note content"
}
```

Update only the content (heading can also be updated; send either or both):

```json
{
  "content": "Updated note content"
}
```

Archive, restore, list, and read requests do not require a JSON body.

## Postman test guide and expected results

Use `http://localhost:3000` as the base URL. For authenticated requests, choose **Authorization > Bearer Token** and paste only the token value returned by login. Postman adds the `Bearer` prefix. Do not include quotation marks.

1. **Health check** - Send `GET /`. Expect **200** and `{"status":"ok"}`.

2. **Register** - Send `POST /auth/register` with the registration body above. Expect **201** and a user object with `_id`, username, and email; it must not contain `password`. Repeat with the same username or email: expect **409**.

3. **Login** - Send `POST /auth/login` with the registered email and password. Expect **200**, a `token`, and safe user details. A missing field returns **400**; a wrong email/password returns **401**.

4. **Create a note** - Send authenticated `POST /notes`. Expect **201**, a generated `_id`, the authenticated user's `userId`, `archived: false`, `timeArchived: null`, and timestamps. Omitting `heading` returns **400**.

5. **List active notes** - Send authenticated `GET /notes`. Expect **200** with an array containing the user's active notes (IDs, headings, and `updatedAt`), sorted newest update first. No active notes returns `[]`.

6. **Read one note** - Send authenticated `GET /notes/<note-id>`. Expect **200** with full note details. A malformed ID returns **400**; an unknown or other user's ID returns **404**.

7. **Update a note** - Send authenticated `PATCH /notes/<note-id>` with `{"content":"Updated note text"}` or a new heading. Expect **200**, the same `_id`, updated fields, and a newer `updatedAt`. An empty body or blank heading returns **400**. Archived notes cannot be edited and return **404**.

8. **Archive a note** - Send authenticated `PATCH /notes/<note-id>/archive` with no body. Expect **200**, `archived: true`, and a `timeArchived` date. It should no longer appear in `GET /notes`.

9. **List archived notes** - Send authenticated `GET /notes/archived`. Expect **200** with archived note IDs, headings, and `timeArchived`, most recently archived first.

10. **Restore a note** - Send authenticated `PATCH /notes/<note-id>/restore` with no body. Expect **200**, `archived: false`, `timeArchived: null`, and a refreshed `updatedAt`. It should disappear from `/notes/archived` and reappear in `/notes`.

11. **Check ownership** - Register and log in as a second user. With the second user's token, request the first user's note ID: expect **404**. `GET /notes` for the second user should not include the first user's note (and returns `[]` if they have none).

12. **Check authentication** - Call a protected endpoint without a token or with an invalid/expired token. Expect **401** with `{"error":"Authentication required"}`.

The JWT currently expires three hours after login. This is a fixed lifetime, not a three-hour inactivity timeout; tokens are not renewed automatically after activity.

## Screenshots

Postman result screenshots are available in the [`screenshots`](screenshots/) directory. Current screenshots include update, archive, archived-list, and restore results:

- [`updateapi.png`](screenshots/updateapi.png)
- [`archiveapi.png`](screenshots/archiveapi.png)
- [`archivedlist.png`](screenshots/archivedlist.png)
- [`restore.png`](screenshots/restore.png)

## Project structure

```text
server.js
models/
  User.js
  Notes.js
middleware/
  auth.js
screenshots/
```

Routes currently live in `server.js`. The User model also defines a virtual relationship to notes for Mongoose `populate()`; the API does not currently expose a route that uses it.
