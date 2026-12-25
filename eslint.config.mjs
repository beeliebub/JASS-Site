import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// What visitors download must not grow by accident. Types cost nothing.
const EDITORS = {
  group: ["@/components/blocks/block-editors", "@/components/blocks/editors/*", "@/components/pages/page-blocks"],
  allowTypeImports: true,
  message: "Every visitor downloads what is imported here. Editors are loaded by components/pages/editable-page.tsx, in edit mode only.",
};
const ADMIN_CODE = { group: ["@/components/admin/*", "@/lib/validation/*"], allowTypeImports: true, message: "Every visitor downloads what is imported here, and only admins need this." };
const DRAWING_CODE = {
  // All of it but the list of names.
  regex: "^@/(components/plates/|lib/plates$|lib/plates/(?!names$))",
  allowTypeImports: true,
  message: "Drawings are made on the server, because the code for them is large. Hand the finished one over as a child.",
};
const forbidImports = (...patterns) => ({ "@typescript-eslint/no-restricted-imports": ["error", { patterns }] });

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    rules: {
      // Taking a field out of an object by naming it is how the snapshots and
      // schemas here leave something out.
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_" }],
    },
  },
  {
    files: ["app/**/*.{ts,tsx}", "lib/**/*.ts", "auth.ts", "proxy.ts"],
    ignores: ["**/*.test.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "CallExpression[callee.object.object.name='prisma'][callee.property.name=/^(create|update|upsert|delete)(Many|ManyAndReturn)?$/]",
          message:
            "Write inside prisma.$transaction. All requests share one database connection: a write outside a transaction can land inside someone else's and disappear with it.",
        },
        {
          selector: "CallExpression[callee.property.name='$transaction'] AwaitExpression > CallExpression[callee.object.object.name='fs']",
          message:
            "Await only database calls inside prisma.$transaction. While it waits for a file, other requests write into this transaction.",
        },
      ],
    },
  },
  // The finished blocks, which run on the server for visitors.
  {
    files: ["components/blocks/views/**", "components/blocks/block-view.tsx", "components/news/{news-post-item,tag-pill}.tsx", "components/{inline-text,markdown,panel-aware-link,words}.tsx"],
    rules: forbidImports(EDITORS, ADMIN_CODE),
  },
  // Small programs in every visitor's browser.
  {
    files: ["components/status/{server-status-list,status-badge,use-server-status}.{ts,tsx}", "components/news/post-filter.tsx", "components/blocks/views/reading-place.tsx", "components/theme/**", "components/ui/copy-button.tsx", "components/site-header.tsx"],
    rules: forbidImports(EDITORS, ADMIN_CODE, DRAWING_CODE),
  },
  // These run on the server, where checking stored data against its rules is fine.
  { files: ["components/pages/{page-renderer,editable-page,site-page}.tsx"], rules: forbidImports(EDITORS) },
]);

export default eslintConfig;
