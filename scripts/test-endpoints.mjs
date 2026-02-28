/**
 * Integration test script for Replicate and Supabase endpoints.
 * Run with: node scripts/test-endpoints.mjs
 */

import Replicate from "replicate";
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Load .env.local manually
const envPath = resolve(__dirname, "../.env.local");
const envContent = readFileSync(envPath, "utf-8");
const env = {};
for (const line of envContent.split("\n")) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) continue;
  const [key, ...valueParts] = trimmed.split("=");
  env[key.trim()] = valueParts.join("=").trim();
}

console.log("=== DiSCa Endpoint Integration Tests ===\n");

// ─── Test 1: Replicate LLM (Llama 3 70B) ────────────────────────────────────

async function testLLM() {
  console.log("1. Testing Replicate LLM (Llama 3 70B Instruct)...");
  try {
    const client = new Replicate({ auth: env.REPLICATE_API_TOKEN_LLM });
    const output = await client.run("meta/meta-llama-3-70b-instruct", {
      input: {
        prompt: "Say 'hello' and nothing else.",
        max_tokens: 10,
        temperature: 0.1,
      },
    });
    const text = Array.isArray(output) ? output.join("") : String(output);
    console.log(`   ✓ LLM responded: "${text.trim()}"`);
    return true;
  } catch (err) {
    console.log(`   ✗ LLM FAILED: ${err.message}`);
    return false;
  }
}

// ─── Test 2: Replicate S2T (Whisper) ─────────────────────────────────────────

async function testS2T() {
  console.log("2. Testing Replicate S2T (Whisper)...");
  try {
    const client = new Replicate({ auth: env.REPLICATE_API_TOKEN_S2T });

    // Test diarisation model (includes transcription + speaker labels)
    console.log("   Testing Whisper diarisation model...");
    const diarOutput = await client.run(
      "thomasmol/whisper-diarization:1495a9cddc83b2203b0d8d3516e38b80fd1572ebc4bc5700ac1da56a9b3ed886",
      {
        input: {
          file: "https://github.com/openai/whisper/raw/main/tests/jfk.flac",
          num_speakers: 2,
          language: "en",
        },
      },
    );
    const segCount = diarOutput?.segments?.length || 0;
    console.log(`   ✓ Diarisation responded with ${segCount} segment(s)`);
    if (segCount > 0) {
      console.log(`     First: [${diarOutput.segments[0].speaker}] "${diarOutput.segments[0].text?.trim().substring(0, 80)}"`);
    }

    return true;
  } catch (err) {
    console.log(`   ✗ S2T FAILED: ${err.message}`);
    return false;
  }
}

// ─── Test 3: Supabase connection ─────────────────────────────────────────────

async function testSupabase() {
  console.log("3. Testing Supabase connection...");
  try {
    const supabase = createClient(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.SUPABASE_SERVICE_ROLE_KEY,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    // Test DB: try to read sessions table
    const { data, error } = await supabase.from("sessions").select("id").limit(1);
    if (error) throw new Error(`DB query failed: ${error.message}`);
    console.log(`   ✓ Supabase DB connected (${data.length} existing sessions)`);

    // Test Storage: check if bucket exists
    const { data: buckets, error: bucketErr } = await supabase.storage.listBuckets();
    if (bucketErr) throw new Error(`Storage query failed: ${bucketErr.message}`);
    const audioBucket = buckets?.find((b) => b.name === "audio-recordings");
    if (audioBucket) {
      console.log("   ✓ Storage bucket 'audio-recordings' exists");
    } else {
      console.log("   ⚠ Storage bucket 'audio-recordings' NOT FOUND - create it in Supabase dashboard");
    }
    return true;
  } catch (err) {
    console.log(`   ✗ Supabase FAILED: ${err.message}`);
    return false;
  }
}

// ─── Run all tests ───────────────────────────────────────────────────────────

const results = {};
results.supabase = await testSupabase();
results.llm = await testLLM();
results.s2t = await testS2T();

console.log("\n=== Results ===");
for (const [name, passed] of Object.entries(results)) {
  console.log(`  ${passed ? "✓" : "✗"} ${name}`);
}

const allPassed = Object.values(results).every(Boolean);
console.log(allPassed ? "\nAll endpoints working!" : "\nSome endpoints failed - check above for details.");
process.exit(allPassed ? 0 : 1);
