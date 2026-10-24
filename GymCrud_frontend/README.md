# Forge Fitness redesign

A responsive refresh of the Forge Fitness member-management project. The UI adds a navigation bar, hero, feature cards, membership-plan cards, live stats, responsive member directory, testimonials, and a footer while keeping the Spring Boot member CRUD workflow.

## Files

- `index.html` – complete page structure
- `Gym.css` – responsive styling
- `Gym.js` – member API calls, validation, search/filter, status calculations, edit/delete, mobile navigation

## Install in your Spring Boot project

Copy the three files into:

`src/main/resources/static/`

Use `index.html` as the page entry point. Keep `Gym.css` and `Gym.js` beside it in the same folder.

## Backend contract expected by the front end

- `GET /api/members` returns a JSON array containing `id`, `firstName`, `lastName`, `contact`, `age`, `plan`, `joiningDate`, and `endDate`.
- `POST /api/members` accepts the same fields and returns the created member as JSON, including its `id`.
- `PUT /api/members/{id}` accepts those fields and returns the updated entity (or a successful no-content response).
- `DELETE /api/members/{id}` returns a successful HTTP status.

The frontend uses `joiningDate` as the JSON field name. If your Java DTO uses `joinDate` or another name, update the mapping in `Gym.js` to match it. The UI doesn't replace a backend or database; member records are still saved through your API.

## Before publishing

- Replace the sample testimonials in `index.html` with genuine member feedback.
- The hero photo and Google Fonts need an internet connection. All layout and management code remains local.
- Verify the API field names and CORS/security settings if the frontend and backend are served from different origins.
