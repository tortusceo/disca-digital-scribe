# DiSCa Digital Scribe

Research consultation recording tool for the **DiSCa study** — *Impact of Digital Scribes on Clinical Reasoning and Cancer Detection* (Imperial College London).

This application records simulated clinical consultations, transcribes them with speaker diarisation, and generates structured clinical notes in the Calgary-Cambridge format. Built for WS2 of the DiSCa study to support 67 GPs across 670 simulated consultations.

**This tool is for research purposes only. It must not be used with real patient data.**

## Features

- **Audio Recording** — Browser-based recording via MediaRecorder API
- **Real-time Transcription** — Chunked audio sent to Replicate Whisper for live preview
- **Speaker Diarisation** — Full recording processed with Whisper + Pyannote for speaker-labelled transcripts
- **Clinical Note Generation** — Calgary-Cambridge structured notes via Llama 3 70B
- **Session Management** — Track GP identifier, scenario, scribed/non-scribed condition
- **Data Export** — CSV and JSON export of all session data
- **Simple Auth** — Shared credential login for the research team

## Tech Stack

- **Framework**: Next.js 16 (App Router), TypeScript, Tailwind CSS
- **Deployment**: Vercel
- **Database & Storage**: Supabase (PostgreSQL + Storage)
- **Speech-to-Text**: Replicate — `openai/whisper` (chunks) + `thomasmol/whisper-diarization` (full)
- **LLM**: Replicate — `meta/meta-llama-3-70b-instruct`
- **Testing**: Jest + React Testing Library

## Setup

### 1. Clone and install

```bash
git clone <repo-url>
cd disca-scribe
npm install
```

### 2. Create a Supabase project

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Open the SQL Editor and run the migration script:

```
supabase/migrations/001_initial_schema.sql
```

3. Create a storage bucket called `audio-recordings` in the Storage section
4. Copy your project URL, anon key, and service role key

### 3. Configure environment variables

Copy `.env.local` and fill in the values:

```bash
# Replicate API Tokens
REPLICATE_API_TOKEN_S2T=your-s2t-token
REPLICATE_API_TOKEN_LLM=your-llm-token

# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Auth (shared credentials for research team)
SCRIBE_USERNAME=disca
SCRIBE_PASSWORD=your-secure-password

# JWT Secret (generate a random 64-char string for production)
JWT_SECRET=your-random-secret-minimum-32-characters
```

### 4. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in with the configured credentials.

### 5. Deploy to Vercel

1. Push the repository to GitHub
2. Import the project in [Vercel](https://vercel.com)
3. Add all environment variables from `.env.local` to the Vercel project settings
4. Deploy

## Project Structure

```
src/
├── app/
│   ├── api/
│   │   ├── auth/          — Login/logout endpoints
│   │   ├── diarise/       — Full audio diarisation
│   │   ├── export/        — CSV/JSON data export
│   │   ├── generate-notes/— Clinical note generation
│   │   ├── sessions/      — Session CRUD + audio upload
│   │   └── transcribe/    — Real-time chunk transcription
│   ├── export/            — Export page
│   ├── login/             — Login page
│   ├── session/
│   │   ├── new/           — New session form
│   │   └── [id]/          — Recording & session view
│   ├── layout.tsx         — Root layout
│   └── page.tsx           — Dashboard
├── components/
│   ├── AppShell.tsx       — Authenticated layout wrapper
│   └── WarningBanner.tsx  — Research data warning
├── hooks/
│   └── useAudioRecorder.ts— MediaRecorder hook
├── lib/
│   ├── auth.ts            — JWT auth helpers
│   ├── db.ts              — Supabase database helpers
│   ├── export.ts          — CSV/JSON formatting
│   ├── replicate.ts       — Replicate API client
│   ├── supabase.ts        — Supabase client setup
│   └── types.ts           — TypeScript types
├── middleware.ts           — Auth middleware
└── __tests__/             — Unit + component tests
```

## Testing

```bash
npm test              # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # Coverage report
```

## Calgary-Cambridge Note Structure

Generated notes follow this structure:
- Presenting Complaint
- History of Presenting Complaint
- Patient's Ideas, Concerns and Expectations (ICE)
- Past Medical History
- Drug History and Allergies
- Social History
- Review of Systems
- Examination Findings
- Differential Diagnosis
- Management Plan
- Safety-netting and Follow-up

## Database Schema

See `supabase/migrations/001_initial_schema.sql` for the full schema including:
- `sessions` — Consultation recording sessions
- `transcripts` — Raw and diarised transcription data
- `clinical_notes` — Generated clinical notes
- `audio_files` — Audio file metadata (files in Supabase Storage)

## Licence

Open source. This project contains zero TORTUS IP and is built entirely from scratch for the DiSCa research study.
