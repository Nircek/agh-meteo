import js from '@eslint/js';
import globals from "globals";
import tseslint from '@typescript-eslint/eslint-plugin';
import tsparser from '@typescript-eslint/parser';

export default [
    {
        files: ["src/**/*.{js,ts}"],
        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "module",
            parser: tsparser,
            globals: {
                ...globals.browser
            }
        },
        plugins: {
            '@typescript-eslint': tseslint
        },
        rules: {
            ...js.configs.recommended.rules,
            "no-unused-vars": "off",
            "@typescript-eslint/no-unused-vars": ["warn", { "argsIgnorePattern": "^_" }],
            "no-console": ["warn", { "allow": ["warn", "error", "log"] }]
        }
    },
    {
        ignores: ["dist", "node_modules", "*.config.js", "*.config.ts"]
    }
];
