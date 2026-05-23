# Local Secrets Directory

This directory is used to store sensitive local configuration values and credentials.

## Setup Instructions

1. Copy the `.env.example` file to create a `.env` file in this directory:
   ```bash
   cp .env.example .env
   ```
2. Open `.env` and fill in your actual credentials (e.g. `GEMINI_API_KEY`).

## Security Notice

> [!WARNING]
> This directory's `.env` files are ignored by git in `.gitignore` and excluded from Docker / Cloud Run bundles.
> Do **NOT** remove `.env` from the `.gitignore` or check in active credentials.
