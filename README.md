# cinDex

A full-stack movie discovery and personalized watchlist web application built with Next.js, Tailwind CSS, shadcn/ui, Supabase, and the TMDB API.

## Features

- **Home Showcase:** Rotating full-bleed hero backdrop banner, interactive 3x3 GSAP Flip bento showcase, and a clickable top-5 trending movie deck.
- **Catalog Browsing & Search:** Filter TMDB titles by genre, sort by popularity, rating, or release date, search by keyword, and paginate through results.
- **Movie Details:** View trailers, US age certifications, release availability, US streaming/rental/purchase providers, cast and crew credits, and related recommendations.
- **Watchlist & Personalization:** Save, edit, search, and remove watchlist items backed by Supabase, plus get tailored recommendations driven by favorite genres and browsing activity.
- **Admin Movie Management:** Manage custom or supplemental movie entries directly in the app's Supabase catalog with search and inline CRUD operations.

## Tech Stack

- **Framework:** Next.js (App Router), React, TypeScript
- **Styling & UI:** Tailwind CSS, shadcn/ui, Lucide Icons, GSAP (Flip)
- **Backend & Auth:** Supabase (PostgreSQL, Auth, Row-Level Security)
- **External Data:** The Movie Database (TMDB) REST API
- **Validation:** React Hook Form + Zod

## Test Credentials

- **Test User Account:** `jason@next.com` / Password: `jasonnext`
- **Admin Test Account:** `htroy@sample.com` / Password: `trojan`
