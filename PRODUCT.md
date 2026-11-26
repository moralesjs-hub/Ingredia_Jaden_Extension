# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

People who want to make meals from ingredients they already have at home.

## Product Purpose

Ingredia helps people turn ingredients found in a fridge or pantry into recipe
ideas. Success means users can review what is on hand and find useful meals
without starting from a blank recipe search.

## Positioning

Ingredia combines photo-based ingredient recognition with recipe matching
against the user's available ingredients.

## Operating Context

The mobile app is used on a phone while checking a kitchen, fridge, or pantry.
Users can review detected ingredients and adjust them before recipe matching.

## Capabilities and Constraints

- The existing Python detection, ingredient normalization, recipe matching,
  nutrition, and recipe catalog logic remain the source of truth.
- The Expo app communicates with that logic through the FastAPI service.
- Saved recipes and shopping-list data are stored on-device in AsyncStorage;
  no server persistence is part of the current scope.
- Recipe nutrition is estimated from the project's recipe data.

## Brand Commitments

- Product name: Ingredia.
- Short product line: "Good food starts with what you have."
- The mobile interface is modern, calm, distinctive, and handcrafted.
- The forest-green, warm-neutral, and soft-sage palette, Geist typography, and
  restrained motion are defined in the mobile brief and design tokens.
- Arc, Things 3, and Oura are references for feel, not assets or templates to
  reproduce.

## Evidence on Hand

- `data/processed/recipes.csv` is the current recipe catalog.
- Existing recognition and recipe-matching implementations live in `src/`.
- The existing Python test suite covers portions of the app's current logic.
- Do not invent accuracy, nutrition, or outcome claims.

## Product Principles

- Start with what is already in the kitchen.
- Let users correct detections before using them.
- Show why a recipe matches and what is missing.
- Keep personal saved items and shopping lists on-device.

## Accessibility & Inclusion

- Keep touch targets at least 44 points.
- Use readable type and meet WCAG AA contrast for the chosen palette.
- Respect safe areas and native platform navigation.
