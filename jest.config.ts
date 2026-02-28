import type { Config } from "jest";
import nextJest from "next/jest.js";

const createJestConfig = nextJest({ dir: "./" });

const config: Config = {
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
  },
  testPathIgnorePatterns: ["<rootDir>/node_modules/", "<rootDir>/.next/", "<rootDir>/e2e/"],
  coveragePathIgnorePatterns: ["<rootDir>/node_modules/", "<rootDir>/.next/"],
};

/**
 * Override the next/jest default transformIgnorePatterns to allow ESM packages
 * (jose, uuid) to be transformed by SWC.
 */
async function jestConfig() {
  const nextConfig = await createJestConfig(config)();
  nextConfig.transformIgnorePatterns = [
    "/node_modules/(?!(jose|uuid|@supabase)/)",
    "^.+\\.module\\.(css|sass|scss)$",
  ];
  return nextConfig;
}

export default jestConfig;
