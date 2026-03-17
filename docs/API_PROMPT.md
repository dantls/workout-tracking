# Prompt Template for Creating an API Route

Create the route `POST /workout-plans/{id}/days/{id}/sessions`

## Description

It starts a workout session for a specific day of a specific workout plan.

## Technical Requirements

- A started day represents a `WorkoutSession` created in the database.
- The use case must be called `StartWorkoutSession`.

## Authentication

- Protected route.
- Only the owner of the workout plan can start a workout session.

## Request

Body: empty

Params: `workoutPlanId` and `workoutDayId`

Query: empty

## Response

Describe the expected return and status code, for example:

- Status code: `201 Created`
- Return:
  - `userWorkoutSessionId`: string

## Business Rules

Describe the rules that the use case must implement, for example:

- Only the owner of the workout plan can start the workout session.
- If the received day already has a started session (`startedAt` present), return `409 Conflict`.
- If the workout plan does not exist, return `404 Not Found`.
- If the workout day does not exist or does not belong to the informed workout plan, return `404 Not Found`.
- If the authenticated user is not the owner of the workout plan, return `403 Forbidden`.